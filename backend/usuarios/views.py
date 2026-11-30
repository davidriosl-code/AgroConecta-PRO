from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.authtoken.models import Token
from django.contrib.auth import authenticate
from .serializers import RegisterSerializer, UserSerializer

class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            token, _ = Token.objects.get_or_create(user=user)
            return Response({
                'token': token.key,
                'user': UserSerializer(user).data
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

from rest_framework.throttling import AnonRateThrottle
class LoginThrottle(AnonRateThrottle):
    rate="15/min"

class LoginView(APIView):
    throttle_classes=[LoginThrottle]
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        user = authenticate(username=username, password=password)
        if user:
            token, _ = Token.objects.get_or_create(user=user)
            return Response({
                'token': token.key,
                'user': UserSerializer(user).data
            })
        return Response({'error': 'Credenciales inválidas'}, status=status.HTTP_401_UNAUTHORIZED)

class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


from rest_framework.permissions import IsAdminUser
from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404
from .models import Perfil
from productos.models import Producto
from pedidos.models import Pedido, Resena

class AdministracionView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        agricultores = Perfil.objects.filter(rol='productor').select_related('usuario').order_by('id')
        return Response({
            'usuarios': Perfil.objects.count(),
            'agricultores': agricultores.count(),
            'pendientes': agricultores.filter(verificado=False).count(),
            'restaurantes': Perfil.objects.filter(rol='restaurante').count(),
            'productos': Producto.objects.count(),
            'pedidos': Pedido.objects.count(),
            'resenas': Resena.objects.count(),
            'lista_agricultores': list(agricultores.values('id','nombre_comercial','usuario__username','verificado')),
        })

class VerificarAgricultorView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        perfil = get_object_or_404(Perfil, pk=pk, rol='productor')
        valor = request.data.get('verificado')
        if not isinstance(valor, bool):
            return Response({'error': 'verificado debe ser booleano'}, status=status.HTTP_400_BAD_REQUEST)
        if valor and not perfil.formulario_completo:
            return Response({'error':'El agricultor debe completar su formulario.'}, status=status.HTTP_400_BAD_REQUEST)
        perfil.verificado = valor
        perfil.save(update_fields=['verificado'])
        return Response({'id': perfil.pk, 'verificado': perfil.verificado})
