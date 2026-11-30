from django.contrib import admin
from .models import Bloqueo, Favorito, Evento, Auditoria, Historial, Cotizacion, Mensaje, Recurrente

from .admin_base import ConsultaAdmin

@admin.register(Bloqueo)
class BloqueoAdmin(ConsultaAdmin):
    list_display = ('id', 'agricultor', 'fecha', 'motivo')
    list_filter = ('fecha', 'agricultor__distrito')
    search_fields = ('agricultor__nombre_comercial', 'motivo')
    list_select_related = ('agricultor__usuario',)
    ordering = ('-fecha',)

@admin.register(Favorito)
class FavoritoAdmin(ConsultaAdmin):
    list_display = ('id', 'restaurante', 'agricultor')
    list_filter = ('restaurante__distrito', 'agricultor__distrito')
    search_fields = ('restaurante__nombre_comercial', 'agricultor__nombre_comercial')
    list_select_related = ('restaurante__usuario', 'agricultor__usuario')

@admin.register(Evento)
class EventoAdmin(ConsultaAdmin):
    list_display = ('titulo', 'usuario', 'leido', 'creado')
    list_filter = ('leido', 'creado')
    search_fields = ('titulo', 'mensaje', 'usuario__username')
    list_select_related = ('usuario',)
    ordering = ('-creado',)

@admin.register(Auditoria)
class AuditoriaAdmin(ConsultaAdmin):
    list_display = ('creado', 'actor', 'accion', 'objetivo')
    list_filter = ('accion', 'creado')
    search_fields = ('actor__username', 'accion', 'objetivo', 'detalle')
    list_select_related = ('actor',)
    ordering = ('-creado',)

@admin.register(Historial)
class HistorialAdmin(ConsultaAdmin):
    list_display = ('pedido', 'estado', 'actor', 'creado')
    list_filter = ('estado', 'creado')
    search_fields = ('=pedido__id', 'actor__username', 'detalle')
    list_select_related = ('pedido__restaurante', 'actor')
    ordering = ('-creado',)

@admin.register(Cotizacion)
class CotizacionAdmin(ConsultaAdmin):
    list_display = ('id', 'restaurante', 'agricultor', 'estado', 'importe', 'creado')
    list_filter = ('estado', 'creado', 'agricultor__distrito')
    search_fields = ('restaurante__nombre_comercial', 'agricultor__nombre_comercial', 'solicitud', 'respuesta')
    list_select_related = ('restaurante__usuario', 'agricultor__usuario')
    ordering = ('-creado',)

@admin.register(Mensaje)
class MensajeAdmin(ConsultaAdmin):
    list_display = ('id', 'pedido', 'autor', 'creado')
    list_filter = ('creado', 'pedido__estado')
    search_fields = ('=pedido__id', 'autor__username', 'texto')
    list_select_related = ('pedido__restaurante', 'autor')
    ordering = ('-creado',)

@admin.register(Recurrente)
class RecurrenteAdmin(ConsultaAdmin):
    list_display = ('id', 'restaurante', 'pedido', 'proxima', 'cada_dias', 'activo')
    list_filter = ('activo', 'proxima', 'cada_dias')
    search_fields = ('restaurante__nombre_comercial', '=pedido__id')
    list_select_related = ('restaurante__usuario', 'pedido__restaurante')
    ordering = ('proxima',)
