from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.conf import settings
from django.contrib.auth.models import User
from usuarios.models import Perfil
from productos.models import Producto

PRODUCTOS_DEMO = [
    {'nombre': 'Tomates orgánicos premium', 'descripcion': 'Tomates frescos seleccionados para restaurantes y cocina profesional.', 'precio': 4.2, 'stock': 120, 'imagen': 'https://source.unsplash.com/1200x800/?tomatoes,harvest'},
    {'nombre': 'Arándanos frescos', 'descripcion': 'Arándanos de alta calidad, listos para jugos, postres y desayunos.', 'precio': 12.5, 'stock': 80, 'imagen': 'https://source.unsplash.com/1200x800/?blueberries,farm'},
    {'nombre': 'Palta Hass', 'descripcion': 'Paltas listas para ensaladas, tostadas y preparaciones gourmet.', 'precio': 7.8, 'stock': 95, 'imagen': 'https://source.unsplash.com/1200x800/?avocado,farm'},
    {'nombre': 'Uvas frescas', 'descripcion': 'Uvas dulces y firmes para consumo directo y carta de frutas.', 'precio': 6.9, 'stock': 110, 'imagen': 'https://source.unsplash.com/1200x800/?grapes,vineyard'},
    {'nombre': 'Mangos Kent', 'descripcion': 'Mangos jugosos y aromáticos, ideales para postres y bebidas.', 'precio': 5.7, 'stock': 100, 'imagen': 'https://source.unsplash.com/1200x800/?mango,orchard'},
    {'nombre': 'Café orgánico', 'descripcion': 'Café peruano de origen con aroma intenso y perfil balanceado.', 'precio': 18.5, 'stock': 60, 'imagen': 'https://source.unsplash.com/1200x800/?coffee,beans'},
    {'nombre': 'Cacao en grano', 'descripcion': 'Cacao seleccionado para líneas de especialidad y valor agregado.', 'precio': 16.9, 'stock': 55, 'imagen': 'https://source.unsplash.com/1200x800/?cacao,cocoa'},
    {'nombre': 'Quinua blanca', 'descripcion': 'Quinua limpia y empacada para restaurantes de menú saludable.', 'precio': 8.6, 'stock': 140, 'imagen': 'https://source.unsplash.com/1200x800/?quinoa,grain'},
    {'nombre': 'Papa nativa', 'descripcion': 'Variedad andina ideal para platos regionales y cocina creativa.', 'precio': 4.9, 'stock': 150, 'imagen': 'https://source.unsplash.com/1200x800/?potatoes,harvest'},
    {'nombre': 'Espárragos verdes', 'descripcion': 'Espárragos frescos de excelente calibre para cocina gourmet.', 'precio': 9.4, 'stock': 70, 'imagen': 'https://source.unsplash.com/1200x800/?asparagus,farm'},
    {'nombre': 'Fresas frescas', 'descripcion': 'Fresas listas para repostería, bebidas y desayunos.', 'precio': 7.2, 'stock': 90, 'imagen': 'https://source.unsplash.com/1200x800/?strawberries,farm'},
    {'nombre': 'Brócoli fresco', 'descripcion': 'Brócoli crujiente y fresco, ideal para cocina diaria.', 'precio': 4.6, 'stock': 85, 'imagen': 'https://source.unsplash.com/1200x800/?broccoli,vegetable'},
    {'nombre': 'Pimiento rojo', 'descripcion': 'Pimiento intenso y brillante para ensaladas y salteados.', 'precio': 5.4, 'stock': 75, 'imagen': 'https://source.unsplash.com/1200x800/?red-pepper,vegetable'},
    {'nombre': 'Naranja Valencia', 'descripcion': 'Naranja jugosa para jugos y desayunos.', 'precio': 4.1, 'stock': 130, 'imagen': 'https://source.unsplash.com/1200x800/?oranges,fruit'},
    {'nombre': 'Mandarina', 'descripcion': 'Mandarina dulce y fresca, de fácil consumo.', 'precio': 4.3, 'stock': 120, 'imagen': 'https://source.unsplash.com/1200x800/?mandarin,fruit'},
    {'nombre': 'Camote', 'descripcion': 'Camote de buena textura para entradas y fondos.', 'precio': 3.8, 'stock': 100, 'imagen': 'https://source.unsplash.com/1200x800/?sweet-potato,harvest'},
    {'nombre': 'Ajo morado', 'descripcion': 'Ajo aromático para la cocina diaria y preparaciones intensas.', 'precio': 6.1, 'stock': 65, 'imagen': 'https://source.unsplash.com/1200x800/?garlic,harvest'},
    {'nombre': 'Jengibre fresco', 'descripcion': 'Jengibre de buena calidad para bebidas y cocina funcional.', 'precio': 8.1, 'stock': 55, 'imagen': 'https://source.unsplash.com/1200x800/?ginger,harvest'},
]

class Command(BaseCommand):
    help = 'Agrega productos demo faltantes sin modificar los existentes.'

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Datos demo solo permitidos en DEBUG.")
        perfil = Perfil.objects.filter(usuario__username='finca_elsol', rol='productor', verificado=True).first()
        if not perfil:
            raise CommandError('No existe el productor demo verificado finca_elsol.')
        count = 0
        for item in PRODUCTOS_DEMO:
            name = item['nombre']
            if name == 'Tomates orgánicos premium' and perfil.productos.filter(nombre__icontains='tomate').exists():
                continue
            if name == 'Papa nativa' and perfil.productos.filter(nombre__icontains='papa').exists():
                continue
            if perfil.productos.filter(nombre=name).exists():
                continue
            Producto.objects.create(productor=perfil, disponible=True, **item)
            count += 1
        self.stdout.write(self.style.SUCCESS(f'Productos nuevos: {count}. Total: {perfil.productos.count()}'))
