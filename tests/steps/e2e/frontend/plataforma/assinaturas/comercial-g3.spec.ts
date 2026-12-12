import { expect, test, type Browser, type Page } from '@playwright/test'

// Jornada comercial G3 no servidor real (memória, sem rede externa): trial na primeira publicação,
// Pix semiautomático confirmado pela administração, serviços, autorização de edição e suspensão.
// Rodar com E2E_COM_ASSINATURA=1 para valer a regra real de publicação.
// Evidências visuais em test-results/comercial-g3/ (claro, escuro e mobile).

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(120_000)

const EMAIL_ADMIN = 'admin-e2e@teste.local'
const SENHA_ADMIN = 'senha-e2e-da-admin'
const pastaEvidencias = 'test-results/comercial-g3'

const estado: { enderecoDona?: string; tokenDona?: string; usuarioDona?: string; tokenAdmin?: string } = {}

async function capturar(page: Page, nome: string) {
  await page.screenshot({ path: `${pastaEvidencias}/${nome}.png`, fullPage: true })
}

async function aplicarTema(page: Page, tema: 'claro' | 'escuro') {
  await page.evaluate((valor) => localStorage.setItem('prumo-tema', valor), tema)
  await page.reload()
  // A conta 'ana' (administradora) usa o editor legado em iframe; as demais, o EditorDeSite.
  await expect(page.locator('.site-editor, .barra-conta').first()).toBeVisible({ timeout: 20_000 })
}

// Chamada à API real com um token explícito; devolve status e corpo sem mascarar erro.
async function api(page: Page, token: string | null, metodo: string, caminho: string, corpo?: unknown) {
  // Página nova nasce em about:blank, onde fetch relativo não resolve.
  if (!page.url().startsWith('http')) await page.goto('/')
  return page.evaluate(async ({ token, metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    const texto = await resposta.text()
    let json: unknown = null
    try { json = JSON.parse(texto) } catch { /* corpo vazio (204) */ }
    return { status: resposta.status, json: json as Record<string, any> | null }
  }, { token, metodo, caminho, corpo })
}

const tokenDaPagina = (page: Page) => page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))

async function tokenAdmin(page: Page) {
  if (estado.tokenAdmin) return estado.tokenAdmin
  const entrada = await api(page, null, 'POST', '/auth/login', { email: EMAIL_ADMIN, password: SENHA_ADMIN })
  expect(entrada.status).toBe(200)
  estado.tokenAdmin = entrada.json!.accessToken as string
  return estado.tokenAdmin
}

async function registrarPelaUi(page: Page, nome: string, email: string) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill(nome)
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

async function entrarComoAdminPelaUi(page: Page) {
  await page.goto('/')
  // Se outra conta estava ativa, a tela de login nem aparece: encerra a sessão local primeiro.
  await page.evaluate(() => { sessionStorage.removeItem('portfolio_access_token'); localStorage.removeItem('prumo_sessao') })
  await page.reload()
  await page.getByLabel('E-mail').fill(EMAIL_ADMIN)
  await page.getByLabel('Senha').fill(SENHA_ADMIN)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  // A administradora edita o portfólio 'ana' no quadro legado: a barra da conta é o sinal de entrada.
  await expect(page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true })).toBeVisible({ timeout: 20_000 })
}

async function abrirMinhaConta(page: Page) {
  await page.getByRole('button', { name: 'Minha conta' }).click()
  return page.getByRole('region', { name: 'Minha conta' })
}

async function visitante(browser: Browser, caminho: string) {
  const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const pagina = await contexto.newPage()
  await pagina.goto(caminho)
  return { pagina, contexto }
}

test('trial nasce na publicação, link público funciona e a área da conta tem evidências claro/escuro/mobile', async ({ page, browser }) => {
  test.skip(process.env.E2E_COM_ASSINATURA !== '1', 'Precisa do servidor com a regra real de publicação: rode com E2E_COM_ASSINATURA=1.')
  const email = `dona-g3-${Date.now()}@teste.local`
  await registrarPelaUi(page, 'Dona G3', email)
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })

  const token = await tokenDaPagina(page)
  const assinatura = await api(page, token, 'GET', '/me/assinatura')
  expect(assinatura.status).toBe(200)
  expect(assinatura.json!.acesso.origem).toBe('trial')
  expect(assinatura.json!.periodoGratuito.diasRestantes).toBe(30)
  const portfolio = await api(page, token, 'GET', '/me/sites/rascunho')
  estado.enderecoDona = portfolio.json!.endereco as string
  estado.tokenDona = token!
  const me = await api(page, token, 'GET', '/auth/me')
  estado.usuarioDona = me.json!.id as string

  const { pagina: publica, contexto } = await visitante(browser, `/p/${estado.enderecoDona}`)
  await expect(publica.frameLocator('iframe.prototype-frame').locator('.site-renderer')).toBeVisible({ timeout: 20_000 })
  await contexto.close()

  const painel = await abrirMinhaConta(page)
  await painel.getByText('Minha assinatura', { exact: true }).click()
  await expect(painel.getByText('Período gratuito', { exact: true })).toBeVisible()
  await expect(painel.getByText(/30 dias restantes/)).toBeVisible()
  await capturar(page, 'conta-assinatura-escuro')

  await aplicarTema(page, 'claro')
  const painelClaro = await abrirMinhaConta(page)
  await painelClaro.getByText('Minha assinatura', { exact: true }).click()
  await capturar(page, 'conta-assinatura-claro')

  // Autorização de edição: concede com prazo futuro, vê Ativa, revoga e vê Revogada.
  page.on('dialog', (dialogo) => void dialogo.accept())
  await painelClaro.getByText('Autorização de edição', { exact: true }).click()
  const prazo = new Date(Date.now() + 7 * 86_400_000 - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  await painelClaro.getByLabel('Autorizar edição até').fill(prazo)
  await painelClaro.getByRole('button', { name: 'Autorizar edição' }).click()
  await expect(painelClaro.getByText('Ativa', { exact: true })).toBeVisible()
  await capturar(page, 'conta-autorizacao-claro')
  await painelClaro.getByRole('button', { name: 'Revogar' }).click()
  await expect(painelClaro.getByText('Revogada', { exact: true })).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await capturar(page, 'conta-assinatura-mobile-claro')
  await page.setViewportSize({ width: 1440, height: 900 })
  await aplicarTema(page, 'escuro')
})

