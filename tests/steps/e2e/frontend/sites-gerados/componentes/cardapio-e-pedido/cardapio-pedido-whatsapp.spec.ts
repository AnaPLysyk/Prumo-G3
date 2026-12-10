import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test'
import { criarSiteAcaiDaThais } from '../../../../../../../frontend/sites-gerados/modelos/modelo-acai-da-thais.ts'
import { configDoWhatsappPadrao } from '../../../../../../../frontend/sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido.ts'
import { criarSite } from '../../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import { criarSiteMvpAcai } from '../../../../../../../frontend/sites-gerados/modelos/modelo-mvp-acai.ts'

// Cardápio com pedido + WhatsApp: múltiplos sites por conta, validação do número, pedido do visitante,
// mensagem do WhatsApp idêntica ao pedido e isolamento entre visitantes e entre sites.
// Nenhuma mensagem é enviada: o teste só lê o link gerado (wa.me), sem abrir o WhatsApp.
test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(120_000)

const NUMERO_A = '5511999990001'
const NUMERO_B = '5521988880002'

async function criarConta(request: APIRequestContext, nome: string) {
  const email = `${nome.toLowerCase().replace(/\W+/g, '-')}-${Date.now()}@teste.local`
  const cadastro = await request.post('/api/v1/auth/register', { data: { nome, email, password: 'senha-segura-123' } })
  expect(cadastro.status()).toBe(202)
  const confirmacao = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  expect(confirmacao.status()).toBe(200)
  return { email, token: String((await confirmacao.json()).accessToken) }
}

// A API limita o envio de códigos de e-mail (40 por hora no servidor de teste, para toda a suíte):
// por isso os testes deste arquivo compartilham uma conta e só o teste do limite de sites usa outra.
let contaCompartilhada: Promise<{ email: string; token: string }> | null = null
const contaDoArquivo = (request: APIRequestContext) => (contaCompartilhada ??= criarConta(request, 'Açai QA'))

async function enderecosDaConta(request: APIRequestContext, token: string) {
  const lista = await (await request.get('/api/v1/me/sites', { headers: { Authorization: `Bearer ${token}` } })).json() as Array<{ endereco: string }>
  const primeiro = lista[0].endereco
  const segundo = lista[1]?.endereco ?? String((await (await request.post('/api/v1/me/sites', { headers: { Authorization: `Bearer ${token}` } })).json()).endereco)
  return { primeiro, segundo }
}

const cabecalho = (token: string) => ({ Authorization: `Bearer ${token}` })

function siteComWhatsapp(numero: string | null, nome = 'Açaí da Thaís') {
  const site = criarSiteAcaiDaThais()
  site.nome = nome
  if (numero !== null) {
    site.paginas[0].secoes[1].componentes.push({
      id: 'whatsapp-da-loja', tipo: 'whatsapp', titulo: 'WhatsApp', texto: '', link: '', midia: '', itens: [], preco: '',
      whatsapp: configDoWhatsappPadrao(numero),
    })
  }
  return site
}

async function publicar(request: APIRequestContext, token: string, endereco: string, website: unknown) {
  const atual = await request.get(`/api/v1/me/sites/rascunho?endereco=${endereco}`, { headers: cabecalho(token) })
  const dados = await atual.json()
  const salvo = await request.put(`/api/v1/me/sites/rascunho?endereco=${endereco}`, {
    headers: cabecalho(token),
    data: { revisaoEsperada: dados.revisao, conteudo: { ...dados.conteudo, website }, publicado: true },
  })
  // Fora da galeria /exemplos: outros testes contam os cartões dela e não podem ver estes sites.
  if (salvo.status() === 200) await request.put(`/api/v1/me/sites/exemplo?endereco=${endereco}`, { headers: cabecalho(token), data: { mostrar: false } })
  return salvo
}

async function abrirSite(browser: Browser, endereco: string) {
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 } })
  const pagina = await contexto.newPage()
  await pagina.goto(`/p/${endereco}`)
  const site = pagina.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(site.locator('.cardapio__produto').first()).toBeVisible({ timeout: 20_000 })
  return { pagina, site }
}

test('uma conta pode ter até 5 sites e o WhatsApp ativo exige número válido', async ({ request }) => {
  const { token } = await criarConta(request, 'Limite de Sites')
  const primeiro = await (await request.get('/api/v1/me/sites/rascunho', { headers: cabecalho(token) })).json()
  const enderecos = [String(primeiro.endereco)]
  for (let i = 0; i < 4; i += 1) {
    const novo = await request.post('/api/v1/me/sites', { headers: cabecalho(token) })
    expect(novo.status()).toBe(201)
    enderecos.push(String((await novo.json()).endereco))
  }
  expect((await request.post('/api/v1/me/sites', { headers: cabecalho(token) })).status()).toBe(409)
  expect(new Set(enderecos).size).toBe(5)

  // WhatsApp ativo sem número, ou com número fora do padrão, é recusado pelo servidor.
  for (const ruim of ['', '123', '11999998888', 'abc']) {
    const resposta = await publicar(request, token, enderecos[1], siteComWhatsapp(ruim))
    expect(resposta.status(), `número "${ruim}"`).toBe(400)
  }
  expect((await publicar(request, token, enderecos[1], siteComWhatsapp(NUMERO_A))).status()).toBe(200)
  // Sem componente de WhatsApp o site também é aceito (o número é opcional até o componente existir).
  expect((await publicar(request, token, enderecos[2], siteComWhatsapp(null))).status()).toBe(200)

  // Cada site guarda o próprio conteúdo: o site 2 tem WhatsApp, o 3 não, e o primeiro continua intacto.
  const lerWhatsapp = async (endereco: string) => {
    const dados = await (await request.get(`/api/v1/me/sites/rascunho?endereco=${endereco}`, { headers: cabecalho(token) })).json()
    const componentes = (dados.conteudo.website?.paginas?.[0]?.secoes ?? []).flatMap((s: { componentes: unknown[] }) => s.componentes) as Array<{ tipo: string; whatsapp?: { numero: string } }>
    return componentes.find((c) => c.tipo === 'whatsapp')?.whatsapp?.numero ?? null
  }
  expect(await lerWhatsapp(enderecos[1])).toBe(NUMERO_A)
  expect(await lerWhatsapp(enderecos[2])).toBeNull()
  expect(await lerWhatsapp(enderecos[0])).toBeNull()
})

