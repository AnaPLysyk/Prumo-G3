import { expect, test, type Page } from '@playwright/test'
import { criarSiteGunzelBarber } from '../../../../../../frontend/sites-gerados/modelos/modelo-gunzel-barber'
import { criarComponente } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'

// Texto escrito direto na prévia: clica, digita e tira o foco para confirmar.
async function escreverNaPrevia(campo: import('@playwright/test').Locator, texto: string) {
  await campo.click()
  await campo.fill(texto)
  await campo.evaluate((elemento) => (elemento as HTMLElement).blur())
}


type WebsiteFixture = {
  versao: 1
  nome: string
  tipo: string
  segmento: string
  paginas: Array<{
    id: string
    titulo: string
    slug: string
    secoes: Array<{
      id: string
      titulo: string
      visivel: boolean
      componentes: Array<{
        id: string
        tipo: string
        titulo: string
        texto: string
        link: string
        midia: string
        itens: string[]
        preco: string
        formato?: string
      }>
    }>
  }>
  aparencia: {
    tipoDeFundo: string
    corDeFundo: string
    imagemDeFundo: string
    posicaoDoFundo: 'centro' | 'topo' | 'base'
    ajusteDoFundo: 'cobrir' | 'conter'
    corSobreposta: string
    opacidadeSobreposta: number
    corDoTexto: string
    corDosTitulos: string
    corDeDestaque: string
    corDoBotao: string
    corDoLink: string
    corDaBorda: string
    corDoCard: string
    sombra: 'nenhuma' | 'suave' | 'forte'
    inicioDoDegrade: string
    fimDoDegrade: string
    fonte: string
    [campo: string]: unknown
    larguraMaxima: number
    espacamento: number
    colunasCelular: number
    colunasTablet: number
    colunasComputador: number
    raioDaBorda: number
    movimento: string
  }
}

function criarSiteEmBranco(): WebsiteFixture {
  return {
    versao: 1,
    nome: 'Site de teste',
    tipo: 'branco',
    segmento: '',
    paginas: [{ id: 'pagina-inicial', titulo: 'Início', slug: '/', secoes: [] }],
    aparencia: {
      tipoDeFundo: 'solido',
      corDeFundo: '#ffffff',
      imagemDeFundo: '',
      posicaoDoFundo: 'centro',
      ajusteDoFundo: 'cobrir',
      corSobreposta: '#000000',
      opacidadeSobreposta: 0,
      corDoTexto: '#3c4147',
      corDosTitulos: '#24282c',
      corDeDestaque: '#555b62',
      corDoBotao: '#555b62',
      corDoLink: '#555b62',
      corDaBorda: '#d8dfe2',
      corDoCard: '#ffffff',
      sombra: 'nenhuma',
      inicioDoDegrade: '#ffffff',
      fimDoDegrade: '#e9edf0',
      fonte: 'Inter, Arial, sans-serif',
      larguraMaxima: 1120,
      espacamento: 32,
      colunasCelular: 1,
      colunasTablet: 2,
      colunasComputador: 3,
      raioDaBorda: 16,
      movimento: 'suave',
    },
  }
}

function criarPortfolio(site = criarSiteEmBranco()) {
  return {
    endereco: 'site-teste',
    publicado: false,
    emExemplos: true,
    revisao: 1,
    conteudo: {
      website: site,
      profile: { name: '' },
      prototypeState: undefined,
    },
  }
}

async function adicionarElemento(page: Page, categoria: string, nome: string) {
  await page.getByRole('button', { name: '+ Elemento' }).click()
  const biblioteca = page.getByRole('group', { name: 'Biblioteca de elementos' })
  await biblioteca.getByRole('button', { name: categoria, exact: true }).click()
  await biblioteca.getByRole('button', { name: new RegExp(`${nome}$`) }).click()
}

async function abrirEstrutura(page: Page) {
  const dialogo = page.getByRole('dialog', { name: 'Configurações no site' })
  if (!await dialogo.isVisible()) await page.getByRole('button', { name: 'Configurações do site e páginas', exact: true }).click()
  await expect(dialogo).toBeVisible()
  return dialogo
}
async function abrirConfiguracoes(page: Page, grupo: string) {
  const dialogo = await abrirEstrutura(page)
  const detalhes = dialogo.locator('.detalhes--site')
  await expect(detalhes).toBeVisible()
  if (await detalhes.getAttribute('open') === null) await detalhes.locator(':scope > summary').click()
  const resumo = detalhes.locator('.grupo-do-site > summary').filter({hasText: grupo})
  if (await resumo.locator('..').getAttribute('open') === null) await resumo.click()
}
async function fecharConfiguracoes(page: Page) {
  const fechar = page.getByRole('button', {name:'Fechar configurações',exact:true})
  if (await fechar.isVisible()) await fechar.click()
}

const itemDaEstrutura = (page: Page, titulo: string) =>
  page.locator('.estrutura .nome').filter({ hasText: titulo })

async function abrirEditor(page: Page, initialSite = criarSiteEmBranco()) {
  let portfolio = criarPortfolio(initialSite)
  let ultimoConteudo: Record<string, unknown> | undefined
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(portfolio) })
      return
    }

    const body = JSON.parse(route.request().postData() || '{}') as {
      conteudo: Record<string, unknown>
      publicado: boolean
    }
    ultimoConteudo = body.conteudo
    portfolio = {
      ...portfolio,
      conteudo: body.conteudo,
      publicado: body.publicado,
      revisao: portfolio.revisao + 1,
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(portfolio) })
  })

  await page.route(/\/api\/v1\/me\/sites$/,r=>r.request().method()==='GET'?r.fulfill({json:[]}):r.fallback())
 await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Site de teste' })).toBeVisible()
  return {
    obterPortfolio: () => portfolio,
    obterUltimoConteudoSalvo: () => ultimoConteudo,
  }
}

test('biblioteca visual monta seções dos três estilos e permite editar o conteúdo pelo painel', async ({ page }) => {
  await abrirEditor(page)
  const painel = (await abrirEstrutura(page)).locator('.conteudo')
  const biblioteca = page.getByRole('group', { name: 'Biblioteca de elementos' })
  for (const [grupo, nome, estilo] of [
    ['Abertura', 'Perfil profissional', 'abertura-de-portfolio'],
    ['Comercial', 'Vitrine de produtos', 'vitrine-de-paineis'],
    ['Abertura', 'Abertura de loja', 'abertura-de-loja'],
  ]) {
    await painel.getByRole('button', { name: 'Modelos', exact: true }).click()
    await biblioteca.getByRole('button', { name: grupo, exact: true }).click()
    await biblioteca.getByRole('button', { name: new RegExp(nome) }).click()
    await expect(page.locator('.site-renderer [data-apresentacao="' + estilo + '"]')).toHaveCount(1)
    await painel.getByRole('list', { name: 'Elementos da seção' }).getByRole('button', { name: /^Título ·/ }).first().click()
    await page.getByRole('textbox', { name: 'Texto do título', exact: true }).fill('Minha seção ' + nome)
    await expect(page.locator('.site-renderer')).toContainText('Minha seção ' + nome)
    await page.locator('.propriedades__topo button').first().click()
  }
  await fecharConfiguracoes(page)
  await page.getByRole('button', { name: 'Aparência', exact: true }).click()
  await page.getByLabel('Seção para estilizar').selectOption({ label: 'Produtos' })
  const acabamento = page.locator('fieldset').filter({has:page.getByText('Acabamento da seção',{exact:true})})
  await expect(acabamento).toBeVisible()
  await acabamento.getByRole('button', { name: 'Vitrine de painéis',exact:true }).click()
  await page.screenshot({ path: 'test-results/evidencias/novo-painel-aparencia.png' })
  await page.getByRole('button', { name: 'Conteúdo', exact: true }).click()
  await page.screenshot({ path: 'test-results/evidencias/novo-painel-conteudo.png' })
})

test('CT01/CT04: Produto não herda campos profissionais e site em branco não inicia com seções', async ({ page }) => {
  await abrirEditor(page)
  await expect(page.locator('.site-renderer__secao')).toHaveCount(0)
  await expect(page.locator('.site-renderer__marca')).toContainText('Site de teste')
  await expect(page.locator('.site-renderer__vazio-inicial')).toHaveCount(0)
  await expect(page.locator('.agent-stage')).toHaveCount(0)
  await expect(page.getByLabel('Cargo')).toHaveCount(0)
  await expect(page.getByLabel('Profissão')).toHaveCount(0)
  await expect(page.getByLabel('Senioridade')).toHaveCount(0)

  await abrirConfiguracoes(page, 'Tipo e segmento')

  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('produto')
  await fecharConfiguracoes(page)
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'produto')
  await expect(page.getByRole('heading', { name: 'Benefícios', exact: true })).toBeVisible()
  await expect(page.getByLabel('Cargo')).toHaveCount(0)
  await expect(page.getByLabel('Empresa')).toHaveCount(0)
  await expect(page.getByText('Prumo QA')).toHaveCount(0)
  await expect(page.getByText('GitHub', { exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Desfazer', exact: true }).focus()
  await page.keyboard.press('Control+z')
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'branco')
  await page.keyboard.press('Control+Shift+z')
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'produto')
})

test('CT02: site institucional não renderiza repositórios ou conteúdo profissional herdado', async ({ page }) => {
  await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('institucional')
  await fecharConfiguracoes(page)

  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'institucional')
  await expect(page.getByRole('heading', { name: 'Quem somos', exact: true })).toBeVisible()
  await expect(page.getByText('Prumo QA')).toHaveCount(0)
  await expect(page.getByText('Prumo QA Lab')).toHaveCount(0)
  await expect(page.getByText('Testing Company')).toHaveCount(0)
  await expect(page.getByText('GitHub', { exact: true })).toHaveCount(0)
  await expect(page.locator('.agent-stage')).toHaveCount(0)
})

