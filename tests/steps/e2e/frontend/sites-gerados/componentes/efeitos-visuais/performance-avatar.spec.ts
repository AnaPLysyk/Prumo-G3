import { expect, test } from '@playwright/test'
import { criarSite } from '../../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'

test.describe('performance dos avatares publicos', () => {
  test.skip(Boolean(process.env.BASE_URL), 'fixture descartavel local')
  for (const avatar3d of [false, true]) {
    test(avatar3d ? 'avatar 3D carrega scripts somente quando necessario' : 'site comum nao baixa motor de avatares', async ({ page, request }) => {
      const publico = await request.get('/api/v1/sites/ana')
      expect(publico.status()).toBe(200)
      const documento = await publico.json()
      documento.conteudo.website = criarSite('branco', '', 'Performance QA')
      documento.conteudo.assistant = avatar3d
        ? { enabled: true, identity: { name: 'Avatar QA', avatarUrl: 'prumo-3d:0', visible: true }, contexts: [{id:'qa'}], flows: [] }
        : { enabled: false }
      const scripts: string[] = []
      page.on('request', r => { if (/\/(three-0\.159\.0\.min|robos-3d-prumo)\.js$/.test(r.url())) scripts.push(new URL(r.url()).pathname) })
      await page.route('**/api/v1/sites/ana', r => r.fulfill({json:documento}))
      await page.goto('/site-generico.html?portfolio=ana')
      await expect(page.locator('.site-renderer')).toBeVisible({timeout:20000})
      if (avatar3d) {
        await expect(page.locator('.assistente-robo-3d')).toBeVisible()
        await expect.poll(() => scripts.length).toBe(2)
        await expect.poll(() => page.evaluate(() => Boolean((window as any).PrumoRobos))).toBe(true)
        expect(new Set(scripts).size).toBe(2)
      } else {
        await expect(page.locator('.assistente-robo-3d')).toHaveCount(0)
        expect(scripts).toEqual([])
      }
    })
  }
})
