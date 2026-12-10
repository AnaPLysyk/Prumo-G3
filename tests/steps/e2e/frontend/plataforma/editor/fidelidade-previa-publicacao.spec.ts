import { expect, test, type Locator, type Page } from '@playwright/test'
import { aplicarModeloNoEditor } from './modelo-no-editor'
import { criarSiteG3Institucional } from '../../../../../../frontend/sites-gerados/modelos/modelo-g3-institucional'

// Fidelidade: o que a pessoa vê na "prévia da publicação" do editor precisa ser o que o visitante vê na URL pública.
// Compara estrutura, textos e estilos computados em quatro tamanhos de tela, para cada modelo oferecido.
test.setTimeout(180_000)

const TELAS = [
  { nome: 'desktop', width: 1440, height: 900 },
  { nome: 'notebook', width: 1280, height: 800 },
  { nome: 'tablet', width: 768, height: 1024 },
  { nome: 'celular', width: 390, height: 844 },
]

const ESTILOS = [
  'display', 'position', 'color', 'background-color', 'background-image', 'font-family', 'font-size', 'font-weight',
  'line-height', 'letter-spacing', 'text-align', 'border-radius', 'border-top-width', 'box-shadow', 'opacity',
  'padding-top', 'padding-left', 'margin-top', 'margin-left', 'gap', 'flex-direction', 'grid-template-columns',
]

// Foto do site visível: uma linha por elemento, com o que a pessoa enxerga (texto, estilos) e não com detalhes internos.
async function fotografar(raiz: Locator) {
  return raiz.evaluate((no, estilos) => {
    const elementos = [no, ...Array.from(no.querySelectorAll('*'))]
    return elementos
      .filter((el) => !el.closest('[data-editor-ferramenta], .pi-indicador, .site-editor__ferramentas'))
      .map((el) => {
        const css = getComputedStyle(el)
        const textoProprio = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent?.trim()).join(' ').trim()
        return `${el.tagName.toLowerCase()}.${Array.from(el.classList).filter((c) => !/editavel|selecionad|--editando/.test(c)).sort().join('.')}|${textoProprio}|${estilos.map((p) => css.getPropertyValue(p)).join('~')}`
      })
  }, ESTILOS)
}

// Quando as duas fotos divergem, diz a primeira linha diferente (em vez de só "false"). Vazio = iguais.
function primeiraDiferenca(daPrevia: string[], doPublicado: string[]) {
  const total = Math.max(daPrevia.length, doPublicado.length)
  for (let n = 0; n < total; n += 1) {
    if (daPrevia[n] !== doPublicado[n]) return `linha ${n} de ${daPrevia.length}/${doPublicado.length}
 prévia:    ${daPrevia[n]}
 publicado: ${doPublicado[n]}`
  }
  return ''
}

// Largura da janela que contém o site e largura do próprio site (só para a mensagem de falha).
function larguras(raiz: Locator) {
  return raiz.evaluate((no) => {
    const cadeia = (el: Element | null) => {
      const linhas: string[] = []
      for (let atual = el; atual && linhas.length < 4; atual = atual.parentElement) {
        const css = getComputedStyle(atual)
        linhas.push(`${atual.tagName.toLowerCase()}.${atual.className}[display=${css.display} ml=${css.marginLeft} left=${css.left} pl=${css.paddingLeft} jc=${css.justifyContent} ji=${css.justifyItems} tr=${css.transform} w=${Math.round(atual.getBoundingClientRect().width)}]`)
      }
      return linhas.join(' < ')
    }
    return `${no.ownerDocument.defaultView?.innerWidth}px / site ${Math.round(no.getBoundingClientRect().width)}px / data-largura=${no.getAttribute('data-largura')} / conteudo ${Math.round(no.querySelector('.site-renderer__conteudo')?.getBoundingClientRect().width ?? -1)}px a ${Math.round(no.querySelector('.site-renderer__conteudo')?.getBoundingClientRect().left ?? -1)}px da esquerda | cadeia: ${cadeia(no.querySelector('.site-renderer__conteudo'))}`
  })
}

