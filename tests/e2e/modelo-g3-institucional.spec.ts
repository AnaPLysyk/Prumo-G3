import { expect, test } from '@playwright/test'

// Modelo pronto "G3 Institucional": um clique monta o site do protótipo aprovado no editor.

const siteEmBranco = {
  versao: 1, nome: 'Seu site', tipo: 'branco', segmento: '', paginas: [{ id: 'p1', titulo: 'Início', slug: '/', secoes: [] }],
  aparencia: {
    tipoDeFundo: 'solido', corDeFundo: '#ffffff', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
    corDoTexto: '#222222', corDosTitulos: '#222222', corDeDestaque: '#555555', inicioDoDegrade: '#ffffff', fimDoDegrade: '#eeeeee',
    fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3, raioDaBorda: 16, movimento: 'suave',
  },
}

test('em um site em branco, escolher G3 Institucional monta a página e a prévia anima a marca', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ endereco: 'g3', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: siteEmBranco, profile: { name: '' } } }) }))
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await page.getByRole('button', { name: /G3 Institucional/ }).click()

  // A marca deve ser animada e selecionável antes de publicar.
  const marcaEditavel = page.locator('.site-renderer--edicao .site-marca')
  await expect(marcaEditavel).toHaveAttribute('data-animada', '1')
  await page.getByRole('button', { name: 'Aparência', exact: true }).click()
  await marcaEditavel.click()
  await expect(page.locator('.site-componente--marca-animada')).toHaveClass(/is-selecionado/)
  await expect(page.getByRole('region', { name: 'Composição da marca animada' })).toBeVisible()
  const repulsao = page.getByLabel('Fragmentos fogem do cursor (só com mouse)')
  await repulsao.uncheck()
  await expect(repulsao).not.toBeChecked()
  await repulsao.check()
  // O efeito de fundo da abertura e a marca são camadas independentes.
  await page.getByRole('button', { name: 'Partículas do site', exact: true }).last().click()
  await page.getByLabel('Alvo da camada visual').selectOption('g3-abertura')
  const particulasDaAbertura = page.locator('#g3-abertura > canvas.site-fragmentos')
  await expect(particulasDaAbertura).toHaveCount(1)
  await page.getByLabel('Ativar partículas').uncheck()
  await expect(particulasDaAbertura).toHaveCount(0)
  await expect(marcaEditavel).toHaveAttribute('data-animada','1')
  await page.getByLabel('Ativar partículas').check()
  await expect(particulasDaAbertura).toHaveCount(1)
  await page.getByRole('button', { name: /^Editar marca animada/ }).click()
  const painelMarca = page.getByRole('region', { name: 'Composição da marca animada' })
  await expect(painelMarca).toBeVisible()
  const movimento = page.locator('.inspetor-movimento')
  const semEfeito = movimento.getByRole('button', {name:'Sem efeito',exact:true})
  await expect(movimento).toContainText('Fragmentação na rolagem')
  await expect(semEfeito).toHaveAttribute('aria-pressed','false')
  await semEfeito.click()
  await expect(semEfeito).toHaveAttribute('aria-pressed','true')
  await expect(marcaEditavel).not.toHaveAttribute('data-animada','1')
  await expect(marcaEditavel.locator('canvas')).toHaveCount(0)
  await expect(marcaEditavel.locator('img')).toHaveCSS('opacity','1')
  await expect(particulasDaAbertura).toHaveCount(1)
  await expect(painelMarca.getByLabel('Rompe ao rolar a página e se reconstrói devagar')).not.toBeChecked()
  await painelMarca.getByRole('button', {name:'Efeito Estática',exact:true}).click()
  await expect(painelMarca.getByRole('button',{name:'Efeito Estática',exact:true})).toHaveAttribute('aria-pressed','true')
  await expect(painelMarca.getByLabel('Fragmentos fogem do cursor (só com mouse)')).not.toBeChecked()
  await painelMarca.getByRole('button',{name:'Efeito Flutuação',exact:true}).click()
  await expect(painelMarca.getByRole('button',{name:'Efeito Flutuação',exact:true})).toHaveAttribute('aria-pressed','true')
  await expect(semEfeito).toHaveAttribute('aria-pressed','false')
  await expect(painelMarca.getByLabel('Fragmentos fogem do cursor (só com mouse)')).toHaveCount(0)
  await marcaEditavel.scrollIntoViewIfNeeded()
  const quadro = marcaEditavel.locator('canvas')
  const fotoInicial = await quadro.evaluate((c:HTMLCanvasElement)=>c.toDataURL())
  await expect.poll(()=>quadro.evaluate((c:HTMLCanvasElement)=>c.toDataURL())).not.toBe(fotoInicial)
  await painelMarca.getByRole('button',{name:'Efeito Imersiva',exact:true}).click()
  await expect(painelMarca.getByLabel('Fragmentos fogem do cursor (só com mouse)')).toBeChecked()
  await expect(painelMarca.getByLabel('Rompe ao rolar a página e se reconstrói devagar')).toBeChecked()
  const larguraAntes = (await marcaEditavel.boundingBox())!.width
  await painelMarca.getByRole('slider',{name:'Largura da marca'}).press('Home')
  await expect.poll(async()=> (await marcaEditavel.boundingBox())!.width).toBeLessThan(larguraAntes/2)
  await expect.poll(async()=> (await marcaEditavel.boundingBox())!.width).toBeGreaterThan(10)
  await painelMarca.getByRole('slider',{name:'Largura da marca'}).press('End')
  await expect.poll(async()=> (await marcaEditavel.boundingBox())!.width).toBeGreaterThan(larguraAntes/2)
  await page.getByRole('button', { name: 'Ver prévia da publicação' }).click()
  const site = page.locator('.site-renderer')
  await expect(site.getByText('Desenvolvemos software.')).toBeVisible()
  await expect(site.getByText('Uma empresa de tecnologia. Dois produtos em evolução.')).toBeVisible()
  await expect(site.getByText('Conheça o Prumo.')).toBeVisible()
  await expect(site.getByText('Prumo QA', { exact: true })).toBeVisible()
  await expect(site.getByText('Prumo G3', { exact: true })).toBeVisible()
  await expect(site.getByText('Design, código e qualidade.')).toBeVisible()
  await expect(site.locator('.site-marca')).toHaveAttribute('data-animada', '1')
  await expect(site.locator('canvas.site-fragmentos')).toHaveCount(3)
  await page.waitForTimeout(3500)
  await page.screenshot({ path: 'test-results/comparacao/g3-modelo-abertura.png' })
  await site.getByText('Conheça o Prumo.').scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/comparacao/g3-modelo-produtos.png' })
  await site.getByText('Prumo G3', { exact: true }).scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'test-results/comparacao/g3-modelo-produto-2.png' })
  await site.getByText('Design, código e qualidade.').scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'test-results/comparacao/g3-modelo-tecnologia.png' })
})