test('CT03: cardápio de açaí usa a paleta do segmento e permite produtos, preços, tamanhos e pedidos sem dados herdados', async ({ page }) => {
  const estado = await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('cardapio')
  await fecharConfiguracoes(page)

  await expect(page.locator('.site-renderer')).toHaveAttribute('data-tipo-site', 'cardapio')
  await expect(page.getByRole('heading', { name: 'Tamanhos e adicionais' })).toBeVisible()
  // Paleta sugerida para açaí: roxo #512476 nos botões, #8b44b6 como destaque.
  const estilo = await page.locator('.site-renderer').getAttribute('style')
  expect(estilo).toContain('--site-button: #512476')
  expect(estilo).toContain('--site-accent: #8b44b6')
  await expect(page.getByText('Prumo QA')).toHaveCount(0)
  await expect(page.locator('.agent-stage')).toHaveCount(0)
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-fundo', 'degrade-radial')

  await abrirEstrutura(page)
  await itemDaEstrutura(page, 'Combinações populares').click()
  await adicionarElemento(page, 'Comercial', 'Produto')
  await fecharConfiguracoes(page)
  const produtoNaPrevia = page.locator('.site-componente--produto')
  await escreverNaPrevia(produtoNaPrevia.locator('[data-placeholder="Título"]'), 'Açaí 500 ml')
  await escreverNaPrevia(produtoNaPrevia.locator('[data-placeholder="Clique para escrever"]'), 'Açaí com frutas e acompanhamentos.')
  await page.getByRole('button', {name:'Configurar elemento ou seção',exact:true}).click()
  await page.getByLabel('Foto — endereço', { exact: true }).fill('https://example.test/acai.jpg')
  await page.getByText('Adicionar ou remover itens').click()
  await page.getByLabel('Tamanhos, sabores ou adicionais').fill('Banana\nGranola\nLeite em pó')
  await fecharConfiguracoes(page)
  await escreverNaPrevia(produtoNaPrevia.locator('[data-placeholder="R$ 0,00"]'), 'R$ 22,00')
  await expect(page.locator('.site-renderer')).toContainText('R$ 22,00')
  await expect(page.locator('.site-renderer')).toContainText('Granola')

  await abrirEstrutura(page)
  await itemDaEstrutura(page, 'Combinações populares').click()
  await adicionarElemento(page, 'Comercial', 'Catálogo')
  await page.getByText('Adicionar ou remover itens').click()
  await page.getByRole('textbox', { name: /^Itens/ }).fill('Açaí da casa | R$ 24,00 | Banana e granola')
  await fecharConfiguracoes(page)
  const proporcaoDoProduto = await page.locator('.site-catalogo article').last().evaluate((element) => {
    const secao = element.closest('.site-renderer__secao')
    return element.getBoundingClientRect().width / (secao?.getBoundingClientRect().width ?? 1)
  })
  expect(proporcaoDoProduto).toBeGreaterThan(0.2)

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  const siteSalvo = estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture
  const produto = siteSalvo.paginas[0].secoes
    .flatMap((secao) => secao.componentes)
    .find((componente) => componente.titulo === 'Açaí 500 ml')
  expect(produto?.preco).toBe('R$ 22,00')
  expect(produto?.itens).toEqual(['Banana', 'Granola', 'Leite em pó'])
  expect(produto?.midia).toBe('https://example.test/acai.jpg')
})

test('CT07: trocar segmento confirma e preserva a estrutura, aplicando a nova sugestão visual', async ({ page }) => {
  const estado = await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('cardapio')
  const seletorDeSegmento = page.getByRole('combobox', { name: 'Segmento' })
  await expect(seletorDeSegmento).toHaveValue('acai')

  page.once('dialog', (dialog) => dialog.dismiss())
  await seletorDeSegmento.selectOption('pizzaria')
  await expect(seletorDeSegmento).toHaveValue('acai')

  page.once('dialog', (dialog) => dialog.accept())
  await seletorDeSegmento.selectOption('pizzaria')
  await expect(seletorDeSegmento).toHaveValue('pizzaria')
  await expect(itemDaEstrutura(page, 'Combinações populares')).toBeVisible()
  await fecharConfiguracoes(page)
  expect(await page.locator('.site-renderer').getAttribute('style')).toContain('--site-button: #9c2f25')

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  const siteSalvo = estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture
  expect(siteSalvo.segmento).toBe('pizzaria')
  expect(siteSalvo.paginas[0].secoes.some((secao) => secao.titulo === 'Combinações populares')).toBe(true)
})

test('segmento personalizado é aceito e salvo', async ({ page }) => {
  const estado = await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('loja')
  await page.getByRole('combobox', { name: 'Segmento' }).selectOption('__personalizado')
  await page.getByLabel('Nome do seu segmento').fill('Floricultura')
  await fecharConfiguracoes(page)
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  expect((estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture).segmento).toBe('Floricultura')
})

test('biblioteca de componentes renderiza tabelas e formulário de contato configurável', async ({ page }) => {
  const estado = await abrirEditor(page)
  await abrirEstrutura(page)
  await page.getByRole('button', { name: '+ Seção' }).click()
  await page.getByLabel('Nome da seção').fill('Informações')

  await adicionarElemento(page, 'Informações', 'Tabela')
  await fecharConfiguracoes(page)
  await escreverNaPrevia(page.locator('.site-componente--tabela [data-placeholder="Título da tabela"]'), 'Tamanhos')
  await page.getByRole('button', {name:'Configurar elemento ou seção',exact:true}).click()
  await page.getByText('Linhas da tabela').click()
  await page.getByRole('textbox', { name: /^Linhas/ }).fill('Pequeno | R$ 15\nGrande | R$ 22')
  await expect(page.locator('.site-renderer table tr')).toHaveCount(2)
  await expect(page.locator('.site-renderer table')).toContainText('R$ 22')

  await page.getByRole('button', { name: '← Seção' }).click()
  await adicionarElemento(page, 'Contato', 'Formulário')
  await fecharConfiguracoes(page)
  await escreverNaPrevia(page.locator('.site-componente--formulario [data-placeholder="Título do formulário"]'), 'Fale com a gente')
  await page.getByRole('button', {name:'Configurar elemento ou seção',exact:true}).click()
  await page.getByLabel('E-mail que recebe as mensagens').fill('mailto:contato@example.test')
  await page.getByText('Adicionar ou remover itens').click()
  await page.getByRole('textbox', { name: /^Campos/ }).fill('Nome\nE-mail\nMensagem')
  await expect(page.locator('.site-renderer .site-formulario input[type="email"]')).toHaveCount(1)
  await expect(page.locator('.site-renderer .site-formulario textarea')).toHaveCount(1)
  await fecharConfiguracoes(page)

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  const siteSalvo = estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture
  const formulario = siteSalvo.paginas[0].secoes
    .flatMap((secao) => secao.componentes)
    .find((componente) => componente.tipo === 'formulario')
  expect(formulario?.link).toBe('mailto:contato@example.test')
  expect(formulario?.itens).toEqual(['Nome', 'E-mail', 'Mensagem'])

  await page.route('**/api/v1/sites/site-teste', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(estado.obterPortfolio()) })
  })
  await page.goto('/p/site-teste')
  const formularioPublicado = page.frameLocator('iframe.prototype-frame').locator('.site-formulario')
  await expect(formularioPublicado).toBeVisible()
  await expect(formularioPublicado.locator('input[type="email"]')).toHaveCount(1)
})

test('formatos de catálogo: o mesmo dado vira grade, lista, destaque e carrossel', async ({ page }) => {
  await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('loja')
  await itemDaEstrutura(page, 'Catálogo').click()
  await page.locator('.elementos .nome').filter({ hasText: 'Catálogo' }).click()
  await page.getByText('Adicionar ou remover itens').click()
  await page.getByRole('textbox', { name: /^Produtos/ }).fill('Camisa | R$ 80 | Algodão\nCalça | R$ 120 | Linho\nBolsa | R$ 90 | Couro')
  for (const [formato, classe] of [['Lista horizontal', 'lista'], ['Destaque editorial', 'destaque'], ['Carrossel', 'carrossel'], ['Grade de cards', 'grade']] as const) {
    await page.getByRole('dialog', {name:'Configurações no site'}).getByRole('button', { name: formato, exact: true }).click()
    await expect(page.locator(`.site-componente--catalogo.site-formato--${classe}`)).toBeVisible()
  }
})

test('importar imagem de fundo reduz o arquivo e aplica sobreposição em degradê', async ({ page }) => {
  const estado = await abrirEditor(page)
  await page.getByRole('button', { name: 'Aparência', exact: true }).click()
  await page.getByRole('button', {name:'Site inteiro',exact:true}).click()
  const pngMinimo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  await abrirGrupo(page, 'Fundo')
  await page.locator('.ladrilho-arquivo input').setInputFiles({ name: 'fundo.png', mimeType: 'image/png', buffer: pngMinimo })
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-fundo', 'imagem')
  await expect(page.locator('.site-renderer')).toHaveCSS('background-image', /url\("data:image\//)

  await page.getByRole('button', { name: 'Sobrepor #512476' }).click()
  await page.locator('.sobreposicao input[type="range"]').first().fill('35')
  await page.getByRole('button', { name: 'Degradê', exact: true }).last().click()
  await page.getByLabel('Cor final').fill('#2f6b3f')
  await expect(page.locator('.site-renderer__overlay')).toHaveCSS('opacity', '0.35')
  expect(await page.locator('.site-renderer__overlay').evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('linear-gradient')

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  const aparencia = (estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture).aparencia
  expect(String(aparencia.imagemDeFundo)).toMatch(/^data:image\/(webp|png|jpeg);base64,/)
  expect(aparencia.sobreposicao).toBe('degrade')
  expect(aparencia.corSobreposta).toBe('#512476')
  expect(aparencia.corFinalDaSobreposicao).toBe('#2f6b3f')
  expect(aparencia.opacidadeSobreposta).toBe(0.35)

  // Recarregar o navegador devolve o mesmo fundo: a imagem foi salva junto com o site.
  await page.reload()
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-fundo', 'imagem')
})

test('arrastar e soltar reordena seções e páginas aparecem no menu do site', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1400 })
  await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('servicos')
  const nomes = page.locator('.estrutura > li > .linha .editor-secao-linha > span:last-child')
  const antes = await nomes.allTextContents()
  await page.locator('.estrutura > li > .linha .alca').nth(0).scrollIntoViewIfNeeded()
  await page.locator('.estrutura > li > .linha .alca').nth(0).dragTo(page.locator('.estrutura > li > .linha .alca').nth(2))
  const depois = await nomes.allTextContents()
  expect(depois).not.toEqual(antes)
  expect(depois[0]).not.toBe(antes[0])

  await page.getByRole('button', { name: 'Adicionar página' }).click()
  await page.getByText('Configurar página').click()
  await page.getByLabel('Nome da página').fill('Contato')
  await expect(page.locator('.site-renderer__topo nav a', { hasText: 'Contato' })).toBeVisible()
  await expect(page.locator('.site-renderer__topo nav a', { hasText: 'Início' })).toBeVisible()
})

