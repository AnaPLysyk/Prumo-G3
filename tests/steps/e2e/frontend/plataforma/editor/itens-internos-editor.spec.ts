import {expect,test} from '@playwright/test'
import {criarSite,criarComponente} from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'
test.use({viewport:{width:1440,height:900}})
test('itens de lista e galeria: seleção individual, duplicação, ordem e prévia',async({page})=>{
  const website=criarSite('branco')
  const lista={...criarComponente('lista'),id:'lista-qa',titulo:'Lista QA',itens:['Primeiro item','Segundo item'],exemplo:false}
  const imagem='/favicon.ico'
  const galeria={...criarComponente('galeria'),id:'galeria-qa',titulo:'Galeria QA',midia:imagem,itens:[imagem+'?b'],exemplo:false}
  website.paginas[0].secoes=[{id:'secao-qa',titulo:'Seção QA',visivel:true,componentes:[lista,galeria]}]
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/,r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({endereco:'qa-itens',publicado:false,revisao:1,conteudo:{website,profile:{name:''}}})}))
  await page.goto('/')
  await page.evaluate(()=>sessionStorage.setItem('portfolio_access_token','token-de-teste'))
  await page.reload()
  const canvas=page.locator('.site-editor__moldura')
  const linhas=canvas.locator('[data-cid="lista-qa"] [data-item-edicao]')
  await expect(linhas).toHaveCount(2)
  await linhas.nth(1).click()
  const painel=page.getByRole('region',{name:'Itens do elemento selecionado'})
  const segundo=painel.locator('[data-item-editor="1"]')
  await expect(segundo).toHaveAttribute('open','')
  const visual=painel.getByRole('group',{name:'Galeria visual de itens'})
  await expect(visual.locator('[data-item-miniatura]')).toHaveCount(2)
  await expect(visual.locator('[data-item-miniatura="1"]')).toHaveAttribute('data-selecionado','true')
  await visual.locator('[data-item-miniatura="1"]').getByRole('button',{name:/Duplicar item na galeria/}).click()
  await expect(linhas).toHaveCount(3)
  const copia=painel.locator('[data-item-editor="2"]')
  await expect(copia).toHaveAttribute('open','')
  await copia.getByLabel('Conteúdo do item').fill('Terceiro QA')
  await copia.getByRole('button',{name:'Subir item'}).click()
  await expect(linhas.nth(1)).toHaveText('Terceiro QA')
  await expect(linhas.nth(2)).toHaveText('Segundo item')
  const fotos=canvas.locator('[data-cid="galeria-qa"] figure[data-item-edicao]')
  await expect(fotos).toHaveCount(2)
  await fotos.first().locator('img').click()
  const foto=painel.locator('[data-item-editor="-1"]')
  await expect(foto).toHaveAttribute('open','')
  await expect(visual.locator('[data-item-miniatura="-1"] .mini-foto img')).toHaveAttribute('src',imagem)
  await visual.locator('[data-item-miniatura="-1"]').getByRole('button',{name:/Duplicar item na galeria/}).click()
  await expect(fotos).toHaveCount(3)
  await visual.locator('[data-item-miniatura="0"]').getByRole('button',{name:/Mover item depois na galeria/}).click()
  await expect(fotos.nth(1).locator('img')).toHaveAttribute('src',imagem+'?b')
  await page.getByRole('button',{name:'Ver prévia da publicação'}).click()
  await expect(canvas.locator('.site-componente--lista li')).toHaveCount(3)
  await expect(canvas.locator('.site-componente--galeria figure')).toHaveCount(3)
  await expect(canvas.locator('[data-item-edicao]')).toHaveCount(0)
})


test('carrossel identificado no conteúdo: editar título, adicionar e selecionar imagens',async({page})=>{
 const website=criarSite('branco')
 const foto='/favicon.ico'
 const carrossel={...criarComponente('carrossel'),id:'carrossel-qa',titulo:'Fotos do projeto',midia:foto,itens:[foto+'?b'],exemplo:false}
 website.paginas[0].secoes=[{id:'secao-qa',titulo:'Portfólio QA',visivel:true,componentes:[carrossel]}]
 await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/,r=>r.fulfill({json:{endereco:'qa-carrossel',publicado:false,revisao:1,conteudo:{website,profile:{name:''}}}}))
 await page.goto('/')
 await page.evaluate(()=>sessionStorage.setItem('portfolio_access_token','token-de-teste'))
 await page.reload()
 const canvas=page.locator('.site-editor__moldura')
 await canvas.locator('[data-cid="carrossel-qa"] figure img').first().click()
 const contexto=page.getByRole('region',{name:'Conteúdo do elemento selecionado'})
 await expect(contexto).toHaveAttribute('data-tipo-conteudo','carrossel')
 await expect(contexto.getByRole('heading',{name:'Carrossel',exact:true})).toBeVisible()
 await contexto.getByRole('button',{name:'Editar Título',exact:true}).click()
 await contexto.getByRole('textbox',{name:'Título',exact:true}).fill('Carrossel editado')
 const painel=page.getByRole('region',{name:'Itens do elemento selecionado'})
 await expect(painel.getByRole('group',{name:'Galeria visual de itens'}).locator('[data-item-miniatura]')).toHaveCount(2)
 await painel.getByRole('button',{name:'+ Adicionar imagem',exact:true}).click()
 await painel.getByRole('textbox',{name:/Nova imagem.*endere/}).fill(foto+'?c')
 await painel.getByRole('button',{name:'Incluir imagem',exact:true}).click()
 await expect(canvas.locator('[data-cid="carrossel-qa"] figure')).toHaveCount(3)
 await expect(painel.locator('[data-item-editor]')).toHaveCount(1)
 await expect(painel.locator('[data-item-editor="1"]')).toBeVisible()
 await page.getByRole('button',{name:'Ver prévia da publicação'}).click()
 await expect(canvas.locator('.site-componente--carrossel')).toHaveAttribute('aria-label','Carrossel editado')
 await expect(canvas.locator('.site-componente--carrossel figure')).toHaveCount(3)
})


