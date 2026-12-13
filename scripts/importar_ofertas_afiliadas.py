"""Importe apenas ofertas com comissão e divulgação autorizadas para a NexaStore."""

import argparse
import csv
import json
import re
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

RAIZ = Path(__file__).resolve().parents[1]
SAIDA = RAIZ / "vitrine-publica" / "catalogo-aprovado.js"
CATEGORIAS = {
    "moda", "tecnologia", "mochilas", "esporte", "ferramentas",
    "cozinha", "organizacao", "moveis",
}
PROGRAMAS = {
    "shopee": {"s.shopee.com.br", "shope.ee"},
    "mercado-livre": {"mercadolivre.com", "mercadolivre.com.br", "www.mercadolivre.com.br"},
    "awin": {"awin1.com", "www.awin1.com", "tidd.ly"},
}
LOJAS = {
    "Shopee": "shopee", "Mercado Livre": "mercado-livre",
    "C&A": "awin", "Decathlon": "awin", "KaBuM!": "awin",
}
COLUNAS = {
    "id", "categoria", "marca", "nome", "descricao", "loja", "programa",
    "link_afiliado", "validado_em", "autorizado",
}


def normalizar_oferta(linha):
    if None in linha or any(valor is None for valor in linha.values()):
        raise ValueError("número incorreto de campos")
    if linha["autorizado"].strip().lower() != "sim":
        return None
    item = {chave: valor.strip() for chave, valor in linha.items()}
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", item["id"]):
        raise ValueError("ID deve usar letras minúsculas, números e hífen")
    if item["categoria"] not in CATEGORIAS or LOJAS.get(item["loja"]) != item["programa"]:
        raise ValueError("categoria, loja ou programa sem correspondência")
    if any(not item[campo] for campo in ("marca", "nome", "descricao")):
        raise ValueError("marca, nome e descrição são obrigatórios")
    dia = date.fromisoformat(item["validado_em"])
    if dia > date.today():
        raise ValueError("data de validação futura")
    link = item["link_afiliado"]
    url = urlsplit(link)
    dominios = PROGRAMAS.get(item["programa"], set())
    if (url.scheme != "https" or url.netloc not in dominios
            or url.path in ("", "/") or any(c.isspace() for c in link)):
        raise ValueError("use o link HTTPS gerado pelo programa informado")
    if item["programa"] == "mercado-livre" and not url.path.startswith("/sec/"):
        raise ValueError("use um link de afiliado do Mercado Livre, não um anúncio comum")
    return {
        campo: item[campo]
        for campo in ("id", "categoria", "marca", "nome", "descricao", "loja", "link_afiliado")
    }


def carregar_ofertas(entrada):
    ofertas = []
    ids_e_links = set()
    with entrada.open(encoding="utf-8-sig", newline="") as arquivo:
        linhas = csv.DictReader(arquivo)
        if set(linhas.fieldnames or []) != COLUNAS:
            raise ValueError("as colunas do CSV não correspondem ao modelo")
        for linha in linhas:
            try:
                oferta = normalizar_oferta(linha)
                if oferta is None:
                    continue
                chaves = {oferta["id"], oferta["link_afiliado"]}
                if chaves & ids_e_links:
                    raise ValueError("ID ou link repetido")
                ofertas.append(oferta)
                ids_e_links.update(chaves)
            except ValueError as erro:
                raise ValueError(f"linha {linhas.line_num}: {erro}") from erro
    return ofertas


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("csv", type=Path)
    cli.add_argument("--saida", type=Path, default=SAIDA)
    args = cli.parse_args()
    try:
        ofertas = carregar_ofertas(args.csv)
    except (OSError, ValueError) as erro:
        cli.exit(1, f"{erro}\n")
    dados = json.dumps(ofertas, ensure_ascii=False, indent=2)
    temporario = args.saida.with_name(args.saida.name + ".tmp")
    temporario.write_text(f"window.NEXA_OFERTAS_APROVADAS = {dados};\n", encoding="utf-8")
    temporario.replace(args.saida)
    print(f"{len(ofertas)} ofertas autorizadas no catálogo.")


if __name__ == "__main__":
    main()
