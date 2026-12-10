import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

// Swagger UI contra o servidor real (memória, sem rede externa). A interface é a documentação que
// alguém usa antes de chamar a API: se ela mostrar rota que não existe, esconder uma que existe ou
// quebrar sob a CSP, o contrato deixa de servir. docs/gerados/openapi.yaml é gerado do mesmo app
// (npm run docs:openapi:check); comparar a UI com o arquivo fecha o ciclo backend → yaml → navegador.
// A CSP do /docs já é provada em desempenho-acesso.spec.ts; aqui entra o resto: grupos, busca,
// parâmetros, respostas, esquema, exemplo executável e nenhuma requisição para fora da origem.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(120_000)

const pasta = 'test-results/swagger-ui'
const METODOS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options']

type No = Record<string, Record<string, unknown>>

const contarNoDocumento = (doc: { paths: No }) =>
  Object.values(doc.paths).reduce((total, item) => total + METODOS.filter((m) => item[m]).length, 0)

// O contrato commitado, contado dentro do bloco `paths:` para não pegar nenhum `get:` solto em schema.
const operacoesDoContratoCommitado = () => {
  const yaml = readFileSync('docs/gerados/openapi.yaml', 'utf8')
  const inicio = yaml.indexOf('\npaths:')
  const fim = yaml.indexOf('\ncomponents:', inicio)
  const bloco = yaml.slice(inicio, fim === -1 ? undefined : fim)
  return (bloco.match(/^ {4}(get|put|post|delete|patch|head|options):/gm) ?? []).length
}

const opblocksVisiveis = (page: Page) =>
  page.locator('.swagger-ui .opblock').filter({ visible: true })

// A caixa conta "pela tag ou pela rota", então o esperado sai do próprio documento: copiar a
// contagem de uma execução anterior transformaria o teste em fotografia.
const rotasDoFiltro = (doc: { paths: No }, termo: string) => {
  const alvo = termo.toLowerCase()
  const rotas: string[] = []
  for (const [caminho, item] of Object.entries(doc.paths)) {
    for (const m of METODOS) {
      const op = item[m] as { tags?: string[] } | undefined
      if (!op) continue
      if (caminho.toLowerCase().includes(alvo) || (op.tags ?? []).some((t) => t.toLowerCase().includes(alvo))) rotas.push(caminho)
    }
  }
  return rotas.sort()
}

const esperarVisiveis = async (page: Page, esperado: number) => {
  await expect.poll(() => opblocksVisiveis(page).count(), { timeout: 10_000 }).toBe(esperado)
}

test('a interface mostra exatamente as operações do contrato', async ({ page }) => {
  const resposta = await page.goto('/docs/')
  expect(resposta?.status()).toBe(200)

  const doc = (await (await page.request.get('/docs/json')).json()) as { paths: No; tags?: { name: string; description?: string }[] }
  const operacoes = contarNoDocumento(doc)
  // Sem esta asserção um contrato vazio passaria em qualquer comparação por igualdade.
  expect(operacoes).toBeGreaterThan(0)
  expect(operacoes).toBe(operacoesDoContratoCommitado())

  await expect(page.locator('.swagger-ui .info .title')).toContainText('Prumo G3 | API da plataforma')
  await expect(page.locator('.swagger-ui .opblock')).toHaveCount(operacoes)
  // Falha de carregamento do documento (spec inválida, URL errada) aparece aqui.
  await expect(page.locator('.swagger-ui .errors-wrapper')).toHaveCount(0)

  const grupos = page.locator('.swagger-ui .opblock-tag')
  await expect(grupos).toHaveCount(doc.tags?.length ?? 0)
  // Grupo sem descrição é o leitor sem saber o que procurar: a tag global tem que explicar.
  const textos = await grupos.allTextContents()
  for (const tag of doc.tags ?? []) {
    const encontrado = textos.find((t) => t.startsWith(tag.name))
    expect(encontrado, `grupo ${tag.name} ausente na interface`).toBeTruthy()
    expect((encontrado ?? '').trim().length, `grupo ${tag.name} sem descrição`).toBeGreaterThan(tag.name.length)
  }
  await page.screenshot({ path: `${pasta}/grupos.png`, fullPage: false })
})

