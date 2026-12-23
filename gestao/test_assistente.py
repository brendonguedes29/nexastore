from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from gestao.models import Colaborador
from lojas.models import Loja


@override_settings(
    ALLOWED_HOSTS=["testserver"],
    STORAGES={
        **settings.STORAGES,
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    },
)
class AssistenteNexaTest(TestCase):
    def setUp(self):
        usuarios = get_user_model().objects
        self.responsavel = usuarios.create_user(username="gestor-assistente-teste")
        self.empresa = Loja.objects.create(
            dono=self.responsavel, nome="Empresa que não deve aparecer", ativa=True, status_licenca="ativa",
            data_vencimento_licenca=timezone.localdate() + timedelta(days=30),
        )
        self.colaborador = usuarios.create_user(username="colaborador-assistente-teste")
        self.perfil = Colaborador.objects.create(usuario=self.colaborador, loja=self.empresa)
        self.rota = reverse("gestao_assistente")

    def test_modulo_autenticado_local_sem_dados_da_empresa(self):
        self.assertEqual(self.rota, "/painel/assistente/")
        self.assertEqual(self.client.get(self.rota).status_code, 302)
        self.client.force_login(self.responsavel)
        resposta = self.client.get(self.rota)
        self.assertContains(resposta, "Assistente Nexa")
        self.assertContains(resposta, "Roteiro por regras")
        self.assertContains(resposta, "Ativar IA local e gerar")
        self.assertContains(resposta, "Sugestão de investigação, não causa comprovada.")
        self.assertContains(resposta, "assistente.js")
        self.assertNotContains(resposta, self.empresa.nome)
        self.assertNotContains(resposta, self.responsavel.username)
        self.assertNotContains(resposta, "<textarea")
        self.assertNotContains(resposta, "<form")
        self.assertIn("connect-src 'none'", resposta.headers["Content-Security-Policy"])
        self.assertIn("form-action 'none'", resposta.headers["Content-Security-Policy"])
        self.assertIn("no-store", resposta.headers["Cache-Control"])
        self.assertEqual(self.client.post(self.rota, {"texto": "Teste fictício"}).status_code, 405)

    def test_somente_gestores_aprovados_e_ativos(self):
        self.client.force_login(self.colaborador)
        self.assertEqual(self.client.get(self.rota).status_code, 403)
        self.perfil.papel = "gestor_empresa"
        self.perfil.save(update_fields=["papel"])
        self.assertEqual(self.client.get(self.rota).status_code, 200)
        self.perfil.status_cadastro = "pendente"
        self.perfil.save(update_fields=["status_cadastro"])
        self.assertEqual(self.client.get(self.rota).status_code, 403)
        self.perfil.status_cadastro = "aprovado"
        self.perfil.ativo = False
        self.perfil.save(update_fields=["status_cadastro", "ativo"])
        self.assertEqual(self.client.get(self.rota).status_code, 403)
        sem_empresa = get_user_model().objects.create_user(username="sem-empresa-teste")
        self.client.force_login(sem_empresa)
        self.assertEqual(self.client.get(self.rota).status_code, 403)

    def test_licenca_inativa_redireciona_o_gestor(self):
        self.empresa.status_licenca = "vencida"
        self.empresa.data_vencimento_licenca = timezone.localdate() - timedelta(days=2)
        self.empresa.save(update_fields=["status_licenca", "data_vencimento_licenca"])
        self.client.force_login(self.responsavel)
        self.assertRedirects(self.client.get(self.rota), reverse("gestao_dashboard"), fetch_redirect_response=False)
