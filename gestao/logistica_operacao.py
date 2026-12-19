"""Workspace local do painel de logística, separado da loja de ofertas."""

from django.contrib.auth.decorators import login_required
from django.core.exceptions import ObjectDoesNotExist, PermissionDenied
from django.shortcuts import redirect, render
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe

from .views import _empresa, _licenca_ativa


@never_cache
@require_safe
@login_required
def workspace(request):
    perfil = getattr(request.user, "perfil_colaborador", None)
    if perfil and perfil.papel != "gestor_empresa":
        raise PermissionDenied
    try:
        loja = _empresa(request)
    except ObjectDoesNotExist as exc:
        raise PermissionDenied from exc
    if not _licenca_ativa(loja):
        return redirect("gestao_dashboard")
    return render(request, "gestao/logistica_operacao.html", {"loja": loja})