test('auditoria G3: os 17 componentes têm seleção e edição de conteúdo refletida na prévia', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, rota => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ endereco: 'g3', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: siteEmBranco, profile: { name: '' } } }) }))
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await page.getByRole('button', { name: /G3 Institucional/ }).click()
  const raiz = page.locator('.site-renderer--edicao')
  const componentes = raiz.locator('section.site-renderer__secao [data-cid]')
  await expect(componentes).toHaveCount(17)
  const inventario = await componentes.evaluateAll(els => els.map(el => ({ id: el.getAttribute('data-cid')!, tipo: el.getAttribute('data-tipo-elemento')! })))
  for (const [i, c] of inventario.entries()) {
    const elemento = raiz.locator('[data-cid="' + c.id + '"]')
    const alvo = c.tipo === 'marca-animada' ? elemento.locator('.site-marca') : c.tipo === 'produto' ? elemento.locator('h3 .site-editavel') : c.tipo === 'lista' ? elemento.locator('li .site-editavel').first() : elemento.locator('.site-editavel').first()
    await test.step(c.tipo + ' ' + (i + 1), async () => {
      await alvo.scrollIntoViewIfNeeded()
      await alvo.click()
      await expect(elemento).toHaveClass(/is-selecionado/)
      if (c.tipo === 'marca-animada') {
        await expect(page.getByRole('button', { name: 'Trocar imagem', exact: true })).toBeVisible()
      } else {
        await alvo.fill('Auditoria G3 ' + (i + 1))
        await alvo.evaluate(el => (el as HTMLElement).blur())
        await expect(alvo).toHaveText('Auditoria G3 ' + (i + 1))
      }
    })
  }
  const rotulos = raiz.locator('.site-rotulo-superior .site-editavel, .site-renderer__barra-inferior .site-editavel, [data-rotulo-numerado] > h2 .site-editavel, .site-faixa-esquerda .site-editavel, .site-faixa-direita .site-editavel')
  await expect(rotulos).toHaveCount(8)
  for (let i = 0; i < 8; i++) {
    const alvo = rotulos.nth(i)
    await alvo.scrollIntoViewIfNeeded()
    await alvo.click()
    await alvo.fill('Rotulo QA ' + (i + 1))
    await alvo.evaluate(el => (el as HTMLElement).blur())
    await expect(alvo).toHaveText('Rotulo QA ' + (i + 1))
  }
  await page.getByRole('button', { name: 'Ver prévia da publicação' }).click()
  const publicada = page.locator('.site-renderer')
  for (let i = 0; i < 8; i++) await expect(publicada.getByText('Rotulo QA ' + (i + 1), { exact: true })).toBeVisible()
  for (let i = 0; i < inventario.length; i++) {
    if (inventario[i].tipo !== 'marca-animada') await expect(publicada.getByText('Auditoria G3 ' + (i + 1), { exact: true })).toBeVisible()
  }
})

