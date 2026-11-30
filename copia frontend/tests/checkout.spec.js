import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('S6/S7: checkout con Webpay reserva, resumen y botón completar pago', async ({ page, request }) => {
  test.skip(!process.env.E2E_ADMIN_TOKEN, 'Define E2E_ADMIN_TOKEN.')
  const headers = { Authorization: `Token ${process.env.E2E_ADMIN_TOKEN}` }
  const seed = Date.now()
  const product = await request.post('/api/gestion/productos/', { headers, data: {
    nombre: `Accesorio checkout ${seed}`, descripcion: 'Prueba de compra con pasarela', precio: 1800,
    stock_fisico: 10, imagenes: [0,1,2,3].map(n => `https://example.com/test-${n}.png`),
  } })
  expect(product.status()).toBe(201)
  const p = await product.json()
  const registration = await request.post('/api/register/', { data: {
    username: `compra-${seed}`, email: `compra-${seed}@example.com`, password: 'Integracion!Compra28374',
  } })
  expect(registration.status()).toBe(201)
  const { token } = await registration.json()
  const auth = { Authorization: `Token ${token}` }
  try {
    expect((await request.post('/api/carrito/', { headers: auth, data: { producto_id: p.id, cantidad: 2 } })).ok()).toBeTruthy()
    await page.addInitScript(value => localStorage.setItem('token', value), token)
    await page.goto('/')
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: 'Carrito', exact: true }).click()
    await page.getByRole('button', { name: 'Continuar al checkout' }).click()
    await page.getByLabel('Nombre completo').fill('Cliente de prueba')
    for (const width of [360,768,1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.screenshot({ path: `test-results/checkout-${width}.png`, fullPage: true })
      expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([])
      const overflow = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => el.getBoundingClientRect().right > innerWidth + 1).map(el => `${el.tagName}.${el.className}`).slice(0,10))
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), overflow.join(',')).toBeTruthy()
    }
    await page.getByRole('button', { name: 'Confirmar compra', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Pago pendiente', exact: true })).toBeVisible({ timeout: 10000 })
    await expect(page.getByRole('button', { name: 'Completar pago', exact: true })).toBeVisible()
    const ordenId = await page.evaluate(() => sessionStorage.getItem('orden_seleccionada'))
    expect(ordenId).toBeTruthy()
    const detalle = await request.get(`/api/ordenes/${ordenId}/`, { headers: auth })
    expect((await detalle.json()).pago_estado).toBe('PENDIENTE')

    // No llamamos a Transbank de verdad: simulamos la URL que devuelve la API.
    await page.route(`**/api/pagos/transbank/iniciar/${ordenId}/`, route => route.fulfill({
      json: { orden_id: ordenId, token: 'token-simulado', url: 'http://127.0.0.1:5173/pago-simulado' },
    }))
    await page.route('**/pago-simulado', route => {
      expect(route.request().method()).toBe('POST')
      expect(route.request().postData()).toContain('token_ws=token-simulado')
      route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Webpay simulado</h1>' })
    })
    await page.getByRole('button', { name: 'Completar pago', exact: true }).click()
    await expect(page).toHaveURL(/\/pago-simulado$/)

    await page.goto('/#resumen')
    await expect(page.getByRole('heading', { name: /Total:/ })).toContainText('3.600')
    await expect(page.getByText(p.nombre, { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Actualizar estado' }).click()
    for (const width of [360,768,1440]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
      await page.screenshot({ path: `test-results/resumen-${width}.png`, fullPage: true })
      expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([])
    }
    await page.getByRole('button', { name: 'Ver mis pedidos' }).click()
    await expect(page.getByRole('heading', { name: 'Mis pedidos' })).toBeVisible()
  } finally {
    expect((await request.patch(`/api/gestion/productos/${p.id}/`, { headers, data: { activo: false } })).ok()).toBeTruthy()
  }
})

test('S6-06: revisión requerida no muestra confirmación', async ({ page }) => {
  await page.route('**/api/profile/', route => route.fulfill({ json: { id: 99, email: 'c@example.com', is_staff: false } }))
  await page.route('**/api/carrito/combinar/', route => route.fulfill({ json: { lineas: [{ producto_id:'p', nombre:'Prueba', cantidad:1, subtotal:1000, precio:1000, estado:'disponible' }], comprable:true,total:1000 } }))
  await page.route('**/api/carrito/', route => route.fulfill({ json: { lineas: [{ producto_id:'p', nombre:'Prueba', cantidad:1, subtotal:1000, precio:1000, estado:'disponible' }], comprable:true,total:1000 } }))
  await page.route('**/api/checkout/', route => route.fulfill({ status:202, json:{ id:'pendiente', estado:'REVISION_REQUERIDA' } }))
  await page.route('**/api/ordenes/pendiente/', route => route.fulfill({ json:{ id:'pendiente', estado:'REVISION_REQUERIDA', snapshot:[],total:0,creada:new Date().toISOString() } }))
  await page.addInitScript(() => localStorage.setItem('token','token-exclusivo-test-ui'))
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name:'Carrito', exact:true }).click()
  await page.getByRole('button', { name:'Continuar al checkout' }).click()
  await page.getByLabel('Nombre completo').fill('Cliente prueba')
  await page.getByRole('button', { name:'Confirmar compra', exact:true }).click()
  await expect(page.getByRole('heading', { name:'Compra en revisión' })).toBeVisible()
  await expect(page.getByRole('heading', { name:'Compra confirmada' })).toHaveCount(0)
})

