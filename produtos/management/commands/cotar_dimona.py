"""Consulta disponibilidade e frete de referência. Não cria pedidos."""

import os
from decimal import Decimal, InvalidOperation
from types import SimpleNamespace

import requests
from django.core.management.base import BaseCommand, CommandError

from produtos.dimona import Dimona


class Command(BaseCommand):
    help = "Consulta os SKUs de ecobag e cota o envio de uma unidade."

    def handle(self, *args, **options):
        if os.getenv("NEXA_HOMOLOGACAO") != "1" or os.getenv("NEXA_PRODUCAO") == "1":
            raise CommandError("Comando exclusivo do ambiente de homologação.")

        try:
            dimona = Dimona(SimpleNamespace(slug=os.environ["DIMONA_LOJA"]))
        except (KeyError, ValueError) as erro:
            raise CommandError("Configuração ou loja Dimona indisponível.") from erro

        for sku in ("bolsaecom", "bolsaecog"):
            try:
                dados = dimona.consultar(f"sku/{sku}/availability")
                quantidades = self.extrair_quantidades(dados)
                if quantidades:
                    self.stdout.write(f"Dimona estoque {sku}: {', '.join(quantidades)}")
                else:
                    self.stdout.write(
                        f"Dimona estoque {sku}: resposta sem quantidade utilizável ({type(dados).__name__})."
                    )
            except (ValueError, requests.RequestException) as erro:
                self.registrar_erro(f"estoque {sku}", erro)

        for cidade, cep in (("Cascavel", "85810011"), ("Salvador", "40020020")):
            try:
                opcoes = dimona.fretes(cep, 1)
                if not isinstance(opcoes, list):
                    self.stdout.write(f"Dimona frete {cidade}: formato não reconhecido.")
                    continue
                cotacoes = []
                for opcao in opcoes:
                    try:
                        nome = str(opcao["name"]).replace("\n", " ")[:48]
                        valor = Decimal(str(opcao["value"]))
                        prazo = int(opcao["business_days"])
                        if valor.is_finite() and valor >= 0 and prazo >= 0:
                            cotacoes.append((valor, prazo, nome))
                    except (InvalidOperation, KeyError, TypeError, ValueError):
                        continue
                if not cotacoes:
                    self.stdout.write(f"Dimona frete {cidade}: nenhuma modalidade retornada.")
                for valor, prazo, nome in sorted(cotacoes)[:3]:
                    self.stdout.write(f"Dimona frete {cidade}: {nome}, R$ {valor:.2f}, trânsito {prazo} dias úteis.")
            except (ValueError, requests.RequestException) as erro:
                self.registrar_erro(f"frete {cidade}", erro)

    @staticmethod
    def extrair_quantidades(resultado):
        if not isinstance(resultado, dict):
            return []
        valores = []
        for cor, grade in resultado.items():
            if not isinstance(grade, dict) or not str(cor).isalnum():
                continue
            for tamanho, saldo in grade.items():
                if str(tamanho).isalnum() and str(saldo).isdigit():
                    valores.append(f"cor {cor}, tamanho {tamanho}, saldo {saldo}")
        return valores[:8]

    def registrar_erro(self, operacao, erro):
        texto = str(erro)
        if texto.startswith("Dimona HTTP ") and texto[-3:].isdigit():
            self.stdout.write(f"Dimona {operacao}: HTTP {texto[-3:]}.")
        else:
            self.stdout.write(f"Dimona {operacao}: consulta indisponível ({type(erro).__name__}).")
