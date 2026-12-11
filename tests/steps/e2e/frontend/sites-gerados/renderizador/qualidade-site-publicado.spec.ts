import { expect, test, type Page } from '@playwright/test'
import { semearExemplos, type ExemploSemeado } from '../../../../../../backend/sites-gerados/modelos-e-exemplos/semear-exemplos.ts'

// Qualidade do site publicado visto por um visitante: identidade no HTML, responsividade e acessibilidade básica.
const baseUrl = (process.env.BASE_URL ?? `http://127.0.0.1:${process.env.E2E_PORT ?? 3333}`).replace(/\/$/, '')
const senha = process.env.EXEMPLOS_SENHA ?? 'exemplo-demonstrativo-123'
const dominio = 'exemplos.g3.invalid'
const LARGURAS = [320, 375, 390, 768, 1024, 1366, 1920]

test.describe.configure({ mode: 'serial' })
test.setTimeout(240_000)

let semeados: ExemploSemeado[] = []
test.beforeAll(async () => {
  semeados = await semearExemplos({ baseUrl, senha, dominio, codigoConfirmacao: '123456' })
})

const quadro = (page: Page) => page.frameLocator('iframe.prototype-frame')

test('o HTML de cada site traz a própria identidade, sem metadados do portfólio da Ana', async ({ request }) => {
  const titulos = new Set<string>()
  for (const item of semeados) {
    const html = await (await request.get(`/p/${item.endereco}`)).text()
    expect(html, item.chave).not.toMatch(/ana-portifolio-0ie8|portfolio-social|Ana Paula Lysyk/)
    expect(html, item.chave).toContain(`/${item.endereco}"`)
    const titulo = html.match(/<title>([^<]+)<\/title>/)?.[1]
    expect(titulo, item.chave).toBeTruthy()
    titulos.add(titulo!)
    expect(html).toMatch(/<meta name="description" content="[^"]{10,}"/)
    expect(html).toMatch(/<meta property="og:title"/)
    expect(html).toMatch(/<meta property="og:description"/)
    expect(html).toMatch(/<meta property="og:url"/)
    expect(html).toMatch(/<meta property="og:type" content="website"/)
    expect(html).toMatch(/<meta property="og:locale" content="pt_BR"/)
    expect(html).toMatch(/<link rel="canonical"/)
    expect(html).toMatch(/<meta name="twitter:card"/)
  }
  expect(titulos.size).toBe(semeados.length)
})

test('endereço não publicado não vaza metadados e pede para não ser indexado', async ({ request }) => {
  const html = await (await request.get('/p/endereco-que-nao-existe')).text()
  expect(html).toContain('noindex')
  expect(html).not.toMatch(/Ana Paula Lysyk/)
  expect(html).not.toMatch(/ana-portifolio-0ie8/)
  // Mesmo sem site, os metadados da plataforma estão presentes.
  expect(html).toMatch(/<meta property="og:title"/)
  expect(html).toMatch(/<meta property="og:image"/)
})

for (const largura of LARGURAS) {
  test(`responsividade e acessibilidade básica em ${largura}px`, async ({ browser }) => {
    const contexto = await browser.newContext({ baseURL: baseUrl, viewport: { width: largura, height: 900 } })
    const page = await contexto.newPage()
    const erros: string[] = []
    page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()) })
    page.on('pageerror', (e) => erros.push(e.message))

    for (const item of semeados) {
      await page.goto(`/p/${item.endereco}`)
      const site = quadro(page).locator('.site-renderer')
      await expect(site).toBeVisible({ timeout: 20_000 })
      const relatorio = await quadro(page).locator('html').evaluate((html) => {
        const visivel = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
        const semNome = [...document.querySelectorAll('button, a')]
          .filter(visivel)
          .filter((el) => !(el.textContent ?? '').trim() && !el.getAttribute('aria-label') && !el.getAttribute('title') && !el.querySelector('img[alt]:not([alt=""])'))
          .map((el) => el.outerHTML.slice(0, 80))
        const imagensSemAlt = [...document.querySelectorAll('img')].filter((img) => !img.hasAttribute('alt')).length
        const estourados = [...document.querySelectorAll('.site-renderer *')]
          .filter(visivel)
          .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1 && getComputedStyle(el).position !== 'fixed' && !el.closest('[aria-hidden="true"]'))
          // Carrossel e menu rolável cortam o excesso de propósito: o que importa é o que escapa do contêiner.
          .filter((el) => {
            for (let pai = el.parentElement; pai && pai !== document.body; pai = pai.parentElement) {
              if (getComputedStyle(pai).overflowX !== 'visible') return false
            }
            return true
          })
          .slice(0, 3)
          .map((el) => `${el.tagName}.${el.className}`)
        return {
          rolagem: html.scrollWidth,
          largura: window.innerWidth,
          titulosH1: document.querySelectorAll('h1').length,
          lang: document.documentElement.lang,
          semNome,
          imagensSemAlt,
          estourados,
        }
      })
      expect(relatorio.rolagem, `${item.chave} rolagem horizontal`).toBeLessThanOrEqual(relatorio.largura)
      expect(relatorio.estourados, `${item.chave} elemento fora da tela`).toEqual([])
      expect(relatorio.semNome, `${item.chave} botão ou link sem nome acessível`).toEqual([])
      expect(relatorio.imagensSemAlt, `${item.chave} imagem sem alt`).toBe(0)
      expect(relatorio.titulosH1, `${item.chave} deve ter exatamente um h1`).toBe(1)
    }
    expect(erros, erros.join('\n')).toEqual([])
    await contexto.close()
  })
}
