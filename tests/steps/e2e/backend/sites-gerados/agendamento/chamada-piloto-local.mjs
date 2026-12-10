import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright'
import {expect} from '@playwright/test'
import {criarHashSenha} from '../../../../../../backend/plataforma/autenticacao/servico-autenticacao.ts'
import {buildApp} from '../../../../../../backend/compartilhado/aplicacao.ts'
import {RepositorioPlataformaEmMemoria,criarPortfolioInicial} from '../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts'
import {criarPortfolioInicialEmBranco} from '../../../../../../backend/sites-gerados/modelos-e-exemplos/semente-portfolio.ts'
import {criarSiteBarbeariaDemo} from '../../../../../../frontend/sites-gerados/modelos/modelo-barbearia-demo.ts'
assert.equal(process.env.NODE_ENV,'test');assert.ok(!process.env.DATABASE_URL)
const repo=new RepositorioPlataformaEmMemoria(),site=criarSiteBarbeariaDemo()
const agenda=site.paginas.flatMap(p=>p.secoes).flatMap(s=>s.componentes).find(c=>c.agendamento).agendamento
agenda.demonstrativo=false
const endereco='chamada-qa-local',senha='senha-piloto-qa-123'
async function criar(email,endereco,website){
 const id=randomUUID(),doc={...criarPortfolioInicialEmBranco(),...(website?{website}:{})}
 await repo.criarUsuarioComPortfolio({id,nome:email,email,senhaHash:await criarHashSenha(senha),papel:'usuario',status:'ativo',emailVerificado:true,criadoEm:new Date().toISOString()},criarPortfolioInicial(id,endereco,doc,!!website))
}
await criar('gestor-chamada@teste.local',endereco,site)
await criar('barbeiro-a@teste.local','barbeiro-a-qa')
await criar('barbeiro-b@teste.local','barbeiro-b-qa')
let agora=Date.parse('2026-12-07T10:00:00-03:00')
const app=await buildApp({repositorioPlataforma:repo,agendaPiloto:true,agendaRelogioPiloto:()=>agora,publicacaoSemAssinatura:true})
let browser
try{
 const origem=await app.listen({host:'127.0.0.1',port:0})
 browser=await chromium.launch()
 const ctx=()=>browser.newContext({viewport:{width:1366,height:900}})
 const g=await ctx(),a=await ctx(),b=await ctx(),cl=await browser.newContext({viewport:{width:390,height:844}})
 async function login(c,email,p){
  const r=await c.request.post(origem+'/api/v1/auth/login',{data:{email,password:senha}})
  assert.equal(r.status(),200)
  const s=await r.json()
  if(p)await p.addInitScript(({token,usuario})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('portfolio_user',JSON.stringify(usuario))},{token:s.accessToken,usuario:s.usuario??{}})
  return {Authorization:'Bearer '+s.accessToken}
 }
 const base=origem+'/api/v1/agenda/'+endereco,headers=await login(g,'gestor-chamada@teste.local')
 const ids=agenda.profissionais.slice(0,2).map(p=>p.id)
 assert.equal(ids.length,2)
 const conf=await g.request.put(base+'/gestao/configuracao',{headers,data:{comercial:'',lembretes:[],profissionais:ids.map((id,i)=>({id,telefone:'',aceitaWhatsApp:false,emailConta:['barbeiro-a@teste.local','barbeiro-b@teste.local'][i]}))}})
 assert.equal(conf.status(),200)
 async function abrir(c,email){
  const p=await c.newPage(),h=await login(c,email,p)
  await p.goto(origem)
  await p.getByRole('button',{name:'Minha conta',exact:true}).click()
  await p.getByRole('button',{name:'Minha agenda profissional',exact:true}).click()
  const painel=p.getByRole('region',{name:'Minha agenda profissional'})
  await painel.getByLabel('Endereço curto do estabelecimento').fill(endereco)
  await painel.getByRole('button',{name:'Abrir agenda profissional'}).click()
  await expect(painel.getByRole('heading',{name:/Chamadas de atendimento/})).toBeVisible()
  return {p,painel,h}
 }
 const p1=await abrir(a,'barbeiro-a@teste.local'),p2=await abrir(b,'barbeiro-b@teste.local')
 const cliente=await cl.newPage()
 await cliente.clock.setFixedTime(new Date(agora))
 await cliente.goto(origem+'/p/'+endereco)
 const f=cliente.frameLocator('iframe.prototype-frame').getByRole('region',{name:'Agenda integrada'})
 await f.getByRole('button',{name:'Quero atendimento agora'}).click()
 await expect(f.getByLabel('Profissional')).toHaveValue('*')
 await f.getByLabel('Nome',{exact:true}).fill('Cliente chamado')
 await f.getByLabel('Celular').fill('51900000009')
 await f.getByRole('button',{name:'Entrar na fila de espera'}).click()
 await expect(f.getByText(/Buscando barbeiros disponíveis/)).toBeVisible()
 for(const p of [p1,p2]){
  await p.p.bringToFront()
  await expect(p.painel.getByRole('button',{name:'Aceitar chamada'})).toBeVisible({timeout:15000})
  const preco=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(agenda.servicos[0].precoCentavos/100)
  await expect(p.painel.getByRole('region',{name:'Chamadas de atendimento'})).toContainText(preco)
 }
 await p1.p.bringToFront()
 await p1.painel.getByRole('button',{name:'Aceitar chamada'}).click()
 await expect(p1.painel.getByRole('heading',{name:'Situação: encaixe_ofertado'})).toBeVisible()
 await p2.p.bringToFront()
 await expect(p2.painel.getByRole('button',{name:'Aceitar chamada'})).toHaveCount(0,{timeout:15000})
 await cliente.bringToFront()
 await expect(f.getByRole('heading',{name:'Situação: Vaga disponível'})).toBeVisible({timeout:15000})
 await expect(f.getByText('Barbeiro: '+agenda.profissionais[0].nome,{exact:true})).toBeVisible()
 await f.getByRole('button',{name:'Aceitar vaga'}).click()
 await expect(f.getByRole('heading',{name:'Situação: confirmado'})).toBeVisible()
 await cliente.reload()
 await expect(f.getByRole('heading',{name:'Situação: confirmado'})).toBeVisible()
 const d=await (await g.request.get(base+'/gestao',{headers})).json()
 assert.equal(d.reservas.length,1);assert.equal(d.reservas[0].reserva.profissionalId,ids[0])
 console.log('PASS: chamada em dois barbeiros, valor exibido, primeiro aceite, retirada do outro painel e confirmacao cliente')
}finally{if(browser)await browser.close();await app.close()}
