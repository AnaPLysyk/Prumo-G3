import { expect, type Page } from '@playwright/test'
import { EXEMPLOS_DE_SITES } from '../../../../../../backend/sites-gerados/modelos-e-exemplos/exemplos-de-sites.ts'
import { semearExemplos, type ExemploSemeado } from '../../../../../../backend/sites-gerados/modelos-e-exemplos/semear-exemplos.ts'
import { Dado, Quando, Entao } from '../../../../../fixtures'

// Os nove sites de exemplo são semeados pela API real e depois conferidos como visitante e como dona.
const baseUrl = (process.env.BASE_URL ?? `http://127.0.0.1:${process.env.E2E_PORT ?? 3333}`).replace(/\/$/, '')
const senha = process.env.EXEMPLOS_SENHA ?? 'exemplo-demonstrativo-123'
const dominio = 'exemplos.g3.invalid'
const PROIBIDO = /Ana Paula|Lysyk|Prumo|Testing Company|A9 Tecnologia|uTest|Sunglass/i
const CAMPOS_DE_DESIGN = [
  'composicao', 'varianteDoHero', 'varianteDoCabecalho', 'estiloDosCards', 'estiloDosBotoes', 'divisorDeSecao',
  'varianteDoRodape', 'tipoDeFundo', 'fonte', 'fonteDosTitulos', 'corDeDestaque', 'corDoBotao', 'corDeFundo',
  'animacaoDeEntrada', 'efeitoAoPassar',
] as const

const semear = () => semearExemplos({ baseUrl, senha, dominio, codigoConfirmacao: '123456' })
const quadro = (page: Page) => page.frameLocator('iframe.prototype-frame')
const semeados = (memoria: Record<string, any>) => memoria.semeados as ExemploSemeado[]

Dado('que os nove sites de exemplo foram semeados pela API real', async ({ memoria, $test }) => {
  // Semear e abrir nove sites leva mais que o limite padrão de 60 s.
  $test.setTimeout(180_000)
  memoria.semeados = await semear()
  expect(memoria.semeados).toHaveLength(9)
})

Quando('os exemplos são semeados outra vez', async ({ memoria }) => {
  memoria.outraVez = await semear()
})

Entao('os mesmos nove endereços voltam', async ({ memoria }) => {
  expect(memoria.outraVez.map((item: ExemploSemeado) => item.endereco)).toEqual(semeados(memoria).map((item) => item.endereco))
})

Entao('a lista pública de exemplos tem cada endereço uma única vez', async ({ request, memoria }) => {
  const lista = await (await request.get('/api/v1/exemplos')).json() as Array<{ endereco: string }>
  for (const item of semeados(memoria)) expect(lista.filter((exemplo) => exemplo.endereco === item.endereco)).toHaveLength(1)
})

Quando('a visitante abre a galeria de exemplos', async ({ page }) => {
  await page.goto('/exemplos')
  await expect(page.locator('.exemplo-cartao').first()).toBeVisible()
})

Entao('há um cartão para cada um dos nove sites', async ({ page, memoria }) => {
  for (const item of semeados(memoria)) await expect(page.locator(`.exemplo-cartao[href="/${item.endereco}"]`)).toHaveCount(1)
})

Quando('a visitante abre cada site de exemplo pelo endereço público', async ({ page, memoria }) => {
  const erros: string[] = []
  page.on('console', (mensagem) => { if (mensagem.type() === 'error') erros.push(mensagem.text()) })
  page.on('pageerror', (erro) => erros.push(erro.message))
  memoria.erros = erros
  memoria.sitesAbertos = []
  for (const item of semeados(memoria)) {
    await page.goto(`/p/${item.endereco}`)
    const site = quadro(page).locator('.site-renderer')
    await expect(site).toBeVisible({ timeout: 20_000 })
    await expect(site).toContainText('demonstrativo')
    const texto = await site.innerText()
    const larguraDoQuadro = await quadro(page).locator('html').evaluate((html) => html.scrollWidth)
    const larguraDaPagina = await page.evaluate(() => document.documentElement.scrollWidth)
    memoria.sitesAbertos.push({ chave: item.chave, texto, larguraDoQuadro, larguraDaPagina })
  }
})