test('S6-08: completar pago redirige a la URL entregada por Webpay', async ({ page }) => {
  const orden = {
    id: 'orden-pago', estado: 'PAGO_PENDIENTE', metodo_pago: 'TRANSBANK', pago_estado: 'PENDIENTE',
    total: 1000, creada: new Date().toISOString(), notificacion: 'PENDIENTE',
    snapshot: [{ producto_id:'p', nombre:'Prueba', cantidad:1, subtotal:1000, precio:1000 }],
  }
  await page.route('**/api/profile/', route => route.fulfill({ json: { id: 99, email: 'c@example.com', is_staff: false } }))
  await page.route('**/api/carrito/', route => route.fulfill({ json: { lineas: [], comprable: true, total: 0 } }))
  await page.route('**/api/ordenes/orden-pago/', route => route.fulfill({ json: orden }))
  await page.route('**/api/pagos/transbank/orden-pago/estado/', route => route.fulfill({ json: { ...orden, orden } }))
  let iniciados = 0
  await page.route('**/api/pagos/transbank/iniciar/orden-pago/', route => {
    iniciados++
    expect(route.request().method()).toBe('POST')
    route.fulfill({ json: { ...orden, token: 'token-simulado', url: 'http://127.0.0.1:5173/pago-simulado' } })
  })
  await page.route('**/pago-simulado', route => {
    expect(route.request().method()).toBe('POST')
    expect(route.request().postData()).toContain('token_ws=token-simulado')
    route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Webpay simulado</h1>' })
  })
  await page.addInitScript(() => {
    localStorage.setItem('token', 'token-pago')
    sessionStorage.setItem('orden_seleccionada', 'orden-pago')
  })
  await page.goto('/#resumen')
  await expect(page.getByRole('heading', { name: 'Pago pendiente', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Completar pago', exact: true }).click()
  await expect(page).toHaveURL(/\/pago-simulado$/)
  expect(iniciados).toBe(1)
})

test('S6-09: al volver de Webpay se muestra el resultado y Mis pedidos dice Pago completado', async ({ page }) => {
  const ordenPagada = {
    id: 'orden-confirmada', estado: 'CONFIRMADA', metodo_pago: 'TRANSBANK', pago_estado: 'AUTORIZADA',
    total: 1000, creada: new Date().toISOString(), notificacion: 'ENVIADA', snapshot: [],
  }
  await page.route('**/api/profile/', route => route.fulfill({ json: { id: 99, email: 'c@example.com', is_staff: false } }))
  await page.route('**/api/carrito/', route => route.fulfill({ json: { lineas: [], comprable: true, total: 0 } }))
  await page.route('**/api/ordenes/', route => route.fulfill({ json: [ordenPagada] }))
  await page.route('**/api/ordenes/orden-confirmada/', route => route.fulfill({ json: ordenPagada }))
  await page.addInitScript(() => {
    localStorage.setItem('token', 'token-pago')
    sessionStorage.setItem('orden_seleccionada', 'orden-confirmada')
  })
  await page.goto('/?pago=autorizado&orden=orden-confirmada#resumen')
  await expect(page.getByText('Pago aprobado en Webpay. Tu compra quedó confirmada.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Compra confirmada', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/#resumen$/)
  await page.getByRole('button', { name: 'Ver mis pedidos' }).click()
  await expect(page.getByRole('heading', { name: 'Mis pedidos' })).toBeVisible()
  await expect(page.getByText('Pago completado', { exact: true })).toBeVisible()
})
