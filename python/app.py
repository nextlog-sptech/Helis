# Serviço Python de envio de arquivos do Helis
#
# A tela arquivos.html manda os arquivos pro Node (/api/arquivos),
# o Node repassa pra cá, e aqui a gente sobe pro S3.
#
# Rodar:
#   pip install -r requirements.txt
#   python app.py            -> fica ouvindo na porta 5000

import os

from botocore.exceptions import ClientError, NoCredentialsError
from flask import Flask, jsonify, request

import s3_helis

PORTA = int(os.getenv("PYTHON_PORT", 5000))
TAMANHO_MAXIMO_MB = 20

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = TAMANHO_MAXIMO_MB * 1024 * 1024


def erro_aws(erro):
    """Transforma erro da AWS numa mensagem que dá pra mostrar na tela."""
    if isinstance(erro, NoCredentialsError):
        return "Servidor sem credenciais da AWS. Confira a LabRole da EC2."
    if isinstance(erro, s3_helis.BucketDeOutraConta):
        return str(erro)
    mensagem = erro.response["Error"].get("Message", "") if isinstance(erro, ClientError) else str(erro)
    if "expired" in mensagem.lower():
        return "As credenciais da AWS expiraram. Reinicie o lab."
    return "Não foi possível falar com o S3 agora."


def limpar_nome(nome):
    """Mantém o nome do jeito que o usuário mandou (com espaço e acento),
    só tira barras e caracteres invisíveis que bagunçariam o caminho no S3."""
    nome = nome.replace("\\", "/").split("/")[-1]
    nome = "".join(letra for letra in nome if letra.isprintable()).strip()
    return nome[:150] or "arquivo"


@app.get("/saude")
def saude():
    return jsonify({"ok": True, "bucket": s3_helis.BUCKET})


@app.get("/arquivos")
def listar_arquivos():
    try:
        s3_helis.garantir_bucket()
        arquivos = s3_helis.listar(request.args.get("empresaId"))
        return jsonify({"bucket": s3_helis.BUCKET, "arquivos": arquivos})
    except Exception as erro:
        print("Erro ao listar:", erro)
        return jsonify({"mensagem": erro_aws(erro)}), 502


@app.post("/enviar")
def enviar_arquivo():
    arquivo = request.files.get("arquivo")
    if not arquivo or not arquivo.filename:
        return jsonify({"mensagem": "Nenhum arquivo recebido."}), 400

    nome = limpar_nome(arquivo.filename)

    try:
        s3_helis.garantir_bucket()
        chave = s3_helis.enviar(arquivo.stream, nome, request.form.get("empresaId"))
        print(f"Enviado: s3://{s3_helis.BUCKET}/{chave}")
        return jsonify({"mensagem": "Arquivo enviado.", "chave": chave}), 201
    except Exception as erro:
        print("Erro ao enviar:", erro)
        return jsonify({"mensagem": erro_aws(erro)}), 502


@app.errorhandler(413)
def arquivo_grande(_erro):
    return jsonify({"mensagem": f"Arquivo maior que {TAMANHO_MAXIMO_MB} MB."}), 413


if __name__ == "__main__":
    print(f"Serviço de arquivos rodando na porta {PORTA} (bucket: {s3_helis.BUCKET})")
    from waitress import serve
    serve(app, host="0.0.0.0", port=PORTA)
