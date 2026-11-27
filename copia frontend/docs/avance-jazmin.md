# Jazmín — evidencia hasta 25-11-2026

Se usaron las skills `buho-frontend-delivery` y `buho-wireframe-ui` para conservar
la organización React/servicio HTTP y el sistema de colores de los wireframes,
con estados de red, validación y confirmación dependientes del backend real.
Los recursos de contexto protegidos no forman parte de los commits.

| Tarea | Implementación | Evidencia |
| --- | --- | --- |
| S4-05/06 | Editores de Inicio, Contacto y Quiénes somos conectados a PostgreSQL, errores por campo | `tests/contenidos.spec.js`, suite backend `gestion` |
| S4-07 | Cuatro temas persistidos por API y variables CSS compartidas | Cuatro cambios y recargas en Playwright; capturas `tema-*.png` |
| S5-04/08 | Catálogo/detalle reales, carrito, edición, eliminación, totales, merge y ajustes | `tests/carrito.spec.js`, cinco pruebas backend iniciales |
| S6-01/02/03/04/06 | Checkout autenticado, datos del comprador, reserva, snapshot y estados | `tests/checkout.spec.js`, pruebas backend de transacción y veinte carreras |
| S7-05/06 | Resumen propio, historial, confirmación condicionada y notificación pendiente/reintento | `tests/checkout.spec.js`, recuperación y correo en backend |
| S8-04 | Teclado, foco, labels, alt y ausencia de desborde a 360/768/1440 | `tests/accesibilidad.spec.js`; capturas de contenidos, checkout, resumen y admin |

Pago y pasarela sandbox excluidos por instrucción de Jazmín. El botón confirma
una compra sin cobro: el backend reserva y consolida inventario; únicamente
`CONFIRMADA` muestra éxito. Un resultado incierto muestra revisión/pendiente.
No se solicitan tarjetas, CVV ni información de despacho.

## Ejecución

Arrancar Django en 8000 y PostgreSQL/MongoDB según el README backend.

```powershell
npm install
npx playwright install chromium
npm run dev
```

En otra terminal, proporcionar por entorno `E2E_ADMIN_TOKEN` de un administrador
activo de la API local, sin guardarlo en Git. Después ejecutar:

```powershell
npx playwright test
npm run build
npm run lint
```

Sin ese token las pruebas administrativas se omiten explícitamente. Las pruebas
de compra real crean cuentas/productos de prueba; desactivan los productos al
terminar y preservan las órdenes. Utilizar una base local de desarrollo.
La prueba de estado incierto intercepta respuestas para verificar la presentación;
las pruebas de reserva, idempotencia y recuperación se ejecutan contra MongoDB y
PostgreSQL en backend.

Las capturas quedan en `test-results/` y las trazas en `.playwright-results/`, fuera de Git para evitar incorporar
credenciales o datos de prueba. Axe comprueba reglas automatizables de WCAG A/AA;
la prueba de teclado verifica ciclo de foco, Escape y devolución del foco del modal.
Esto no constituye una certificación completa de accesibilidad.

## Límites del corte

Resultado: doce pruebas Playwright aprobadas, build correcto y lint sin errores.
Persisten tres advertencias previas en `AdminProductos.jsx`. Tras la suite completa
se amplió y aprobó la prueba de carrito para incluir el detalle a tres tamaños.
Backend: dieciocho pruebas aprobadas contra PostgreSQL/MongoDB reales.
Commits funcionales previos: `f114d6b` (contenidos), `3224a64` (carrito) y
`6aba124` (checkout/resumen). Este informe acompaña el commit S8-04.

Al cerrar se invalidaron las credenciales y se desactivaron las cuentas E2E.
Las órdenes de prueba permanecen como evidencia; sus productos quedan inactivos.
Crear un administrador propio en Django para una revisión manual.

No se da por terminado ningún sprint completo del equipo. La UI administrativa
de productos y sus datos de demostración previos, la gestión integral de usuarios,
el formulario público de mensajes y el despliegue remoto no se acreditan con este
incremento. No bloquean la edición de contenidos ni el flujo de compra verificado.
El correo real requiere SMTP; el fallo deja la compra confirmada y la notificación
pendiente, disponible para reintento administrativo. Los detalles backend y los
comandos de conciliación están en `docs/avance-jazmin.md` del repositorio backend.
