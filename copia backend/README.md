# Plataforma E-commerce - Buonero

## Avance funcional de Jazmín — 25-11-2026

Se implementaron contenidos/temas (S04), carrito (S05) y compra/resumen sin
pasarela (S06/S07). [Evidencia, contratos y límites](docs/avance-jazmin.md).
No se declara terminado el sprint completo del equipo ni la separación operativa
de los microservicios. El pago sandbox quedó excluido por indicación de Jazmín.

Arranque local en Windows, desde la raíz:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r web_buonero/requirements.txt
docker compose up -d db mongo
$env:DB_PORT='5433'
.\.venv\Scripts\python web_buonero/manage.py migrate
.\.venv\Scripts\python web_buonero/manage.py createsuperuser
.\.venv\Scripts\python web_buonero/manage.py runserver 127.0.0.1:8000
```

Esperar healthcheck saludable de Mongo antes de comprar. No se ejecuta el
sembrado de contraseñas de demostración para este flujo.
El frontend hermano usa `npm install` y `npm run dev` en el puerto 5173.

Las rutas nuevas se publican sin prefijo en Django y el proxy Vite elimina `/api`:
`/paginas/`, `/configuracion/`, `/productos/`, `/carrito/`, `/carrito/combinar/`,
`/checkout/`, `/ordenes/`, `/gestion/ordenes/` y `/logout/`.
Las rutas administrativas exigen `Authorization: Token <credencial>` de staff activo.

Pruebas y recuperación:

```powershell
$env:DB_PORT='5433'
$env:MONGO_DB='buhonero_tests'
.\.venv\Scripts\python web_buonero/manage.py test gestion comercio
Remove-Item Env:MONGO_DB
.\.venv\Scripts\python web_buonero/manage.py conciliar_ordenes
```

Programar `conciliar_ordenes` periódicamente en el entorno de despliegue para
recuperar operaciones sin depender de que el cliente abra el resumen.
Las transacciones de inventario requieren MongoDB replica set. Los volúmenes
`postgres_data` y `mongo_data` conservan datos al detener el stack.

Para correo configurar `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`,
`EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS` y `DEFAULT_FROM_EMAIL` por entorno.
Sin SMTP operativo, la compra permanece confirmada y la notificación pendiente;
el administrador puede reintentar desde Órdenes. No publicar credenciales.

La información de secciones anteriores corresponde a la base histórica del
repositorio; esta sección y el informe enlazado describen el incremento actual.

> **Asignatura:** Desarrollo de Aplicaciones Web / Proyecto Solemne 02
> **Sección:** P03
> **Año / Semestre:** 2026 - Segundo Semestre  

---

## 1. Identificación del Equipo y Roles
*COLOQUEN SUS NOMBRES DE GIT Y AGREGR RESPONSABILIDADES*

| Integrante | Rol Principal | Nombre / Usuario GitHub | Responsabilidades Principales |
| :--- | :--- | :--- | :--- |
| **Benjamín Rodrigez** | **Scrum Master (SM)** | `@SORRENTOS` | responsabilidad |
| **Antonella Araya** | **Developer** | `@nombre` | responsabilidad |
| **David Bravo** | **Developer** | `@eldeivith` | responsabilidad |
| **Jazmín Ruz** | **Developer** | `@kriscrosua` | responsabilidad |
| **Gullermo Tolentino** | **Developer** | `@nombre` | responsabilidad |
| **Nicolás Venegas** | **Developer** | `@Nicow647` | responsabilidad |

---

## 2. Contexto, Alcance y Mejoras Opcionales

### 2.1 Contexto del Negocio
* **Rubro seleccionado:** Venta de Armas
* **Nombre Comercial:** Buonero
* **Identidad Visual:** *AÑADIR DESCRIPCION*
* **Moneda de Operación:** Pesos Chilenos (`CLP`)

### 2.2 Alcance del Sistema
* **Páginas Públicas:** *AÑADIR DESCRIPCION*
* **Módulo Administrativo:** *AÑADIR DESCRIPCION*
* **Roles de Usuario y Reglas de Negocio:**
  * **Visitante:** Navegación, catálogo, carrito.
  * **Cliente Activo:** Compra autenticada, reserva temporal de stock (15 min), consulta de historial propio.
  * **Administrador Activo:** Gestión completa de la plataforma, sin facultad de compra o autorecorrido en checkout.
  * **Usuario Bloqueado:** Denegación total de inicio de sesión y acciones autenticadas.

### 2.3 Mejoras Opcionales / Características Adicionales
* *AÑADIR DESCRIPCION*

---

## 3. Arquitectura, Diagramas, Servicios y Datos

El proyecto está diseñado bajo una **Arquitectura de Microservicios** desacoplados que consumen y exponen contratos API REST.

### 3.1 Diagrama de Arquitectura
```
*COLOCAR DIAGRAMA AQUI*
```

### 3.2 Desglose de Microservicios y Propiedad de Datos

*AÑADIR DESCRIPCION*

---

## 4. Versiones, Compatibilidad y Prerrequisitos

### 4.1 Tecnologías Utilizadas
* **Frontend:** React `^18.x` (con Vite)
* **Backend:** Python `3.12` (entorno conda `back`) / Django `6.1.1` / Django REST Framework `3.18.1` / PostgreSQL `15`
* **Bases de Datos:** PostgreSQL `^15.x` / MongoDB `^6.x` (soporte para transacciones multidocumento / Replica Set en desarrollo/producción)
* **Pasarela de Pago:** Sandbox

### 4.2 Cuentas y Servicios de Terceros Necesarios
* *AÑADIR DESCRIPCION*

---

## 5. Instalación Desde Clon Limpio y Comandos por Servicio. 

1. **Clonar el repositorio:**
   ```bash
   git clone https://github.com/SORRENTOS/Dev_web_bd.git
   ```

2. **Crear/activar el entorno virtual de Miniconda (`back`):**
   ```bash
   conda create -n back -c conda-forge --override-channels python=3.12 pip postgresql=15
   conda activate back
   cd web_buonero
   python -m pip install -r requirements.txt
   ```

3. **Base de datos PostgreSQL (servicio de Gestión):**
   El clúster se guarda en `~/pgdata` y no requiere `sudo`. El script `scripts/postgres.sh` lo inicializa, crea la base `tuto_django` con el usuario `admin` / contraseña `admin` y lo levanta en `127.0.0.1:5432`:
   ```bash
   ./scripts/postgres.sh start     # stop | restart | status
   python manage.py migrate
   ```

4. **Servicio de Catálogo e Inventario (MongoDB):**
   ```bash
   -- pendiente: este servicio aún no está implementado en el backend
   ```

5. **Servicio de Comercio (PostgreSQL):**
   ```bash
   -- pendiente: este servicio aún no está implementado en el backend
   ```

6. **Levantar la API:**
   ```bash
   conda activate back
   cd web_buonero
   python manage.py runserver 127.0.0.1:8000
   ```

7. **Frontend (React + Vite):**
   ```bash
   -- pendiente: el frontend consume la API en http://127.0.0.1:8000
   ```

### 5.1 Uso con Docker (PostgreSQL + API listos para usar)

Desde la raíz del repositorio, se copia el archivo de ejemplo y se levanta el stack:

```bash
cp .env.docker.example .env
docker compose up --build
```

El compose levanta dos servicios:

* `buonero-db`: PostgreSQL 15 con la base `tuto_django`, usuario `admin` / `admin`, datos persistentes en el volumen `postgres_data` y healthcheck.
* `buonero-api`: la API Django en `http://127.0.0.1:8000`. Al arrancar ejecuta `migrate`, siembra los usuarios iniciales (`admin`, `usuario_prueba` y `jajajacd`) y luego `runserver`.

