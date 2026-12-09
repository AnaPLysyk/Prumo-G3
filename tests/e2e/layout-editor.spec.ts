import { expect, test, type Locator, type Page } from '@playwright/test'

// Casca do editor sem sobreposição: as barras flutuantes (conta, ferramentas da prévia) não podem
// cobrir a prévia, o painel nem o rodapé Cancelar/Salvar, e a página não rola na horizontal.

const siteDeTeste = {
  versao: 1,
  nome: 'Site de teste',
  tipo: 'cardapio',
  segmento: 'acai',
  paginas: [{ id: 'p1', titulo: 'Início', slug: '/', secoes: [
    { id: 's1', titulo: 'Apresentação', visivel: true, componentes: [{ id: 'c1', tipo: 'titulo', titulo: 'Açaí do Porto', texto: '', link: '', midia: '', itens: [], preco: '' }] },
    { id: 's2', titulo: 'Cardápio', visivel: true, componentes: [{ id: 'c2', tipo: 'catalogo', titulo: 'Combinações', texto: '', link: '', midia: '', itens: ['Açaí 300 ml | R$ 14,00 | Banana', 'Açaí 500 ml | R$ 20,00 | Granola'], preco: '' }] },
  ] }],
  aparencia: {
    tipoDeFundo: 'solido', corDeFundo: '#fffaf3', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
    corDoTexto: '#38333c', corDosTitulos: '#492f5b', corDeDestaque: '#7044a5', inicioDoDegrade: '#fffaf3', fimDoDegrade: '#e9edf0',
    fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3,
    raioDaBorda: 16, movimento: 'suave',
  },
}

async function abrirEditor(page: Page) {
  const portfolio = { endereco: 'site-teste', publicado: false, emExemplos: true, revisao: 1, conteudo: { website: siteDeTeste, profile: { name: '' } } }
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(portfolio) }))
  await page.route(/\/api\/v1\/me\/sites$/,r=>r.request().method()==='GET'?r.fulfill({json:[]}):r.fallback())
 await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({timeout:20000})
  // O CSS do editor é chunk preguiçoso (main.*.css não contém nenhuma regra .site-editor): entre a
  // casca ficar visível e a folha chegar, a prévia fica em flow estático e não alcança a barra da
  // conta — medir nesse instante inverte as asserções de sobreposição. Este gate espera o layout que
  // as asserções medem; nenhuma faixa, largura ou exigência muda por causa dele.
  await page.waitForFunction(() => {
    const casca = document.querySelector('.site-editor'), previa = document.querySelector('.site-editor__moldura')
    if (!casca || !previa) return false
    const c = getComputedStyle(casca), m = getComputedStyle(previa)
    return c.position === 'fixed' && m.overflowY === 'auto' && m.flexGrow !== '0'
  }, null, { timeout: 20_000, polling: 'raf' })
}

type Caixa = { x: number; y: number; width: number; height: number }
async function caixa(alvo: Locator): Promise<Caixa> {
  const medida = await alvo.boundingBox()
  expect(medida, 'elemento precisa estar visível').not.toBeNull()
  return medida!
}
const seCruzam = (a: Caixa, b: Caixa) =>
  a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1

async function semRolagemHorizontal(page: Page) {
  const largura = await page.evaluate(() => ({ documento: document.documentElement.scrollWidth, janela: window.innerWidth }))
  expect(largura.documento).toBeLessThanOrEqual(largura.janela)
}

