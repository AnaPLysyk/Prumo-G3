import {expect,test} from '@playwright/test'

// Site de três páginas: a busca tem que resolver o que NÃO está na página aberta.
const website={versao:1,nome:'Lanchonete',tipo:'cardapio',segmento:'',paginas:[
  {id:'p1',titulo:'Início',slug:'/',secoes:[{id:'s1',titulo:'Apresentação',visivel:true,componentes:[
    {id:'c1',tipo:'titulo',titulo:'Bem-vindo',texto:'',link:'',midia:'',itens:[],preco:''}]}]},
  {id:'p2',titulo:'Cardápio',slug:'/cardapio',secoes:[
    {id:'s2',titulo:'Pizzas',visivel:true,componentes:[{id:'c2',tipo:'cardapio',titulo:'Pizza salgada',texto:'',link:'',midia:'',itens:[],preco:'',cardapio:{categorias:[{id:'cat1',nome:'Salgadas'}],produtos:[{id:'pr1',categoriaId:'cat1',nome:'Calabresa',descricao:'Molho, mussarela e calabresa',precoCentavos:4900,imagem:'',disponivel:true,visivel:true,quantidadeMaxima:99}],complementos:[]}}]},
    {id:'s3',titulo:'Promoção',visivel:true,componentes:[{id:'c3',tipo:'whatsapp',titulo:'Peça pelo zap',texto:'',link:'',midia:'',itens:[],preco:''}]}]},
  {id:'p3',titulo:'Contato',slug:'/contato',secoes:[{id:'s4',titulo:'Onde estamos',visivel:true,componentes:[
    {id:'c4',tipo:'mapa',titulo:'Loja centro',texto:'',link:'',midia:'',itens:[],preco:''}]}]}
],aparencia:{tipoDeFundo:'solido',corDeFundo:'#ffffff',corDoTexto:'#111111',corDosTitulos:'#111111',corDeDestaque:'#005862',imagemDeFundo:'',corSobreposta:'#000000',opacidadeSobreposta:0,inicioDoDegrade:'#ffffff',fimDoDegrade:'#eeeeee',fonte:'sans',larguraMaxima:1120,espacamento:32,colunasCelular:1,colunasTablet:2,colunasComputador:3,raioDaBorda:16,movimento:'suave'}}

async function abrir(page){
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/,r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({endereco:'lanchonete',publicado:false,revisao:1,conteudo:{website,profile:{name:''}}})}))
  await page.goto('/')
  await page.evaluate(()=>sessionStorage.setItem('portfolio_access_token','token-de-teste'))
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.biblioteca-rapida')).toBeVisible()
  // Canary: se o documento do fixture for recusado, o editor abre um site novo e a busca não acha nada.
  await expect(page.locator('select[aria-label="Página atual"]')).toHaveValue('p1')
}

const buscar=async(page,termo)=>{
  const campo=page.locator('#busca-universal-editor')
  await campo.fill('')
  await campo.fill(termo)
}

test('a busca acha um item de outra página, troca a página, seleciona e rola até ele',async({page})=>{
  await page.setViewportSize({width:1440,height:900})
  await page.emulateMedia({reducedMotion:'reduce'})
  await abrir(page)
  const paginaAtual=page.locator('select[aria-label="Página atual"]')
  expect(await paginaAtual.inputValue()).toBe('p1')
  await buscar(page,'calabresa')
  const item=page.locator('.biblioteca-categoria[data-grupo="elemento"] .busca-editor-item').first()
  // Achei o cardápio da OUTRA página pelo texto de um item dele.
  await expect(item).toContainText('Calabresa')
  await expect(item).toContainText('Pizzas')
  await item.click()
  await expect(paginaAtual).toHaveValue('p2')
  const alvo=page.locator('.site-editor__moldura [data-cid="c2"]')
  await expect(alvo).toBeVisible()
  const caixa=await page.locator('.site-editor__moldura').boundingBox()
  const box=await alvo.boundingBox()
  expect(box.y).toBeGreaterThanOrEqual(caixa.y-2)
  expect(box.y+box.height).toBeLessThanOrEqual(caixa.y+caixa.height+2)
  // Seleção chegou no alvo: o inspetor mostra o caminho Site › Pizzas › Cardápio com pedido.
  const inspetor=page.getByRole('region',{name:'Inspetor visual'})
  await expect(inspetor).toBeVisible()
  await expect(inspetor.getByRole('button',{name:'Pizzas'})).toBeVisible()
  await expect(inspetor.locator('strong').filter({hasText:'Cardápio com pedido'})).toBeVisible()
  await expect(alvo).toHaveClass(/is-selecionado/)
  await expect(alvo.locator('[data-produto="pr1"]')).toHaveClass(/cardapio__produto--selecionado/)
  await expect(page.locator('#busca-universal-editor')).toHaveValue('')
  await page.screenshot({path:'test-results/evidencias/busca-global-outra-pagina.png'})
})

