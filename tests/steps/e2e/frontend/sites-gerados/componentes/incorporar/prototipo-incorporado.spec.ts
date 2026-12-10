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
  const prototipo = { ...criarComponente('incorporar'), exemplo: false, titulo: 'Protótipo Gunzel Barber v36', link: '/prototipos/gunzel-barber.html?vista=site', itens: [...(criarComponente('incorporar').itens ?? []).filter((i) => !i.startsWith('telefone |') && !i.startsWith('modulo.fidelidade |')), 'telefone | (51) 98888-7777', 'modulo.fidelidade | nao'] }
    base.aparencia = { ...base.aparencia, corDeDestaque: '#12ab34' }
  const website = { ...base, paginas: [{ ...base.paginas[0], secoes: [{ id: 'gunzel-prototipo', titulo: 'Protótipo', visivel: true, componentes: [prototipo] }] }] }
  const publicado = await request.put(`/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, {
    headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true },
  })
  expect(publicado.status(), await publicado.text()).toBe(200)

  // O protótipo tem scripts embutidos: o servidor o entrega isolado (sem a origem do G3) e sem rede.
  const arquivo = await request.get('/prototipos/gunzel-barber.html')
  expect(arquivo.headers()['content-security-policy']).toMatch(/sandbox allow-scripts/)
  expect(arquivo.headers()['content-security-policy']).toContain("connect-src data: blob:")

  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } })
  const pagina = await contexto.newPage()
  const violacoes: string[] = []
  pagina.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) violacoes.push(m.text()) })
  pagina.on('pageerror', (e) => violacoes.push(String(e)))
  try {
    await pagina.goto(`/p/${atual.endereco}`)
    const site = pagina.frameLocator('iframe.prototype-frame').locator('.site-renderer')
    const incorporado = site.locator('iframe.site-incorporado')
    await expect(incorporado).toHaveCount(1)
    // Tela cheia: nenhuma moldura da plataforma (cabeçalho, título da seção, rodapé) em volta do protótipo.
    await expect(site.locator('header.site-renderer__topo, footer.site-renderer__rodape')).toHaveCount(0)
    // Mesmo com um título digitado na seção, nada aparece acima do protótipo e não sobra espaço em volta.
    await expect(site.locator('h2, .site-renderer__sobretitulo')).toHaveCount(0)
    await expect(pagina.frameLocator('iframe.prototype-frame').locator('body')).not.toContainText('Protótipo Gunzel Barber v36')
    expect((await incorporado.boundingBox())!.y).toBeLessThanOrEqual(1)
    await expect(incorporado).toHaveAttribute('src', '/prototipos/gunzel-barber.html?vista=site')
    expect((await incorporado.boundingBox())!.width).toBeGreaterThan(1200) // ocupa a largura toda
    const dentro = incorporado.contentFrame()
    // Só o site: a barra de simulação do protótipo (abas Proprietário, Profissional, +5 min…) não aparece.
    await expect(dentro.locator('#sec-hero')).toBeVisible({ timeout: 30_000 })
    await expect(dentro.locator('#demo')).toBeHidden()
    await expect(dentro.locator('.nav')).toBeVisible()
    // Conteúdo: o telefone digitado no componente aparece no "Local" do protótipo.
    await expect(dentro.locator('#locPhone')).toHaveText('(51) 98888-7777')
    // Desempenho: módulo desligado esconde a carteira de fidelidade.
    await expect(dentro.locator('#carteira')).toBeHidden()
    // Aparência: o destaque do site vira a cor de destaque do protótipo.
    await expect.poll(() => dentro.locator('html').evaluate((e) => getComputedStyle(e).getPropertyValue('--ember').trim())).toBe('#12ab34')
    expect(violacoes, violacoes.join('\n')).toEqual([])
    await pagina.screenshot({ path: testInfo.outputPath('prototipo-incorporado.png') })
  } finally {
    await contexto.close()
  }
})

// O site mostra só o site (cabeçalho colado no topo); a gestão (proprietário, profissional, mensagens) abre só na tela Desempenho.
test('protótipo: modo só o site começa no topo e modo gestão abre o painel do proprietário sem o site público', async ({ browser }) => {
  test.setTimeout(90_000)
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 800 } })
  const pagina = await contexto.newPage()
  try {
    await pagina.goto('/prototipos/gunzel-barber.html?vista=site')
    await expect(pagina.locator('#sec-hero')).toBeVisible({ timeout: 30_000 })
    await expect(pagina.locator('#demo')).toBeHidden()
    expect((await pagina.locator('.nav').boundingBox())!.y).toBeLessThanOrEqual(1) // sem o vão da barra de simulação

    await pagina.goto('/prototipos/gunzel-barber.html?vista=gestao')
    await expect(pagina.locator('#v-owner')).toBeVisible({ timeout: 30_000 })
    await expect(pagina.locator('#v-site')).toBeHidden()
    await expect(pagina.locator('#intro')).toBeHidden()
    // Sem a barra do protótipo: quem troca de tela é o Prumo (por mensagem), e o horário simulado volta como resposta.
    await expect(pagina.locator('#demo')).toBeHidden()
    expect((await pagina.locator('#ownSide').boundingBox())!.y).toBeLessThanOrEqual(1)
    await expect(pagina.locator('#ownSide button, #ownSide a, #ownSide [data-p]').first()).toBeVisible()
    await pagina.evaluate(() => window.postMessage({ tipo: 'prumo-gestao', vista: 'barber' }, '*'))
    await expect(pagina.locator('#v-barber')).toBeVisible()
    await pagina.evaluate(() => window.postMessage({ tipo: 'prumo-gestao', vista: 'wa' }, '*'))
    await expect(pagina.locator('#v-wa')).toBeVisible()
    const antes = await pagina.locator('#clock').textContent()
    await pagina.evaluate(() => window.postMessage({ tipo: 'prumo-gestao', acao: 'adv30' }, '*'))
    await expect.poll(() => pagina.locator('#clock').textContent()).not.toBe(antes)
    await pagina.evaluate(() => window.postMessage({ tipo: 'prumo-gestao', vista: 'owner' }, '*'))
    await expect(pagina.locator('#v-owner')).toBeVisible()
  } finally {
    await contexto.close()
  }
})

// O anúncio de entrada ocupa a tela toda (sem rolagem nem faixa em branco) ou a pessoa clica em Pular.
test('anúncio de entrada cobre a tela toda sem rolagem e some ao pular', async ({ request, browser }) => {
  test.setTimeout(120_000)
  const email = `entrada-${Date.now()}@teste.local`
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'Gunzel Entrada', email, password: 'senha-segura-123' } })).status()).toBe(202)
  const verificada = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  const headers = { Authorization: `Bearer ${(await verificada.json()).accessToken}` }
  const atual = await (await request.get('/api/v1/me/sites/rascunho', { headers })).json()
  const base = criarSite('servicos', 'barbearia', 'Gunzel Entrada')
  const prototipo = { ...criarComponente('incorporar'), exemplo: false, titulo: 'Protótipo', link: '/prototipos/gunzel-barber.html?vista=site' }
  const website = { ...base, paginas: [{ ...base.paginas[0], secoes: [{ id: 'gunzel-prototipo', titulo: '', visivel: true, componentes: [prototipo] }] }] }
  expect((await request.put(`/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, { headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true } })).status()).toBe(200)

  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 720 } })
  const pagina = await contexto.newPage()
  try {
    await pagina.goto(`/p/${atual.endereco}`)
    const externo = pagina.frameLocator('iframe.prototype-frame')
    const moldura = externo.locator('.site-incorporado-moldura')
    await expect(moldura).toHaveAttribute('data-entrada', '1', { timeout: 30_000 })
    const quadro = externo.locator('iframe.site-incorporado')
    const caixa = (await quadro.boundingBox())!
    expect(caixa.x).toBeLessThanOrEqual(1)
    expect(caixa.y).toBeLessThanOrEqual(1)
    expect(caixa.width).toBeGreaterThanOrEqual(1278)
    expect(caixa.height).toBeGreaterThanOrEqual(718)
    // sem rolagem enquanto o anúncio toca
    expect(await externo.locator('html').evaluate((e) => getComputedStyle(e).overflow)).toBe('hidden')
    await quadro.contentFrame().locator('#inSkip').click()
    await expect(moldura).toHaveAttribute('data-entrada', '0', { timeout: 10_000 })
    await expect(externo.locator('html')).not.toHaveCSS('overflow', 'hidden')
  } finally {
    await contexto.close()
  }
})

