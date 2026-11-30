from rest_framework import serializers
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.core.exceptions import ValidationError as DjangoValidationError
from .models import Perfil

class PerfilSerializer(serializers.ModelSerializer):
    class Meta:
        model = Perfil
        fields = ['rol', 'nombre_comercial', 'direccion', 'telefono', 'verificado', 'distrito', 'formulario_completo']

class UserSerializer(serializers.ModelSerializer):
    perfil = PerfilSerializer(read_only=True)
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'perfil', 'is_staff', 'is_superuser']
        read_only_fields = ['is_staff', 'is_superuser']

class RegisterSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(required=True)
    password = serializers.CharField(write_only=True, min_length=8)
    rol = serializers.ChoiceField(choices=['productor', 'restaurante'])
    nombre_comercial = serializers.CharField(max_length=200)
    direccion = serializers.CharField(max_length=200)
    telefono = serializers.CharField(max_length=20)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'rol', 'nombre_comercial', 'direccion', 'telefono']

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages)
        return value

    @transaction.atomic
    def create(self, validated_data):
        perfil_data = {
            'rol': validated_data.pop('rol'),
            'nombre_comercial': validated_data.pop('nombre_comercial'),
            'direccion': validated_data.pop('direccion'),
            'telefono': validated_data.pop('telefono'),
            'verificado': False,  # El administrador verifica productores.
        }
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password'],
        )
        Perfil.objects.create(usuario=user, **perfil_data)
        return user
