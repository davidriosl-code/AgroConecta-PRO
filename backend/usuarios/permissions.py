from rest_framework import permissions

class EsProductor(permissions.BasePermission):
    message = 'Solo los productores pueden realizar esta acción.'

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return (
            request.user.is_authenticated and
            hasattr(request.user, 'perfil') and
            request.user.perfil.rol == 'productor' and
            request.user.perfil.verificado and request.user.perfil.formulario_completo
        )

class EsRestaurante(permissions.BasePermission):
    message = 'Solo los restaurantes pueden realizar esta acción.'

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return (
            request.user.is_authenticated and
            hasattr(request.user, 'perfil') and
            request.user.perfil.rol == 'restaurante'
        )

class EsDuenoDelProducto(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return obj.productor.usuario == request.user
