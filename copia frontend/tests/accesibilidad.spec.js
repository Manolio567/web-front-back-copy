import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

for (const width of [360, 768, 1440]) {
  test(`S8-04: teclado y accesibilidad pública a ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const ruta of ['inicio', 'catalogo', 'carrito', 'contacto', 'nosotros', 'checkout', 'no-existe']) {
      await page.goto(`/#${ruta}`)
      await expect(page.locator('main')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
      const results = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()
      expect(results.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => [n.target, n.failureSummary]) }))).toEqual([])
    }
    await page.goto('/')
    await page.getByRole('button', { name:'Iniciar sesión', exact:true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    const results = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()
    expect(results.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))).toEqual([])
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]'))).toBeTruthy()
    }
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name:'Iniciar sesión', exact:true })).toBeFocused()
    await page.getByRole('button', { name:'Iniciar sesión', exact:true }).click()
    await page.getByRole('button', { name:'Crear una cuenta', exact:true }).click()
    expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
  })
}

test('S8-04: administración de contenidos, temas y órdenes', async ({ page }) => {
  test.skip(!process.env.E2E_ADMIN_TOKEN, 'Define E2E_ADMIN_TOKEN.')
  await page.addInitScript(token => localStorage.setItem('token', token), process.env.E2E_ADMIN_TOKEN)
  await page.goto('/')
  await expect(page.getByRole('heading', { level:1, name:'Resumen general' })).toBeVisible()
  for (const width of [360,768,1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const section of ['Contenidos', 'Configuración', 'Órdenes']) {
      const menu = page.getByRole('button', { name:'Abrir menú', exact:true })
      if (await menu.isVisible()) await menu.click()
      await page.getByRole('navigation', { name:'Navegación administrativa' }).getByRole('button', { name:section, exact:false }).click()
      await expect(page.locator('.buho-panel')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
      const results = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()
      expect(results.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))).toEqual([])
    }
    await page.screenshot({ path: `test-results/admin-${width}.png`, fullPage:true })
  }
})