test('visitante monta o pedido, confere os valores e o WhatsApp leva a mensagem exata; visitantes e sites não se misturam', async ({ request, browser }) => {
  const { token } = await contaDoArquivo(request)
  const { primeiro, segundo } = await enderecosDaConta(request, token)
  expect((await publicar(request, token, primeiro, siteComWhatsapp(NUMERO_A, 'Loja A'))).status()).toBe(200)
  expect((await publicar(request, token, segundo, siteComWhatsapp(NUMERO_B, 'Loja B'))).status()).toBe(200)

  const a1 = await abrirSite(browser, primeiro)
  const a2 = await abrirSite(browser, primeiro)
  const b = await abrirSite(browser, segundo)

  // Pedido vazio: nada de resumo, nada de botão do WhatsApp, nada de "dock".
  await expect(a1.site.locator('.cardapio__vazio')).toBeVisible()
  await expect(a1.site.locator('a.site-whatsapp')).toHaveCount(0)
  await expect(a1.site.locator('.cardapio__doca')).toHaveCount(0)

  // Visitante 1 monta: 2 × açaí 500 ml com morango + sorvete 300 ml, observação com acentos e símbolos.
  await a1.site.locator('[data-adicionar="acai-500"]').click()
  await a1.site.locator('[data-adicionar="acai-500"]').click()
  await a1.site.getByRole('button', { name: 'Sorvetes' }).click()
  await a1.site.locator('[data-adicionar="sorvete-300"]').click()
  await a1.site.getByRole('button', { name: 'Açaí', exact: true }).click()
  // Dois copos iguais, complementos diferentes: o primeiro leva morango; depois sobe a quantidade do primeiro.
  const copos = a1.site.locator('[data-item]')
  await expect(copos).toHaveCount(3)
  await copos.nth(0).getByLabel('Morango').check()
  await copos.nth(0).getByRole('button', { name: 'Aumentar quantidade' }).click()
  await copos.nth(1).getByRole('button', { name: 'Remover' }).click()
  await a1.site.locator('textarea').fill('Sem banana, por favor. Ação & coração 100%?')
  await expect(a1.site.locator('[data-total]')).toHaveText('R$ 48,00')

  const esperado = [
    'Oi, tudo bem? Eu gostaria de fazer um pedido com essas opções:',
    '',
    '1) Açaí 500 ml',
    'Quantidade: 2',
    'Adicionais por copo: Morango',
    'Subtotal: R$ 38,00',
    '',
    '2) Sorvete 300 ml',
    'Quantidade: 1',
    'Adicionais por copo: Nenhum',
    'Subtotal: R$ 10,00',
    '',
    'Observações: Sem banana, por favor. Ação & coração 100%?',
    '',
    'Total estimado: R$ 48,00',
  ].join('\n')
  // O texto das observações entra no pedido como transição do React (digitar não engasga): o link se atualiza logo em seguida.
  const lerHref = async () => (await a1.site.locator('a.site-whatsapp').getAttribute('href')) ?? ''
  await expect.poll(async () => decodeURIComponent((await lerHref()).split('?text=')[1] ?? '')).toBe(esperado)
  expect((await lerHref()).startsWith(`https://wa.me/${NUMERO_A}?text=`)).toBe(true)
  await a1.pagina.screenshot({ path: 'test-results/evidencias/acai-pedido-desktop.png' })

  // Isolamento: o visitante 2 (mesmo site) e o site B continuam sem pedido, e B aponta para o outro número.
  await expect(a2.site.locator('.cardapio__vazio')).toBeVisible()
  await expect(b.site.locator('.cardapio__vazio')).toBeVisible()
  await b.site.locator('[data-adicionar="acai-300"]').click()
  const hrefB = (await b.site.locator('a.site-whatsapp').getAttribute('href')) ?? ''
  expect(hrefB.startsWith(`https://wa.me/${NUMERO_B}?text=`)).toBe(true)
  expect(decodeURIComponent(hrefB.split('?text=')[1])).toContain('1) Açaí 300 ml')
  await expect(a2.site.locator('.cardapio__vazio')).toBeVisible()

  // Remover tudo esconde o resumo e o botão.
  await copos.nth(0).getByRole('button', { name: 'Remover' }).click()
  await a1.site.locator('[data-item]').getByRole('button', { name: 'Remover' }).click()
  await expect(a1.site.locator('[data-item]')).toHaveCount(0)
  await expect(a1.site.locator('a.site-whatsapp')).toHaveCount(0)
  await expect(a1.site.locator('.cardapio__vazio')).toBeVisible()

  // O conteúdo publicado não mudou com o pedido do visitante.
  const publicado = await (await request.get(`/api/v1/sites/${primeiro}`)).json()
  expect(JSON.stringify(publicado)).not.toContain('Sem banana')
  for (const item of [a1, a2, b]) await item.pagina.context().close()
})

