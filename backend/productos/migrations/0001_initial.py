from django.db import migrations, models
import django.db.models.deletion
from django.core.validators import MinValueValidator
from decimal import Decimal
class Migration(migrations.Migration):
    initial = True
    dependencies = [('usuarios','0001_initial')]
    operations = [migrations.CreateModel(name='Producto', fields=[
        ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
        ('nombre', models.CharField(max_length=200)), ('descripcion', models.TextField()),
        ('precio', models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))])),
        ('imagen', models.URLField(help_text='URL de la imagen del producto')), ('stock', models.PositiveIntegerField(default=0)),
        ('disponible', models.BooleanField(default=True)), ('creado', models.DateTimeField(auto_now_add=True)),
        ('productor', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='productos', to='usuarios.perfil')),
    ])]
