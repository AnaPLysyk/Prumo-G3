import {expect, test} from '@playwright/test'

const siteBase:any={versao:1,nome:'Site teste',tipo:'institucional',segmento:'',paginas:[{id:'p1',titulo:'Início',slug:'/',secoes:[
  {id:'s1',titulo:'Apresentação',visivel:true,componentes:[{id:'c1',tipo:'titulo',titulo:'Título original',texto:'',link:'',midia:'',itens:[],preco:''}]},
  {id:'s2',titulo:'Curta',visivel:true,componentes:[{id:'c2',tipo:'texto',titulo:'',texto:'Uma linha só.',link:'',midia:'',itens:[],preco:''}]}]}],
  aparencia:{tipoDeFundo:'solido',corDeFundo:'#ffffff',corDoTexto:'#111111',corDosTitulos:'#111111',corDeDestaque:'#005862',imagemDeFundo:'',corSobreposta:'#000000',opacidadeSobreposta:0,inicioDoDegrade:'#ffffff',fimDoDegrade:'#eeeeee',fonte:'sans',larguraMaxima:1120,espacamento:32,colunasCelular:1,colunasTablet:2,colunasComputador:3,raioDaBorda:16,movimento:'suave'}}

async function abrir(page){
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/,r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({endereco:'site-teste',publicado:false,revisao:1,conteudo:{website:siteBase,profile:{name:''}}})}))
  await page.goto('/')
  await page.evaluate(()=>sessionStorage.setItem('portfolio_access_token','token-de-teste'))
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

// O que a rodada exige: nada de faixa de fundo embaixo do site, em nenhum modo de aparelho.
for(const modo of ['computador','tablet','celular']){
  test('sem faixa vazia embaixo do site no modo '+modo,async({page})=>{
    await page.setViewportSize({width:1440,height:900})
    await abrir(page)
    await page.getByRole('button',{name:new RegExp('^'+modo+'$','i')}).first().click()
    await expect(page.locator('.site-editor__previa')).toBeVisible()
    const medida=await page.evaluate(()=>{
      const area=document.querySelector('.site-editor__emulador')??document.querySelector('.site-editor__moldura')
      const quadro=document.querySelector('.site-editor__emulador-superficie')??document.querySelector('.site-renderer')
      const a=area.getBoundingClientRect(),q=quadro.getBoundingClientRect()
      return {folgaEmbaixo:Math.round(a.bottom-q.bottom),folgaEmCima:Math.round(q.top-a.top),
        previaFim:Math.round(a.bottom),janela:window.innerHeight,
        paddingPrevia:getComputedStyle(document.querySelector('.site-editor__previa')).paddingBottom,
        paddingEditor:getComputedStyle(document.querySelector('.site-editor')).paddingBottom}
    })
    expect(medida.folgaEmbaixo,`sobram ${medida.folgaEmbaixo}px de fundo abaixo do site`).toBeLessThanOrEqual(1)
    expect(medida.paddingPrevia,'a barra inferior não pode reservar faixa').toBe('0px')
    expect(medida.paddingEditor,'o editor não pode reservar faixa para a barra da conta').toBe('0px')
    expect(medida.previaFim).toBeGreaterThanOrEqual(medida.janela-1)
    await page.screenshot({path:`test-results/evidencias/sem-faixa-${modo}.png`})
  })
}

test('controles inferiores flutuam sobre o site e não empurram o layout',async({page})=>{
  await page.setViewportSize({width:1440,height:900})
  await abrir(page)
  await page.getByRole('button',{name:/^celular$/i}).first().click()
  const geometria=await page.evaluate(()=>{
    const f=document.querySelector('.site-editor__ferramentas').getBoundingClientRect()
    const c=document.querySelector('.barra-conta').getBoundingClientRect()
    const p=document.querySelector('.site-editor__previa').getBoundingClientRect()
    return {ferramentas:getComputedStyle(document.querySelector('.site-editor__ferramentas')).position,
      conta:getComputedStyle(document.querySelector('.barra-conta')).position,
      ferramentasDentroDaArea:f.bottom<=p.bottom+1&&f.right<=p.right+1,
      sobreOPreview:f.top<p.bottom}
  })
  expect(geometria.ferramentas).toBe('absolute')
  expect(geometria.conta).toBe('fixed')
  expect(geometria.ferramentasDentroDaArea,'as ferramentas precisam caber na área do site').toBe(true)
  expect(geometria.sobreOPreview,'as ferramentas ficam sobre o site, não abaixo dele').toBe(true)
})

test('prévia da publicação também não reserva faixa para as barras',async({page})=>{
  await page.setViewportSize({width:1440,height:900})
  await abrir(page)
  await page.getByRole('button',{name:/^celular$/i}).first().click()
  await page.getByRole('button',{name:'Ver prévia da publicação'}).click()
  await expect(page.locator('.site-editor--previsualizacao')).toBeVisible()
  const medida=await page.evaluate(()=>{
    const area=document.querySelector('.site-editor__emulador').getBoundingClientRect()
    const quadro=document.querySelector('.site-editor__emulador-superficie').getBoundingClientRect()
    return {folgaEmbaixo:Math.round(area.bottom-quadro.bottom),
      paddingPrevia:getComputedStyle(document.querySelector('.site-editor__previa')).paddingBottom}
  })
  expect(medida.paddingPrevia).toBe('0px')
  expect(medida.folgaEmbaixo).toBeLessThanOrEqual(1)
  await page.screenshot({path:'test-results/evidencias/sem-faixa-previa-publicacao.png'})
})