test('CT05/CT06/CT10/CT12: edita estrutura e aparência, salva e publica o mesmo documento', async ({ page }) => {
  const estado = await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('produto')

  await page.getByRole('button', { name: '+ Seção' }).click()
  await page.getByLabel('Nome da seção').fill('Benefícios extras')
  await adicionarElemento(page, 'Básicos', 'Lista')
  await fecharConfiguracoes(page)
  await escreverNaPrevia(page.locator('.site-componente--lista [data-placeholder="Título"]').last(), 'Vantagens')
  await page.getByRole('button', {name:'Configurar elemento ou seção',exact:true}).click()
  await page.getByText('Adicionar ou remover itens').click()
  await page.getByRole('textbox', { name: /^Itens/ }).fill('Entrega rápida\nGarantia incluída')
  await expect(page.locator('.site-renderer')).toContainText('Vantagens')
  await expect(page.locator('.site-renderer')).toContainText('Entrega rápida')
  await page.getByRole('button', { name: '← Seção' }).click()
  const elementos = page.locator('.elementos > li .nome')
  await page.getByRole('button', { name: 'Duplicar Vantagens' }).click()
  await page.getByRole('button', { name: '← Seção' }).click()
  await expect(elementos).toHaveText(['☰Lista · Vantagens', '☰Lista · Vantagens (cópia)'])
  await page.getByRole('button', { name: 'Mover elemento para cima' }).nth(1).click()
  await expect(elementos).toHaveText(['☰Lista · Vantagens (cópia)', '☰Lista · Vantagens'])
  await page.getByRole('button', { name: 'Excluir Vantagens (cópia)' }).click()
  await expect(elementos).toHaveText(['☰Lista · Vantagens'])
  await fecharConfiguracoes(page)

  await page.getByRole('button', { name: 'Aparência', exact: true }).click()
  await page.getByRole('button', { name: 'Site inteiro' }).click()
  await abrirGrupo(page, 'Fundo')
  const fundos = page.getByRole('list', { name: 'Tipo de fundo' })
  await fundos.getByRole('button', { name: 'Fotografia' }).click()
  await page.getByLabel('Endereço da mídia de fundo').fill('https://example.test/fundo.jpg')
  await page.getByRole('combobox', { name: /Posição/ }).selectOption('topo')
  await page.getByRole('combobox', { name: /Enquadramento/ }).selectOption('conter')
  await page.getByLabel('Outra cor de sobreposição').fill('#112233')
  await page.locator('.sobreposicao input[type="range"]').first().fill('35')
  await fundos.getByRole('button', { name: 'Degradê' }).click()
  await page.getByLabel('Início').fill('#112233')
  await page.getByLabel('Fim').fill('#445566')

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Tablet' }).click()
  await expect(page.locator('.site-editor')).toHaveClass(/site-editor--tablet/)
  await page.getByRole('button', { name: 'Celular' }).click()
  await expect(page.locator('.site-editor')).toHaveClass(/site-editor--celular/)
  await expect(page.frameLocator('iframe[title="Prévia responsiva do site"]').locator('.site-renderer')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  await expect(page.getByText('Alterações não salvas')).toBeVisible()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  await expect(page.getByText('Alterações não salvas')).toHaveCount(0)
  const salvo = estado.obterPortfolio()
  const siteSalvo = estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture
  expect(salvo.publicado).toBe(true)
  expect(siteSalvo.aparencia.tipoDeFundo).toBe('degrade')
  expect(siteSalvo.aparencia.imagemDeFundo).toBe('https://example.test/fundo.jpg')
  expect(siteSalvo.aparencia.posicaoDoFundo).toBe('topo')
  expect(siteSalvo.aparencia.ajusteDoFundo).toBe('conter')
  expect(siteSalvo.aparencia.opacidadeSobreposta).toBe(0.35)
  expect(siteSalvo.paginas[0].secoes.some((secao) => secao.titulo === 'Benefícios extras')).toBe(true)

  await page.route('**/api/v1/sites/site-teste', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(salvo) })
  })
  await page.goto('/p/site-teste')
  const publicado = page.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(publicado).toBeVisible()
  await expect(publicado).toContainText('Entrega rápida')
  await expect(publicado).toHaveAttribute('data-tipo-site', 'produto')
  await expect(publicado).not.toContainText('Prumo QA')
  await expect(publicado.locator('.site-renderer__overlay')).toHaveCSS('opacity', '0.35')
  const fundo = await publicado.evaluate((elemento) => getComputedStyle(elemento).backgroundImage)
  expect(fundo).toContain('linear-gradient')
  expect(fundo).toContain('rgb(17, 34, 51)')
  expect(fundo).toContain('rgb(68, 85, 102)')
})

test('CT08: tipos e segmentos diferentes produzem composições realmente diferentes', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1280, height: 900 })
  await abrirEditor(page)
  page.on('dialog', (dialog) => dialog.accept())
  const assinaturas = new Map<string, string>()
  const casos: Array<[string, string, string]> = [
    ['portfolio', 'tecnologia', 'portfolio'],
    ['cardapio', 'acai', 'acai'],
    ['software', 'saas', 'software'],
    ['loja', 'moda', 'loja-de-roupas'],
    ['institucional', 'empresa', 'institucional'],
  ]
  for (const [tipo, segmento, nome] of casos) {
    // Cada site nasce de um site em branco: recarregar descarta o que não foi salvo.
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Site de teste' })).toBeVisible()
    await abrirConfiguracoes(page, 'Tipo e segmento')
    await page.getByRole('combobox', { name: 'Tipo' }).selectOption(tipo)
    const segmentoAtual = page.getByRole('combobox', { name: 'Segmento' })
    if (await segmentoAtual.inputValue() !== segmento) await segmentoAtual.selectOption(segmento)
    await fecharConfiguracoes(page)
    const renderer = page.locator('.site-renderer')
    await expect(renderer).toHaveAttribute('data-tipo-site', tipo)
    const assinatura = await renderer.evaluate((raiz) => {
      const primeira = raiz.querySelector('.site-renderer__secao')!
      const titulo = raiz.querySelector('.site-renderer__secao > h2')!
      const estilo = getComputedStyle(raiz)
      return JSON.stringify({
        composicao: raiz.className.match(/site-renderer--(\w+)/)?.[1],
        fonteDosTitulos: getComputedStyle(titulo).fontFamily,
        alinhamento: getComputedStyle(primeira).textAlign,
        colunasDaSecao: getComputedStyle(primeira).gridTemplateColumns.split(' ').length,
        fundo: raiz.getAttribute('data-fundo'),
        cor: estilo.backgroundColor + estilo.backgroundImage.slice(0, 40),
      })
    })
    assinaturas.set(nome, assinatura)
    await page.screenshot({ path: `test-results/evidencias/diversidade-${nome}.png` })
  }
  // Nenhum par de sites pode ter a mesma estrutura visual (composição, fontes, fundo e cores).
  expect(new Set(assinaturas.values()).size).toBe(casos.length)
  const composicoes = new Set([...assinaturas.values()].map((valor) => JSON.parse(valor).composicao))
  expect(composicoes.size).toBeGreaterThanOrEqual(4)
})

test('site do Gunzel Barber ocupa a tela e cada componente pode ser selecionado e removido', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const midias = Array.from({ length: 12 }, (_, indice) => ({ grupo: 'feed', id: `foto-${indice}`, nome: `Foto ${indice}`, descricao: 'Foto da Gunzel', categoria: 'foto' as const }))
  await abrirEditor(page, { ...criarSiteGunzelBarber(midias), nome: 'Site de teste' } as unknown as ReturnType<typeof criarSiteEmBranco>)
  const previa = page.locator('.site-renderer')
  await expect(previa.getByText('GUNZEL BARBER').first()).toBeVisible()
  const abertura = previa.locator('#gunzel-inicio')
  const quebraCabeca = abertura.locator('.site-formato--quebra-cabeca')
  await expect(quebraCabeca).toBeVisible()
  await expect(previa).toHaveAttribute('data-largura', 'total')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => {
    const cabecalho = document.querySelector('.site-renderer__topo')
    const marca = cabecalho?.querySelector('.site-renderer__marca')
    const navegacao = cabecalho?.querySelector('nav')
    if (!(cabecalho instanceof HTMLElement) || !(marca instanceof HTMLElement) || !(navegacao instanceof HTMLElement)) return false
    const caixaDaMarca = marca.getBoundingClientRect()
    const caixaDaNavegacao = navegacao.getBoundingClientRect()
    return caixaDaNavegacao.top >= caixaDaMarca.bottom - 1 && cabecalho.scrollWidth <= cabecalho.clientWidth
  })
  const geometriaDaEdicao = await abertura.evaluate((secao) => {
    const galeria = secao.querySelector('.site-formato--quebra-cabeca') as HTMLElement
    const caixaDaSecao = secao.getBoundingClientRect(), caixaDaGaleria = galeria.getBoundingClientRect()
    return { larguraDaSecao: caixaDaSecao.width, larguraDaGaleria: caixaDaGaleria.width, topoDaSecao: caixaDaSecao.top, topoDaGaleria: caixaDaGaleria.top }
  })
  expect(Math.abs(geometriaDaEdicao.larguraDaGaleria - geometriaDaEdicao.larguraDaSecao)).toBeLessThanOrEqual(1)
  expect(Math.abs(geometriaDaEdicao.topoDaGaleria - geometriaDaEdicao.topoDaSecao)).toBeLessThanOrEqual(1)
  await expect(quebraCabeca.getByRole('button', { name: 'Trocar imagem 1', exact: true })).toBeVisible()
  await expect(quebraCabeca.getByRole('button', { name: 'Remover imagem 1', exact: true })).toBeVisible()
  await previa.locator('#gunzel-servicos').getByRole('tab', { name: 'Combos', exact: true }).click()
  await expect(previa.locator('#gunzel-servicos').getByText('Corte Degradê Navalhado + Freestyle + Barba')).toBeVisible()
  await expect(previa.locator('#gunzel-equipe').getByText('Jonathan')).toBeVisible()
  await expect(previa.locator('#gunzel-agenda').getByText('Escolha seu atendimento')).toBeVisible()
  await expect(previa.locator('#gunzel-local').getByText(/Rua Lopez Trovão, 302/)).toBeVisible()
  const tabelas = previa.locator('#gunzel-servicos .site-componente--tabela')
  const quantidadeAntes = await tabelas.count()
  await tabelas.first().click()
  const conteudoSelecionado = page.getByRole('region', { name: 'Conteúdo do elemento selecionado' })
  await expect(conteudoSelecionado).toContainText('Tabela')
  await conteudoSelecionado.getByRole('button', { name: 'Remover elemento' }).click()
  await expect(tabelas).toHaveCount(quantidadeAntes - 1)
  await page.screenshot({ path: 'test-results/evidencias/gunzel-no-editor.png', fullPage: true })
})

// A prévia da publicação usa o mesmo renderizador com modoEdicao=false: a composição do quebra-cabeça
// (tamanho de cada quadro, preenchimento da seção, corte das fotos) tem que ser a mesma da edição.
for (const parte of [1, 2] as const) test(`todos os elementos publicados do modelo Gunzel abrem Conteúdo e Aparência com um clique · parte ${parte}`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const grupos = ['feed', 'cortes', 'reels', 'destaques'] as const
  const midias = grupos.flatMap((grupo) => [
    { grupo, id: `${grupo}-1`, nome: `${grupo} 1`, descricao: 'Mídia da Gunzel', categoria: grupo === 'reels' ? 'video' as const : 'foto' as const },
    { grupo, id: `${grupo}-2`, nome: `${grupo} 2`, descricao: 'Mídia da Gunzel', categoria: 'foto' as const },
  ]).concat([
    { grupo: 'equipe', id: 'equipe-gustavo', nome: 'Gustavo', descricao: 'Gustavo', categoria: 'foto' as const },
    { grupo: 'equipe', id: 'equipe-jonathan', nome: 'Jonathan', descricao: 'Jonathan', categoria: 'foto' as const },
    { grupo: 'equipe', id: 'equipe-yuri', nome: 'Yuri', descricao: 'Yuri', categoria: 'foto' as const },
  ])
  const site = criarSiteGunzelBarber(midias)
  const componentes = site.paginas.flatMap((pagina) => pagina.secoes.flatMap((secao) =>
    secao.componentes.map((componente) => ({ secaoId: secao.id, componente })),
  ))
  const componentesDaParte = componentes.filter((_, indice) => indice % 2 === parte - 1)

  await abrirEditor(page, { ...site, nome: 'Site de teste' } as unknown as ReturnType<typeof criarSiteEmBranco>)
  const previa = page.locator('.site-renderer')
  const conteudoSelecionado = page.getByRole('region', { name: 'Conteúdo do elemento selecionado' })
  const inspetorVisual = page.getByRole('region', { name: 'Inspetor visual' })
  const abaConteudo = page.getByRole('navigation', { name: 'Áreas do editor' }).getByRole('button', { name: /Conteúdo$/ })

  for (const { secaoId, componente } of componentesDaParte) {
    await abaConteudo.click()
    const elemento = previa.locator(`[data-sid="${secaoId}"][data-cid="${componente.id}"]`)
    await elemento.scrollIntoViewIfNeeded()
    const pontoVisivel = await elemento.evaluate((alvo) => {
      const caixa = alvo.getBoundingClientRect()
      const posicoes = [.5, .2, .8, .05, .95]
      for (const vertical of posicoes) for (const horizontal of posicoes) {
        const x = caixa.left + caixa.width * horizontal
        const y = caixa.top + caixa.height * vertical
        const elementoNoPonto = document.elementFromPoint(x, y)?.closest('[data-cid]')
        if (elementoNoPonto === alvo) return { x, y }
      }
      return null
    })
    expect(pontoVisivel, `${componente.tipo} (${componente.id}) está totalmente coberto por outro elemento`).not.toBeNull()
    await page.mouse.click(pontoVisivel!.x, pontoVisivel!.y)
    await expect(conteudoSelecionado, `${componente.tipo} “${componente.titulo || componente.texto}” não abriu em Conteúdo`).toHaveAttribute('data-conteudo-cid', componente.id)
    await conteudoSelecionado.getByRole('button', { name: 'Ajustar aparência' }).click()
    await expect(inspetorVisual, `${componente.tipo} (${componente.id}) não abriu em Aparência`).toHaveAttribute('data-inspetor-cid', componente.id)
  }

  for (const regiao of parte === 2 ? ['cabecalho', 'rodape'] as const : []) {
    const rotulo = regiao === 'cabecalho' ? 'Cabeçalho' : 'Rodapé'
    await abaConteudo.click()
    const area = previa.locator(`[data-regiao-editavel="${regiao}"]`)
    await area.scrollIntoViewIfNeeded()
    await area.click({ position: { x: 4, y: 4 } })
    const painelDeConteudo = page.getByRole('region', { name: 'Conteúdo' })
    await expect(painelDeConteudo.getByRole('group', { name: rotulo })).toBeVisible()
    await painelDeConteudo.getByRole('button', { name: `Aparência do ${regiao === 'cabecalho' ? 'cabeçalho' : 'rodapé'}` }).click()
    await expect(page.getByRole('region', { name: 'Aparência' }).getByRole('group', { name: rotulo, exact: true }).first()).toBeVisible()
  }

  expect(componentes.length).toBeGreaterThan(30)
})

