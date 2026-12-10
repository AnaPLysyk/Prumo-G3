import { expect, test } from '@playwright/test'
import { aplicarModeloNoEditor } from './modelo-no-editor'
import { criarSiteG3Institucional } from '../../../../../../frontend/sites-gerados/modelos/modelo-g3-institucional'

test('emulador seleciona viewport real e mantém a resolução entre edição e publicação', async ({ page, browser }) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Teste Emulador')
  await page.getByLabel('E-mail').fill('emulador-' + Date.now() + '@teste.local')
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20000 })
  await aplicarModeloNoEditor(page, criarSiteG3Institucional())
  const quadro = page.frameLocator('iframe[title="Prévia responsiva do site"]')
  const renderer = quadro.locator('.site-renderer')
  for (const [categoria, nome, largura, altura] of [
    ['Celular', 'Android compacto', 360, 800],
    ['Celular', 'iPhone 15 Pro Max', 430, 932],
    ['Tablet', 'iPad Air', 820, 1180],
    ['Computador', 'Notebook HD', 1366, 768],
  ] as const) {
    await page.getByRole('button', { name: categoria, exact: true }).hover()
    await page.getByRole('button', { name: new RegExp(nome) }).click()
    await expect(renderer).toBeVisible()
    await expect.poll(() => renderer.evaluate(el => {
      const w = el.ownerDocument.defaultView!
      return [w.innerWidth, w.innerHeight, w.matchMedia('(max-width: 600px)').matches]
    })).toEqual([largura, altura, largura <= 600])
    await expect(renderer).toHaveClass(/site-renderer--edicao/)
    await page.getByRole('button', { name: 'Ver prévia da publicação' }).click()
    await expect(renderer).not.toHaveClass(/site-renderer--edicao/)
    await expect.poll(() => renderer.evaluate(el => [el.ownerDocument.defaultView!.innerWidth, el.ownerDocument.defaultView!.innerHeight])).toEqual([largura, altura])
    await page.getByRole('button', { name: 'Voltar à edição' }).click()
    await expect(renderer).toHaveClass(/site-renderer--edicao/)
  }
  await page.getByRole('button', { name: 'Celular', exact: true }).hover()
  await page.getByRole('button', { name: /Android compacto/ }).click()
  const campo = renderer.locator('.site-editavel:visible').first()
  await campo.fill('Texto em celular')
  await campo.blur()
  await page.getByRole('button', { name: 'Computador', exact: true }).hover()
  await page.getByRole('button', { name: 'Ajustar à área' }).click()
  await expect(page.locator('.site-editor__moldura .site-renderer')).toContainText('Texto em celular')
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20000 })
  const endereco = await page.evaluate(async () => {
    const resposta = await fetch('/api/v1/me/sites/rascunho', { headers: { Authorization: 'Bearer ' + sessionStorage.getItem('portfolio_access_token') } })
    return (await resposta.json()).endereco as string
  })
  const visitante = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 360, height: 800 } })
  try {
    const publico = await visitante.newPage()
    for (const [categoria, nome, largura, altura] of [
      ['Celular', 'Android compacto', 360, 800],
      ['Tablet', 'iPad Air', 820, 1180],
      ['Computador', 'Notebook HD', 1366, 768],
    ] as const) {
      await page.getByRole('button', { name: categoria, exact: true }).hover()
      await page.getByRole('button', { name: new RegExp(nome) }).click()
      if (await page.getByRole('button', { name: 'Ver prévia da publicação' }).isVisible()) await page.getByRole('button', { name: 'Ver prévia da publicação' }).click()
      await publico.setViewportSize({ width: largura, height: altura })
      await publico.goto(new URL('/p/' + endereco, page.url()).href)
      const publicado = publico.frameLocator('iframe.prototype-frame').locator('.site-renderer')
      await expect(publicado).toBeVisible()
      await expect(renderer).toBeVisible()
      const medir = (el: Element) => {
        const w = el.ownerDocument.defaultView!
        return [el, ...Array.from(el.querySelectorAll('.site-renderer__topo, .site-renderer__secao, .site-renderer__componentes'))].map(no => {
          const css = w.getComputedStyle(no)
          return [no.getBoundingClientRect().width, css.display, css.gridTemplateColumns, css.flexDirection, css.paddingLeft, css.paddingRight]
        })
      }
      await expect.poll(() => renderer.evaluate(medir)).toEqual(await publicado.evaluate(medir))
    }
  } finally { await visitante.close() }
})
