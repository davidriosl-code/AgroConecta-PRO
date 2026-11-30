from django.contrib import admin
from .models import Producto
from gestion.admin_base import ConsultaAdmin

@admin.register(Producto)
class ProductoAdmin(ConsultaAdmin):
    list_display = ('nombre', 'productor', 'categoria', 'precio', 'stock', 'unidad', 'disponible', 'cosecha')
    list_filter = ('disponible', 'unidad', 'categoria', 'productor__distrito')
    search_fields = ('nombre', 'descripcion', 'productor__nombre_comercial', 'lote')
    list_select_related = ('productor__usuario',)
