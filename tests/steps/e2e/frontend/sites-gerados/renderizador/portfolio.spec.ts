import { expect, test, type Browser, type Page } from '@playwright/test'

// Texto escrito direto na prévia: clica, digita e tira o foco para confirmar.
async function escreverNaPrevia(campo: import('@playwright/test').Locator, texto: string) {
  await campo.click()
  await campo.fill(texto)
  await campo.evaluate((elemento) => (elemento as HTMLElement).blur())
}


// Fluxo completo pela tela. Roda local (playwright.config.ts sobe tudo) ou em outro ambiente com BASE_URL.
const emailDaAna = process.env.ADMIN_E2E_EMAIL ?? 'admin-e2e@teste.local'
const senhaDaAna = process.env.ADMIN_E2E_PASSWORD ?? 'senha-e2e-da-admin'

// Mantém a resolução desktop como base; os fluxos genéricos também verificam mobile.
test.use({ viewport: { width: 1440, height: 900 } })

// O protótipo da Ana e os sites públicos rodam em iframe; o editor genérico é React direto.
const quadro = (page: Page) => page.frameLocator('iframe.prototype-frame')

async function criarContaPelaTela(page: Page, nome: string, email: string, senha: string) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill(nome)
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
}

async function entrarPelaTela(page: Page, email: string, senha: string) {
  await page.goto('/')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

// O aviso da barra mostra o link que foi copiado.
async function linkMostrado(page: Page) {
  const aviso = page.locator('.barra-aviso')
  await expect(aviso).toContainText('http')
  return ((await aviso.innerText()).match(/https?:\/\/\S+/) ?? [''])[0]
}

async function abrirComoVisitante(browser: Browser, caminho: string) {
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 } })
  const pagina = await contexto.newPage()
  await pagina.goto(caminho)
  return pagina
}

