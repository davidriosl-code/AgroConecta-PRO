from django.db import migrations, models
class Migration(migrations.Migration):
    dependencies=[('pedidos','0002_logistica')]
    operations=[
        migrations.RemoveConstraint('pedido','agro_turno_unico'),
        migrations.AlterField('pedido','estado',models.CharField(max_length=20,choices=[('pendiente','Pendiente'),('confirmado','Confirmado'),('preparando','En preparación'),('en_camino','En camino'),('entregado','Entregado'),('cancelado','Cancelado')],default='pendiente')),
        migrations.AddField('pedido','entregado_en',models.DateTimeField(null=True,blank=True)),
        migrations.AddField('pedido','vence_en',models.DateTimeField(null=True,blank=True)),
        migrations.AddField('pedido','propuesta_entrega',models.DateTimeField(null=True,blank=True)),
        migrations.AddField('pedido','motivo_cancelacion',models.CharField(max_length=250,blank=True,default='')),
        migrations.AddField('pedido','costo_envio',models.DecimalField(max_digits=10,decimal_places=2,default=0)),
        migrations.AddField('detallepedido','unidad',models.CharField(max_length=12,default='unidad')),
        migrations.AddConstraint('pedido',models.UniqueConstraint(fields=['productor','entrega_estimada'],condition=models.Q(estado__in=['pendiente','confirmado','preparando','en_camino','entregado'],entrega_estimada__isnull=False),name='agro_turno_unico')),
    ]
