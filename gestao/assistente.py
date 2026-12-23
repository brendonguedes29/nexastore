"""Página experimental desacoplada: nenhuma rota para enviar ou guardar prompts."""
from django.contrib.auth.decorators import login_required
from django.core.exceptions import ObjectDoesNotExist, PermissionDenied
from django.shortcuts import redirect, render
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe

from .views import _empresa, _licenca_ativa


@never_cache
@require_safe
@login_required
def pagina(request):
    perfil = getattr(request.user, "perfil_colaborador", None)
    if perfil is not None and (
        perfil.papel != "gestor_empresa" or not perfil.ativo or perfil.status_cadastro != "aprovado"
    ):
        raise PermissionDenied
    try:
        loja = _empresa(request)
    except ObjectDoesNotExist as exc:
        raise PermissionDenied from exc
    if not _licenca_ativa(loja):
        return redirect("gestao_dashboard")
    resposta = render(request, "gestao/assistente.html")
    resposta["Content-Security-Policy"] = (
        "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; "
        "form-action 'none'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'"
    )
    resposta["Referrer-Policy"] = "no-referrer"
    resposta["X-Robots-Tag"] = "noindex, nofollow"
    return resposta
