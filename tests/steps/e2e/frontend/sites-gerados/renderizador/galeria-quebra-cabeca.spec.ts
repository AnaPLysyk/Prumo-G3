import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { criarComponente, criarSite } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'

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
