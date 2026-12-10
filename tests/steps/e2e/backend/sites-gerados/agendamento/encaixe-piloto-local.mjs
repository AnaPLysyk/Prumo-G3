import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright'
import {expect} from '@playwright/test'
import {criarHashSenha} from '../../../../../../backend/plataforma/autenticacao/servico-autenticacao.ts'
import {buildApp} from '../../../../../../backend/compartilhado/aplicacao.ts'
import {RepositorioPlataformaEmMemoria,criarPortfolioInicial} from '../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts'
import {criarPortfolioInicialEmBranco} from '../../../../../../backend/sites-gerados/modelos-e-exemplos/semente-portfolio.ts'
import {criarSiteBarbeariaDemo} from '../../../../../../frontend/sites-gerados/modelos/modelo-barbearia-demo.ts'
assert.equal(process.env.NODE_ENV,'test')
assert.ok(!process.env.DATABASE_URL)
const repo=new RepositorioPlataformaEmMemoria(),site=criarSiteBarbeariaDemo()
const agenda=site.paginas.flatMap(p=>p.secoes).flatMap(s=>s.componentes).find(c=>c.agendamento).agendamento
agenda.demonstrativo=false
const id=randomUUID(),endereco='encaixe-qa-local'
await repo.criarUsuarioComPortfolio({id,nome:'QA local',email:'encaixe@teste.local',senhaHash:await criarHashSenha('senha-piloto-qa-123'),papel:'usuario',status:'ativo',emailVerificado:true,criadoEm:new Date().toISOString()},criarPortfolioInicial(id,endereco,{...criarPortfolioInicialEmBranco(),website:site},true))
let agora=Date.parse('2026-12-07T10:00:00-03:00')
const app=await buildApp({repositorioPlataforma:repo,agendaPiloto:true,agendaRelogioPiloto:()=>agora,publicacaoSemAssinatura:true})
let browser
try{
 const origem=await app.listen({host:'127.0.0.1',port:0})
 browser=await chromium.launch()
 const g=await browser.newContext({viewport:{width:1366,height:900}}),a=await browser.newContext({viewport:{width:390,height:844}}),b=await browser.newContext({viewport:{width:1366,height:900}})
 const gestor=await g.newPage(),cliente=await a.newPage(),segundo=await b.newPage()
 const login=await g.request.post(origem+'/api/v1/auth/login',{data:{email:'encaixe@teste.local',password:'senha-piloto-qa-123'}})
 assert.equal(login.status(),200)
 const sessao=await login.json(),headers={Authorization:'Bearer '+sessao.accessToken}
 await gestor.addInitScript(({token,usuario})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('portfolio_user',JSON.stringify(usuario))},{token:sessao.accessToken,usuario:sessao.usuario??{}})
 await gestor.goto(origem)
 await gestor.getByRole('button',{name:'Agendamentos',exact:true}).click()
 const painel=gestor.getByRole('region',{name:'Gestão de agendamentos'})
 await expect(painel.getByRole('heading',{name:'Atendimentos (0)'})).toBeVisible()
 const base=origem+'/api/v1/agenda/'+endereco
 const servicoId=agenda.servicos[0].id,profissionalId=agenda.profissionais[0].id
 const reserva=await g.request.post(base+'/reservas',{data:{servicoId,profissionalId,inicio:agora+30*60000,nome:'Cliente anterior',telefone:'51900000000',aceitaWhatsApp:false}})
 assert.equal(reserva.status(),201)
 const anterior=(await reserva.json()).reserva
 const abrir=async(p,nome,telefone)=>{
  await p.clock.setFixedTime(new Date(agora))
  await p.goto(origem+'/p/'+endereco)
  const f=p.frameLocator('iframe.prototype-frame').getByRole('region',{name:'Agenda integrada'})
  await f.getByRole('button',{name:'Quero atendimento agora'}).click()
  await f.getByLabel('Profissional').selectOption(profissionalId)
  await f.getByLabel('Nome',{exact:true}).fill(nome)
  await f.getByLabel('Celular').fill(telefone)
  await f.getByRole('button',{name:'Entrar na fila de espera'}).click()
  await expect(f.getByRole('heading',{name:'Situação: Aguardando encaixe'})).toBeVisible()
  return f
 }
 const f=await abrir(cliente,'Cliente primeiro','51900000001')
 agora+=1000
 const f2=await abrir(segundo,'Cliente segundo','51900000002')
 await gestor.bringToFront()
 await painel.getByRole('button',{name:/Fila de espera/}).click()
 await expect(painel.getByRole('button',{name:/Cliente primeiro.*aguardando_encaixe/})).toBeVisible({timeout:15000})
 await expect(painel.getByRole('button',{name:/Cliente segundo.*aguardando_encaixe/})).toBeVisible()
 const cancel=await g.request.post(base+'/reservas/'+anterior.id+'/acoes',{headers,data:{tipo:'cancelar',revisao:1}})
 assert.equal(cancel.status(),200)
 await cliente.bringToFront()
 await expect(f.getByRole('heading',{name:'Situação: Vaga disponível'})).toBeVisible({timeout:15000})
 await f.getByRole('button',{name:'Aceitar vaga'}).click()
 await expect(f.getByRole('heading',{name:'Situação: confirmado'})).toBeVisible()
 await cliente.reload()
 await expect(f.getByRole('heading',{name:'Situação: confirmado'})).toBeVisible()
 await expect(f.getByRole('list',{name:'Histórico do atendimento'})).toContainText('encaixe_ofertado')
 await gestor.bringToFront()
 await painel.getByRole('button',{name:/Cliente segundo.*aguardando_encaixe/}).click()
 await painel.getByRole('button',{name:'Oferecer encaixe'}).click()
 await segundo.bringToFront()
 await expect(f2.getByRole('heading',{name:'Situação: Vaga disponível'})).toBeVisible({timeout:15000})
 await f2.getByRole('button',{name:'Recusar vaga'}).click()
 await expect(f2.getByRole('heading',{name:'Situação: Encaixe recusado'})).toBeVisible()
 await gestor.bringToFront()
 await painel.getByRole('button',{name:'Histórico',exact:true}).click()
 await expect(painel.getByRole('button',{name:/Cliente segundo.*recusado/})).toBeVisible({timeout:15000})
 assert.equal((await a.request.get(base+'/gestao')).status(),404)
 console.log('PASS: E2E encaixe cliente e gestor em navegadores isolados; cancelamento, prioridade, aceite, recusa, recarga e acesso privado')
}finally{if(browser)await browser.close();await app.close()}
