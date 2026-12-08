import { expect, test, type Page } from '@playwright/test'

test.setTimeout(90_000)

test('configured cascade uses the same renderer while editing and previewing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await criarConta(page)
  await page.getByRole('region', { name: 'Modelos completos' }).getByRole('button', { name: /A.a. da Tha.s/ }).click()
  const renderer = page.locator('.site-editor__moldura .site-renderer')
  const canvas = renderer.locator('canvas.site-fluxo-cascata')
  await expect(canvas).toBeVisible()
  await expect(renderer.locator('.site-componente--fluxo.site-midia-vazia')).toHaveCount(0)
  const conferirLargura=()=>expect.poll(()=>canvas.evaluate(el=>Math.abs(Math.round(el.getBoundingClientRect().width)-(el.closest('.site-renderer') as HTMLElement).clientWidth)),{timeout:15000}).toBeLessThanOrEqual(1)
  await conferirLargura()
  // A camada ocupa toda a pagina, mas somente pixels visiveis devem selecionar o fluxo.
  const ponto = (parte:'origem'|'textura') => canvas.evaluate((el,parte) => {
    const c = el as HTMLCanvasElement
    const r = c.getBoundingClientRect()
    const g = c.getContext('2d')
    if (!g || !c.width || !c.height) return null
    const pixels = g.getImageData(0, 0, c.width, c.height).data
    for (let y = Math.max(0, r.top); y < Math.min(innerHeight, r.bottom); y += 8) {
      for (let x = Math.max(0, r.left); x < Math.min(innerWidth, r.right); x += 8) {
        const alvo = document.elementFromPoint(x, y)
        if (!alvo?.closest('.site-renderer') || alvo.closest('[data-cid],a,button,input,textarea,select,[contenteditable],[data-regiao-editavel],[data-editor-ferramenta]')) continue
        const px = Math.floor((x-r.left)*c.width/r.width)
        const py = Math.floor((y-r.top)*c.height/r.height)
        const limite=Number(c.dataset.fluxoLimite)+Number(c.dataset.fluxoInclinacao)*px
        if(!Number.isFinite(limite)||Math.abs(py-limite)<20||(parte==='origem'?py>=limite:py<=limite))continue
        if (pixels[(py*c.width+px)*4+3] > 128) return {x,y}
      }
    }
    return null
  },parte)
  await expect.poll(()=>ponto('origem'),{timeout:15000}).not.toBeNull()
  const clique = (await ponto('origem'))!
  await page.mouse.click(clique.x,clique.y)
  const composicao = page.getByRole('region',{name:'Composicao do movimento continuo'})
  await expect(composicao).toBeVisible()
  await expect(composicao.locator('[data-parte-fluxo="origem"]')).toHaveAttribute('aria-current','true')
  await expect.poll(()=>ponto('textura'),{timeout:15000}).not.toBeNull()
  const liquido=(await ponto('textura'))!
  await page.mouse.click(liquido.x,liquido.y)
  await expect(composicao.locator('[data-parte-fluxo="textura"]')).toHaveAttribute('aria-current','true')
  await expect(composicao.getByText('Imagem de origem (mão e copo)',{exact:true})).toBeHidden()
  await expect(composicao.locator('[data-parte-fluxo]:visible')).toHaveCount(1)
  await expect(composicao.getByText('Textura do líquido',{exact:true})).toBeVisible()
  const camadas=page.getByRole('region',{name:'Painel de camadas'})
  await camadas.getByRole('button',{name:/Camadas da p.gina/}).click()
  for(const [nome,parte] of [['Imagem de origem','origem'],['Textura do líquido','textura'],['Contorno do líquido','contorno'],['Movimento interno','interno'],['Gotas e respingos','gotas'],['Velocidade da animação','velocidade']]){
    const camada=camadas.getByRole('button',{name:new RegExp(nome)})
    await camada.click()
    await expect(camada).toHaveAttribute('aria-pressed','true')
    await expect(composicao.locator('[data-parte-fluxo="'+parte+'"]')).toHaveAttribute('aria-current','true')
  }
  await composicao.getByRole('slider',{name:/Velocidade/}).fill('150')
  await expect(composicao.getByRole('slider',{name:/Velocidade/})).toHaveValue('150')
  await camadas.getByRole('button',{name:/Gotas e respingos/}).click()
  await composicao.getByLabel('Gotas discretas').uncheck()
  await composicao.getByRole('button',{name:'Editar Origem',exact:true}).click()
  await composicao.getByRole('button',{name:/Separar mão e copo/}).click()
  await expect(composicao.getByText('Copo e líquido de origem',{exact:true})).toBeVisible()
  await expect(composicao.getByRole('button',{name:'Editar Mão',exact:true})).toBeVisible()
  await expect(composicao.getByText('Imagem da mão',{exact:true})).toBeHidden()
  await expect(composicao.locator('[data-parte-fluxo]:visible')).toHaveCount(1)
  await expect(composicao.getByRole('group',{name:'Partes do movimento contínuo'}).getByRole('button')).toHaveCount(7)
  for(const width of [1440,1024,390]){
    await page.setViewportSize({width,height:900})
    await expect.poll(()=>composicao.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await page.setViewportSize({width:1440,height:900})
  await composicao.screenshot({path:'test-results/evidencias/fluxo-organizado.png'})
  await camadas.getByRole('button',{name:/Mão independente/}).click()
  await expect(composicao.locator('[data-parte-fluxo="mao"]')).toHaveAttribute('aria-current','true')
  const pontoDaFoto=(x:number,y:number)=>canvas.evaluate((el,p)=>{
    const c=el as HTMLCanvasElement,r=c.getBoundingClientRect()
    const t=c.dataset.fluxoTransform?.split(',').map(Number)
    if(!t||!c.getContext('2d'))return null
    const a=new DOMMatrix(t).transformPoint({x:p.x*600/941,y:p.y*600/941})
    const px=r.left+a.x*r.width/c.width,py=r.top+a.y*r.height/c.height
    const alvo=document.elementFromPoint(px,py)
    if(!alvo?.closest('.site-renderer')||alvo.closest('[data-cid],a,button,header,footer'))return null
    if(c.getContext('2d')!.getImageData(Math.floor(a.x),Math.floor(a.y),1,1).data[3]<128)return null
    return {x:px,y:py}
  },{x,y})
  await expect.poll(()=>pontoDaFoto(210,260),{timeout:15000}).not.toBeNull()
  const copo=(await pontoDaFoto(210,260))!
  await page.mouse.click(copo.x,copo.y)
  await expect(composicao.locator('[data-parte-fluxo="origem"]')).toHaveAttribute('aria-current','true')
  await expect.poll(()=>pontoDaFoto(90,160),{timeout:15000}).not.toBeNull()
  const mao=(await pontoDaFoto(90,160))!
  await page.mouse.click(mao.x,mao.y)
  await expect(composicao.locator('[data-parte-fluxo="mao"]')).toHaveAttribute('aria-current','true')
  const recursoMao=composicao.locator('[data-parte-fluxo="mao"]')
  await recursoMao.getByRole('button',{name:'Remover',exact:true}).click()
  await expect(recursoMao.getByRole('button',{name:'Remover',exact:true})).toHaveCount(0)
  await page.getByRole('button',{name:'Desfazer',exact:true}).click()
  await expect(recursoMao.getByRole('button',{name:'Remover',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Salvar rascunho'}).click()
  await expect(page.locator('[data-estado-salvamento="salvo"]')).toBeVisible({timeout:20000})
  const consultar = () => page.evaluate(async()=>{
    const r=await fetch('/api/v1/me/sites/rascunho',{headers:{Authorization:'Bearer '+sessionStorage.getItem('portfolio_access_token')}})
    const dados=await r.json()
    const fluxo=dados.conteudo.website.paginas[0].secoes.flatMap((s:any)=>s.componentes).find((c:any)=>c.tipo==='fluxo')
    return {endereco:dados.endereco,fluxo:fluxo.fluxo,midia:fluxo.midia}
  })
  const salvo=await consultar()
  expect(salvo.fluxo).toMatchObject({velocidade:150,gotas:false})
  expect(salvo.fluxo.imagemMao).toMatch(/^data:image\//)
  expect(salvo.midia).toMatch(/^data:image\//)
  expect(salvo.midia).not.toBe(salvo.fluxo.imagemMao)
  await page.reload()
  await expect(canvas).toBeVisible({timeout:20000})
  await page.getByRole('button',{name:'Publicar',exact:true}).click()
  await expect(page.getByRole('status').filter({hasText:'salvas e publicadas'})).toBeVisible({timeout:20000})
  const publicado=await page.request.get('/api/v1/sites/'+encodeURIComponent(salvo.endereco))
  expect(publicado.status()).toBe(200)
  const publico=(await publicado.json()).conteudo.website.paginas[0].secoes.flatMap((s:any)=>s.componentes).find((c:any)=>c.tipo==='fluxo')
  expect(publico.fluxo).toMatchObject({velocidade:150,gotas:false,imagemMao:salvo.fluxo.imagemMao})
  expect(publico.midia).toBe(salvo.midia)
  await page.setViewportSize({width:1024,height:768})
  await conferirLargura()
  await page.getByRole('button', { name: /Ver pr.via da publica..o/ }).click()
  await expect(canvas).toBeVisible()
  await expect(renderer.locator('.site-componente--fluxo.site-midia-vazia')).toHaveCount(0)
})

test('produto individual: selecionar duplicar mover localizar e preservar na previa', async ({ page, browser }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await criarConta(page)
  await page.getByRole('region', { name: 'Modelos completos' }).getByRole('button', { name: /A.a. da Tha.s/ }).click()
  const renderer = page.locator('.site-editor__moldura .site-renderer')
  const produtos = renderer.locator('article[data-produto]')
  // Os modelos completos agora são carregados sob demanda.
  await expect.poll(() => produtos.count()).toBeGreaterThan(1)
  const quantidade = await produtos.count()
  const original = await produtos.first().getAttribute('data-produto')
  await produtos.first().locator('h3').click()
  await expect(produtos.first()).toHaveClass(/cardapio__produto--selecionado/)
  await renderer.getByRole('button', { name: 'Duplicar produto' }).click()
  await expect(produtos).toHaveCount(quantidade + 1)
  const copia = renderer.locator('.cardapio__produto--selecionado')
  const copiaId = await copia.getAttribute('data-produto')
  expect(copiaId).not.toBe(original)
  await renderer.getByRole('button', { name: 'Mover produto para antes' }).click()
  await expect(produtos.first()).toHaveAttribute('data-produto', copiaId!)
  const painel = page.locator('.editor-produtos-cardapio')
  const detalhe = painel.locator('[data-produto-editor="' + copiaId + '"]')
  await expect(detalhe).toHaveAttribute('open', '')
  await detalhe.getByLabel('Nome', { exact: true }).fill('Copo QA exclusivo')
  await renderer.getByRole('button', { name: 'Buscar produtos semelhantes' }).click()
  await expect(painel.getByLabel('Buscar produtos desta categoria')).toBeFocused()
  await page.getByRole('button', { name: /Apar.ncia/ }).first().click()
  await expect(detalhe.getByLabel('Nome', { exact: true })).toHaveValue('Copo QA exclusivo')
  await page.getByRole('button', { name: /Ver pr.via da publica..o/ }).click()
  await expect(renderer.locator('article[data-produto="' + copiaId + '"]')).toContainText('Copo QA exclusivo')
  await expect(renderer.locator('.cardapio__acoes-editor')).toHaveCount(0)
  await page.getByRole('button',{name:'Voltar à edição'}).click()
  await page.getByRole('button',{name:'Salvar rascunho'}).click()
  await expect(page.locator('[data-estado-salvamento="salvo"]')).toBeVisible({timeout:20_000})
  await page.reload()
  await expect(renderer.locator('article[data-produto="'+copiaId+'"]')).toContainText('Copo QA exclusivo')
  const caminho=await page.evaluate(async()=>{const token=sessionStorage.getItem('portfolio_access_token');const r=await fetch('/api/v1/me/sites/rascunho',{headers:{Authorization:'Bearer '+token}});return '/p/'+(await r.json()).endereco})
  await page.getByRole('button',{name:'Publicar',exact:true}).click()
  await expect(page.getByRole('status').filter({hasText:'salvas e publicadas'})).toBeVisible({timeout:20_000})
  const visitante=await browser.newPage({baseURL:test.info().project.use.baseURL})
  try {
    await visitante.goto(caminho)
    const publicado=visitante.frameLocator('iframe.prototype-frame').locator('.site-renderer')
    await expect(publicado.locator('article[data-produto="'+copiaId+'"]')).toContainText('Copo QA exclusivo',{timeout:20_000})
    await expect(publicado.locator('.cardapio__acoes-editor')).toHaveCount(0)
    await renderer.locator('article[data-produto="'+copiaId+'"]').locator('h3').click()
    await page.locator('[data-produto-editor="'+copiaId+'"]').getByLabel('Nome',{exact:true}).fill('Copo QA republicado')
    await page.getByRole('button',{name:'Salvar rascunho'}).click()
    await expect(page.locator('[data-estado-salvamento="salvo"]')).toBeVisible()
    await visitante.reload()
    await expect(publicado.locator('article[data-produto="'+copiaId+'"]')).toContainText('Copo QA exclusivo')
    await page.getByRole('button',{name:'Publicar',exact:true}).click()
    await expect(page.getByRole('status').filter({hasText:'salvas e publicadas'})).toBeVisible()
    await visitante.reload()
    await expect(publicado.locator('article[data-produto="'+copiaId+'"]')).toContainText('Copo QA republicado')
  } finally { await visitante.close() }
})

async function criarConta(page: Page) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Conta Modelos Completos')
  await page.getByLabel('E-mail').fill(`modelos-${Date.now()}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

test('os três sites completos estão disponíveis no editor e o portfólio funciona em desktop e celular', async ({ page }) => {
  await criarConta(page)
  const modelos = page.getByRole('region', { name: 'Modelos completos' })
  await expect(modelos.getByRole('button', { name: /Portfólio profissional/ })).toBeVisible()
  await expect(modelos.getByRole('button', { name: /G3 Institucional/ })).toBeVisible()
  await expect(modelos.getByRole('button', { name: /Açaí da Thaís/ })).toBeVisible()

  await modelos.getByRole('button', { name: /Portfólio profissional/ }).click()
  const previa = page.locator('.site-editor__moldura .site-renderer')
  await expect(previa).toHaveAttribute('data-estrutura', 'portfolio-profissional')
  for (const acabamento of ['abertura-de-portfolio', 'grade-de-competencias', 'lista-de-projetos', 'trajetoria-profissional', 'contato-de-portfolio']) {
    await expect(previa.locator(`[data-apresentacao='${acabamento}']`)).toHaveCount(1)
  }

  await page.getByRole('button', { name: /Aparência/ }).click()
  const estrutura = page.locator('.aparencia-trilho').filter({ has: page.getByRole('button', { name: 'Portfólio profissional', exact: true }) })
  await expect(estrutura).toBeVisible()
  await expect(estrutura.getByRole('button', { name: 'Portfólio profissional' })).toHaveAttribute('aria-pressed', 'true')

  await page.setViewportSize({ width: 1440, height: 900 })
  for (const tela of [{ nome: 'desktop', botao: 'Computador' }, { nome: 'celular', botao: 'Celular' }]) {
    const botao = page.getByRole('button', { name: tela.botao })
    await botao.click()
    await expect(botao).toHaveAttribute('aria-pressed', 'true')
    const renderer = tela.nome === 'celular' ? page.frameLocator('iframe[title="Prévia responsiva do site"]').locator('.site-renderer') : previa
    await expect(renderer).toBeVisible()
    // Nada pode vazar para o lado: nem o renderer, nem o título da abertura dentro da moldura.
    expect(await renderer.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    const titulo = renderer.locator("[data-apresentacao='abertura-de-portfolio'] .site-componente--titulo")
    expect(await titulo.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await page.screenshot({ path: `test-results/evidencias/portfolio-profissional-${tela.nome}.png`, fullPage: true })
  }
})


test('modelos pesados são carregados sob demanda e falha de rede preserva o site', async ({page})=>{
  const requisicoes:string[]=[]
  page.on('request',r=>{if(/\/assets\/modelo-(mvp-acai|g3-institucional)-.*\.js$/.test(r.url()))requisicoes.push(r.url())})
  await criarConta(page)
  const modelos=page.getByRole('region',{name:'Modelos completos'})
  await expect(modelos).toBeVisible()
  expect(requisicoes).toEqual([])
  const acai=modelos.getByRole('button',{name:/A.a. da Tha.s/})
  await page.route(/\/assets\/modelo-mvp-acai-.*\.js$/,r=>r.abort())
  await acai.click()
  await expect(page.getByText('Não foi possível carregar o modelo. Seu conteúdo foi preservado. Tente novamente.',{exact:true})).toBeVisible()
  await expect(modelos).toBeVisible()
  await expect(page.locator('.site-editor__moldura .site-renderer')).toHaveAttribute('data-tipo-site','branco')
  expect(requisicoes.some(url=>url.includes('modelo-g3-institucional-'))).toBe(false)
  // Um reload remove o erro de importação que o navegador pode manter em cache.
  await page.unroute(/\/assets\/modelo-mvp-acai-.*\.js$/)
  await page.reload()
  await modelos.getByRole('button',{name:/A.a. da Tha.s/}).click()
  await expect(page.locator('.site-editor__moldura .site-renderer')).toHaveAttribute('data-tipo-site','cardapio')
  await expect(page.locator('.site-editor__moldura [data-produto]').first()).toBeVisible()
  expect(requisicoes.some(url=>url.includes('modelo-mvp-acai-'))).toBe(true)
  expect(requisicoes.some(url=>url.includes('modelo-g3-institucional-'))).toBe(false)
})


test('galeria visual dos produtos seleciona, duplica e reordena a mesma categoria',async({page})=>{
 await page.setViewportSize({width:1440,height:900})
 await criarConta(page)
 await page.getByRole('region',{name:'Modelos completos'}).getByRole('button',{name:/A.a. da Tha.s/}).click()
 const renderer=page.locator('.site-editor__moldura .site-renderer')
 const produtos=renderer.locator('article[data-produto]')
 await expect.poll(()=>produtos.count()).toBeGreaterThan(1)
 const quantidade=await produtos.count()
 const original=(await produtos.first().getAttribute('data-produto'))!
 await produtos.first().locator('h3').click()
 const galeria=page.getByRole('group',{name:'Galeria visual de produtos'})
 const miniatura=galeria.locator('[data-produto-miniatura="'+original+'"]')
 await expect(miniatura.locator('.mini-foto img')).toBeVisible()
 await expect(miniatura).toHaveAttribute('data-selecionado','true')
 await miniatura.getByRole('button',{name:/Duplicar na galeria/}).click()
 await expect(produtos).toHaveCount(quantidade+1)
 const copia=galeria.locator('[data-selecionado="true"]')
 await expect(copia).toHaveCount(1)
 const id=(await copia.getAttribute('data-produto-miniatura'))!
 expect(id).not.toBe(original)
 await copia.getByRole('button',{name:/Mover antes na galeria/}).click()
 await expect(produtos.first()).toHaveAttribute('data-produto',id)
 await copia.getByRole('button',{name:/Editar na galeria/}).click()
 const detalhe=page.locator('[data-produto-editor="'+id+'"]')
 await expect(detalhe).toHaveAttribute('open','')
 await detalhe.getByLabel('Nome',{exact:true}).fill('Copo escolhido na galeria')
 await expect(produtos.first()).toContainText('Copo escolhido na galeria')
 await page.setViewportSize({width:390,height:844})
 expect(await galeria.evaluate(el=>{const trilho=el.parentElement!;return trilho.scrollWidth-trilho.clientWidth})).toBeLessThanOrEqual(1)
 await galeria.scrollIntoViewIfNeeded()
 await page.screenshot({path:'test-results/evidencias/galeria-produtos-mobile.png'})
 const vitrine=page.getByRole('region',{name:'Vitrine de produtos'})
 const categorias=vitrine.getByRole('group',{name:'Categorias da vitrine'})
 await categorias.getByRole('button',{name:/Sorvetes/}).click()
 await expect(categorias.getByRole('button',{name:/Sorvetes/})).toHaveAttribute('aria-pressed','true')
 await expect(renderer.getByRole('button',{name:'Sorvetes',exact:true})).toHaveAttribute('aria-pressed','true')
 await expect(produtos.first()).toContainText('Sorvete')
 const antes=await galeria.locator('[data-produto-miniatura]').count()
 expect(antes).toBeGreaterThan(0)
 await expect(produtos).toHaveCount(antes)
 await vitrine.getByRole('button',{name:'Criar produto +',exact:true}).click()
 await expect(produtos).toHaveCount(antes+1)
 await expect(galeria.locator('[data-selecionado="true"]')).toHaveCount(1)
})


test('aparência individual do produto é isolada e persiste no site publicado',async({page,browser})=>{
 await page.setViewportSize({width:1440,height:900})
 await criarConta(page)
 await page.getByRole('region',{name:'Modelos completos'}).getByRole('button',{name:/A.a. da Tha.s/}).click()
 const renderer=page.locator('.site-editor__moldura .site-renderer')
 const produtos=renderer.locator('article[data-produto]')
 await expect.poll(()=>produtos.count()).toBeGreaterThan(1)
 const id=(await produtos.first().getAttribute('data-produto'))!
 const outro=(await produtos.nth(1).getAttribute('data-produto'))!
 const alvo=renderer.locator('article[data-produto="'+id+'"]')
 await alvo.locator('h3').click()
 await page.getByRole('button',{name:'Aparência',exact:true}).click()
 const painel=page.getByRole('region',{name:'Aparência individual do produto'})
 await expect(painel).toBeVisible()
 await painel.getByRole('button',{name:'Paleta Verde'}).click()
 await painel.getByRole('button',{name:'Superior',exact:true}).click()
 await painel.getByLabel('Tipografia do produto').selectOption('sem-serifa')
 await painel.getByRole('slider',{name:'Arredondamento do produto'}).fill('24')
 await expect(alvo).toHaveCSS('background-color','rgb(25, 60, 50)')
 await expect(alvo).toHaveCSS('border-top-left-radius','24px')
 await expect(alvo).toHaveAttribute('data-produto-foto','topo')
 await expect(renderer.locator('article[data-produto="'+outro+'"]')).not.toHaveAttribute('data-produto-estilo','personalizado')
 await painel.getByRole('button',{name:'Restaurar aparência padrão do produto'}).click()
 await expect(alvo).not.toHaveAttribute('data-produto-estilo','personalizado')
 await page.getByRole('button',{name:'Desfazer',exact:true}).click()
 await expect(alvo).toHaveCSS('border-top-left-radius','24px')
 await page.getByRole('button',{name:/Ver pr.via da publica..o/}).click()
 await expect(alvo).toHaveCSS('background-color','rgb(25, 60, 50)')
 await page.getByRole('button',{name:'Voltar à edição'}).click()
 await page.getByRole('button',{name:'Salvar rascunho'}).click()
 await expect(page.locator('[data-estado-salvamento="salvo"]')).toBeVisible({timeout:20_000})
 await page.reload()
 await expect(alvo).toHaveCSS('border-top-left-radius','24px')
 const caminho=await page.evaluate(async()=>{const token=sessionStorage.getItem('portfolio_access_token');const r=await fetch('/api/v1/me/sites/rascunho',{headers:{Authorization:'Bearer '+token}});return '/p/'+(await r.json()).endereco})
 await page.getByRole('button',{name:'Publicar',exact:true}).click()
 await expect(page.getByRole('status').filter({hasText:'salvas e publicadas'})).toBeVisible({timeout:20_000})
 const visitante=await browser.newPage({baseURL:test.info().project.use.baseURL})
 try{
  await visitante.goto(caminho)
  const publicado=visitante.frameLocator('iframe.prototype-frame').locator('article[data-produto="'+id+'"]')
  await expect(publicado).toHaveCSS('background-color','rgb(25, 60, 50)',{timeout:20_000})
  await expect(publicado).toHaveCSS('border-top-left-radius','24px')
  await expect(publicado).toHaveAttribute('data-produto-foto','topo')
  await visitante.setViewportSize({width:390,height:844})
  await expect(publicado).toBeVisible()
  await expect(publicado.locator('[data-adicionar]')).toBeVisible()
 }finally{await visitante.close()}
})


test('cardápio responde à largura do próprio componente sem quebrar preços e botões', async ({page}) => {
  await page.setViewportSize({width:1440,height:900})
  await criarConta(page)
  await page.getByRole('region',{name:'Modelos completos'}).getByRole('button',{name:/A.a. da Tha.s/}).click()
  const cardapio=page.locator('.site-editor__moldura .site-componente--cardapio').first()
  await expect(cardapio.locator('article[data-produto]').first()).toBeVisible({timeout:20000})
  for(const largura of [1000,800,550,350,280]){
    await cardapio.evaluate((el,w)=>{(el as HTMLElement).style.setProperty('width',w+'px','important');(el as HTMLElement).style.setProperty('max-width','none','important')},largura)
    await expect.poll(()=>cardapio.locator('.cardapio__grade').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(largura>850?2:1)
    const geometrias=await cardapio.locator('article[data-produto]').evaluateAll(els=>els.map(el=>{
      const b=el.getBoundingClientRect(),preco=el.querySelector('.cardapio__preco')!,botao=el.querySelector('.cardapio__adicionar, .cardapio__indisponivel')!,p=preco.getBoundingClientRect(),a=botao.getBoundingClientRect()
      return {preco:p.left>=b.left-1&&p.right<=b.right+1&&preco.scrollWidth<=preco.clientWidth+1,botao:a.left>=b.left-1&&a.right<=b.right+1&&botao.scrollWidth<=botao.clientWidth+1,quebra:getComputedStyle(botao).whiteSpace,altura:a.height,disponivel:botao.classList.contains('cardapio__adicionar')}
    }))
    for(const g of geometrias){expect(g.preco).toBe(true);expect(g.botao).toBe(true);if(g.disponivel){expect(g.quebra).toBe('nowrap');expect(g.altura).toBeGreaterThanOrEqual(43)}}
  }
})
