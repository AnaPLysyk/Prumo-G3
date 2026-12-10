import {test,expect} from '@playwright/test'
import {criarSiteBarbeariaDemo} from '../../../../../../../frontend/sites-gerados/modelos/modelo-barbearia-demo'
import {diaLocal} from '../../../../../../../frontend/sites-gerados/componentes/agendamento/agendamento'
test('agenda demonstrativa: publicar, solicitar, confirmar, cancelar e configurar',async({request,browser},testInfo)=>{
 test.setTimeout(120000)
 const doc={website:criarSiteBarbeariaDemo()}
 const email='agenda-qa-'+Date.now()+'@teste.local'
 expect((await request.post('/api/v1/auth/register',{data:{nome:'Agenda QA',email,password:'senha-segura-123'}})).status()).toBe(202)
 const reg=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}});expect(reg.status()).toBe(200)
 const token=(await reg.json()).accessToken,headers={Authorization:'Bearer '+token}
 const atual=await (await request.get('/api/v1/me/sites/rascunho',{headers})).json()
 const put=await request.put('/api/v1/me/sites/rascunho?endereco='+atual.endereco,{headers,data:{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website:doc.website},publicado:true}})
 expect(put.status(),await put.text()).toBe(200)
 const ctx=await browser.newContext({baseURL:test.info().project.use.baseURL,viewport:{width:1366,height:844}})
 const p=await ctx.newPage()
 try{
 await p.goto('/p/'+atual.endereco)
 const site=p.frameLocator('iframe.prototype-frame').locator('.site-renderer'),a=site.locator('.agenda-demo')
 await expect(a).toBeVisible()
 let d=new Date(Date.now()+86400000);while(new Date(diaLocal(d)+'T12:00:00-03:00').getUTCDay()===0)d=new Date(+d+86400000)
 await a.getByRole('button',{name:/Corte \+ barba/}).click()
 await a.getByRole('button',{name:'Escolher horário'}).click()
 await a.getByLabel('Data',{exact:true}).fill(diaLocal(d))
 await a.getByRole('button',{name:'09:00',exact:true}).click()
 await a.getByRole('button',{name:'Continuar →',exact:true}).click()
 await a.getByLabel('Nome para demonstração').fill('Cliente fictício')
 await a.getByRole('button',{name:'Solicitar agendamento'}).click()
 await expect(a.getByRole('status')).toContainText('Solicitação registrada')
 await a.getByText('Mensagem de WhatsApp',{exact:true}).click()
 await expect(a.getByText('Nenhuma mensagem foi enviada',{exact:false})).toBeVisible()
 await a.getByRole('button',{name:'Ver painel demonstrativo da barbearia'}).click()
 await a.getByRole('button',{name:'Confirmar horário'}).click()
 await expect(a.getByRole('status')).toContainText('Horário confirmado')
 await a.getByRole('button',{name:'Reagendar',exact:true}).click()
 await a.getByRole('button',{name:'11:00',exact:true}).click()
 await a.getByRole('button',{name:'Continuar →',exact:true}).click()
 await a.getByRole('button',{name:'Solicitar reagendamento'}).click()
 await expect(a.getByRole('status')).toContainText('Reagendamento registrado')
 await a.getByRole('button',{name:'Novo agendamento'}).click()
 await a.getByRole('button',{name:'Escolher horário'}).click()
 await expect(a.getByRole('button',{name:'09:00',exact:true})).toBeEnabled()
 await expect(a.getByRole('button',{name:'11:00',exact:true})).toBeDisabled()
 await p.reload()
 await expect(a.getByText('Seu agendamento · Aguardando confirmação')).toBeVisible()
 await a.getByRole('button',{name:'Cancelar solicitação'}).click()
 await a.getByRole('button',{name:'Novo agendamento'}).click()
 await a.getByRole('button',{name:'Escolher horário'}).click()
 await expect(a.getByRole('button',{name:'11:00',exact:true})).toBeEnabled()
 await p.setViewportSize({width:390,height:844})
 await expect.poll(()=>site.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(2)
 await a.scrollIntoViewIfNeeded()
 await expect.poll(()=>site.locator('header.site-renderer__topo').evaluate(e=>e.getBoundingClientRect().height)).toBeLessThan(125)
 await p.screenshot({path:testInfo.outputPath('navalha27-mobile.png'),animations:'disabled'})
 await p.setViewportSize({width:1366,height:844})
 await a.scrollIntoViewIfNeeded()
 await a.locator('.agenda-etapa').evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}))
 await p.screenshot({path:testInfo.outputPath('navalha27-desktop.png'),animations:'disabled'})
 await site.locator('#navalha-inicio').scrollIntoViewIfNeeded()
 await expect(site.locator('.site-renderer__marca')).toContainText('BARBEARIA DEMO')
 await expect(site.locator('.site-renderer__marca')).toContainText('ESTABELECIMENTO FICTÍCIO')
 await expect(site.locator('video,img')).toHaveCount(0)
 await p.screenshot({path:testInfo.outputPath('navalha27-abertura.png')})
 }finally{await ctx.close()}
})

