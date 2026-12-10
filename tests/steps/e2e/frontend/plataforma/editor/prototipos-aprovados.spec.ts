import { expect, test, type Page } from '@playwright/test'
import { aplicarModeloNoEditor } from './modelo-no-editor'
import { criarSiteMvpAcai } from '../../../../../../frontend/sites-gerados/modelos/modelo-mvp-acai'
import { criarSiteG3Institucional } from '../../../../../../frontend/sites-gerados/modelos/modelo-g3-institucional.ts'
import { criarSiteAcaiDaThais } from '../../../../../../frontend/sites-gerados/modelos/modelo-acai-da-thais.ts'

// Fidelidade aos protótipos aprovados (G3 Institucional e Açaí da Thaís): medidas tiradas do site publicado
// que só passam com os ajustes ancorados nos IDs do modelo. Sem eles, o título abre numa linha só,
// o rodapé do açaí vira flex e os filetes somem — cada asserção abaixo falha nesse cenário.

async function abrirPublico(page: Page, chave: string, site: unknown) {
  await page.route('**/api/v1/sites/**', (rota) => rota.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ endereco: chave, publicado: true, emExemplos: true, revisao: 1, conteudo: { website: site, profile: { name: '' } } }),
  }))
  await page.goto(`/site-generico.html?portfolio=${chave}`)
  await expect(page.locator('.site-renderer')).toBeVisible()
}

const medir = (page: Page, seletor: string) => page.locator(seletor).first().evaluate((el) => {
  const css = getComputedStyle(el)
  const r = el.getBoundingClientRect()
  return { w: r.width, h: r.height, right: r.right, fs: parseFloat(css.fontSize), lh: parseFloat(css.lineHeight), shadow: css.boxShadow, display: css.display, pb: css.paddingBottom, fd: css.flexDirection }
})

test('G3 publicado: abertura em duas linhas, fechamento numa e filete da vitrine visível', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirPublico(page, 'g3', criarSiteG3Institucional())
  const h1 = await medir(page, '#g3-abertura .site-componente--titulo')
  expect(h1.h / h1.lh, 'abertura quebrada em duas linhas, como no protótipo').toBeGreaterThan(1.9)
  expect(h1.h / h1.lh).toBeLessThan(2.1)
  const fechamento = await medir(page, '#g3-fechamento .site-componente--titulo')
  expect(fechamento.h / fechamento.fs, 'fechamento numa linha só na tela grande').toBeLessThan(1.3)
  const vitrine = await medir(page, '#g3-produtos .site-componente--produto')
  expect(vitrine.shadow, 'filete superior do painel sobrevive a "contornos: nenhum"').toContain('inset')
  const marca = await medir(page, '.site-renderer__marca')
  expect(marca.fs, 'nome da marca no corpo pequeno do protótipo').toBe(11)
  expect((await medir(page, '.site-renderer__rodape')).display, 'créditos vivem na faixa de fechamento').toBe('none')
})

test('G3 publicado no celular: abertura em duas linhas e nada fora da tela', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await abrirPublico(page, 'g3', criarSiteG3Institucional())
  const h1 = await medir(page, '#g3-abertura .site-componente--titulo')
  expect(h1.h / h1.lh).toBeGreaterThan(1.9)
  const rolagem = await page.evaluate(() => document.scrollingElement!.scrollWidth - document.documentElement.clientWidth)
  expect(rolagem).toBe(0)
})

test('Açaí publicado: rodapé em grade com links à direita e filete próprio', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirPublico(page, 'acai', criarSiteAcaiDaThais())
  const rodape = await medir(page, '.site-renderer__rodape')
  expect(rodape.display, 'grade do protótipo vence a variante genérica de rodapé').toBe('grid')
  expect(rodape.shadow, 'filete do rodapé sobrevive a "contornos: nenhum"').toContain('inset')
  const nav = await medir(page, '.site-renderer__rodape nav')
  const pad = await page.locator('.site-renderer__rodape').evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft))
  expect(Math.abs(nav.right - (1440 - pad)), 'links encostados na margem direita').toBeLessThanOrEqual(4)
  const marca = await medir(page, '.acai-thais__marca-rodape')
  expect(marca.w, 'marca do rodapé no tamanho do próprio texto, não da coluna').toBeLessThan(200)
})

test('Açaí publicado no celular: respiro de 90px e links em coluna à direita', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await abrirPublico(page, 'acai', criarSiteAcaiDaThais())
  const rodape = await medir(page, '.site-renderer__rodape')
  expect(rodape.pb).toBe('90px')
  const nav = await medir(page, '.site-renderer__rodape nav')
  expect(nav.fd).toBe('column')
  expect(Math.abs(nav.right - (390 - 20)), 'coluna de links na margem direita').toBeLessThanOrEqual(4)
})

// O visual vem dos campos do documento (estrutura do site, acabamento e rótulos da seção), não dos identificadores:
// o mesmo site com ids arbitrários tem de medir igual ao modelo.
function comIdsProprios(site: any, mapa: Record<string, string>): any {
  if (Array.isArray(site)) return site.map((item) => comIdsProprios(item, mapa))
  if (!site || typeof site !== 'object') return site
  return Object.fromEntries(Object.entries(site).map(([chave, valor]) => {
    if (chave === 'id' && typeof valor === 'string' && mapa[valor]) return [chave, mapa[valor]]
    if (chave === 'link' && typeof valor === 'string' && valor.startsWith('#') && mapa[valor.slice(1)]) return [chave, `#${mapa[valor.slice(1)]}`]
    return [chave, comIdsProprios(valor, mapa)]
  }))
}