test('paridade: a prévia da publicação repete a composição do quebra-cabeça que a edição mostra', async ({ page }) => {
  const errosDeJs: string[] = []
  page.on('pageerror', (erro) => errosDeJs.push(erro.message))
  await page.setViewportSize({ width: 1280, height: 900 })
  const midias = Array.from({ length: 12 }, (_, indice) => ({ grupo: 'feed', id: `foto-${indice}`, nome: `Foto ${indice}`, descricao: 'Foto da Gunzel', categoria: 'foto' as const }))
  const site = {
    ...criarSiteGunzelBarber(midias),
    nome: 'Site de teste',
    anuncio: { ativo: true, midia: '/api/v1/midias/foto-0', titulo: 'Bem-vindo', texto: 'Só abre no site publicado', duracaoSegundos: 5, fechamento: 'ambos', frequencia: 'sessao', momento: 'entrada' },
  }
  await abrirEditor(page, site as unknown as ReturnType<typeof criarSiteEmBranco>)
  const previa = page.locator('.site-renderer')
  await expect(previa.getByText('GUNZEL BARBER').first()).toBeVisible()
  // Mesma largura de prévia nos dois lados da comparação: sem o painel, a prévia ocupa a janela inteira.
  await page.getByRole('button', { name: 'Recolher painel' }).click()
  await expect(page.locator('.site-editor')).toHaveAttribute('data-lateral', 'recolhida')
  await page.evaluate(() => document.fonts.ready)

  // Medidas normalizadas pela caixa da galeria: a composição é comparável mesmo se a largura da prévia mudar.
  const medirComposicao = () => previa.locator('#gunzel-inicio').evaluate((secao) => {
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
  })

  const naEdicao = await medirComposicao()
  expect(naEdicao.preencheLargura).toBe(true)
  expect(naEdicao.preencheTopo).toBe(true)
  expect(naEdicao.quantidade).toBe(12)
  // Anúncio ligado no documento não roda durante a edição normal.
  await expect(page.locator('.anuncio-entrada')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/evidencias/paridade-edicao.png' })

  await page.getByRole('button', { name: 'Ver prévia da publicação' }).click()
  const quebraCabeca = previa.locator('#gunzel-inicio .site-formato--quebra-cabeca')
  await expect(quebraCabeca.locator('figure').first()).toHaveAttribute('role', 'button')
  await expect(quebraCabeca.locator('[data-acao-imagem]')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
  const naPublicacao = await medirComposicao()
  expect(naPublicacao.preencheLargura).toBe(true)
  expect(naPublicacao.preencheTopo).toBe(true)
  expect(naPublicacao.quantidade).toBe(naEdicao.quantidade)
  expect(naPublicacao.ajuste).toBe(naEdicao.ajuste)
  naPublicacao.quadros.forEach((quadro, indice) => {
    expect(Math.abs(quadro.largura - naEdicao.quadros[indice].largura)).toBeLessThanOrEqual(0.01)
    expect(Math.abs(quadro.altura - naEdicao.quadros[indice].altura)).toBeLessThanOrEqual(0.01)
  })
  // Nem a prévia da publicação dentro do editor executa o anúncio: ele é da página pública.
  await expect(page.locator('.anuncio-entrada')).toHaveCount(0)
  // Ampliar foto funciona na prévia como no site publicado.
  await quebraCabeca.locator('figure').first().click()
  const ampliada = page.getByRole('dialog', { name: 'Foto ampliada' })
  await expect(ampliada).toBeVisible()
  await ampliada.getByRole('button', { name: 'Fechar' }).click()
  await expect(ampliada).toHaveCount(0)
  await page.screenshot({ path: 'test-results/evidencias/paridade-publicacao.png' })

  await page.getByRole('button', { name: 'Voltar à edição' }).click()
  await expect(quebraCabeca.getByRole('button', { name: 'Trocar imagem 1', exact: true })).toBeVisible()
  expect(errosDeJs, 'erros de JavaScript durante a paridade').toEqual([])
})

test('quebra-cabeça: remover e trocar foto pela prévia, editar texto e botão sobrepostos e persistir no rascunho', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const midias = Array.from({ length: 12 }, (_, indice) => ({ grupo: 'feed', id: `foto-${indice}`, nome: `Foto ${indice}`, descricao: 'Foto da Gunzel', categoria: 'foto' as const }))
  const site = criarSiteGunzelBarber(midias)
  const hero = site.paginas[0].secoes.find(secao => secao.id === 'gunzel-inicio')!
  // O modelo oficial não tem subtítulo nem CTA; a fixture testa os elementos que a pessoa pode inserir.
  expect(hero.componentes.filter(item => item.tipo === 'texto' || item.tipo === 'botao')).toHaveLength(0)
  hero.componentes.push(
    { ...criarComponente('texto'), exemplo: false, texto: 'Texto personalizado do hero' },
    { ...criarComponente('botao'), exemplo: false, titulo: 'Agendar', link: '#gunzel-agenda' },
  )
  const estado = await abrirEditor(page, { ...site, nome: 'Site de teste' } as unknown as ReturnType<typeof criarSiteEmBranco>)
  const abertura = page.locator('#gunzel-inicio')
  const quebraCabeca = abertura.locator('.site-formato--quebra-cabeca')
  await expect(quebraCabeca.locator('figure[data-posicao]')).toHaveCount(12)

  // Remover a primeira foto direto na prévia.
  await quebraCabeca.getByRole('button', { name: 'Remover imagem 1', exact: true }).click()
  await expect(quebraCabeca.locator('figure[data-posicao]')).toHaveCount(11)

  // Trocar a (nova) primeira foto por um arquivo do computador: vira data: pequeno salvo no documento.
  const pngMinimo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  const escolha = page.waitForEvent('filechooser')
  await quebraCabeca.getByRole('button', { name: 'Trocar imagem 1', exact: true }).click()
  await (await escolha).setFiles({ name: 'nova-foto.png', mimeType: 'image/png', buffer: pngMinimo })
  await expect(quebraCabeca.locator('figure[data-posicao]')).toHaveCount(11)
  await expect(quebraCabeca.locator('img[src^="data:image/"]').first()).toBeAttached()

  // Texto sobreposto ao mosaico: edita direto na prévia.
  const textoSobreposto = abertura.locator('.site-componente--texto .site-editavel').first()
  await escreverNaPrevia(textoSobreposto, 'Barbearia com hora marcada desde 2018.')
  await expect(abertura.locator('.site-componente--texto')).toContainText('Barbearia com hora marcada desde 2018.')

  // Botão sobreposto ao mosaico: o rótulo também é digitável na prévia.
  await escreverNaPrevia(abertura.locator('.site-componente--botao .site-editavel').first(), 'Reservar meu horário')
  await expect(abertura.locator('.site-componente--botao').first()).toContainText('Reservar meu horário')

  // Salvar o rascunho grava as três mudanças; recarregar o editor mostra o mesmo estado.
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Rascunho salvo' })).toBeVisible({ timeout: 30_000 })
  const salvo = estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture
  const galeriaSalva = salvo.paginas[0].secoes.find((secao) => secao.id === 'gunzel-inicio')!
    .componentes.find((componente) => componente.tipo === 'galeria')!
  expect(galeriaSalva.midia).toBe('')
  expect(galeriaSalva.itens).toHaveLength(11)
  expect(galeriaSalva.itens[0]).toMatch(/^data:image\//)
  const textoSalvo = salvo.paginas[0].secoes.find((secao) => secao.id === 'gunzel-inicio')!
    .componentes.find((componente) => componente.tipo === 'texto')!
  expect(textoSalvo.texto).toBe('Barbearia com hora marcada desde 2018.')
  const botaoSalvo = salvo.paginas[0].secoes.find((secao) => secao.id === 'gunzel-inicio')!
    .componentes.find((componente) => componente.tipo === 'botao')!
  expect(botaoSalvo.titulo).toBe('Reservar meu horário')

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Site de teste' })).toBeVisible()
  await expect(quebraCabeca.locator('figure[data-posicao]')).toHaveCount(11)
  await expect(quebraCabeca.locator('img[src^="data:image/"]').first()).toBeAttached()
  await expect(abertura.locator('.site-componente--texto')).toContainText('Barbearia com hora marcada desde 2018.')
  await expect(abertura.locator('.site-componente--botao').first()).toContainText('Reservar meu horário')
})

test('novo site: a galeria vira quebra-cabeça pelo painel, recebe fotos e publica o mosaico', async ({ page }) => {
  const estado = await abrirEditor(page)
  await abrirEstrutura(page)
  await page.getByRole('button', { name: '+ Seção' }).click()
  await page.getByLabel('Nome da seção').fill('Mosaico')
  await page.getByRole('button', { name: '+ Elemento' }).click()
  const biblioteca = page.getByRole('group', { name: 'Biblioteca de elementos' })
  await biblioteca.getByRole('searchbox', { name: 'Buscar na biblioteca' }).fill('Galeria')
  await biblioteca.getByRole('button', { name: 'Galeria', exact: true }).click()

  // O formato quebra-cabeca é opção do painel de Conteúdo, como qualquer outro formato de galeria.
  const configuracoes = page.getByRole('dialog', { name: 'Configurações no site' })
  await configuracoes.getByRole('button', { name: 'Quebra-cabeça animado', exact: true }).click()
  const mosaico = page.locator('.site-componente--galeria.site-formato--quebra-cabeca')
  await expect(mosaico).toBeVisible()
  await fecharConfiguracoes(page)

  // Fotos novas entram pelo ladrilho de adicionar, direto na prévia.
  const pngMinimo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  const escolha = page.waitForEvent('filechooser')
  await mosaico.getByRole('button', { name: 'Clique para adicionar imagem' }).click()
  await (await escolha).setFiles([1, 2, 3].map((n) => ({ name: `foto-${n}.png`, mimeType: 'image/png', buffer: pngMinimo })))
  await expect(mosaico.locator('figure[data-posicao]')).toHaveCount(3)

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  const galeriaSalva = (estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture).paginas[0].secoes
    .flatMap((secao) => secao.componentes)
    .find((componente) => componente.tipo === 'galeria')!
  expect(galeriaSalva.formato).toBe('quebra-cabeca')
  expect(galeriaSalva.itens).toHaveLength(3)

  // O site publicado mostra o mesmo mosaico, com as fotos ampliáveis.
  await page.route('**/api/v1/sites/site-teste', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(estado.obterPortfolio()) })
  })
  await page.goto('/p/site-teste')
  const mosaicoPublicado = page.frameLocator('iframe.prototype-frame').locator('.site-formato--quebra-cabeca')
  await expect(mosaicoPublicado.locator('figure[data-posicao]')).toHaveCount(3)
  await expect(mosaicoPublicado.locator('figure[data-posicao]').first()).toHaveAttribute('role', 'button')
})

