from datetime import timedelta
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from .models import Evento,Historial,Recurrente
from pedidos.models import Pedido
from productos.models import Producto

ACTIVOS=['pendiente','confirmado','preparando','en_camino']
TRANSICIONES={'productor':{'pendiente':['confirmado','cancelado'],'confirmado':['preparando','cancelado'],'preparando':['en_camino','cancelado']},'restaurante':{'pendiente':['cancelado'],'en_camino':['entregado']},'admin':{'pendiente':['confirmado','cancelado'],'confirmado':['preparando','cancelado'],'preparando':['en_camino','cancelado'],'en_camino':['entregado']}}
def aviso(user,titulo,mensaje=''):
    Evento.objects.create(usuario=user,titulo=titulo,mensaje=mensaje)
def registrar(p,actor=None,detalle=''):
    Historial.objects.create(pedido=p,actor=actor,estado=p.estado,detalle=detalle)
    for user in [p.productor.usuario,p.restaurante.usuario]:
        if not actor or user.pk!=actor.pk: aviso(user,f'Pedido #{p.pk}: {p.get_estado_display()}',detalle)
def devolver(p):
    for d in p.detalles.order_by('producto_id'):
        Producto.objects.filter(pk=d.producto_id).update(stock=F('stock')+d.cantidad)
def vencimientos():
    ahora=timezone.now()
    for pk in Pedido.objects.filter(estado='pendiente',vence_en__lte=ahora).values_list('pk',flat=True):
        with transaction.atomic():
            p=Pedido.objects.select_for_update().filter(pk=pk,estado='pendiente',vence_en__lte=ahora).first()
            if p:
                devolver(p);p.estado='cancelado';p.motivo_cancelacion='Venció el plazo de confirmación';p.save(update_fields=['estado','motivo_cancelacion']);registrar(p,detalle=p.motivo_cancelacion)
    hoy=timezone.localdate()
    for pk in Recurrente.objects.filter(activo=True,proxima__lte=hoy).values_list('pk',flat=True):
        with transaction.atomic():
            r=Recurrente.objects.select_for_update().filter(pk=pk,activo=True,proxima__lte=hoy).first()
            if r:
                aviso(r.restaurante.usuario,'Abastecimiento recurrente',f'Revisa y repite el pedido #{r.pedido_id}. No se compra automáticamente.')
                while r.proxima<=hoy:r.proxima+=timedelta(days=max(1,r.cada_dias))
                r.save(update_fields=['proxima'])
