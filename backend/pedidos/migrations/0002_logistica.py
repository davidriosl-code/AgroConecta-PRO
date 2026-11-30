from django.db import migrations, models
class Migration(migrations.Migration):
    dependencies=[('pedidos','0001_initial'),('usuarios','0002_logistica')]
    operations=[
        migrations.AddField('pedido','entrega_estimada',models.DateTimeField(null=True,blank=True)),
        migrations.AddField('pedido','distrito_entrega',models.CharField(max_length=80,blank=True,default='')),
        migrations.AddConstraint('pedido',models.UniqueConstraint(fields=['productor','entrega_estimada'],condition=models.Q(estado__in=['pendiente','confirmado','entregado'],entrega_estimada__isnull=False),name='agro_turno_unico')),
    ]
