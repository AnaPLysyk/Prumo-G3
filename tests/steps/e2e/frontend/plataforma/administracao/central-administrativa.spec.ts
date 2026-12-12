import { expect, test, type Page } from '@playwright/test'

// Central administrativa no servidor real (memória, sem rede externa): a administradora encontra uma conta,
// bloqueia, desbloqueia e remove pela interface, e consulta planos, sites e infraestrutura.
// Evidências visuais em test-results/central-administrativa/ (escuro, claro e celular).

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(120_000)

const EMAIL_ADMIN = 'admin-e2e@teste.local'
const SENHA_ADMIN = 'senha-e2e-da-admin'
const pasta = 'test-results/central-administrativa'

async function api(page: Page, token: string | null, metodo: string, caminho: string, corpo?: unknown) {
  if (!page.url().startsWith('http')) await page.goto('/')
  return page.evaluate(async ({ token, metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    const texto = await resposta.text()
    let json: unknown = null
    try { json = JSON.parse(texto) } catch { /* 204 */ }
    return { status: resposta.status, json: json as Record<string, any> | null }
  }, { token, metodo, caminho, corpo })
}

async function criarConta(page: Page, nome: string, email: string) {
  await api(page, null, 'POST', '/auth/register', { nome, email, password: 'senha-segura-123' })
  const verificada = await api(page, null, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  expect(verificada.status).toBe(200)
  return verificada.json!.accessToken as string
}

async function entrarComoAdmin(page: Page) {
  await page.goto('/')
  await page.evaluate(() => { sessionStorage.removeItem('portfolio_access_token'); localStorage.removeItem('prumo_sessao') })
  await page.reload()
  await page.getByLabel('E-mail').fill(EMAIL_ADMIN)
  await page.getByLabel('Senha').fill(SENHA_ADMIN)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true })).toBeVisible({ timeout: 20_000 })
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  return page.getByRole('region', { name: 'Administrador' })
}

