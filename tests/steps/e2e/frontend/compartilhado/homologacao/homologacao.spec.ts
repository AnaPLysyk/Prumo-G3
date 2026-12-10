import { expect, test, type Page } from '@playwright/test'

// Roda só com BASE_URL apontando para a homologação: BASE_URL=https://... npm run test:e2e
// PRODUCAO_URL é o portfólio da Ana que está no ar hoje e serve de referência: nada pode mudar para ela.
test.skip(!process.env.BASE_URL, 'Só roda com BASE_URL apontando para o ambiente de homologação.')

const producao = process.env.PRODUCAO_URL ?? 'https://ana-portifolio-0ie8.onrender.com'

const textoDoPortfolio = async (page: Page, url: string) => {
  await page.goto(url)
  const corpo = page.frameLocator('iframe.prototype-frame').locator('body')
  await expect(corpo).toContainText('Ana Paula')
  await page.waitForTimeout(1500)
  // O balão "Fale comigo" aparece com atraso por animação; não faz parte do conteúdo.
  return (await corpo.innerText()).replace('Fale comigo', '').replace(/\s+/g, ' ').trim()
}

test('portfólio da Ana na homologação é idêntico ao da produção', async ({ page, baseURL }) => {
  // A raiz do produto é o login do Prumo; o portfólio da Ana mora em /p/ana.
  const emProducao = await textoDoPortfolio(page, `${producao}/p/ana`)
  const emHomologacao = await textoDoPortfolio(page, `${baseURL}/p/ana`)
  expect(emHomologacao).toBe(emProducao)
})

test('nenhum arquivo do portfólio falha ao carregar', async ({ page, baseURL }) => {
  const falhas: string[] = []
  page.on('response', (resposta) => {
    if (resposta.url().startsWith(baseURL!) && resposta.status() >= 400 && !resposta.url().includes('/api/')) {
      falhas.push(`${resposta.status()} ${resposta.url()}`)
    }
  })
  await textoDoPortfolio(page, `${baseURL}/p/ana`)
  expect(falhas).toEqual([])
})

test('a API da homologação publica o portfólio da Ana', async ({ request }) => {
  const resposta = await request.get('/api/v1/sites/ana')
  expect(resposta.status()).toBe(200)
  const portfolio = await resposta.json()
  expect(portfolio.publicado).toBe(true)
})