test('a busca filtra por rota e volta ao total', async ({ page }) => {
  await page.goto('/docs/')
  const doc = (await (await page.request.get('/docs/json')).json()) as { paths: No; tags?: { name: string }[] }
  const total = contarNoDocumento(doc)
  await expect(page.locator('.swagger-ui .opblock')).toHaveCount(total)

  const filtro = page.locator('.swagger-ui .operation-filter-input')
  await expect(filtro).toBeVisible()

  await filtro.fill('autoriz')
  const esperado = rotasDoFiltro(doc, 'autoriz')
  expect(esperado.length).toBeGreaterThan(0)
  await esperarVisiveis(page, esperado.length)
  const visiveis = (await opblocksVisiveis(page).evaluateAll((ns) => ns.map((n) => n.querySelector('.opblock-summary-path')?.textContent ?? '').sort())).join(',')
  expect(visiveis).toBe(esperado.join(','))
  await page.screenshot({ path: `${pasta}/busca-autoriz.png`, fullPage: false })

  await filtro.fill('rota-que-nao-existe-xyz')
  expect(rotasDoFiltro(doc, 'rota-que-nao-existe-xyz')).toHaveLength(0)
  await esperarVisiveis(page, 0)

  await filtro.fill('')
  await esperarVisiveis(page, total)
})

test('o deep link abre o grupo anunciado na URL', async ({ page }) => {
  await page.goto('/docs/#/tag/Sites')
  await expect(page.locator('.swagger-ui .opblock-tag').filter({ hasText: /^Sites/ })).toBeVisible()
  const secoes = page.locator('.swagger-ui .opblock-tag-section').filter({ visible: true })
  await expect(secoes.first().locator('.opblock')).not.toHaveCount(0)
  expect(page.url()).toContain('#/tag/Sites')
})

test('um endpoint expõe parâmetro, respostas, esquema e exemplo executável', async ({ page }) => {
  await page.goto('/docs/')
  const bloco = page.locator('.opblock.opblock-put').filter({ has: page.locator('.opblock-summary-path', { hasText: '/api/v1/me/sites/rascunho' }) }).first()
  await bloco.locator('.opblock-summary').click()
  await expect(bloco.locator('.opblock-body')).toBeVisible()

  // Os códigos documentados têm que aparecer: quem testa precisa saber o que pode voltar.
  for (const codigo of ['200', '400', '401', '404', '409']) {
    await expect(bloco.locator('.response-col_status').getByText(codigo, { exact: true })).toBeVisible()
  }
  // Resposta e corpo de requisição resolvem para o schema real da API.
  const modelos = (await bloco.locator('.model-title__text').allTextContents()).join(',')
  expect(modelos).toContain('PortfolioDocument')
  expect(modelos).toContain('ErrorResponse')

  // Exemplo pré-preenchido é o que faz o teste manual funcionar sem ler o código-fonte.
  await bloco.locator('.try-out__btn').click()
  const corpo = await bloco.locator('textarea.body-param__text').inputValue()
  expect(corpo).toContain('"revisaoEsperada"')
  expect(corpo).toContain('"conteudo"')
  await page.screenshot({ path: `${pasta}/endpoint-rascunho.png`, fullPage: false })
})

test('a página não depende de nada fora da própria origem', async ({ page }) => {
  const externas: string[] = []
  page.on('request', (r) => {
    const url = new URL(r.url())
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') externas.push(url.href)
  })
  const erros: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()) })

  const resposta = await page.goto('/docs/')
  await expect(page.locator('.swagger-ui .opblock').first()).toBeVisible()

  // validatorUrl está desligado e os assets vêm de /docs/static: nada de CDN, nada de Google Fonts aqui.
  expect(externas, externas.join('\n')).toEqual([])
  for (const src of await page.locator('script[src]').evaluateAll((ns) => ns.map((n) => n.src))) {
    expect(new URL(src).hostname, src).toBe('127.0.0.1')
  }
  // Erro de console em página CSP é sintoma de recurso bloqueado; a UI tem que carregar limpa.
  expect(erros, erros.join('\n')).toEqual([])
  const csp = resposta?.headers()['content-security-policy'] ?? ''
  expect(csp).toContain("script-src 'self'")
  expect(csp).toContain("object-src 'none'")
  expect(csp).toContain("frame-ancestors 'self'")
})
