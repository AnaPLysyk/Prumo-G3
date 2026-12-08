import { expect, test, type Page } from '@playwright/test'
import { EXEMPLOS_DE_SITES } from '../../backend/site-publico/banco/exemplos-de-sites.ts'
import { semearExemplos, type ExemploSemeado } from '../../backend/site-publico/banco/semear-exemplos.ts'

// Os nove sites de exemplo são semeados pela API real e depois conferidos como uma visitante e como a dona.
const baseUrl = (process.env.BASE_URL ?? `http://127.0.0.1:${process.env.E2E_PORT ?? 3333}`).replace(/\/$/, '')
const senha = process.env.EXEMPLOS_SENHA ?? 'exemplo-demonstrativo-123'
const dominio = 'exemplos.g3.invalid'
const PROIBIDO = /Ana Paula|Lysyk|Prumo|Testing Company|A9 Tecnologia|uTest|Sunglass/i

test.describe.configure({ mode: 'serial' })
test.setTimeout(180_000)

let semeados: ExemploSemeado[] = []

test.beforeAll(async () => {
  semeados = await semearExemplos({ baseUrl, senha, dominio, codigoConfirmacao: '123456' })
})

const quadro = (page: Page) => page.frameLocator('iframe.prototype-frame')

test('a semeadura é idempotente: reexecutar atualiza os mesmos nove sites', async ({ request }) => {
  expect(semeados).toHaveLength(9)
  const outraVez = await semearExemplos({ baseUrl, senha, dominio, codigoConfirmacao: '123456' })
  expect(outraVez.map((item) => item.endereco)).toEqual(semeados.map((item) => item.endereco))
  const lista = await (await request.get('/api/v1/exemplos')).json() as Array<{ endereco: string }>
  for (const item of semeados) expect(lista.filter((exemplo) => exemplo.endereco === item.endereco)).toHaveLength(1)
})

test('a galeria mostra os nove cartões', async ({ page }) => {
  await page.goto('/exemplos')
  await expect(page.locator('.exemplo-cartao').first()).toBeVisible()
  for (const item of semeados) {
    await expect(page.locator(`.exemplo-cartao[href="/${item.endereco}"]`)).toHaveCount(1)
  }
})

for (const largura of [1440, 390]) {
  test(`cada site público abre sem erro nem rolagem horizontal em ${largura}px`, async ({ browser }) => {
    const contexto = await browser.newContext({ baseURL: baseUrl, viewport: { width: largura, height: 900 } })
    const page = await contexto.newPage()
    const erros: string[] = []
    page.on('console', (mensagem) => { if (mensagem.type() === 'error') erros.push(mensagem.text()) })
    page.on('pageerror', (erro) => erros.push(erro.message))

    for (const item of semeados) {
      await page.goto(`/p/${item.endereco}`)
      const site = quadro(page).locator('.site-renderer')
      await expect(site).toBeVisible({ timeout: 20_000 })
      await expect(site).toContainText('demonstrativo')
      const texto = await site.innerText()
      expect(texto, `${item.chave} traz texto proibido`).not.toMatch(PROIBIDO)
      const larguraDoQuadro = await quadro(page).locator('html').evaluate((html) => html.scrollWidth)
      expect(larguraDoQuadro, `${item.chave} tem rolagem horizontal`).toBeLessThanOrEqual(largura)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura)
    }
    expect(erros, erros.join('\n')).toEqual([])
    await contexto.close()
  })
}

test('os nove sites têm identidades visuais todas distintas', async ({ request, browser }) => {
  const documentos = []
  for (const item of semeados) {
    const resposta = await (await request.get(`/api/v1/sites/${item.endereco}`)).json()
    documentos.push({ chave: item.chave, website: resposta.conteudo.website })
  }
  const campos = [
    'composicao', 'varianteDoHero', 'varianteDoCabecalho', 'estiloDosCards', 'estiloDosBotoes', 'divisorDeSecao',
    'varianteDoRodape', 'tipoDeFundo', 'fonte', 'fonteDosTitulos', 'corDeDestaque', 'corDoBotao', 'corDeFundo',
    'animacaoDeEntrada', 'efeitoAoPassar',
  ] as const
  const assinatura = (site: Record<string, unknown>) => campos.map((campo) => String((site.aparencia as Record<string, unknown>)[campo])).join('|')

  // Dois sites quaisquer precisam diferir em vários campos de design, não só nas cores ou nos textos.
  for (let i = 0; i < documentos.length; i += 1) {
    for (let j = i + 1; j < documentos.length; j += 1) {
      const a = documentos[i].website.aparencia
      const b = documentos[j].website.aparencia
      const diferentes = campos.filter((campo) => String(a[campo]) !== String(b[campo])).length
      expect(diferentes, `${documentos[i].chave} x ${documentos[j].chave}`).toBeGreaterThanOrEqual(6)
    }
  }
  expect(new Set(documentos.map((item) => assinatura(item.website))).size).toBe(9)

  // E o que aparece na tela também: composição, fonte dos títulos, cor de fundo e tipo de hero.
  const contexto = await browser.newContext({ baseURL: baseUrl, viewport: { width: 1280, height: 900 } })
  const page = await contexto.newPage()
  const renderizadas = new Set<string>()
  for (const item of semeados) {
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
  await contexto.close()
})

test('cada exemplo abre no editor da dona e pode ser editado', async ({ browser }) => {
  for (const item of semeados) {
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
    await page.getByRole('button',{name:'Configurações do site e páginas',exact:true}).click()
    await expect(page.locator('.estrutura > li').first()).toBeVisible()
    expect(await page.locator('.estrutura > li').count()).toBe(exemplo.documento().paginas[0].secoes.length)
    await contexto.close()
  }
})