test('Pix semiautomático: administração confirma, plano libera serviço e a resposta chega para a dona', async ({ page, browser }) => {
  const admin = await tokenAdmin(page)
  const pix = await api(page, admin, 'PUT', '/admin/comercial/pix', { chave: 'pix-e2e@teste.local', nomeRecebedor: 'Prumo G3', cidade: 'Sao Paulo' })
  expect(pix.status).toBe(200)

  const email = `dona-designer-${Date.now()}@teste.local`
  await registrarPelaUi(page, 'Dona Designer', email)
  const token = await tokenDaPagina(page)
  const habilitarDesigner = await api(page, admin, 'PUT', '/admin/comercial/planos/designer', { disponivel: true })
  expect(habilitarDesigner.status).toBe(200)
  const cobranca = await api(page, token, 'POST', '/me/assinatura/pagamentos', { planoId: 'designer', aceitouAssinatura: true })
  expect(cobranca.status).toBe(200)
  expect(cobranca.json!.brCode.payload).toContain('br.gov.bcb.pix')
  const pagamentoId = cobranca.json!.pagamento.id as string
  // Fluxo semiautomático real: a dona informa o Pix e só então a administração confere.
  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const pagamentos = page.getByRole('region', { name: 'Administrador' })
  await pagamentos.getByRole('tab', { name: 'Pagamentos' }).click()
  await expect(pagamentos.getByLabel('Situação')).toHaveValue('')
  const cobrancaVisivel = pagamentos.locator('details.comercial__pagamento').filter({ hasText: email })
  await cobrancaVisivel.locator('summary').click()
  await expect(cobrancaVisivel.getByText('Aguardando aviso', { exact: true })).toBeVisible()
  await expect(cobrancaVisivel.getByRole('button', { name: 'Confirmar recebimento' })).toHaveCount(0)
  const contextoDona = await browser.newContext()
  const telaDona = await contextoDona.newPage()
  await telaDona.goto('/')
  await telaDona.getByLabel('E-mail').fill(email)
  await telaDona.getByLabel('Senha').fill('senha-segura-123')
  await telaDona.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(telaDona.locator('.site-editor')).toBeVisible({ timeout: 20000 })
  const contaDona = await abrirMinhaConta(telaDona)
  await contaDona.getByText('Minha assinatura', { exact: true }).click()
  await expect(contaDona.getByRole('button', { name: 'Informar que paguei' })).toBeVisible()
  await contaDona.getByLabel('Nome de quem fez o Pix').fill('Dona Designer')
  const aviso = telaDona.waitForResponse(r => r.url().endsWith('/'+pagamentoId+'/informar') && r.request().method()==='POST')
  await contaDona.getByRole('button', { name: 'Informar que paguei' }).click()
  expect((await aviso).status()).toBe(200)
  await expect(contaDona.getByText('Pagamento informado. Aguarde a conferência da administradora.')).toBeVisible()
  await contextoDona.close()
  await expect(cobrancaVisivel.getByRole('button', { name: 'Confirmar recebimento' })).toBeVisible({ timeout: 25_000 })
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await pagamentos.locator('.comercial__corpo').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }
  page.once('dialog', dialogo => { void dialogo.accept('E2E-' + Date.now()) })
  await cobrancaVisivel.getByRole('button', { name: 'Confirmar recebimento' }).click()
  await expect(cobrancaVisivel.getByText('Confirmado', { exact: true })).toBeVisible()
  await pagamentos.getByRole('tab', { name: 'Planos' }).click()
  const plano = pagamentos.locator('form[data-plano="designer"]')
  await plano.getByText('Editar plano', { exact: true }).click()
  const design = plano.getByLabel('Solicitar criação e design pela equipe')
  await expect(design).toBeChecked()
  await design.uncheck()
  await plano.getByRole('button', { name: 'Salvar plano' }).click()
  await expect(plano.getByRole('status')).toHaveText('Plano salvo.')
  expect((await api(page, token, 'GET', '/me/servicos')).json!.designDisponivel).toBe(false)
  await design.check()
  await plano.getByRole('button', { name: 'Salvar plano' }).click()
  await expect.poll(async () => (await api(page, token, 'GET', '/me/servicos')).json!.designDisponivel).toBe(true)
  await page.goto('/')
  await page.evaluate((valor) => sessionStorage.setItem('portfolio_access_token', valor), token!)
  await page.reload()
  const assinatura = await api(page, token, 'GET', '/me/assinatura')
  expect(assinatura.json!.situacao).toBe('ativa')
  expect(assinatura.json!.acesso.origem).toBe('assinatura')

  // Dona pede design pela UI (plano designer inclui criação).
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  const painel = await abrirMinhaConta(page)
  await painel.getByText('Solicitações de serviço', { exact: true }).click()
  await painel.getByLabel('Tipo de serviço').selectOption('design')
  await painel.getByLabel('Descreva o que precisa').fill('Criar a identidade visual da minha padaria com fotos dos pães.')
  await painel.getByRole('button', { name: 'Solicitar serviço' }).click()
  await expect(painel.getByText('Solicitação enviada. A administração foi avisada e responde por aqui.')).toBeVisible()
  await capturar(page, 'conta-servicos-escuro')

  // Administração responde na aba Serviços do Comercial.
  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const comercial = page.getByRole('region', { name: 'Administrador' })
  await comercial.getByRole('tab', { name: 'Serviços' }).click()
  const linha = comercial.locator('details.comercial__cliente').filter({ hasText: 'Dona Designer' }).first()
  await linha.locator('summary').click()
  await linha.getByLabel('Status').selectOption('em_andamento')
  await linha.getByLabel('Resposta para a cliente').fill('Começamos hoje; entregamos até sexta.')
  await linha.getByRole('button', { name: 'Responder' }).click()
  await expect(linha.getByText('Em andamento', { exact: true })).toBeVisible()
  await capturar(page, 'comercial-servicos-escuro')

  // A dona vê a resposta ao voltar.
  await page.goto('/')
  await page.evaluate((valor) => sessionStorage.setItem('portfolio_access_token', valor), token!)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  const painelDona = await abrirMinhaConta(page)
  await painelDona.getByText('Solicitações de serviço', { exact: true }).click()
  await expect(painelDona.getByText(/Resposta da administração: Começamos hoje/)).toBeVisible()
})