const documentosAuditados=['portfolio','cardapio','institucional',...(process.env.E2E_AUDITORIA_PUBLICA==='1'?['ana','acai-mvp-4bd0b63f','prumo-g3-ce54e884']:[])]
for(const modelo of documentosAuditados){
 test('conteúdo contextual das seções e elementos do modelo '+modelo,async({page,request})=>{
  test.setTimeout(300000)
  test.skip(!!process.env.BASE_URL,'Auditoria somente no editor local isolado')
  const real=!['portfolio','cardapio','institucional'].includes(modelo)
  const documentoPublico=real?await request.get('https://g3-api-hml.onrender.com/api/v1/sites/'+modelo):undefined
  if(documentoPublico)expect(documentoPublico.status()).toBe(200)
  const website:ReturnType<typeof criarSite>=documentoPublico?(await documentoPublico.json()).conteudo.website:modelo==='portfolio'?(await import('../../../../../../frontend/sites-gerados/modelos/modelo-portfolio-profissional')).criarSitePortfolioProfissional():modelo==='cardapio'?(await import('../../../../../../frontend/sites-gerados/modelos/modelo-acai-da-thais')).criarSiteAcaiDaThais():(await import('../../../../../../frontend/sites-gerados/modelos/modelo-g3-institucional')).criarSiteG3Institucional()
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/,r=>r.fulfill({json:{endereco:'qa-contexto-'+modelo,publicado:false,revisao:1,conteudo:{website,profile:{name:''}}}}))
  await page.goto('/')
  await page.evaluate(()=>sessionStorage.setItem('portfolio_access_token','token-de-teste'))
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({timeout:20000})
  const contexto=page.getByRole('region',{name:'Conteúdo do elemento selecionado'})
  const secao=page.getByRole('region',{name:'Conteúdo da seção selecionada'})
  for(const p of website.paginas){
   await page.getByLabel('Página atual',{exact:true}).selectOption(p.id)
   for(const [i,s] of p.secoes.entries()){
    await page.getByRole('group',{name:'Seções desta página'}).getByRole('button').nth(i).click()
    await expect(secao).toHaveAttribute('data-conteudo-sid',s.id)
    await expect(secao.locator('[data-conteudo-filho]')).toHaveCount(s.componentes.length)
    for(const c of s.componentes){
     if(c.bloqueadoEdicao)continue
     await secao.locator('[data-conteudo-filho="'+c.id+'"]').click()
     await expect(contexto).toHaveAttribute('data-conteudo-cid',c.id)
     await expect(contexto).toHaveAttribute('data-tipo-conteudo',c.tipo)
     const visitarFilhos=async(pai:ReturnType<typeof criarComponente>,caminho:string[])=>{
      await expect(contexto.locator('[data-conteudo-filho]')).toHaveCount(pai.filhos?.length??0)
      for(const filho of pai.filhos??[]){
       if(filho.bloqueadoEdicao)continue
       await contexto.locator('[data-conteudo-filho="'+filho.id+'"]').click()
       await expect(contexto).toHaveAttribute('data-conteudo-cid',filho.id)
       await expect(contexto).toHaveAttribute('data-tipo-conteudo',filho.tipo)
       await visitarFilhos(filho,[...caminho,filho.id])
       await contexto.getByRole('button',{name:'Voltar ao elemento pai',exact:true}).click()
       // Retorna ao pai sem remontar o caminho desde a seção.
       await expect(contexto).toHaveAttribute('data-conteudo-cid',pai.id)
      }
     }
     await visitarFilhos(c,[c.id])
     await contexto.getByRole('button',{name:'Voltar à seção',exact:false}).click()
     await expect(secao).toHaveAttribute('data-conteudo-sid',s.id)
    }
   }
  }
 })
}
