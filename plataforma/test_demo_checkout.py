from decimal import Decimal
from unittest.mock import Mock, patch

from django.core.cache import cache
from django.test import TestCase, override_settings

from produtos.models import Pedido
from plataforma.demo_checkout import pagar_em_homologacao


ENV = {"NEXA_MP_TEST_TOKEN": "TEST-fixture", "NEXA_MP_TEST_PUBLIC_KEY": "TEST-fixture",
       "NEXA_MP_TEST_RECEBEDOR": "12345"}


class CheckoutDemonstrativoTests(TestCase):
    def setUp(self):
        cache.clear()

    def tearDown(self):
        cache.clear()

    def test_ambiente_normal_nao_expoe_demonstracao(self):
        self.assertEqual(self.client.get("/simular-compra/").status_code, 404)

    @override_settings(NEXA_CHECKOUT_DEMO=True)
    @patch("plataforma.demo_checkout.Dimona")
    def test_cota_apenas_cep_autorizado_e_exibe_total(self, dimona):
        dimona.return_value.fretes.return_value = [
            {"name": "Stone", "value": "15.36", "business_days": 12},
            {"name": "PAC", "value": "25.44", "business_days": 14},
        ]
        resposta = self.client.get("/simular-compra/?cidade=cascavel&cep=11111111")
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.context["total"], Decimal("58.26"))
        dimona.return_value.fretes.assert_called_once_with("85810011", 1)
        self.assertEqual(self.client.get("/simular-compra/?cidade=11111111").status_code, 404)

    @patch.dict("os.environ", ENV)
    @patch("plataforma.demo_checkout.token_cartao_ficticio", return_value="cartao-token-test")
    @patch("lojas.views.requests.post")
    def test_cartao_existente_aprova_total_com_frete_e_descarta_pedido(self, api, _token):
        def resposta_mp(url, **kwargs):
            dados = kwargs["json"]
            self.assertEqual(dados["transaction_amount"], 58.26)
            self.assertEqual(kwargs["headers"]["Authorization"], "Bearer TEST-fixture")
            return Mock(status_code=201, json=lambda: {
                "id": 456, "external_reference": dados["external_reference"], "status": "approved",
                "currency_id": "BRL", "collector_id": 12345, "transaction_amount": 58.26, "live_mode": False,
            })

        api.side_effect = resposta_mp
        resultado = pagar_em_homologacao("trajeto-m", "cascavel", "cartao", Decimal("15.36"))
        self.assertIn("aprovado", resultado)
        self.assertFalse(Pedido.objects.exists())

    @patch.dict("os.environ", ENV)
    @patch("lojas.views.requests.post")
    def test_pix_existente_descarta_qr_e_pedido(self, api):
        api.return_value = Mock(status_code=201, json=lambda: {
            "id": 123, "point_of_interaction": {"transaction_data": {
                "qr_code": "SEGREDO-PIX", "qr_code_base64": "imagem",
            }},
        })
        resultado = pagar_em_homologacao("horizonte-g", "salvador", "pix", Decimal("16.50"))
        self.assertIn("pendente", resultado)
        self.assertNotIn("SEGREDO", resultado)
        self.assertFalse(Pedido.objects.exists())