// Abre o editor real já autenticado, com o primeiro site da conta em branco.
async function abrirEditorDaConta(page: Page, request: APIRequestContext) {
  const { token } = await contaDoArquivo(request)
  const { primeiro } = await enderecosDaConta(request, token)
  expect((await publicar(request, token, primeiro, criarSite('branco'))).status()).toBe(200)
  await page.goto('/')
  await page.evaluate((valor) => sessionStorage.setItem('portfolio_access_token', valor), token)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

test('proprietário monta cardápio e WhatsApp no editor: número obrigatório, salvo no servidor e editável depois', async ({ page, browser, request }) => {
  await abrirEditorDaConta(page, request)
  const editor = page.locator('.site-editor')

  await page.getByRole('button', {name:'Configurações do site e páginas',exact:true}).click()
  await page.getByRole('button', { name: '+ Seção' }).click()
  await page.getByRole('button', { name: '+ Elemento' }).click()
  const biblioteca = page.getByRole('group', { name: 'Biblioteca de elementos' })

  // Cardápio: adiciona, cria produto e complemento pelo painel.
  await biblioteca.getByRole('button', { name: 'Comercial', exact: true }).click()
  await biblioteca.getByRole('button', { name: /Cardápio com pedido/ }).click()
  await editor.locator('[data-novo-produto]').click()
  const detalheProduto = editor.locator('[data-produto-editor]').first()
  if(await detalheProduto.getAttribute('open')===null)await detalheProduto.locator('summary').click()
  await editor.getByLabel('Nome', { exact: true }).fill('Açaí')
  await editor.getByRole('textbox', { name: 'Tamanho' }).fill('500 ml')
  await editor.getByLabel('Preço (R$)').first().fill('16,00')
  await editor.getByLabel('Preço (R$)').first().blur()
  await editor.getByText('Complementos (0)').click()
  await editor.getByRole('button', { name: '+ Complemento' }).click()

  // WhatsApp: reabre a estrutura da mesma seção após editar os produtos.
  const voltar = page.getByRole('button', {name:'← Seção',exact:true})
  if (await voltar.isVisible()) await voltar.click()
  else await page.getByRole('button',{name:'Configurações do site e páginas',exact:true}).click()
  await page.getByRole('button', { name: '+ Elemento' }).click()
  await biblioteca.getByRole('button', { name: 'Contato', exact: true }).click()
  await biblioteca.getByRole('button', { name: /WhatsApp/ }).click()
  const formulario = page.getByRole('form', { name: 'Configurar WhatsApp' })
  const adicionar = formulario.getByRole('button', { name: 'Adicionar componente' })
  await expect(adicionar).toBeDisabled()
  await formulario.getByLabel(/Número comercial/).fill('11999998888')
  await expect(formulario.getByRole('status')).toContainText('55')
  await expect(adicionar).toBeDisabled()
  await formulario.getByLabel(/Número comercial/).fill('+55 (11) 99999-0003')
  await expect(adicionar).toBeEnabled()
  await adicionar.click()

  // Painel do componente: número salvo; número inválido não substitui o anterior.
  const numero = editor.getByLabel(/Número comercial/)
  await expect(numero).toHaveValue('5511999990003')
  await numero.fill('123')
  await expect(editor.getByText('O número anterior continua valendo')).toBeVisible()
  const fechar = page.getByRole('button', {name:'Fechar configurações',exact:true})
  if (await fechar.isVisible()) await fechar.click()

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()

  // Reabre e altera o destinatário pelo editor; republica na mesma URL.
  await page.reload()
  await expect(editor).toBeVisible({ timeout: 20_000 })
  await editor.getByRole('button', { name: /Camadas da página/ }).click()
  const whatsapp = editor.getByRole('region', {name:'Painel de camadas'}).locator('.camadas-alvo').filter({hasText:'WhatsApp'})
  await expect(whatsapp).toHaveCount(1)
  await whatsapp.click()
  const campo = editor.getByLabel(/Número comercial/)
  await expect(campo).toHaveValue('5511999990003')
  await campo.fill('+55 21 98888-0004')
  await expect(editor.getByText('Salvo no site: +5521988880004')).toBeVisible()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()

  // O visitante vê o produto criado e, ao pedir, o WhatsApp aponta para o número novo.
  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const link = ((await page.locator('.barra-aviso').innerText()).match(/https?:\/\/\S+/) ?? [''])[0]
  const visitante = await abrirSite(browser, new URL(link).pathname.replace(/^\/(?:p\/)?/, ''))
  await visitante.site.locator('[data-adicionar]').first().click()
  const href = (await visitante.site.locator('a.site-whatsapp').getAttribute('href')) ?? ''
  expect(href.startsWith('https://wa.me/5521988880004?text=')).toBe(true)
  expect(decodeURIComponent(href.split('?text=')[1])).toContain('1) Açaí 500 ml')
  expect(decodeURIComponent(href.split('?text=')[1])).toContain('Total estimado: R$ 16,00')
  await visitante.pagina.screenshot({ path: 'test-results/evidencias/acai-editor-publicado.png' })
})

test('site publicado não tem rolagem horizontal nas larguras principais e a cascata não bloqueia cliques', async ({ request, browser }) => {
  const { token } = await contaDoArquivo(request)
  const { primeiro } = await enderecosDaConta(request, token)
  expect((await publicar(request, token, primeiro, siteComWhatsapp(NUMERO_A))).status()).toBe(200)
  const erros: string[] = []
  for (const largura of [320, 375, 390, 768, 1024, 1366, 1440, 1920]) {
    const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: largura, height: largura < 800 ? 800 : 900 } })
    const pagina = await contexto.newPage()
    pagina.on('pageerror', (erro) => erros.push(erro.message))
    await pagina.goto(`/p/${primeiro}`)
    const site = pagina.frameLocator('iframe.prototype-frame').locator('.site-renderer')
    await expect(site.locator('.cardapio__produto').first()).toBeVisible({ timeout: 20_000 })
    // O quadro do site é rolado por dentro: confere o quadro e a página.
    const quadro = pagina.frames().find((f) => f !== pagina.mainFrame())!
    const sobra = await quadro.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    const sobraPagina = await pagina.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(sobra, `quadro em ${largura}px`).toBeLessThanOrEqual(0)
    expect(sobraPagina, `página em ${largura}px`).toBeLessThanOrEqual(0)
    // A camada de movimento é canvas e não captura cliques: o botão do cardápio continua clicável.
    await expect(site.locator('canvas.site-fluxo-cascata')).toHaveCount(1)
    if (largura === 1440) {
      await expect(site.locator('.site-renderer__sobretitulo')).toHaveText('Açaí da Thaís')
      await expect(site.locator('.site-renderer__rolar')).toContainText('Deslize para escolher')
      await expect(site.locator('.cardapio__cabecalho p')).toHaveText('Escolha seu tamanho e personalize seu copo.')
      await expect(site.locator('.site-renderer__topo a[href="#meu-pedido"]')).toHaveText('Meu pedido')
      await expect(site.locator('.site-renderer__rodape')).toContainText('Valores ilustrativos.')
    }
    await site.locator('[data-adicionar="acai-300"]').click()
    await expect(site.locator('[data-total]'), `total em ${largura}px`).toHaveText('R$ 12,00')
    await expect(site.locator('[data-quantidade]')).toHaveText('1')
    expect(await quadro.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `pedido aberto em ${largura}px`).toBeLessThanOrEqual(0)
    if ([320, 390, 1440].includes(largura)) await pagina.screenshot({ path: `test-results/evidencias/acai-${largura}.png` })
    await contexto.close()
  }
  expect(erros).toEqual([])
})

test('com "reduzir movimento" a cascata fica parada e o visitante pode pausar o movimento', async ({ request, browser }) => {
  const { token } = await contaDoArquivo(request)
  const { primeiro } = await enderecosDaConta(request, token)
  expect((await publicar(request, token, primeiro, siteComWhatsapp(NUMERO_A))).status()).toBe(200)

  const normal = await abrirSite(browser, primeiro)
  // No Açaí os controles ficam no rodapé, dentro de "Movimento", como no protótipo.
  await normal.site.locator('summary', { hasText: 'Movimento' }).click()
  const botao = normal.site.getByRole('button', { name: /movimento/i })
  await expect(botao).toHaveText('Pausar movimento')
  await botao.click()
  await expect(botao).toHaveText('Ativar movimento')
  await expect(botao).toHaveAttribute('aria-pressed', 'true')
  await normal.pagina.context().close()

  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, reducedMotion: 'reduce' })
  const pagina = await contexto.newPage()
  await pagina.goto(`/p/${primeiro}`)
  const site = pagina.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(site.locator('.cardapio__produto').first()).toBeVisible({ timeout: 20_000 })
  await expect(site.locator('canvas.site-fluxo-cascata')).toHaveCount(1)
  // Sem animação o botão de pausa não é necessário.
  await expect(site.getByRole('button', { name: /movimento/i })).toHaveCount(0)
  await contexto.close()
})

