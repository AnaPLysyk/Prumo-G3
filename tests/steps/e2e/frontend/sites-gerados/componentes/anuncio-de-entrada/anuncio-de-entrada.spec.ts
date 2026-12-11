import { readFileSync } from 'node:fs'
import { expect, test, type APIRequestContext } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { criarComponente, criarSite, type AnuncioDeEntrada } from '../../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'

// Anúncio de entrada do site nativo: configurado na aba Anúncio do Desempenho, nunca roda durante a edição,
// abre por cima do site publicado conforme a frequência e devolve a composição completa ao fechar.
// Evidências em test-results/anuncio-de-entrada/.

test.use({ viewport: { width: 1280, height: 900 } })
test.setTimeout(180_000)

const PASTA_MIDIA = 'frontend/sites-gerados/demonstracoes/prumo-qa/midia/'
const VIDEO_FIXTURE = 'tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/passarela-video-fixture.webm'

async function conta(request: APIRequestContext) {
  const email = `anuncio-${randomUUID()}@teste.local`
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'Dona do Anúncio', email, password: 'senha-segura-123' } })).status()).toBe(202)
  const resposta = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  expect(resposta.ok()).toBeTruthy()
  const token = (await resposta.json()).accessToken as string
  const headers = { Authorization: `Bearer ${token}` }
  const lista = await (await request.get('/api/v1/me/sites', { headers })).json()
  return { headers, token, endereco: lista[0].endereco as string }
}

