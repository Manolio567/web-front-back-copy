import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('S6/S7: checkout real, snapshot, resumen y notificación pendiente', async ({ page, request }) => {
  test.skip(!process.env.E2E_ADMIN_TOKEN, 'Define E2E_ADMIN_TOKEN.')
  const headers = { Authorization: `Token ${process.env.E2E_ADMIN_TOKEN}` }
  const seed = Date.now()
  const product = await request.post('/api/gestion/productos/', { headers, data: {
    nombre: `Accesorio checkout ${seed}`, descripcion: 'Prueba de compra sin pasarela', precio: 1800,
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
    await expect(page.getByRole('heading', { name: 'Compra confirmada', exact: true })).toBeVisible({ timeout: 10000 })
    await expect(page.getByText(/Notificación pendiente/)).toBeVisible()
    await request.patch(`/api/gestion/productos/${p.id}/`, { headers, data: { precio: 9000, nombre: 'Nombre editado' } })
    await page.getByRole('button', { name: 'Actualizar estado' }).click()
    await expect(page.getByRole('heading', { name: /Total:/ })).toContainText('3.600')
    await expect(page.getByText(p.nombre, { exact: true })).toBeVisible()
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