test('quem acessa o site vê Entrar e Criar conta, não o portfólio de ninguém', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Prumo — início' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Crie. Personalize. Publique.' })).toBeVisible()
  await expect(page.getByText('Transforme suas ideias em páginas na internet, sem precisar programar.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Possibilidades de criação' })).toContainText('PortfóliosProdutosSoftwaresEmpresasProjetos')
  await expect(page.getByRole('tab', { name: 'Entrar' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Criar conta' })).toBeVisible()
  await expect(page.locator('iframe.prototype-frame')).toHaveCount(0)
})

test('senha inválida mostra erro e continua na tela inicial', async ({ page }) => {
  await entrarPelaTela(page, emailDaAna, 'senha-errada-123')
  await expect(page.getByRole('alert')).not.toBeEmpty()
  await expect(page.locator('iframe.prototype-frame')).toHaveCount(0)
})

test('o portfólio da Ana abre pelo link público com o mesmo renderizador dos demais sites, sem login', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Ver exemplos de sites' }).click()
  await expect(page).toHaveURL(/\/exemplos$/)
  await page.setViewportSize({ width: 1440, height: 900 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.exemplo-cartao').first().locator('.exemplo-previa iframe.pronta')).toHaveCount(1, { timeout: 20_000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  // O cartão da Ana abre pelo link público. Procura pelo endereço, não pela posição: a galeria põe primeiro
  // os sites da administradora mais recentes, e outro site dela pode ter sido publicado antes.
  const navegacao = page.waitForURL(/\/ana$/)
  await page.locator('a.exemplo-cartao[href$="/ana"]').click()
  await navegacao
  await expect(quadro(page).locator('.site-renderer')).toBeVisible({ timeout: 20_000 })
  await expect(quadro(page).locator('body')).toContainText('Ana Paula')
  await expect(quadro(page).locator('#portfolioLock')).toHaveCount(0)
})

test('a Ana entra, cai no editor com o portfólio publicado, vê Meus sites e consegue compartilhar', async ({ page, request, browser }) => {
  await entrarPelaTela(page, emailDaAna, senhaDaAna)

  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.site-renderer')).toContainText('Ana Paula')
  await expect(page.getByLabel('Seu portfólio')).toContainText('Publicado')
  // Também no site da Ana o botão Meus sites está disponível, para voltar de qualquer outro site.
  await expect(page.getByRole('button', { name: /Meus sites/ })).toBeVisible()

  // O que ela edita é exatamente o que está publicado.
  const login = await request.post('/api/v1/auth/login', { data: { email: emailDaAna, password: senhaDaAna } })
  const { accessToken } = await login.json()
  const proprio = await (await request.get('/api/v1/me/sites/rascunho', { headers: { Authorization: `Bearer ${accessToken}` } })).json()
  const publico = await (await request.get('/api/v1/sites/ana')).json()
  expect(proprio.endereco).toBe('ana')
  // A versão pública esconde de propósito o conhecimento privado do assistente; o resto é idêntico.
  const semPrivado = ({ assistant, prototypeState, ...resto }: Record<string, unknown>) => resto
  expect(semPrivado(proprio.conteudo)).toEqual(semPrivado(publico.conteudo))

  // Link de compartilhar: a Ana abre o próprio portfólio por ele.
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const link = await linkMostrado(page)
  expect(link).toMatch(/\/ana$/)
  const visitante = await abrirComoVisitante(browser, new URL(link).pathname)
  await expect(quadro(visitante).locator('body')).toContainText('Ana Paula')
})

test('conta comum cria, publica e compartilha um website genérico sem herdar dados da Ana', async ({ page, browser }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Este fluxo usa código de e-mail determinístico apenas no ambiente local de testes.')
  const email = `maria-${Date.now()}@teste.local`
  const senha = 'senha-segura-123'
  await criarContaPelaTela(page, 'Maria da Silva', email, senha)

  const editor = page.locator('.site-editor')
  await expect(editor).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel('Seu portfólio')).toContainText('Rascunho')
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  await expect(page.locator('.barra-aviso')).toContainText('Ainda não publicado')
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'branco')
  await expect(page.locator('.site-renderer__vazio')).toContainText('Este site está em branco.')
  await expect(editor.getByLabel('Cargo')).toHaveCount(0)
  await expect(editor.getByLabel('Profissão')).toHaveCount(0)
  await expect(page.getByText('Prumo QA')).toHaveCount(0)

  await escreverNaPrevia(page.locator('.site-renderer__marca > .site-editavel'), 'Açaí da Maria')
  await page.getByRole('button', { name: 'Configurações do site e páginas', exact: true }).click()
  const detalhes = page.getByRole('dialog', {name:'Configurações no site'}).locator('.detalhes--site')
  if (await detalhes.getAttribute('open') === null) await detalhes.locator(':scope > summary').click()
  const tipo = detalhes.locator('.grupo-do-site > summary').filter({hasText:'Tipo e segmento'})
  if (await tipo.locator('..').getAttribute('open') === null) await tipo.click()
  await editor.getByRole('combobox', { name: 'Tipo' }).selectOption('cardapio')
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'cardapio')
  await expect(page.getByRole('heading', { name: 'Tamanhos e adicionais' })).toBeVisible()
  await page.locator('.estrutura .nome').filter({ hasText: 'Combinações populares' }).click()
  await page.locator('.elementos .nome').filter({ hasText: 'Monte seu açaí' }).click()
  await page.getByText('Adicionar ou remover itens').click()
  await page.getByRole('textbox', { name: /^Itens/ }).fill('Açaí 500 ml | R$ 20,00 | Açaí com frutas')
  await expect(page.locator('.site-renderer')).toContainText('Açaí 500 ml')
  await page.getByRole('button', {name:'Fechar configurações',exact:true}).click()
  await expect(page.getByText('Ana Paula', { exact: false })).toHaveCount(0)
  await expect(page.locator('.agent-stage')).toHaveCount(0)

  await editor.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(editor.locator('.site-editor__mensagem')).toContainText('Alterações salvas e publicadas.')
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  await expect(page.getByLabel('Seu portfólio')).toContainText('Publicado')

  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const link = await linkMostrado(page)
  expect(link).toMatch(/\/maria-da-silva-/)

  // A versão pública usa o mesmo renderizador genérico da prévia.
  const visitante = await abrirComoVisitante(browser, new URL(link).pathname)
  const publicado = visitante.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(publicado).toHaveAttribute('data-tipo-site', 'cardapio', { timeout: 20_000 })
  await expect(publicado).toContainText('Açaí da Maria')
  await expect(publicado).toContainText('Açaí 500 ml')
  await expect(publicado).not.toContainText('Ana Paula')
  await expect(publicado).not.toContainText('Prumo QA')

  // Exemplos de sites mostra todo site publicado, a equipe primeiro; o site da Maria entra sem ela fazer nada.
  const enderecoDaMaria = new URL(link).pathname
  await visitante.goto('/exemplos')
  await expect(visitante.locator('.exemplo-cartao').first()).toBeVisible()
  await expect(visitante.locator(`.exemplo-cartao[href="${enderecoDaMaria}"]`)).toHaveCount(1)
  // Os sites da administradora aparecem primeiro, mas o cartão da Ana mostra o tipo real do site, não um rótulo de equipe.
  // Procura pelo endereço: outro site da administradora, publicado antes por outro teste, pode vir à frente na lista.
  const cartaoDaAna = visitante.locator('a.exemplo-cartao[href$="/ana"]')
  await expect(cartaoDaAna).not.toContainText('equipe')
  await expect(cartaoDaAna).toContainText('Portfólio')

  // Sair e entrar de novo: o editor devolve o que foi salvo.
  await page.getByRole('button', { name: 'Minha conta' }).click()
  await page.getByRole('button', { name: 'Sair', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Entrar' })).toBeVisible()
  await entrarPelaTela(page, email, senha)
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.site-renderer__marca > .site-editavel')).toHaveText('Açaí da Maria')
  await expect(page.locator('.site-renderer')).toContainText('Açaí 500 ml')
})

test('trocar de conta não exibe o perfil anterior enquanto o novo perfil carrega', async ({ page }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Este fluxo usa código de e-mail determinístico apenas no ambiente local de testes.')
  const instante = Date.now()
  const senha = 'senha-segura-123'
  await criarContaPelaTela(page, 'Conta Um', `conta-um-${instante}@teste.local`, senha)
  const editor = page.locator('.site-editor')
  await expect(editor).toBeVisible({ timeout: 20_000 })
  await escreverNaPrevia(page.locator('.site-renderer__marca > .site-editavel'), 'PERFIL RESIDUAL DA CONTA UM')
  await editor.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(editor.locator('.site-editor__mensagem')).toContainText('Alterações salvas e publicadas.')

  // Mesmo com a revogação remota lenta, o navegador deve apagar a sessão e voltar ao login na hora.
  await page.route('**/api/v1/auth/logout', async (rota) => {
    await new Promise((resolver) => setTimeout(resolver, 1_500))
    await rota.continue()
  })
  const revogacao = page.waitForResponse((resposta) => resposta.url().includes('/api/v1/auth/logout'))
  await page.getByRole('button', { name: 'Minha conta' }).click()
  await page.getByRole('button', { name: 'Sair', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Entrar' })).toBeVisible({ timeout: 1_000 })
  const chavesResiduais = await page.evaluate(() =>
    Object.keys(localStorage).filter(
      (chave) => chave.startsWith('ana_portfolio_') || chave.startsWith('ana-portfolio:'),
    ),
  )
  expect(chavesResiduais).toEqual([])
  await revogacao
  await page.unroute('**/api/v1/auth/logout')

  const leiturasPublicas: string[] = []
  page.on('request', (requisicao) => {
    if (requisicao.url().includes('/api/v1/sites/')) leiturasPublicas.push(requisicao.url())
  })
  await page.route('**/api/v1/me/sites/rascunho', async (rota) => {
    await new Promise((resolver) => setTimeout(resolver, 800))
    await rota.continue()
  })

  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Conta Dois')
  await page.getByLabel('E-mail').fill(`conta-dois-${instante}@teste.local`)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()

  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.site-renderer__marca > .site-editavel')).toHaveText('')
  await expect(page.locator('.site-renderer')).not.toContainText('PERFIL RESIDUAL DA CONTA UM')
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'branco')
  expect(leiturasPublicas).toEqual([])
})

const emailDaContaVazia = `conta-vazia-${Date.now()}@teste.local`
const senhaDaContaVazia = 'senha-segura-123'

// Os testes seguintes compartilham a mesma conta para evitar cadastros desnecessários.
test.describe.configure({ mode: 'serial' })

test('conta nova abre o editor vazio, sem mostrar o portfólio da Ana nem oscilar', async ({ page }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Este fluxo usa código de e-mail determinístico apenas no ambiente local de testes.')
  await criarContaPelaTela(page, 'Conta Vazia', emailDaContaVazia, senhaDaContaVazia)

  const editor = page.locator('.site-editor')
  await expect(editor).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'branco')
  await expect(page.locator('.site-renderer__vazio')).toContainText('Este site está em branco.')
  await expect(page.locator('.site-renderer__marca > .site-editavel')).toHaveText('')
  await expect(editor.getByLabel('Cargo')).toHaveCount(0)
  await expect(editor.getByLabel('Profissão')).toHaveCount(0)
  await expect(page.getByText('Ana Paula', { exact: false })).toHaveCount(0)
})

test('escolher um tipo monta a estrutura e permite editar o segmento', async ({ page }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Este fluxo depende de uma conta criada no teste local anterior.')
  await entrarPelaTela(page, emailDaContaVazia, senhaDaContaVazia)
  const editor = page.locator('.site-editor')
  await expect(editor).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.site-renderer__vazio')).toBeVisible()
  await page.getByRole('button', { name: 'Configurações do site e páginas', exact: true }).click()
  const detalhes = page.getByRole('dialog', {name:'Configurações no site'}).locator('.detalhes--site')
  if (await detalhes.getAttribute('open') === null) await detalhes.locator(':scope > summary').click()
  const tipo = detalhes.locator('.grupo-do-site > summary').filter({hasText:'Tipo e segmento'})
  if (await tipo.locator('..').getAttribute('open') === null) await tipo.click()
  await editor.getByRole('combobox', { name: 'Tipo' }).selectOption('cardapio')
  await editor.getByRole('combobox', { name: 'Segmento' }).selectOption('acai')
  await page.getByRole('button', {name:'Fechar configurações',exact:true}).click()
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'cardapio')
  await expect(page.locator('.site-renderer')).toContainText('Monte seu açaí')
  await expect(page.locator('.site-renderer')).toContainText('Tamanhos e adicionais')
  await expect(page.locator('.site-renderer')).not.toContainText('Competências')
  await expect(page.locator('.site-renderer')).not.toContainText('GitHub e projetos')
})