test('anúncio de entrada: desligado na edição, prévia e rascunho no Desempenho, funcionando no site publicado', async ({ page, request, browser }) => {
  const dono = await conta(request)
  const url = `/api/v1/me/sites/rascunho?endereco=${encodeURIComponent(dono.endereco)}`

  // Mídia real pela biblioteca da conta: fotos para o mosaico e um vídeo para o anúncio.
  const ids: string[] = []
  for (const nome of ['captura-agentes.png', 'captura-inicio.png', 'captura-projetos.png', 'captura-run.png', 'captura-testes.png', 'agente.png']) {
    const resposta = await request.post(`/api/v1/me/midias?nome=${encodeURIComponent(nome)}`, { headers: { ...dono.headers, 'Content-Type': 'image/png' }, data: readFileSync(`${PASTA_MIDIA}${nome}`) })
    expect(resposta.ok(), await resposta.text()).toBeTruthy()
    ids.push((await resposta.json()).midia.id as string)
  }
  const video = await request.post(`/api/v1/me/midias?nome=${encodeURIComponent('intro.webm')}`, { headers: { ...dono.headers, 'Content-Type': 'video/webm' }, data: readFileSync(VIDEO_FIXTURE) })
  expect(video.ok(), await video.text()).toBeTruthy()
  const idDoVideo = (await video.json()).midia.id as string

  const base = criarSite('servicos', 'barbearia', 'Barbearia do Anúncio')
  const galeria = { ...criarComponente('galeria'), exemplo: false, titulo: 'Fotos da barbearia', formato: 'quebra-cabeca' as const, midia: `/api/v1/midias/${ids[0]}`, itens: ids.slice(1).map((id) => `/api/v1/midias/${id}`) }
  const anuncio: AnuncioDeEntrada = {
    ativo: true,
    midia: `/api/v1/midias/${ids[1]}`,
    titulo: 'Bem-vindo à Barbearia',
    texto: 'Corte com hora marcada, sem espera.',
    botao: { rotulo: 'Agendar horário', link: '#agenda' },
    duracaoSegundos: 5,
    fechamento: 'ambos',
    frequencia: 'sessao',
    momento: 'entrada',
  }
  const website = { ...base, anuncio, paginas: [{ ...base.paginas[0], secoes: [{ id: 'mosaico', titulo: 'Mosaico', visivel: true, componentes: [galeria] }] }] }
  const atual = await (await request.get(url, { headers: dono.headers })).json()
  const salvo = await request.put(url, { headers: dono.headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true } })
  expect(salvo.status(), await salvo.text()).toBe(200)

  // 1. Edição normal: o anúncio ligado no documento não abre por cima de quem edita.
  await page.goto('/')
  await page.evaluate(({ token, endereco }) => { sessionStorage.setItem('portfolio_access_token', token); sessionStorage.setItem('prumo_site_atual', endereco) }, { token: dono.token, endereco: dono.endereco })
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.site-formato--quebra-cabeca')).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(1500)
  await expect(page.locator('.anuncio-entrada')).toHaveCount(0)
  // A prévia da publicação dentro do editor também não executa o anúncio.
  await page.getByRole('button', { name: 'Ver prévia da publicação' }).click()
  await page.waitForTimeout(1000)
  await expect(page.locator('.anuncio-entrada')).toHaveCount(0)
  await page.getByRole('button', { name: 'Voltar à edição' }).click()

  // 2. Desempenho › Anúncio: o formulário nativo mostra a configuração salva.
  await page.getByRole('button', { name: /^Meus sites/ }).click()
  await page.getByRole('button', { name: 'Desempenho', exact: true }).click()
  const painel = page.getByRole('region', { name: 'Desempenho do site' })
  await expect(painel).toBeVisible({ timeout: 30_000 })
  const gestao = painel.getByRole('navigation', { name: 'Gestão do negócio' })
  await gestao.getByRole('button', { name: 'Anúncio', exact: true }).click()
  const formulario = painel.getByRole('region', { name: 'Anúncio de entrada' })
  await expect(formulario).toBeVisible({ timeout: 30_000 })
  await expect(formulario.getByLabel('Exibir o anúncio ao abrir o site publicado')).toBeChecked()
  await expect(formulario.getByLabel('Título', { exact: true })).toHaveValue('Bem-vindo à Barbearia')
  await expect(formulario.getByLabel('Frequência')).toHaveValue('sessao')

  // Testar anúncio: a mesma peça do site publicado abre forçada, não fecha sozinha e não marca a frequência.
  await formulario.getByRole('button', { name: 'Testar anúncio' }).click()
  const previaDoAnuncio = page.locator('.anuncio-entrada[data-forcar="1"]')
  await expect(previaDoAnuncio).toBeVisible()
  await expect(previaDoAnuncio).toContainText('Bem-vindo à Barbearia')
  await expect(previaDoAnuncio.getByRole('link', { name: 'Agendar horário' })).toHaveAttribute('href', '#agenda')
  await page.screenshot({ path: 'test-results/anuncio-de-entrada/previa-no-desempenho.png' })
  await page.waitForTimeout(6000)
  await expect(previaDoAnuncio).toBeVisible()
  await previaDoAnuncio.getByRole('button', { name: 'Pular ›' }).click()
  await expect(previaDoAnuncio).toHaveCount(0)
  expect(await page.evaluate((endereco) => sessionStorage.getItem(`prumo-anuncio:${endereco}:sessao`), dono.endereco)).toBeNull()

  // Salvar grava só no rascunho: o site publicado continua com a duração anterior.
  await formulario.getByLabel('Duração (segundos)').fill('12')
  await formulario.getByRole('button', { name: 'Salvar no rascunho do site' }).click()
  await expect(formulario.getByRole('status').filter({ hasText: 'Salvo no rascunho' })).toBeVisible({ timeout: 30_000 })
  const rascunho = await (await request.get(url, { headers: dono.headers })).json()
  expect(rascunho.conteudo.website.anuncio.duracaoSegundos).toBe(12)
  const publicadoAinda = await (await request.get(`/api/v1/sites/${dono.endereco}`)).json()
  expect(publicadoAinda.conteudo.website.anuncio.duracaoSegundos).toBe(5)

  // Publica o rascunho com o anúncio novo (mesmo caminho do botão Publicar: PUT com publicado=true).
  const publicar = await request.put(url, { headers: dono.headers, data: { revisaoEsperada: rascunho.revisao, conteudo: rascunho.conteudo, publicado: true } })
  expect(publicar.status(), await publicar.text()).toBe(200)

  // 3. Visitante: o anúncio abre por cima do site; Pular revela a composição completa do quebra-cabeça.
  const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } })
  const publica = await visitante.newPage()
  try {
    await publica.goto(`/p/${dono.endereco}`)
    const quadro = publica.frameLocator('iframe.prototype-frame')
    const anuncioNoAr = quadro.locator('.anuncio-entrada')
    await expect(anuncioNoAr).toBeVisible({ timeout: 30_000 })
    await expect(anuncioNoAr).toContainText('Bem-vindo à Barbearia')
    await expect(anuncioNoAr).toContainText('Corte com hora marcada, sem espera.')
    await expect(anuncioNoAr.getByRole('link', { name: 'Agendar horário' })).toBeVisible()
    await publica.screenshot({ path: 'test-results/anuncio-de-entrada/anuncio-no-publicado.png' })
    await anuncioNoAr.getByRole('button', { name: 'Pular ›' }).click()
    await expect(anuncioNoAr).toHaveCount(0)
    const mosaico = quadro.locator('.site-formato--quebra-cabeca')
    await expect(mosaico).toBeVisible()
    await expect(mosaico.locator('figure[data-posicao]')).toHaveCount(6)
    await publica.screenshot({ path: 'test-results/anuncio-de-entrada/composicao-depois-do-anuncio.png' })
    // Uma vez por visita: recarregar na mesma sessão não mostra de novo.
    await publica.reload()
    await expect(mosaico).toBeVisible({ timeout: 30_000 })
    await publica.waitForTimeout(1200)
    await expect(quadro.locator('.anuncio-entrada')).toHaveCount(0)
  } finally {
    await visitante.close()
  }

  // 4. Fecho automático com vídeo e frequência "sempre": sem botão Pular, fecha sozinho e volta a cada abertura.
  const comVideo = await (await request.get(url, { headers: dono.headers })).json()
  const websiteComVideo = { ...comVideo.conteudo.website, anuncio: { ...anuncio, midia: `/api/v1/midias/${idDoVideo}?c=video`, duracaoSegundos: 5, fechamento: 'automatico', frequencia: 'sempre' } }
  const salvoVideo = await request.put(url, { headers: dono.headers, data: { revisaoEsperada: comVideo.revisao, conteudo: { ...comVideo.conteudo, website: websiteComVideo }, publicado: true } })
  expect(salvoVideo.status(), await salvoVideo.text()).toBe(200)
  const outraVisita = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } })
  const paginaDoVideo = await outraVisita.newPage()
  try {
    await paginaDoVideo.goto(`/p/${dono.endereco}`)
    const quadro = paginaDoVideo.frameLocator('iframe.prototype-frame')
    const anuncioAutomatico = quadro.locator('.anuncio-entrada')
    await expect(anuncioAutomatico).toBeVisible({ timeout: 30_000 })
    await expect(anuncioAutomatico.locator('video')).toBeAttached()
    await expect(anuncioAutomatico.getByRole('button', { name: 'Pular ›' })).toHaveCount(0)
    const som = anuncioAutomatico.getByRole('button', { name: 'Ligar o som' })
    await expect(som).toBeVisible()
    await som.click()
    await expect(anuncioAutomatico.getByRole('button', { name: 'Desligar o som' })).toBeVisible()
    // Duração de 5 s: fecha sozinho e devolve a composição.
    await expect(anuncioAutomatico).toHaveCount(0, { timeout: 12_000 })
    await expect(quadro.locator('.site-formato--quebra-cabeca figure[data-posicao]')).toHaveCount(6)
    // Frequência "sempre": a próxima abertura mostra de novo.
    await paginaDoVideo.reload()
    await expect(quadro.locator('.anuncio-entrada')).toBeVisible({ timeout: 30_000 })
  } finally {
    await outraVisita.close()
  }
})