test('barbearia mostra ideias de layout, deixa escolher as seções e só então monta o site', async ({ page }) => {
  await abrirEditor(page)
  const modelos = page.getByRole('region', { name: 'Modelos prontos' })
  await modelos.getByRole('button', { name: 'Barbearia' }).click()
  // Escolher o tipo não monta nada: abre as ideias, e cada seção diz que área do Desempenho alimenta.
  await expect(page.locator('.site-renderer__secao')).toHaveCount(0)
  const ideias = page.getByRole('region', { name: 'Ideias de layout para Barbearia' })
  await expect(ideias.getByRole('radio')).toHaveCount(4)
  await expect(ideias.getByText('Agenda e WhatsApp')).toBeVisible()
  await ideias.getByRole('radio', { name: 'Direto ao ponto' }).click()
  await expect(ideias.getByRole('checkbox')).toHaveCount(4)
  await expect(ideias.getByRole('checkbox').first()).toBeDisabled()
  await ideias.getByRole('checkbox', { name: /Localização e contato/ }).uncheck()
  await ideias.getByRole('button', { name: 'Usar este layout' }).click()
  await expect(page.locator('.site-renderer__secao')).toHaveCount(3)
  await expect(page.getByRole('region', { name: 'Modelos prontos' })).toHaveCount(0)
})

test('modelo pronto, logotipo e WhatsApp: o site já nasce preenchido e o botão leva ao WhatsApp', async ({ page }) => {
  await abrirEditor(page)
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: 'Cardápio' }).click()
  await expect(page.locator('.site-renderer__secao').first()).toBeVisible()
  await expect(page.locator('.site-catalogo article').first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Modelos prontos' })).toHaveCount(0)

  await abrirConfiguracoes(page, 'Contato')
  await page.getByLabel('WhatsApp (com DDD)').fill('(51) 99999-0000')
  const pngMinimo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  await abrirConfiguracoes(page, 'Marca')
  await page.getByRole('region', { name: 'Identificação do site' }).locator('input[type=file]').first().setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: pngMinimo })
  await expect(page.locator('.site-renderer__marca img')).toBeVisible()
  await expect(page.locator('.site-renderer__whatsapp')).toBeVisible()
})

test('dinamismo: entrada ao rolar, efeito ao passar, flutuação e paralaxe acontecem de verdade e respeitam reduzir movimento', async ({ page, browser }) => {
  const paragrafo = 'Texto longo para empurrar as seções para baixo da primeira tela. '.repeat(30)
  const site = criarSiteEmBranco() as WebsiteFixture & { aparencia: Record<string, unknown> }
  site.nome = 'Site em movimento'
  site.tipo = 'produto'
  site.aparencia = {
    ...site.aparencia, animacaoDeEntrada: 'deslizar', efeitoAoPassar: 'ampliar', flutuacao: true, paralaxe: true,
    duracaoDaAnimacao: 400, intensidadeDoMovimento: 80, composicao: 'minimalista',
  }
  const componente = (id: string, tipo: string, titulo: string, extra: Record<string, unknown> = {}) =>
    ({ id, tipo, titulo, texto: '', link: '', midia: '', itens: [] as string[], preco: '', ...extra })
  site.paginas[0].secoes = ['um', 'dois', 'tres', 'quatro'].map((nome, indice) => ({
    id: `secao-${nome}`,
    titulo: `Seção ${nome}`,
    visivel: true,
    ...(indice === 3 ? {estilo:{animacaoDeEntrada:'direita',duracaoLocalMs:850,atrasoLocalMs:300,curvaLocal:'linear',intensidadeLocal:75}} : {}),
    componentes: indice === 0
      ? [componente('t', 'titulo', 'Destaque'), componente('p', 'produto', 'Produto flutuante', { preco: 'R$ 10' }), componente('b', 'botao', 'Comprar', { link: 'https://example.test' })]
      : [componente(`x-${nome}`, 'texto', 'Texto', { texto: paragrafo })],
  }))
  const portfolio = { endereco: 'site-teste', publicado: true, emExemplos: true, revisao: 1, conteudo: { website: site, profile: { name: '' } } }

  const abrir = async (pagina: Page) => {
    await pagina.route('**/api/v1/sites/site-teste', (rota) =>
      rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(portfolio) }))
    await pagina.goto('/p/site-teste')
    return pagina.frameLocator('iframe.prototype-frame')
  }

  await page.setViewportSize({ width: 1280, height: 720 })
  const quadro = await abrir(page)
  const secoes = quadro.locator('.site-renderer__secao')
  await expect(secoes.first()).toBeVisible({ timeout: 20_000 })
  await expect(quadro.locator('.site-renderer')).toHaveClass(/site-renderer--anima/)

  // Entrada: a última seção começa invisível e deslocada; ao rolar até ela, aparece.
  const ultima = secoes.last()
  await expect(ultima).toHaveClass(/site-entrada--direita/)
  await expect(ultima).toHaveCSS('opacity', '0')
  await expect.poll(()=>ultima.evaluate(el=>getComputedStyle(el).getPropertyValue('--site-anim-duracao').trim())).toBe('850ms')
  expect(await ultima.evaluate((el) => getComputedStyle(el).transform)).not.toBe('none')
  await ultima.scrollIntoViewIfNeeded()
  await expect(ultima).toHaveCSS('opacity', '1')
  await expect(ultima).toHaveCSS('transform', 'none')

  // Paralaxe: depois de rolar, o destaque ganha deslocamento.
  await expect.poll(() => quadro.locator('.site-renderer').evaluate((el) => el.style.getPropertyValue('--site-paralaxe-y'))).not.toBe('0.0px')

  // Flutuação: a "foto" do produto anima continuamente.
  await secoes.first().scrollIntoViewIfNeeded()
  expect(await quadro.locator('.site-foto span').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('site-flutuar')

  // Ao passar o mouse, o botão cresce.
  const botao = quadro.locator('.site-componente--botao')
  expect(await botao.evaluate((el) => getComputedStyle(el).transform)).toBe('none')
  // O cabeçalho do site é fixo: se o Playwright rolar o botão para o topo, ele fica debaixo do cabeçalho
  // e o ponteiro não chega nele. Um visitante real também veria o botão no meio da tela.
  await botao.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  // Com paralaxe e flutuação ligadas o botão pode estar em movimento logo após a rolagem, e o hover do
  // Playwright desiste de elementos instáveis. Esperamos a posição assentar e usamos o ponteiro real.
  let posicaoAnterior = ''
  await expect.poll(async () => {
    const caixa = await botao.boundingBox()
    const posicao = caixa ? `${Math.round(caixa.x)},${Math.round(caixa.y)}` : ''
    const parou = posicao !== '' && posicao === posicaoAnterior
    posicaoAnterior = posicao
    return parou
  }, { intervals: [150], timeout: 15_000 }).toBe(true)
  const caixaDoBotao = (await botao.boundingBox())!
  await page.mouse.move(caixaDoBotao.x + caixaDoBotao.width / 2, caixaDoBotao.y + caixaDoBotao.height / 2)
  await expect.poll(() => botao.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^matrix\(1\.0[1-9]/)

  // Nenhum movimento cria rolagem horizontal.
  expect(await quadro.locator('body').evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

  // Quem pede para reduzir movimento vê tudo parado e visível.
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } })
  const reduzida = await contexto.newPage()
  const quadroReduzido = await abrir(reduzida)
  await expect(quadroReduzido.locator('.site-renderer__secao').last()).toHaveCSS('opacity', '1')
  await expect(quadroReduzido.locator('.site-renderer')).not.toHaveClass(/site-renderer--anima|site-renderer--flutua|site-renderer--paralaxe/)
  expect(await quadroReduzido.locator('.site-foto span').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
  await contexto.close()

  await page.screenshot({ path: 'test-results/evidencias/dinamismo.png' })
})

test('edição de texto direto na prévia entra no histórico e é salva', async ({ page }) => {
  const estado = await abrirEditor(page)
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /Serviços/ }).click()

  const marca = page.locator('.site-renderer__marca > .site-editavel')
  const titulo = page.locator('.site-renderer__secao--hero .site-componente--titulo .site-editavel')
  await escreverNaPrevia(marca, 'Studio Aurora')
  await escreverNaPrevia(titulo, 'Beleza com cuidado')
  await expect(marca).toHaveText('Studio Aurora')
  await expect(titulo).toHaveText('Beleza com cuidado')
  await expect(page.getByText('Alterações não salvas')).toBeVisible()

  // HTML colado vira texto puro e Esc cancela a digitação.
  await titulo.click()
  await titulo.evaluate((elemento) => {
    const dados = new DataTransfer()
    dados.setData('text/plain', 'Pura <b>negrito</b>')
    elemento.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dados, bubbles: true, cancelable: true }))
  })
  await titulo.press('Escape')
  await expect(titulo).toHaveText('Beleza com cuidado')
  expect(await titulo.evaluate((elemento) => elemento.innerHTML)).not.toContain('<b>')

  // Célula de tabela também se escreve na prévia.
  const celula = page.locator('.site-componente--tabela td .site-editavel').first()
  await escreverNaPrevia(celula, 'Corte')
  await expect(celula).toHaveText('Corte')

  // Desfazer devolve o texto anterior; refazer traz de volta.
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(celula).not.toHaveText('Corte')
  await page.getByRole('button', { name: 'Refazer' }).click()
  await expect(celula).toHaveText('Corte')

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByText('Alterações não salvas')).toHaveCount(0)
  const salvo = estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture
  expect(salvo.nome).toBe('Studio Aurora')
  const todos = salvo.paginas[0].secoes.flatMap((secao) => secao.componentes)
  expect(todos.some((componente) => componente.titulo === 'Beleza com cuidado')).toBe(true)
  expect(todos.some((componente) => componente.itens[0]?.startsWith('Corte'))).toBe(true)
})

