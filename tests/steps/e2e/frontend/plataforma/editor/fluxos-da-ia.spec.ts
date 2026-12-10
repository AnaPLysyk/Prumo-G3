import { expect, test, type FrameLocator, type Page } from '@playwright/test'

// Aba "03 IA" do editor: legível sobre o fundo branco, cria 3 fluxos, salva e mantém depois de recarregar.
// Evidência em test-results/fluxos-da-ia/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(90_000)
const pasta = 'test-results/fluxos-da-ia'
const nomes = ['Horários de atendimento', 'Formas de pagamento', 'Como pedir orçamento']

async function api(page: Page, metodo: string, caminho: string, corpo?: unknown) {
  return page.evaluate(async ({ metodo, caminho, corpo }) => {
    // A sessão fica no sessionStorage. Mandá-la não altera as chamadas públicas (o cadastro), que acontecem
    // antes de existir token guardado; depois, é o que permite reler pela API o que a tela salvou.
    const token = sessionStorage.getItem('portfolio_access_token')
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(corpo),
    })
    return { status: resposta.status, json: await resposta.json().catch(() => null) as Record<string, any> | null }
  }, { metodo, caminho, corpo })
}

// O personagem se escolhe pelo carrossel: passa até o personagem aparecer e clica em "Usar este personagem".
async function usarPersonagem(ia: FrameLocator, nome: string) {
  for (let i = 0; i < 13 && (await ia.locator('#aiCarrosselNomeV163').getAttribute('data-personagem')) !== nome; i++) await ia.locator('#aiCarrosselProximoV163').click()
  await ia.locator('#aiCarrosselUsarV163').click()
}
const personagemEmUso = (ia: FrameLocator, url: string) => ia.locator(`[data-avatar-url="${url}"]`)

