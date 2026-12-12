import hashlib
import hmac
from decimal import Decimal as D
from unittest.mock import patch, Mock

from django.contrib.auth.models import User
from django.test import TestCase
from lojas.models import Loja
from lojas.views import confirmar_pagamento_por_referencia as confirmar
from .models import Comprador, ConfigFrete, Pedido, Produto, MovimentacaoEstoque, Expedicao
from .dimona import Dimona, importar, preco, sincronizar, preparar


@patch.dict("os.environ", DIMONA_LOJA="nexa", DIMONA_API_KEY="fake", MP_WEBHOOK_SECRET="test")
class Piloto(TestCase):
    def setUp(self):
        self.loja = Loja.objects.create(nome="Nexa", slug="nexa", dono=User.objects.create(username="dono"))
        self.c = Comprador.objects.create(loja=self.loja, usuario=User.objects.create(username="cliente"))
        self.client.force_login(self.c.usuario)
        ConfigFrete.objects.create(loja=self.loja, estado_origem="PR", valor_mesmo_estado=10,
                                   mp_connected=True, mp_user_id="12", mp_access_token="fake")
        self.p = Produto.objects.create(loja=self.loja, nome="Bolsa", estoque=3, preco=40)
        self.dados = dict(status="approved", id=17, external_reference="ABC", collector_id=12,
                          transaction_amount=40, currency_id="BRL")
        self.linha = dict(nome="Sacola", sku="001", referencia="11", cor="01", tamanho="02",
                          custo="25.20", descricao="Modelo de teste", arte="https://example.org/a.png")
        self.endereco = dict(cep_entrega="85800000", rua_entrega="Rua A", numero_entrega="1",
                             bairro_entrega="Centro", estado_entrega="PR", cidade_entrega="Cascavel",
                             forma_pagamento="pix", nome_cliente="Cliente", telefone="123")

    def pedido(self, produto=None):
        return Pedido.objects.create(loja=self.loja, comprador=self.c, produto=produto or self.p,
                                     referencia_pagamento="ABC", mp_payment_id="17", valor_total=40)

    def carrinho(self, *produtos):
        session = self.client.session
        session["ultima_loja_slug"] = "nexa"
        session["carrinho"] = {str(p.pk): 1 for p in produtos}
        session.save()

    def importar(self):
        importar(self.loja, [self.linha], Mock(saldo=lambda *args: 5), D(".12"), D(".25"))
        return Produto.objects.get(oferta__sku="001")

    def test_catalogo(self):
        self.assertEqual(self.importar().pk, self.importar().pk)
        self.assertFalse(self.importar().ativo)
        self.assertEqual(self.importar().preco, 40)
        with self.assertRaises(ValueError):
            preco(D("10"), D(".8"), D(".2"))

    def test_vitrine(self):
        self.assertContains(self.client.get("/", HTTP_HOST="nexa.nexastoreofficial.com.br"), "Bolsa")
        self.assertNotContains(self.client.get("/loja/nexa/?q=x"), "Bolsa")
        self.assertEqual(self.client.get(f"/produto/{self.p.pk}/").status_code, 200)

    def test_frete_unico(self):
        outro = Produto.objects.create(loja=self.loja, nome="Outra", preco=30, estoque=1)
        self.carrinho(self.p, outro)
        self.assertEqual(self.client.get("/carrinho/").status_code, 200)
        self.assertEqual(self.client.get("/checkout/").status_code, 200)
        r = self.client.post("/checkout/", self.endereco)
        self.assertEqual(r.status_code, 302, r.content[:250])
        self.assertEqual(sum(p.valor_total for p in Pedido.objects.all()), 80)
        self.assertEqual(Pedido.objects.filter(cep_entrega="85800000").count(), 2)
        self.assertEqual(self.client.get(r.url).status_code, 200)

    def test_estoque_insuficiente(self):
        self.p.estoque = 0
        self.p.save()
        self.carrinho(self.p)
        self.assertEqual(self.client.post("/checkout/", self.endereco).status_code, 409)
        self.assertFalse(Pedido.objects.exists())

    def test_pagamento_invalido(self):
        self.pedido()
        for chave, valor in dict(collector_id=9, currency_id="EUR", transaction_amount=1,
                                 status="pending", external_reference="XYZ", id=18).items():
            self.assertFalse(confirmar("ABC", dict(self.dados, **{chave: valor})))
        self.assertFalse(MovimentacaoEstoque.objects.exists())

    def test_fila_unica(self):
        p = self.importar()
        self.pedido(p)
        for _ in range(2):
            self.assertTrue(confirmar("ABC", self.dados))
        p.refresh_from_db()
        self.assertEqual(p.estoque, 4)
        self.assertEqual(MovimentacaoEstoque.objects.count(), 1)
        envio = Expedicao.objects.get()
        self.assertEqual(preparar(envio, "teste", {"serie":1}, 1)["items"][0]["dimona_sku_id"], "001")
        sincronizar(self.loja, Mock(saldo=lambda *args: 5))
        p.refresh_from_db()
        self.assertEqual(p.estoque, 4)

    def test_rollback(self):
        self.pedido()
        self.pedido(Produto.objects.create(loja=self.loja, nome="Outra", preco=40, estoque=0))
        with self.assertRaises(ValueError):
            confirmar("ABC", dict(self.dados, transaction_amount=80))
        self.assertFalse(MovimentacaoEstoque.objects.exists())
        self.assertFalse(Pedido.objects.filter(status_pagamento="pago").exists())

    @patch("lojas.views.requests.post")
    def test_cartao(self, post):
        self.pedido()
        post.return_value = Mock(status_code=201, json=lambda: self.dados)
        r = self.client.post("/api/cartao/", dict(referencia="ABC", transaction_amount=1,
                             payload=dict(token="fake", paymentMethodId="visa")), content_type="application/json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(post.call_args.kwargs["json"]["transaction_amount"], 40)
        self.assertEqual(MovimentacaoEstoque.objects.count(), 1)

    @patch("lojas.views.requests.get")
    def test_webhook(self, get):
        self.pedido()
        url = "/webhooks/mercadopago/?data.id=17"
        self.assertEqual(self.client.post(url).status_code, 403)
        get.assert_not_called()
        get.return_value.json.return_value = self.dados
        mac = hmac.new(b"test", b"id:17;request-id:abc;ts:1;", hashlib.sha256).hexdigest()
        for _ in range(2):
            r = self.client.post(url, headers={"x-signature": f"ts=1,v1={mac}", "x-request-id":"abc"})
            self.assertEqual(r.status_code, 200)
        self.assertEqual(MovimentacaoEstoque.objects.count(), 1)

    def test_isolamento(self):
        self.pedido()
        self.client.force_login(self.loja.dono)
        r = self.client.post("/api/pix/", dict(referencia="ABC"), content_type="application/json")
        self.assertEqual(r.status_code, 404)
        self.assertEqual(self.client.get("/simular-pagamento/ABC/").status_code, 404)

    @patch("produtos.dimona.requests.request")
    def test_dimona(self, request):
        api = Dimona(self.loja)
        request.return_value.status_code = 200
        request.return_value.json.return_value = {"01":{"02":3}}
        self.assertEqual(api.saldo("11", "01", "02"), 2)
        envio = Expedicao.objects.create(pedido=self.pedido(), codigo="010-20", sku="001")
        request.return_value.json.return_value = [dict(event_date={"date": "2026-10-02"}, status_name="Entregue"),
                                                  dict(event_date={"date": "2026-10-01"}, status_name="Em trânsito")]
        api.rastrear(envio)
        self.assertEqual(envio.etapa, "Entregue")

    @patch("produtos.dimona.requests.request")
    def test_frete_dimona(self, request):
        p = self.importar()
        p.ativo = True
        p.save()
        self.carrinho(p)
        self.assertEqual(self.client.post("/checkout/", self.endereco).status_code, 409)
        request.return_value = Mock(status_code=200, json=lambda: [dict(name="PAC", value=12,
                                                                       delivery_method_id=4, business_days=5)])
        with patch.dict("os.environ", DIMONA_CHECKOUT="1"):
            r = self.client.post("/checkout/", self.endereco)
            self.assertContains(r, "PAC")
            self.assertFalse(Pedido.objects.exists())
            r = self.client.post("/checkout/", dict(self.endereco, cotacao=r.context["cotacao"]))
            self.assertEqual(r.status_code, 302)
            self.assertEqual(Pedido.objects.get().valor_total, 52)

    @patch("lojas.views.requests.post")
    def test_pix(self, post):
        self.pedido()
        Pedido.objects.update(mp_payment_id=None)
        post.return_value = Mock(status_code=201, json=lambda: dict(id=17, point_of_interaction={
            "transaction_data":{"qr_code":"fake","qr_code_base64":"fake"}}))
        r = self.client.post("/api/pix/", dict(referencia="ABC"), content_type="application/json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(post.call_args.kwargs["json"]["transaction_amount"], 40)
        self.assertFalse(Expedicao.objects.exists())
        self.assertEqual(Pedido.objects.get().status_pagamento, "aguardando")

    def test_cadastro_login(self):
        from django.utils import timezone
        self.loja.data_vencimento_licenca = timezone.localdate()
        self.loja.save()
        self.client.logout()
        for url in ("/comprador/nexa/login/", "/comprador/nexa/cadastro/"):
            self.assertEqual(self.client.get(url).status_code, 200)
        self.assertRedirects(self.client.get("/home/"), "/loja/nexa/")
