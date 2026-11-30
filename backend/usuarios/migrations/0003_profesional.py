from django.db import migrations, models
class Migration(migrations.Migration):
    dependencies=[('usuarios','0002_logistica')]
    operations=[
        migrations.AddField('perfil','descripcion',models.TextField(blank=True,default='')),
        migrations.AddField('perfil','costo_envio',models.DecimalField(max_digits=8,decimal_places=2,default=0)),
        migrations.AddField('perfil','confirmacion_horas',models.PositiveSmallIntegerField(default=24)),
        migrations.AddField('perfil','observacion',models.TextField(blank=True,default='')),
        migrations.AddField('perfil','revisado_en',models.DateTimeField(null=True,blank=True)),
    ]
