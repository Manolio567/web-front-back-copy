# Avance de Jazmín — corte 25-11-2026

## Contenidos y temas (S4-05, S4-06, S4-07)

API en `gestion`, PostgreSQL. GET `/paginas/`, GET/PATCH/PUT
`/paginas/{inicio|contacto|nosotros}/`. GET/PATCH `/configuracion/`.
Solo administradores activos modifican datos. Las lecturas son públicas.
Las migraciones crean tres páginas y la configuración sin sobrescribir ediciones.
Imágenes/banners mediante URLs HTTP(S) persistidas; deben apuntar a recursos
publicables de almacenamiento estable. No se copian los recursos locales protegidos.
La imagen informativa exige texto alternativo y el enlace exige texto visible.

Dependencia S4-01: se reutiliza autenticación Token y `is_staff` del modelo Django.
Se rechazan visitantes, clientes y administradores bloqueados. No se vincula
el modelo histórico `gestion.Usuario` a la identidad de sesión.

Validación: seis pruebas API positivas/negativas sobre PostgreSQL 15; validaciones
de URL/correo, persistencia entre consultas, permisos y cuatro temas.

```powershell
$env:DB_PORT='5433'
.\.venv\Scripts\python web_buonero/manage.py test gestion
```

Frontend relacionado: `src/views/Contenidos.jsx`, `src/components/Tema.jsx`.
Build, pruebas Playwright contra API real y capturas a 360/768/1440 px.
La comprobación visual de contenidos no acredita todavía todo S8-04.

## Carrito y dependencias (S5-04 a S5-08)

Catálogo real MongoDB con lista paginada de máximo 50; detalle activo;
creación/edición administrativa básica. El carrito persiste en PostgreSQL,
una línea por identificador, sin reservas; GET/POST/PATCH/DELETE `/carrito/`.
El visitante presenta `X-Carrito` UUID aleatorio (secreto de acceso al carrito);
el cliente se identifica por Token y solo recibe su carrito. No se envían
precios válidos desde el navegador. POST `/carrito/combinar/` consume el carrito
anónimo una sola vez, suma por identificador y ajusta cantidades al stock actual.
Se preserva el origen ante fallo técnico. Máximo 50 líneas/999 unidades por línea.

Cinco pruebas adicionales con PostgreSQL y MongoDB reales: cálculo autoritativo,
no reserva, cantidades inválidas, merge idempotente, roles y carrito ajeno.
Playwright comprobó agregar, cambiar cantidad, registro/retorno, ajuste y eliminación.
Los productos E2E se desactivan al finalizar; no se borran historiales.

Mongo local: `docker compose up -d mongo`; replica set `rs0` inicializado por
healthcheck. `MONGO_URI` por defecto apunta al host local, `MONGO_DB=buhonero`.
Para pruebas usar `MONGO_DB=buhonero_tests`. Los módulos están integrados en
Django; la separación operativa completa de microservicios sigue pendiente.

## Alcance pendiente

S06/S07 implementados para la compra sin pasarela solicitada: POST `/checkout/`
con clave UUID idempotente, nombre y correo; el backend crea intención durable,
reserva todas las líneas en transacción Mongo y consolida inventario una sola vez.
Un error incierto produce `REVISION_REQUERIDA`; la consulta propia de orden
o `conciliar_ordenes` recuperan la operación. Una reserva vencida libera reservado,
sin reducir físico. El carrito solo se consume una vez tras confirmación.

GET `/ordenes/` y `/ordenes/{uuid}/` verifican cliente/propiedad. La UI incluye
checkout, snapshot, historial, confirmación condicionada y notificación pendiente.
La administración puede conciliar y reintentar notificaciones. El correo utiliza
SMTP configurado por entorno; sin SMTP operativo queda PENDIENTE y la orden sigue
CONFIRMADA. No se declara entrega real de correo con un mock o backend en memoria.
El envío es al menos una vez: una caída después de aceptación SMTP y antes del
registro SQL puede duplicar el correo; no duplica orden ni movimiento de stock.

Dieciocho pruebas API con PostgreSQL/MongoDB reales, incluyendo veinte carreras
por última unidad, transacción fallida sin reserva parcial, cinco repeticiones,
propiedad, snapshot, expiración e interrupción recuperable. El fallo SMTP se inyecta
en prueba y el reintento se verifica con backend de correo en memoria.
Playwright verifica compra real y resumen a 360/768/1440, edición posterior del
producto sin alterar snapshot y notificación pendiente. La prueba de interfaz para
estado incierto usa respuestas interceptadas; no sustituye las pruebas de backend.

Dependencia adicional: POST `/logout/` invalida el token en servidor; la UI espera
la respuesta y conserva sesión ante fallo técnico. El token DRF es único por usuario,
por lo que el cierre invalida los navegadores que compartan esa credencial.

S8-04: auditoría de las vistas de Jazmín completada: 12 pruebas Playwright aprobadas,
con axe para reglas WCAG A/AA, teclado/foco, modal de login/registro, cuatro temas,
contenidos, catálogo/detalle, carrito, checkout, resumen y sus vistas administrativas.
Sin desborde horizontal a 360/768/1440 px. Capturas locales fuera de Git.
La prueba de carrito se amplió después de la suite completa para incluir detalle
y también pasó. Build correcto; lint sin errores y tres advertencias previas en
`AdminProductos.jsx`, ajeno a este incremento. No equivale a certificación WCAG.

No se declaran completos los sprints
del equipo: gestión integral de usuarios/productos, microservicios desplegables
por separado, cobertura global y despliegue remoto requieren trabajo adicional.

Por instrucción de Jazmín se excluyen pasarelas y pago sandbox del trabajo.
Esto modifica el alcance del enunciado local; no se declara aprobado el criterio
académico de pago sandbox. No se han creado PRs ni publicado cambios remotos.

## Commits por bloque funcional

| Bloque de tareas de Jazmín | Backend | Frontend |
| --- | --- | --- |
| S4-05/06/07: contenidos y temas | `fa798f0` | `f114d6b` |
| S5-04/08: carrito y dependencias | `c580e45` | `3224a64` |
| S06/S07: checkout y resumen, sin pasarela | `3e81ded` | `6aba124` |
| S8-04: calidad y evidencia | commit de cierre de este informe | commit de cierre del informe frontend |

Son bloques funcionales revisables, no etiquetas de sprint completo del equipo.
Dependencias y criterios se verificaron en los planes locales protegidos; estos
no se incorporaron al historial compartido.

Al cerrar se desactivaron doce cuentas creadas por las pruebas E2E y se invalidaron
sus tokens. Se desactivaron los productos de prueba aún activos; se preservaron
órdenes, snapshots y movimientos. Los servicios locales permanecen disponibles
para revisión. Crear un administrador propio con `createsuperuser` para la demo;
no se deja una cuenta E2E administradora operativa.
