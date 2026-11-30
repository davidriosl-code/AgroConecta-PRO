from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
class Migration(migrations.Migration):
    initial = True
    dependencies = [migrations.swappable_dependency(settings.AUTH_USER_MODEL)]
    operations = [migrations.CreateModel(name='Perfil', fields=[
        ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
        ('rol', models.CharField(choices=[('productor','Productor'),('restaurante','Restaurante')], max_length=20)),
        ('nombre_comercial', models.CharField(max_length=200)), ('direccion', models.CharField(max_length=200)),
        ('telefono', models.CharField(max_length=20)), ('verificado', models.BooleanField(default=False)),
        ('usuario', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='perfil', to=settings.AUTH_USER_MODEL)),
    ])]
