from django.db import models
from django.contrib.auth.models import User

class Perfil(models.Model):
    ROLES = [
        ('productor', 'Productor'),
        ('restaurante', 'Restaurante'),
    ]
    usuario = models.OneToOneField(User, on_delete=models.CASCADE, related_name='perfil')
    rol = models.CharField(max_length=20, choices=ROLES)
    nombre_comercial = models.CharField(max_length=200)
    direccion = models.CharField(max_length=200)
    telefono = models.CharField(max_length=20)
    verificado = models.BooleanField(default=False)

    distrito = models.CharField(max_length=80, blank=True, default='')
    plazo_dias = models.PositiveSmallIntegerField(null=True, blank=True)
    plazo_extra = models.PositiveSmallIntegerField(default=1)
    dias_entrega = models.JSONField(default=list, blank=True)
    distritos_entrega = models.JSONField(default=list, blank=True)
    hora_inicio = models.TimeField(null=True, blank=True)
    hora_fin = models.TimeField(null=True, blank=True)
    descripcion = models.TextField(blank=True, default='')
    costo_envio = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    duracion_turno = models.PositiveSmallIntegerField(default=1)
    capacidad_turno = models.PositiveSmallIntegerField(default=1)
    confirmacion_horas = models.PositiveSmallIntegerField(default=24)
    observacion = models.TextField(blank=True, default='')
    revisado_en = models.DateTimeField(null=True, blank=True)
    # Relación comercial N:M usando la tabla existente de favoritos.
    proveedores_favoritos = models.ManyToManyField(
        'self', through='gestion.Favorito', through_fields=('restaurante', 'agricultor'),
        symmetrical=False, related_name='restaurantes_favoritos', blank=True,
    )
    formulario_completo = models.BooleanField(default=False, editable=False)

    def save(self, *args, **kwargs):
        from .logistica import completo
        self.formulario_completo = completo(self) if self.rol == 'productor' else False
        if self.rol == 'productor' and not self.formulario_completo:
            self.verificado = False
        if kwargs.get('update_fields') is not None:
            kwargs['update_fields'] = set(kwargs['update_fields']) | {'formulario_completo', 'verificado'}
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.usuario.username} ({self.rol})"
