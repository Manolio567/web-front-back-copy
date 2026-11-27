from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from .models import Pagina


class ContenidoTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_user('gestor', is_staff=True)
        cls.cliente = User.objects.create_user('cliente')

    def test_publico_lee_y_no_edita(self):
        self.assertEqual(self.client.get('/paginas/inicio/').status_code, 200)
        self.assertEqual(self.client.patch('/paginas/inicio/', {'titulo': 'Intruso'}).status_code, 401)
        self.client.force_authenticate(self.cliente)
        self.assertEqual(self.client.patch('/paginas/inicio/', {'titulo': 'Intruso'}).status_code, 403)

    def test_admin_guarda_y_nueva_lectura_persiste(self):
        self.client.force_authenticate(self.admin)
        changes = {'titulo': 'Armería El Buhonero', 'texto': 'Contenido nuevo',
                   'imagen': 'https://example.com/store.png', 'imagen_alt': 'Nuestra tienda',
                   'banner': 'https://example.com/banner.png',
                   'enlace': 'https://example.com/catalogo', 'enlace_texto': 'Ver catálogo'}
        self.assertEqual(self.client.patch('/paginas/inicio/', changes, format='json').status_code, 200)
        self.client.force_authenticate(None)
        for key, value in changes.items():
            self.assertEqual(self.client.get('/paginas/inicio/').data[key], value)

    def test_invalido_no_reemplaza_valido(self):
        self.client.force_authenticate(self.admin)
        original = Pagina.objects.get(pk='inicio').titulo
        for changes in ({'titulo': ''}, {'imagen': 'javascript:alert(1)'},
                        {'enlace': 'https://example.com'}, {'imagen': 'https://example.com/a.png'}):
            self.assertEqual(self.client.patch('/paginas/inicio/', changes, format='json').status_code, 400)
        self.assertEqual(Pagina.objects.get(pk='inicio').titulo, original)

    def test_bloqueado_y_pagina_inexistente(self):
        self.admin.is_active = False
        self.admin.save()
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch('/paginas/inicio/', {'titulo': 'No'}).status_code, 403)
        self.assertEqual(self.client.get('/paginas/inexistente/').status_code, 404)

    def test_contacto_y_nosotros_validan_correo_y_persisten(self):
        self.client.force_authenticate(self.admin)
        for slug in ('contacto', 'nosotros'):
            url = f'/paginas/{slug}/'
            self.assertEqual(self.client.patch(url, {'correo': 'invalido'}).status_code, 400)
            self.assertEqual(self.client.patch(url, {'correo': 'tienda@example.com', 'direccion': 'Dirección de prueba'}).status_code, 200)
            self.assertEqual(Pagina.objects.get(pk=slug).correo, 'tienda@example.com')

    def test_cuatro_temas_y_permiso(self):
        self.assertEqual(self.client.patch('/configuracion/', {'tema': 'claro'}).status_code, 401)
        self.client.force_authenticate(self.cliente)
        self.assertEqual(self.client.patch('/configuracion/', {'tema': 'claro'}).status_code, 403)
        self.client.force_authenticate(self.admin)
        for tema in ('violeta', 'bosque', 'oceano', 'claro'):
            self.assertEqual(self.client.patch('/configuracion/', {'tema': tema}).status_code, 200)
            self.assertEqual(self.client.get('/configuracion/').data['tema'], tema)
        self.assertEqual(self.client.patch('/configuracion/', {'tema': 'desconocido'}).status_code, 400)
        self.assertEqual(self.client.get('/configuracion/').data['tema'], 'claro')
