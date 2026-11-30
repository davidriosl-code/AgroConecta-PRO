from django.db import migrations, models
import django.db.models.deletion as deletion
from django.core.validators import MinValueValidator, MaxValueValidator
class Migration(migrations.Migration):
    initial = True
    dependencies = [('usuarios','0001_initial'), ('productos','0001_initial')]
    operations = [
        migrations.CreateModel(name='Pedido', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('fecha', models.DateTimeField(auto_now_add=True)),
            ('estado', models.CharField(choices=[('pendiente','Pendiente'),('confirmado','Confirmado'),('entregado','Entregado'),('cancelado','Cancelado')], default='pendiente', max_length=20)),
            ('total', models.DecimalField(max_digits=10, decimal_places=2, default=0)),
            ('restaurante', models.ForeignKey(on_delete=deletion.CASCADE, related_name='pedidos_realizados', to='usuarios.perfil')),
            ('productor', models.ForeignKey(on_delete=deletion.CASCADE, related_name='pedidos_recibidos', to='usuarios.perfil'))]),
        migrations.CreateModel(name='DetallePedido', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('cantidad', models.PositiveIntegerField(validators=[MinValueValidator(1)])),
            ('precio_unitario', models.DecimalField(max_digits=10, decimal_places=2)),
            ('pedido', models.ForeignKey(on_delete=deletion.CASCADE, related_name='detalles', to='pedidos.pedido')),
            ('producto', models.ForeignKey(on_delete=deletion.PROTECT, to='productos.producto'))]),
        migrations.CreateModel(name='Resena', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('calificacion', models.PositiveSmallIntegerField(validators=[MinValueValidator(1),MaxValueValidator(5)])),
            ('comentario', models.TextField(blank=True)), ('fecha', models.DateTimeField(auto_now_add=True)),
            ('pedido', models.OneToOneField(on_delete=deletion.CASCADE, related_name='resena', to='pedidos.pedido'))]),
    ]
