from django.contrib import admin
from .models import Perfil
from gestion.admin_base import ConsultaAdmin

@admin.register(Perfil)
class PerfilAdmin(ConsultaAdmin):
    list_display = ('usuario', 'rol', 'nombre_comercial', 'distrito', 'formulario_completo', 'verificado', 'revisado_en')
    list_filter = ('rol', 'verificado', 'formulario_completo', 'distrito')
    search_fields = ('usuario__username', 'usuario__email', 'nombre_comercial', 'distrito', 'telefono')
    list_select_related = ('usuario',)

# Amplía el administrador nativo de grupos sin cambiar asignaciones existentes.
from django.contrib.auth.models import Group
from django.contrib.auth.admin import GroupAdmin
from django.db.models import Count

admin.site.unregister(Group)
@admin.register(Group)
class GrupoAdmin(GroupAdmin):
    list_display = ('name', 'cantidad_permisos', 'cantidad_usuarios')
    list_filter = ('permissions__content_type__app_label',)
    search_fields = ('name', 'permissions__codename')
    def get_queryset(self, request):
        return super().get_queryset(request).annotate(n_permisos=Count('permissions', distinct=True), n_usuarios=Count('user', distinct=True))
    @admin.display(description='Permisos', ordering='n_permisos')
    def cantidad_permisos(self, obj):
        return obj.n_permisos
    @admin.display(description='Usuarios', ordering='n_usuarios')
    def cantidad_usuarios(self, obj):
        return obj.n_usuarios
