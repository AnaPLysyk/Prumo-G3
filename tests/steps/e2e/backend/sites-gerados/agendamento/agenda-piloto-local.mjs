import assert from 'node:assert/strict'
import {randomUUID,createHmac} from 'node:crypto'
import {chromium} from 'playwright'
import {expect} from '@playwright/test'
import {criarHashSenha} from '../../../../../../backend/plataforma/autenticacao/servico-autenticacao.ts'
import {buildApp} from '../../../../../../backend/compartilhado/aplicacao.ts'
import {RepositorioPlataformaEmMemoria,criarPortfolioInicial} from '../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts'
import {criarPortfolioInicialEmBranco} from '../../../../../../backend/sites-gerados/modelos-e-exemplos/semente-portfolio.ts'
import {criarSiteBarbeariaDemo} from '../../../../../../frontend/sites-gerados/modelos/modelo-barbearia-demo.ts'
import {diaLocal} from '../../../../../../frontend/sites-gerados/componentes/agendamento/agendamento.ts'

assert.equal(process.env.NODE_ENV,'test')
assert.ok(!process.env.DATABASE_URL)
const repo=new RepositorioPlataformaEmMemoria()
const site=criarSiteBarbeariaDemo()
const agenda=site.paginas.flatMap(p=>p.secoes).flatMap(s=>s.componentes).find(c=>c.agendamento)
agenda.agendamento.demonstrativo=false
const id=randomUUID(),endereco='agenda-qa-local'
const doc={...criarPortfolioInicialEmBranco(),website:site}
await repo.criarUsuarioComPortfolio({id,nome:'QA local',email:'agenda@teste.local',senhaHash:await criarHashSenha('senha-piloto-qa-123'),papel:'usuario',status:'ativo',emailVerificado:true,criadoEm:new Date().toISOString()},criarPortfolioInicial(id,endereco,doc,true))
const idProf=randomUUID()
await repo.criarUsuarioComPortfolio({id:idProf,nome:'Profissional QA',email:'profissional@teste.local',senhaHash:await criarHashSenha('senha-profissional-qa-123'),papel:'usuario',status:'ativo',emailVerificado:true,criadoEm:new Date().toISOString()},criarPortfolioInicial(idProf,'profissional-qa-local',criarPortfolioInicialEmBranco()))
const envios=[]
const modelos=Object.fromEntries(['agendado','confirmado','lembrete','cancelado','atraso','mensagem'].map(e=>[e,{cliente:e+'_cliente',profissional:e+'_profissional'}]))
const app=await buildApp({repositorioPlataforma:repo,agendaPiloto:true,publicacaoSemAssinatura:true,agendaWebhookPiloto:{siteId:(await repo.buscarPortfolioPublicado(endereco)).id,telefoneId:'123456789',segredo:'fixture-webhook',verificacao:'fixture-verificacao'},agendaNotificacoesPiloto:{
 enderecos:[endereco],intervaloMs:150,
 config:{provedor:{versao:'v27.0',telefoneId:'123456789',token:'fixture'},chaveLinks:'chave-de-testes-exclusivamente-local-123456789',modelos,destinatariosPermitidos:['5551900000000','5551900000003']},
 transporte:async(url,opts)=>{envios.push(JSON.parse(opts.body));return Response.json({messages:[{id:'wamid.piloto.'+envios.length}]})}
}})
let browser
try{
 const origem=await app.listen({host:'127.0.0.1',port:0})
 browser=await chromium.launch()
 const a=await browser.newContext({viewport:{width:1366,height:844}})
 const b=await browser.newContext({viewport:{width:390,height:844}})
 const g=await browser.newContext({viewport:{width:1366,height:900}})
 const gestor=await g.newPage()
 const login=await g.request.post(origem+'/api/v1/auth/login',{data:{email:'agenda@teste.local',password:'senha-piloto-qa-123'}})
 assert.equal(login.status(),200)
 const sessao=await login.json()
 await gestor.addInitScript(({token,usuario})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('portfolio_user',JSON.stringify(usuario))},{token:sessao.accessToken,usuario:sessao.usuario??{}})
 await gestor.goto(origem)
 await gestor.getByRole('button',{name:'Agendamentos',exact:true}).click()
 const painel=gestor.getByRole('region',{name:'Gestão de agendamentos'})
 await expect(painel.getByRole('heading',{name:'Configuração privada do WhatsApp'})).toBeVisible()
 await painel.getByLabel('Número comercial').fill('51900000002')
 await painel.getByLabel('Celular do profissional').first().fill('51900000003')
 await painel.getByLabel('E-mail da conta Prumo do profissional').first().fill('profissional@teste.local')
 await painel.getByText('Profissional autorizou receber avisos').first().click()
 await painel.getByRole('button',{name:'Salvar configurações privadas'}).click()
 await expect(painel.getByLabel('Número comercial')).toHaveValue('5551900000002')
 const h=await browser.newContext({viewport:{width:1366,height:900}})
 const prof=await h.newPage()
 const loginProf=await h.request.post(origem+'/api/v1/auth/login',{data:{email:'profissional@teste.local',password:'senha-profissional-qa-123'}})
 assert.equal(loginProf.status(),200)
 const sessaoProf=await loginProf.json()
 await prof.addInitScript(({token,usuario})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('portfolio_user',JSON.stringify(usuario))},{token:sessaoProf.accessToken,usuario:sessaoProf.usuario??{}})
 await prof.goto(origem)
 await prof.getByRole('button',{name:'Minha conta',exact:true}).click()
 await prof.getByRole('button',{name:'Minha agenda profissional',exact:true}).click()
 const painelProf=prof.getByRole('region',{name:'Minha agenda profissional'})
 await painelProf.getByLabel('Endereço curto do estabelecimento').fill(endereco)
 await painelProf.getByRole('button',{name:'Abrir agenda profissional'}).click()
 await expect(painelProf.getByRole('heading',{name:'Meus atendimentos (0)'})).toBeVisible()
 assert.equal((await h.request.get(origem+'/api/v1/agenda/'+endereco+'/gestao',{headers:{Authorization:'Bearer '+sessaoProf.accessToken}})).status(),404)
 const p1=await a.newPage(),p2=await b.newPage()
 let d=new Date(Date.now()+86400000);while(!agenda.agendamento.dias.includes(new Date(diaLocal(d)+'T12:00:00-03:00').getUTCDay()))d=new Date(+d+86400000)
 const abrir=async(p)=>{
  await p.goto(origem+'/p/'+endereco)
  const form=p.frameLocator('iframe.prototype-frame').getByRole('region',{name:'Agenda integrada'})
  await form.getByLabel('Data',{exact:true}).fill(diaLocal(d))
  await expect(form.getByRole('button',{name:'09:00',exact:true})).toBeEnabled()
  await form.getByRole('button',{name:'09:00',exact:true}).click()
  await form.getByLabel('Nome',{exact:true}).fill('Cliente teste')
  return form
 }
 const f1=await abrir(p1),f2=await abrir(p2)
 await f1.getByLabel('Celular').fill(process.env.QA_CELULAR_INVALIDO??'+55 51 9000-0000')
 await f1.getByRole('button',{name:'Solicitar horário'}).click()
 await expect(f1.getByRole('status')).toContainText('Confira o nome e o telefone celular')
 await f1.getByRole('button',{name:'09:00',exact:true}).click()
 await f1.getByLabel('Celular').fill('51900000000')
 await f1.getByRole('checkbox').check()
 await f1.getByRole('button',{name:'Solicitar horário'}).click()
 await expect(f1.getByRole('heading',{name:'Situação: solicitado'})).toBeVisible()
 await prof.bringToFront()
 await painelProf.getByRole('button',{name:/Cliente teste.*solicitado/}).click({timeout:15000})
 await painelProf.getByRole('button',{name:'Confirmar horário'}).click()
 await expect(painelProf.getByRole('heading',{name:'Situação: confirmado'})).toBeVisible()
 await p1.bringToFront()
 await expect(f1.getByRole('heading',{name:'Situação: confirmado'})).toBeVisible()
 await f2.getByLabel('Celular').fill('51900000001')
 await f2.getByRole('button',{name:'Solicitar horário'}).click()
 await expect(f2.getByRole('status')).toContainText('acabou de ser reservado')
 await expect(f2.getByRole('button',{name:'09:00',exact:true})).toBeDisabled()
 const privado=p1.url()
 assert.match(new URL(privado).hash,/^#atendimento=/)
 await expect.poll(()=>envios.some(x=>x.to==='5551900000000'&&x.template.name==='confirmado_cliente'),{timeout:10000}).toBe(true)
 const recebido=envios.find(x=>x.to==='5551900000000'&&x.template.name==='confirmado_cliente')
 const link=new URL(privado);link.hash='atendimento='+recebido.template.components.find(x=>x.type==='button').parameters[0].text
 await p2.goto(link.href);await p2.reload()
 await expect(f2.getByRole('heading',{name:'Situação: confirmado'})).toBeVisible()
 await f2.getByRole('button',{name:'Avisar atraso'}).click()
 await expect(f2.getByRole('list',{name:'Histórico do atendimento'})).toContainText('10 min')
 await p1.bringToFront()
 await expect(f1.getByRole('list',{name:'Histórico do atendimento'})).toContainText('10 min',{timeout:15000})
 await prof.bringToFront()
 await expect(painelProf.getByRole('list',{name:'Histórico do atendimento'})).toContainText('10 min',{timeout:15000})
 await painelProf.getByLabel('Mensagem ao cliente').fill('Tudo certo, aguardamos.')
 await painelProf.getByRole('button',{name:'Enviar mensagem'}).click()
 await expect(painelProf.getByRole('list',{name:'Histórico do atendimento'})).toContainText('Tudo certo, aguardamos.')
 await p2.bringToFront()
 await expect(f2.getByRole('list',{name:'Histórico do atendimento'})).toContainText('Tudo certo, aguardamos.')
 await prof.bringToFront()
 await painelProf.getByRole('button',{name:'Cancelar atendimento'}).click()
 await expect(painelProf.getByRole('heading',{name:'Situação: cancelado'})).toBeVisible()
 await p2.bringToFront()
 await expect(f2.getByRole('heading',{name:'Situação: cancelado'})).toBeVisible()
 await expect(f2.getByRole('button',{name:'Enviar mensagem'})).toHaveCount(0)
 await expect.poll(()=>envios.some(x=>x.template.name==='cancelado_cliente'),{timeout:10000}).toBe(true)
 await expect.poll(()=>envios.some(x=>x.template.name==='cancelado_profissional'),{timeout:10000}).toBe(true)
 assert.ok(envios.every(x=>['5551900000000','5551900000003'].includes(x.to)))
 const idMensagem='wamid.piloto.'+(envios.indexOf(recebido)+1)
 const payload=JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:'123456789'},statuses:[{id:idMensagem,status:'delivered',timestamp:String(Math.floor(Date.now()/1000))}]}}]}]})
 const assinatura='sha256='+createHmac('sha256','fixture-webhook').update(payload).digest('hex')
 const retorno=await g.request.post(origem+'/api/v1/agenda-webhook/whatsapp',{data:payload,headers:{'Content-Type':'application/json','X-Hub-Signature-256':assinatura}})
 assert.equal(retorno.status(),200)
 await gestor.bringToFront()
 await painel.locator('summary').filter({hasText:/^Notificações \(/}).click()
 await expect(painel.getByText(/confirmado.*cliente.*Entregue/)).toBeVisible({timeout:15000})
 await abrir(p2)
 console.log('PASS: E2E cliente, gestor, profissional e worker simulado; atualização automática, link de notificação, resposta, cancelamento e recibo de entrega')
}finally{if(browser)await browser.close();await app.close()}