test('MVP Açaí: cardápio real com combos, preço riscado e limite de complementos inclusos', async ({ request, browser }) => {
  const { token } = await contaDoArquivo(request)
  const { primeiro } = await enderecosDaConta(request, token)
  const site = criarSiteMvpAcai()
  site.logo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR0YAAAAASUVORK5CYII='
  site.paginas[0].secoes[1].componentes.push({ id: 'whatsapp-da-loja', tipo: 'whatsapp', titulo: 'WhatsApp', texto: '', link: '', midia: '', itens: [], preco: '', whatsapp: { ...configDoWhatsappPadrao(NUMERO_A), solicitarEndereco: true } })
  expect((await publicar(request, token, primeiro, site)).status()).toBe(200)

  const { pagina, site: publicado } = await abrirSite(browser, primeiro)
  const marca = publicado.locator('.acai-thais__marca')
  await expect(marca).toHaveText(/^MVP\s*Açaí$/)
  await expect(marca.locator('small')).toHaveText('Açaí')
  const logo = publicado.locator('.site-renderer__marca > img')
  await expect(logo).toHaveCSS('width', '56px')
  await expect(logo).toHaveCSS('height', '56px')
  await pagina.setViewportSize({width:390,height:844})
  await expect(logo).toHaveCSS('width', '48px')
  await expect(logo).toHaveCSS('height', '48px')
  await expect(marca).toHaveText(/^MVP\s*Açaí$/)
  await pagina.setViewportSize({width:1440,height:900})
  await expect(publicado.locator('[data-apresentacao="abertura-de-loja"] .site-componente--titulo')).toHaveText(/Chuva de sabor\s+em cada copo\./, { useInnerText: true })
  await expect(publicado.locator('.cardapio__produto')).toHaveCount(4) // 3 tamanhos + o aviso "Entrega grátis"
  await expect(publicado.locator('.cardapio__nota')).toContainText('Entrega grátis')
  await publicado.getByRole('button', { name: 'Sorvetes' }).click()
  await expect(publicado.locator('[data-adicionar="sorvete-330"]')).toBeVisible()
  await expect(publicado.locator('[data-produto="sorvete-330"]')).toContainText('R$ 15,00')
  await expect(publicado.locator('[data-produto="sorvete-550"]')).toContainText('R$ 20,00')
  await publicado.getByRole('button', { name: 'Açaí', exact: true }).click()
  await expect(publicado.getByText('02 Açaís de 550 ml · 15% OFF')).toHaveCount(0) // só na aba Combos

  // Açaí de 330 ml leva 2 complementos inclusos; o terceiro fica bloqueado, mas os premium (pagos) continuam livres.
  await publicado.locator('[data-adicionar="acai-330"]').click()
  await publicado.getByLabel(/Endereço de entrega/).fill('Rua das Flores, 123 - Centro')
  const campoEndereco = publicado.getByLabel(/Endereço de entrega/)
  await expect(campoEndereco).toHaveValue('Rua das Flores, 123 - Centro')
  const copo = publicado.locator('[data-item]').first()
  await expect(copo.getByText('Complementos inclusos: 0 de 2')).toBeVisible()
  await copo.getByLabel('Banana').check()
  await copo.getByLabel('Granola').check()
  await expect(copo.getByText('Complementos inclusos: 2 de 2')).toBeVisible()
  await expect(copo.getByLabel('Amendoim')).toBeDisabled()
  await copo.getByLabel('Nutella Original®').check()
  await expect(publicado.locator('[data-total]')).toHaveText('R$ 25,90')

  // Combos: preço antigo riscado e complementos escolhidos por copo (os mesmos do açaí normal).
  await publicado.getByRole('button', { name: 'Combos' }).click()
  await expect(publicado.locator('.cardapio__preco-antigo').first()).toHaveText('De R$ 39,00')
  await publicado.locator('[data-adicionar="combo-super-01"]').click()
  await expect(publicado.locator('[data-item]').nth(1).locator('input[type="checkbox"]').first()).toBeVisible()
  await expect(publicado.locator('[data-total]')).toHaveText('R$ 60,90')

  const href = (await publicado.locator('a.site-whatsapp').getAttribute('href')) ?? ''
  const mensagem = decodeURIComponent(href.split('?text=')[1])
  for (const linha of ['1) Pequeno 330 ml', 'Adicionais por copo: Banana, Granola, Nutella Original®', 'Subtotal: R$ 25,90', '2) Combo Super 01', 'Subtotal: R$ 35,00', 'Recebimento: entrega no endereço\nRua das Flores, 123 - Centro', 'Total estimado: R$ 60,90']) {
    expect(mensagem, linha).toContain(linha)
  }
  await pagina.screenshot({ path: 'test-results/evidencias/mvp-acai-pedido.png' })
  await pagina.context().close()
})


