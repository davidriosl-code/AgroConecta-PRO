from django.db import migrations, models
class Migration(migrations.Migration):
    dependencies=[('usuarios','0001_initial')]
    operations=[
        migrations.AddField('perfil','distrito',models.CharField(max_length=80,blank=True,default='')),
        migrations.AddField('perfil','plazo_dias',models.PositiveSmallIntegerField(null=True,blank=True)),
        migrations.AddField('perfil','plazo_extra',models.PositiveSmallIntegerField(default=1)),
        migrations.AddField('perfil','dias_entrega',models.JSONField(default=list,blank=True)),
        migrations.AddField('perfil','distritos_entrega',models.JSONField(default=list,blank=True)),
        migrations.AddField('perfil','hora_inicio',models.TimeField(null=True,blank=True)),
        migrations.AddField('perfil','hora_fin',models.TimeField(null=True,blank=True)),
        migrations.AddField('perfil','formulario_completo',models.BooleanField(default=False,editable=False)),
    ]
