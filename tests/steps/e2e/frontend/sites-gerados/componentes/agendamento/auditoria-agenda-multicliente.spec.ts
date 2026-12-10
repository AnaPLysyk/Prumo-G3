import {test,expect} from '@playwright/test'
import {criarSiteBarbeariaDemo} from '../../../../../../../frontend/sites-gerados/modelos/modelo-barbearia-demo'
import {diaLocal} from '../../../../../../../frontend/sites-gerados/componentes/agendamento/agendamento'

test('auditoria: detectar disponibilidade divergente em dois navegadores isolados',async({request,browser})=>{
 test.setTimeout(90000)
 const email='agenda-auditoria-'+Date.now()+'@teste.local'
 expect((await request.post('/api/v1/auth/register',{data:{nome:'Agenda Auditoria',email,password:'senha-segura-123'}})).status()).toBe(202)
 const reg=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}});expect(reg.status()).toBe(200)
 const headers={Authorization:'Bearer '+(await reg.json()).accessToken}
 const atual=await (await request.get('/api/v1/me/sites/rascunho',{headers})).json()
 const put=await request.put('/api/v1/me/sites/rascunho?endereco='+atual.endereco,{headers,data:{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website:criarSiteBarbeariaDemo()},publicado:true}})
 expect(put.status(),await put.text()).toBe(200)
 const opts={baseURL:test.info().project.use.baseURL,viewport:{width:1366,height:844}}
 const c1=await browser.newContext(opts),c2=await browser.newContext(opts)
 try{
  const p1=await c1.newPage(),p2=await c2.newPage()
  let d=new Date(Date.now()+86400000);while(new Date(diaLocal(d)+'T12:00:00-03:00').getUTCDay()===0)d=new Date(+d+86400000)
  const abrir=async(p:typeof p1)=>{
   await p.goto('/p/'+atual.endereco)
   const a=p.frameLocator('iframe.prototype-frame').locator('.agenda-demo')
   await a.getByRole('button',{name:/Corte \+ barba/}).click()
   await a.getByRole('button',{name:'Escolher horário'}).click()
   await a.getByLabel('Data',{exact:true}).fill(diaLocal(d))
   return a
  }
  const a1=await abrir(p1)
  await a1.getByRole('button',{name:'09:00',exact:true}).click()
  await a1.getByRole('button',{name:'Continuar →',exact:true}).click()
  await a1.getByLabel('Nome para demonstração').fill('Cliente teste A')
  await a1.getByRole('button',{name:'Solicitar agendamento'}).click()
  await expect(a1.getByRole('status')).toContainText('Solicitação registrada')
  const a2=await abrir(p2)
  // Este é o requisito real, hoje violado pela implementação localStorage.
  // Marcar somente após a preparação evita confundir falhas de setup com este defeito.
  test.fail(true,'Agenda demonstrativa não compartilha reservas entre navegadores')
  await expect(a2.getByRole('button',{name:'09:00',exact:true})).toBeDisabled({timeout:1500})
 }finally{await c1.close();await c2.close()}
})
