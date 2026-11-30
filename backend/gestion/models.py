from django.db import models
from django.conf import settings
from usuarios.models import Perfil
from pedidos.models import Pedido

class Bloqueo(models.Model):
    agricultor=models.ForeignKey(Perfil,on_delete=models.CASCADE,related_name='bloqueos')
    fecha=models.DateField()
    motivo=models.CharField(max_length=200,blank=True)
    class Meta:
        unique_together=[('agricultor','fecha')]

    def __str__(self):
        return f"Bloqueo #{self.pk} - agricultor #{self.agricultor_id} - {self.fecha}"


class Favorito(models.Model):
    restaurante=models.ForeignKey(Perfil,on_delete=models.CASCADE,related_name='favoritos')
    agricultor=models.ForeignKey(Perfil,on_delete=models.CASCADE,related_name='fans')
    class Meta:
        unique_together=[('restaurante','agricultor')]

    def __str__(self):
        return f"Restaurante #{self.restaurante_id} → agricultor #{self.agricultor_id}"


class Evento(models.Model):
    usuario=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name='eventos_agro')
    titulo=models.CharField(max_length=150)
    mensaje=models.TextField(blank=True)
    creado=models.DateTimeField(auto_now_add=True)
    leido=models.BooleanField(default=False)

    def __str__(self):
        return f"{self.titulo} - usuario #{self.usuario_id}"


class Auditoria(models.Model):
    actor=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.SET_NULL,null=True)
    accion=models.CharField(max_length=120)
    objetivo=models.CharField(max_length=180)
    detalle=models.TextField(blank=True)
    creado=models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.accion} - {self.objetivo}"


class Historial(models.Model):
    pedido=models.ForeignKey(Pedido,on_delete=models.CASCADE,related_name='historial')
    estado=models.CharField(max_length=30)
    actor=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.SET_NULL,null=True)
    detalle=models.CharField(max_length=250,blank=True)
    creado=models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Pedido #{self.pedido_id} - {self.estado}"


class Cotizacion(models.Model):
    restaurante=models.ForeignKey(Perfil,on_delete=models.CASCADE,related_name='cotizaciones_enviadas')
    agricultor=models.ForeignKey(Perfil,on_delete=models.CASCADE,related_name='cotizaciones_recibidas')
    solicitud=models.TextField()
    respuesta=models.TextField(blank=True)
    importe=models.DecimalField(max_digits=10,decimal_places=2,null=True,blank=True)
    estado=models.CharField(max_length=20,default='pendiente')
    creado=models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Cotización #{self.pk} - {self.estado}"


class Mensaje(models.Model):
    pedido=models.ForeignKey(Pedido,on_delete=models.CASCADE,related_name='mensajes')
    autor=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE)
    texto=models.CharField(max_length=1000)
    creado=models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Mensaje #{self.pk} - pedido #{self.pedido_id}"


class Recurrente(models.Model):
    restaurante=models.ForeignKey(Perfil,on_delete=models.CASCADE)
    pedido=models.ForeignKey(Pedido,on_delete=models.CASCADE)
    proxima=models.DateField()
    cada_dias=models.PositiveSmallIntegerField(default=7)
    activo=models.BooleanField(default=True)

    def __str__(self):
        return f"Compra recurrente #{self.pk} - {self.proxima}"
