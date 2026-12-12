"""Verifica a API de pagamentos do Mercado Pago com credenciais TEST."""
import os
from datetime import date
from uuid import uuid4

import requests
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Verifica cartão e Pix no ambiente de teste, sem cobrança real."

    def handle(self, *args, **options):
        acesso = os.getenv("NEXA_MP_TEST_TOKEN", "")
        chave = os.getenv("NEXA_MP_TEST_PUBLIC_KEY", "")
        if os.getenv("NEXA_HOMOLOGACAO") != "1" or os.getenv("NEXA_PRODUCAO") == "1":
            raise CommandError("Comando exclusivo da homologação.")
        if not acesso.startswith("TEST-") or not chave.startswith("TEST-"):
            raise CommandError("As duas credenciais precisam ser do ambiente TEST.")

        # Número, documento e titular da tabela oficial de cartões de teste.
        documento = {"type": "CPF", "number": "12345678909"}
        tentativa = uuid4().hex
        comum = {
            "transaction_amount": 10.0,
            "external_reference": "NEXA-TESTE-" + tentativa,
            "payer": {"email": "comprador-nexa@example.com", "identification": documento},
        }
        with requests.Session() as sessao:
            try:
                token = sessao.post(
                    "https://api.mercadopago.com/v1/card_tokens",
                    params={"public_key": chave},
                    json={
                        "card_number": "4235647728025682",
                        "expiration_month": 11,
                        "expiration_year": max(2030, date.today().year + 1),
                        "security_code": "123",
                        "cardholder": {"name": "APRO", "identification": documento},
                    },
                    timeout=20,
                    allow_redirects=False,
                )
                token_cartao = token.json().get("id") if token.ok else None
                self.stdout.write(f"Token de cartão de teste: HTTP {token.status_code}.")
                if token_cartao:
                    self.validar(sessao, acesso, tentativa + "-cartao", {
                        **comum, "token": token_cartao, "payment_method_id": "visa", "installments": 1,
                    }, "Cartão")
                self.validar(sessao, acesso, tentativa + "-pix", {
                    **comum, "payment_method_id": "pix",
                }, "Pix")
            except (ValueError, requests.RequestException) as erro:
                raise CommandError(f"Falha de comunicação com a API ({type(erro).__name__}).") from None

    def validar(self, sessao, acesso, chave, dados, metodo):
        resposta = sessao.post(
            "https://api.mercadopago.com/v1/payments",
            headers={"Authorization": f"Bearer {acesso}", "X-Idempotency-Key": chave},
            json=dados, timeout=20, allow_redirects=False,
        )
        resultado = resposta.json()
        if resultado.get("live_mode") is True:
            raise CommandError("Resposta de produção inesperada.")
        estado = resultado.get("status")
        if estado not in {"approved", "pending", "in_process", "rejected", "cancelled"}:
            estado = "sem_status"
        qr = bool(resultado.get("point_of_interaction", {}).get("transaction_data", {}).get("qr_code"))
        detalhe = resultado.get("status_detail") or resultado.get("error")
        detalhes_validos = {"bad_request", "unauthorized", "forbidden", "cc_rejected_other_reason"}
        detalhe = detalhe if detalhe in detalhes_validos else "indisponível"
        self.stdout.write(f"{metodo} de teste: HTTP {resposta.status_code}, {estado}, QR={qr}, detalhe={detalhe}.")
