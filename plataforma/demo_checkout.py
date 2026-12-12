"""Checkout público de homologação com pagador e endereço fictícios."""

import os
from decimal import Decimal, InvalidOperation
from types import SimpleNamespace
from uuid import uuid4

import requests
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured
from django.db import transaction
from django.http import Http404
from django.shortcuts import render
from django.test import RequestFactory
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods

from lojas.models import Loja
from lojas.views import criar_pagamento_cartao, criar_pagamento_pix
from produtos.dimona import Dimona
from produtos.models import Comprador, ConfigFrete, Pedido, Produto


ITENS = {
    "trajeto-m": ("Ecobag Trajeto M", Decimal("42.90")),
    "horizonte-g": ("Ecobag Horizonte G", Decimal("49.90")),
}
CEPS = {
    "cascavel": ("Cascavel/PR", "85810011", "PR"),
    "salvador": ("Salvador/BA", "40020020", "BA"),
}
EMAIL_TESTE = "comprador-nexa@example.com"
DOCUMENTO_TESTE = "12345678909"


def credenciais_teste():
    token = os.getenv("NEXA_MP_TEST_TOKEN", "")
    chave = os.getenv("NEXA_MP_TEST_PUBLIC_KEY", "")
    recebedor = os.getenv("NEXA_MP_TEST_RECEBEDOR", "")
    if not all((token.startswith("TEST-"), chave.startswith("TEST-"), recebedor.isdecimal())):
        raise ImproperlyConfigured("Credenciais sandbox não configuradas.")
    return token, chave, recebedor


def cotar_entrega(cidade):
    chave_cache = f"nexa-demo-entrega-{cidade}"
    cotacao = cache.get(chave_cache)
    if cotacao is not None:
        return cotacao
    loja = SimpleNamespace(slug=os.environ.get("DIMONA_LOJA"))
    opcoes = Dimona(loja).fretes(CEPS[cidade][1], 1)
    candidatas = []
    for opcao in opcoes:
        try:
            valor = Decimal(str(opcao["value"]))
            dias = int(opcao["business_days"])
            if valor.is_finite() and Decimal(0) <= valor <= Decimal(300) and 0 <= dias <= 60:
                candidatas.append((valor.quantize(Decimal(".01")), dias, str(opcao["name"])[:60]))
        except (InvalidOperation, ValueError, KeyError, TypeError):
            continue
    if not candidatas:
        raise ValueError("Nenhuma opção disponível.")
    valor, dias, transportadora = min(candidatas)
    cotacao = {"valor": valor, "dias": dias, "transportadora": transportadora}
    cache.set(chave_cache, cotacao, timeout=300)
    return cotacao


def token_cartao_ficticio(chave):
    # Dados do cartão Visa oficial do Mercado Pago para transações de teste.
    resposta = requests.post(
        "https://api.mercadopago.com/v1/card_tokens",
        params={"public_key": chave},
        json={
            "card_number": "4235647728025682",
            "expiration_month": 11,
            "expiration_year": 2030,
            "security_code": "123",
            "cardholder": {"name": "APRO", "identification": {"type": "CPF", "number": DOCUMENTO_TESTE}},
        },
        timeout=15,
        allow_redirects=False,
    )
    if not resposta.ok:
        raise ValueError("Cartão de teste indisponível.")
    return resposta.json()["id"]


@transaction.atomic
def pagar_em_homologacao(item, cidade, metodo, frete):
    """Usa a criação de Pix e a confirmação de cartão da loja com um pedido descartável."""
    token, chave, recebedor = credenciais_teste()
    referencia = "DEMO-" + uuid4().hex
    usuario = get_user_model().objects.create(username=referencia, email=EMAIL_TESTE)
    loja = Loja.objects.create(dono=usuario, nome="NexaStore Teste")
    comprador = Comprador.objects.create(usuario=usuario, loja=loja)
    ConfigFrete.objects.create(loja=loja, mp_connected=True, mp_user_id=recebedor,
                               mp_access_token=token, mp_public_key=chave)
    nome, preco = ITENS[item]
    produto = Produto.objects.create(loja=loja, nome=nome, preco=preco, estoque=1)
    pedido = Pedido.objects.create(loja=loja, produto=produto, comprador=comprador,
                                   nome_cliente="Comprador de teste", quantidade=1,
                                   forma_pagamento=metodo, cep_entrega=CEPS[cidade][1],
                                   valor_frete=frete, valor_total=preco + frete,
                                   referencia_pagamento=referencia)
    dados = {"referencia": referencia}
    if metodo == "cartao":
        dados["payload"] = {"token": token_cartao_ficticio(chave), "paymentMethodId": "visa",
                            "cardholderName": "APRO", "identificationType": "CPF",
                            "identificationNumber": DOCUMENTO_TESTE}
    handler = criar_pagamento_cartao if metodo == "cartao" else criar_pagamento_pix
    pedido_de_teste = RequestFactory().post("/api/" + metodo + "/", data=dados, content_type="application/json")
    pedido_de_teste.user = usuario
    resposta = handler(pedido_de_teste)
    pedido.refresh_from_db()
    aprovado = metodo == "cartao" and resposta.status_code == 200 and pedido.status_pagamento == "pago"
    pix_gerado = metodo == "pix" and resposta.status_code == 200 and bool(pedido.mp_qr_code)
    transaction.set_rollback(True)
    if aprovado:
        return "Cartão de teste aprovado e pedido conferido pelo checkout da NexaStore."
    if pix_gerado:
        return "Pix de teste gerado. A cobrança de teste fica pendente e o QR não é exibido."
    raise ValueError("O Mercado Pago ainda não confirmou este teste.")


@never_cache
@require_http_methods(["GET", "POST"])
def simular_compra(request):
    if not getattr(settings, "NEXA_CHECKOUT_DEMO", False):
        raise Http404
    dados = request.POST if request.method == "POST" else request.GET
    item = dados.get("item", "trajeto-m")
    cidade = dados.get("cidade", "cascavel")
    if item not in ITENS or cidade not in CEPS:
        raise Http404
    nome, preco = ITENS[item]
    contexto = {"itens": ITENS, "cidades": CEPS, "item": item, "cidade": cidade,
                "nome": nome, "preco": preco}
    try:
        cotacao = cotar_entrega(cidade)
    except (ValueError, TypeError, KeyError, requests.RequestException):
        contexto["erro"] = "A cotação da Dimona está indisponível neste momento."
        return render(request, "demo_checkout.html", contexto, status=503)

    contexto.update(cotacao=cotacao, total=preco + cotacao["valor"])
    if request.method == "POST":
        metodo = dados.get("metodo")
        if metodo not in ("pix", "cartao"):
            contexto["erro"] = "Selecione Pix ou cartão de teste."
            return render(request, "demo_checkout.html", contexto, status=400)
        if not cache.add("nexa-demo-pagamento-limite", True, timeout=30):
            contexto["erro"] = "Aguarde 30 segundos para iniciar outro pagamento de teste."
            return render(request, "demo_checkout.html", contexto, status=429)
        try:
            contexto["resultado"] = pagar_em_homologacao(item, cidade, metodo, cotacao["valor"])
        except (ValueError, KeyError, ImproperlyConfigured, requests.RequestException):
            contexto["erro"] = "O pagamento de teste não foi confirmado. Não houve cobrança real."
            return render(request, "demo_checkout.html", contexto, status=503)
    return render(request, "demo_checkout.html", contexto)