test('fluxo visual: simulação no editor e WhatsApp na seção respeitam entrega e mensagem', async ({ request, page, browser }) => {
  const { token } = await criarConta(request, 'Fluxo Visual QA')
  const { primeiro } = await enderecosDaConta(request, token)
  const documento = siteComWhatsapp(NUMERO_A)
  const zap = documento.paginas[0].secoes[1].componentes.find(c=>c.tipo==='whatsapp')!
  zap.whatsapp = {...configDoWhatsappPadrao(NUMERO_A),posicao:'secao',perguntarEntrega:true,taxaEntregaCentavos:500,entregaGratisAPartirCentavos:3000}
  expect((await publicar(request,token,primeiro,documento)).status()).toBe(200)
  await page.goto('/')
  await page.evaluate(t=>sessionStorage.setItem('portfolio_access_token',t),token)
  await page.reload()
  const canvas=page.locator('.site-editor__moldura')
  await canvas.locator('[data-produto="acai-500"] h3').click()
  const fluxo=page.getByRole('region',{name:'Fluxo do pedido'})
  await expect(fluxo).toBeVisible()
  await fluxo.getByRole('button',{name:/WhatsApp/}).click()
  await expect(page.getByLabel(/Número comercial/).first()).toBeVisible()
  await fluxo.getByRole('button',{name:'Abrir mapa visual do pedido'}).click()
  const mapa=page.getByRole('dialog',{name:'Mapa visual do pedido'})
  await expect(mapa).toBeVisible()
  await mapa.getByRole('button',{name:/Como receber/}).click()
  const entrega=mapa.getByRole('checkbox',{name:'Oferecer entrega ou retirada'})
  await expect(entrega).toBeChecked()
  await entrega.uncheck()
  await expect(mapa.getByRole('button',{name:/Entrega no endereço/})).toHaveCount(0)
  await entrega.check()
  await mapa.getByRole('button',{name:/Entrega no endereço/}).click()
  await mapa.getByLabel('Taxa de entrega (R$)').fill('6,00')
  await mapa.getByLabel('Taxa de entrega (R$)').blur()
  await expect(mapa.getByRole('button',{name:/Entrega no endereço/})).toContainText('R$ 6,00')
  await mapa.getByRole('button',{name:'Adicionar bairro'}).click()
  await mapa.getByLabel('Bairro 1',{exact:true}).fill('Centro QA')
  await mapa.getByLabel('Bairro 1',{exact:true}).blur()
  await mapa.getByLabel('Taxa do bairro 1 (R$)').fill('8,00')
  await mapa.getByLabel('Taxa do bairro 1 (R$)').blur()
  await expect(mapa.getByRole('button',{name:/Entrega no endereço/})).toContainText('1 bairros atendidos')
  await mapa.getByRole('button',{name:/Revisar pedido/}).click()
  const total=mapa.getByRole('checkbox',{name:'Incluir total',exact:true})
  await total.uncheck()
  await expect(total).not.toBeChecked()
  await total.check()
  await page.setViewportSize({width:390,height:844})
  expect(await mapa.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  await mapa.getByRole('button',{name:'Fechar mapa do pedido'}).click()
  await page.setViewportSize({width:1440,height:900})
  await page.getByRole('button',{name:'Publicar',exact:true}).click()
  await expect(page.getByRole('status').filter({hasText:'Alterações salvas'})).toBeVisible()
  const salvo=await (await request.get('/api/v1/me/sites/rascunho?endereco='+primeiro,{headers:cabecalho(token)})).json()
  expect(salvo.conteudo.website.paginas[0].secoes[1].componentes.find(c=>c.tipo==='whatsapp').whatsapp.taxaEntregaCentavos).toBe(600)
  await fluxo.getByText('Simular pedido e mensagem',{exact:true}).click()
  await fluxo.getByLabel('Produto de teste').selectOption('acai-500')
  await fluxo.getByRole('button',{name:'Adicionar ao pedido de teste'}).click()
  await expect(fluxo.getByRole('status')).toContainText('Complete o pedido')
  await expect(fluxo.locator('.editor-fluxo-total')).toContainText('R$ 16,00')
  await fluxo.getByLabel('Bairro de teste').selectOption({label:'Centro QA · R$ 8,00'})
  await expect(fluxo.locator('.editor-fluxo-total')).toContainText('R$ 24,00')
  await fluxo.getByLabel('Recebimento de teste').selectOption('retirada')
  await expect(fluxo.getByRole('status')).toContainText('Nenhuma mensagem foi enviada')
  await expect(fluxo.locator('.editor-fluxo-total')).toContainText('R$ 16,00')
  const mensagem=fluxo.getByLabel('Prévia da mensagem WhatsApp')
  await expect(mensagem).toContainText('Recebimento: retirada na loja')
  await expect(mensagem).toContainText('Total estimado:')
  const visitante=await abrirSite(browser,primeiro)
  try {
    const publico=visitante.site
    await publico.locator('[data-adicionar="acai-500"]').click()
    await expect(publico.getByRole('button',{name:'Abrir WhatsApp',exact:true})).toBeDisabled()
    await publico.getByRole('button',{name:'Completar dados de entrega'}).click()
    await expect(publico.getByLabel(/Endereço de entrega/)).toBeFocused()
    await publico.getByLabel(/Endereço de entrega/).fill('Rua Exemplo, 123')
    await expect(publico.getByRole('button',{name:'Abrir WhatsApp',exact:true})).toBeDisabled()
    await expect(publico.getByRole('status').filter({hasText:'Selecione um bairro atendido'})).toBeVisible()
    await publico.getByRole('button',{name:'Completar dados de entrega'}).click()
    await expect(publico.getByLabel('Bairro de entrega')).toBeFocused()
    await publico.getByLabel('Bairro de entrega').selectOption({label:'Centro QA · R$ 8,00'})
    await expect(publico.locator('a.site-whatsapp')).toHaveAttribute('href',/wa\.me/)
    await expect(publico.locator('[data-total]')).toHaveText('R$ 24,00')
    await expect(publico.locator('.cardapio__frete')).toContainText('R$ 8,00')
    await publico.getByText('Conferir mensagem do WhatsApp',{exact:true}).click()
    const href=(await publico.locator('a.site-whatsapp').getAttribute('href'))!
    await expect(publico.locator('.cardapio__mensagem pre')).toHaveText(decodeURIComponent(href.split('?text=')[1]))
    await publico.getByLabel('Retirada na loja').check()
    await expect(publico.locator('[data-total]')).toHaveText('R$ 16,00')
    await expect(publico.locator('.cardapio__mensagem pre')).toHaveText(await mensagem.textContent()??'')
    // Intercepta o destino externo: comprova a abertura por clique sem enviar mensagem real.
    await visitante.pagina.context().route('https://wa.me/**', route=>route.fulfill({status:200,contentType:'text/plain',body:'WhatsApp interceptado para QA'}))
    const [popup] = await Promise.all([visitante.pagina.context().waitForEvent('page'), publico.locator('a.site-whatsapp').click()])
    await popup.waitForURL('https://wa.me/**')
    expect(new URL(popup.url()).searchParams.get('text')).toContain('Recebimento: retirada na loja')
    await popup.close()
    for(const width of [390,768,1440]){
      await visitante.pagina.setViewportSize({width,height:900})
      expect(await publico.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
    }
  }finally{await visitante.pagina.context().close()}
})


test('dois cardápios duplicados na mesma página mantêm pedidos e campos independentes', async ({request,browser})=>{
 test.skip(Boolean(process.env.BASE_URL),'Somente ambiente de teste local.')
 const {token}=await criarConta(request,'Cardápios independentes')
 const {primeiro}=await enderecosDaConta(request,token)
 const site=siteComWhatsapp(NUMERO_A,'Duas vitrines QA')
 const secao=site.paginas[0].secoes.find(s=>s.componentes.some(c=>c.tipo==='cardapio'))!
 const original=secao.componentes.find(c=>c.tipo==='cardapio')!
 const copia=structuredClone(original)
 copia.id='cardapio-copia-qa'
 copia.titulo='Segunda vitrine QA'
 const produto=copia.cardapio!.produtos.find(p=>p.id==='acai-300')!
 produto.nome='Copo especial QA'
 produto.precoCentavos=2300
 secao.componentes.push(copia)
 const whatsapp=site.paginas[0].secoes.flatMap(s=>s.componentes).find(c=>c.tipo==='whatsapp')!
 whatsapp.whatsapp!.perguntarEntrega=true
 site.paginas[0].titulo='Vitrines QA'
 site.paginas.push({id:'pagina-auxiliar-qa',titulo:'Sobre a loja QA',slug:'/sobre-qa',secoes:[{id:'secao-auxiliar-qa',titulo:'Sobre a loja',visivel:true,componentes:[{id:'texto-auxiliar-qa',tipo:'texto',titulo:'',texto:'Informações da loja QA',link:'',midia:'',itens:[],preco:'',exemplo:false}]}]})
 const publicado=await publicar(request,token,primeiro,site)
 expect(publicado.status(),await publicado.text()).toBe(200)
 const visita=await abrirSite(browser,primeiro)
 try{
  const menus=visita.site.locator('.site-componente--cardapio')
  await expect(menus).toHaveCount(2)
  const a=menus.nth(0),b=menus.nth(1)
  await a.locator('[data-adicionar="acai-300"]').click()
  await a.getByRole('radio',{name:'Retirada na loja'}).check()
  await expect(b.locator('[data-item]')).toHaveCount(0)
  await b.locator('[data-adicionar="acai-300"]').click()
  await expect(a.locator('[data-item]')).toHaveCount(1)
  await expect(b.locator('[data-item]')).toHaveCount(1)
  await expect(b.locator('[data-total]')).toHaveText('R$ 23,00')
  await expect(a.locator('[data-total]')).not.toHaveText('R$ 23,00')
  await expect(a.getByRole('radio',{name:'Retirada na loja'})).toBeChecked()
  await expect(b.getByRole('radio',{name:'Entrega no endereço'})).toBeChecked()
  await b.getByLabel('Endereço de entrega',{exact:true}).fill('Endereço de teste')
  const mensagem=async(m:typeof a)=>new URL((await m.locator('a.site-whatsapp').getAttribute('href'))!).searchParams.get('text')||''
  await expect.poll(()=>mensagem(b)).toContain('Copo especial QA')
  expect(await mensagem(a)).not.toContain('Copo especial QA')
  const ids=await visita.site.locator('[data-meu-pedido], textarea[id]').evaluateAll(es=>es.map(e=>e.id))
  expect(new Set(ids).size).toBe(ids.length)
  const alvo=await b.locator('[data-meu-pedido]').getAttribute('id')
  await expect(visita.site.locator('[data-link-pedido]').first()).toHaveAttribute('href','#'+alvo)
  await b.getByRole('button',{name:/Remover .* do pedido/}).click()
  await expect(b.locator('[data-item]')).toHaveCount(0)
  await expect(a.locator('[data-item]')).toHaveCount(1)
  const nav=visita.site.getByRole('navigation',{name:'Navegação do site'})
  await nav.getByRole('link',{name:'Sobre a loja QA',exact:true}).click()
  await expect(menus).toHaveCount(0)
  await nav.getByRole('link',{name:'Vitrines QA',exact:true}).click()
  await expect(a.locator('[data-item]')).toHaveCount(1)
  await expect(a.getByRole('radio',{name:'Retirada na loja'})).toBeChecked()
  await a.locator('[data-adicionar="acai-300"]').click()
  await expect(a.locator('[data-item]')).toHaveCount(2)
  const itens=await a.locator('[data-item]').evaluateAll(es=>es.map(e=>e.getAttribute('data-item')))
  expect(new Set(itens).size).toBe(2)
  await expect(b.locator('[data-item]')).toHaveCount(0)
 }finally{await visita.pagina.context().close()}
})

test('links de contato do cardapio abrem WhatsApp fora do iframe', async ({ request, browser }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Somente ambiente de teste local.')
  const { token } = await contaDoArquivo(request)
  const { primeiro } = await enderecosDaConta(request, token)
  const documento = siteComWhatsapp(NUMERO_A)
  documento.paginas[0].secoes[1].componentes.push({
    id: 'contato-qa', tipo: 'botao', titulo: 'Contato QA', texto: '', link: '', midia: '', itens: [], preco: ''
  })
  expect((await publicar(request, token, primeiro, documento)).status()).toBe(200)
  const { pagina, site } = await abrirSite(browser, primeiro)
  try {
    const contexto = pagina.context()
    await contexto.route('https://wa.me/**', route => route.fulfill({ status: 200, contentType: 'text/plain', body: 'WhatsApp QA' }))
    for (const link of [site.locator('.site-renderer__rodape a[href^="https://wa.me/"]'), site.getByRole('link', {name: 'Contato QA', exact: true})]) {
      await expect(link).toHaveAttribute('href', 'https://wa.me/' + NUMERO_A)
      await expect(link).toHaveAttribute('target', '_blank')
      const [popup] = await Promise.all([contexto.waitForEvent('page'), link.click()])
      await popup.waitForURL('https://wa.me/' + NUMERO_A)
      await popup.close()
    }
    await expect(site.locator('.cardapio__produto').first()).toBeVisible()
  } finally { await pagina.context().close() }
})

test('MVP Acai: editor e publicado exibem uma marca e o mesmo titulo formatado', async ({ request, page, browser }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Somente ambiente local.')
  const { token } = await contaDoArquivo(request)
  const { primeiro } = await enderecosDaConta(request, token)
  const documento = criarSiteMvpAcai(NUMERO_A)
  documento.logo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR0YAAAAASUVORK5CYII='
  documento.legenda = ''
  expect((await publicar(request, token, primeiro, documento)).status()).toBe(200)
  await page.goto('/')
  await page.evaluate(t => sessionStorage.setItem('portfolio_access_token', t), token)
  await page.reload()
  await expect(page.locator('.site-renderer__marca > .site-editavel')).toBeVisible({timeout: 20000})
  await expect(page.locator('.site-renderer__marca > img')).toHaveCount(1)
  await expect(page.locator('.site-renderer__marca .site-editavel')).toHaveCount(1)
  await expect(page.locator('.site-renderer__legenda')).toHaveCount(0)
  const marca = page.locator('.site-renderer__marca > .site-editavel')
  expect(await marca.evaluate(e => getComputedStyle(e, '::before').content)).toBe('"MVP"')
  const titulo = page.locator('[data-apresentacao="abertura-de-loja"] .site-componente--titulo')
  await expect(titulo.locator('.site-titulo-formatado')).toBeVisible()
  const editavel = titulo.locator('.site-editavel')
  await expect(editavel).toHaveCSS('opacity', '0')
  await editavel.focus()
  await expect(editavel).toHaveCSS('opacity', '1')
  await editavel.blur()
  await expect(editavel).toHaveCSS('opacity', '0')
  // Igual viewport real: o emulador usa iframe de 1440x900, como o visitante.
  await page.getByRole('button', {name:'Computador', exact:true}).hover()
  await page.getByRole('button', {name:/Notebook amplo/}).click()
  const quadro = page.frameLocator('iframe[title="Prévia responsiva do site"]')
  const editado = quadro.locator('.site-titulo-formatado')
  await expect(editado).toBeVisible()
  const visitante = await abrirSite(browser, primeiro)
  try {
    const publicado = visitante.site.locator('.site-titulo-formatado')
    await expect(publicado).toBeVisible()
    await expect(visitante.site.locator('.site-renderer__marca > img')).toHaveCount(1)
    await expect(visitante.site.locator('.acai-thais__marca')).toHaveText(/MVP\s*Açaí/)
    await expect(visitante.site.locator('.site-renderer__legenda')).toHaveCount(0)
    const medir = (el: Element) => ({texto:(el as HTMLElement).innerText, cor:getComputedStyle(el.querySelector('em')!).color, tamanho:getComputedStyle(el).fontSize})
    expect(await editado.evaluate(medir)).toEqual(await publicado.evaluate(medir))
  } finally { await visitante.pagina.context().close() }
})

test('MVP Acai: cascata acompanha rolagem em todos os 12 dispositivos e na publicacao', async ({ request, page, browser }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Somente ambiente local.')
  test.setTimeout(240000)
  const { token } = await contaDoArquivo(request)
  const { primeiro } = await enderecosDaConta(request, token)
  expect((await publicar(request, token, primeiro, criarSiteMvpAcai(NUMERO_A))).status()).toBe(200)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.evaluate(t => sessionStorage.setItem('portfolio_access_token', t), token)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({timeout: 20000})
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, reducedMotion: 'reduce', viewport: {width:360,height:800} })
  const visitante = await contexto.newPage()
  const perfis = [
    ['Celular','Android compacto',360,800], ['Celular','iPhone 13 / 14',390,844],
    ['Celular','Android amplo',412,915], ['Celular','iPhone 15 Pro Max',430,932], ['Celular','iPhone SE',375,667],
    ['Tablet','iPad 9,7',768,1024], ['Tablet','iPad Air',820,1180], ['Tablet','iPad Pro 12,9',1024,1366],
    ['Computador','Notebook compacto',1280,800], ['Computador','Notebook HD',1366,768],
    ['Computador','Notebook amplo',1440,900], ['Computador','Desktop Full HD',1920,1080],
  ] as const
  const dimensoes = (el: Element) => {
    const c = el as HTMLCanvasElement
    return [c.clientWidth, c.clientHeight]
  }
  const fotoNaTela = (el: Element) => {
    const c = el as HTMLCanvasElement
    const g = c.getContext('2d')!
    const d = g.getImageData(0,0,c.width,c.height).data
    let pixels = 0, total = 0
    for (let y=0;y<c.height;y+=12) for(let x=0;x<Math.floor(c.width*.24);x+=12) {
      total++; if(d[(y*c.width+x)*4+3]>100) pixels++
    }
    return pixels/total
  }
  try {
    await visitante.goto('/'+primeiro)
    const publicado = visitante.frameLocator('iframe.prototype-frame')
    const canvasPublico = publicado.locator('canvas.site-fluxo-cascata')
    for (const [categoria,nome,largura,altura] of perfis) {
      await test.step(nome + ' '+largura+'x'+altura, async () => {
        await page.getByRole('button',{name:categoria,exact:true}).hover()
        await page.getByRole('button',{name:new RegExp(nome)}).click()
        const quadro = page.frameLocator('.site-editor__emulador iframe')
        const canvas = quadro.locator('canvas.site-fluxo-cascata')
        await expect(canvas).toHaveCount(1)
        await expect.poll(()=>canvas.evaluate(dimensoes)).toEqual([largura,altura])
        const moldura = quadro.locator('#prumo-emulador-conteudo')
        await moldura.evaluate(e=>e.scrollTop=0)
        await expect.poll(()=>canvas.evaluate(fotoNaTela)).toBeGreaterThan(.02)
        await moldura.evaluate(e=>e.scrollTop=e.scrollHeight)
        await expect.poll(()=>canvas.evaluate(e=>({topo:parseFloat((e as HTMLElement).style.top),rolagem:e.closest('#prumo-emulador-conteudo')!.scrollTop}))).toEqual(await moldura.evaluate(e=>({topo:e.scrollTop,rolagem:e.scrollTop})))
        await expect.poll(()=>canvas.evaluate(fotoNaTela)).toBeLessThan(.01)
        await expect(quadro.locator('.site-renderer__rodape')).toBeVisible()
        await expect.poll(()=>moldura.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1)
        await visitante.setViewportSize({width:largura,height:altura})
        await expect.poll(()=>canvasPublico.evaluate(dimensoes)).toEqual([largura,altura])
        await canvasPublico.evaluate(e=>e.ownerDocument.defaultView!.scrollTo(0,0))
        await expect.poll(()=>canvasPublico.evaluate(fotoNaTela)).toBeGreaterThan(.02)
        await canvasPublico.evaluate(e=>e.ownerDocument.defaultView!.scrollTo(0,e.ownerDocument.documentElement.scrollHeight))
        await expect.poll(()=>canvasPublico.evaluate(fotoNaTela)).toBeLessThan(.01)
        await expect.poll(()=>canvasPublico.evaluate(e=>e.ownerDocument.documentElement.scrollWidth-e.ownerDocument.documentElement.clientWidth)).toBeLessThanOrEqual(1)
        await expect(publicado.locator('.site-renderer__rodape')).toBeVisible()
      })
    }
  } finally { await contexto.close() }
})

