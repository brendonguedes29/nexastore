from django.test import TestCase
from django.urls import reverse


class NavegacaoPublicaTest(TestCase):
    def test_voltar_das_telas_de_conta_abre_a_pagina_inicial(self):
        inicio = reverse("root_view")
        for rota, classe in (
            ("login_loja", "back"),
            ("criar_loja_publica", None),
            ("escolher_acesso", "voltar"),
        ):
            with self.subTest(rota=rota):
                resposta = self.client.get(reverse(rota))
                self.assertEqual(resposta.status_code, 200)
                label = (
                    "Voltar para a plataforma"
                    if rota == "escolher_acesso"
                    else "← Voltar para o site"
                )
                atributo = f' class="{classe}"' if classe else ""
                self.assertContains(
                    resposta, f'<a href="{inicio}"{atributo}>{label}</a>', html=True,
                )
        pagina_inicial = self.client.get(inicio)
        self.assertEqual(pagina_inicial.status_code, 200)
        self.assertNotIn("Location", pagina_inicial.headers)
        self.assertContains(pagina_inicial, "Qualidade no papel. Melhoria na prática.")
