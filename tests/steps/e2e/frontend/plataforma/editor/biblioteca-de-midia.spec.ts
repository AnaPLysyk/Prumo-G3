import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { criarComponente, criarSite } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'
import { criarSiteGunzelBarber } from '../../../../../../frontend/sites-gerados/modelos/modelo-gunzel-barber'

// Mídia no painel de edição: a pessoa envia fotos e vídeos direto no campo, sem janela à parte, e no site publicado
// foto e vídeo abrem ampliados ao clique. Evidências em test-results/biblioteca-de-midia/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(120_000)

// Fixtures não pessoais: PNGs do produto e clipes CC-BY (Big Buck Bunny © Blender Foundation e Jellyfish,
// via test-videos.co.uk). A mídia pessoal da Gunzel vive no banco (midias_de_modelo), não no repositório.
const PASTA_FOTOS = 'frontend/sites-gerados/demonstracoes/prumo-qa/midia/'
const PASTA_VIDEOS = 'tests/fixtures/midias/'
const foto = (nome: string) => ({ name: nome, mimeType: 'image/png', buffer: readFileSync(`${PASTA_FOTOS}${nome}`) })

async function abrirEditor(page: Page) {
  await page.goto('/')
  const email = `biblioteca.${Date.now()}@teste.local`
  const chamar = (caminho: string, corpo: unknown, metodo = 'POST') => page.evaluate(async ({ caminho, corpo, metodo }) => {
    const token = sessionStorage.getItem('portfolio_access_token')
    const resposta = await fetch(`/api/v1${caminho}`, { method: metodo, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: corpo === undefined ? undefined : JSON.stringify(corpo) })
    return resposta.json()
  }, { caminho, corpo, metodo })
  await chamar('/auth/register', { nome: 'Dona da Biblioteca', email, password: 'senha-segura-123' })
  const conta = await chamar('/auth/register/verify', { email, codigo: '123456' })
  await page.evaluate((token) => sessionStorage.setItem('portfolio_access_token', token), conta.accessToken as string)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  return { email, token: conta.accessToken as string }
}