async function abrirAbaIA(page: Page) {
  await page.goto('/')
  const email = `fluxos.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@teste.local`
  const cadastro = await api(page, 'POST', '/auth/register', { nome: 'Dona dos Fluxos', email, password: 'senha-segura-123' })
  expect(cadastro.status, `Cadastro de teste: ${cadastro.json?.code ?? ''}`).toBe(202)
  const verificada = await api(page, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  expect(verificada.status, `Verificação de teste: ${verificada.json?.code ?? ''}`).toBe(200)
  expect(typeof verificada.json?.accessToken).toBe('string')
  await page.evaluate((token) => sessionStorage.setItem('portfolio_access_token', token), verificada.json!.accessToken as string)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Assistente', exact: true }).click()
  return page.frameLocator('iframe[title="Configurações do Assistente do site"]')
}

test('a aba Assistente é legível/ e cria 3 fluxos que continuam depois de recarregar', async ({ page }) => {
  const ia = await abrirAbaIA(page)
  await expect(ia.getByText('Nenhum fluxo criado')).toBeVisible({ timeout: 20_000 })

  // Sem foto personalizada, o robô Sannsa continua sendo o avatar padrão.
  await expect(ia.locator('#aiIconPreviewV163 img')).toHaveAttribute('src', '/portfolio-social.png')
  await usarPersonagem(ia, 'Androide')
  await expect(personagemEmUso(ia, '/sites-gerados/componentes/assistente-do-site/avatar-ia-androide.png')).toHaveAttribute('aria-pressed', 'true')
  await expect(ia.locator('#aiCarrosselUsarV163')).toHaveText('Em uso')
  await usarPersonagem(ia, 'Prumo')
  await expect(ia.locator('#aiIconPreviewV163 .prumo-orbita-v163')).toBeVisible()
  await expect(ia.locator('#aiIconPreviewV163 .prumo-orbita-v163 img')).toHaveCSS('animation-name', 'ai-prumo-flutua-v163')
  await usarPersonagem(ia, 'QA Geral')
  await expect(personagemEmUso(ia, 'prumo-3d:0')).toHaveAttribute('aria-pressed', 'true')
  await expect(ia.locator('#aiIconPreviewV163 canvas')).toBeVisible()
  await usarPersonagem(ia, 'Sannsa')
  await expect(personagemEmUso(ia, '/portfolio-social.png')).toHaveAttribute('aria-pressed', 'true')

  // Sem rolagem num notebook comum (1366x740): título, interruptores, aparência e lista cabem na tela.
  await page.setViewportSize({ width: 1366, height: 740 })
  const painel = ia.locator('#assistantManagerV163')
  const medidas = await painel.evaluate((el) => ({ conteudo: el.scrollHeight, visivel: el.clientHeight }))
  expect(medidas.conteudo).toBeLessThanOrEqual(medidas.visivel + 1)
  await page.screenshot({ path: `${pasta}/ia-notebook-1366.png` })

  // Contraste: título e rótulos escuros sobre o fundo branco, campo de busca claro.
  // As cores vêm do sistema de design: o texto precisa contrastar com o fundo do painel nos dois temas.
  const brilho = (rgb: string) => (rgb.match(/\d+/g) ?? []).slice(0, 3).map(Number).reduce((soma, parte) => soma + parte, 0)
  const fundo = brilho(await ia.locator('#editorStudio').evaluate((el) => getComputedStyle(el).backgroundColor))
  const titulo = brilho(await ia.getByRole('heading', { name: 'Fluxos' }).evaluate((el) => getComputedStyle(el).color))
  expect(Math.abs(titulo - fundo)).toBeGreaterThan(300)
  await page.screenshot({ path: `${pasta}/ia-vazia.png` })

  // Cria 3 fluxos: cada "Novo fluxo" abre o editor do fluxo; dá o nome, salva e volta para a lista.
  for (const nome of nomes) {
    await ia.getByRole('button', { name: 'Novo fluxo' }).click()
    const titulo = ia.getByRole('textbox', { name: 'Título do fluxo' })
    await expect(titulo).toBeVisible()
    await titulo.fill(nome)
    await ia.getByRole('button', { name: 'Salvar', exact: true }).click()
    await ia.getByRole('button', { name: 'Voltar para a lista de fluxos' }).click()
    await expect(ia.getByRole('button', { name: `Abrir fluxo ${nome}` })).toBeVisible()
  }
  await expect(ia.getByRole('listitem')).toHaveCount(3)
  await page.screenshot({ path: `${pasta}/ia-com-3-fluxos.png` })

  // Persistência: depois de recarregar, os 3 fluxos continuam na lista.
  await page.reload()
  await page.getByRole('button', { name: 'Assistente', exact: true }).click()
  const depois = page.frameLocator('iframe[title="Configurações do Assistente do site"]')
  for (const nome of nomes) await expect(depois.getByRole('button', { name: `Abrir fluxo ${nome}` })).toBeVisible({ timeout: 20_000 })
})

test('lista de fluxos compacta pagina sem cortar linhas e pesquisa em todas as páginas', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 740 })
  const ia = await abrirAbaIA(page)
  const quadro = await page.locator('iframe[title="Configurações do Assistente do site"]').elementHandle()
  const documento = await quadro!.contentFrame()
  await expect(ia.getByText('Nenhum fluxo criado')).toBeVisible({timeout:20000})
  let recargas = 0
  page.on('framenavigated', frame => { if(frame===documento) recargas++ })
  for (let i = 1; i <= 12; i++) {
    const nome='Fluxo teste ' + String(i).padStart(2, '0')
    await ia.getByRole('button', { name: 'Novo fluxo', exact: true }).click()
    await ia.getByRole('textbox', { name: 'Título do fluxo' }).fill(nome)
    const salvo=page.waitForResponse(async r=>{
      if(!r.url().includes('/me/assistant')||r.request().method()!=='PUT'||r.status()!==200)return false
      const corpo=r.request().postDataJSON()
      return corpo.fluxos?.some((f:{name:string})=>f.name===nome)
    })
    await ia.getByRole('button', { name: 'Salvar', exact: true }).click()
    await salvo
    await ia.getByRole('button', { name: 'Voltar para a lista de fluxos' }).click()
    expect(recargas,'o documento do Assistente não pode recarregar durante a edição').toBe(0)
  }
  const lista = ia.locator('#aiFlowListV163')
  const proxima = ia.getByRole('button', { name: 'Próxima página' })
  const anterior = ia.getByRole('button', { name: 'Página anterior' })
  const vistos = new Set<string>()
  await expect(proxima).toBeEnabled()
  for (let pagina = 0; pagina < 12; pagina++) {
    const medidas = await lista.evaluate(el => ({ visivel: el.clientHeight, conteudo: el.scrollHeight, largura: el.clientWidth, larguraConteudo: el.scrollWidth }))
    expect(medidas.conteudo).toBeLessThanOrEqual(medidas.visivel + 1)
    expect(medidas.larguraConteudo).toBeLessThanOrEqual(medidas.largura + 1)
    for (const nome of await lista.locator('.ai-flow-main-v163 strong').allTextContents()) vistos.add(nome)
    if (await proxima.isDisabled()) break
    await proxima.click()
  }
  expect(vistos.size).toBe(12)
  await expect(anterior).toBeEnabled()
  await anterior.click()
  await ia.getByRole('searchbox', { name: 'Pesquisar fluxos por título' }).fill('Fluxo teste 01')
  await expect(lista.getByRole('listitem')).toHaveCount(1)
  await expect(lista.getByRole('button', { name: 'Abrir fluxo Fluxo teste 01' })).toBeVisible()
  await expect(anterior).toBeDisabled()
  await expect(proxima).toBeDisabled()
  await ia.getByRole('searchbox', { name: 'Pesquisar fluxos por título' }).fill('')
  await expect(proxima).toBeEnabled()
  await page.screenshot({ path: `${pasta}/fluxos-tabela-1366.png` })
})

