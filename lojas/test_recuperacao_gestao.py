from html import unescape
import re
from unittest.mock import patch
from urllib.parse import urlsplit

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.urls import reverse


@override_settings(PLATFORM_BASE_URL="https://gestao.example.test")
class RecuperacaoGestaoTest(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="conta-demo", email="conta@example.test", password="senha-original-fixture",
        )
        self.pedido = reverse("recuperar_acesso_loja")
        self.confirma = reverse("recuperar_acesso_enviado")

    def test_links_nas_tres_telas_de_entrada(self):
        for rota in ("login_loja", "criar_loja_publica", "escolher_acesso"):
            with self.subTest(rota=rota):
                resposta = self.client.get(reverse(rota))
                self.assertContains(resposta, f'href="{self.pedido}"')
                self.assertContains(resposta, "Esqueci minha senha")

    @patch("lojas.views.enviar_email")
    def test_resposta_uniforme_email_ausente_e_falha(self, enviar):
        ausente = self.client.post(self.pedido, {"email": "ausente@example.test"})
        enviar.assert_not_called()
        enviar.side_effect = RuntimeError("sintetico")
        with self.assertLogs("lojas.views", level="WARNING") as logs:
            falha = self.client.post(self.pedido, {"email": self.user.email})
        self.assertEqual(logs.output, ["WARNING:lojas.views:recuperacao_gestao_envio_indisponivel"])
        for resposta in (ausente, falha):
            self.assertRedirects(resposta, self.confirma)
        etapa = self.client.get(self.confirma)
        self.assertContains(etapa, "Confira sua caixa de entrada")
        self.assertNotContains(etapa, self.user.email)
        self.assertNotContains(etapa, "E-mail enviado com sucesso.")
        invalido = self.client.post(self.pedido, {"email": "nao-e-email"})
        self.assertEqual(invalido.status_code, 200)
        self.assertTrue(invalido.context["form"].errors["email"])
        enviar.assert_called_once()

    @patch("lojas.views.enviar_email")
    def test_token_unico_e_validacao_da_nova_senha(self, enviar):
        self.assertRedirects(self.client.post(self.pedido, {"email": self.user.email}), self.confirma)
        destinatario, _, html = enviar.call_args.args
        self.assertEqual(destinatario, self.user.email)
        url = urlsplit(unescape(re.search(r'href="([^"]+/login/redefinir/[^"]+)"', html)[1]))
        self.assertEqual((url.scheme, url.netloc), ("https", "gestao.example.test"))
        token_path = url.path
        aterrissagem = self.client.get(token_path)
        limpa = aterrissagem["Location"]
        self.assertTrue(limpa.endswith("/set-password/"))
        self.assertNotEqual(limpa, token_path)
        self.assertContains(self.client.get(limpa), "Crie sua nova senha")
        for primeiro, segundo, campo in (
            ("senha-ficticia-1", "senha-ficticia-2", "new_password2"),
            ("curta", "curta", "new_password1"),
        ):
            erro = self.client.post(limpa, {"new_password1": primeiro, "new_password2": segundo})
            self.assertEqual(erro.status_code, 200)
            self.assertTrue(erro.context["form"].errors[campo])
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("senha-original-fixture"))
        sucesso = self.client.post(limpa, {"new_password1": "senha-nova-fixture", "new_password2": "senha-nova-fixture"})
        self.assertRedirects(sucesso, reverse("redefinir_senha_concluida"))
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("senha-nova-fixture"))
        self.assertContains(self.client.get(token_path), "Link inválido ou expirado")
        falso = reverse("redefinir_senha_loja", kwargs={"uidb64": "naoexiste", "token": "invalido"})
        self.assertContains(self.client.get(falso), "Link inválido ou expirado")
