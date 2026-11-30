from django.contrib import admin
from .models import Pedido, DetallePedido, Resena
from gestion.admin_base import ConsultaAdmin

class DetalleInline(admin.TabularInline):
    model = DetallePedido
    extra = 0
    can_delete = False
    readonly_fields = ('producto', 'cantidad', 'precio_unitario', 'unidad', 'lote', 'origen', 'fecha_cosecha')
    def has_add_permission(self, request, obj=None):
        return False
    def has_change_permission(self, request, obj=None):
        return False

@admin.register(Pedido)
class PedidoAdmin(ConsultaAdmin):
    list_display = ('id', 'restaurante', 'productor', 'estado', 'total', 'fecha', 'entrega_estimada')
    list_filter = ('estado', 'fecha', 'distrito_entrega')
    search_fields = ('=id', 'restaurante__nombre_comercial', 'productor__nombre_comercial')
    list_select_related = ('restaurante__usuario', 'productor__usuario')
    inlines = [DetalleInline]
    ordering = ('-fecha',)

@admin.register(DetallePedido)
class DetallePedidoAdmin(ConsultaAdmin):
    list_display = ('id', 'pedido', 'producto', 'cantidad', 'unidad', 'precio_unitario', 'lote')
    list_filter = ('unidad', 'pedido__estado')
    search_fields = ('=pedido__id', 'producto__nombre', 'lote', 'origen')
    list_select_related = ('pedido__restaurante', 'producto__productor')

@admin.register(Resena)
class ResenaAdmin(ConsultaAdmin):
    list_display = ('id', 'pedido', 'restaurante', 'agricultor', 'calificacion', 'fecha')
    list_filter = ('calificacion', 'fecha')
    search_fields = ('=pedido__id', 'pedido__restaurante__nombre_comercial', 'pedido__productor__nombre_comercial', 'comentario')
    list_select_related = ('pedido__restaurante', 'pedido__productor')
    @admin.display(description='Restaurante', ordering='pedido__restaurante__nombre_comercial')
    def restaurante(self, obj):
        return obj.pedido.restaurante.nombre_comercial
    @admin.display(description='Agricultor', ordering='pedido__productor__nombre_comercial')
    def agricultor(self, obj):
        return obj.pedido.productor.nombre_comercial
