from decimal import Decimal
from datetime import timedelta
from django.utils import timezone
from gestion.services import registrar,devolver,TRANSICIONES,vencimientos
from django.db import transaction, IntegrityError
from usuarios.models import Perfil
from usuarios.logistica import validar_entrega,asignar_cupo
from django.db.models import F, Q, Prefetch
from gestion.models import Historial
from rest_framework import generics, serializers, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied, ValidationError, NotFound
from .models import Pedido, DetallePedido, Resena
from .serializers import PedidoSerializer, ResenaSerializer
from productos.models import Producto

class ItemSerializer(serializers.Serializer):
    producto = serializers.IntegerField(min_value=1)
    cantidad = serializers.IntegerField(min_value=1, max_value=1000000)

class CompraSerializer(serializers.Serializer):
    entrega_estimada = serializers.DateTimeField()
    items = ItemSerializer(many=True, allow_empty=False, max_length=100)

def perfil_de(request):
    perfil = getattr(request.user, 'perfil', None)
    if not perfil:
        raise PermissionDenied('El usuario no tiene perfil comercial')
    return perfil

def pedidos_de(request):
    perfil = perfil_de(request)
    return Pedido.objects.filter(Q(restaurante=perfil) | Q(productor=perfil)).order_by('-id')

class PedidoListCreate(generics.ListCreateAPIView):
    serializer_class = PedidoSerializer
    permission_classes = [IsAuthenticated]
    def get_queryset(self):
        vencimientos()
        return pedidos_de(self.request).select_related('restaurante','productor','resena').prefetch_related(
            Prefetch('detalles', queryset=DetallePedido.objects.select_related('producto__productor__usuario')),
            Prefetch('historial', queryset=Historial.objects.order_by('creado','pk'), to_attr='historial_ordenado'),
        )

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        vencimientos()
        perfil = perfil_de(request)
        if perfil.rol != 'restaurante':
            raise PermissionDenied('Solo restaurantes pueden hacer pedidos')
        entrada = CompraSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        cantidades = {}
        for item in entrada.validated_data['items']:
            pk = item['producto']
            cantidades[pk] = cantidades.get(pk, 0) + item['cantidad']
        ids = list(Producto.objects.filter(pk__in=cantidades).values_list('productor_id',flat=True).distinct())
        if len(ids)!=1: raise ValidationError({'error':'Selecciona productos de un solo agricultor.'})
        agricultor = Perfil.objects.select_for_update().select_related('usuario').get(pk=ids[0])
        productos = list(Producto.objects.select_for_update().filter(pk__in=cantidades).order_by('pk'))
        if len(productos) != len(cantidades):
            raise NotFound('Uno de los productos no existe')
        if len({p.productor_id for p in productos}) != 1:
            raise ValidationError({'error': 'Todos los productos deben ser del mismo productor'})
        if productos[0].productor_id!=agricultor.pk:raise ValidationError({'error':'El agricultor del producto cambió. Actualiza el catálogo.'})
        fecha = entrada.validated_data['entrega_estimada']
        validar_entrega(agricultor, perfil, fecha)
        total = agricultor.costo_envio
        for p in productos:
            cantidad = cantidades[p.pk]
            if not p.disponible or not agricultor.verificado or cantidad > p.stock or cantidad < p.minimo:
                raise ValidationError({'error': f'Stock insuficiente o producto no disponible: {p.nombre}'})
            total += p.precio * cantidad
        if total > Decimal("99999999.99"):
            raise ValidationError({'error': 'El total supera el limite permitido'})
        try:
            with transaction.atomic():
                pedido = Pedido.objects.create(restaurante=perfil, productor=agricultor, total=total, entrega_estimada=fecha, distrito_entrega=perfil.distrito, costo_envio=agricultor.costo_envio, turno_cupo=asignar_cupo(agricultor,fecha),turno_duracion=agricultor.duracion_turno, vence_en=min(fecha,timezone.now()+timedelta(hours=agricultor.confirmacion_horas)))
        except IntegrityError:
            raise ValidationError({'error':'Ese turno ya fue reservado. Actualiza disponibilidad.'})
        for p in productos:
            cantidad = cantidades[p.pk]
            updated = Producto.objects.filter(pk=p.pk, stock__gte=cantidad, disponible=True).update(stock=F('stock')-cantidad)
            if not updated:
                raise ValidationError({'error': f'Stock insuficiente: {p.nombre}'})
            DetallePedido.objects.create(pedido=pedido, producto=p, cantidad=cantidad, precio_unitario=p.precio,unidad=p.unidad,lote=p.lote,origen=p.origen,fecha_cosecha=p.cosecha)
        registrar(pedido,request.user,"Solicitud de abastecimiento")
        return Response(PedidoSerializer(pedido).data, status=status.HTTP_201_CREATED)

class PedidoDetail(generics.RetrieveUpdateAPIView):
    serializer_class = PedidoSerializer
    permission_classes = [IsAuthenticated]
    def get_queryset(self):
        return pedidos_de(self.request)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        pedido = self.get_queryset().select_for_update().filter(pk=kwargs['pk']).first()
        if not pedido:
            raise NotFound()
        perfil = perfil_de(request)
        if pedido.estado=='pendiente' and pedido.vence_en and pedido.vence_en<=timezone.now():
            raise ValidationError({'error':'Pedido vencido. Actualiza la lista.'})
        rol='productor' if perfil.pk==pedido.productor_id else 'restaurante'
        estado=request.data.get('estado')
        if estado not in TRANSICIONES[rol].get(pedido.estado,[]):
            raise ValidationError({'error':'Transición de estado no permitida'})
        if estado=='cancelado':
            devolver(pedido);pedido.motivo_cancelacion=str(request.data.get('motivo','Cancelado por participante'))[:250]
        if estado=='entregado':pedido.entregado_en=timezone.now()
        pedido.estado=estado;pedido.propuesta_entrega=None;pedido.save(update_fields=['estado','motivo_cancelacion','entregado_en','propuesta_entrega'])
        registrar(pedido,request.user,pedido.motivo_cancelacion)
        return Response(PedidoSerializer(pedido).data)

class ResenaView(APIView):
    permission_classes = [IsAuthenticated]
    @transaction.atomic
    def post(self, request, pk):
        pedido = pedidos_de(request).select_for_update().filter(pk=pk).first()
        if not pedido:
            raise NotFound()
        if pedido.restaurante_id != perfil_de(request).pk:
            raise PermissionDenied('Solo el restaurante comprador puede reseñar')
        if pedido.estado != 'entregado' or Resena.objects.filter(pedido=pedido).exists():
            raise ValidationError({'error': 'Solo se admite una reseña por pedido entregado'})
        serializer = ResenaSerializer(data={**request.data, 'pedido': pedido.pk})
        serializer.is_valid(raise_exception=True)
        serializer.save(pedido=pedido)
        from gestion.services import aviso
        aviso(pedido.productor.usuario,"Nueva reseña",f"Pedido #{pedido.pk}")
        return Response(serializer.data, status=status.HTTP_201_CREATED)
