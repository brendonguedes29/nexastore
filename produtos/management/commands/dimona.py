import csv
from decimal import Decimal
from django.core.management.base import BaseCommand
from lojas.models import Loja
from produtos.dimona import Dimona, importar, sincronizar


class Command(BaseCommand):
    help = "Importa tabela revisada ou atualiza estoque e rastreamento da Dimona"

    def add_arguments(self, parser):
        parser.add_argument("loja")
        parser.add_argument("--csv")
        parser.add_argument("--taxas", type=Decimal, default=Decimal(".12"))
        parser.add_argument("--margem", type=Decimal, default=Decimal(".25"))

    def handle(self, **op):
        loja = Loja.objects.get(slug=op["loja"])
        api = Dimona(loja)
        if op["csv"]:
            with open(op["csv"], encoding="utf-8-sig", newline="") as arquivo:
                importar(loja, csv.DictReader(arquivo), api, op["taxas"], op["margem"])
        else:
            sincronizar(loja, api)
        self.stdout.write("Sincronização concluída")
