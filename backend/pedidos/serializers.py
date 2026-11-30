from rest_framework import serializers
from .models import Pedido, DetallePedido, Resena
from productos.serializers import ProductoSerializer

class DetallePedidoSerializer(serializers.ModelSerializer):
    producto_info = ProductoSerializer(source='producto', read_only=True)
    class Meta:
        model = DetallePedido
        fields = ['id', 'producto', 'producto_info', 'cantidad', 'precio_unitario','unidad','lote','origen','fecha_cosecha']

class PedidoSerializer(serializers.ModelSerializer):
    detalles = DetallePedidoSerializer(many=True, read_only=True)
    resena = serializers.SerializerMethodField()
    historial = serializers.SerializerMethodField()
    def get_historial(self,obj):
        if hasattr(obj, 'historial_ordenado'):
            return [{'estado': h.estado, 'detalle': h.detalle, 'creado': h.creado} for h in obj.historial_ordenado]
        return list(obj.historial.order_by('creado','pk').values('estado','detalle','creado'))
    def get_resena(self, obj):
        r = getattr(obj, 'resena', None)
        return {'calificacion': r.calificacion, 'comentario': r.comentario} if r else None
    restaurante_nombre = serializers.CharField(source='restaurante.nombre_comercial', read_only=True)
    productor_nombre = serializers.CharField(source='productor.nombre_comercial', read_only=True)

    class Meta:
        model = Pedido
        fields = ['id', 'restaurante', 'restaurante_nombre', 'productor', 'productor_nombre',
                  'fecha', 'entrega_estimada', 'distrito_entrega', 'estado', 'total', 'detalles', 'resena','historial','vence_en','entregado_en','propuesta_entrega','motivo_cancelacion','costo_envio','turno_cupo','turno_duracion']
        read_only_fields = ['restaurante', 'productor', 'total', 'estado', 'entrega_estimada', 'distrito_entrega']

class ResenaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Resena
        fields = '__all__'