test('site de segmento publicado mantém conteúdo e responsividade', async ({ page, browser }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Este fluxo depende de uma conta criada no teste local anterior.')
  await entrarPelaTela(page, emailDaContaVazia, senhaDaContaVazia)
  const editor = page.locator('.site-editor')
  await expect(editor).toBeVisible({ timeout: 20_000 })
  await escreverNaPrevia(page.locator('.site-renderer__marca > .site-editavel'), 'Café Grão de Ouro')
  await page.getByRole('button', { name: 'Configurações do site e páginas', exact: true }).click()
  const detalhes = page.getByRole('dialog', {name:'Configurações no site'}).locator('.detalhes--site')
  if (await detalhes.getAttribute('open') === null) await detalhes.locator(':scope > summary').click()
  const tipo = detalhes.locator('.grupo-do-site > summary').filter({hasText:'Tipo e segmento'})
  if (await tipo.locator('..').getAttribute('open') === null) await tipo.click()
  await editor.getByRole('combobox', { name: 'Tipo' }).selectOption('cardapio')
  await editor.getByRole('combobox', { name: 'Segmento' }).selectOption('acai')
  await page.locator('.estrutura .nome').filter({ hasText: 'Combinações populares' }).click()
  await page.locator('.elementos .nome').filter({ hasText: 'Monte seu açaí' }).click()
  await page.getByText('Adicionar ou remover itens').click()
  await editor.getByRole('textbox', { name: /^Itens/ })
    .fill('Açaí 500 ml | R$ 22,00 | Açaí com banana')
  await expect(page.locator('.site-renderer')).toContainText('Açaí 500 ml')
  await page.getByRole('button', {name:'Fechar configurações',exact:true}).click()
  await editor.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(editor.locator('.site-editor__mensagem')).toContainText('Alterações salvas e publicadas.')
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  await expect(page.getByLabel('Seu portfólio')).toContainText('Publicado')
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const link = await linkMostrado(page)
  await page.getByRole('button', { name: 'Minha conta' }).click()
  await page.getByRole('button', { name: 'Sair', exact: true }).click()
  await entrarPelaTela(page, emailDaContaVazia, senhaDaContaVazia)
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.site-renderer__marca > .site-editavel')).toHaveText('Café Grão de Ouro')
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'cardapio')
  await expect(page.locator('.site-renderer')).toContainText('Açaí 500 ml')

  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(async () => {
    const dimensoes = await page.locator('html').evaluate((html) => ({
      documento: html.scrollWidth,
      disponivel: html.clientWidth,
    }))
    return dimensoes.documento <= dimensoes.disponivel
  }).toBe(true)
  await page.setViewportSize({ width: 1440, height: 900 })

  const visitante = await abrirComoVisitante(browser, new URL(link).pathname)
  const publicado = visitante.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(publicado).toHaveAttribute('data-tipo-site', 'cardapio', { timeout: 20_000 })
  await expect(publicado).toContainText('Café Grão de Ouro')
  await expect(publicado).toContainText('Açaí 500 ml')
  await expect(publicado).not.toContainText('Ana Paula')
  await expect(publicado).not.toContainText('analista de testes')
})

