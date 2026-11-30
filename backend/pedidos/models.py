from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from django.contrib.auth.models import User
from usuarios.models import Perfil
from productos.models import Producto

class Pedido(models.Model):
    ESTADOS = [
        ('pendiente', 'Pendiente'),
        ('confirmado', 'Confirmado'),
        ('preparando', 'En preparación'),
        ('en_camino', 'En camino'),
        ('entregado', 'Entregado'),
        ('cancelado', 'Cancelado'),
    ]
    restaurante = models.ForeignKey(Perfil, on_delete=models.CASCADE, related_name='pedidos_realizados')
    productor = models.ForeignKey(Perfil, on_delete=models.CASCADE, related_name='pedidos_recibidos')
    fecha = models.DateTimeField(auto_now_add=True)
    estado = models.CharField(max_length=20, choices=ESTADOS, default='pendiente')
    total = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    entrega_estimada = models.DateTimeField(null=True, blank=True)
    turno_cupo = models.PositiveSmallIntegerField(default=1)
    turno_duracion = models.PositiveSmallIntegerField(default=1)
    entregado_en = models.DateTimeField(null=True, blank=True)
    vence_en = models.DateTimeField(null=True, blank=True)
    propuesta_entrega = models.DateTimeField(null=True, blank=True)
    motivo_cancelacion = models.CharField(max_length=250, blank=True, default='')
    costo_envio = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    distrito_entrega = models.CharField(max_length=80, blank=True, default='')

    class Meta:
        constraints = [models.UniqueConstraint(fields=['productor','entrega_estimada','turno_cupo'], condition=models.Q(estado__in=['pendiente','confirmado','preparando','en_camino','entregado'], entrega_estimada__isnull=False), name='agro_turno_unico')]

    def __str__(self):
        return f"Pedido #{self.id} - {self.restaurante.nombre_comercial}"

class DetallePedido(models.Model):
    pedido = models.ForeignKey(Pedido, on_delete=models.CASCADE, related_name='detalles')
    producto = models.ForeignKey(Producto, on_delete=models.PROTECT)
    cantidad = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    lote = models.CharField(max_length=80, blank=True, default='')
    origen = models.CharField(max_length=150, blank=True, default='')
    fecha_cosecha = models.DateField(null=True, blank=True)
    unidad = models.CharField(max_length=12, default='unidad')
    precio_unitario = models.DecimalField(max_digits=10, decimal_places=2)

class Resena(models.Model):
    pedido = models.OneToOneField(Pedido, on_delete=models.CASCADE, related_name='resena')
    calificacion = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comentario = models.TextField(blank=True)
    fecha = models.DateTimeField(auto_now_add=True)