test('vitrine de loja: grade por modelo, estoque, promoção e expiração', async ({request,browser})=>{
  const {token}=await criarConta(request,'Vitrine Grade QA')
  const {primeiro}=await enderecosDaConta(request,token)
  const website=siteComWhatsapp(null,'Loja de teste')
  const c=website.paginas[0].secoes[1].componentes[0]
  const base={id:'neon-38',categoriaId:'tenis',nome:'Tênis Neon',descricao:'Modelo esportivo',tamanho:'38',precoCentavos:20000,imagem:'',disponivel:true,visivel:true,quantidadeMaxima:10,estoque:2,modeloId:'neon',semComplementos:true,promocao:{etiqueta:'Liquidação',descontoPercentual:20,terminaEm:'2099-12-15'}}
  c.texto='Loja demonstrativa do Prumo G3. Produtos, imagens, estoques e preços ilustrativos. Nenhuma compra ou cobrança será realizada.'
  c.cardapio={vitrineLoja:true,compraDemonstrativa:true,cupomDemonstrativo:{codigo:'VESTA10',descontoPercentual:10,terminaEm:'2099-12-20'},categorias:[{id:'tenis',nome:'Tênis'}],produtos:[base,{...base,id:'neon-39',tamanho:'39',estoque:0},{...base,id:'expirado',nome:'Tênis Clássico',modeloId:'classico',estoque:5,promocao:{etiqueta:'Oferta antiga',descontoPercentual:50,terminaEm:'2000-01-01'}}],complementos:[]}
  const salvo=await publicar(request,token,primeiro,website)
  expect(salvo.status(),await salvo.text()).toBe(200)
  const {pagina,site}=await abrirSite(browser,primeiro)
  try{
    const cat=site.locator('[data-vitrine-loja=sim]')
    await expect(cat.locator('[data-produto]')).toHaveCount(2)
    const neon=cat.locator('[data-produto=neon-38]')
    await expect(neon.getByRole('button',{name:'39 — esgotado'})).toBeDisabled()
    await expect(neon.locator('.loja-promo__tag')).toContainText('Liquidação')
    await expect(neon.locator('.loja-promo__tag')).toContainText('20%')
    await expect(neon.locator('.loja-promo__prazo')).toContainText('15/12/2099')
    await expect(neon.locator('.cardapio__preco')).toHaveText('R$ 160,00')
    await expect(cat.locator('[data-produto=expirado] .loja-promo__tag')).toHaveCount(0)
    await expect(cat.locator('[data-produto=expirado] .cardapio__preco')).toHaveText('R$ 200,00')
    // Promoções com linhas adicionais não podem deslocar preço ou ação dos outros cartões.
    for(const width of [1366,1024,768,390]){
      await pagina.setViewportSize({width,height:844})
      const medidas=await cat.locator('[data-produto]').evaluateAll(els=>els.map(el=>{
        const r=el.getBoundingClientRect(),p=el.querySelector('.cardapio__preco')!.getBoundingClientRect(),b=el.querySelector('.cardapio__adicionar')!.getBoundingClientRect()
        return {y:r.y,altura:r.height,preco:p.y,botao:b.y,fim:b.bottom,limite:r.bottom,overflow:el.scrollWidth-el.clientWidth}
      }))
      const aviso=await cat.locator('.cardapio__nota p').evaluate(el=>({largura:el.getBoundingClientRect().width,altura:el.getBoundingClientRect().height,linha:parseFloat(getComputedStyle(el).lineHeight)}))
      expect(aviso.largura).toBeGreaterThan(width>540?225:180)
      expect(aviso.altura/aviso.linha).toBeLessThanOrEqual(width>540?3.1:7.1)
      for(const a of medidas){
        expect(a.overflow).toBeLessThanOrEqual(2)
        expect(a.fim).toBeLessThanOrEqual(a.limite+1)
        for(const b of medidas.filter(b=>Math.abs(b.y-a.y)<2)){
          expect(Math.abs(a.altura-b.altura)).toBeLessThanOrEqual(2)
          expect(Math.abs(a.preco-b.preco)).toBeLessThanOrEqual(2)
          expect(Math.abs(a.botao-b.botao)).toBeLessThanOrEqual(2)
        }
      }
    }
    await pagina.setViewportSize({width:1366,height:768})
    await cat.getByRole('button',{name:'Adicionar Tênis Neon 38',exact:true}).click()
    await cat.getByRole('button',{name:'Aumentar quantidade de Tênis Neon 38'}).click()
    await cat.getByRole('button',{name:'Aumentar quantidade de Tênis Neon 38'}).click()
    await expect(cat.locator('[data-total]')).toHaveText('R$ 320,00')
    await expect(neon.getByText('Limite na sacola').first()).toBeVisible()
    await cat.getByRole('button',{name:'Finalizar compra (simulação)'}).click()
    await expect(site.getByRole('dialog')).toContainText('R$ 320,00')
    await expect(site.getByRole('dialog')).toContainText('Você economiza: R$ 80,00')
    await site.getByRole('button',{name:'Continuar explorando'}).click()
    await cat.getByLabel('Cupom de desconto (simulação)').fill('INVALIDO')
    await cat.getByRole('button',{name:'Aplicar',exact:true}).click()
    await expect(cat.getByText('Cupom inválido ou expirado.')).toBeVisible()
    await expect(cat.locator('[data-total]')).toHaveText('R$ 320,00')
    await cat.getByLabel('Cupom de desconto (simulação)').fill('vesta10')
    await cat.getByRole('button',{name:'Aplicar',exact:true}).click()
    await expect(cat.locator('[data-total]')).toHaveText('R$ 288,00')
    await expect(cat.locator('[data-economia]')).toHaveText('R$ 112,00')
    await cat.getByRole('button',{name:'Finalizar compra (simulação)'}).click()
    await expect(site.getByRole('dialog')).toContainText('Você economiza: R$ 112,00')
    await expect(site.getByRole('dialog')).toContainText('Total: R$ 288,00')
    await site.getByRole('button',{name:'Continuar explorando'}).click()
    await cat.locator('.loja-cupom').getByRole('button',{name:'Remover'}).click()
    await expect(cat.locator('[data-total]')).toHaveText('R$ 320,00')
    await pagina.setViewportSize({width:390,height:844})
    await expect.poll(()=>site.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2)
  }finally{await pagina.context().close()}
})