test('a busca acha pelo sinônimo e pelo nome do tipo, não só pelo texto',async({page})=>{
  await page.setViewportSize({width:1440,height:900})
  await abrir(page)
  await buscar(page,'zap')
  await expect(page.locator('.biblioteca-categoria[data-grupo="elemento"] .busca-editor-item').first()).toContainText('Peça pelo zap')
  await buscar(page,'cardápio')
  await expect(page.locator('.biblioteca-categoria[data-grupo="elemento"] .busca-editor-item').first()).toContainText('Pizza salgada')
})

test('a busca acha a página pelo nome e abre a camada pedida',async({page})=>{
  await page.setViewportSize({width:1440,height:900})
  await abrir(page)
  await buscar(page,'contato')
  await page.locator('.biblioteca-categoria[data-grupo="pagina"] .busca-editor-item').filter({hasText:'Contato'}).first().click()
  await expect(page.locator('select[aria-label="Página atual"]')).toHaveValue('p3')
  await buscar(page,'degradê')
  await page.locator('.biblioteca-categoria[data-grupo="camada"] .busca-editor-item').filter({hasText:'Fundo do site'}).first().click()
  await expect(page.getByLabel('Ajustes do fundo')).toBeVisible()
  await expect(page.locator('.site-editor__abas button').filter({hasText:'Aparência'})).toHaveAttribute('aria-pressed','true')
  await page.screenshot({path:'test-results/evidencias/busca-global-camada.png'})
})

test('a busca de camada da seção leva para a página e abre as partículas',async({page})=>{
  await page.setViewportSize({width:1440,height:900})
  await abrir(page)
  await buscar(page,'partículas')
  const item=page.locator('.biblioteca-categoria[data-grupo="camada"] .busca-editor-item').filter({hasText:'Partículas · Pizzas'}).first()
  await expect(item).toBeVisible()
  await item.click()
  // A camada abre o painel da Aparência: a página trocou (a seção do Cardápio está no canvas) e o painel certo abriu.
  await expect(page.locator('.site-editor__abas button').filter({hasText:'Aparência'})).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('.site-editor__moldura section.site-renderer__secao[data-sid="s2"]')).toBeVisible()
  await expect(page.getByLabel('Ajustes das partículas')).toBeVisible()
})

// Celular: a busca é justamente o atalho para o que não cabe na tela.
test('no celular a busca acha o elemento da outra página e leva até ele',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.emulateMedia({reducedMotion:'reduce'})
  await abrir(page)
  const busca=page.locator('#busca-universal-editor')
  await expect(busca).toBeVisible()
  await buscar(page,'calabresa')
  await page.locator('.biblioteca-categoria[data-grupo="elemento"] .busca-editor-item').first().click()
  await expect(page.locator('select[aria-label="Página atual"]')).toHaveValue('p2')
  await expect(page.locator('.site-editor__moldura [data-cid="c2"]')).toBeVisible()
  await page.screenshot({path:'test-results/evidencias/busca-global-celular.png'})
})