test('a administradora encontra, bloqueia, desbloqueia e remove uma conta pela central', async ({ page }) => {
  const sufixo = Date.now()
  const email = `maria.central.${sufixo}@teste.local`
  const tokenDaConta = await criarConta(page, 'Maria Central', email)
  const central = await entrarComoAdmin(page)

  await central.getByRole('tab', { name: 'Usuários' }).click()
  await central.getByLabel('Buscar por nome ou e-mail').fill(`maria.central.${sufixo}`)
  const linha = central.locator('details.comercial__cliente').filter({ hasText: email })
  await expect(linha).toHaveCount(1)
  await expect(linha.getByText('Conta ativa')).toBeVisible()
  await linha.locator('summary').click()
  await expect(linha.getByText(/Cadastro em/)).toBeVisible()
  await expect(linha.getByRole('heading', { name: 'Sites da conta' })).toBeVisible()
  await page.setViewportSize({width:1360,height:636})
  const usuarios=central.getByRole('region',{name:'Gestão de usuários'})
  const medidas=await usuarios.evaluate(el=>{
    const topo=el.querySelector('.usuarios-admin__topo')!,campo=el.querySelector('input[type=search]')!,acoes=el.querySelector('.usuarios-admin__gestao-acoes')!
    const selo=el.querySelector('.comercial__selo--conta-ativo')!
    return {topo:topo.getBoundingClientRect().height,campo:campo.getBoundingClientRect().height,colunas:getComputedStyle(acoes).gridTemplateColumns.split(' ').length,fundo:getComputedStyle(selo).backgroundColor}
  })
  expect(medidas.topo).toBeLessThanOrEqual(55)
  expect(medidas.campo).toBeLessThanOrEqual(32)
  expect(medidas.colunas).toBe(3)
  expect(medidas.fundo).toBe('rgba(0, 0, 0, 0)')
  await page.screenshot({ path: `${pasta}/usuarios-escuro.png`, fullPage: true })
  await page.setViewportSize({width:390,height:844})
  expect(await central.locator('.comercial__corpo').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  await expect(linha.getByRole('button',{name:'Bloquear conta'})).toBeVisible()
  await page.setViewportSize({width:1360,height:636})

  // Bloquear exige justificativa; sem ela o botão fica desabilitado.
  const bloquear = linha.getByRole('button', { name: 'Bloquear conta' })
  await expect(bloquear).toBeDisabled()
  await linha.getByLabel('Justificativa (aparece no histórico)').fill('Teste de bloqueio pela central.')
  await bloquear.click()
  await expect(linha.getByRole('status').filter({ hasText: 'Conta bloqueada: sessões encerradas' })).toBeVisible()
  await expect(linha.getByText('Conta bloqueada', { exact: true }).first()).toBeVisible()
  // A sessão que a pessoa já tinha deixou de valer e ela não consegue entrar.
  expect((await api(page, tokenDaConta, 'GET', '/me/sites/rascunho')).status).toBe(401)
  expect((await api(page, null, 'POST', '/auth/login', { email, password: 'senha-segura-123' })).status).not.toBe(200)
  await expect(linha.getByText('Conta bloqueada', { exact: false }).first()).toBeVisible()
  await expect(linha.getByText('Histórico de ações administrativas')).toBeVisible()
  await expect(linha.getByText('Teste de bloqueio pela central.')).toBeVisible()

  await linha.getByLabel('Justificativa (aparece no histórico)').fill('Bloqueio revisado e encerrado.')
  await linha.getByRole('button', { name: 'Desbloquear conta' }).click()
  await expect(linha.getByRole('status').filter({ hasText: 'Conta desbloqueada' })).toBeVisible()
  expect((await api(page, null, 'POST', '/auth/login', { email, password: 'senha-segura-123' })).status).toBe(200)

  // Remoção: confirmação digitando o e-mail; a conta some da lista padrão e o login deixa de funcionar.
  await linha.getByLabel('Justificativa (aparece no histórico)').fill('Pedido de encerramento da conta.')
  await linha.getByRole('button', { name: 'Remover conta…' }).click()
  const confirmar = linha.getByRole('button', { name: 'Confirmar remoção' })
  await expect(confirmar).toBeDisabled()
  await linha.getByLabel(/Digite o e-mail da conta/).fill(email)
  await confirmar.click()
  await expect(central.locator('details.comercial__cliente').filter({ hasText: email })).toHaveCount(0)
  expect((await api(page, null, 'POST', '/auth/login', { email, password: 'senha-segura-123' })).status).not.toBe(200)
  await central.getByRole('combobox', { name: /^Conta/ }).selectOption('removido')
  await expect(central.locator('details.comercial__cliente').filter({ hasText: email }).getByText('Conta removida').first()).toBeVisible()
})

test('planos mostram quantos usuários têm, sites listam o proprietário e infraestrutura não finge saúde', async ({ page }) => {
  const sufixo = Date.now()
  const email = `site.central.${sufixo}@teste.local`
  await criarConta(page, 'Dono do Site', email)
  const central = await entrarComoAdmin(page)

  await central.getByRole('tab', { name: 'Visão geral' }).click()
  await expect(central.getByRole('list', { name: 'Indicadores' })).toBeVisible()
  await page.screenshot({ path: `${pasta}/visao-geral-escuro.png`, fullPage: true })
  await central.getByRole('tab', { name: 'Planos' }).click()
  await expect(central.getByRole('heading', { name: 'Gratuito' })).toBeVisible()
  await page.setViewportSize({width:1360,height:636})
  const planosAdmin=central.getByRole('region',{name:'Gestão de planos'})
  const linhas=planosAdmin.locator('form[data-plano]')
  expect(await linhas.count()).toBeGreaterThanOrEqual(5)
  await expect(planosAdmin.locator('.planos-admin__detalhe:visible')).toHaveCount(0)
  const medidas=await planosAdmin.evaluate(el=>{
    const linhas=[...el.querySelectorAll('.comercial__plano-topo')]
    return {alturas:linhas.map(l=>l.getBoundingClientRect().height),colunas:linhas.map(l=>[...l.children].map(c=>Math.round(c.getBoundingClientRect().left))),altura:el.getBoundingClientRect().height}
  })
  expect(Math.max(...medidas.alturas)).toBeLessThanOrEqual(65)
  for(const c of medidas.colunas)expect(c).toEqual(medidas.colunas[0])
  expect(medidas.altura).toBeLessThan(420)
  await linhas.first().getByRole('button',{name:'Editar plano'}).click()
  await expect(linhas.first().getByRole('list',{name:'O que o plano inclui'})).toBeVisible()
  await expect(linhas.first().getByLabel('Nome',{exact:true})).toBeVisible()
  await page.setViewportSize({width:390,height:844})
  expect(await central.locator('.comercial__corpo').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  await linhas.first().getByRole('button',{name:'Editar plano'}).click()
  await expect(planosAdmin.locator('.planos-admin__detalhe:visible')).toHaveCount(0)
  await page.setViewportSize({width:1360,height:636})
  await page.screenshot({ path: `${pasta}/planos-escuro.png`, fullPage: true })
  const gratuito = central.locator('form.comercial__plano').filter({ has: page.getByRole('heading', { name: 'Gratuito' }) })
  await expect(gratuito.getByText(/\d+ usuários? neste plano/)).toBeVisible()
  await gratuito.getByRole('button', { name: 'Ver usuários' }).click()
  await expect(central.getByRole('tab', { name: 'Usuários' })).toHaveAttribute('aria-selected', 'true')
  await expect(central.getByRole('combobox', { name: /^Plano/ })).toHaveValue('gratuito')

  await central.getByRole('tab', { name: 'Sites' }).click()
  await central.getByLabel('Buscar por site, endereço ou proprietário').fill(`site.central.${sufixo}`)
  const site = central.getByRole('list', { name: 'Sites da plataforma' }).locator('details.comercial__cliente')
  await expect(site).toHaveCount(1)
  await expect(site.getByText('Dono do Site')).toBeVisible()
  await expect(site.getByText('Rascunho')).toBeVisible()

  await central.getByRole('tab', { name: 'Infraestrutura' }).click()
  const estado = central.getByRole('list', { name: 'Estado da infraestrutura' })
  await expect(estado.locator('li').filter({ hasText: 'Aplicação (liveness)' }).locator('strong').filter({ hasText: 'Funcionando' })).toBeVisible()
  await expect(estado.locator('li').filter({ hasText: 'Pronta para atender' }).locator('strong').filter({ hasText: 'Funcionando' })).toBeVisible()
  await expect(estado.locator('li').filter({ hasText: 'Backups' }).locator('strong').filter({ hasText: 'Não verificado' })).toBeVisible()
  await expect(estado.locator('li').filter({ hasText: 'Último deploy' }).locator('strong').filter({ hasText: 'Não verificado' })).toBeVisible()
  await expect(estado.locator('li').filter({ hasText: 'Entrega real dos e-mails' }).locator('strong').filter({ hasText: 'Não verificado' })).toBeVisible()
  await page.screenshot({ path: `${pasta}/infraestrutura-escuro.png`, fullPage: true })
  await central.getByRole('button', { name: 'Infraestrutura editável' }).click()
  await expect(central.getByRole('heading', { name: 'Infraestrutura declarada' })).toBeVisible()
  await central.getByLabel('Observações gerais').fill('Infraestrutura validada pelo teste de interface.')
  await central.getByRole('button', { name: 'Salvar infraestrutura' }).click()
  await expect(central.getByText('Infraestrutura atualizada e registrada no histórico.')).toBeVisible()
  await central.getByRole('button', { name: 'Documentação técnica' }).click()
  const docs=central.getByRole('region',{name:'Documentação do código Prumo G3'})
  await expect(docs.getByRole('heading',{name:'Documentação do código',exact:true})).toHaveCount(0)
  await expect(docs.getByText('Manual de desenvolvimento · arquitetura, execução, regras e referência por arquivo.',{exact:true})).toHaveCount(0)
  await expect(docs.locator('.codigo-doc__inventario-total')).toContainText(/\d+ arquivos/)
  await expect(docs.getByText(/\d+ arquivos encontrados/)).toBeVisible({timeout:20000})
  await docs.getByRole('button',{name:'04 · Editor visual: conteúdo, aparência e camadas',exact:true}).click()
  const leitura=docs.getByRole('article',{name:'Explicação do código'})
  await expect(leitura.getByText(/atualizarSite mantém o histórico/)).toBeVisible()
  await docs.getByRole('button',{name:'10 · Banco, API e infraestrutura',exact:true}).click()
  await expect(leitura.getByText(/Homologação: https:\/\/g3-api-hml\.onrender\.com, branch dev/)).toBeVisible()
  await expect(leitura.getByText(/CI verde não comprova deploy concluído/)).toBeVisible()
  await expect(leitura.getByRole('heading',{name:/Dicionário de dados: como ler/})).toBeVisible()
  await expect(leitura.getByText(/Sites \(portfolios\): Um registro por site/)).toBeVisible()
  await expect(leitura.getByText(/Cobranças e pagamentos das contas \(pagamentos\)/)).toBeVisible()
  await expect(leitura.getByRole('button',{name:'backend/compartilhado/banco/migracoes/042-dicionario-de-dados.sql',exact:true})).toBeEnabled()
  await expect(leitura.getByRole('button',{name:'render.yaml',exact:true})).toBeEnabled()
  await docs.getByRole('button',{name:'07 · Rascunho, publicação e site público',exact:true}).click()
  await expect(leitura.getByText(/Só o rascunho autorizado retorna ao editor/)).toBeVisible()
  await expect(leitura.getByRole('button',{name:'backend/sites-gerados/publicacao/servico-usuario.ts',exact:true})).toBeEnabled()
  await docs.getByRole('button',{name:'04 · Editor visual: conteúdo, aparência e camadas',exact:true}).click()
  await leitura.getByRole('button',{name:'frontend/plataforma/editor/EditorDeSite.tsx',exact:true}).click()
  await expect(leitura.getByRole('heading',{name:'EditorDeSite.tsx',exact:true})).toBeVisible()
  await leitura.getByRole('searchbox',{name:'Filtrar declarações'}).fill('atualizarSite')
  await expect(leitura.locator('details summary').filter({hasText:'atualizarSite'})).toBeVisible()
  await leitura.locator('details summary').filter({hasText:'atualizarSite'}).click()
  await expect(leitura.getByText('Chamadas identificadas neste bloco',{exact:true})).toBeVisible()
  await docs.getByRole('searchbox',{name:'Buscar no código'}).fill('servico-assinaturas.ts')
  const arquivos=docs.getByRole('list',{name:'Arquivos do código'})
  await arquivos.getByRole('button',{name:/servico-assinaturas.ts/}).click()
  await expect(leitura.getByRole('heading',{name:'servico-assinaturas.ts',exact:true})).toBeVisible()
  await leitura.getByRole('searchbox',{name:'Filtrar declarações'}).fill('confirmarPagamento')
  await expect(leitura.locator('details summary').filter({hasText:'confirmarPagamento'})).toBeVisible()
  await page.screenshot({path:`${pasta}/documentacao-codigo-escuro.png`,fullPage:true})
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await central.locator('.comercial__corpo').evaluate((elemento) => elemento.scrollWidth - elemento.clientWidth)).toBeLessThanOrEqual(1)
  await page.setViewportSize({ width: 1440, height: 900 })
  await central.getByRole('button', { name: 'Swagger da API' }).click()
  await expect(central.getByTitle('Documentação Swagger da API')).toHaveAttribute('src', /\/docs$/)
  await central.getByRole('button', { name: 'Estado atual' }).click()

  await page.evaluate(() => localStorage.setItem('prumo-tema', 'claro'))
  await page.reload()
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const claro = page.getByRole('region', { name: 'Administrador' })
  await claro.getByRole('tab', { name: 'Usuários' }).click()
  await expect(claro.getByRole('search', { name: 'Filtrar usuários' })).toBeVisible()
  await page.screenshot({ path: `${pasta}/usuarios-claro.png`, fullPage: true })
  await claro.getByRole('tab', { name: 'Infraestrutura' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(claro.getByRole('list', { name: 'Estado da infraestrutura' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'sem rolagem horizontal no celular').toBe(true)
  await page.screenshot({ path: `${pasta}/infraestrutura-celular-claro.png`, fullPage: true })
  const menu = claro.getByRole('button', { name: 'Abrir menu de seções' })
  await menu.click()
  const barra = await page.locator('.barra-conta').boundingBox()
  const abas = await claro.getByRole('tablist').boundingBox()
  expect(barra).not.toBeNull()
  expect(abas).not.toBeNull()
  expect(barra!.y).toBeGreaterThanOrEqual(abas!.y + abas!.height)
  await claro.getByRole('button', { name: 'Fechar menu de seções' }).click()
  for (const nome of ['Usuários','Pagamentos','Planos','Usuários']) {
    await menu.click()
    const aba = claro.getByRole('tab', { name: nome })
    const id = await aba.getAttribute('id')
    expect(id).toBeTruthy()
    await aba.click()
    await expect(claro.locator('[id="'+id+'"]')).toHaveAttribute('aria-selected','true')
    await expect(menu).toHaveAttribute('aria-expanded','false')
    expect(await claro.locator('.comercial__corpo').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await page.screenshot({ path: `${pasta}/usuarios-celular-claro.png`, fullPage: true })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.evaluate(() => localStorage.setItem('prumo-tema', 'escuro'))
})


test('documentação ocupa a altura útil em notebook e reinicia a leitura ao trocar de capítulo',async({page})=>{
  await page.setViewportSize({width:1360,height:636})
  const central=await entrarComoAdmin(page)
  await central.getByRole('tab',{name:'Infraestrutura'}).click()
  await central.getByRole('button',{name:'Documentação técnica'}).click()
  const docs=central.getByRole('region',{name:'Documentação do código Prumo G3'})
  const leitura=docs.getByRole('article',{name:'Explicação do código'})
  const capitulo1=leitura.getByRole('heading',{name:'01 · Inicialização e arquitetura',exact:true})
  const navegacao=central.getByRole('navigation',{name:'Infraestrutura e documentação'})
  await expect(navegacao.getByRole('button')).toHaveCount(5)
  await expect(navegacao.getByRole('button',{name:'Documentação técnica'})).toHaveAttribute('aria-current','page')
  const faixa=await navegacao.evaluate(el=>({altura:el.getBoundingClientRect().height,bordas:[...el.querySelectorAll('button')].map(b=>getComputedStyle(b).borderTopWidth)}))
  expect(faixa.altura).toBeLessThanOrEqual(36)
  expect(faixa.bordas).toEqual(['0px','0px','0px','0px','0px'])
  await expect(docs.locator('.codigo-doc__topo')).toHaveCount(0)
  await expect(docs.getByText(/\d+ arquivos encontrados/)).toBeVisible()
  await expect(capitulo1).toBeInViewport()
  const medidas=await docs.evaluate(el=>{
    const grid=el.querySelector('.codigo-doc__layout')!.getBoundingClientRect()
    const corpo=el.closest('.comercial__corpo')!.getBoundingClientRect()
    return {altura:grid.height,restante:corpo.bottom-grid.bottom}
  })
  expect(medidas.altura).toBeGreaterThanOrEqual(250)
  expect(medidas.restante).toBeLessThanOrEqual(4)
  await leitura.evaluate(el=>el.scrollTop=el.scrollHeight)
  expect(await leitura.evaluate(el=>el.scrollTop)).toBeGreaterThan(0)
  await docs.getByRole('button',{name:'02 · Autenticação, sessão e autorização',exact:true}).click()
  await expect(leitura.getByRole('heading',{name:'02 · Autenticação, sessão e autorização',exact:true})).toBeInViewport()
  expect(await leitura.evaluate(el=>el.scrollTop)).toBe(0)
  await page.screenshot({path:`${pasta}/documentacao-notebook-1360x636.png`})
  // Janela baixa, equivalente a zoom elevado: rolagem do documento, sem faixa comprimida.
  await page.setViewportSize({width:1088,height:509})
  await docs.getByRole('button',{name:'01 · Inicialização e arquitetura',exact:true}).click()
  await expect(capitulo1).toBeInViewport()
  const curta=await docs.evaluate(el=>({
    altura:el.querySelector('.codigo-doc__layout')!.getBoundingClientRect().height,
    largura:el.closest('.comercial__corpo')!.scrollWidth-el.closest('.comercial__corpo')!.clientWidth
  }))
  expect(curta.altura).toBeGreaterThan(200)
  expect(await leitura.evaluate(el=>getComputedStyle(el).overflowY)).toBe('auto')
  expect(await central.locator('.comercial__corpo').evaluate(el=>getComputedStyle(el).overflowY)).toBe('hidden')
  expect(curta.largura).toBeLessThanOrEqual(1)
  await leitura.getByRole('button',{name:'backend/compartilhado/aplicacao.ts',exact:true}).click()
  await expect(leitura.getByRole('heading',{name:'aplicacao.ts',exact:true})).toBeInViewport()
  await page.setViewportSize({width:390,height:844})
  await docs.getByRole('button',{name:'03 · Documento do site e modelo de dados',exact:true}).click()
  await expect(leitura.getByRole('heading',{name:'03 · Documento do site e modelo de dados',exact:true})).toBeInViewport()
  expect(await central.locator('.comercial__corpo').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
})


test('histórico organiza ações, filtra e expande detalhes sem expor valores protegidos',async({page})=>{
  await page.setViewportSize({width:1088,height:509})
  const central=await entrarComoAdmin(page)
  await page.route('**/api/v1/admin/comercial/auditoria',r=>r.fulfill({json:[
    {id:'evento-qa-1',acao:'pagamento_recusado',alvo:'pagamento-qa',criadaEm:'2026-12-04T21:16:00Z',administradora:{id:'admin-qa',nome:'Admin QA',email:'admin@teste.local'},detalhes:{justificativa:'Cobrança de teste encerrada',usuarioId:'conta-qa',token:'valor-secreto-qa'}},
    {id:'evento-qa-2',acao:'site_transferido',alvo:'site-qa',criadaEm:'2026-12-04T21:15:00Z',alvoNome:'Projeto QA',detalhes:{origem:'origem@teste.local',destino:'destino@teste.local',enderecoAtual:'projeto-qa'}},
    {id:'evento-qa-3',acao:'plano_alterado',alvo:'plano-qa',criadaEm:'2026-12-03T10:00:00Z',detalhes:{antes:{valorCentavos:1000},depois:{valorCentavos:2000}}}
  ]}))
  await central.getByRole('tab',{name:'Histórico'}).click()
  const painel=central.getByRole('region',{name:'Registro de auditoria'})
  await expect(painel.getByRole('status')).toHaveText('3 registros encontrados')
  await expect(painel.locator('.historico__registro')).toHaveCount(3)
  const topo=painel.locator('.historico__topo')
  await expect(topo.getByRole('search')).toBeVisible()
  const medidas=await painel.evaluate(el=>{
    const topo=el.querySelector('.historico__topo')!,filtro=el.querySelector('input[type=search]')!,linha=el.querySelector('.historico__registro summary')!,corpo=el.closest('.comercial__corpo')!
    return {topo:topo.getBoundingClientRect().height,filtro:filtro.getBoundingClientRect().height,linha:linha.getBoundingClientRect().height,scroll:getComputedStyle(corpo).scrollbarColor,overflow:getComputedStyle(corpo).overflowY}
  })
  expect(medidas.topo).toBeLessThanOrEqual(70)
  expect(medidas.filtro).toBeLessThanOrEqual(32)
  expect(medidas.linha).toBeLessThanOrEqual(65)
  expect(medidas.scroll).not.toBe('auto')
  expect(medidas.overflow).toBe('auto')
  await page.setViewportSize({width:1360,height:636})
  expect(await topo.evaluate(el=>el.getBoundingClientRect().height)).toBeLessThanOrEqual(52)
  await page.screenshot({path:`${pasta}/historico-compacto.png`})
  await expect(painel.getByText('Cobrança de teste encerrada')).toBeHidden()
  await painel.getByLabel('Categoria',{exact:true}).selectOption('Pagamentos')
  await expect(painel.locator('.historico__registro')).toHaveCount(1)
  await painel.locator('summary').click()
  await expect(painel.getByText('Cobrança de teste encerrada')).toBeVisible()
  await expect(painel.getByText('Valor protegido',{exact:true})).toBeVisible()
  await expect(painel.getByText('valor-secreto-qa',{exact:true})).toHaveCount(0)
  await painel.getByRole('button',{name:'Limpar filtros'}).click()
  await painel.getByRole('searchbox').fill('Projeto QA')
  await expect(painel.locator('.historico__registro')).toHaveCount(1)
  await painel.locator('summary').click()
  await expect(painel.getByText('destino@teste.local',{exact:true})).toBeVisible()
  await painel.getByRole('button',{name:'Limpar filtros'}).click()
  await painel.getByLabel('Categoria',{exact:true}).selectOption('Planos')
  await painel.locator('summary').click()
  await expect(painel.getByText('Alterações registradas',{exact:true})).toBeVisible()
  await expect(painel.getByText(/R\$\s*20,00/)).toBeVisible()
  await page.setViewportSize({width:390,height:844})
  expect(await central.locator('.comercial__corpo').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  await page.screenshot({path:`${pasta}/historico-celular.png`})
})


test('pagamentos compactos e configuração separada de Pix e Asaas',async({page})=>{
 test.skip(!!process.env.BASE_URL,'Somente servidor local descartável')
 await page.setViewportSize({width:1360,height:636})
 const central=await entrarComoAdmin(page)
 await central.getByRole('tab',{name:'Pagamentos'}).click()
 const lista=central.getByRole('region',{name:'Gestão de pagamentos'})
 await expect(lista).toBeVisible()
 await expect(central.getByRole('form',{name:'Configuração Pix'})).toHaveCount(0)
 const medidas=await lista.evaluate(el=>{
  const barra=el.querySelector('.pagamentos__barra')!,botao=el.querySelector('.comercial__fluxo-pagamentos button')!,campo=el.querySelector('input[type=search]')!
  return {barra:barra.getBoundingClientRect().height,botao:botao.getBoundingClientRect().height,campo:campo.getBoundingClientRect().height,borda:getComputedStyle(botao).borderTopWidth}
 })
 expect(medidas.barra).toBeLessThanOrEqual(85)
 expect(medidas.botao).toBeLessThanOrEqual(36)
 expect(medidas.campo).toBeLessThanOrEqual(32)
 expect(medidas.borda).toBe('0px')
 await lista.getByRole('searchbox',{name:'Buscar pagamento'}).fill('QA sem resultado')
 await lista.getByRole('button',{name:'Configurar pagamentos'}).click()
 const config=central.getByRole('region',{name:'Configuração de pagamentos'})
 await expect(config).toBeVisible()
 await expect(lista).toBeHidden()
 const pix=config.getByRole('form',{name:'Configuração Pix'})
 await expect(pix.getByLabel('Nome do recebedor')).toBeVisible()
 const token=await page.evaluate(()=>sessionStorage.getItem('portfolio_access_token'))
 const antes=(await api(page,token,'GET','/admin/comercial/pix')).json
 await config.getByRole('button',{name:/Automático · Asaas/}).click()
 const asaas=config.getByRole('region',{name:'Configuração Asaas'})
 await expect(asaas.getByText('Implementação e homologação pendentes')).toBeVisible()
 await expect(asaas.getByRole('button',{name:'Ativar automático'})).toBeDisabled()
 const resposta=await api(page,token,'GET','/admin/comercial/modalidades-pagamento')
 expect(resposta.status).toBe(200)
 expect(resposta.json?.modalidadeAtiva).toBe('manual')
 expect(resposta.json?.asaas.integrado).toBe(false)
 await page.screenshot({path:`${pasta}/pagamentos-asaas.png`})
 await config.getByRole('button',{name:/Pix manual/}).click()
 await expect(pix.getByLabel('Nome do recebedor')).toHaveValue(antes?.nomeRecebedor??'')
 await config.getByRole('button',{name:'Voltar às cobranças'}).click()
 await expect(lista.getByRole('searchbox',{name:'Buscar pagamento'})).toHaveValue('QA sem resultado')
 await lista.getByRole('searchbox',{name:'Buscar pagamento'}).fill('')
 await page.screenshot({path:`${pasta}/pagamentos-compactos.png`})
 for(const width of [1088,768,390]){
  await page.setViewportSize({width,height:636})
  expect(await central.locator('.comercial__corpo').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  await lista.getByRole('button',{name:'Configurar pagamentos'}).click()
  await config.getByRole('button',{name:/Automático · Asaas/}).click()
  await expect(asaas.getByRole('button',{name:'Ativar automático'})).toBeDisabled()
  expect(await central.locator('.comercial__corpo').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  await config.getByRole('button',{name:'Voltar às cobranças'}).click()
 }
})


test('sites administrativos mantêm colunas alinhadas e filtros compactos',async({page})=>{
 test.skip(!!process.env.BASE_URL,'Somente ambiente local')
 await page.setViewportSize({width:1360,height:636})
 const central=await entrarComoAdmin(page)
 // Dados sintéticos: não consulta nem modifica sites reais.
 const base={tipo:'portfolio',planoId:'gratuito',criadoEm:'2026-12-04T12:00:00Z',atualizadoEm:'2026-12-04T12:00:00Z',suspensoPelaAdministracao:false,proprietario:{nome:'Pessoa QA',email:'qa@teste.local'}}
 const itens=[{...base,id:'qa1',nome:'Site publicado QA',endereco:'publicado-qa',publicado:true,disponibilidade:'no_ar'},{...base,id:'qa2',nome:'Rascunho QA',endereco:'rascunho-qa',publicado:false,disponibilidade:'rascunho'},{...base,id:'qa3',nome:'Site suspenso QA',endereco:'suspenso-qa',publicado:true,disponibilidade:'fora_do_ar',suspensoPelaAdministracao:true}]
 await page.route('**/api/v1/admin/sites*',async r=>{
  const u=new URL(r.request().url()),f=u.searchParams.get('publicacao'),b=(u.searchParams.get('busca')??'').toLowerCase()
  const dados=itens.filter(s=>(!f||(f==='publicado'?s.publicado:!s.publicado))&&(!b||JSON.stringify(s).toLowerCase().includes(b)))
  await r.fulfill({json:{itens:dados,total:dados.length,pagina:1,totalDePaginas:1}})
 })
 await central.getByRole('tab',{name:'Sites'}).click()
 const painel=central.getByRole('region',{name:'Gestão de sites'})
 const lista=painel.getByRole('list',{name:'Sites da plataforma'})
 await expect(lista.locator('summary')).toHaveCount(3)
 await expect(lista.getByRole('link',{name:'Visitar site público: Site publicado QA'})).toHaveAttribute('href','/publicado-qa')
 await expect(lista.getByRole('link')).toHaveCount(1)
 const medidas=await painel.evaluate(el=>{
  const linhas=[...el.querySelectorAll('.sites-admin__linha>summary')]
  return {topo:el.querySelector('.sites-admin__topo')!.getBoundingClientRect().height,campo:el.querySelector('input[type=search]')!.getBoundingClientRect().height,colunas:linhas.map(l=>[...l.children].map(c=>Math.round(c.getBoundingClientRect().left)))}
 })
 expect(medidas.topo).toBeLessThanOrEqual(52)
 expect(medidas.campo).toBeLessThanOrEqual(32)
 expect(medidas.colunas[1]).toEqual(medidas.colunas[0])
 expect(medidas.colunas[2]).toEqual(medidas.colunas[0])
 await painel.getByRole('combobox',{name:'Publicação'}).selectOption('rascunho')
 await expect(lista.locator('summary')).toHaveCount(1)
 await expect(lista.getByText('Rascunho QA')).toBeVisible()
 await painel.getByRole('button',{name:'Limpar filtros de sites'}).click()
 await expect(lista.locator('summary')).toHaveCount(3)
 await painel.getByRole('searchbox').fill('publicado-qa')
 await expect(lista.locator('summary')).toHaveCount(1)
 await painel.getByRole('button',{name:'Limpar filtros de sites'}).click()
 await expect(lista.locator('summary')).toHaveCount(3)
 await page.screenshot({path:`${pasta}/sites-compactos.png`})
 await page.setViewportSize({width:390,height:844})
 expect(await central.locator('.comercial__corpo').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
 await expect(lista.getByRole('link')).toBeVisible()
})


test('inventário compacto abre somente o componente selecionado e preserva os campos',async({page})=>{
 test.skip(!!process.env.BASE_URL,'Somente ambiente local descartável')
 await page.setViewportSize({width:1360,height:636})
 const central=await entrarComoAdmin(page)
 await central.getByRole('tab',{name:'Infraestrutura'}).click()
 await central.getByRole('button',{name:'Infraestrutura editável'}).click()
 const inventario=central.getByRole('region',{name:'Infraestrutura declarada'})
 const linhas=inventario.locator('details[data-componente]')
 await expect(linhas.first()).toBeVisible()
 expect(await linhas.count()).toBeGreaterThan(3)
 await expect(inventario.locator('details[open]')).toHaveCount(0)
 const primeira=linhas.first(),segunda=linhas.nth(1)
 await primeira.locator('summary').click()
 const provedor=primeira.getByLabel('Provedor ou solução')
 const original=await provedor.inputValue()
 await provedor.fill('Provedor QA')
 await segunda.locator('summary').click()
 await expect(inventario.locator('details[open]')).toHaveCount(1)
 await primeira.locator('summary').click()
 await expect(provedor).toHaveValue('Provedor QA')
 await provedor.fill(original)
 const quantidade=await linhas.count()
 await inventario.getByRole('button',{name:/Adicionar componente/}).click()
 await expect(linhas).toHaveCount(quantidade+1)
 const novo=linhas.last()
 await expect(novo).toHaveAttribute('open','')
 await novo.getByLabel('Componente',{exact:true}).fill('Componente QA')
 await novo.getByRole('button',{name:'Remover componente'}).click()
 await expect(linhas).toHaveCount(quantidade)
 await inventario.getByLabel('Observações gerais').fill('Inventário compacto QA')
 await inventario.getByRole('button',{name:'Salvar infraestrutura'}).click()
 await expect(inventario.getByRole('status')).toHaveText('Infraestrutura atualizada e registrada no histórico.')
 await page.screenshot({path:`${pasta}/infraestrutura-inventario-compacto.png`})
 await page.setViewportSize({width:390,height:844})
 expect(await central.locator('.comercial__corpo').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
 await linhas.first().locator('summary').click()
 await expect(linhas.first().getByLabel('Responsabilidade')).toBeVisible()
})

test('a administradora navega pela qualidade dos testes: árvore, filtros, código com linhas e rastreabilidade', async ({ page }) => {
  const central = await entrarComoAdmin(page)
  await central.getByRole('tab', { name: 'Infraestrutura' }).click()
  await central.getByRole('button', { name: 'Qualidade dos testes' }).click()
  const tela = central.getByRole('region', { name: 'Qualidade dos testes' })
  await expect(tela.getByText('Cobertura por módulo')).toBeVisible()

  // Filtro por tipo reduz a árvore; a busca global acha o cenário pelo texto de um passo.
  const arvore = tela.getByRole('navigation', { name: 'Árvore de testes' })
  await tela.getByLabel('Tipo de teste').selectOption('unitario')
  await tela.getByLabel('Buscar em features, cenários, passos e arquivos').fill('FEAT-PUB-03')
  await expect(arvore.getByRole('button', { name: /FEAT-PUB-03/ })).toBeVisible()
  await arvore.getByRole('button', { name: /FEAT-PUB-03/ }).click()

  // O código aparece com numeração de linhas e o Gherkin realçado; os arquivos relacionados levam ao teste.
  const codigo = tela.getByRole('region', { name: /Código de publicacao.feature/ })
  await expect(codigo.locator('.qt-numero').first()).toHaveText('1')
  await expect(codigo.locator('.qt-t-titulo').first()).toBeVisible()
  await page.screenshot({ path: `${pasta}/qualidade-dos-testes.png` })
  await tela.getByRole('tab', { name: 'Rastreabilidade' }).click()
  await expect(tela.getByRole('region', { name: 'Rastreabilidade' }).getByText('CT-PUB-003')).toBeVisible()
  await tela.getByRole('tab', { name: 'Detalhes' }).click()
  await expect(tela.getByText('Cenários (')).toBeVisible()

  // Sem rolagem lateral da central, também no celular.
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await central.locator('.comercial__corpo').evaluate((elemento) => elemento.scrollWidth - elemento.clientWidth)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: `${pasta}/qualidade-dos-testes-celular.png` })
})
