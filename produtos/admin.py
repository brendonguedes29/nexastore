from lojas.admin import custom_admin_site
from django.contrib import admin
from .models import Produto, ProdutoImagem


class ProdutoImagemInline(admin.TabularInline):
    model = ProdutoImagem
    extra = 3  # quantidade de campos extras pra upload
    fields = ("imagem", "ordem")
    ordering = ("ordem",)


@admin.register(Produto)
class ProdutoAdmin(admin.ModelAdmin):
    list_display = ("nome", "loja", "preco", "ativo")
    list_filter = ("loja", "ativo")
    search_fields = ("nome",)

    inlines = [ProdutoImagemInline]
from .models import Expedicao, OfertaDimona


@admin.register(Expedicao, site=custom_admin_site)
class ExpedicaoAdmin(admin.ModelAdmin):
    list_display = ("pedido", "sku", "codigo", "etapa", "atualizado")
    readonly_fields = ("pedido", "sku", "arte", "etapa", "atualizado")

    def has_add_permission(self, request):
        return False


custom_admin_site.register(OfertaDimona)
custom_admin_site.register(Produto, ProdutoAdmin)
