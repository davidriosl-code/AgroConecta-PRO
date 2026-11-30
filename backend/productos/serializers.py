from rest_framework import serializers
from .models import Producto

class ProductoSerializer(serializers.ModelSerializer):
    productor_nombre = serializers.CharField(source='productor.nombre_comercial', read_only=True)
    productor_usuario = serializers.CharField(source='productor.usuario.username', read_only=True)

    def validate_foto(self,value):
        if value.size>5*1024*1024:raise serializers.ValidationError('Máximo 5 MB.')
        if getattr(value,'image',None) and value.image.format not in ('JPEG','PNG','WEBP'):raise serializers.ValidationError('Usa JPEG, PNG o WebP.')
        return value
    def validate(self,data):
        if self.instance and data.get('unidad',self.instance.unidad)!=self.instance.unidad and self.instance.detallepedido_set.exists():
            raise serializers.ValidationError({'unidad':'Crea otro producto para cambiar la unidad de un producto con pedidos.'})
        return data
    class Meta:
        model = Producto
        fields = '__all__'
        read_only_fields = ['productor']