for (const largura of [1440, 390]) {
  test(`G3 com identificadores próprios mede igual ao modelo em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 })
    const medidas = async (chave: string, site: unknown) => {
      await abrirPublico(page, chave, site)
      const alvos = ['.site-renderer__topo', '.site-renderer__marca', '.site-renderer__topo nav a:nth-child(4)', '.site-renderer__rodape',
        ...[1, 2, 3, 4, 5].flatMap((n) => [`main > section:nth-of-type(${n})`, `main > section:nth-of-type(${n}) .site-componente--titulo`])]
      const lista = []
      for (const alvo of alvos) lista.push(await medir(page, alvo))
      const rotulos = await page.locator('main > section[data-rotulo-numerado] > h2').allInnerTexts()
      return { lista, rotulos }
    }
    const modelo = await medidas('g3', criarSiteG3Institucional())
    const proprio = await medidas('g3-proprio', comIdsProprios(criarSiteG3Institucional(), { 'g3-abertura': 'a1', 'g3-empresa': 'b2', 'g3-produtos': 'c3', 'g3-tecnologia': 'd4', 'g3-fechamento': 'e5' }))
    expect(await page.locator('#a1, #b2, #c3, #d4, #e5').count(), 'ids próprios no DOM').toBe(5)
    expect(proprio).toEqual(modelo)
    expect(modelo.rotulos).toContain('01 / A EMPRESA')
    expect(modelo.rotulos).toContain('03 / TECNOLOGIA')
  })
}

test('Açaí com identificadores próprios mede igual ao modelo e a marca do cabeçalho vem do nome do site', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  const medidas = async (chave: string, site: unknown) => {
    await abrirPublico(page, chave, site)
    const lista = []
    for (const alvo of ['.site-renderer__marca', '.acai-thais__marca', '.site-renderer__rodape', '.acai-thais__marca-rodape', '.acai-thais__lema', 'main > section:nth-of-type(1) .site-componente--titulo', '.cardapio__cabecalho']) lista.push(await medir(page, alvo))
    return { lista, titulo: await page.locator('main h1').innerHTML(), rodape: await page.locator('.site-renderer__rodape').innerText() }
  }
  const modelo = await medidas('acai', criarSiteAcaiDaThais())
  const proprio = await medidas('acai-proprio', comIdsProprios(criarSiteAcaiDaThais(), { 'acai-da-thais-inicio': 'inicio-da-loja', 'acai-da-thais-titulo': 'titulo-da-loja', cardapio: 'menu-da-loja' }))
  expect(await page.locator('#inicio-da-loja').count()).toBe(1)
  expect(proprio).toEqual(modelo)
  expect(modelo.titulo).toContain('<em>em cada copo.</em>')
})

// Os dois sites nascem de uma conta nova, pela tela, com os recursos do editor — e aparecem em Exemplos.
test('conta nova monta G3 e Açaí da Thaís do zero e os dois aparecem na galeria de exemplos', async ({ page, browser }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Dona Dos Protótipos')
  await page.getByLabel('E-mail').fill(`prototipos-${Date.now()}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })

  // O endereço do site aberto vem do cabeçalho do editor ("ENDEREÇO DO SITE /p/..."), que vale publicado ou não.
  const enderecoAtual = async () => (await page.locator('.site-editor__endereco-atual').innerText()).trim().replace(/^\/(?:p\/)?/, '')

  await aplicarModeloNoEditor(page, criarSiteG3Institucional())
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  const enderecoG3 = await enderecoAtual()

  await page.getByRole('button', { name: /Meus sites/ }).click()
  await page.getByRole('button', { name: '+ Novo site' }).click()
  // O endereço do G3 continua na tela até o site novo abrir; esperar só "visível" gravava o Açaí no rascunho do G3.
  await expect.poll(enderecoAtual, { timeout: 20_000 }).not.toBe(enderecoG3)
  await aplicarModeloNoEditor(page, criarSiteMvpAcai('5511999990000'))
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  const enderecoAcai = await enderecoAtual()
  expect(enderecoAcai).not.toBe(enderecoG3)

  const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 } })
  const galeria = await visitante.newPage()
  await galeria.goto('/exemplos')
  await expect(galeria.locator('.exemplo-cartao').first()).toBeVisible({ timeout: 20_000 })
  // Cada site tem o próprio quadrado: basta ler o endereço de todos os cartões.
  const vistos = new Set<string>()
  for (const href of await galeria.locator('a.exemplo-cartao').evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))) vistos.add(href)
  expect(vistos, 'G3 e Açaí da Thaís aparecem em Exemplos').toContain(`/${enderecoG3}`)
  expect(vistos).toContain(`/${enderecoAcai}`)

  const erros: string[] = []
  for (const [endereco, texto] of [[enderecoG3, 'Desenvolvemos'], [enderecoAcai, 'Chuva de sabor']] as const) {
    const pagina = await visitante.newPage()
    pagina.on('pageerror', (erro) => erros.push(erro.message))
    await pagina.goto(`/p/${endereco}`)
    const site = pagina.frameLocator('iframe.prototype-frame').locator('.site-renderer')
    await expect(site).toContainText(texto, { timeout: 20_000 })
    await pagina.close()
  }
  expect(erros, erros.join('\n')).toEqual([])
  await visitante.close()
})