test('perspectiva 3D: persiste, acompanha rolagem e respeita movimento reduzido',async({request,browser})=>{
 test.setTimeout(90000)
 const website=criarSiteBarbeariaDemo(),secao=website.paginas[0].secoes[1]
 const grade=secao.componentes[1]
 secao.componentes=[secao.componentes[0],...(grade.filhos??[]).map(c=>({...c,estilo:{...c.estilo,animacaoDeEntrada:'perspectiva' as const,gatilhoLocal:'rolagem' as const,intensidadeLocal:90}}))]
 const email='perspectiva-qa-'+Date.now()+'@teste.local'
 expect((await request.post('/api/v1/auth/register',{data:{nome:'Perspectiva QA',email,password:'senha-segura-123'}})).status()).toBe(202)
 const reg=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}});expect(reg.status()).toBe(200)
 const headers={Authorization:'Bearer '+(await reg.json()).accessToken}
 const atual=await(await request.get('/api/v1/me/sites/rascunho',{headers})).json()
 const put=await request.put('/api/v1/me/sites/rascunho?endereco='+atual.endereco,{headers,data:{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website},publicado:true}})
 expect(put.status(),await put.text()).toBe(200)
 const publico=await(await request.get('/api/v1/sites/'+atual.endereco)).json()
 expect(publico.conteudo.website.paginas[0].secoes[1].componentes[4].estilo.animacaoDeEntrada).toBe('perspectiva')
 const ctx=await browser.newContext({baseURL:test.info().project.use.baseURL,viewport:{width:1366,height:844}})
 try{
 const p=await ctx.newPage();await p.goto('/p/'+atual.endereco)
 const site=p.frameLocator('iframe.prototype-frame').locator('.site-renderer'),c=site.locator('#navalha-servicos .site-entrada--perspectiva')
 await expect(c).toHaveCount(4)
 const ultimo=c.last()
 await expect(ultimo).toHaveCSS('animation-name','site-perspectiva-entrada')
 const antes=await ultimo.evaluate(e=>getComputedStyle(e).transform)
 await ultimo.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
 await expect.poll(()=>ultimo.evaluate(e=>Number(getComputedStyle(e).opacity))).toBeGreaterThan(.95)
 const depois=await ultimo.evaluate(e=>getComputedStyle(e).transform)
 expect(antes).not.toBe(depois)
 await p.setViewportSize({width:390,height:844})
 await expect.poll(()=>site.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(2)
 await p.emulateMedia({reducedMotion:'reduce'})
 await expect(ultimo).toHaveCSS('opacity','1')
 await expect(ultimo).toHaveCSS('transform','none')
 }finally{await ctx.close()}
})

test('cinema imersivo: camadas independentes, navegação e responsividade',async({request,browser})=>{
 test.setTimeout(120000)
 const website=criarSiteBarbeariaDemo(),secao=website.paginas[0].secoes[1]
 secao.estilo={...secao.estilo,disposicao:'cinema'}
 website.aparencia.paralaxe=true
 const grade=secao.componentes[1]
 const svg='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='
 secao.componentes=[secao.componentes[0],...(grade.filhos??[]).map(c=>({...c,midia:svg,preco:'R$ 45,00',estilo:{...c.estilo,animacaoDeEntrada:'perspectiva' as const,gatilhoLocal:'rolagem' as const,intensidadeLocal:90}}))]
 const email='cinema-qa-'+Date.now()+'@teste.local'
 expect((await request.post('/api/v1/auth/register',{data:{nome:'Cinema QA',email,password:'senha-segura-123'}})).status()).toBe(202)
 const reg=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}});expect(reg.status()).toBe(200)
 const headers={Authorization:'Bearer '+(await reg.json()).accessToken}
 const atual=await(await request.get('/api/v1/me/sites/rascunho',{headers})).json()
 const put=await request.put('/api/v1/me/sites/rascunho?endereco='+atual.endereco,{headers,data:{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website},publicado:true}})
 expect(put.status(),await put.text()).toBe(200)
 const ctx=await browser.newContext({baseURL:test.info().project.use.baseURL,viewport:{width:1366,height:844}})
 try{
 const p=await ctx.newPage();await p.goto('/p/'+atual.endereco)
 const site=p.frameLocator('iframe.prototype-frame').locator('.site-renderer'),cards=site.locator('[data-disposicao=cinema] .site-componente--produto')
 await expect(cards).toHaveCount(4)
 await expect.poll(()=>cards.first().evaluate(e=>e.getBoundingClientRect().height)).toBeLessThanOrEqual(820)
 const card=cards.last(),img=card.locator('img'),txt=card.locator('.site-produto__texto')
 await expect(img).toHaveCSS('animation-name','cinema-lente')
 await expect(txt).toHaveCSS('animation-name','cinema-legenda')
 const antes=await img.evaluate(e=>getComputedStyle(e).transform)
 await card.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}))
 await expect.poll(()=>txt.evaluate(e=>Number(getComputedStyle(e).opacity))).toBeGreaterThan(.95)
 expect(await img.evaluate(e=>getComputedStyle(e).transform)).not.toBe(antes)
 for(const width of [1366,1024,768,390]){
 await p.setViewportSize({width,height:844});await expect.poll(()=>site.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(2)
 }
 await p.emulateMedia({reducedMotion:'reduce'})
 await expect(txt).toHaveCSS('opacity','1')
 await expect(img).toHaveCSS('animation-name','none')
 await txt.getByRole('link').click()
 await expect(site.locator('.agenda-demo')).toBeVisible()
 }finally{await ctx.close()}
})