El puerto de PostgreSQL publicado en el host es **5433**, dado que el clúster local de `scripts/postgres.sh` ocupa el 5432. Para utilizar el puerto 5432, se debe detener el clúster local con `./scripts/postgres.sh stop` y ajustar `DB_HOST_PORT=5432` en `.env`.

Si se prefiere ejecutar Django en la máquina local pero conectado a la base de Docker, se crea `web_buonero/.env` con `DB_HOST=127.0.0.1` y `DB_PORT=5433`, y se ejecutan los siguientes comandos:

```bash
cd web_buonero
python manage.py migrate
python manage.py seed_usuarios
python manage.py runserver 127.0.0.1:8000
```

El sembrado es idempotente: no sobrescribe contraseñas de usuarios existentes salvo que se configure `SEED_RESET_PASSWORDS=True` (o se ejecute `python manage.py seed_usuarios --reset-passwords`).

Comandos útiles: `docker compose ps`, `docker compose logs -f web`, `docker compose down` (los datos se conservan) y `docker compose down -v` (borra el volumen y la base).

---

## 6. Variables de Entorno Sin Secretos

### 6.1 Código

Copiar `web_buonero/.env.example` como `web_buonero/.env`. Todos los valores tienen un valor por defecto que ya funciona con la configuración-local; solo hay que cambiarlos si se usa otra base de datos:

