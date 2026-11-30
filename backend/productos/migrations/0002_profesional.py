from django.db import migrations, models
from django.core.validators import MinValueValidator
class Migration(migrations.Migration):
    dependencies=[('productos','0001_initial')]
    operations=[
        migrations.AlterField('producto','imagen',models.URLField(blank=True,help_text='URL de la imagen del producto')),
        migrations.AddField('producto','unidad',models.CharField(max_length=12,choices=[('kg','Kilogramo'),('unidad','Unidad'),('saco','Saco'),('atado','Atado'),('caja','Caja')],default='unidad')),
        migrations.AddField('producto','categoria',models.CharField(max_length=80,blank=True,default='')),
        migrations.AddField('producto','minimo',models.PositiveIntegerField(default=1,validators=[MinValueValidator(1)])),
        migrations.AddField('producto','stock_alerta',models.PositiveIntegerField(default=5)),
        migrations.AddField('producto','cosecha',models.DateField(null=True,blank=True)),
        migrations.AddField('producto','temporada',models.CharField(max_length=120,blank=True,default='')),
        migrations.AddField('producto','foto',models.ImageField(upload_to='productos/',blank=True)),
    ]
