from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework.viewsets import ModelViewSet
from gestion.models import Favorito
from usuarios.models import Perfil
from usuarios.control_admin import AdminView


class RevisionCodigoTests(TestCase):
    def perfil(self, username, rol):
        user = get_user_model().objects.create_user(username=username)
        return Perfil.objects.create(usuario=user, rol=rol, nombre_comercial=username,
                                     direccion='Arequipa', telefono='999999999')

    def test_many_to_many_reutiliza_favoritos_y_aisla_restaurantes(self):
        r1 = self.perfil('rest1', 'restaurante')
        r2 = self.perfil('rest2', 'restaurante')
        a1 = self.perfil('agri1', 'productor')
        a2 = self.perfil('agri2', 'productor')
        Favorito.objects.create(restaurante=r1, agricultor=a1)
        Favorito.objects.create(restaurante=r1, agricultor=a2)
        Favorito.objects.create(restaurante=r2, agricultor=a1)
        self.assertSetEqual(set(r1.proveedores_favoritos.values_list('pk', flat=True)), {a1.pk, a2.pk})
        self.assertSetEqual(set(a1.restaurantes_favoritos.values_list('pk', flat=True)), {r1.pk, r2.pk})
        client = APIClient()
        client.force_authenticate(r2.usuario)
        self.assertEqual(client.get('/api/gestion/favoritos/').json(), [a1.pk])
        self.assertEqual(client.delete(f'/api/gestion/favoritos/{a1.pk}/').status_code, 204)
        self.assertEqual(Favorito.objects.filter(restaurante=r1).count(), 2)

    def test_viewset_administrativo_existe(self):
        self.assertTrue(issubclass(AdminView, ModelViewSet))
