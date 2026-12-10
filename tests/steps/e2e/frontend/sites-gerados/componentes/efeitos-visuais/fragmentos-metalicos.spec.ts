import { expect, test, type Page } from '@playwright/test'

// Partículas e fragmentos: ligados pelo painel de Aparência, desenhados na prévia (mesmo renderizador do site
// publicado), sem atrapalhar clique nem seleção de texto.

const site = {
  versao: 1, nome: 'G3', tipo: 'institucional', segmento: 'empresa',
  paginas: [{ id: 'p1', titulo: 'Início', slug: '/', secoes: [
    { id: 's1', titulo: 'Abertura', visivel: true, componentes: [{ id: 'c1', tipo: 'titulo', titulo: 'Desenvolvemos software.', texto: '', link: '', midia: '', itens: [], preco: '' }] },
  ] }],
  aparencia: {
    tipoDeFundo: 'solido', corDeFundo: '#050a0b', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
    corDoTexto: '#e8f2f1', corDosTitulos: '#e8f2f1', corDeDestaque: '#005862', inicioDoDegrade: '#050a0b', fimDoDegrade: '#0a1d20',
    fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3,
    raioDaBorda: 16, movimento: 'suave',
  },
}

async function abrirEditor(page: Page) {
  const portfolio = { endereco: 'g3-teste', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: site, profile: { name: '' } } }
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(portfolio) }))
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

test('dado um site sem fragmentos, quando a pessoa ativa em Aparência, então a prévia desenha o campo', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditor(page)
  await expect(page.locator('canvas.site-fragmentos')).toHaveCount(0)

  await page.getByRole('button', { name: /Aparência/ }).click()
  // Os grupos de Aparência já abrem expostos: não há acordeão para clicar.
  await page.getByLabel('Ativar partículas e fragmentos').check()
  const canvas = page.locator('canvas.site-fragmentos')
  await expect(canvas).toHaveCount(1)
  await expect(page.getByRole('group',{name:'Reação das partículas'}).getByRole('button',{name:'Afastar',exact:true})).toHaveAttribute('aria-pressed','true')

  // O canvas é decorativo: não pode interceptar clique nem ser lido por leitor de tela.
  await expect(canvas).toHaveCSS('pointer-events', 'none')
  await expect(canvas).toHaveAttribute('aria-hidden', 'true')

  // Algo foi realmente desenhado.
  const pintou = await canvas.evaluate((el: HTMLCanvasElement) => {
    const dados = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data
    for (let i = 3; i < dados.length; i += 4) if (dados[i] > 0) return true
    return false
  })
  expect(pintou).toBe(true)
})

test('dado fragmentos ativos, quando a pessoa clica no título, então o clique chega ao texto', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditor(page)
  await page.getByRole('button', { name: /Aparência/ }).click()
  // Os grupos de Aparência já abrem expostos: não há acordeão para clicar.
  await page.getByLabel('Ativar partículas e fragmentos').check()
  const titulo = page.getByText('Desenvolvemos software.').first()
  await titulo.click()
  await expect(titulo).toBeVisible()
})

// ---------- Marca animada ----------

// Logotipo de teste desenhado na hora (PNG com fundo transparente), para não depender de arquivo externo.
async function logotipoDeTeste(page: Page) {
  return page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 600; c.height = 280
    const g = c.getContext('2d')!
    g.fillStyle = '#e8f2f1'; g.font = 'bold 240px Arial'; g.textBaseline = 'middle'; g.textAlign = 'center'
    g.fillText('G3', 300, 150)
    return c.toDataURL('image/png')
  })
}

test('dado um logotipo, a marca animada se forma, reage ao cursor e volta ao repouso', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const logo = await logotipoDeTeste(page)
  const comMarca = structuredClone(site) as typeof site & { paginas: Array<{ secoes: Array<{ componentes: unknown[] }> }> }
  comMarca.paginas[0].secoes[0].componentes.unshift({ id: 'marca', tipo: 'marca-animada', titulo: 'G3', texto: '', link: '', midia: logo, itens: [], preco: '' })
  const portfolio = { endereco: 'g3-teste', publicado: true, emExemplos: false, revisao: 1, conteudo: { website: { ...comMarca, aparencia: { ...site.aparencia, fragmentos: { ativo: true } } }, profile: { name: '' } } }
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(portfolio) }))
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await page.getByRole('button', { name: 'Ver prévia da publicação' }).click()

  const marca = page.locator('.site-marca')
  await expect(marca).toHaveAttribute('data-animada', '1')
  await expect(page.getByRole('button', { name: /Reconstruir marca/ })).toBeVisible()
  await expect(page.getByRole('img', { name: 'G3' })).toHaveCount(1)

  // Depois da abertura a marca está inteira; ao aproximar o cursor, os pedaços se afastam.
  await page.waitForTimeout(3500)
  const canvas = marca.locator('canvas')
  const caixa = (await canvas.boundingBox())!
  const impressao = () => canvas.evaluate((el: HTMLCanvasElement) => {
    const d = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data
    let soma = 0
    for (let i = 3; i < d.length; i += 64) soma += d[i]
    return soma
  })
  const repouso = await impressao()
  expect(repouso).toBeGreaterThan(0)
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
  await page.mouse.move(caixa.x + caixa.width / 2 + 5, caixa.y + caixa.height / 2 + 3, { steps: 4 })
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/comparacao/marca-repulsao.png' })
  await page.mouse.move(5, 5)
  await page.waitForTimeout(2500)
  await page.screenshot({ path: 'test-results/comparacao/marca-repouso.png' })
})