Entao('cada site aparece como demonstrativo, sem texto proibido, sem rolagem horizontal e sem erros no console', async ({ page, memoria }) => {
  const largura = page.viewportSize()!.width
  for (const aberto of memoria.sitesAbertos) {
    expect(aberto.texto, `${aberto.chave} traz texto proibido`).not.toMatch(PROIBIDO)
    expect(aberto.larguraDoQuadro, `${aberto.chave} tem rolagem horizontal`).toBeLessThanOrEqual(largura)
    expect(aberto.larguraDaPagina).toBeLessThanOrEqual(largura)
  }
  expect(memoria.erros, memoria.erros.join('\n')).toEqual([])
})

type Aparencia = Record<string, unknown>

Quando('a API devolve o documento de cada site de exemplo', async ({ request, memoria }) => {
  memoria.documentos = []
  for (const item of semeados(memoria)) {
    const resposta = await (await request.get(`/api/v1/sites/${item.endereco}`)).json()
    memoria.documentos.push({ chave: item.chave, aparencia: resposta.conteudo.website.aparencia as Aparencia })
  }
})

Entao('dois sites quaisquer diferem em pelo menos {int} campos de design', async ({ memoria }, minimo: number) => {
  const documentos = memoria.documentos as Array<{ chave: string; aparencia: Aparencia }>
  for (let i = 0; i < documentos.length; i += 1) {
    for (let j = i + 1; j < documentos.length; j += 1) {
      const diferentes = CAMPOS_DE_DESIGN.filter((campo) => String(documentos[i].aparencia[campo]) !== String(documentos[j].aparencia[campo])).length
      expect(diferentes, `${documentos[i].chave} x ${documentos[j].chave}`).toBeGreaterThanOrEqual(minimo)
    }
  }
})

Entao('as nove assinaturas de design são diferentes', async ({ memoria }) => {
  const assinaturas = memoria.documentos.map((item: { aparencia: Aparencia }) => CAMPOS_DE_DESIGN.map((campo) => String(item.aparencia[campo])).join('|'))
  expect(new Set(assinaturas).size).toBe(9)
})

// O que aparece na tela também: composição, fonte dos títulos, cor de fundo e tipo de hero.
Entao('as nove aparências desenhadas na tela são diferentes', async ({ page, memoria }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const renderizadas = new Set<string>()
  for (const item of semeados(memoria)) {
    await page.goto(`/p/${item.endereco}`)
    const site = quadro(page).locator('.site-renderer')
    await expect(site).toBeVisible({ timeout: 20_000 })
    renderizadas.add(await site.evaluate((raiz) => {
      const titulo = raiz.querySelector('h1, h2')!
      const estilo = getComputedStyle(raiz)
      return JSON.stringify({
        classe: raiz.className.match(/site-renderer--(\w+)/)?.[1],
        hero: raiz.querySelector('[data-hero]')?.getAttribute('data-hero'),
        fonte: getComputedStyle(titulo).fontFamily,
        fundo: estilo.backgroundColor + estilo.backgroundImage.slice(0, 50),
        cor: getComputedStyle(titulo).color,
      })
    }))
  }
  expect(renderizadas.size).toBe(9)
})

Quando('a dona de cada exemplo entra com a própria conta', async ({ browser, memoria }) => {
  memoria.resultadosDoEditor = []
  for (const item of semeados(memoria)) {
    const exemplo = EXEMPLOS_DE_SITES.find((definicao) => definicao.chave === item.chave)!
    const contexto = await browser.newContext({ baseURL: baseUrl, viewport: { width: 1440, height: 900 } })
    const page = await contexto.newPage()
    await page.goto('/')
    await page.getByLabel('E-mail').fill(item.email)
    await page.getByLabel('Senha').fill(senha)
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.site-renderer')).toBeVisible()
    await expect(page.locator('.site-renderer')).toContainText(exemplo.documento().nome)
    // A estrutura do exemplo aparece na lista de seções do editor.
    await page.getByRole('button', { name: 'Configurações do site e páginas', exact: true }).click()
    await expect(page.locator('.estrutura > li').first()).toBeVisible()
    memoria.resultadosDoEditor.push({ chave: item.chave, secoesNaTela: await page.locator('.estrutura > li').count(), secoesDoExemplo: exemplo.documento().paginas[0].secoes.length })
    await contexto.close()
  }
})

Entao('o editor mostra o site pelo nome e a lista de seções com a estrutura do exemplo', async ({ memoria }) => {
  for (const resultado of memoria.resultadosDoEditor) expect(resultado.secoesNaTela, resultado.chave).toBe(resultado.secoesDoExemplo)
})
