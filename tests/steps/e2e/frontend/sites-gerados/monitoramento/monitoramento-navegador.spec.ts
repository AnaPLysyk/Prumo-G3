import {test,expect,type APIRequestContext} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {criarSite,criarComponente} from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'
import type {ComponenteDoSite} from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'
const c=(tipo:Parameters<typeof criarComponente>[0],id:string,dados:Partial<ComponenteDoSite>={}):ComponenteDoSite=>({...criarComponente(tipo),id,titulo:id,exemplo:false,decorativa:false,...dados})
async function publicar(request:APIRequestContext,componentes:ComponenteDoSite[]){
 const email='monitor-browser-'+randomUUID()+'@teste.local'
 expect((await request.post('/api/v1/auth/register',{data:{nome:'QA navegador',email,password:'senha-segura-123'}})).status()).toBe(202)
 const v=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}})
 expect(v.ok()).toBeTruthy()
 const token=(await v.json()).accessToken,headers={Authorization:'Bearer '+token}
 const atual=await (await request.get('/api/v1/me/sites/rascunho',{headers})).json()
 const website=criarSite('branco','','Monitor navegador')
 website.paginas[0].secoes=[{id:'s1',titulo:'QA',visivel:true,componentes}]
 const endereco=atual.endereco
 const r=await request.put('/api/v1/me/sites/rascunho?endereco='+endereco,{headers,data:{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website},publicado:true}})
 expect(r.status(),await r.text()).toBe(200)
 const dados=async()=>await (await request.get('/api/v1/me/desempenho?endereco='+endereco,{headers})).json()
 return {endereco,token,dados}
}
test.beforeEach(async({baseURL})=>{test.skip(!baseURL||!['127.0.0.1','localhost'].includes(new URL(baseURL).hostname),'Usa contas descartáveis apenas no servidor local.')})
test('video nativo reproduz de verdade e registra inicio, conclusao e tempo',async({page,request})=>{
 await page.goto('/')
 // Mídia original gerada localmente pelo navegador, sem dependência de CDN.
 const bytes=await page.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='blue';ctx.fillRect(0,0,160,90)
  const stream=canvas.captureStream(12),rec=new MediaRecorder(stream,{mimeType:'video/webm'})
  const chunks:Blob[]=[]
  const fim=new Promise<Blob>(resolve=>{rec.ondataavailable=e=>chunks.push(e.data);rec.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'}))})
  rec.start();let n=0
  const timer=setInterval(()=>{ctx.fillStyle=n++%2?'blue':'green';ctx.fillRect(0,0,160,90)},80)
  await new Promise(r=>setTimeout(r,2300));rec.stop();clearInterval(timer)
  const b=await fim;stream.getTracks().forEach(t=>t.stop())
  return Array.from(new Uint8Array(await b.arrayBuffer()))
 })
 await page.context().route('**/qa-monitor-video.webm',r=>r.fulfill({status:200,contentType:'video/webm',body:Buffer.from(bytes)}))
 const s=await publicar(request,[c('video','video-real',{midia:'/qa-monitor-video.webm'})])
 await page.goto('/p/'+s.endereco)
 const video=page.frameLocator('iframe.prototype-frame').locator('video[data-desempenho-componente="video-real"]')
 await video.scrollIntoViewIfNeeded()
 await expect.poll(async()=> (await s.dados()).medicoes.find((m:any)=>m.acao==='exibicao')?.quantidade).toBe(1)
 await video.evaluate(async(el:HTMLVideoElement)=>{el.muted=true;await el.play()})
 await expect.poll(()=>video.evaluate((el:HTMLVideoElement)=>el.ended),{timeout:15000}).toBe(true)
 await expect.poll(async()=> (await s.dados()).medicoes.find((m:any)=>m.acao==='video_conclusao')?.quantidade).toBe(1)
 const d=await s.dados()
 expect(d.medicoes.find((m:any)=>m.acao==='video_reproducao')?.quantidade).toBe(1)
 expect(d.medicoes.find((m:any)=>m.acao==='video_tempo')?.duracaoMs??0).toBeGreaterThan(500)
})
test('carrossel registra rolagem, FAQ registra somente abertura e editor nao emite telemetria',async({page,request})=>{
 await page.setViewportSize({width:390,height:844})
 const s=await publicar(request,[c('carrossel','galeria-real',{midia:'/favicon.ico',itens:Array.from({length:5},(_,i)=>'/favicon.ico?foto='+i),formato:'carrossel'}),c('faq','faq-real',{itens:['Pergunta QA | Resposta QA']})])
 await page.goto('/p/'+s.endereco)
 const raiz=page.frameLocator('iframe.prototype-frame').locator('.site-renderer')
 const galeria=raiz.locator('[data-desempenho-componente="galeria-real"]')
 await galeria.scrollIntoViewIfNeeded()
 await expect.poll(()=>galeria.evaluate(el=>el.scrollWidth>el.clientWidth+24)).toBe(true)
 await expect.poll(async()=> (await s.dados()).medicoes.find((m:any)=>m.componenteId==='galeria-real'&&m.acao==='exibicao')?.quantidade).toBe(1)
 await galeria.evaluate(async el=>{await new Promise(r=>setTimeout(r,800));el.scrollLeft=el.scrollWidth})
 await expect.poll(async()=> (await s.dados()).medicoes.find((m:any)=>m.acao==='navegacao')?.quantidade??0).toBeGreaterThan(0)
 const pergunta=raiz.locator('summary').filter({hasText:'Pergunta QA'})
 await pergunta.click();await pergunta.click()
 await expect.poll(async()=> (await s.dados()).medicoes.find((m:any)=>m.acao==='faq_abertura')?.quantidade).toBe(1)
 await page.goto('/')
 await page.evaluate(({token,endereco})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('prumo_site_atual',endereco)},{token:s.token,endereco:s.endereco})
 await page.reload()
 await expect(page.locator('.site-editor')).toBeVisible({timeout:20000})
 const antes=(await s.dados()).interacoes
 let enviados=0
 page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/eventos'))enviados++})
 await page.getByRole('button',{name:/^Meus sites/}).click()
 await page.getByRole('button',{name:'Desempenho',exact:true}).click()
 const painel=page.getByRole('region',{name:'Desempenho do site'})
 await painel.getByRole('button',{name:'Componentes',exact:true}).click()
 await expect(painel.getByRole('row').filter({hasText:'galeria-real'}).first()).toBeVisible()
 for(const largura of [390,768,1366]){
  await page.setViewportSize({width:largura,height:900})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura+1)
 }
 expect(enviados).toBe(0)
 expect((await s.dados()).interacoes).toBe(antes)
})