// ---------------------------------------------------------------------------------------------
// Prévia interativa: trocar imagem, arrastar e posicionar elementos (mouse), igual no site publicado.
// ---------------------------------------------------------------------------------------------
const PASTA_DE_CAPTURAS = process.env.PASTA_DE_CAPTURAS ?? 'test-results/evidencias'
const PNG_DE_TESTE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

async function selecionarNaPrevia(page: Page, seletor: string) {
  const alvo = page.locator(seletor).first()
  await alvo.scrollIntoViewIfNeeded()
  const caixa = (await alvo.boundingBox())!
  // O clique no meio do elemento seleciona (em texto editável, também coloca o cursor).
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
  await expect(alvo).toHaveClass(/is-selecionado/)
  return alvo
}

test('imagem: clique abre o seletor de arquivo, solta arquivo substitui e a barra remove', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const estado = await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('produto')
  await fecharConfiguracoes(page)

  const vazia = page.locator('.site-renderer [data-vazio-imagem]').first()
  await expect(vazia).toHaveAttribute('data-exemplo', '1')
  await expect(vazia).toContainText('Clique para adicionar imagem')
  const [seletor] = await Promise.all([page.waitForEvent('filechooser'), vazia.click()])
  await seletor.setFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG_DE_TESTE })
  const imagem = page.locator('.site-componente--imagem img').first()
  await expect(imagem).toHaveAttribute('src', /^data:image\//)
  await expect(page.locator('.site-componente--imagem')).not.toHaveAttribute('data-exemplo', '1')

  // Barra contextual: "Trocar imagem" e "Remover imagem" ficam junto do elemento.
  await selecionarNaPrevia(page, '.site-componente--imagem')
  await expect(page.getByRole('toolbar', { name: 'Ações do elemento selecionado' })).toBeVisible()
  await page.getByRole('button', { name: 'Remover imagem' }).click()
  await expect(page.locator('.site-componente--imagem img')).toHaveCount(0)

  // Soltar um arquivo sobre o elemento vazio coloca a imagem.
  await page.locator('.site-componente--imagem').first().evaluate((elemento, bytes) => {
    const arquivo = new File([new Uint8Array(bytes)], 'solta.png', { type: 'image/png' })
    const transferencia = new DataTransfer()
    transferencia.items.add(arquivo)
    elemento.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transferencia }))
    elemento.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transferencia }))
  }, Array.from(PNG_DE_TESTE))
  await expect(page.locator('.site-componente--imagem img').first()).toHaveAttribute('src', /^data:image\//)

  // Logotipo: o clique no "+ Logo" abre o seletor.
  const [seletorDoLogo] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.site-renderer__logo-vazio').click()])
  await seletorDoLogo.setFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG_DE_TESTE })
  await expect(page.locator('.site-renderer__marca img')).toBeVisible()

  await page.screenshot({ path: `${PASTA_DE_CAPTURAS}/previa-imagens.png` })
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  const salvo = estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture & { logo?: string }
  expect(String(salvo.logo)).toMatch(/^data:image\//)
  const componentes = salvo.paginas[0].secoes.flatMap((secao) => secao.componentes)
  expect(componentes.find((componente) => componente.tipo === 'imagem')?.midia).toMatch(/^data:image\//)
  expect(componentes.find((componente) => componente.tipo === 'imagem')?.exemplo).toBe(false)
})

test('prévia da publicação usa o renderizador público e não mostra exemplos nem ferramentas de edição', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const estado = await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('produto')
  await fecharConfiguracoes(page)

  const lista = page.locator('.site-componente--lista').first()
  await expect(lista).toHaveAttribute('data-exemplo', '1')
  await escreverNaPrevia(lista.locator('h3 .site-editavel'), 'Benefícios escolhidos')
  await expect(lista).not.toHaveAttribute('data-exemplo', '1')
  await expect(lista).toContainText('Benefícios escolhidos')
  await expect(lista).not.toContainText('Benefício principal')
  await expect(lista).not.toContainText('Outro benefício')

  await page.getByRole('button', { name: 'Ver prévia da publicação' }).click()
  const renderizador = page.locator('.site-renderer')
  await expect(renderizador).not.toHaveClass(/site-renderer--edicao/)
  await expect(renderizador.locator('[data-cid], [data-exemplo]')).toHaveCount(0)
  await expect(renderizador.locator('.site-componente--lista')).toContainText('Benefícios escolhidos')
  await expect(renderizador.locator('.site-renderer__vazio')).toHaveCount(0)
  await expect(renderizador.locator('.site-componente--lista')).not.toContainText('Outro benefício')
  await expect(page.getByRole('button', { name: 'Desfazer' })).toHaveCount(0)
  await expect(page.locator('.barra-conta')).toBeHidden()
  await page.evaluate(() => document.fonts.ready.then(() => true))
  const conteudoDaPrevia = renderizador.locator('.site-renderer__conteudo')
  const imagemDaPrevia = await conteudoDaPrevia.screenshot({ path: `${PASTA_DE_CAPTURAS}/previa-final-publicacao.png` })
  const dimensoesDaPrevia = await conteudoDaPrevia.evaluate((elemento) => {
    const caixa = elemento.getBoundingClientRect()
    return { largura: caixa.width, altura: caixa.height }
  })
  await page.getByRole('button', { name: 'Voltar à edição' }).click()
  await expect(page.locator('.site-renderer--edicao')).toBeVisible()
  await expect(page.locator('.barra-conta')).toBeVisible()

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas e publicadas.' })).toBeVisible()
  const listaSalva = (estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture).paginas[0].secoes
    .flatMap((secao) => secao.componentes)
    .find((componente) => componente.tipo === 'lista')
  expect(listaSalva?.titulo).toBe('Benefícios escolhidos')
  expect(listaSalva?.exemplo).toBe(false)
  expect(listaSalva?.itens.filter(Boolean)).toEqual([])

  await page.route('**/api/v1/sites/site-teste', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(estado.obterPortfolio()) })
  })
  await page.goto('/site-generico.html?portfolio=site-teste')
  await page.evaluate(() => document.fonts.ready.then(() => true))
  const publicado = page.locator('.site-renderer')
  await expect(publicado.locator('.site-componente--lista')).toContainText('Benefícios escolhidos')
  await expect(publicado.locator('.site-renderer__vazio')).toHaveCount(0)
  const conteudoPublicado = publicado.locator('.site-renderer__conteudo')
  const dimensoesPublicadas = await conteudoPublicado.evaluate((elemento) => {
    const caixa = elemento.getBoundingClientRect()
    return { largura: caixa.width, altura: caixa.height }
  })
  expect(dimensoesPublicadas).toEqual(dimensoesDaPrevia)
  const imagemPublicada = await conteudoPublicado.screenshot({ path: `${PASTA_DE_CAPTURAS}/site-publicado-equivalente.png` })
  expect(imagemPublicada.equals(imagemDaPrevia)).toBe(true)
})

test('arrastar pela alça muda a ordem entre seções e entra no desfazer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const estado = await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('produto')
  await fecharConfiguracoes(page)

  const botao = await selecionarNaPrevia(page, '.site-componente--botao')
  const alca = page.getByRole('button', { name: 'Arrastar para mudar de lugar' })
  await expect(alca).toBeVisible()
  const origem = (await alca.boundingBox())!
  const secaoDestino = page.locator('.site-renderer__secao').nth(1)
  await secaoDestino.scrollIntoViewIfNeeded()
  const alvo = (await page.locator('.site-renderer__secao').nth(1).locator('.site-renderer__componentes').boundingBox())!
  // A alça é reposicionada pela camada de edição depois da rolagem: só vale a posição que parou de mudar.
  let ultimaPosicao = ''
  await expect.poll(async () => {
    const caixa = await alca.boundingBox()
    const posicao = caixa ? `${Math.round(caixa.x)},${Math.round(caixa.y)}` : ''
    const estavel = posicao !== '' && posicao === ultimaPosicao
    ultimaPosicao = posicao
    return estavel
  }, { intervals: [100] }).toBe(true)
  const origemAtual = (await alca.boundingBox())!
  await page.mouse.move(origemAtual.x + origemAtual.width / 2, origemAtual.y + origemAtual.height / 2)
  await page.mouse.down()
  await page.mouse.move(alvo.x + 40, alvo.y + alvo.height - 6, { steps: 15 })
  await expect(page.locator('.pi-indicador')).toBeVisible()
  await page.screenshot({ path: `${PASTA_DE_CAPTURAS}/previa-arrastando.png` })
  await page.mouse.up()
  expect(origem).toBeTruthy()

  await expect(page.locator('.site-renderer__secao').nth(1).locator('.site-componente--botao')).toHaveCount(1)
  await expect(page.locator('.site-renderer__secao').first().locator('.site-componente--botao')).toHaveCount(0)
  await expect(botao).toBeVisible()
  await page.keyboard.press('Control+z')
  await expect(page.locator('.site-renderer__secao').first().locator('.site-componente--botao')).toHaveCount(1)
  await page.keyboard.press('Control+Shift+z')
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  const secoes = (estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture).paginas[0].secoes
  expect(secoes[0].componentes.some((componente) => componente.tipo === 'botao')).toBe(false)
  expect(secoes[1].componentes.some((componente) => componente.tipo === 'botao')).toBe(true)
})

test('posição livre e tamanho: arrastar, redimensionar, teclado e resultado igual no site publicado', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const estado = await abrirEditor(page)
  await abrirConfiguracoes(page, 'Tipo e segmento')
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption('produto')
  await fecharConfiguracoes(page)

  const botao = await selecionarNaPrevia(page, '.site-componente--botao')
  await escreverNaPrevia(botao.locator('.site-editavel'), 'Ver produto')
  await page.getByRole('button', { name: 'Mover livremente' }).click()
  const alca = page.getByRole('button', { name: 'Arrastar para posicionar livremente' })
  const origem = (await alca.boundingBox())!
  await page.mouse.move(origem.x + 13, origem.y + 13)
  await page.mouse.down()
  await page.mouse.move(origem.x + 13 + 120, origem.y + 13 + 40, { steps: 12 })
  await page.mouse.up()
  await expect.poll(() => botao.evaluate((el) => getComputedStyle(el).translate)).not.toBe('none')

  // Teclado: setas movem 1 px; Shift move 10 px.
  await botao.focus()
  const antes = await botao.evaluate((el) => el.style.getPropertyValue('--dx'))
  await page.keyboard.press('Shift+ArrowRight')
  await expect.poll(() => botao.evaluate((el) => el.style.getPropertyValue('--dx'))).not.toBe(antes)

  // Redimensiona pela alça da largura (botão ocupa 100% da célula antes).
  const largura = (await botao.boundingBox())!.width
  const alcaDeLargura = page.getByRole('button', { name: 'Redimensionar a largura' })
  const caixaDaAlca = (await alcaDeLargura.boundingBox())!
  await page.mouse.move(caixaDaAlca.x + 6, caixaDaAlca.y + 14)
  await page.mouse.down()
  await page.mouse.move(caixaDaAlca.x + 6 - 40, caixaDaAlca.y + 14, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => (await botao.boundingBox())!.width).toBeLessThan(largura)
  await page.screenshot({ path: `${PASTA_DE_CAPTURAS}/previa-posicao-livre.png` })

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  const salvo = estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture
  const salvoBotao = salvo.paginas[0].secoes.flatMap((secao) => secao.componentes).find((componente) => componente.tipo === 'botao') as unknown as { estilo?: Record<string, number | boolean> }
  expect(salvoBotao.estilo?.posicaoLivre).toBe(true)
  expect(Number(salvoBotao.estilo?.deslocamentoX)).not.toBe(0)
  expect(Number(salvoBotao.estilo?.larguraPercentual)).toBeLessThan(100)

  // Site publicado depois de recarregar: mesma posição e mesmo tamanho.
  await page.route('**/api/v1/sites/site-teste', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(estado.obterPortfolio()) })
  })
  await page.goto('/p/site-teste')
  const publicado = page.frameLocator('iframe.prototype-frame').locator('.site-componente--botao').first()
  await expect(publicado).toBeVisible({ timeout: 20_000 })
  expect(await publicado.evaluate((el) => getComputedStyle(el).translate)).not.toBe('none')
  expect(await publicado.evaluate((el) => el.style.getPropertyValue('--w'))).toBe(String(salvoBotao.estilo?.larguraPercentual))

  // No celular a posição livre é ignorada: tudo volta ao fluxo normal.
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => publicado.evaluate((el) => getComputedStyle(el).translate)).toBe('none')
})

