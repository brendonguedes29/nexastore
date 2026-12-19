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
class LogisticaNoPainelTest(TestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_user(username="gestor-estoque-teste")
        self.company = Loja.objects.create(
            dono=self.owner, nome="Empresa demonstrativa", ativa=True,
            status_licenca="ativa",
            data_vencimento_licenca=timezone.localdate() + timedelta(days=30),
        )
        self.logistica = reverse("gestao_logistica_operacao")

    def test_entrada_pelo_laboratorio_sem_anunciar_loja(self):
        self.client.force_login(self.owner)
        lab = self.client.get(reverse("gestao_ferramentas"))
        self.assertContains(lab, "Diagnóstico 5S")
        self.assertContains(lab, "FMEA")
        self.assertContains(lab, f'href="{self.logistica}"')
        fmea = self.client.get(reverse("gestao_fmea"))
        self.assertContains(fmea, "Análise de Falhas")
        workspace = self.client.get(self.logistica)
        self.assertContains(workspace, "nexa-logistica-workspace")
        self.assertContains(workspace, "Conciliação de estoque")
        self.assertContains(workspace, 'href="/painel/ferramentas/"')
        self.assertContains(workspace, 'href="/painel/fmea/"')
        self.assertNotContains(workspace, "Voltar à NexaStore")
        self.assertIn("no-store", workspace.headers["Cache-Control"])
        self.assertEqual(self.client.post(self.logistica, {"sample": "local"}).status_code, 405)
        self.assertEqual(self.client.get("/qualidade-logistica.html").status_code, 404)

    def test_permissoes_herdadas(self):
        self.assertRedirects(
            self.client.get(self.logistica), f"/entrar/?next={self.logistica}",
            fetch_redirect_response=False,
        )
        sem_empresa = get_user_model().objects.create_user(username="sem-empresa")
        self.client.force_login(sem_empresa)
        self.assertEqual(self.client.get(self.logistica).status_code, 403)
        funcionario = get_user_model().objects.create_user(username="funcionario")
        Colaborador.objects.create(usuario=funcionario, loja=self.company, papel="colaborador")
        self.client.force_login(funcionario)
        self.assertEqual(self.client.get(self.logistica).status_code, 403)
        self.assertNotContains(
            self.client.get(reverse("gestao_ferramentas")), "Abrir logística",
        )

    def test_plano_inativo(self):
        self.company.status_licenca = "vencida"
        self.company.data_vencimento_licenca = timezone.localdate() - timedelta(days=2)
        self.company.save()
        self.client.force_login(self.owner)
        self.assertRedirects(
            self.client.get(self.logistica), reverse("gestao_dashboard"),
            fetch_redirect_response=False,
        )
