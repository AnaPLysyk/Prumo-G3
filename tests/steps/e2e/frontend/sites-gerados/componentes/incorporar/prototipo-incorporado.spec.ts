import { expect, test } from '@playwright/test'
import { criarComponente, criarSite } from '../../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'

// O protótipo v36 do Gunzel entregue pelo próprio serviço aparece dentro de um site da conta (componente "Protótipo incorporado").
test('site com o protótipo incorporado: publica, abre como visitante e o protótipo roda dentro da página', async ({ request, browser }, testInfo) => {
  test.setTimeout(120_000)
  const email = `proto-${Date.now()}@teste.local`
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'Gunzel Proto', email, password: 'senha-segura-123' } })).status()).toBe(202)
  const verificada = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  expect(verificada.status()).toBe(200)
  const headers = { Authorization: `Bearer ${(await verificada.json()).accessToken}` }
  const atual = await (await request.get('/api/v1/me/sites/rascunho', { headers })).json()
  const base = criarSite('servicos', 'barbearia', 'Gunzel Barber · Protótipo v36')
  const prototipo = { ...criarComponente('incorporar'), exemplo: false, titulo: 'Protótipo Gunzel Barber v36', link: '/prototipos/gunzel-barber.html' }
  const intruso = { ...criarComponente('incorporar'), exemplo: false, titulo: 'Externo', link: 'https://exemplo.com/pagina.html' }
  const website = { ...base, paginas: [{ ...base.paginas[0], secoes: [{ id: 'gunzel-prototipo', titulo: 'Protótipo', visivel: true, componentes: [prototipo, intruso] }] }] }
  const publicado = await request.put(`/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, {
    headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true },
  })
  expect(publicado.status(), await publicado.text()).toBe(200)

  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } })
  const pagina = await contexto.newPage()
  try {
    await pagina.goto(`/p/${atual.endereco}`)
    const site = pagina.frameLocator('iframe.prototype-frame').locator('.site-renderer')
    const incorporado = site.locator('iframe.site-incorporado')
    await expect(incorporado).toHaveCount(1) // o endereço de fora é recusado: só /prototipos/*.html
    await expect(incorporado).toHaveAttribute('src', '/prototipos/gunzel-barber.html')
    expect((await incorporado.boundingBox())!.width).toBeGreaterThan(900) // ocupa a largura toda, não uma coluna
    const dentro = incorporado.contentFrame()
    await expect(dentro.getByText('PROTÓTIPO v36', { exact: false }).first()).toBeVisible({ timeout: 30_000 })
    await pagina.screenshot({ path: testInfo.outputPath('prototipo-incorporado.png') })
  } finally {
    await contexto.close()
  }
})
