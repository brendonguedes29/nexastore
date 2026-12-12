"""Piloto por loja. Nenhum método transmite compras ao fornecedor."""
import os
import re
from decimal import Decimal, ROUND_UP
from django.db import transaction
from django.utils import timezone
from datetime import timedelta
import requests

from .models import OfertaDimona, Produto, Expedicao


def preco(custo, taxas, margem):
    if not (custo.is_finite() and 0 < custo <= 999999 and taxas >= 0
            and margem > 0 and taxas + margem < 1):
        raise ValueError("Custo ou percentuais inválidos")
    return (custo / (1 - taxas - margem)).quantize(Decimal(".01"), rounding=ROUND_UP)


def identificador(valor):
    if not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", valor):
        raise ValueError("Identificador inválido")
    return valor


class Dimona:
    base = "https://admin.camisadimona.com.br/api/v2/"

    def __init__(self, loja):
        if loja.slug != os.environ.get("DIMONA_LOJA") or not os.environ.get("DIMONA_API_KEY"):
            raise ValueError("Configure a loja e a chave da Dimona")
        self.headers = {"api-key": os.environ["DIMONA_API_KEY"], "Accept": "application/json"}

    def consultar(self, rota, dados=None):
        resposta = requests.request("GET" if dados is None else "POST", self.base + rota,
                                    headers=self.headers, json=dados, timeout=(4, 12),
                                    allow_redirects=False)
        if resposta.status_code != 200:
            raise ValueError(f"Dimona HTTP {resposta.status_code}")
        return resposta.json()

    def saldo(self, ref, cor, tamanho):
        dados = self.consultar(f"sku/{identificador(ref)}/availability")
        qtd = dados[cor][tamanho]
        if not re.fullmatch(r"[0-9]{1,8}", str(qtd)):
            raise ValueError("Estoque inválido")
        return max(0, int(qtd) - 1)

    def fretes(self, cep, quantidade):
        cep = cep.replace("-", "").strip()
        if not re.fullmatch(r"[0-9]{8}", cep) or quantidade < 1:
            raise ValueError("CEP ou quantidade inválidos")
        return self.consultar("shipping", {"zipcode": cep, "quantity": str(quantidade)})

    def rastrear(self, envio):
        eventos = self.consultar(f"order/{identificador(envio.codigo)}/tracking")
        if eventos:
            recente = max(eventos, key=lambda e: e["event_date"]["date"])
            envio.etapa = recente["status_name"][:100]
            envio.save(update_fields=["etapa", "atualizado"])


@transaction.atomic
def importar(loja, linhas, api, taxas, margem):
    vistos = set()
    for linha in linhas:
        sku = identificador(linha["sku"])
        if sku in vistos or not linha["arte"].startswith("https://") or not linha["nome"].strip():
            raise ValueError("SKU duplicado, arte ou nome inválido")
        vistos.add(sku)
        oferta = OfertaDimona.objects.select_for_update().filter(loja=loja, sku=sku).first()
        produto = oferta.produto if oferta else Produto(loja=loja, ativo=False)
        if produto.loja_id != loja.id:
            raise ValueError("Loja divergente")
        produto.nome = linha["nome"]
        produto.descricao = linha["descricao"]
        produto.custo = Decimal(linha["custo"])
        produto.preco = preco(produto.custo, taxas, margem)
        produto.estoque = api.saldo(linha["referencia"], linha["cor"], linha["tamanho"])
        produto.ativo = False  # tabela nova exige revisão de preço e imagem
        produto.full_clean()
        produto.save()
        campos = {k: linha[k] for k in ("referencia", "cor", "tamanho", "arte")}
        OfertaDimona.objects.update_or_create(loja=loja, sku=sku, defaults=dict(produto=produto, **campos))
    if not vistos:
        raise ValueError("Arquivo vazio")


def sincronizar(loja, api):
    for item in OfertaDimona.objects.filter(loja=loja):
        saldo = api.saldo(item.referencia, item.cor, item.tamanho)
        with transaction.atomic():
            produto = Produto.objects.select_for_update().get(pk=item.produto_id, loja=loja)
            pendentes = Expedicao.objects.filter(pedido__produto=produto, codigo="")
            reserva = sum(x.pedido.quantidade for x in pendentes.select_related("pedido"))
            produto.estoque = max(0, saldo - reserva)
            produto.save(update_fields=["estoque"])
            item.save(update_fields=["atualizado"])
    for envio in Expedicao.objects.filter(pedido__loja=loja).exclude(codigo=""):
        api.rastrear(envio)


def disponivel(oferta, quantidade):
    return (oferta.atualizado >= timezone.now() - timedelta(minutes=30)
            and oferta.produto.estoque >= quantidade > 0)


def preparar(envio, documento, nota, metodo):
    """Rascunho V3 em memória. Não grava documento nem envia a ordem."""
    p = envio.pedido
    if p.status_pagamento != "pago" or envio.codigo or not documento or not nota or not metodo:
        raise ValueError("Expedição incompleta ou já vinculada")
    return dict(order_id=f"{p.referencia_pagamento}-{p.pk}", customer_name=p.nome_cliente,
                customer_document=documento, customer_email=p.comprador.usuario.email,
                delivery_method_id=str(metodo), nfe=nota,
                items=[dict(name=p.produto.nome, sku=envio.sku, qty=p.quantidade,
                            dimona_sku_id=envio.sku, designs=dict(front=envio.arte))],
                address=dict(street=p.rua_entrega, number=p.numero_entrega,
                             complement=p.complemento_entrega, city=p.cidade_entrega,
                             state=p.estado_entrega, zipcode=p.cep_entrega,
                             neighborhood=p.bairro_entrega, phone=p.telefone, country="BR"))
