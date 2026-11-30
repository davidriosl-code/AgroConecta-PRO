from django.contrib import admin

class ConsultaAdmin(admin.ModelAdmin):
    """Consulta operativa: las escrituras pasan por los servicios del negocio."""
    list_per_page = 30
    actions = None
    def has_add_permission(self, request):
        return False
    def has_change_permission(self, request, obj=None):
        return False
    def has_delete_permission(self, request, obj=None):
        return False

