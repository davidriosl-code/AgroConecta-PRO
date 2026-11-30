from django.db import migrations,models
from django.conf import settings
import django.db.models.deletion as d
class Migration(migrations.Migration):
    initial=True
    dependencies=[('usuarios','0003_profesional'),('pedidos','0003_profesional'),migrations.swappable_dependency(settings.AUTH_USER_MODEL)]
    operations=[]
    def fk(to,related_name=None,nullable=False):
        kw={'on_delete':d.SET_NULL if nullable else d.CASCADE,'to':to}
        if related_name:kw['related_name']=related_name
        if nullable:kw['null']=True
        return models.ForeignKey(**kw)
    def create(name,fields,options=None):
        return migrations.CreateModel(name=name,fields=[('id',models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name='ID'))]+fields,options=options or {})
    operations += [
        create('Bloqueo',[('agricultor',fk('usuarios.perfil','bloqueos')),('fecha',models.DateField()),('motivo',models.CharField(max_length=200,blank=True))],{'unique_together':{('agricultor','fecha')}}),
        create('Favorito',[('restaurante',fk('usuarios.perfil','favoritos')),('agricultor',fk('usuarios.perfil','fans'))],{'unique_together':{('restaurante','agricultor')}}),
        create('Evento',[('usuario',fk(settings.AUTH_USER_MODEL,'eventos_agro')),('titulo',models.CharField(max_length=150)),('mensaje',models.TextField(blank=True)),('creado',models.DateTimeField(auto_now_add=True)),('leido',models.BooleanField(default=False))]),
        create('Auditoria',[('actor',fk(settings.AUTH_USER_MODEL,nullable=True)),('accion',models.CharField(max_length=120)),('objetivo',models.CharField(max_length=180)),('detalle',models.TextField(blank=True)),('creado',models.DateTimeField(auto_now_add=True))]),
        create('Historial',[('pedido',fk('pedidos.pedido','historial')),('estado',models.CharField(max_length=30)),('actor',fk(settings.AUTH_USER_MODEL,nullable=True)),('detalle',models.CharField(max_length=250,blank=True)),('creado',models.DateTimeField(auto_now_add=True))]),
        create('Cotizacion',[('restaurante',fk('usuarios.perfil','cotizaciones_enviadas')),('agricultor',fk('usuarios.perfil','cotizaciones_recibidas')),('solicitud',models.TextField()),('respuesta',models.TextField(blank=True)),('importe',models.DecimalField(max_digits=10,decimal_places=2,null=True,blank=True)),('estado',models.CharField(max_length=20,default='pendiente')),('creado',models.DateTimeField(auto_now_add=True))]),
        create('Mensaje',[('pedido',fk('pedidos.pedido','mensajes')),('autor',fk(settings.AUTH_USER_MODEL)),('texto',models.CharField(max_length=1000)),('creado',models.DateTimeField(auto_now_add=True))]),
        create('Recurrente',[('restaurante',fk('usuarios.perfil')),('pedido',fk('pedidos.pedido')),('proxima',models.DateField()),('cada_dias',models.PositiveSmallIntegerField(default=7)),('activo',models.BooleanField(default=True))]),
    ]
