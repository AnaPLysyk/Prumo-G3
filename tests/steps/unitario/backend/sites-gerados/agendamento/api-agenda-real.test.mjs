import test from 'node:test'
import assert from 'node:assert/strict'
import Fastify from 'fastify'
import {AgendaMemoria} from '../../../../../../backend/sites-gerados/agendamento/repositorio.ts'
import {ServicoAgenda} from '../../../../../../backend/sites-gerados/agendamento/servico.ts'
import {registrarAgenda} from '../../../../../../backend/sites-gerados/agendamento/controlador.ts'
const agora=Date.UTC(2026,11,7,12), inicio=agora+120*60000
const config={servicos:[{id:'corte',duracao:30}],profissionais:[{id:'p1',aceitaWhatsApp:true}],abertura:'09:00',fechamento:'19:00',dias:[1,2,3,4,5,6],intervalo:15,lembretes:[60,15]}
test('HTTP: clientes concorrentes, atendimento, acesso restrito e encerramento',async()=>{
 const app=Fastify({logger:false}),repo=new AgendaMemoria()
 await registrarAgenda(app,{servico:new ServicoAgenda(repo,()=>agora),sitePublicado:async e=>['s1','s2'].includes(e)?{id:e,config}:undefined,
 equipe:async(q,s)=>q.headers.authorization==='Bearer fixture-gestor-s1'&&s==='s1'?{papel:'gestor'}:undefined})
 const base='/api/v1/agenda/s1',pedido={servicoId:'corte',profissionalId:'p1',inicio,nome:'Cliente teste',telefone:process.env.QA_CELULAR_VALIDO??'5551900000000',aceitaWhatsApp:true}
 try{
  const url=await app.listen({host:'127.0.0.1',port:0})
  const req=async(path,body,headers={})=>fetch(url+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})})
  const invalido=await req(base+'/reservas',{...pedido,telefone:process.env.QA_CELULAR_INVALIDO??'+55 51 9000-0000'});assert.equal(invalido.status,400)
  const concorrentes=await Promise.all([req(base+'/reservas',pedido),req(base+'/reservas',{...pedido,nome:'Cliente B'})])
  assert.deepEqual(concorrentes.map(r=>r.status).sort(),[201,409])
  const criado=await concorrentes.find(r=>r.status===201).json(),c={'x-agendamento-token':criado.token},g={authorization:'Bearer fixture-gestor-s1'},r=base+'/reservas/'+criado.reserva.id
  assert.equal((await req(r)).status,404)
  assert.equal((await req(r.replace('/s1/','/s2/'),undefined,c)).status,404)
  assert.equal((await req(r+'/acoes',{tipo:'confirmar',revisao:1},c)).status,403)
  assert.equal((await req(r+'/acoes',{tipo:'confirmar',revisao:1},g)).status,200)
  const atraso=await req(r+'/acoes',{tipo:'atraso',minutos:10,revisao:2},c);assert.equal(atraso.status,200)
  const msg=await req(r+'/acoes',{tipo:'mensagem',texto:'Aguardamos você.',revisao:3},g);assert.equal(msg.status,200)
  const lido=await req(r,undefined,c);assert.equal(lido.headers.get('cache-control'),'no-store')
  const doc=await lido.json();assert.equal(doc.eventos.at(-1).texto,'Aguardamos você.');assert.equal(doc.reserva.estado,'confirmado')
  const ocupado=await (await req(base+'/horarios',{servicoId:'corte',profissionalId:'p1',inicios:[inicio]})).json();assert.equal(ocupado[0].disponivel,false)
  assert.equal((await req(r+'/acoes',{tipo:'cancelar',revisao:4},g)).status,200)
  assert.equal((await req(r+'/acoes',{tipo:'mensagem',texto:'Oi',revisao:5},c)).status,409)
  const livre=await (await req(base+'/horarios',{servicoId:'corte',profissionalId:'p1',inicios:[inicio]})).json();assert.equal(livre[0].disponivel,true)
  assert.equal((await req(base+'/reservas',pedido)).status,201)
  assert.ok((await repo.ler('s1')).avisos.filter(v=>v.reservaId===criado.reserva.id&&v.evento==='lembrete').every(v=>v.situacao==='cancelado'))
 }finally{await app.close()}
})
