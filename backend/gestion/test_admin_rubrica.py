from django.contrib import admin
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.urls import reverse
from django.apps import apps

@override_settings(ALLOWED_HOSTS=['testserver'], STORAGES={'default': {'BACKEND':'django.core.files.storage.FileSystemStorage'}, 'staticfiles': {'BACKEND':'django.contrib.staticfiles.storage.StaticFilesStorage'}})
class AdminRubricaTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = get_user_model().objects.create_superuser('rubrica_admin', 'rubrica@example.invalid', 'TestAgro!1234')
        cls.normal = get_user_model().objects.create_user('rubrica_normal', password='TestAgro!1234')

    def test_modelos_registrados_personalizados(self):
        self.client.force_login(self.admin)
        for app in ('usuarios','productos','pedidos','gestion'):
            for model in apps.get_app_config(app).get_models():
                with self.subTest(model=model.__name__):
                    config = admin.site._registry[model]
                    self.assertTrue(config.search_fields)
                    self.assertTrue(config.list_filter)
                    self.assertGreater(len(config.list_display), 2)
                    url = reverse(f'admin:{app}_{model._meta.model_name}_changelist')
                    self.assertEqual(self.client.get(url).status_code, 200)
                    self.assertEqual(self.client.get(url, {'q':'123'}).status_code, 200)

    def test_admin_no_elude_reglas_comerciales(self):
        self.client.force_login(self.admin)
        for app in ('usuarios','productos','pedidos','gestion'):
            for model in apps.get_app_config(app).get_models():
                url = reverse(f'admin:{app}_{model._meta.model_name}_add')
                self.assertEqual(self.client.get(url).status_code,403)

    def test_usuario_comercial_no_accede_admin(self):
        self.client.force_login(self.normal)
        self.assertEqual(self.client.get(reverse('admin:index')).status_code,302)
