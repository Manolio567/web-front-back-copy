import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('S5-04/08: agregar, editar, eliminar y conservar después de registro', async ({ page, request }) => {
  test.skip(!process.env.E2E_ADMIN_TOKEN, 'Define E2E_ADMIN_TOKEN.')
  const headers = { Authorization: `Token ${process.env.E2E_ADMIN_TOKEN}` }
  const response = await request.post('/api/gestion/productos/', { headers, data: {
    nombre: `Accesorio E2E ${Date.now()}`, descripcion: 'Producto de prueba de integración',
    precio: 1200, stock_fisico: 10,
    imagenes: Array.from({ length: 4 }, (_, i) => `https://example.com/${i}.png`),
  } })
  expect(response.status()).toBe(201)
  const p = await response.json()
  try {
    await page.goto('/')
    await page.getByRole('link', { name: 'Catálogo', exact: true }).click()
    const card = page.locator('article').filter({ has: page.getByRole('heading', { name: p.nombre }) })
    await card.getByRole('button', { name: p.nombre, exact:true }).click()
    await expect(page.getByRole('heading', { level:1, name:p.nombre })).toBeVisible()
    for (const width of [360,768,1440]) {
      await page.setViewportSize({ width, height:900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
      expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([])
      await page.screenshot({ path: `test-results/detalle-${width}.png`, fullPage:true })
    }
    await page.getByRole('button', { name:'Volver al catálogo', exact:true }).click()
    await card.getByRole('button', { name: 'Agregar al carrito' }).click()
    await page.getByRole('button', { name: 'Ver carrito', exact: true }).click()
    await expect(page.getByRole('heading', { name: /Total:/ })).toContainText('1.200')
    await page.getByRole('spinbutton').fill('2')
    await page.getByRole('button', { name: 'Actualizar cantidad' }).click()
    await expect(page.getByRole('heading', { name: /Total:/ })).toContainText('2.400')
    for (const width of [360,768,1440]) {
      await page.setViewportSize({ width, height:900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
      expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([])
      await page.screenshot({ path: `test-results/carrito-${width}.png`, fullPage:true })
    }
    await page.getByRole('button', { name: 'Inicia sesión para continuar' }).click()
    await page.getByRole('button', { name: 'Crear una cuenta', exact: true }).click()
    await page.getByLabel('Correo electrónico').fill(`e2e-${Date.now()}@example.com`)
    await page.getByLabel('Nombre de Usuario').fill(`e2e-${Date.now()}`)
    await page.getByLabel('Contraseña', { exact: true }).fill('PruebaIntegracion!28641')
    await page.getByLabel('Confirmar contraseña').fill('PruebaIntegracion!28641')
    await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click()
    await expect(page.getByRole('heading', { name: /Total:/ })).toContainText('2.400')
    await expect(page.getByRole('heading', { name: 'Ajustes de tu carrito' })).toBeVisible()
    await page.getByRole('button', { name: `Eliminar ${p.nombre}` }).click()
    await expect(page.getByText('No hay productos en el carrito.')).toBeVisible()
  } finally {
    expect((await request.patch(`/api/gestion/productos/${p.id}/`, { headers, data: { activo: false } })).ok()).toBeTruthy()
  }
})
