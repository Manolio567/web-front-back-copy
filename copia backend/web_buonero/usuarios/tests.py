from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase


class SesionTests(APITestCase):
    def test_logout_invalida_credencial_y_bloqueo(self):
        user = User.objects.create_user('cliente')
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')
        self.assertEqual(self.client.get('/profile/').status_code, 200)
        self.assertEqual(self.client.post('/logout/').status_code, 204)
        self.assertEqual(self.client.get('/profile/').status_code, 401)
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')
        user.is_active = False; user.save()
        self.assertEqual(self.client.get('/profile/').status_code, 401)