// ---------------------------------------------------------------------------------------------
// Opções de design pelo painel Aparência: fonte, hero, cabeçalho, cards, botões, fundo e paletas.
// ---------------------------------------------------------------------------------------------
async function abrirGrupo(page: Page, titulo: string) {
  await expect(page.locator('.aparencia').getByRole('heading', {name:titulo,exact:true})).toBeVisible()
}
const grupoDeOpcoes = (page: Page, nome: string) => page.getByRole('group', { name: nome })

test('opções de design: variações de bloco, tipografia, fundo e paletas persistem e aparecem no site publicado', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const estado = await abrirEditor(page)
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: 'Cardápio', exact: true }).click()
  await escreverNaPrevia(
    page.locator('.site-renderer__secao--hero .site-componente--titulo .site-editavel').first(),
    'Cardápio da casa',
  )
  await page.getByRole('button', { name: /Aparência/ }).click()
  const raiz = page.locator('.site-renderer')
  await page.getByRole('group', { name: 'Aplicar em' }).getByRole('button', { name: 'Site inteiro' }).click()

  await abrirGrupo(page, 'Layout')
  await grupoDeOpcoes(page, 'Hero (abertura)').getByRole('button', { name: 'Fundo cheio' }).click()
  await expect(raiz.locator('.site-renderer__secao--hero')).toHaveAttribute('data-hero', 'fundo-cheio')
  await grupoDeOpcoes(page, 'Cabeçalho').getByRole('button', { name: 'Lateral' }).click()
  await expect(raiz).toHaveAttribute('data-cabecalho', 'lateral')
  for (const [rotulo, valor] of [['Degrau', 'degrau'], ['Zigue-zague', 'zigue-zague']]) {
    await grupoDeOpcoes(page, 'Divisor entre seções').getByRole('button', { name: rotulo }).click()
    await expect(raiz.locator('.site-renderer__secao').first()).toHaveAttribute('data-divisor', valor)
  }
  await grupoDeOpcoes(page, 'Divisor entre seções').getByRole('button', { name: 'Diagonal' }).click()
  await expect(raiz.locator('.site-renderer__secao').first()).toHaveAttribute('data-divisor', 'diagonal')
  await grupoDeOpcoes(page, 'Rodapé').getByRole('button', { name: 'Colunas', exact: true }).click()
  await expect(raiz).toHaveAttribute('data-rodape', 'colunas')

  await abrirGrupo(page, 'Estilo dos componentes')
  await grupoDeOpcoes(page, 'Cards').getByRole('button', { name: 'Vidro' }).click()
  await grupoDeOpcoes(page, 'Botões').getByRole('button', { name: 'Gradiente' }).click()
  await expect(raiz.locator('.site-renderer__secao').first()).toHaveAttribute('data-cards', 'vidro')
  await expect(raiz.locator('.site-renderer__secao').first()).toHaveAttribute('data-botoes', 'gradiente')

  await abrirGrupo(page, 'Tipografia')
  await grupoDeOpcoes(page, 'Pares de fonte prontos').getByRole('button', { name: 'Luxo' }).click()
  expect(await raiz.evaluate((el) => getComputedStyle(el).getPropertyValue('--site-heading-font'))).toContain('Didot')
  await page.getByRole('group', { name: 'Tamanho do texto' }).getByRole('button', { name: 'Grande' }).click()
  await expect(raiz).toHaveAttribute('data-escala', 'grande')
  await page.getByText('Mais opções').first().click()
  await page.getByLabel('Títulos em maiúsculas').check()
  await expect(raiz).toHaveAttribute('data-caixa-titulos', 'maiusculas')

  await abrirGrupo(page, 'Fundo')
  await page.getByRole('list', { name: 'Tipo de fundo' }).getByRole('button', { name: 'Aurora' }).click()
  await expect(raiz).toHaveAttribute('data-fundo', 'aurora')
  expect(await raiz.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('radial-gradient')
  await page.getByRole('list', { name: 'Tipo de fundo' }).getByRole('button', { name: 'Grade' }).click()
  await expect(page.getByText('Escala do padrão')).toBeVisible()

  await abrirGrupo(page, 'Identidade visual')
  const antes = await raiz.evaluate((el) => getComputedStyle(el).getPropertyValue('--site-button'))
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  expect(await raiz.evaluate((el) => getComputedStyle(el).getPropertyValue('--site-button'))).not.toBe(antes)
  await page.getByRole('button', { name: /Ver todas as \d+ paletas/ }).click()
  expect(await page.getByRole('list', { name: 'Paletas sugeridas' }).getByRole('button').count()).toBeGreaterThanOrEqual(24)
  await page.getByRole('button', { name: /Surpreenda-me/ }).click()
  await page.screenshot({ path: `${PASTA_DE_CAPTURAS}/opcoes-de-design.png` })

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  const salvo = (estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture).aparencia
  for (const campo of ['varianteDoHero', 'varianteDoCabecalho', 'estiloDosCards', 'estiloDosBotoes', 'divisorDeSecao', 'varianteDoRodape', 'fonteDosTitulos', 'tipoDeFundo']) {
    expect(salvo[campo], campo).toBeTruthy()
  }
  // O que foi salvo é o que o site publicado mostra.
  await page.route('**/api/v1/sites/site-teste', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(estado.obterPortfolio()) })
  })
  await page.goto('/p/site-teste')
  const publicado = page.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(publicado).toHaveAttribute('data-cabecalho', String(salvo.varianteDoCabecalho), { timeout: 20_000 })
  await expect(publicado).toHaveAttribute('data-fundo', String(salvo.tipoDeFundo))
  await expect(publicado.locator('.site-renderer__secao').first()).toHaveAttribute('data-cards', String(salvo.estiloDosCards))
})

test('uma seção sobrescreve cards e botões do site e volta a herdar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await abrirEditor(page)
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: 'Software', exact: true }).click()
  await page.getByRole('button', { name: /Aparência/ }).click()
  await abrirGrupo(page, 'Estilo dos componentes')
  await grupoDeOpcoes(page, 'Cards').getByRole('button', { name: 'Com borda' }).click()
  await page.getByRole('button', { name: 'Seção', exact: true }).click()
  await abrirGrupo(page, 'Estilo dos componentes')
  await grupoDeOpcoes(page, 'Cards').getByRole('button', { name: 'Contornado' }).click()
  const secoes = page.locator('.site-renderer__secao')
  await expect(secoes.first()).toHaveAttribute('data-cards', 'contornado')
  await expect(secoes.nth(1)).toHaveAttribute('data-cards', 'borda')
  await grupoDeOpcoes(page, 'Cards').getByRole('button', { name: 'Do site' }).click()
  await expect(secoes.first()).toHaveAttribute('data-cards', 'borda')
})

