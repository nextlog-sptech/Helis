# Funções do S3 usadas pela tela (app.py) e pelo terminal (enviar_arquivos.py)
#
# Credenciais da AWS:
#   - Na EC2: a instância precisa estar com a LabRole (LabInstanceProfile). Não precisa colar chave.
#   - No PC: colar as credenciais do "AWS Details" do Learner Lab em ~/.aws/credentials

import os
from datetime import datetime

import boto3
from botocore.exceptions import ClientError

# Nome do bucket é único no mundo inteiro, então coloquem algo do grupo (ex: helis-arquivos-grupo3)
BUCKET = os.getenv("S3_BUCKET", "helis-arquivos")
REGIAO = os.getenv("AWS_REGION", "us-east-1")
PASTA_NO_BUCKET = "uploads"

s3 = boto3.client("s3", region_name=REGIAO)


class BucketDeOutraConta(Exception):
    pass


def garantir_bucket():
    """Cria o bucket na primeira vez, se ainda não existir."""
    try:
        s3.head_bucket(Bucket=BUCKET)
    except ClientError as erro:
        codigo = erro.response["Error"]["Code"]
        if codigo in ("404", "NoSuchBucket"):
            print(f"Bucket '{BUCKET}' não existe, criando...")
            if REGIAO == "us-east-1":
                s3.create_bucket(Bucket=BUCKET)
            else:
                s3.create_bucket(Bucket=BUCKET, CreateBucketConfiguration={"LocationConstraint": REGIAO})
        elif codigo == "403":
            raise BucketDeOutraConta(f"O bucket '{BUCKET}' já existe e é de outra conta. Troque o nome em S3_BUCKET.")
        else:
            raise


def pasta_da_empresa(empresa_id):
    # cada empresa vê só os arquivos dela: uploads/empresa-3/...
    return f"{PASTA_NO_BUCKET}/empresa-{empresa_id or 'geral'}/"


def link_temporario(chave, segundos=3600):
    return s3.generate_presigned_url("get_object", Params={"Bucket": BUCKET, "Key": chave}, ExpiresIn=segundos)


def enviar(arquivo, nome, empresa_id=None):
    """arquivo pode ser um caminho (str) ou um arquivo aberto (o que vem da tela)."""
    # data na frente pra não sobrescrever arquivo com o mesmo nome
    chave = f"{pasta_da_empresa(empresa_id)}{datetime.now():%Y%m%d-%H%M%S}-{nome}"

    if isinstance(arquivo, str):
        s3.upload_file(arquivo, BUCKET, chave)
    else:
        s3.upload_fileobj(arquivo, BUCKET, chave)

    return chave


def listar(empresa_id=None):
    prefixo = pasta_da_empresa(empresa_id)
    arquivos = []

    paginas = s3.get_paginator("list_objects_v2").paginate(Bucket=BUCKET, Prefix=prefixo)
    for pagina in paginas:
        for item in pagina.get("Contents", []):
            nome_salvo = item["Key"][len(prefixo):]
            # tira a data da frente pra mostrar o nome original (20261205-160818-relatorio.pdf)
            partes = nome_salvo.split("-", 2)
            nome_original = partes[2] if len(partes) == 3 else nome_salvo

            arquivos.append({
                "chave": item["Key"],
                "nome": nome_original,
                "tamanho": item["Size"],
                "enviadoEm": item["LastModified"].isoformat(),
                "link": link_temporario(item["Key"]),
            })

    arquivos.sort(key=lambda arquivo: arquivo["enviadoEm"], reverse=True)
    return arquivos