test('Comercial: aba Autorizações permite editar só o site autorizado, com evidências claro/escuro/mobile', async ({ page }) => {
  // Dona nova concede autorização via API; a administração usa pela UI.
  const email = `dona-autorizada-${Date.now()}@teste.local`
  const registro = await api(page, null, 'POST', '/auth/register', { nome: 'Dona Autorizada', email, password: 'senha-segura-123' })
  expect(registro.status).toBeLessThan(300)
  const verificacao = await api(page, null, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  expect(verificacao.status).toBeLessThan(300)
  const entrada = await api(page, null, 'POST', '/auth/login', { email, password: 'senha-segura-123' })
  const tokenDona = entrada.json!.accessToken as string
  const portfolio = await api(page, tokenDona, 'GET', '/me/sites/rascunho')
  const endereco = portfolio.json!.endereco as string
  const prazoEm = new Date(Date.now() + 7 * 86_400_000).toISOString()
  const grant = await api(page, tokenDona, 'POST', '/me/autorizacoes', { prazoEm, endereco })
  expect(grant.status).toBe(201)

  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const comercial = page.getByRole('region', { name: 'Administrador' })
  await comercial.getByRole('tab', { name: 'Sites' }).click()
  const linha = comercial.getByRole('region', { name: 'Autorizações de edição' }).locator('details.comercial__cliente').filter({ hasText: 'Dona Autorizada' }).first()
  await expect(linha.getByText('Ativa', { exact: true })).toBeVisible()
  await linha.locator('summary').click()
  await linha.getByRole('button', { name: 'Carregar conteúdo do site' }).click()
  await expect(linha.getByText(/Revisão \d+/)).toBeVisible()
  await linha.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(linha.getByText(/Rascunho salvo\. A dona foi avisada/)).toBeVisible()
  await capturar(page, 'comercial-autorizacoes-escuro')

  // A edição administrativa ficou auditada e o conteúdo chegou na conta da dona.
  const admin = await tokenAdmin(page)
  const auditoria = await api(page, admin, 'GET', '/admin/comercial/auditoria')
  expect((auditoria.json as unknown as Array<{ acao: string }>).some((evento) => evento.acao === 'edicao_administrativa')).toBe(true)
  const siteDona = await api(page, tokenDona, 'GET', '/me/sites/rascunho')
  expect(siteDona.status).toBe(200)

  await aplicarTema(page, 'claro')
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const comercialClaro = page.getByRole('region', { name: 'Administrador' })
  await comercialClaro.getByRole('tab', { name: 'Sites' }).click()
  await capturar(page, 'comercial-autorizacoes-claro')
  await comercialClaro.getByRole('tab', { name: 'Planos' }).click()
  await capturar(page, 'comercial-planos-claro')
  await page.setViewportSize({ width: 390, height: 844 })
  await capturar(page, 'comercial-planos-mobile-claro')
  await page.setViewportSize({ width: 1440, height: 900 })
  await aplicarTema(page, 'escuro')
})

test('suspensão manual: visitante vê página neutra sem dados financeiros e o conteúdo é preservado', async ({ page, browser }) => {
  test.skip(process.env.E2E_COM_ASSINATURA !== '1', 'Precisa do servidor com a regra real de publicação: rode com E2E_COM_ASSINATURA=1.')
  // Cada teste é autossuficiente: o Playwright reinicia o worker após falha e o estado de módulo não sobrevive.
  const email = `dona-suspensa-${Date.now()}@teste.local`
  await registrarPelaUi(page, 'Dona Suspensa', email)
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  const tokenDona = await tokenDaPagina(page)
  const portfolio = await api(page, tokenDona, 'GET', '/me/sites/rascunho')
  const endereco = portfolio.json!.endereco as string
  const me = await api(page, tokenDona, 'GET', '/auth/me')
  const usuarioId = me.json!.id as string

  const admin = await tokenAdmin(page)
  const suspensao = await api(page, admin, 'POST', `/admin/comercial/clientes/${usuarioId}/suspender`, { justificativa: 'Suspensão de teste e2e.' })
  expect(suspensao.status).toBe(200)

  const { pagina: publica, contexto } = await visitante(browser, `/p/${endereco}`)
  await expect(publica.getByText('Este site está temporariamente indisponível.')).toBeVisible({ timeout: 20_000 })
  const texto = await publica.locator('body').innerText()
  expect(texto).not.toContain('R$')
  expect(texto).not.toContain('Pix')
  await capturar(publica, 'site-suspenso-neutro')
  await contexto.close()

  // Nada foi apagado: a dona continua com o rascunho e o endereço.
  const rascunho = await api(page, tokenDona, 'GET', '/me/sites/rascunho')
  expect(rascunho.status).toBe(200)
  expect(rascunho.json!.endereco).toBe(endereco)

  const reativacao = await api(page, admin, 'POST', `/admin/comercial/clientes/${usuarioId}/reativar`, { justificativa: 'Fim do teste e2e.' })
  expect(reativacao.status).toBe(200)
  const { pagina: deVolta, contexto: contexto2 } = await visitante(browser, `/p/${endereco}`)
  await expect(deVolta.frameLocator('iframe.prototype-frame').locator('.site-renderer')).toBeVisible({ timeout: 20_000 })
  await contexto2.close()
})

test('beneficios comerciais: editar, validar, visualizar e publicar a oferta', async ({ page, browser }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Teste de alteração de plano somente no servidor local.')
  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const comercial = page.getByRole('region', { name: 'Administrador' })
  await comercial.getByRole('tab', { name: 'Planos' }).click()
  const plano = comercial.locator('form[data-plano="essencial"]')
  await plano.getByRole('button', { name: 'Editar plano' }).click()
  const campo = plano.getByRole('textbox', { name: /Benefícios exibidos/ })
  const original = await campo.inputValue()
  const novo = 'Hospedagem incluída\nSuporte prioritário de teste'
  const salvar = plano.getByRole('button', { name: 'Salvar plano' })
  const token = await tokenAdmin(page)
  try {
    await campo.fill('Teste\nTeste')
    await expect(salvar).toBeDisabled()
    await campo.fill(novo)
    await expect(salvar).toBeEnabled()
    await plano.getByText('Prévia da oferta', { exact: true }).click()
    await expect(plano.locator('.planos-admin__oferta')).toContainText('Suporte prioritário de teste')
    await salvar.click()
    await expect(plano.getByRole('status')).toHaveText('Plano salvo.')
    const { pagina, contexto } = await visitante(browser, '/planos')
    try {
      await expect(pagina.getByText('Suporte prioritário de teste', { exact: true })).toBeVisible()
    } finally { await contexto.close() }
    await page.reload()
    await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
    await comercial.getByRole('tab', { name: 'Planos' }).click()
    await plano.getByRole('button', { name: 'Editar plano' }).click()
    await expect(campo).toHaveValue(novo)
  } finally {
    expect((await api(page, token, 'PUT', '/admin/comercial/planos/essencial', { servicosInclusos: original.split('\n').filter(Boolean) })).status).toBe(200)
  }
})

test('campanha comercial: configuracao, exibicao, permissoes e vigencia', async ({page,browser}) => {
  test.skip(Boolean(process.env.BASE_URL), 'Alterações comerciais apenas no servidor de teste local.')
  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button',{name:'Administrador',exact:true}).click()
  const central=page.getByRole('region',{name:'Administrador'})
  await central.getByRole('tab',{name:'Campanhas e avisos'}).click()
  const campanha=central.getByRole('region',{name:'Campanhas e avisos'})
  await campanha.getByLabel('Título',{exact:true}).fill('Campanha de teste G3')
  await campanha.getByLabel('Mensagem',{exact:true}).fill('Conheça os planos disponíveis.')
  await campanha.getByLabel('Minha assinatura (clientes)').check()
  await campanha.getByLabel('Ativar campanha').check()
  await campanha.getByRole('button',{name:'Salvar campanha'}).click()
  await expect(campanha.getByRole('status')).toHaveText('Campanha salva.')
  const token=await tokenAdmin(page)
  const publicada=await api(page,token,'GET','/admin/comercial/campanha')
  expect(publicada.status).toBe(200)
  const configuracao=publicada.json!.campanha
  const {pagina:publica,contexto}=await visitante(browser,'/planos')
  try {
    await expect(publica.getByRole('complementary',{name:'Campanha comercial'})).toContainText('Campanha de teste G3')
    expect((await api(publica,null,'GET','/admin/comercial/campanha')).status).toBe(401)
    await registrarPelaUi(publica,'Cliente Campanha',`campanha-${Date.now()}@teste.local`)
    const cliente=await tokenDaPagina(publica)
    expect((await api(publica,cliente,'PUT','/admin/comercial/campanha',configuracao)).status).toBe(403)
    const conta=await abrirMinhaConta(publica)
    await conta.getByText('Minha assinatura',{exact:true}).click()
    await expect(conta.getByRole('complementary',{name:'Aviso comercial'})).toContainText('Campanha de teste G3')
    await page.reload()
    await page.locator('.barra-conta').getByRole('button',{name:'Administrador',exact:true}).click()
    await central.getByRole('tab',{name:'Campanhas e avisos'}).click()
    await expect(campanha.getByLabel('Título',{exact:true})).toHaveValue('Campanha de teste G3')
    expect((await api(page,token,'PUT','/admin/comercial/campanha',{...configuracao,inicio:'2030-01-01T00:00:00Z',fim:'2029-01-01T00:00:00Z'})).status).toBe(400)
    expect((await api(page,token,'PUT','/admin/comercial/campanha',{...configuracao,inicio:new Date(Date.now()+86400000).toISOString()})).status).toBe(200)
    expect((await api(publica,null,'GET','/planos/campanha')).json!.campanha).toBeNull()
    expect((await api(page,token,'PUT','/admin/comercial/campanha',{...configuracao,fim:new Date(Date.now()-86400000).toISOString()})).status).toBe(200)
    expect((await api(publica,null,'GET','/planos/campanha')).json!.campanha).toBeNull()
  } finally {
    await contexto.close()
    await api(page,token,'PUT','/admin/comercial/campanha',{...configuracao,ativa:false})
  }
})

test('combo personalizado, vitrine e cupom: da administracao ao Pix',async({page,browser})=>{
  test.skip(Boolean(process.env.BASE_URL),'Alterações comerciais somente no servidor de teste local.')
  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button',{name:'Administrador',exact:true}).click()
  const central=page.getByRole('region',{name:'Administrador'})
  const admin=await tokenAdmin(page)
  expect((await api(page,admin,'PUT','/admin/comercial/pix',{chave:'pix-e2e@teste.local',nomeRecebedor:'Prumo G3',cidade:'Sao Paulo'})).status).toBe(200)
  await central.getByRole('tab',{name:'Planos'}).click()
  const gestao=central.getByRole('region',{name:'Gestão de planos'})
  await gestao.getByRole('button',{name:'+ Novo plano ou combo'}).click()
  await gestao.getByLabel('Nome da nova oferta').fill('Combo E2E')
  await gestao.getByLabel('Usar como base').selectOption('essencial')
  await gestao.getByRole('button',{name:'Criar rascunho'}).click()
  const combo=gestao.getByRole('form',{name:'Plano Combo E2E'})
  await expect(combo.getByLabel('Disponível para contratação')).not.toBeChecked()
  await combo.getByLabel('Nome',{exact:true}).fill('Combo E2E')
  await combo.getByLabel('Valor mensal (R$)').fill('39.90')
  await combo.getByLabel('Destaque da oferta').fill('Pacote especial')
  await combo.getByLabel('Posição na vitrine').fill('1')
  await combo.getByLabel('Texto do botão').fill('Conhecer combo')
  await combo.getByLabel('Disponível para contratação').check()
  await combo.getByRole('button',{name:'Salvar plano'}).click()
  await expect(combo.getByRole('status')).toHaveText('Plano salvo.')
  const comboId=await combo.getAttribute('data-plano')
  const {pagina:publica,contexto}=await visitante(browser,'/planos')
  try{
    const oferta=publica.locator('.institucional__plano').first()
    await expect(oferta).toContainText('Combo E2E')
    await expect(oferta.getByText('Pacote especial')).toBeVisible()
    await expect(oferta.getByRole('link',{name:'Conhecer combo'})).toBeVisible()
    await central.getByRole('tab',{name:'Cupons'}).click()
    const cupons=central.getByRole('region',{name:'Gestão de cupons'})
    await cupons.getByRole('button',{name:'+ Novo cupom'}).click()
    await cupons.getByLabel('Código',{exact:true}).fill('COMBO30')
    await cupons.getByLabel('Desconto em %').fill('30')
    await cupons.getByLabel('Plano elegível').selectOption(comboId!)
    await cupons.getByLabel('Ativar cupom').check()
    await cupons.getByRole('button',{name:'Salvar cupom'}).click()
    await expect(cupons.getByRole('status')).toHaveText('Cupom salvo.')
    await registrarPelaUi(publica,'Cliente Combo',`combo-${Date.now()}@teste.local`)
    const conta=await abrirMinhaConta(publica)
    await conta.getByText('Minha assinatura',{exact:true}).click()
    await conta.getByLabel('Plano',{exact:true}).selectOption(comboId!)
    await conta.getByLabel('Cupom de desconto').fill('COMBO30')
    await conta.getByRole('button',{name:'Aplicar cupom'}).click()
    await expect(conta.locator('.campo-cupom__resumo')).toContainText('27,93')
    await conta.getByRole('checkbox',{name:/Li e aceito/}).check()
    await conta.getByRole('button',{name:/Contratar Combo E2E/}).click()
    await expect(conta.getByText('Solicitação criada.',{exact:false})).toBeVisible()
    const token=await tokenDaPagina(publica)
    const info=await api(publica,token,'GET','/me/assinatura')
    expect(info.json!.pagamentos[0].valorCentavos).toBe(2793)
    expect(info.json!.pagamentos[0].cupomCodigo).toBe('COMBO30')
    expect(info.json!.brCode.payload).toContain('27.93')
    await expect(conta.getByRole('list',{name:'Histórico de pagamentos'})).toContainText('COMBO30')
    await publica.screenshot({path:pastaEvidencias+'/checkout-combo-cupom.png'})
  }finally{
    await contexto.close()
    if(comboId)await api(page,admin,'PUT','/admin/comercial/planos/'+comboId,{disponivel:false})
  }
})

test('comunicacoes: mensagem de boas-vindas configurada pela administracao',async({page,browser})=>{
  test.skip(Boolean(process.env.BASE_URL),'Alterações comerciais somente no servidor de teste local.')
  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button',{name:'Administrador',exact:true}).click()
  const central=page.getByRole('region',{name:'Administrador'})
  const admin=await tokenAdmin(page)
  const anterior=(await api(page,admin,'GET','/admin/comercial/comunicacoes')).json
  await central.getByRole('tab',{name:'Comunicações'}).click()
  const regua=central.getByRole('region',{name:'Régua de comunicação'})
  await regua.getByLabel('Mostrar em Minha assinatura').check()
  await regua.getByLabel('Assunto / título').fill('Boas-vindas {{nome}}')
  await regua.getByLabel('Mensagem',{exact:true}).fill('Explore seu novo painel comercial.')
  await regua.getByRole('button',{name:'Salvar comunicações'}).click()
  await expect(regua.getByRole('status')).toHaveText('Comunicações salvas.')
  const {pagina:publica,contexto}=await visitante(browser,'/')
  try{
    await registrarPelaUi(publica,'Cliente Regua',`regua-${Date.now()}@teste.local`)
    const conta=await abrirMinhaConta(publica)
    await conta.getByText('Minha assinatura',{exact:true}).click()
    await expect(conta.getByText('Boas-vindas Cliente Regua',{exact:true})).toBeVisible()
    await expect(conta.getByText('Explore seu novo painel comercial.',{exact:true})).toBeVisible()
    await publica.screenshot({path:pastaEvidencias+'/comunicacao-boas-vindas.png'})
  }finally{await contexto.close();await api(page,admin,'PUT','/admin/comercial/comunicacoes',anterior)}
})


test('navegacao administrativa: indicadores coloridos em todas as abas nos dois temas', async ({page}) => {
  test.skip(Boolean(process.env.BASE_URL), 'Somente ambiente local de teste.')
  await entrarComoAdminPelaUi(page)
  for (const tema of ['escuro', 'claro'] as const) {
    await aplicarTema(page, tema)
    await page.locator('.barra-conta').getByRole('button', {name:'Administrador',exact:true}).click()
    const central = page.getByRole('region', {name:'Administrador'})
    const abas = central.getByRole('tablist').getByRole('tab')
    await expect(abas).toHaveCount(12)
    const cores = await abas.evaluateAll(elementos => elementos.map(el => ({
      id: el.getAttribute('data-aba'),
      cor: getComputedStyle(el,'::before').backgroundColor,
      tamanho: getComputedStyle(el,'::before').width,
    })))
    for (const item of cores) {
      expect(item.cor, String(item.id)).not.toBe('rgba(0, 0, 0, 0)')
      expect(item.tamanho).toBe('7px')
    }
    for (const id of ['desempenho','campanhas','cupons','comunicacoes']) {
      const aba = central.locator('button[role="tab"][data-aba="'+id+'"]')
      await aba.click()
      await expect(aba).toHaveAttribute('aria-selected','true')
      await expect(central.getByRole('tabpanel')).toHaveAttribute('data-aba',id)
      await expect(aba).toHaveCSS('border-bottom-color',cores.find(c => c.id === id)!.cor)
    }
    await capturar(page,'abas-coloridas-'+tema)
  }
})

test('checkout sem cupom: exige novo aceite quando o preco muda e respeita permissao de design', async ({page,browser}) => {
  test.skip(Boolean(process.env.BASE_URL),'Somente servidor de teste local.')
  const admin = await tokenAdmin(page)
  const planos = (await api(page,admin,'GET','/admin/comercial/planos')).json as unknown as Array<{id:string;nome:string;valorCentavos:number;designDisponivel?:boolean;servicosInclusos:string[]}>
  const original = planos.find(p=>p.id==='essencial')!
  expect(original).toBeTruthy()
  const {pagina:cliente,contexto} = await visitante(browser,'/planos')
  try {
    expect((await api(page,admin,'PUT','/admin/comercial/pix',{chave:'pix-e2e@teste.local',nomeRecebedor:'Prumo G3',cidade:'Sao Paulo'})).status).toBe(200)
    expect((await api(page,admin,'PUT','/admin/comercial/planos/essencial',{designDisponivel:true,servicosInclusos:['Identidade visual'],valorCentavos:1990})).status).toBe(200)
    await cliente.reload()
    const oferta = cliente.locator('.institucional__plano').filter({has:cliente.getByRole('heading',{name:original.nome,exact:true})})
    await expect(oferta.getByText(/Cria\u00e7\u00e3o inicial: /)).toBeVisible()
    await registrarPelaUi(cliente,'Cliente Preco',`preco-${Date.now()}@teste.local`)
    const conta = await abrirMinhaConta(cliente)
    await conta.getByText('Minha assinatura',{exact:true}).click()
    const aceite = conta.getByRole('checkbox',{name:/Li e aceito/})
    await expect(aceite).toBeVisible()
    await expect(conta.getByText(/Cria\u00e7\u00e3o inicial pela equipe G3/)).toBeVisible()
    await aceite.check()
    expect((await api(page,admin,'PUT','/admin/comercial/planos/essencial',{valorCentavos:2990,designDisponivel:false})).status).toBe(200)
    await conta.getByRole('button',{name:/Contratar/}).click()
    await expect(conta.getByText(/A oferta mudou/)).toBeVisible()
    await expect(aceite).not.toBeChecked()
    await expect(conta.getByRole('button',{name:/Contratar.*29,90/})).toBeDisabled()
    await expect(conta.getByText(/Cria\u00e7\u00e3o inicial pela equipe G3/)).toHaveCount(0)
    const token = await tokenDaPagina(cliente)
    expect((await api(cliente,token,'GET','/me/assinatura')).json!.pagamentos).toEqual([])
    await aceite.check()
    await conta.getByRole('button',{name:/Contratar.*29,90/}).click()
    await expect(conta.getByText(/Solicita\u00e7\u00e3o criada/)).toBeVisible()
    expect((await api(cliente,token,'GET','/me/assinatura')).json!.pagamentos[0].valorCentavos).toBe(2990)
  } finally {
    await contexto.close()
    await api(page,admin,'PUT','/admin/comercial/planos/essencial',{valorCentavos:original.valorCentavos,designDisponivel:original.designDisponivel??false,servicosInclusos:original.servicosInclusos})
  }
})


test('refinamento comercial: previa, filtros, variaveis e responsividade', async ({page}) => {
  test.skip(Boolean(process.env.BASE_URL), 'Somente ambiente descartavel.')
  await entrarComoAdminPelaUi(page)
  for (const tema of ['escuro','claro'] as const) {
    await aplicarTema(page,tema)
    await page.locator('.barra-conta').getByRole('button',{name:'Administrador',exact:true}).click()
    const central=page.getByRole('region',{name:'Administrador'})
    for (const largura of [1440,768,390]) {
      await page.setViewportSize({width:largura,height:900})
      for(const id of ['desempenho','campanhas','cupons','comunicacoes']){
        if(largura<=900) await central.getByRole('button',{name:'Abrir menu de seções'}).click()
        await central.locator('button[role="tab"][data-aba="'+id+'"]').click()
        const painel=central.getByRole('tabpanel')
        await expect(painel).toHaveAttribute('data-aba',id)
        if(id==='desempenho'){
          await expect(painel.locator('.des-metricas')).toBeVisible()
          await expect(painel.getByRole('combobox',{name:'Trocar site'})).toBeVisible()
        }
        if(id==='campanhas'){
          const titulo=painel.getByLabel('Título',{exact:true})
          await titulo.fill('Banner de revisão')
          await expect(painel.locator('[aria-label="Prévia da campanha"]')).toContainText('Banner de revisão')
        }
        if(id==='cupons'){
          await expect(painel.getByRole('button',{name:'+ Novo cupom'})).toBeEnabled()
          await painel.getByRole('searchbox',{name:'Buscar cupom'}).fill('NAO-EXISTE')
          await painel.getByRole('combobox',{name:'Filtrar situação'}).selectOption('Expirado')
          await painel.getByRole('button',{name:'+ Novo cupom'}).click()
          await expect(painel.getByRole('button',{name:'Salvar cupom'})).toBeVisible()
        }
        if(id==='comunicacoes'){
          await painel.getByLabel('Mensagem',{exact:true}).fill('Olá')
          await painel.getByRole('button',{name:'nome',exact:true}).click()
          await expect(painel.getByLabel('Mensagem',{exact:true})).toHaveValue('Olá {{nome}}')
          await expect(painel.locator('[aria-label="Prévia da comunicação"]')).toContainText('Olá Cliente G3')
          await painel.getByRole('button',{name:/Renovação próxima/}).click()
          await expect(painel.getByLabel(/Dias antes do vencimento/)).toBeVisible()
        }
        const dimensoes=await painel.evaluate(el=>({largura:el.clientWidth,conteudo:el.scrollWidth}))
        expect(dimensoes.conteudo,id+' '+tema+' '+largura).toBeLessThanOrEqual(dimensoes.largura+2)
        const fora=await painel.locator('input:not([type=checkbox]),select,textarea').evaluateAll(els=>els.filter(el=>{
          const r=el.getBoundingClientRect();return r.width>0&&(r.left<0||r.right>window.innerWidth+1)
        }).length)
        expect(fora,id+' '+tema+' '+largura).toBe(0)
        await capturar(page,'refinado-'+id+'-'+tema+'-'+largura)
      }
    }
    await page.setViewportSize({width:1440,height:900})
  }
})

test('navegacao responsiva dos modulos administrativos sem corte horizontal', async ({page}) => {
  test.skip(Boolean(process.env.BASE_URL), 'Somente ambiente descartavel.')
  await entrarComoAdminPelaUi(page)
  await page.locator('.barra-conta').getByRole('button',{name:'Administrador',exact:true}).click()
  const central=page.getByRole('region',{name:'Administrador'})
  for(const largura of [320,390,768,1024,1440]){
    await page.setViewportSize({width:largura,height:900})
    const menu=central.locator('.comercial__menu')
    const compacto=largura<=900
    if(compacto){
      await expect(menu).toBeVisible()
      await expect(menu).toHaveAttribute('aria-expanded','false')
      await expect(central.getByRole('tablist')).toHaveCount(0)
      await menu.click()
      await expect(menu).toHaveAttribute('aria-expanded','true')
    }else await expect(menu).toBeHidden()
    const abas=central.getByRole('tablist').getByRole('tab')
    await expect(abas).toHaveCount(12)
    if(largura<=900)expect(await abas.evaluateAll(els=>els.every(el=>el.getBoundingClientRect().height>=44))).toBe(true)
    expect(await abas.evaluateAll(els=>els.every(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.left>=-1&&r.right<=innerWidth+1}))).toBe(true)
    for(const id of ['visao-geral','usuarios','sites','desempenho','planos','campanhas','cupons','comunicacoes','pagamentos','servicos','infraestrutura','historico']){
      if(compacto && await menu.getAttribute('aria-expanded')==='false') await menu.click()
      await central.getByRole('tablist').locator('button[role="tab"][data-aba="'+id+'"]').click()
      if(compacto){
        await expect(menu).toHaveAttribute('aria-expanded','false')
        await expect(menu).toBeFocused()
        await expect(central.getByRole('tablist')).toHaveCount(0)
      }
      await expect(central.getByRole('tabpanel')).toHaveAttribute('data-aba',id)
      await expect(central.getByRole('tabpanel')).toHaveAttribute('aria-labelledby','comercial-aba-'+id)
      expect(await central.locator('[role=tab]').evaluateAll(els=>els.filter(el=>el.getAttribute('tabindex')==='0').length)).toBe(1)
      await expect(central.locator('[role=tab][data-aba="'+id+'"]')).toHaveAttribute('aria-selected','true')
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
    }
    if(compacto) await menu.click()
    await abas.last().focus()
    await page.keyboard.press('ArrowRight')
    await expect(abas.first()).toBeFocused()
    await expect(abas.first()).toHaveAttribute('aria-selected','true')
    await page.keyboard.press('End')
    await expect(abas.last()).toBeFocused()
    await expect(abas.last()).toHaveAttribute('aria-selected','true')
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowLeft')
    await expect(abas.last()).toBeFocused()
    if(compacto){
      await page.keyboard.press('Escape')
      await expect(menu).toHaveAttribute('aria-expanded','false')
      await expect(menu).toBeFocused()
      await expect(central.getByRole('tablist')).toHaveCount(0)
    }
  }
})
