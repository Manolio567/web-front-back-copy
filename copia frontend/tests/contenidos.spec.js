import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('S4-05/06: editor publica cambios y conserva datos ante rechazo', async ({ page, request, browser }) => {
  test.skip(!process.env.E2E_ADMIN_TOKEN, 'Define E2E_ADMIN_TOKEN de una cuenta administradora local.')
  const headers = { Authorization: `Token ${process.env.E2E_ADMIN_TOKEN}` }
  const original = await (await request.get('/api/paginas/inicio/')).json()
  try {
    await page.addInitScript(token => localStorage.setItem('token', token), process.env.E2E_ADMIN_TOKEN)
    await page.goto('/')
    await page.getByRole('button', { name: 'Contenidos', exact: false }).first().click()
    await page.getByLabel('Título', { exact: false }).fill('Inicio verificado de Jazmín')
    await page.getByRole('button', { name: 'Guardar y publicar' }).click()
    await expect(page.getByRole('status')).toContainText('guardados y publicados')
    await page.getByLabel('URL de enlace').fill('https://example.com/catalogo')
    await page.getByRole('button', { name: 'Guardar y publicar' }).click()
    await expect(page.getByRole('alert')).toContainText('enlace_texto')
    expect((await (await request.get('/api/paginas/inicio/')).json()).titulo).toBe('Inicio verificado de Jazmín')
    const publico = await browser.newContext()
    try {
      const nueva = await publico.newPage()
      await nueva.goto('http://127.0.0.1:5173/')
      await expect(nueva.getByRole('heading', { level: 1 })).toHaveText('Inicio verificado de Jazmín')
    } finally { await publico.close() }
  } finally {
    await request.patch('/api/paginas/inicio/', { headers, data: original })
  }
})

test('S4-07: los cuatro temas persisten al recargar', async ({ page, request }) => {
  test.skip(!process.env.E2E_ADMIN_TOKEN, 'Define E2E_ADMIN_TOKEN.')
  const headers = { Authorization: `Token ${process.env.E2E_ADMIN_TOKEN}` }
  const original = await (await request.get('/api/configuracion/')).json()
  try {
    for (const tema of ['violeta', 'bosque', 'oceano', 'claro']) {
      expect((await request.patch('/api/configuracion/', { headers, data: { tema } })).ok()).toBeTruthy()
      await page.goto('/')
      await expect(page.locator('html')).toHaveAttribute('data-tema', tema)
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-tema', tema)
      await page.screenshot({ path: `test-results/tema-${tema}.png`, fullPage: true })
      expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([])
      await page.getByRole('link', { name: 'Contacto', exact: true }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacto')
      await expect(page.locator('html')).toHaveAttribute('data-tema', tema)
    }
  } finally { await request.patch('/api/configuracion/', { headers, data: original }) }
})

for (const width of [360, 768, 1440]) {
  test(`S8-04: contenidos sin desborde a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    for (const nombre of ['Inicio', 'Contacto', 'Quiénes somos']) {
      await page.getByRole('link', { name: nombre, exact: true }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    }
    await page.screenshot({ path: `test-results/contenidos-${width}.png`, fullPage: true })
  })
}