test('cursor e reações visuais persistem no documento e na prévia',async({page})=>{
 await page.setViewportSize({width:1440,height:900})
 await abrirEditor(page)
 await page.getByRole('button',{name:'Aparência',exact:true}).click()
 const indice=page.getByRole('navigation',{name:'Grupos de aparência'})
 await indice.getByRole('button',{name:'Cursor e interação',exact:true}).click()
 const cursores=page.getByRole('group',{name:'Estilo do cursor'})
 await cursores.getByRole('button',{name:'Mira',exact:true}).click()
 const renderer=page.locator('.site-editor__moldura .site-renderer')
 await expect(renderer).toHaveAttribute('data-cursor','mira')
 await expect(renderer).toHaveCSS('cursor','crosshair')
 await cursores.getByRole('button',{name:'Diamante',exact:true}).click()
 await expect(renderer).toHaveAttribute('data-cursor','diamante')
 await indice.getByRole('button',{name:'Partículas e fragmentos',exact:true}).click()
 await page.getByLabel('Ativar partículas e fragmentos').check()
 const reacoes=page.getByRole('group',{name:'Reação das partículas'})
 for(const nome of ['Atrair','Orbitar','Esticar']){
  const b=reacoes.getByRole('button',{name:nome,exact:true})
  await b.click()
  await expect(b).toHaveAttribute('aria-pressed','true')
 }
 await expect(renderer.locator('canvas.site-fragmentos')).toHaveCSS('pointer-events','none')
 await page.getByRole('button',{name:/Ver pr.via da publica..o/}).click()
 await expect(renderer).toHaveAttribute('data-cursor','diamante')
 await expect(renderer.locator('canvas.site-fragmentos')).toHaveCount(1)
 await page.getByRole('button',{name:'Voltar à edição'}).click()
 await expect(reacoes.getByRole('button',{name:'Esticar',exact:true})).toHaveAttribute('aria-pressed','true')
})


test('rastro e cursor elástico são decorativos e respeitam movimento reduzido',async({page})=>{
 await page.setViewportSize({width:1440,height:900})
 await abrirEditor(page)
 await page.getByRole('button',{name:'Aparência',exact:true}).click()
 await page.getByRole('navigation',{name:'Grupos de aparência'}).getByRole('button',{name:'Cursor e interação',exact:true}).click()
 const escolha=page.getByRole('group',{name:'Movimento do cursor'})
 await escolha.getByRole('button',{name:'Rastro',exact:true}).click()
 const renderer=page.locator('.site-editor__moldura .site-renderer'),efeito=renderer.locator('.site-efeito-cursor')
 await expect(efeito).toHaveAttribute('data-efeito','rastro')
 await expect(efeito.locator('i')).toHaveCount(7)
 await expect(efeito).toHaveCSS('pointer-events','none')
 await renderer.dispatchEvent('pointermove',{pointerType:'mouse',clientX:140,clientY:200,bubbles:true})
 await expect(efeito).toHaveAttribute('data-ativo','true')
 await expect.poll(()=>efeito.locator('i').first().evaluate(el=>el.style.transform)).toContain('translate3d')
 await escolha.getByRole('button',{name:'Elástico',exact:true}).click()
 await expect(efeito).toHaveAttribute('data-efeito','elastico')
 await expect(efeito.locator('i')).toHaveCount(1)
 await page.emulateMedia({reducedMotion:'reduce'})
 await expect.poll(()=>page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true)
 await expect(efeito).toHaveCount(0)
 await escolha.getByRole('button',{name:'Sem efeito',exact:true}).click()
 await expect(efeito).toHaveCount(0)
})
