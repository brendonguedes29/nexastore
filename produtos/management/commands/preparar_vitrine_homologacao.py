import os
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from lojas.models import Loja
from produtos.models import Produto


class Command(BaseCommand):
    help = "Cria dois produtos fictícios na vitrine de demonstração."

    @transaction.atomic
    def handle(self, *args, **options):
        if os.getenv("NEXA_HOMOLOGACAO") != "1" or os.getenv("NEXA_PRODUCAO") == "1":
            raise CommandError("Comando exclusivo da homologação.")

        usuario, criado = get_user_model().objects.get_or_create(username="vitrine-homologacao")
        if criado:
            usuario.set_unusable_password()
            usuario.is_active = False
            usuario.save(update_fields=["password", "is_active"])

        loja, _ = Loja.objects.get_or_create(
            dono=usuario,
            defaults={
                "slug": "nexastore-homologacao",
                "nome": "NexaStore • Homologação",
                "banner_titulo": "Uma coleção para o dia a dia.",
                "banner_subtitulo": "Vitrine de demonstração com produtos e preços fictícios.",
            },
        )

        for nome, valor in (("Ecobag de algodão M", "39.90"), ("Ecobag de algodão G", "44.90")):
            Produto.objects.update_or_create(
                loja=loja,
                nome=nome,
                defaults={
                    "descricao": "Exemplo de produto para testar a navegação da loja.",
                    "preco": Decimal(valor),
                    "estoque": 3,
                    "ativo": True,
                },
            )
        self.stdout.write("Vitrine de homologação preparada.")