// ---------------------------------------------------------------------------------------------
// Reuso de padrão: o mesmo design-base vira 6 identidades só trocando conteúdo e visual.
// ---------------------------------------------------------------------------------------------
test('mesma landing (hero, 3 destaques, catálogo, depoimento, contato) reaproveitada em 6 produtos', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const base: WebsiteFixture = criarSiteEmBranco()
  const id = (n: string) => `base-${n}`
  const comp = (n: string, tipo: string, titulo: string, texto = '', itens: string[] = [], extra: Record<string, unknown> = {}) =>
    ({ id: id(n), tipo, titulo, texto, link: '', midia: '', itens, preco: '', ...extra })
  base.tipo = 'produto'
  base.aparencia = { ...base.aparencia, composicao: 'panoramica' } as typeof base.aparencia
  base.paginas[0].secoes = [
    { id: 's-hero', titulo: 'Abertura', visivel: true, componentes: [comp('h1', 'titulo', 'Título do produto'), comp('h2', 'texto', 'Promessa em uma frase', 'Promessa em uma frase'), comp('h3', 'botao', 'Quero conhecer')] },
    { id: 's-dest', titulo: 'Destaques', visivel: true, componentes: [comp('d1', 'grade', 'O que oferecemos', '', ['Primeiro destaque', 'Segundo destaque', 'Terceiro destaque'])] },
    { id: 's-cat', titulo: 'Catálogo', visivel: true, componentes: [comp('c1', 'catalogo', 'Nossas opções', '', ['Opção A | R$ 10 | Descrição A', 'Opção B | R$ 20 | Descrição B', 'Opção C | R$ 30 | Descrição C'])] },
    { id: 's-dep', titulo: 'Depoimento', visivel: true, componentes: [comp('p1', 'cartao', 'Cliente satisfeito', 'Gostei muito do resultado.')] },
    { id: 's-con', titulo: 'Contato', visivel: true, componentes: [comp('t1', 'contato', 'Fale com a gente')] },
  ]
  const estrutura = (site: WebsiteFixture) => JSON.stringify(site.paginas[0].secoes.map((secao) => [secao.id, secao.componentes.map((c) => c.tipo)]))
  const estrutura0 = estrutura(base)
  const estado = await abrirEditor(page, base)

  const identidades = [
    { nome: 'Açaí do Porto', paleta: /Açaí/, par: 'Amigável', hero: 'Centralizado', cards: 'Com sombra', botoes: 'Pílula', fundo: 'Mesh', texto: 'Açaí cremoso feito na hora' },
    { nome: 'Passo Firme', paleta: /Moda/, par: 'Luxo', hero: 'Fundo cheio', cards: 'Plano', botoes: 'Contorno', fundo: 'Papel', texto: 'Sapatos feitos à mão' },
    { nome: 'Curso Aprender', paleta: /Azul royal/, par: 'Corporativo', hero: 'Dividido', cards: 'Com borda', botoes: 'Cheio', fundo: 'Grade', texto: 'Aprenda no seu ritmo' },
    { nome: 'NuvemApp', paleta: /Noturno/, par: 'Técnico', hero: 'Cartão flutuante', cards: 'Vidro', botoes: 'Gradiente', fundo: 'Aurora', texto: 'Automatize seu time' },
    { nome: 'Clínica Vida', paleta: /Menta/, par: 'Elegante', hero: 'Minimalista', cards: 'Contornado', botoes: 'Sublinhado', fundo: 'Pontos', texto: 'Cuidado que acolhe' },
    { nome: 'Alvo Consultoria', paleta: /Carvão/, par: 'Clássico', hero: 'Editorial grande', cards: 'Plano', botoes: 'Quadrado', fundo: 'Granulado', texto: 'Estratégia com resultado' },
  ]
  const assinaturas: string[] = []
  for (const [indice, identidade] of identidades.entries()) {
    await page.reload()
    await expect(page.locator('.site-renderer')).toBeVisible()
    // Conteúdo: escrito direto na prévia.
    const titulo = page.locator('.site-componente--titulo .site-editavel').first()
    await titulo.click()
    await page.keyboard.press('Control+A')
    await page.keyboard.type(identidade.nome)
    await page.keyboard.press('Enter')
    await expect(page.locator('.site-componente--titulo').first()).toContainText(new RegExp(identidade.nome, 'i'))
    const frase = page.locator('.site-componente--texto .site-editavel').first()
    await frase.click()
    await page.keyboard.press('Control+A')
    await page.keyboard.type(identidade.texto)
    await page.keyboard.press('Enter')

    // Visual: só opções do painel Aparência.
    await page.getByRole('button', { name: /Aparência/ }).click()
    await page.getByRole('button', { name: 'Site inteiro' }).click()
    await abrirGrupo(page, 'Identidade visual')
    const botaoVerTodas = page.getByRole('button', { name: /Ver todas as \d+ paletas/ })
    if (await botaoVerTodas.count()) await botaoVerTodas.click()
    await page.getByRole('list', { name: 'Paletas sugeridas' }).getByRole('button', { name: identidade.paleta }).first().click()
    await abrirGrupo(page, 'Tipografia')
    await grupoDeOpcoes(page, 'Pares de fonte prontos').getByRole('button', { name: identidade.par, exact: true }).click()
    await abrirGrupo(page, 'Layout')
    await grupoDeOpcoes(page, 'Hero (abertura)').getByRole('button', { name: identidade.hero, exact: true }).click()
    await abrirGrupo(page, 'Estilo dos componentes')
    await grupoDeOpcoes(page, 'Cards').getByRole('button', { name: identidade.cards, exact: true }).click()
    await grupoDeOpcoes(page, 'Botões').getByRole('button', { name: identidade.botoes, exact: true }).click()
    await abrirGrupo(page, 'Fundo')
    await page.getByRole('list', { name: 'Tipo de fundo' }).getByRole('button', { name: identidade.fundo, exact: true }).click()
    await page.getByRole('button', { name: /Conteúdo/ }).click()

    const raiz = page.locator('.site-renderer')
    const assinatura = await raiz.evaluate((el) => {
      const estilo = getComputedStyle(el)
      const hero = el.querySelector('.site-renderer__secao--hero')
      return JSON.stringify({
        fonteDosTitulos: estilo.getPropertyValue('--site-heading-font'),
        fonteDoTexto: estilo.fontFamily,
        cor: estilo.getPropertyValue('--site-button'),
        fundo: el.getAttribute('data-fundo'),
        hero: hero?.getAttribute('data-hero'),
        cards: el.querySelector('.site-renderer__secao')?.getAttribute('data-cards'),
        botoes: el.querySelector('.site-renderer__secao')?.getAttribute('data-botoes'),
      })
    })
    assinaturas.push(assinatura)
    await page.waitForTimeout(250)
    await page.locator('.site-editor__moldura').screenshot({ path: `${PASTA_DE_CAPTURAS}/reuso-${indice + 1}-${identidade.nome.replace(/\W+/g, '-')}.png` })
  }
  // Seis identidades distintas em fonte, cor, hero, cards, botão e fundo ...
  expect(new Set(assinaturas).size).toBe(6)
  for (const campo of ['fonteDosTitulos', 'cor', 'fundo', 'hero', 'botoes']) {
    expect(new Set(assinaturas.map((item) => JSON.parse(item)[campo])).size, campo).toBeGreaterThanOrEqual(5)
  }
  // ... com a estrutura intacta: mesmas seções, mesmos componentes, na mesma ordem (nada foi recriado).
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()
  expect(estrutura(estado.obterUltimoConteudoSalvo()?.website as WebsiteFixture)).toBe(estrutura0)
})

// ---------------------------------------------------------------------------------------------
// Sem sobreposição: painel, prévia, barra da conta, barra contextual, cabeçalho e rodapé do painel.
// ---------------------------------------------------------------------------------------------
type Retangulo = { x: number; y: number; width: number; height: number }
const sobrepoe = (a: Retangulo | null, b: Retangulo | null) =>
  Boolean(a && b && a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1)

for (const largura of [1440, 1024, 390]) {
  test(`sem sobreposição: abas e elemento selecionado em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 })
    await abrirEditor(page)
    await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: 'Produto', exact: true }).click()

    const medir = async () => {
      const caixa = async (seletor: string) => (await page.locator(seletor).count()) ? page.locator(seletor).first().boundingBox() : null
      return {
        painel: await caixa('.site-editor__lateral'),
        previa: await caixa('.site-editor__previa'),
        conta: await caixa('.barra-conta'),
        contextual: await caixa('.pi-barra'),
        cabecalho: await caixa('.site-editor__cabecalho'),
        rodape: await caixa('.site-editor__rodape'),
      }
    }
    const verificar = async (estadoDaTela: string) => {
      // Mede só depois de o layout assentar: fontes carregadas e caixas do painel e da barra da conta iguais em dois quadros seguidos.
      await page.evaluate(() => document.fonts.ready)
      await page.waitForFunction(() => new Promise<boolean>((resolver) => {
        const ler = () => ['.site-editor__lateral', '.barra-conta', '.pi-barra'].map((seletor) => {
          const caixa = document.querySelector(seletor)?.getBoundingClientRect()
          return caixa ? [caixa.x, caixa.y, caixa.width, caixa.height].join(',') : ''
        }).join('|')
        const antes = ler()
        requestAnimationFrame(() => requestAnimationFrame(() => resolver(ler() === antes)))
      }))
      const c = await medir()
      expect(sobrepoe(c.cabecalho, c.rodape), `${estadoDaTela}: cabeçalho × rodapé do painel`).toBe(false)
      expect(sobrepoe(c.painel, c.previa), `${estadoDaTela}: painel × prévia`).toBe(false)
      expect(sobrepoe(c.conta, c.painel), `${estadoDaTela}: barra da conta × painel`).toBe(false)
      expect(sobrepoe(c.contextual, c.painel), `${estadoDaTela}: barra contextual × painel`).toBe(false)
      expect(sobrepoe(c.contextual, c.conta), `${estadoDaTela}: barra contextual × barra da conta`).toBe(false)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${estadoDaTela}: rolagem horizontal`).toBeLessThanOrEqual(largura)
      await page.screenshot({ path: `${PASTA_DE_CAPTURAS}/sem-sobreposicao-${largura}-${estadoDaTela.replace(/\W+/g, '-')}.png` })
    }

    await verificar('conteudo')
    await page.getByRole('button', { name: /Aparência/ }).click()
    await verificar('aparencia')
    await page.getByRole('button', { name: /Conteúdo/ }).click()
    const botao = page.locator('.site-componente--botao').first()
    await botao.scrollIntoViewIfNeeded()
    const caixa = (await botao.boundingBox())!
    await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
    await expect(page.getByRole('toolbar', { name: 'Ações do elemento selecionado' })).toBeVisible()
    await verificar('elemento-selecionado')
    // A barra contextual não pode tapar o elemento selecionado.
    const contextual = (await page.locator('.pi-barra').boundingBox())!
    const selecionado = (await botao.boundingBox())!
    expect(sobrepoe(contextual, selecionado), 'barra contextual × elemento selecionado').toBe(false)
    await page.getByRole('button', { name: /Aparência/ }).click()
    await verificar('aparencia-elemento')
  })
}


test('cena sincronizada e progresso de rolagem no site público', async ({page})=>{
  const site=criarSiteEmBranco() as WebsiteFixture & {aparencia:Record<string,unknown>}
  site.aparencia={...site.aparencia,movimento:'suave',animacaoDeEntrada:'nenhuma'}
  const c=(id:string,titulo:string,estilo:Record<string,unknown>={})=>({id,tipo:'titulo',titulo,texto:'',link:'',midia:'',itens:[],preco:'',estilo})
  site.paginas[0].secoes=[
   {id:'espaco',titulo:'Abertura',visivel:true,estilo:{alturaMinima:1200},componentes:[c('a','Primeira seção')]},
   {id:'cena',titulo:'Cena',visivel:true,estilo:{alturaMinima:1100},componentes:[
    c('b','Primeira faixa',{animacaoDeEntrada:'zoom',gatilhoLocal:'secao',atrasoLocalMs:100,duracaoLocalMs:300}),
    c('c','Segunda faixa',{animacaoDeEntrada:'esquerda',gatilhoLocal:'secao',atrasoLocalMs:600,duracaoLocalMs:300})]},
   {id:'progresso',titulo:'Progresso',visivel:true,componentes:[c('d','Acompanhe a rolagem',{animacaoDeEntrada:'deslizar',gatilhoLocal:'rolagem',intensidadeLocal:80})]},
   {id:'final',titulo:'Final',visivel:true,estilo:{alturaMinima:1100},componentes:[c('e','Final')]}
  ]
  await page.route('**/api/v1/sites/site-teste',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({endereco:'site-teste',publicado:true,revisao:1,conteudo:{website:site,profile:{name:''}}})}))
  await page.setViewportSize({width:1280,height:720})
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/p/site-teste')
  const quadro=page.frameLocator('iframe.prototype-frame')
  const faixas=quadro.locator('#cena [data-gatilho=secao]')
  await expect(faixas).toHaveCount(2)
  await expect(faixas.first()).toHaveCSS('opacity','0')
  await expect(faixas.last()).toHaveCSS('opacity','0')
  await quadro.locator('#cena').evaluate(el=>el.scrollIntoView({block:'start'}))
  await expect(faixas.first()).toHaveClass(/is-visivel/)
  await expect(faixas.last()).toHaveClass(/is-visivel/)
  await expect(faixas.first()).toHaveCSS('opacity','1')
  await expect(faixas.last()).toHaveCSS('opacity','1')
  const alvo=quadro.locator('#progresso [data-gatilho=rolagem]')
  const suportado=await alvo.evaluate(el=>el.ownerDocument.defaultView!.CSS.supports('animation-timeline','view()'))
  expect(suportado).toBe(true)
  await expect(alvo).toHaveCSS('animation-name','site-progresso-entrada')
  const mover=async(fracao:number)=>alvo.evaluate((el,p)=>{const w=el.ownerDocument.defaultView!;const r=el.getBoundingClientRect();w.scrollBy(0,r.top-(w.innerHeight-r.height*p))},fracao)
  await mover(.25)
  await expect.poll(()=>alvo.evaluate(el=>Number(getComputedStyle(el).opacity))).toBeGreaterThan(.05)
  await expect.poll(()=>alvo.evaluate(el=>Number(getComputedStyle(el).opacity))).toBeLessThan(.95)
  await mover(1.1)
  await expect.poll(()=>alvo.evaluate(el=>Number(getComputedStyle(el).opacity))).toBeGreaterThan(.95)
  await mover(.25)
  await expect.poll(()=>alvo.evaluate(el=>Number(getComputedStyle(el).opacity))).toBeLessThan(.95)
  await page.emulateMedia({reducedMotion:'reduce'})
  await expect(alvo).toHaveCSS('opacity','1')
})
