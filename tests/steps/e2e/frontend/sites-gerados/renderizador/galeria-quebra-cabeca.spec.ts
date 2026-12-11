import { readFileSync } from 'node:fs'
import { expect, test, type APIRequestContext, type Frame } from '@playwright/test'
import { criarComponente, criarSite } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'
import { criarSiteGunzelBarber } from '../../../../../../frontend/sites-gerados/modelos/modelo-gunzel-barber'

// Efeito quebra-cabeça disponível para qualquer site: a pessoa escolhe o formato na Galeria e envia as próprias imagens
// (logo, clientes, fotos). No site publicado as fotos trocam de lugar; no editor ficam paradas e editáveis.
// Evidências em test-results/galeria-quebra-cabeca/.

test.use({ viewport: { width: 1280, height: 900 } })
test.setTimeout(120_000)

// Imagens não pessoais de fixture (capturas do produto); a mídia pessoal dos clientes vive no banco, não no repositório.
const PASTA = 'frontend/sites-gerados/demonstracoes/prumo-qa/midia/'

test('galeria em formato quebra-cabeça: imagens enviadas pela dona, mosaico no site publicado e fotos que trocam de lugar', async ({ page, request, browser }) => {
  await page.goto('/')
  const email = `quebra-cabeca.${Date.now()}@teste.local`
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'Dona do Mosaico', email, password: 'senha-segura-123' } })).status()).toBe(202)
  const verificada = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  const token = (await verificada.json()).accessToken as string
  const headers = { Authorization: `Bearer ${token}` }

  // As imagens vão pelo envio de mídia do próprio editor (aqui via API, igual ao campo do painel).
  const ids: string[] = []
  for (const nome of ['captura-agentes.png', 'captura-inicio.png', 'captura-projetos.png', 'captura-run.png', 'captura-testes.png', 'agente.png']) {
    const resposta = await request.post(`/api/v1/me/midias?nome=${encodeURIComponent(nome)}`, { headers: { ...headers, 'Content-Type': 'image/png' }, data: readFileSync(`${PASTA}${nome}`) })
    expect(resposta.ok(), await resposta.text()).toBeTruthy()
    ids.push((await resposta.json()).midia.id as string)
  }
  const atual = await (await request.get('/api/v1/me/sites/rascunho', { headers })).json()
  const base = criarSite('servicos', 'barbearia', 'Mosaico')
  const galeria = { ...criarComponente('galeria'), exemplo: false, titulo: 'Quem passa por aqui', formato: 'quebra-cabeca' as const, midia: `/api/v1/midias/${ids[0]}`, itens: ids.slice(1).map((id) => `/api/v1/midias/${id}`) }
  const website = { ...base, paginas: [{ ...base.paginas[0], secoes: [{ id: 'mosaico', titulo: 'Mosaico', visivel: true, componentes: [galeria] }] }] }
  const salvo = await request.put(`/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, { headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true } })
  expect(salvo.status(), await salvo.text()).toBe(200)

  // Visitante: mosaico de 6 quadros; depois de alguns segundos a ordem na tela mudou, sem perder nenhuma foto.
  const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } })
  const publica = await visitante.newPage()
  try {
    await publica.goto(`/p/${atual.endereco}`)
    const mosaico = publica.frameLocator('iframe.prototype-frame').locator('.site-componente--galeria.site-formato--quebra-cabeca')
    await expect(mosaico).toBeVisible({ timeout: 30_000 })
    const lerOrdem = () => mosaico.locator('figure[data-posicao]').evaluateAll((quadros) => quadros.map((q) => (q as HTMLElement).dataset.posicao).join(','))
    expect((await lerOrdem()).split(',')).toHaveLength(6)
    const inicial = await lerOrdem()
    await expect.poll(lerOrdem, { timeout: 20_000, intervals: [1000] }).not.toBe(inicial)
    expect((await lerOrdem()).split(',').sort().join(',')).toBe('0,1,2,3,4,5')
    await publica.screenshot({ path: 'test-results/galeria-quebra-cabeca/publicado.png' })
  } finally {
    await visitante.close()
  }

  // Editor: o mesmo elemento aparece parado, com o formato escolhido e o botão de trocar em cada foto.
  await page.evaluate(({ token, endereco }) => { sessionStorage.setItem('portfolio_access_token', token); sessionStorage.setItem('prumo_site_atual', endereco) }, { token, endereco: atual.endereco as string })
  await page.reload()
  const quadro = page.locator('.site-editor__previa .site-formato--quebra-cabeca')
  await expect(quadro).toBeVisible({ timeout: 30_000 })
  const ordemNoEditor = await quadro.locator('figure[data-posicao]').evaluateAll((q) => q.map((e) => (e as HTMLElement).dataset.posicao).join(','))
  await page.waitForTimeout(4000)
  expect(await quadro.locator('figure[data-posicao]').evaluateAll((q) => q.map((e) => (e as HTMLElement).dataset.posicao).join(','))).toBe(ordemNoEditor)
  await expect(quadro.getByRole('button', { name: 'Trocar imagem 1' })).toBeAttached()
  await page.screenshot({ path: 'test-results/galeria-quebra-cabeca/editor.png' })
})

// Paridade real: o site do Gunzel publicado e a prévia da publicação no editor, na mesma viewport,
// têm que mostrar a mesma composição do quebra-cabeça de abertura (mesmos quadros, mesmos cortes).
async function contaComMidias(request: APIRequestContext, quantidade: number) {
  const email = `paridade.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@teste.local`
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'Dona da Paridade', email, password: 'senha-segura-123' } })).status()).toBe(202)
  const verificada = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  const token = (await verificada.json()).accessToken as string
  const headers = { Authorization: `Bearer ${token}` }
  const arquivos = ['captura-agentes.png', 'captura-inicio.png', 'captura-projetos.png', 'captura-run.png', 'captura-testes.png', 'agente.png', 'prumo.png']
  const ids: string[] = []
  for (let indice = 0; indice < quantidade; indice++) {
    const nome = arquivos[indice % arquivos.length]
    // Bytes extras depois do IEND não mudam a imagem, mas tornam cada envio um arquivo distinto no banco.
    const dados = indice < arquivos.length ? readFileSync(`${PASTA}${nome}`) : Buffer.concat([readFileSync(`${PASTA}${nome}`), Buffer.from(`variante-${indice}`)])
    const resposta = await request.post(`/api/v1/me/midias?nome=${encodeURIComponent(`foto-${indice}.png`)}`, { headers: { ...headers, 'Content-Type': 'image/png' }, data: dados })
    expect(resposta.ok(), await resposta.text()).toBeTruthy()
    ids.push((await resposta.json()).midia.id as string)
  }
  const atual = await (await request.get('/api/v1/me/sites/rascunho', { headers })).json()
  return { headers, token, endereco: atual.endereco as string, revisao: atual.revisao as number, conteudo: atual.conteudo, ids }
}

const medirComposicaoDoHero = (secao: Element) => {
  const galeria = secao.querySelector('.site-formato--quebra-cabeca') as HTMLElement
  const caixa = galeria.getBoundingClientRect()
  const daSecao = secao.getBoundingClientRect()
  const quadros = Array.from(galeria.querySelectorAll('figure[data-posicao]')).map((quadro) => {
    const r = quadro.getBoundingClientRect()
    return { largura: r.width / caixa.width, altura: r.height / caixa.height }
  }).sort((a, b) => a.largura - b.largura || a.altura - b.altura)
  const img = galeria.querySelector('img')
  return {
    preencheLargura: Math.abs(caixa.width - daSecao.width) <= 1,
    preencheTopo: Math.abs(caixa.top - daSecao.top) <= 1,
    quantidade: quadros.length,
    quadros,
    ajuste: img ? getComputedStyle(img).objectFit : '',
  }
}

test('paridade edição × publicação: o quebra-cabeça de abertura do Gunzel tem a mesma composição nos dois', async ({ page, request, browser }) => {
  const dono = await contaComMidias(request, 12)
  const midias = dono.ids.map((id, indice) => ({ grupo: 'feed', id, nome: `Foto ${indice}`, descricao: 'Foto da Gunzel', categoria: 'foto' as const }))
  const website = criarSiteGunzelBarber(midias)
  const salvo = await request.put(`/api/v1/me/sites/rascunho?endereco=${dono.endereco}`, { headers: dono.headers, data: { revisaoEsperada: dono.revisao, conteudo: { ...dono.conteudo, website }, publicado: true } })
  expect(salvo.status(), await salvo.text()).toBe(200)

  // Site publicado, como visitante, em 1280×900.
  const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } })
  const publica = await visitante.newPage()
  let noPublicado!: ReturnType<typeof medirComposicaoDoHero>
  try {
    await publica.goto(`/p/${dono.endereco}`)
    const quadro = publica.frameLocator('iframe.prototype-frame')
    await expect(quadro.locator('#gunzel-inicio .site-formato--quebra-cabeca')).toBeVisible({ timeout: 30_000 })
    const frame = publica.frames().find((f) => f.url().includes('site-generico')) as Frame
    await frame.evaluate(() => document.fonts.ready)
    noPublicado = await quadro.locator('#gunzel-inicio').evaluate(medirComposicaoDoHero)
    expect(noPublicado.preencheLargura).toBe(true)
    expect(noPublicado.preencheTopo).toBe(true)
    expect(noPublicado.quantidade).toBe(12)
    await publica.screenshot({ path: 'test-results/galeria-quebra-cabeca/paridade-publicado.png' })
  } finally {
    await visitante.close()
  }

  // Editor na mesma viewport, em prévia da publicação (mesmo renderizador, modoEdicao=false).
  await page.goto('/')
  await page.evaluate(({ token, endereco }) => { sessionStorage.setItem('portfolio_access_token', token); sessionStorage.setItem('prumo_site_atual', endereco) }, { token: dono.token, endereco: dono.endereco })
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Ver prévia da publicação' }).click()
  const previa = page.locator('.site-renderer')
  await expect(previa.locator('#gunzel-inicio .site-formato--quebra-cabeca figure').first()).toHaveAttribute('role', 'button', { timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  const naPrevia = await previa.locator('#gunzel-inicio').evaluate(medirComposicaoDoHero)
  expect(naPrevia.preencheLargura).toBe(true)
  expect(naPrevia.preencheTopo).toBe(true)
  expect(naPrevia.quantidade).toBe(noPublicado.quantidade)
  expect(naPrevia.ajuste).toBe(noPublicado.ajuste)
  naPrevia.quadros.forEach((quadro, indice) => {
    expect(Math.abs(quadro.largura - noPublicado.quadros[indice].largura)).toBeLessThanOrEqual(0.01)
    expect(Math.abs(quadro.altura - noPublicado.quadros[indice].altura)).toBeLessThanOrEqual(0.01)
  })
  await page.screenshot({ path: 'test-results/galeria-quebra-cabeca/paridade-previa-da-publicacao.png' })
})