for (const [largura, altura] of [[1440, 900], [1024, 768], [390, 844]] as const) {
  test(`casca do editor sem sobreposição em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura })
    await abrirEditor(page)
    const celular = largura <= 900
    const barraDaConta = page.locator('.barra-conta')

    for (const aba of ['01 Conteúdo', '02 Aparência'] as const) {
      await page.locator('.site-editor__abas button', { hasText: aba }).click()
      await semRolagemHorizontal(page)

      // Aba aberta: nada de elemento cortado pela barra da conta no fim da rolagem.
      if (celular) await page.locator('.site-editor').evaluate((el) => el.scrollTo(0, el.scrollHeight))
      const conta = await caixa(barraDaConta)
      const rodape = await caixa(page.locator('.site-editor__rodape'))
      expect(seCruzam(conta, rodape), `barra da conta cobre o rodapé (${aba})`).toBe(false)

      if (!celular) {
        const moldura = await caixa(page.locator('.site-editor__moldura'))
        const ferramentas = await caixa(page.locator('.site-editor__ferramentas'))
        const lateral = await caixa(page.locator('.site-editor__lateral'))
        expect(seCruzam(conta, moldura), 'barra da conta flutua sobre a prévia').toBe(true)
        expect(seCruzam(ferramentas, moldura), 'ferramentas flutuam sobre a prévia').toBe(true)
        expect(Math.abs(moldura.y+moldura.height-altura)).toBeLessThanOrEqual(2)
        expect(seCruzam(conta, lateral), 'barra da conta cobre o painel').toBe(false)
        expect(seCruzam(ferramentas, lateral), 'ferramentas cobrem o painel').toBe(false)
      } else {
        const ferramentas = await caixa(page.locator('.site-editor__ferramentas'))
        const previa = await caixa(page.locator('.site-editor__previa'))
        expect(previa.height, 'a prévia do celular não pode virar uma página gigante').toBeLessThanOrEqual(altura)
        expect(ferramentas.y + ferramentas.height).toBeLessThanOrEqual(previa.y + previa.height + 1)
      }
    }
  })

  test(`aba Assistente em ${largura}px tem um só Salvar e não é coberta pela barra`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura })
    await abrirEditor(page)
    await page.locator('.site-editor__abas button', { hasText: '03 Assistente' }).click()
    await semRolagemHorizontal(page)
    await expect(page.locator('.site-editor__rodape')).toBeHidden()
    const iframe = await caixa(page.locator('.site-editor__ia iframe'))
    expect(iframe.width).toBeGreaterThan(Math.min(300, largura - 60))
    if (largura > 900) {
      const conta = await caixa(page.locator('.barra-conta'))
      expect(seCruzam(conta, iframe), 'barra da conta cobre a área da IA').toBe(false)
    }
  })
}

test('abrir o editor não marca alterações; só uma alteração real marca', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditor(page)
  await expect(page.getByText('Alterações não salvas')).toHaveCount(0)
  await expect(page.locator('.site-editor__cancelar')).toBeDisabled()
  await page.locator('.site-editor__abas button', { hasText: '02 Aparência' }).click()
  await expect(page.locator(".aparencia .grupo-aberto").filter({hasText:"Identidade visual"})).toBeVisible()
  await page.getByRole('list', { name: 'Paletas sugeridas' }).getByRole('button').first().click()
  await expect(page.getByText('Alterações não salvas')).toBeVisible()
})


test('painel redimensionável, canvas livre e carrossel de inserção contextual', async ({page})=>{
  await page.setViewportSize({width:1366,height:768})
  await abrirEditor(page)
  const painel=page.locator('.site-editor__lateral')
  const canvas=page.locator('.site-editor__moldura')
  const divisor=page.getByRole('separator',{name:'Redimensionar painel lateral'})
  const antes=await caixa(canvas)
  const lateralAntes=await caixa(painel)
  const d=await caixa(divisor)
  await page.mouse.move(d.x+d.width/2,d.y+d.height/2)
  await page.mouse.down()
  await page.mouse.move(d.x-120,d.y+d.height/2,{steps:8})
  await page.mouse.up()
  await expect.poll(async()=> (await caixa(painel)).width).toBeGreaterThan(lateralAntes.width+90)
  expect((await caixa(canvas)).width).toBeLessThan(antes.width-90)
  await divisor.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(async()=> (await caixa(painel)).width).toBeLessThan(lateralAntes.width+120)
  await page.getByRole('button',{name:'Recolher painel',exact:true}).click()
  await expect(painel).toBeHidden()
  expect((await caixa(canvas)).width).toBeGreaterThan(antes.width+250)
  await page.getByRole('button',{name:'Expandir painel',exact:true}).click()
  await expect(painel).toBeVisible()
  const shelf=page.getByRole('region',{name:'Inserção rápida'})
  await expect(shelf).toBeVisible()
  await shelf.getByRole('group',{name:'Elementos mais usados',exact:true}).getByRole('button',{name:'Inserir Título',exact:true}).click()
  await expect(canvas.locator('.site-componente--titulo')).toHaveCount(2)
  const inspetor=page.getByRole('region',{name:'Inspetor visual'})
  await expect(inspetor.getByRole('group',{name:'Tipografia expressiva'})).toBeVisible()
  await shelf.getByRole('button',{name:'Inserir Card',exact:true}).click()
  const card=canvas.locator('.site-componente--cartao').last()
  await expect(card).toBeVisible()
  const acabamentos=inspetor.getByRole('group',{name:'Acabamento'})
  await expect(acabamentos).toBeVisible()
  await expect(acabamentos.getByRole('button')).toHaveCount(5)
  // As opções acompanham a largura do painel (mais colunas quando ele é maior). A rolagem só é exigida na largura padrão,
  // então o painel volta ao tamanho inicial antes de medir.
  await divisor.focus()
  for (let i=0;i<40&&(await caixa(painel)).width>lateralAntes.width+4;i++) await page.keyboard.press('ArrowRight')
  expect((await caixa(painel)).width).toBeLessThanOrEqual(lateralAntes.width+4)
  const trilhoAcabamentos=acabamentos.locator('..')
  expect(await trilhoAcabamentos.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  expect(await acabamentos.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeGreaterThan(0)
  await trilhoAcabamentos.getByRole('button',{name:/^Pr.ximo: Acabamento$/}).click()
  await expect.poll(()=>acabamentos.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0)
  await trilhoAcabamentos.getByRole('button',{name:'Anterior: Acabamento'}).click()
  await expect.poll(()=>acabamentos.evaluate(el=>el.scrollLeft)).toBeLessThanOrEqual(1)
  await acabamentos.getByRole('button').first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(acabamentos.getByRole('button').nth(2)).toBeFocused()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  await expect(acabamentos.getByRole('button').nth(1)).toBeFocused()
  await acabamentos.getByRole('button',{name:'Traço forte',exact:true}).click()
  await expect(card).toHaveAttribute('data-card-local','contornado')
  await shelf.getByRole('button',{name:'Abrir estúdio de movimento',exact:true}).click()
  await expect(inspetor.locator('.inspetor-movimento')).toHaveAttribute('open','')
  await expect(shelf).toBeHidden()
  expect(seCruzam(await caixa(canvas),await caixa(page.locator('.site-editor__ferramentas')))).toBe(true)
  expect(seCruzam(await caixa(canvas),await caixa(page.locator('.barra-conta')))).toBe(true)
  await semRolagemHorizontal(page)
  await page.screenshot({path:'test-results/evidencias/workspace-redimensionado.png'})
  await page.locator('.site-editor__abas button').filter({hasText:'Conteúdo'}).click()
  await shelf.getByRole('button',{name:'Inserir seção Bento editorial',exact:true}).click()
  await expect(canvas.locator('.site-componente--grade.site-formato--bento')).toHaveCount(1)
  await expect(shelf.getByRole('group',{name:'Seções disponíveis'})).toBeVisible()
  await expect(inspetor.getByRole('group',{name:'Composição da seção'})).toBeVisible()
  await page.screenshot({path:'test-results/evidencias/workspace-secoes.png'})
})


test('grades de aparência sem rolagem horizontal e com navegação por teclado',async({page})=>{
 await page.setViewportSize({width:1440,height:900})
 await abrirEditor(page)
 await page.getByRole('button',{name:'Aparência',exact:true}).click()
 const aparencia=page.locator('.aparencia')
 const paletas=aparencia.getByRole('list',{name:'Paletas sugeridas'})
 const fundos=aparencia.getByRole('list',{name:'Tipo de fundo'})
 for(const largura of [1440,1024,390]){
  await page.setViewportSize({width:largura,height:900})
  for(const grade of [paletas,fundos]){
   await expect(grade).toBeVisible()
   expect(await grade.evaluate(el=>getComputedStyle(el).display)).toBe('grid')
   const trilho=grade.locator('..')
   expect(await trilho.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
   const excesso=await grade.evaluate(el=>el.scrollWidth-el.clientWidth)
   if(excesso>1){
    await trilho.getByRole('button',{name:/^Pr.ximo:/}).click()
    await expect.poll(()=>grade.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0)
    await trilho.getByRole('button',{name:/^Anterior:/}).click()
    await expect.poll(()=>grade.evaluate(el=>el.scrollLeft)).toBeLessThanOrEqual(1)
   }
   const botoes=grade.locator('button:not(:disabled)')
   await botoes.first().focus()
   await page.keyboard.press('ArrowRight')
   await expect(botoes.nth((await botoes.count())>2?2:1)).toBeFocused()
   await page.keyboard.press('End')
   await expect(botoes.last()).toBeFocused()
   await page.keyboard.press('Home')
   await expect(botoes.first()).toBeFocused()
  }
  await semRolagemHorizontal(page)
 }
 await fundos.getByRole('button',{name:'Aurora',exact:true}).click()
 await expect(fundos.getByRole('button',{name:'Aurora',exact:true})).toHaveAttribute('aria-pressed','true')
})

test('workspace compacto alterna editor e canvas sem perder a aba selecionada', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  try {
    const page = await context.newPage()
    await abrirEditor(page)
    const modos = page.getByRole('navigation', { name: 'Espaço de trabalho' })
    await modos.getByRole('button', { name: 'Editar', exact: true }).tap()
    await expect(page.locator('.site-editor__previa')).toBeHidden()
    await expect(page.locator('.site-editor__rodape')).toBeInViewport()
    await page.locator('.site-editor__abas button').nth(1).tap()
    await modos.getByRole('button', { name: 'Canvas', exact: true }).tap()
    await expect(page.locator('.site-editor__previa')).toBeVisible()
    await expect(page.locator('.site-editor__lateral')).toBeHidden()
    await modos.getByRole('button', { name: 'Editar', exact: true }).tap()
    await expect(page.locator('.site-editor__abas button').nth(1)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.site-editor__rodape')).toBeInViewport()
    await semRolagemHorizontal(page)
    await modos.getByRole('button', { name: 'Dividir', exact: true }).tap()
    await expect(page.locator('.site-editor__previa')).toBeVisible()
    await expect(page.locator('.site-editor__lateral')).toBeVisible()
  } finally { await context.close() }
})

test('observacao visual: rotacao, toque e controles desobstruidos', async ({browser})=>{
 test.setTimeout(120_000)
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 try {
  const page=await context.newPage()
  await abrirEditor(page)
  const modos=page.locator('.site-editor__modo-compacto')
  for(const [width,height] of [[390,844],[768,1024],[844,390],[320,568]] as const){
   await page.setViewportSize({width,height})
   for(const modo of ['Editar','Canvas','Dividir']){
    const botao=modos.getByRole('button',{name:modo,exact:true})
    await botao.tap()
    await expect(botao).toHaveAttribute('aria-pressed','true')
    await semRolagemHorizontal(page)
    const alvo=modo==='Canvas'?page.locator('.site-editor__previa'):page.locator('.site-editor__lateral')
    await expect(alvo).toBeVisible()
    expect((await caixa(alvo)).height).toBeGreaterThan(0)
    const desobstruido=await botao.evaluate(el=>{const r=el.getBoundingClientRect();return [r.y+4,r.y+r.height/2,r.bottom-4].every(y=>{const hit=document.elementFromPoint(r.x+r.width/2,y);return !!hit&&el.contains(hit)})})
    expect(desobstruido).toBe(true)
    const conta=await caixa(page.locator('.barra-conta'))
    expect(seCruzam(conta,await caixa(botao))).toBe(false)
    if(modo!=='Canvas'){
     const publicar=page.locator('.site-editor__rodape .site-editor__botao-principal')
     await expect(publicar).toBeVisible()
     const r=await caixa(publicar)
     expect(r.y+r.height, 'acao primaria precisa caber na janela').toBeLessThanOrEqual(height+1)
     expect(await publicar.evaluate(el=>{const r=el.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!hit&&el.contains(hit)})).toBe(true)
    }
    expect(await botao.evaluate(el=>getComputedStyle(el).color)).toBe(await modos.locator('button[aria-pressed=false]').first().evaluate(el=>getComputedStyle(el).color))
    await page.screenshot({path:`test-results/evidencias/observacao-${width}-${height}-${modo}.png`,animations:'disabled'})
    console.log('OBSERVACAO '+width+'x'+height+' '+modo)
   }
  }
 } finally {await context.close()}
})

test('auditoria de UX: contraste, marca compacta e acesso ao conteudo do canvas',async({browser})=>{
 test.setTimeout(120_000)
 const context=await browser.newContext({baseURL:test.info().project.use.baseURL,viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 try{
  const page=await context.newPage()
  await abrirEditor(page)
  for(const tema of ['claro','escuro']){
   await page.evaluate(t=>localStorage.setItem('prumo-tema',t),tema)
   await page.reload()
   const editor=page.locator('.site-editor')
   await expect(editor).toHaveAttribute('data-tema',tema)
   const modos=page.locator('.site-editor__modo-compacto')
   for(const [width,height] of [[320,568],[844,390],[768,1024]] as const){
    await page.setViewportSize({width,height})
    await modos.getByRole('button',{name:'Dividir',exact:true}).tap()
    const contraste=await modos.locator('button').evaluateAll(els=>{
     const c=document.createElement('canvas');c.width=c.height=1
     const ctx=c.getContext('2d')!
     const lum=(color:string)=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data.slice(0,3)).map(x=>x/255).map(x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0)}
     return els.map(el=>{const s=getComputedStyle(el);const a=lum(s.color),b=lum(s.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})
    })
    for(const razao of contraste)expect(razao).toBeGreaterThanOrEqual(4.5)
    const moldura=page.locator('.site-editor__moldura')
    await expect(moldura).toBeVisible()
    expect((await caixa(moldura)).height).toBeGreaterThanOrEqual(65)
    const deslocamento=await moldura.evaluate(el=>{el.scrollTop=el.scrollHeight;return el.scrollTop})
    expect(deslocamento).toBeGreaterThan(0)
    await moldura.evaluate(el=>{el.scrollTop=0})
    await modos.getByRole('button',{name:'Canvas',exact:true}).tap()
    const marca=page.locator('.site-renderer__marca')
    await expect(marca).toBeVisible()
    if(width===320){
     const nome=marca.locator('[data-placeholder="Nome do seu site"]')
     const logo=marca.locator('.site-renderer__logo-vazio')
     const legenda=marca.locator('.site-renderer__legenda')
     await expect(nome).toBeVisible()
     await expect(logo).toBeVisible()
     const r=await caixa(nome)
     expect(r.height).toBeLessThanOrEqual(32)
     expect(await legenda.evaluate(el=>getComputedStyle(el).opacity)).toBe('1')
    }
   }
  }
 }finally{await context.close()}
})
