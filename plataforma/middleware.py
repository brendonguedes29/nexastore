class SubdominioMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        host = request.get_host().split(":")[0].lower()
        request.loja = None

        from lojas.models import Loja

        loja = Loja.objects.filter(dominio=host).first()

        if not loja and host.endswith(".nexastoreofficial.com.br"):
            subdominio = host.replace(".nexastoreofficial.com.br", "").strip()

            if subdominio and subdominio != "www":
                loja = Loja.objects.filter(slug=subdominio).first()

        request.loja = loja

        return self.get_response(request)

class VitrineHomologacaoMiddleware:
    """Liberar apenas consulta à vitrine pública do ambiente demonstrativo."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        from django.conf import settings
        from django.http import HttpResponse
        import re

        if request.path == "/simular-compra/" and settings.NEXA_CHECKOUT_DEMO:
            return self.get_response(request)

        rota_publica = (
            request.path == "/" or request.path.startswith("/static/")
            or re.fullmatch(r"/produto/[0-9]+/", request.path)
        )
        if request.method not in ("GET", "HEAD") or not rota_publica:
            return HttpResponse(
                "Vitrine de homologação. Vendas e cadastro estão desativados.",
                status=403,
            )
        return self.get_response(request)