```env
DJANGO_SECRET_KEY=django-insecure-cambiar-en-produccion
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1

DB_NAME=tuto_django
DB_USER=admin
DB_PASSWORD=admin
DB_HOST=127.0.0.1
DB_PORT=5432
```

> En producción se debe reemplazar `DJANGO_SECRET_KEY`, poner `DJANGO_DEBUG=False` y usar credenciales reales.

---

## 7. Datos Iniciales y Primer Administrador Seguro

Tras `migrate`, crear el usuario administrador del panel `/admin/`:

```bash
conda activate back
cd web_buonero
python manage.py createsuperuser
```

En esta máquina ya quedó creado el usuario `admin` (correo `admin@buonero.cl`) con contraseña de desarrollo `Buonero2026!`. Cámbiala con `python manage.py changepassword admin` antes de usarla en otro entorno.

---

## 8. Pruebas, Reportes; Estados, Reservas e Idempotencia

Endpoints disponibles (JSON):

| Método | Ruta | Autenticación | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/register/` | No | Crea usuario y devuelve `token` + datos del usuario. |
| `POST` | `/login/` | No | Valida `email`/`password` y devuelve `token` + usuario. |
| `GET` / `POST` | `/profile/` | `Authorization: Token <token>` | Devuelve los datos del usuario autenticado. |

Verificación rápida (con la API levantada):

```bash
curl -X POST http://127.0.0.1:8000/register/ \
  -H 'Content-Type: application/json' \
  -d '{"username":"cliente1","email":"cliente1@example.com","password":"ClaveSegura123"}'

curl -X POST http://127.0.0.1:8000/login/ \
  -H 'Content-Type: application/json' \
  -d '{"email":"cliente1@example.com","password":"ClaveSegura123"}'

curl http://127.0.0.1:8000/profile/ -H 'Authorization: Token <token>'
```

CORS habilitado para `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:3000` y `http://127.0.0.1:3000`.

*Estados, reservas temporales e idempotencia: pendiente de implementación en los próximos servicios.*

---

## 9. URLs, Despliegue Remoto, Cuotas y Persistencia

*AÑADIR DESCRIPCION*

---

## 10. Logs, Reintentos, Respaldos y Recuperación.

*AÑADIR DESCRIPCION*

---

## 11. Trazabilidad, Contribuciones y Limitaciones Conocidas

*AÑADIR DESCRIPCION*

---

## 12. Procedencia y Licencias de Recursos

* **Librerías de Terceros:** *AÑADIR LIBRERIAS*
* **Documentación Oficial de Referencia:**
  * [Django](https://www.djangoproject.com/)
  * [Django REST Framework](https://www.django-rest-framework.org/)
  * [ISO/IEC](https://www.iso.org/standard/78176.html)
  * [MongoDB Atomicity](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/)
  * [MongoDB Transactions](https://www.mongodb.com/docs/manual/core/transactions/)
