import { expect, test, type APIRequestContext } from '@playwright/test'
import { criarSite, type ComponenteDoSite } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'

// Textos que a usuária escreve nos painéis e o site publicado precisa mostrar: legenda ao lado do nome, botão do
// cabeçalho, nome curto no menu, faixa no pé da seção e textos do rodapé. Sem preencher, nada disso aparece.
test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(90_000)

const cabecalho = (token: string) => ({ Authorization: `Bearer ${token}` })

function titulo(id: string, texto: string): ComponenteDoSite {
  return { id, tipo: 'titulo', titulo: texto, texto: '', link: '', midia: '', itens: [], preco: '' }
}

async function criarContaEPublicar(request: APIRequestContext, website: unknown) {
  const email = `textos-${Date.now()}@teste.local`
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'Textos QA', email, password: 'senha-segura-123' } })).status()).toBe(202)
  const confirmacao = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  const token = String((await confirmacao.json()).accessToken)
  const lista = await (await request.get('/api/v1/me/sites', { headers: cabecalho(token) })).json() as Array<{ endereco: string }>
  const endereco = lista[0].endereco
  const dados = await (await request.get(`/api/v1/me/sites/rascunho?endereco=${endereco}`, { headers: cabecalho(token) })).json()
  const salvo = await request.put(`/api/v1/me/sites/rascunho?endereco=${endereco}`, {
    headers: cabecalho(token),
    data: { revisaoEsperada: dados.revisao, conteudo: { ...dados.conteudo, website }, publicado: true },
  })
  expect(salvo.status(), await salvo.text()).toBe(200)
  // Fora da galeria /exemplos: outros testes contam os cartões dela.
  await request.put(`/api/v1/me/sites/exemplo?endereco=${endereco}`, { headers: cabecalho(token), data: { mostrar: false } })
  return endereco
}

function montarSite(comTextos: boolean) {
  const site = criarSite('branco', '', 'Loja da Teste')
  site.aparencia.varianteDoRodape = 'navegacao'
  const inicio = { id: 'abertura', titulo: 'Abertura', visivel: true, componentes: [titulo('t1', 'Bem-vinda')] } as any
  const sobre = { id: 'sobre', titulo: 'Sobre a nossa história', visivel: true, componentes: [titulo('t2', 'Quem somos')] } as any
  if (comTextos) {
    site.legenda = 'Feito à mão'
    site.chamada = { texto: 'Fale conosco', link: 'https://exemplo.com/contato' }
    site.rodape = { esquerda: 'Rua das Flores, 10', direita: 'Seg a sex, 9h às 18h' }
    sobre.rotuloDoMenu = 'Sobre'
    inicio.estilo = { alturaDaSecao: 'tela', barraInferior: 'Faixa de teste' }
  }
  site.paginas[0].secoes = [inicio, sobre]
  return site
}

test('os textos escritos nos painéis aparecem no site publicado', async ({ page, request }) => {
  const endereco = await criarContaEPublicar(request, montarSite(true))
  await page.goto(`/p/${endereco}`)
  const site = page.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(site.getByText('Quem somos')).toBeVisible({ timeout: 20_000 })

  await expect(site.locator('.site-renderer__legenda')).toHaveText('Feito à mão')
  await expect(site.locator('.site-renderer__chamada')).toHaveText('Fale conosco')
  await expect(site.locator('.site-renderer__chamada')).toHaveAttribute('href', 'https://exemplo.com/contato')
  await expect(site.locator('.site-renderer__barra-inferior')).toHaveText('Faixa de teste')
  await expect(site.locator('.site-renderer__rodape-texto')).toContainText('Rua das Flores, 10')
  await expect(site.locator('.site-renderer__rodape-texto')).toContainText('Seg a sex, 9h às 18h')
  // O nome curto vale no menu do cabeçalho e no do rodapé; o link continua apontando para a mesma seção.
  await expect(site.locator('.site-renderer__topo nav a', { hasText: 'Sobre' })).toHaveText('Sobre')
  await expect(site.locator('.site-renderer__rodape nav a', { hasText: 'Sobre' })).toHaveText('Sobre')
  await expect(site.locator('.site-renderer__topo nav a', { hasText: 'Sobre' })).toHaveAttribute('href', '#sobre')
})

test('sem preencher, o site não mostra legenda, botão, faixa nem textos do rodapé', async ({ page, request }) => {
  const endereco = await criarContaEPublicar(request, montarSite(false))
  await page.goto(`/p/${endereco}`)
  const site = page.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(site.getByText('Quem somos')).toBeVisible({ timeout: 20_000 })

  for (const classe of ['legenda', 'chamada', 'barra-inferior', 'rodape-texto']) {
    await expect(site.locator(`.site-renderer__${classe}`)).toHaveCount(0)
  }
  await expect(site.locator('.site-renderer__topo nav a', { hasText: 'Sobre a nossa história' })).toBeVisible()
})