test('vitrine não aplica painel editorial de duas colunas dentro de uma grade de produtos',async({request,browser})=>{
 const {token}=await criarConta(request,'Grade Visual QA')
 const {primeiro}=await enderecosDaConta(request,token)
 const website=siteComWhatsapp(null,'Loja visual')
 const secao=website.paginas[0].secoes[1]
 secao.estilo={...secao.estilo,disposicao:'vitrine'}
 const foto='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRfoAAAAASUVORK5CYII='
 const produto=(i:number)=>({id:'visual-produto-'+i,tipo:'produto' as const,titulo:['Tênis Sprint Neon','Tênis Salto Solar','Tênis Origem'][i],subtitulo:'Tênis',texto:'Confira tamanhos e valores disponíveis.',link:'#comprar',midia:foto,itens:[],preco:'',exemplo:false})
 secao.componentes.push({id:'grade-visual',tipo:'grade',formato:'grade',titulo:'Ofertas e lançamentos',texto:'',link:'',midia:'',itens:[],preco:'',exemplo:false,filhos:[0,1,2].map(produto)})
 const salvo=await publicar(request,token,primeiro,website)
 expect(salvo.status(),await salvo.text()).toBe(200)
 const {pagina,site}=await abrirSite(browser,primeiro)
 try{
  const grade=site.locator('.site-filhos--grade').filter({hasText:'Tênis Sprint Neon'}).first()
  await expect(grade.locator(':scope > .site-componente--produto')).toHaveCount(3)
  for(const width of [1366,1024,768,390]){
   await pagina.setViewportSize({width,height:844})
   const medidas=await grade.evaluate(el=>Array.from(el.querySelectorAll(':scope > .site-componente--produto')).map(c=>{
    const h=c.querySelector('h3')!,f=c.querySelector('img')!,hr=h.getBoundingClientRect(),fr=f.getBoundingClientRect()
    return {titulo:hr.width,linhas:hr.height/parseFloat(getComputedStyle(h).lineHeight),foto:fr.width,ordem:hr.top>=fr.bottom-2,overflow:c.scrollWidth-c.clientWidth}
   }))
   expect(medidas.every(m=>m.titulo>140&&m.linhas<=3.1&&m.foto>140&&m.ordem&&m.overflow<=2)).toBeTruthy()
  }
 }finally{await pagina.context().close()}
})