test('envia foto e vídeo direto no campo da galeria e, no site publicado, abrem ampliados ao clique', async ({ page, request, browser }) => {
  const { token } = await abrirEditor(page)
  const headers = { Authorization: `Bearer ${token}` }

  // 1) No editor: elemento Galeria > envia duas fotos e um vídeo direto no campo.
  await page.getByRole('button', { name: 'Configurações do site e páginas', exact: true }).click()
  await page.getByRole('button', { name: '+ Seção' }).click()
  await page.getByRole('button', { name: '+ Elemento' }).click()
  const elementos = page.getByRole('group', { name: 'Biblioteca de elementos' })
  await elementos.getByRole('button', { name: 'Mídia', exact: true }).click()
  await elementos.getByRole('button', { name: /Galeria$/ }).first().click()
  const campo = page.locator('.campo', { hasText: 'Imagens' }).filter({ has: page.locator('.campo__miniaturas') })
  // O painel de edição já é o lugar de trocar foto: o envio é direto no campo, guardado no banco sem reduzir a qualidade.
  await expect(page.getByRole('dialog', { name: 'Biblioteca de mídia' })).toHaveCount(0)
  await campo.locator('input[type=file]').setInputFiles([foto('captura-inicio.png'), foto('captura-projetos.png'), { name: 'reel.mp4', mimeType: 'video/mp4', buffer: readFileSync(`${PASTA_VIDEOS}video-1.mp4`) }])
  await expect(campo.locator('.campo__miniaturas li')).toHaveCount(3, { timeout: 30_000 })
  await expect(campo.locator('.campo__miniaturas img').first()).toHaveAttribute('src', /\/api\/v1\/midias\/[0-9a-f-]{36}$/)
  await expect(campo.locator('.campo__miniaturas video')).toHaveCount(1)
  await page.screenshot({ path: 'test-results/biblioteca-de-midia/campo-da-galeria.png' })

  // 2) Fica no banco: a lista da API traz as três, com tamanho lido pelo servidor.
  const lista = await (await request.get('/api/v1/me/midias', { headers })).json()
  expect(lista.itens).toHaveLength(3)
  const fotos = lista.itens.filter((item: { categoria: string }) => item.categoria === 'foto')
  const clipe = lista.itens.find((item: { categoria: string }) => item.categoria === 'video')
  expect(fotos).toHaveLength(2)
  expect(fotos.every((item: { largura: number; altura: number }) => item.largura > 0 && item.altura > 0)).toBe(true)

  // 3) Foto e vídeo entram numa galeria publicada; ao clique abrem ampliados.
  const idDoReel = clipe.id as string
  const atual = await (await request.get('/api/v1/me/sites/rascunho', { headers })).json()
  const base = criarSite('servicos', 'barbearia', 'Galeria da biblioteca')
  const galeria = { ...criarComponente('galeria'), exemplo: false, titulo: 'Cortes e reels', midia: `/api/v1/midias/${fotos[0].id}`, itens: [`/api/v1/midias/${fotos[1].id}`, `/api/v1/midias/${idDoReel}?c=video`] }
  const website = { ...base, paginas: [{ ...base.paginas[0], secoes: [{ id: 'cortes', titulo: 'Cortes', visivel: true, componentes: [galeria] }] }] }
  const publicado = await request.put(`/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, { headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true } })
  expect(publicado.status(), await publicado.text()).toBe(200)

  const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } })
  const publica = await visitante.newPage()
  try {
    await publica.goto(`/p/${atual.endereco}`)
    const site = publica.frameLocator('iframe.prototype-frame')
    const itens = site.locator('[aria-label="Cortes e reels"] figure')
    await expect(itens).toHaveCount(3, { timeout: 20_000 })
    // a foto é entregue pelo banco e carrega de verdade
    await expect.poll(() => itens.first().locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
    await itens.first().click()
    const ampliada = site.getByRole('dialog', { name: 'Foto ampliada' })
    await expect(ampliada).toBeVisible()
    await expect(ampliada.locator('img')).toHaveAttribute('src', /\/api\/v1\/midias\//)
    await publica.keyboard.press('ArrowRight')
    await publica.keyboard.press('ArrowRight')
    const video = site.getByRole('dialog', { name: 'Vídeo ampliado' })
    await expect(video).toBeVisible()
    await expect(video.locator('video')).toHaveAttribute('src', /\/api\/v1\/midias\/.*c=video/)
    await expect.poll(() => video.locator('video').evaluate((v: HTMLVideoElement) => v.readyState >= 2 && v.videoWidth > 0)).toBe(true)
    await publica.screenshot({ path: 'test-results/biblioteca-de-midia/video-ampliado.png' })
    await publica.keyboard.press('Escape')
    await expect(video).toBeHidden()
  } finally {
    await visitante.close()
  }
})

// O site nativo da Gunzel com as fotos e os reels vindos do banco: tudo abre ao clique, os botões levam ao WhatsApp e ao mapa.
test('site nativo da Gunzel: fotos e reels do banco abrem ao clique e os botões levam ao WhatsApp e ao mapa', async ({ page, request, browser }) => {
  const { token } = await abrirEditor(page)
  const headers = { Authorization: `Bearer ${token}` }
  // Mesma forma do catálogo real (3 equipe, 6 cortes, 3 destaques, 2 reels), com mídia não pessoal de fixture.
  const escolhidos = [
    ...[['agente.png', 'Equipe · Gustavo'], ['captura-inicio.png', 'Equipe · Jonathan'], ['captura-run.png', 'Equipe · Yuri']].map(([arquivo, nome]) => ({ arquivo, grupo: 'equipe', nome, descricao: 'Foto de fixture da equipe' })),
    ...['captura-agentes.png', 'captura-inicio.png', 'captura-projetos.png', 'captura-run.png', 'captura-testes.png', 'agente.png'].map((arquivo, i) => ({ arquivo, grupo: 'cortes', nome: `Corte ${i + 1}`, descricao: 'Foto de fixture de corte' })),
    ...['prumo.png', 'captura-inicio.png', 'captura-run.png'].map((arquivo, i) => ({ arquivo, grupo: 'destaques', nome: `Destaque ${i + 1}`, descricao: 'Foto de fixture de destaque' })),
    ...['video-1.mp4', 'video-2.mp4'].map((arquivo, i) => ({ arquivo, grupo: 'reels', nome: `Reel ${i + 1}`, descricao: 'Clipe CC-BY de fixture' })),
  ]
  const midias = [] as Array<{ grupo: string; id: string; nome: string; descricao: string; categoria: 'foto' | 'video' }>
  for (const item of escolhidos) {
    const video = item.arquivo.endsWith('.mp4')
    const resposta = await request.post(`/api/v1/me/midias?nome=${encodeURIComponent(item.nome)}`, { headers: { ...headers, 'Content-Type': video ? 'video/mp4' : 'image/png' }, data: readFileSync(`${video ? PASTA_VIDEOS : PASTA_FOTOS}${item.arquivo}`) })
    expect(resposta.status(), `${item.arquivo}: ${await resposta.text()}`).toBeLessThan(300)
    const { midia } = await resposta.json()
    midias.push({ grupo: item.grupo, id: midia.id, nome: midia.nome, descricao: item.descricao, categoria: midia.categoria })
  }
  const atual = await (await request.get('/api/v1/me/sites/rascunho', { headers })).json()
  const website = criarSiteGunzelBarber(midias)
  const publicado = await request.put(`/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, { headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true } })
  expect(publicado.status(), await publicado.text()).toBe(200)

  const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } })
  const publica = await visitante.newPage()
  const erros: string[] = []
  publica.on('pageerror', (erro) => erros.push(String(erro)))
  try {
    await publica.goto(`/p/${atual.endereco}`)
    const site = publica.frameLocator('iframe.prototype-frame')
    await expect(site.locator('#gunzel-cortes')).toBeAttached({ timeout: 20_000 })

    // Equipe com a foto de cada profissional, vinda do banco. As imagens são lazy: entra na viewport antes de medir o decode.
    await site.locator('#gunzel-equipe').scrollIntoViewIfNeeded()
    const fotosDaEquipe = site.locator('#gunzel-equipe .site-equipe img')
    await expect(fotosDaEquipe).toHaveCount(3)
    await expect.poll(() => fotosDaEquipe.first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)

    // Cortes: a foto abre ampliada e dá para passar pelas outras.
    await site.locator('#gunzel-cortes').scrollIntoViewIfNeeded()
    const cortes = site.locator('#gunzel-cortes figure')
    await expect(cortes).toHaveCount(6)
    await cortes.nth(2).click()
    await expect(site.getByRole('dialog', { name: 'Foto ampliada' })).toBeVisible()
    await expect(site.getByText('3 / 6')).toBeVisible()
    await publica.keyboard.press('Escape')

    // Reels: o vídeo abre e toca ao clique.
    const reels = site.locator('#gunzel-reels figure')
    await expect(reels).toHaveCount(2)
    await reels.first().click()
    const video = site.getByRole('dialog', { name: 'Vídeo ampliado' }).locator('video')
    await expect(video).toBeVisible()
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState >= 2 && !v.paused)).toBe(true)
    await publica.screenshot({ path: 'test-results/biblioteca-de-midia/reel-aberto.png' })
    await publica.keyboard.press('Escape')

    // Botões: WhatsApp leva ao WhatsApp da Gunzel e o endereço leva ao mapa.
    const whatsapp = site.locator('#gunzel-local a[href^="https://wa.me/"]').first()
    await expect(whatsapp).toHaveAttribute('href', 'https://wa.me/5551992044739')
    const mapa = site.locator('#gunzel-local a[href*="maps"], #gunzel-local iframe[src*="maps"]').first()
    await expect(mapa).toBeAttached()
    await publica.screenshot({ path: 'test-results/biblioteca-de-midia/site-gunzel.png', fullPage: true })
    expect(erros).toEqual([])
  } finally {
    await visitante.close()
  }
})
