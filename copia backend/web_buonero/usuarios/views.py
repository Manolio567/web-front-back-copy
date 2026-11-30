from django.contrib.auth.models import User
from django.db.models import Count
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from gestion.permissions import AdministradorActivo

from .serializers import UserSerializer


@api_view(['POST'])
@permission_classes([AllowAny])
def login(request):
    email = request.data.get('email')
    password = request.data.get('password')

    if not email or not password:
        return Response(
            {'error': 'Debe enviar email y password.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = User.objects.filter(email__iexact=email).first()
    if user is None or not user.check_password(password):
        return Response(
            {'error': 'Credenciales inválidas.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not user.is_active:
        return Response(
            {'error': 'Usuario bloqueado.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    token, _ = Token.objects.get_or_create(user=user)
    return Response(
        {'token': token.key, 'user': UserSerializer(user).data},
        status=status.HTTP_200_OK,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    serializer = UserSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        token = Token.objects.create(user=user)
        return Response(
            {'token': token.key, 'user': UserSerializer(user).data},
            status=status.HTTP_201_CREATED,
        )
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def profile(request):
    return Response(UserSerializer(request.user).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    from django.contrib.auth import logout as cerrar_sesion_django
    cerrar_sesion_django(request)
    return Response(status=204)


@api_view(['GET'])
@permission_classes([AdministradorActivo])
def cantidad_usuarios(request):
    return Response({'cantidad': User.objects.count()})


@api_view(['GET'])
@permission_classes([AdministradorActivo])
def listado_usuarios(request):
    usuarios = User.objects.annotate(cantidad_ordenes=Count('orden')).order_by('username')
    return Response([{
        'id': usuario.id,
        'username': usuario.username,
        'email': usuario.email,
        'ordenes': usuario.cantidad_ordenes,
    } for usuario in usuarios])