async function criarConta(page: Page, nome: string) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill(nome)
  await page.getByLabel('E-mail').fill(`fidelidade-${Date.now()}-${Math.floor(Math.random() * 1e6)}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

// Quantidade de modelos oferecidos no editor (todos menos o site em branco): cada um vira um teste próprio.
const QUANTIDADE_DE_MODELOS = Number(process.env.FIDELIDADE_MODELOS ?? 10)

for (let posicao = 0; posicao < QUANTIDADE_DE_MODELOS; posicao += 1) {
  test(`prévia da publicação e site publicado são iguais — modelo ${posicao + 1}`, async ({ browser }) => {
    const dono = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const pagina = await dono.newPage()
    await criarConta(pagina, `Fidelidade ${posicao}`)
    const botoes = pagina.getByRole('region', { name: 'Modelos prontos' }).locator('.modelos-trilho > li > button')
    await expect(botoes).toHaveCount(10)
    const modelo = ((await botoes.nth(posicao).innerText()).split('\n')[0] ?? `modelo-${posicao}`).trim()
    await botoes.nth(posicao).click()
    // Texto de exemplo não editado não vai para o site publicado. Para comparar o site inteiro, a pessoa
    // (aqui, o teste) escreve em cada texto da página, como faria ao personalizar o modelo.
    const textos = pagina.locator('.site-renderer .site-editavel')
    const total = await textos.count()
    expect(total).toBeGreaterThan(5)
    for (let n = 0; n < total; n += 1) {
      const campo = textos.nth(n)
      if (!(await campo.isVisible())) continue
      await campo.scrollIntoViewIfNeeded({ timeout: 15_000 })
      await campo.click()
      await campo.fill(n === 0 ? `Site ${modelo.slice(0, 20)}` : `Texto ${n} do modelo ${modelo.slice(0, 12)}`)
      await campo.evaluate((el) => (el as HTMLElement).blur())
    }
    await pagina.getByRole('button', { name: 'Publicar', exact: true }).click()
    await expect(pagina.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
    const endereco = await pagina.evaluate(async () => {
      const resposta = await fetch('/api/v1/me/sites/rascunho', { headers: { Authorization: `Bearer ${sessionStorage.getItem('portfolio_access_token')}` } })
      return (await resposta.json()).endereco as string
    })
    await pagina.getByRole('button', { name: 'Ver prévia da publicação' }).click()

    const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const paginaPublica = await visitante.newPage()
    const divergencias: string[] = []

    for (const tela of TELAS) {
      await pagina.setViewportSize(tela)
      await paginaPublica.setViewportSize(tela)
      await paginaPublica.goto(`/p/${endereco}`)
      const publicado = paginaPublica.frameLocator('iframe.prototype-frame').locator('.site-renderer')
      await expect(publicado).toBeVisible({ timeout: 20_000 })
      const previa = pagina.locator('.site-editor__moldura .site-renderer')
      await expect(previa).toBeVisible()
      // Os dois contextos nascem com "reduzir movimento": mesmo estado de animação, tudo já no lugar final.
      await pagina.waitForTimeout(400)
      const daPrevia = await fotografar(previa)
      const doPublicado = await fotografar(publicado)
      const falhas = daPrevia.map((linha, i) => ({ i, linha })).filter(({ linha, i }) => linha !== (doPublicado[i] ?? '<ausente>'))
      if (daPrevia.length !== doPublicado.length) divergencias.push(`${modelo} @ ${tela.nome}: ${daPrevia.length} elementos na prévia × ${doPublicado.length} no publicado`)
      else if (falhas.length) divergencias.push(`${modelo} @ ${tela.nome}: ${falhas.length} diferença(s). Ex.: prévia=${falhas[0].linha.slice(0, 260)} | publicado=${(doPublicado[falhas[0].i] ?? '').slice(0, 260)}`)
      await pagina.screenshot({ path: `test-results/evidencias/fidelidade-${posicao + 1}-${tela.nome}-previa.png` })
      await paginaPublica.screenshot({ path: `test-results/evidencias/fidelidade-${posicao + 1}-${tela.nome}-publicado.png` })
    }
    await dono.close()
    await visitante.close()
    expect(divergencias, divergencias.join('\n')).toEqual([])
  })
}

// O modelo G3 Institucional tem botão próprio (fora dos nove) e é o mais sensível: marca animada, fragmentos e CSS por seção.
test('prévia da publicação e site publicado são iguais — G3 Institucional', async ({ browser }) => {
  const dono = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const pagina = await dono.newPage()
  await criarConta(pagina, 'Fidelidade G3')
  await aplicarModeloNoEditor(pagina, criarSiteG3Institucional())
  await pagina.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(pagina.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  const endereco = await pagina.evaluate(async () => {
    const resposta = await fetch('/api/v1/me/sites/rascunho', { headers: { Authorization: `Bearer ${sessionStorage.getItem('portfolio_access_token')}` } })
    return (await resposta.json()).endereco as string
  })
  await pagina.getByRole('button', { name: 'Ver prévia da publicação' }).click()
  const visitante = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const paginaPublica = await visitante.newPage()
  const divergencias: string[] = []
  for (const tela of TELAS) {
    await pagina.setViewportSize(tela)
    await paginaPublica.setViewportSize(tela)
    await paginaPublica.goto(`/p/${endereco}`)
    const publicado = paginaPublica.frameLocator('iframe.prototype-frame').locator('.site-renderer')
    await expect(publicado).toBeVisible({ timeout: 20_000 })
    const previa = pagina.locator('.site-editor__moldura .site-renderer')
    await expect(previa).toBeVisible()
    await pagina.waitForTimeout(400)
    const daPrevia = await fotografar(previa)
    const doPublicado = await fotografar(publicado)
    const falhas = daPrevia.map((linha, i) => ({ i, linha })).filter(({ linha, i }) => linha !== (doPublicado[i] ?? '<ausente>'))
    if (daPrevia.length !== doPublicado.length) divergencias.push(`G3 @ ${tela.nome}: ${daPrevia.length} elementos na prévia × ${doPublicado.length} no publicado`)
    else if (falhas.length) divergencias.push(`G3 @ ${tela.nome}: ${falhas.length} diferença(s). Ex.: prévia=${falhas[0].linha.slice(0, 300)} | publicado=${(doPublicado[falhas[0].i] ?? '').slice(0, 300)}`)
    await pagina.screenshot({ path: `test-results/evidencias/fidelidade-g3-${tela.nome}-previa.png` })
    await paginaPublica.screenshot({ path: `test-results/evidencias/fidelidade-g3-${tela.nome}-publicado.png` })
  }
  await dono.close()
  await visitante.close()
  expect(divergencias, divergencias.join('\n')).toEqual([])
})


// Construção pela interface, sem importar modelo pronto nem gravar o documento por API.
for(const tipo of ['portfolio','cardapio','institucional'] as const){
 test('construcao do zero pela interface: '+tipo,async({page,browser})=>{
  test.skip(!!process.env.BASE_URL,'Somente ambiente local descartável')
  await page.setViewportSize({width:1440,height:900})
  await page.emulateMedia({reducedMotion:'reduce'})
  const nome='Estúdio QA '+tipo
  await criarConta(page,nome)
  const canvas=page.locator('.site-editor__moldura .site-renderer')
  const biblioteca=page.getByRole('region',{name:'Inserção rápida'})
  const busca=biblioteca.getByRole('searchbox',{name:'Buscar ou criar no editor'})
  const contexto=page.getByRole('region',{name:'Conteúdo do elemento selecionado'})
  const secao=page.getByRole('region',{name:'Conteúdo da seção selecionada'})
  await expect(canvas.locator('[data-cid]')).toHaveCount(0)
  const inserir=async(rotulo:string,tipo:string)=>{
   await busca.fill(rotulo)
   await biblioteca.getByRole('button',{name:'Inserir '+rotulo,exact:true}).click()
   await expect(contexto).toHaveAttribute('data-tipo-conteudo',tipo)
  }
  const editar=async(rotulo:string,valor:string)=>{
   await contexto.getByRole('button',{name:'Editar '+rotulo,exact:true}).click()
   await contexto.getByRole('textbox',{name:rotulo,exact:true}).fill(valor)
  }
  const voltar=async()=>{await contexto.getByRole('button',{name:/Voltar à seção/}).click();await expect(secao).toBeVisible()}
  const novaSecao=async()=>{await busca.fill('');await biblioteca.getByRole('button',{name:'Inserir seção vazia',exact:true}).click();await expect(secao).toBeVisible()}
  await novaSecao()
  await inserir('Título','titulo')
  await editar('Texto do título',nome)
  await voltar()
  await inserir('Texto','texto')
  await editar('Texto','Criado inteiramente no editor visual')
  await voltar()
  await novaSecao()
  if(tipo==='portfolio'){
   await inserir('Card','cartao')
   await editar('Título','Projetos de qualidade')
   await inserir('Container','container')
   await editar('Título','Projeto independente')
   await inserir('Texto','texto')
   await editar('Texto','Automação e testes de API')
   await voltar()
   await inserir('Carrossel','carrossel')
   await editar('Título','Demonstrações')
   const itens=page.getByRole('region',{name:'Itens do elemento selecionado'})
   await itens.getByRole('button',{name:'+ Adicionar imagem',exact:true}).click()
   await itens.getByRole('textbox',{name:/Nova imagem.*endere/}).fill('/favicon.ico')
   await itens.getByRole('button',{name:'Incluir imagem',exact:true}).click()
  }else if(tipo==='cardapio'){
   await inserir('Cardápio com pedido','cardapio')
   await editar('Título do cardápio','Cardápio artesanal')
   const menu=page.getByLabel('Produtos do elemento selecionado')
   await menu.getByRole('button',{name:'+ Categoria',exact:true}).click()
   await menu.getByLabel(/Nome da categoria/).last().fill('Copos')
   await menu.getByRole('button',{name:'Criar produto +',exact:true}).click()
   const produto=menu.locator('[data-produto-editor]').last()
   await expect(produto).toHaveAttribute('open','')
   await produto.getByLabel('Nome',{exact:true}).fill('Açaí especial')
   await produto.getByLabel('Tamanho',{exact:true}).fill('500 ml')
   await produto.getByLabel('Preço (R$)',{exact:true}).fill('19,90')
   await voltar()
   await busca.fill('WhatsApp')
   await biblioteca.getByRole('button',{name:'Inserir WhatsApp',exact:true}).click()
   const modal=page.getByRole('dialog',{name:'Configurar WhatsApp'})
   await modal.getByRole('textbox',{name:/Número comercial/}).fill('5511999998888')
   await modal.getByRole('button',{name:'Adicionar componente',exact:true}).click()
  }else{
   await inserir('Card','cartao')
   await editar('Título','Soluções digitais')
   await inserir('Cena 3D','cena-3d')
   await editar('Título da cena','Tecnologia em movimento')
   await page.getByRole('button',{name:'Aparência',exact:true}).click()
   const estudio=page.getByRole('region',{name:'Estúdio 3D'})
   await estudio.getByRole('slider',{name:'Quantidade de objetos',exact:true}).fill('2')
   await estudio.getByRole('button',{name:'Editar objeto 2',exact:true}).click()
   await estudio.getByLabel('Forma do objeto 2',{exact:true}).selectOption('esfera')
   await estudio.getByLabel('Cor do objeto 2',{exact:true}).fill('#005862')
  }
  await page.getByRole('button',{name:'Aparência',exact:true}).click()
  await page.locator('.aparencia').getByRole('slider',{name:'Opacidade',exact:true}).fill('88')
  await page.getByRole('button',{name:'Salvar rascunho'}).click()
  await expect(page.getByRole('status').filter({hasText:'Rascunho salvo'})).toBeVisible()
  await page.reload()
  await expect(canvas).toContainText(nome)
  await page.getByRole('button',{name:'Publicar',exact:true}).click()
  await expect(page.getByRole('status').filter({hasText:'salvas e publicadas'})).toBeVisible({timeout:20000})
  const endereco=await page.evaluate(async()=>{const r=await fetch('/api/v1/me/sites/rascunho',{headers:{Authorization:'Bearer '+sessionStorage.getItem('portfolio_access_token')}});return (await r.json()).endereco})
  await page.getByRole('button',{name:'Ver prévia da publicação'}).click()
  const visitante=await browser.newContext({baseURL:test.info().project.use.baseURL,viewport:{width:1440,height:900},reducedMotion:'reduce'})
  try{
   const publico=await visitante.newPage()
   await publico.goto('/p/'+endereco)
   const site=publico.frameLocator('iframe.prototype-frame').locator('.site-renderer')
   const respostaPublica=await publico.request.get('/api/v1/sites/'+encodeURIComponent(endereco))
   expect(respostaPublica.status()).toBe(200)
   await expect(site).toContainText(nome,{timeout:20000})
   await expect(site).toContainText(tipo==='portfolio'?'Automação e testes de API':tipo==='cardapio'?'Açaí especial':'Tecnologia em movimento')
   for(const tela of [TELAS[0],TELAS[3]]){
    await page.setViewportSize(tela);await publico.setViewportSize(tela)
    await expect.poll(async()=>{const d=primeiraDiferenca(await fotografar(canvas),await fotografar(site));return d&&`tela ${tela.nome}: janela ${await larguras(canvas)} | publicado ${await larguras(site)}
${d}`},{timeout:10000}).toBe('')
   }
  }finally{await visitante.close()}
 })
}
