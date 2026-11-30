from django.db import models
from django.core.validators import MinValueValidator
from decimal import Decimal
from usuarios.models import Perfil

class Producto(models.Model):
    productor = models.ForeignKey(Perfil, on_delete=models.CASCADE, related_name='productos')
    nombre = models.CharField(max_length=200)
    descripcion = models.TextField()
    precio = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    imagen = models.URLField(help_text='URL de la imagen del producto', blank=True)
    stock = models.PositiveIntegerField(default=0)
    unidad = models.CharField(max_length=12, choices=[('kg','Kilogramo'),('unidad','Unidad'),('saco','Saco'),('atado','Atado'),('caja','Caja')], default='unidad')
    categoria = models.CharField(max_length=80, blank=True, default='')
    minimo = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    stock_alerta = models.PositiveIntegerField(default=5)
    cosecha = models.DateField(null=True, blank=True)
    lote = models.CharField(max_length=80, blank=True, default='')
    origen = models.CharField(max_length=150, blank=True, default='')
    temporada = models.CharField(max_length=120, blank=True, default='')
    foto = models.ImageField(upload_to='productos/', blank=True)
    disponible = models.BooleanField(default=True)
    creado = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.nombre} - {self.productor.nombre_comercial}"
