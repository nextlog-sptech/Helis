# Versão de terminal do envio de arquivos (a tela usa o app.py)
# Útil pra testar o S3 direto na EC2, sem abrir o site.
#
#   python enviar_arquivos.py relatorio.pdf foto.png    -> envia os arquivos
#   python enviar_arquivos.py --listar                  -> mostra o que já tem no bucket

import os
import sys

from botocore.exceptions import ClientError, NoCredentialsError

import s3_helis


def enviar(caminho):
    if not os.path.isfile(caminho):
        print(f"  x Arquivo não encontrado: {caminho}")
        return False

    nome = os.path.basename(caminho)
    chave = s3_helis.enviar(caminho, nome)
    print(f"  ok {nome} ({os.path.getsize(caminho) / 1024:.1f} KB) -> s3://{s3_helis.BUCKET}/{chave}")
    print(f"     abrir: {s3_helis.link_temporario(chave)}")
    return True


if __name__ == "__main__":
    argumentos = sys.argv[1:]

    try:
        s3_helis.garantir_bucket()

        if argumentos == ["--listar"]:
            arquivos = s3_helis.listar()
            print(f"{len(arquivos)} arquivo(s) em s3://{s3_helis.BUCKET}/{s3_helis.pasta_da_empresa(None)}\n")
            for arquivo in arquivos:
                print(f"  {arquivo['enviadoEm'][:16]}   {arquivo['tamanho'] / 1024:>8.1f} KB   {arquivo['nome']}")
            sys.exit(0)

        if not argumentos:
            argumentos = [input("Caminho do arquivo: ").strip().strip('"')]

        print(f"Enviando para o bucket '{s3_helis.BUCKET}'...\n")
        enviados = sum(enviar(caminho) for caminho in argumentos)
        print(f"\n{enviados} de {len(argumentos)} arquivo(s) enviado(s).")

    except NoCredentialsError:
        print("Sem credenciais da AWS. Na EC2, confira a LabRole; no PC, o ~/.aws/credentials.")
        sys.exit(1)
    except s3_helis.BucketDeOutraConta as erro:
        print(erro)
        sys.exit(1)
    except ClientError as erro:
        print(f"A AWS recusou: {erro.response['Error'].get('Message', erro)}")
        sys.exit(1)
