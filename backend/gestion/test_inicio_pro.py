from unittest.mock import patch
from django.core.management import call_command
from django.contrib.auth.models import User
from django.test import override_settings
from rest_framework.test import APITestCase

@override_settings(DEBUG=True)
class InicioProTest(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_demo')

    def test_health_identity(self):
        with patch.dict('os.environ', {'AGRO_LOCAL_INSTANCE': 'regression-test'}):
            res = self.client.get('/api/health/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['version'], 'agroconecta-pro-fix1')
        self.assertEqual(res.json()['instance'], 'regression-test')

    def test_get_all_dashboard_routes(self):
        common = ['me/', 'pedidos/', 'gestion/eventos/', 'gestion/reporte/']
        paths = {
            'finca_elsol': common + ['mis-productos/', 'logistica/mia/', 'gestion/config/', 'gestion/bloqueos/', 'gestion/cotizaciones/'],
            'resto_buenamesa': common + ['productos/', 'logistica/mia/', 'logistica/proveedores/', 'gestion/favoritos/', 'gestion/recurrentes/', 'gestion/cotizaciones/'],
            'admin': ['me/', 'gestion/eventos/', 'gestion/reporte/'] + ['gestion/revision/', 'gestion/auditoria/'] + ['control-admin/'+x+'/' for x in ['comerciales','usuarios','productos','pedidos','resenas','grupos','permisos','tokens']],
        }
        for username, routes in paths.items():
            self.client.force_authenticate(User.objects.get(username=username))
            for route in routes:
                with self.subTest(user=username, path=route):
                    res = self.client.get('/api/'+route, HTTP_ACCEPT='application/json')
                    self.assertEqual(res.status_code, 200, str(res.content[:300]))
                    self.assertIn('application/json', res['Content-Type'])
