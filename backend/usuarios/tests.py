from datetime import time
from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from .models import Perfil

class AdministracionTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user('staff_test', password='testing-1234', is_staff=True)
        self.normal = User.objects.create_user('farmer_test', password='testing-1234')
        self.perfil = Perfil.objects.create(usuario=self.normal, rol='productor', nombre_comercial='Finca prueba', direccion='Peru', telefono='123', verificado=False,distrito='Sachaca',plazo_dias=1,dias_entrega=[0,1,2,3,4],distritos_entrega=['Yanahuara'],hora_inicio=time(8),hora_fin=time(16))

    def test_admin_y_verificacion(self):
        self.client.force_authenticate(self.admin)
        self.assertTrue(self.client.get('/api/me/').data['is_staff'])
        r = self.client.get('/api/administracion/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['pendientes'], 1)
        r = self.client.patch(f'/api/administracion/agricultores/{self.perfil.pk}/', {'verificado': True}, format='json')
        self.assertEqual(r.status_code, 200)
        self.perfil.refresh_from_db()
        self.assertTrue(self.perfil.verificado)

    def test_usuario_normal_no_admin(self):
        self.client.force_authenticate(self.normal)
        self.assertFalse(self.client.get('/api/me/').data['is_staff'])
        self.assertEqual(self.client.get('/api/administracion/').status_code, 403)
        self.assertEqual(self.client.patch(f'/api/administracion/agricultores/{self.perfil.pk}/', {'verificado': True}, format='json').status_code, 403)
        self.perfil.refresh_from_db()
        self.assertFalse(self.perfil.verificado)