// Com o módulo Anúncio desligado em Conteúdo, o visitante não vê o anúncio de entrada.
test('módulo Anúncio desligado: o site publicado abre direto, sem anúncio de entrada', async ({ request, browser }) => {
  test.setTimeout(120_000)
  const email = `sem-anuncio-${Date.now()}@teste.local`
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'Gunzel Sem Anuncio', email, password: 'senha-segura-123' } })).status()).toBe(202)
  const verificada = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  const headers = { Authorization: `Bearer ${(await verificada.json()).accessToken}` }
  const atual = await (await request.get('/api/v1/me/sites/rascunho', { headers })).json()
  const base = criarSite('servicos', 'barbearia', 'Gunzel Sem Anuncio')
  const prototipo = { ...criarComponente('incorporar'), exemplo: false, titulo: 'Protótipo', link: '/prototipos/gunzel-barber.html?vista=site', itens: ['modulo.anuncio | nao'] }
  const website = { ...base, paginas: [{ ...base.paginas[0], secoes: [{ id: 'gunzel-prototipo', titulo: '', visivel: true, componentes: [prototipo] }] }] }
  expect((await request.put(`/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, { headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true } })).status()).toBe(200)
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 720 } })
  const pagina = await contexto.newPage()
  try {
    await pagina.goto(`/p/${atual.endereco}`)
    const quadro = pagina.frameLocator('iframe.prototype-frame').locator('iframe.site-incorporado').contentFrame()
    await expect(quadro.locator('#sec-hero')).toBeVisible({ timeout: 30_000 })
    await pagina.waitForTimeout(4000)
    await expect(quadro.locator('#intro')).toBeHidden()
    await expect(pagina.frameLocator('iframe.prototype-frame').locator('.site-incorporado-moldura')).toHaveAttribute('data-entrada', '0')
  } finally {
    await contexto.close()
  }
})