test('G3: aparência editada persiste no rascunho e no site público real local', async ({ page, browser }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Auditoria G3')
  await page.getByLabel('E-mail').fill('g3-auditoria-' + Date.now() + '@teste.local')
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: /G3 Institucional/ }).click()
  const raiz = page.locator('.site-renderer--edicao')
  const titulo = raiz.locator('#g3-abertura .site-componente--titulo')
  await page.getByRole('button', { name: 'Aparência', exact: true }).click()
  await titulo.locator('.site-editavel').click()
  const original = await titulo.evaluate(el => parseFloat(getComputedStyle(el).fontSize))
  const tamanho = page.getByRole('slider', { name: 'Tamanho do texto', exact: true })
  await tamanho.press('ArrowRight')
  await expect.poll(() => titulo.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(original)
  const marca = raiz.locator('#g3-abertura .site-marca')
  await marca.click()
  const larguraOriginal = (await marca.boundingBox())!.width
  const alca = page.getByRole('button', { name: 'Redimensionar a largura', exact: true })
  const caixa = (await alca.boundingBox())!
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
  await page.mouse.down()
  await page.mouse.move(caixa.x + caixa.width / 2 - 110, caixa.y + caixa.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => (await marca.boundingBox())!.width).toBeLessThan(larguraOriginal - 20)
  const larguraEditada = (await marca.boundingBox())!.width
  const produto = raiz.locator('#g3-produtos .site-componente--produto').first()
  await produto.locator('h3 .site-editavel').click()
  await page.locator('label.cor').filter({ has: page.getByText('Texto', { exact: true }) }).locator('input[type=color]').fill('#ff8800')
  await expect(produto.locator('.site-produto__texto p')).toHaveCSS('color', 'rgb(255, 136, 0)')
  const rotulo = raiz.locator('#g3-fechamento .site-faixa-esquerda .site-editavel')
  await rotulo.click()
  await rotulo.fill('Crédito G3 QA')
  await rotulo.evaluate(el => (el as HTMLElement).blur())
  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Rascunho salvo' })).toBeVisible()
  await page.reload()
  await expect(rotulo).toHaveText('Crédito G3 QA')
  await expect.poll(async () => Math.abs((await marca.boundingBox())!.width - larguraEditada)).toBeLessThan(2)
  await expect(produto.locator('.site-produto__texto p')).toHaveCSS('color', 'rgb(255, 136, 0)')
  await expect.poll(() => titulo.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(original)
  const endereco = await page.evaluate(async () => {
    const token = sessionStorage.getItem('portfolio_access_token')
    return (await (await fetch('/api/v1/me/sites/rascunho', { headers: { Authorization: 'Bearer ' + token } })).json()).endereco
  })
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible()
  const visitante = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  try {
    await visitante.goto(new URL('/p/' + endereco, page.url()).href)
    const publicado = visitante.frameLocator('iframe.prototype-frame').locator('.site-renderer')
    await expect(publicado.locator('.site-faixa-esquerda')).toHaveText('Crédito G3 QA')
    await expect(publicado.locator('#g3-produtos .site-componente--produto').first().locator('.site-produto__texto p')).toHaveCSS('color', 'rgb(255, 136, 0)')
    await expect(publicado.locator('.site-marca')).toHaveAttribute('data-animada', '1')
  } finally { await visitante.close() }
})