test('os 14 personagens cabem inteiros no carrossel, inclusive em janela baixa', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('prumo-tema', 'escuro'))
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  const ia = await abrirAbaIA(page)
  const palco = ia.locator('.ai-carrossel-janela-v163')
  const ativo = ia.locator('.ai-carrossel-slide-v163[aria-hidden="false"]')
  await expect(ativo).toHaveCount(1)
  await expect(ia.locator('.ai-carrossel-slide-v163')).toHaveCount(14)
  for (const tamanho of [{ width: 1440, height: 900 }, { width: 1366, height: 740 }, { width: 1024, height: 600 }]) {
    await page.setViewportSize(tamanho)
    await expect.poll(() => ia.locator('.ai-coluna-config-v163').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
    await expect.poll(() => ia.locator('#assistantManagerV163').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
    await expect(palco).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(palco).toHaveCSS('background-image', 'none')
    await expect(ia.locator('#aiIconPreviewV163')).toHaveCSS('border-radius', '0px')
    await expect(ia.locator('#aiIconPreviewV163')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    const campos = await ia.locator('.ai-coluna-config-v163').evaluate(el => {
      const limite = el.getBoundingClientRect()
      return Array.from(el.querySelectorAll('input[type="text"], #aiCarrosselUsarV163')).every(campo => {
        const r = campo.getBoundingClientRect()
        return r.height > 0 && r.top >= limite.top - 1 && r.bottom <= limite.bottom + 1
      })
    })
    expect(campos, JSON.stringify(tamanho)).toBe(true)
    for (let indice = 0; indice < 14; indice++) {
      await palco.scrollIntoViewIfNeeded()
      const limites = await ativo.evaluate((slide) => {
        const palco = slide.closest('.ai-carrossel-janela-v163')!.getBoundingClientRect()
        const figura = slide.querySelector('.ai-carrossel-figura-v163')!.getBoundingClientRect()
        return { largura: figura.width, altura: figura.height, esquerda: figura.left - palco.left, direita: palco.right - figura.right, topo: figura.top - palco.top, base: palco.bottom - figura.bottom }
      })
      expect(limites.largura, JSON.stringify({ tamanho, indice, limites })).toBeGreaterThan(70)
      expect(Math.abs(limites.largura - limites.altura)).toBeLessThan(2)
      expect(Math.min(limites.esquerda, limites.direita, limites.topo, limites.base), JSON.stringify({ tamanho, indice, limites })).toBeGreaterThanOrEqual(10)
      await ia.locator('#aiCarrosselProximoV163').click()
    }
    await page.screenshot({ path: `${pasta}/carrossel-${tamanho.width}x${tamanho.height}.png` })
  }
})

test('o fluxo abre em tela cheia: bloco novo pelo menu e edição passo a passo, com Pular', async ({ page }) => {
  const ia = await abrirAbaIA(page)
  await ia.getByRole('button', { name: 'Novo fluxo' }).click()
  await expect(ia.locator('.ai-flow-node-v163').first()).toBeVisible({ timeout: 15_000 })

  // O quadro do Assistente cobre a janela inteira enquanto o fluxo está aberto.
  const quadro = page.locator('iframe[title="Configurações do Assistente do site"]')
  await expect.poll(async () => (await quadro.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(page.viewportSize()!.height - 1)
  const caixa = (await quadro.boundingBox())!
  expect(caixa.x).toBeLessThanOrEqual(1)
  expect(caixa.width).toBeGreaterThanOrEqual(page.viewportSize()!.width - 1)

  // Sem colunas fixas: a lista de tipos só aparece quando se clica em "Adicionar bloco".
  await expect(ia.locator('#aiFlowPaletteV163')).toBeHidden()
  await ia.getByRole('button', { name: /Adicionar bloco/ }).click()
  await expect(ia.locator('#aiFlowPaletteV163')).toBeVisible()
  await ia.locator('#aiFlowPaletteV163 [data-block-type="resposta"]').click()
  await expect(ia.locator('#aiFlowPaletteV163')).toBeHidden()

  // Bloco novo abre o modal no passo 1; "Próximo" quando há o que seguir e "Pular" em passo vazio.
  const modal = ia.locator('#aiFlowInspectorV163')
  await expect(modal).toBeVisible()
  await expect(ia.locator('#aiPassoContagemV163')).toContainText('Passo 1 de')
  await ia.getByLabel('Título', { exact: true }).fill('Horário')
  await ia.locator('#aiPassoAvancarV163').click()
  await expect(ia.locator('#aiPassoContagemV163')).toContainText('Passo 2 de')
  await expect(ia.locator('#aiPassoAvancarV163')).toHaveText('Pular')
  await ia.locator('#aiBlockQuestionsV163').fill('Qual é o horário?')
  await expect(ia.locator('#aiPassoAvancarV163')).toHaveText('Próximo')
  await ia.locator('#aiPassoAvancarV163').click()
  await ia.locator('#aiBlockContentV163').fill('Atendemos das 9h às 18h.')
  await ia.locator('#aiPassoAvancarV163').click()
  await expect(ia.locator('#aiPassoAvancarV163')).toHaveText('Concluir')
  await ia.locator('#aiPassoAvancarV163').click()
  await expect(modal).toBeHidden()
  await expect(ia.getByRole('button', { name: 'Resposta: Horário' })).toBeVisible()

  // Esc fecha o que estiver por cima: o modal, sem sair do fluxo.
  await ia.getByRole('button', { name: 'Resposta: Horário' }).click()
  await expect(modal).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(modal).toBeHidden()
  await expect(ia.locator('.ai-flow-canvas-v163')).toBeVisible()

  // Fechar o fluxo devolve o quadro ao tamanho normal do editor.
  await ia.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ia.getByRole('button', { name: 'Voltar para a lista de fluxos' }).click()
  await expect.poll(async () => (await quadro.boundingBox())?.y ?? 0).toBeGreaterThan(50)
})

test('renomeia e exclui um fluxo em janelas integradas ao editor', async ({ page }) => {
  const ia = await abrirAbaIA(page)
  await ia.getByRole('button', { name: 'Novo fluxo' }).click()
  await ia.getByRole('button', { name: 'Voltar para a lista de fluxos' }).click()

  await ia.getByRole('button', { name: 'Renomear fluxo Novo fluxo' }).click()
  const janelaRenomear = ia.getByRole('dialog', { name: 'Renomear fluxo' })
  await expect(janelaRenomear).toBeVisible()
  await page.screenshot({ path: `${pasta}/modal-renomear-fluxo.png` })
  await janelaRenomear.getByLabel('Título do fluxo').fill('   ')
  await janelaRenomear.getByRole('button', { name: 'Salvar' }).click()
  await expect(janelaRenomear.getByRole('alert')).toHaveText('Informe um título para continuar.')
  await janelaRenomear.getByLabel('Título do fluxo').fill('Horários')
  await janelaRenomear.getByRole('button', { name: 'Salvar' }).click()
  await expect(ia.getByRole('button', { name: 'Abrir fluxo Horários' })).toBeVisible()

  await ia.getByRole('button', { name: 'Excluir fluxo Horários' }).click()
  const janelaExcluir = ia.getByRole('dialog', { name: 'Excluir fluxo' })
  await expect(janelaExcluir).toContainText('Essa ação não pode ser desfeita.')
  await page.screenshot({ path: `${pasta}/modal-excluir-fluxo.png` })
  await janelaExcluir.getByRole('button', { name: 'Cancelar' }).click()
  await expect(ia.getByRole('button', { name: 'Abrir fluxo Horários' })).toBeVisible()

  await ia.getByRole('button', { name: 'Excluir fluxo Horários' }).click()
  await ia.getByRole('dialog', { name: 'Excluir fluxo' }).getByRole('button', { name: 'Excluir' }).click()
  await expect(ia.getByText('Nenhum fluxo criado')).toBeVisible()
})

test('a dona configura ícone e personalidade, publica 3 fluxos e o visitante conversa no site', async ({ page, browser }) => {
  const ia = await abrirAbaIA(page)
  await expect(ia.getByText('Nenhum fluxo criado')).toBeVisible({ timeout: 20_000 })

  // Conta nova começa com o assistente desligado: ligar o ícone de liga/desliga ao lado de Publicar o mostra no site.
  await expect(ia.locator('#aiEnabledV163')).not.toBeChecked()
  await ia.locator('#aiEnabledV163').check({ force: true })

  // Aparência do assistente: nome e ícone (imagem pequena).
  await ia.getByLabel('Nome do assistente').fill('Duda')
  await ia.getByLabel('Nome do assistente').blur()
  const pngMinimo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  await ia.getByLabel('Enviar foto, GIF ou vídeo do assistente').setInputFiles({ name: 'icone.png', mimeType: 'image/png', buffer: pngMinimo })
  await expect(ia.locator('#aiIconPreviewV163 img')).toBeVisible()
  await usarPersonagem(ia, 'Playwright')
  await expect(ia.locator('#aiIconPreviewV163 canvas')).toBeVisible()

  // 3 fluxos com pergunta e resposta de verdade.
  const respostas = [
    ['Horários', 'qual o horário de atendimento', 'Atendemos de segunda a sexta, das 9h às 18h.'],
    ['Pagamento', 'quais formas de pagamento', 'Aceitamos Pix e cartão de crédito.'],
    ['Orçamento', 'como pedir orçamento', 'Chame no WhatsApp e respondemos no mesmo dia.'],
  ]
  for (const [nome, pergunta, resposta] of respostas) {
    await ia.getByRole('button', { name: 'Novo fluxo' }).click()
    await ia.getByRole('textbox', { name: 'Título do fluxo' }).fill(nome)
    // Clica no bloco, vai até o passo do campo (2 = perguntas, 3 = resposta) e fecha o modal com Esc.
    await ia.locator('[aria-label^="Pergunta:"]').first().click()
    await ia.locator('#aiPassoAvancarV163').click()
    await ia.locator('#aiBlockQuestionsV163').fill(pergunta)
    await page.keyboard.press('Escape')
    await ia.locator('[aria-label^="Resposta:"]').first().click()
    await ia.locator('#aiPassoAvancarV163').click()
    await ia.locator('#aiPassoAvancarV163').click()
    await ia.locator('#aiBlockContentV163').fill(resposta)
    await page.keyboard.press('Escape')
    await ia.getByRole('button', { name: 'Salvar', exact: true }).click()
    await ia.getByRole('button', { name: 'Voltar para a lista de fluxos' }).click()
  }
  await expect(ia.getByRole('listitem')).toHaveCount(3)
  await page.screenshot({ path: `${pasta}/ia-configurada.png` })

  // Publica o assistente e depois o site (o botão Publicar do editor fica na aba Conteúdo).
  await ia.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(ia.getByText('Assistente publicado para os visitantes.')).toBeVisible({ timeout: 15_000 })

  // Reconsulta pela API: os 3 fluxos, o nome e o interruptor estão no documento gravado no servidor, e a
  // publicação tem data. A recarga de tela dos outros casos prova a leitura pelo navegador, não o conteúdo
  // que a rota devolve.
  const assistente = await api(page, 'GET', '/me/assistant')
  expect(assistente.status).toBe(200)
  const fluxosSalvos = (assistente.json!.rascunho.flows as Array<{ name: string }>).map((f) => f.name)
  expect(fluxosSalvos, 'o documento gravado tem os 3 fluxos da tela').toHaveLength(3)
  expect(fluxosSalvos).toEqual(expect.arrayContaining(respostas.map(([nome]) => nome)))
  expect(assistente.json!.rascunho.identity.name).toBe('Duda')
  expect(assistente.json!.rascunho.enabled, 'o interruptor ligado foi gravado').toBe(true)
  expect(typeof assistente.json!.publicadoEm, 'a publicação do assistente ficou registrada').toBe('string')

  await page.getByRole('button', { name: /Conteúdo/ }).click()
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  const endereco = await page.evaluate(async () => {
    const token = sessionStorage.getItem('portfolio_access_token')
    const resposta = await fetch('/api/v1/me/sites/rascunho', { headers: { Authorization: `Bearer ${token}` } })
    return (await resposta.json()).endereco as string
  })

  // Visitante (sem sessão): vê o ícone no canto padrão e recebe a resposta do fluxo.
  const visitante = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const publica = await visitante.newPage()
  await publica.goto(`/p/${endereco}`)
  // O site publicado roda dentro do quadro da página pública.
  const site = publica.frameLocator('iframe.prototype-frame')
  const icone = site.getByRole('button', { name: 'Abrir Duda' })
  await expect(icone).toBeVisible({ timeout: 20_000 })
  // O robô 3D só ganha o canvas depois que os dois scripts do visitante carregam e o WebGL inicia; o componente marca
  // data-robo-pronto quando isso termina. Espera esse sinal (com a mesma folga do ícone, que depende da mesma carga) e só então confere o canvas.
  await expect(icone.locator('[data-robo-pronto="true"]')).toBeAttached({ timeout: 20_000 })
  await expect(icone.locator('canvas')).toBeVisible()
  await expect(icone).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(icone).toHaveCSS('border-radius', '0px')
  await expect(icone).toHaveCSS('box-shadow', 'none')
  const caixa = (await icone.boundingBox())!
  // Sem posição escolhida, o ícone fica no canto inferior direito.
  expect(caixa.x).toBeGreaterThan(900)
  expect(caixa.y).toBeGreaterThan(480)
  await icone.click()
  await site.getByLabel('Sua pergunta').fill('Quais formas de pagamento vocês têm?')
  await site.getByRole('button', { name: 'Enviar' }).click()
  await expect(site.getByText('Aceitamos Pix e cartão de crédito.')).toBeVisible({ timeout: 15_000 })
  await publica.screenshot({ path: `${pasta}/site-publico-com-assistente.png` })
  await visitante.close()
})
