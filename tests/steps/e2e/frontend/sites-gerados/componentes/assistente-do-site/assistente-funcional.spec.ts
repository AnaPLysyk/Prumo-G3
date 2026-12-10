import { expect, test, type Browser, type Page } from '@playwright/test'
import { criarSiteMvpAcai } from '../../../../../../../frontend/sites-gerados/modelos/modelo-mvp-acai.ts'

// O assistente funciona de verdade, do editor ao site público:
// ligar/desligar, criar fluxo pela tela, rascunho x publicado, fluxo desativado, posição no site e resposta coerente.
// Evidências em test-results/assistente-funcional/.

test.use({ viewport: { width: 1366, height: 768 } })
test.setTimeout(180_000)
const pasta = 'test-results/assistente-funcional'

async function api(page: Page, token: string | null, metodo: string, caminho: string, corpo?: unknown) {
  return page.evaluate(async ({ token, metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    return { status: resposta.status, json: await resposta.json().catch(() => null) as Record<string, any> | null }
  }, { token, metodo, caminho, corpo })
}

async function contaComSitePublicado(page: Page) {
  await page.goto('/')
  const email = `funcional.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@teste.local`
  await api(page, null, 'POST', '/auth/register', { nome: 'Dona do Assistente', email, password: 'senha-segura-123' })
  const verificada = await api(page, null, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  const token = verificada.json!.accessToken as string
  await page.evaluate((t) => sessionStorage.setItem('portfolio_access_token', t), token)
  const atual = await api(page, token, 'GET', '/me/sites/rascunho')
  const salvo = await api(page, token, 'PUT', '/me/sites/rascunho', {
    revisaoEsperada: atual.json!.revisao, publicado: true,
    conteudo: { ...atual.json!.conteudo, website: criarSiteMvpAcai('5551989368842') },
  })
  expect(salvo.status).toBe(200)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  const endereco = (await api(page, token, 'GET', '/me/sites/rascunho')).json!.endereco as string
  return { token, endereco }
}

async function abrirAssistente(page: Page) {
  await page.getByRole('button', { name: 'Assistente', exact: true }).click()
  const quadro = page.locator('iframe[title="Configurações do Assistente do site"]')
  await expect(quadro).toHaveCSS('border-top-width', '0px')
  await expect(quadro).toHaveCSS('border-top-left-radius', '0px')
  const ia = quadro.contentFrame()
  await expect(ia.locator('#aiEnabledV163')).toBeAttached({ timeout: 30_000 })
  return ia
}

// Visitante sem login: abre o site público e devolve o quadro do site.
async function visitar(browser: Browser, endereco: string) {
  const contexto = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const pagina = await contexto.newPage()
  await pagina.goto(`/p/${endereco}`)
  return { contexto, pagina, site: pagina.frameLocator('iframe.prototype-frame') }
}

async function perguntar(site: ReturnType<Page['frameLocator']>, pergunta: string) {
  const mensagens = site.locator('.assistente-do-site__mensagem--assistente')
  const antes = await mensagens.count()
  await site.getByLabel('Sua pergunta').fill(pergunta)
  await site.getByRole('button', { name: 'Enviar' }).click()
  await expect.poll(async () => mensagens.count(), { timeout: 15_000 }).toBeGreaterThan(antes)
  return (await mensagens.last().innerText()).trim()
}

const iconeDoAssistente = (site: ReturnType<Page['frameLocator']>) => site.getByRole('button', { name: /^Abrir / })

test('ligar, criar fluxo pela tela, publicar e responder de forma coerente; rascunho não vaza; desligar tira do ar', async ({ page, browser }) => {
  const { endereco } = await contaComSitePublicado(page)
  const ia = await abrirAssistente(page)

  // 1) Antes de publicar o assistente, o visitante não vê nada.
  let visita = await visitar(browser, endereco)
  await expect(visita.site.locator('.site-componente--cardapio, [data-meu-pedido], .cardapio__grade').first()).toBeAttached({ timeout: 20_000 })
  await expect(iconeDoAssistente(visita.site)).toHaveCount(0)
  await visita.contexto.close()

  // 2) Conta nova começa desligada; liga pelo ícone ao lado de Publicar.
  await expect(ia.locator('#aiEnabledV163')).not.toBeChecked()
  await ia.locator('#aiEnabledV163').check({ force: true })
  await expect(ia.locator('#aiEnabledV163')).toBeChecked()

  // 3) Cria um fluxo pela tela: título, pergunta (passo 2) e resposta (passo 3).
  await ia.getByRole('button', { name: 'Novo fluxo' }).click()
  await ia.getByRole('textbox', { name: 'Título do fluxo' }).fill('Horário de atendimento')
  await ia.locator('[aria-label^="Pergunta:"]').first().click()
  await ia.locator('#aiPassoAvancarV163').click()
  await ia.locator('#aiBlockQuestionsV163').fill('qual o horário de atendimento')
  await page.keyboard.press('Escape')
  await ia.locator('[aria-label^="Resposta:"]').first().click()
  await ia.locator('#aiPassoAvancarV163').click()
  await ia.locator('#aiPassoAvancarV163').click()
  await ia.locator('#aiBlockContentV163').fill('Atendemos de segunda a sexta, das 9h às 18h.')
  await page.keyboard.press('Escape')
  await ia.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ia.getByRole('button', { name: 'Voltar para a lista de fluxos' }).click()
  await expect(ia.getByRole('button', { name: 'Abrir fluxo Horário de atendimento' })).toBeVisible()

  // 4) Só rascunho: o visitante continua sem assistente.
  visita = await visitar(browser, endereco)
  await expect(visita.site.locator('[data-meu-pedido], .cardapio__grade').first()).toBeAttached({ timeout: 20_000 })
  await expect(iconeDoAssistente(visita.site)).toHaveCount(0)
  await visita.contexto.close()

  // 5) Publica o assistente: o visitante vê o ícone e recebe exatamente o que foi criado.
  await ia.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(ia.getByText('Assistente publicado para os visitantes.')).toBeVisible({ timeout: 15_000 })
  visita = await visitar(browser, endereco)
  await expect(iconeDoAssistente(visita.site)).toBeVisible({ timeout: 20_000 })
  await iconeDoAssistente(visita.site).click()
  expect(await perguntar(visita.site, 'Qual o horário de atendimento?')).toContain('Atendemos de segunda a sexta, das 9h às 18h.')
  // O que não foi criado não é inventado.
  const desconhecida = await perguntar(visita.site, 'Qual é a capital da França?')
  expect(desconhecida).not.toContain('9h')
  expect(desconhecida).toMatch(/não (encontrei|tenho|sei)/i)
  await visita.pagina.screenshot({ path: `${pasta}/publicado-respondendo.png` })
  await visita.contexto.close()

  // 6) Muda a resposta e só salva: o rascunho NÃO vaza para o visitante; ao publicar, vale a nova.
  await ia.getByRole('button', { name: 'Abrir fluxo Horário de atendimento' }).click()
  await ia.locator('[aria-label^="Resposta:"]').first().click()
  await ia.locator('#aiPassoAvancarV163').click()
  await ia.locator('#aiPassoAvancarV163').click()
  await ia.locator('#aiBlockContentV163').fill('Agora atendemos todos os dias, das 8h às 20h.')
  await page.keyboard.press('Escape')
  await ia.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ia.getByRole('button', { name: 'Voltar para a lista de fluxos' }).click()
  visita = await visitar(browser, endereco)
  await iconeDoAssistente(visita.site).click()
  expect(await perguntar(visita.site, 'Qual o horário de atendimento?')).toContain('segunda a sexta, das 9h às 18h')
  await visita.contexto.close()
  await ia.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(ia.getByText('Assistente publicado para os visitantes.')).toBeVisible({ timeout: 15_000 })
  visita = await visitar(browser, endereco)
  await iconeDoAssistente(visita.site).click()
  expect(await perguntar(visita.site, 'Qual o horário de atendimento?')).toContain('todos os dias, das 8h às 20h')
  await visita.contexto.close()

  // 7) Fluxo desativado: depois de publicar, o assunto deixa de ser respondido. Sem nenhum fluxo ativo não há o que
  //    responder, então o ícone também não aparece no site (regra do projeto).
  await ia.getByRole('switch', { name: 'Ativar fluxo Horário de atendimento' }).uncheck({ force: true })
  await ia.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(ia.getByText('Assistente publicado para os visitantes.')).toBeVisible({ timeout: 15_000 })
  visita = await visitar(browser, endereco)
  await expect(visita.site.locator('[data-meu-pedido], .cardapio__grade').first()).toBeAttached({ timeout: 20_000 })
  await expect(iconeDoAssistente(visita.site)).toHaveCount(0)
  const semFluxo = await visita.pagina.evaluate(async (e) => (await fetch(`/api/v1/sites/${e}/assistant/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Qual o horário de atendimento?' }) })).json(), endereco)
  expect(semFluxo.reply).not.toContain('8h às 20h')
  await visita.contexto.close()

  // 8) Reativa o fluxo e desliga o assistente: o ícone some do site depois de publicar.
  await ia.getByRole('switch', { name: 'Ativar fluxo Horário de atendimento' }).check({ force: true })
  await ia.locator('#aiEnabledV163').uncheck({ force: true })
  await expect(ia.locator('#aiEnabledV163')).not.toBeChecked()
  await ia.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(ia.getByText('Assistente publicado para os visitantes.')).toBeVisible({ timeout: 15_000 })
  visita = await visitar(browser, endereco)
  await expect(visita.site.locator('[data-meu-pedido], .cardapio__grade').first()).toBeAttached({ timeout: 20_000 })
  await expect(iconeDoAssistente(visita.site)).toHaveCount(0)
  // E a API pública também recusa conversar com o assistente desligado.
  const recusa = await visita.pagina.evaluate(async (e) => (await fetch(`/api/v1/sites/${e}/assistant/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Qual o horário de atendimento?' }) })).json(), endereco)
  expect(recusa.reply).toMatch(/desativado/i)
  await visita.pagina.screenshot({ path: `${pasta}/desligado-sem-icone.png` })
  await visita.contexto.close()
})

test('a posição do ícone no site público respeita o canto ou o ponto escolhido', async ({ page, browser }) => {
  const { token, endereco } = await contaComSitePublicado(page)
  const rascunho = await api(page, token, 'GET', '/me/assistant')
  const identidadeBase = { name: 'Duda', avatarUrl: '', welcomeMessage: 'Oi!', tone: 'profissional', suggestions: [], unknownMessage: 'Não sei.', visible: true }
  const fluxo = { id: 'f1', name: 'Oi', enabled: true, blocks: [
    { id: 'p1', type: 'pergunta', title: 'Oi', content: '', x: 80, y: 80, questions: ['oi tudo bem'], minMatch: 60 },
    { id: 'r1', type: 'resposta', title: 'Oi', content: 'Tudo ótimo!', x: 380, y: 80, questions: [], minMatch: 70 },
  ], connections: [{ id: 'c1', from: 'p1', to: 'r1', condition: 'proximo' }] }
  let revisao = rascunho.json!.revisao as number

  const casos: Array<{ nome: string; posicao: Record<string, unknown>; confere: (x: number, y: number, l: number, a: number) => boolean }> = [
    { nome: 'inferior-direita', posicao: { position: 'inferior-direita' }, confere: (x, y, l, a) => x > l * 0.6 && y > a * 0.6 },
    { nome: 'inferior-esquerda', posicao: { position: 'inferior-esquerda' }, confere: (x, y, l, a) => x < l * 0.4 && y > a * 0.6 },
    { nome: 'superior-direita', posicao: { position: 'superior-direita' }, confere: (x, y, l, a) => x > l * 0.6 && y > 90 && y < a * 0.4 },
    { nome: 'superior-esquerda', posicao: { position: 'superior-esquerda' }, confere: (x, y, l, a) => x < l * 0.4 && y > 90 && y < a * 0.4 },
    { nome: 'ponto livre (50%, 50%)', posicao: { position: 'inferior-direita', positionX: 50, positionY: 50 }, confere: (x, y, l, a) => Math.abs(x - l / 2) < l * 0.12 && Math.abs(y - a / 2) < a * 0.15 },
  ]
  for (const caso of casos) {
    const salvo = await api(page, token, 'PUT', '/me/assistant', {
      revisaoEsperada: revisao, identidade: { ...identidadeBase, ...caso.posicao }, conhecimentos: [], fluxos: [fluxo], testes: [], enabled: true, usePortfolioKnowledge: false,
    })
    expect(salvo.status, caso.nome).toBe(200)
    const publicado = await api(page, token, 'POST', '/me/assistant/publish', { revisaoEsperada: salvo.json!.revisao })
    expect(publicado.status, caso.nome).toBe(200)
    revisao = publicado.json!.revisao as number
    const visita = await visitar(browser, endereco)
    const icone = iconeDoAssistente(visita.site)
    await expect(icone).toBeVisible({ timeout: 20_000 })
    await visita.pagina.waitForTimeout(400)
    const caixa = (await icone.boundingBox())!
    const { width, height } = visita.pagina.viewportSize()!
    const centro = { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 }
    expect(caso.confere(centro.x, centro.y, width, height), `${caso.nome}: ícone em (${Math.round(centro.x)}, ${Math.round(centro.y)}) numa janela ${width}x${height}`).toBe(true)
    await visita.pagina.screenshot({ path: `${pasta}/posicao-${caso.nome.replace(/[^a-z]+/g, '-')}.png` })
    await visita.contexto.close()
  }
})