// Responsividade: o modelo cabe em qualquer largura, na edição e na prévia, sem rolagem horizontal.
for (const largura of [320, 375, 390, 768, 1024, 1366, 1440, 1920]) {
  test(`o modelo G3 cabe sem rolagem horizontal em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ endereco: 'g3', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: siteEmBranco, profile: { name: '' } } }) }))
    await page.goto('/')
    await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
    await page.reload()
    await page.getByRole('button', { name: /G3 Institucional/ }).click()
    await page.setViewportSize({ width: largura, height: 900 })
    await page.waitForTimeout(600)
    // Header contents must fit the actual canvas, even with the side panel open.
    const cabecalho = page.locator('.site-renderer__topo')
    const geometria = await cabecalho.evaluate((el) => {
      const marca = el.querySelector('.site-renderer__marca')!
      const nome = marca.querySelector(':scope > .site-editavel')!
      const legenda = marca.querySelector('.site-renderer__legenda')!
      const nav = el.querySelector('nav')!
      const m = marca.getBoundingClientRect(), n = nav.getBoundingClientRect(), c = el.getBoundingClientRect()
      const caixas = [nome, legenda].map(item => item.getBoundingClientRect())
      return {
        cabe: m.left >= c.left - 1 && m.right <= c.right + 1 && n.right <= c.right + 1,
        separado: m.right <= n.left + 1 || m.bottom <= n.top + 1 || n.right <= m.left + 1 || n.bottom <= m.top + 1,
        textos: caixas.every(r => r.width >= 30 && r.height > 0),
      }
    })
    expect(geometria).toEqual({ cabe: true, separado: true, textos: true })

    // Modo edição: a marca (imagem parada) não pode passar da coluna.
    const marca = page.locator('.site-componente--marca-animada img').first()
    await expect(marca).toBeVisible()
    const dentro = await page.evaluate(() => {
      const img = document.querySelector('.site-componente--marca-animada img') as HTMLElement
      const raiz = document.querySelector('.site-renderer') as HTMLElement
      return img.getBoundingClientRect().right <= raiz.getBoundingClientRect().right + 1 && raiz.scrollWidth <= raiz.clientWidth + 1
    })
    expect(dentro, 'marca e página cabem na moldura da edição').toBe(true)
    await page.screenshot({ path: `test-results/comparacao/g3-edicao-${largura}.png` })
    // Nenhuma palavra do título pode ser quebrada no meio, nem na edição nem em tela pequena.
    const titulo = page.locator('.site-renderer h1, .site-renderer .site-componente--titulo').first()
    const quebrada = await titulo.evaluate((el) => {
      const range = document.createRange(); range.selectNodeContents(el)
      const linhas = Array.from(range.getClientRects()).length
      return { linhas, texto: el.textContent ?? '', larguraDaPalavra: el.scrollWidth <= el.clientWidth + 1 }
    })
    expect(quebrada.larguraDaPalavra, 'o título cabe na própria caixa, sem estourar').toBe(true)
  })
}