test('endereço que não existe mostra portfólio não encontrado', async ({ page }) => {
  await page.goto('/p/nao-existe-mesmo')
  await expect(page.getByRole('heading', { name: 'Portfólio não encontrado' })).toBeVisible()
})

test('conta comum cria um segundo site, alterna entre os dois e visita o publicado', async ({ page }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Este fluxo usa código de e-mail determinístico apenas no ambiente local de testes.')
  await criarContaPelaTela(page, 'Joana Sites', `joana-${Date.now()}@teste.local`, 'senha-segura-123')
  const editor = page.locator('.site-editor')
  await expect(editor).toBeVisible({ timeout: 20_000 })

  // Primeiro site: dá nome e publica.
  await escreverNaPrevia(page.locator('.site-renderer__marca > .site-editavel'), 'Engenharia e Desenvolvimento de Projetos Digitais')
  await editor.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(editor.locator('.site-editor__mensagem')).toContainText('Alterações salvas e publicadas.')

  // Segundo site: nasce em branco e como rascunho; o primeiro continua publicado.
  await page.getByRole('button', { name: /Meus sites/ }).click()
  const painel = page.getByRole('region', { name: 'Meus sites' })
  await expect(painel).toContainText('Engenharia e Desenvolvimento de Projetos Digitais')
  await painel.getByRole('button', { name: '+ Novo site' }).click()
  await expect(page.getByLabel('Seu portfólio')).toContainText('Rascunho')
  await expect(page.locator('.site-renderer__marca > .site-editavel')).not.toHaveText('Engenharia e Desenvolvimento de Projetos Digitais')
  await escreverNaPrevia(page.locator('.site-renderer__marca > .site-editavel'), 'Barbearia e Atendimento Profissional Especializado')
  await editor.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(editor.locator('.site-editor__mensagem')).toBeVisible()

  // A lista mostra os dois; só o publicado tem "Visitar"; voltar ao primeiro recarrega o conteúdo dele.
  await page.getByRole('button', { name: /Meus sites/ }).click()
  await expect(painel).toContainText('Engenharia e Desenvolvimento de Projetos Digitais')
  await expect(painel).toContainText('Barbearia e Atendimento Profissional Especializado')
  await expect(painel.getByRole('link', { name: 'Visitar' })).toHaveCount(1)
  // Nomes completos ocupam uma linha própria, inclusive quando precisam quebrar.
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(painel).toBeVisible()
    const medidas = await painel.locator('.barra-site').evaluateAll(linhas => linhas.map(linha => {
      const titulo = linha.querySelector<HTMLElement>('.barra-site-titulo')!
      const acoes = linha.querySelector<HTMLElement>('.barra-site-acoes')!
      const range = document.createRange()
      range.selectNodeContents(titulo)
      const area = titulo.getBoundingClientRect()
      return {
        nomeInteiro: [...range.getClientRects()].every(r => r.left >= area.left - 1 && r.right <= area.right + 1),
        acoesAbaixo: acoes.getBoundingClientRect().top >= area.bottom - 1,
        semRolagem: linha.scrollWidth <= linha.clientWidth + 1,
      }
    }))
    expect(medidas).toHaveLength(2)
    for (const item of medidas) expect(item).toEqual({ nomeInteiro: true, acoesAbaixo: true, semRolagem: true })
    expect(await painel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await painel.locator('li', { hasText: 'Engenharia e Desenvolvimento de Projetos Digitais' }).getByRole('button', { name: 'Editar' }).click()
  await expect(page.locator('.site-renderer__marca > .site-editavel')).toHaveText('Engenharia e Desenvolvimento de Projetos Digitais')
  await expect(page.getByLabel('Seu portfólio')).toContainText('Publicado')
})

test('exemplos: cada site publicado ganha o próprio quadrado e ocultar um tira só aquele', async ({ page, browser }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Este fluxo usa código de e-mail determinístico apenas no ambiente local de testes.')
  await criarContaPelaTela(page, 'Carla Dois Sites', `carla-${Date.now()}@teste.local`, 'senha-segura-123')
  const editor = page.locator('.site-editor')
  await expect(editor).toBeVisible({ timeout: 20_000 })
  await escreverNaPrevia(page.locator('.site-renderer__marca > .site-editavel'), 'Carla Um')
  await editor.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(editor.locator('.site-editor__mensagem')).toContainText('Alterações salvas e publicadas.')

  await page.getByRole('button', { name: /Meus sites/ }).click()
  await page.getByRole('region', { name: 'Meus sites' }).getByRole('button', { name: '+ Novo site' }).click()
  await escreverNaPrevia(page.locator('.site-renderer__marca > .site-editavel'), 'Carla Dois')
  await editor.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(editor.locator('.site-editor__mensagem')).toContainText('Alterações salvas e publicadas.')

  // Dois sites da mesma pessoa viram dois quadrados separados, sem carrossel nem setas.
  const visitante = await abrirComoVisitante(browser, '/exemplos')
  const quadrados = visitante.locator('.exemplos-lista li')
  await expect(quadrados.filter({ hasText: 'Carla Um' })).toHaveCount(1)
  await expect(quadrados.filter({ hasText: 'Carla Dois' })).toHaveCount(1)
  await expect(visitante.getByRole('button', { name: 'Próximo site' })).toHaveCount(0)
  await expect(visitante.getByRole('group', { name: 'Outros sites desta pessoa' })).toHaveCount(0)
  for (const quadrado of await quadrados.all()) await expect(quadrado.locator('a.exemplo-cartao')).toHaveCount(1)

  // Ocultar o site aberto (Carla Dois) tira só o quadrado dele; o outro continua.
  await page.getByRole('button', { name: /Meus sites/ }).click()
  await page.getByLabel('Publicar em exemplos de sites').uncheck()
  await page.getByRole('button', { name: /Meus sites/ }).click()
  await visitante.goto('/exemplos')
  await expect(quadrados.filter({ hasText: 'Carla Um' })).toHaveCount(1)
  await expect(quadrados.filter({ hasText: 'Carla Dois' })).toHaveCount(0)
})

test('compartilhar copia nome clicavel e alternativa em texto', async ({ page }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Somente ambiente local.')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await entrarPelaTela(page, emailDaAna, senhaDaAna)
  await expect(page.locator('.site-editor')).toBeVisible({timeout: 20000})
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const link = await linkMostrado(page)
  const dados = await page.evaluate(async () => {
    const itens = await navigator.clipboard.read()
    const item = itens.find(i => i.types.includes('text/html'))!
    const html = await (await item.getType('text/html')).text()
    const a = new DOMParser().parseFromString(html, 'text/html').querySelector('a')
    return { href: a?.href, titulo: a?.textContent, texto: await navigator.clipboard.readText() }
  })
  expect(dados.href).toBe(link)
  expect(dados.titulo).toContain('Ana')
  expect(dados.texto).toContain(link)
})
