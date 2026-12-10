import test from 'node:test'
import assert from 'node:assert/strict'
import {AgendaMemoria} from '../../../../../../backend/sites-gerados/agendamento/repositorio.ts'
import {ServicoAgenda} from '../../../../../../backend/sites-gerados/agendamento/servico.ts'
const agora=Date.UTC(2026,11,7,12), inicio=agora+120*60000
const config={servicos:[{id:'corte',duracao:30}],profissionais:[{id:'p1',aceitaWhatsApp:true},{id:'p2',aceitaWhatsApp:true}],abertura:'09:00',fechamento:'19:00',dias:[1,2,3,4,5,6],intervalo:15,lembretes:[60,15]}
const pedido={servicoId:'corte',profissionalId:'p1',inicio,nome:'Cliente QA',telefone:'5551900000000',aceitaWhatsApp:true}
const profissional={papel:'profissional',profissionalId:'p1'}
test('duas solicitações concorrentes: uma reserva e uma rejeição, sem avisos órfãos',async()=>{
 const repo=new AgendaMemoria(),a=new ServicoAgenda(repo,()=>agora),b=new ServicoAgenda(repo,()=>agora)
 const r=await Promise.allSettled([a.solicitar('s1',config,pedido),b.solicitar('s1',config,{...pedido,nome:'Cliente B'})])
 assert.equal(r.filter(x=>x.status==='fulfilled').length,1)
 assert.equal(r.filter(x=>x.status==='rejected').length,1)
 const salvo=await repo.ler('s1')
 assert.equal(salvo.reservas.length,1);assert.equal(salvo.avisos.length,2)
 assert.equal(salvo.eventos.length,1)
 assert.equal((await b.horarios('s1',config,'corte','p1',[inicio]))[0].disponivel,false)
 assert.equal((await b.horarios('s1',config,'corte','p2',[inicio]))[0].disponivel,true)
})
test('comunicação compartilhada entre instâncias e cancelamento libera a vaga',async()=>{
 const repo=new AgendaMemoria(),a=new ServicoAgenda(repo,()=>agora),b=new ServicoAgenda(repo,()=>agora)
 const x=await a.solicitar('s1',config,pedido),id=x.reserva.id,cliente={papel:'cliente',token:x.token}
 const y=await b.agir('s1',id,profissional,{tipo:'confirmar'},1,config)
 assert.equal(y.reserva.estado,'confirmado')
 const n=(await repo.ler('s1')).avisos.filter(v=>v.evento==='lembrete').length
 assert.equal(n,4)
 await a.agir('s1',id,cliente,{tipo:'atraso',minutos:10},2,config)
 await b.agir('s1',id,profissional,{tipo:'mensagem',texto:'Tudo bem, aguardamos.'},3,config)
 const lido=await a.consultar('s1',id,cliente)
 assert.equal(lido.eventos.at(-1).texto,'Tudo bem, aguardamos.')
 assert.equal((await repo.ler('s1')).avisos.filter(v=>v.evento==='lembrete').length,n)
 const z=await b.agir('s1',id,profissional,{tipo:'cancelar'},4,config)
 assert.equal(z.reserva.estado,'cancelado')
 assert.ok((await repo.ler('s1')).avisos.filter(v=>v.evento==='lembrete').every(v=>v.situacao==='cancelado'))
 await assert.rejects(a.agir('s1',id,cliente,{tipo:'mensagem',texto:'Oi'},5,config),/ENCERRADA/)
 assert.equal((await a.horarios('s1',config,'corte','p1',[inicio]))[0].disponivel,true)
 await a.solicitar('s1',config,pedido)
})
test('autorização é vinculada a reserva, profissional e site; preço/duração não são confiados ao visitante',async()=>{
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>agora)
 const r=await s.solicitar('s1',config,pedido)
 const id=r.reserva.id
 await assert.rejects(s.consultar('s2',id,{papel:'cliente',token:r.token}),/NAO_ENCONTRADO/)
 await assert.rejects(s.consultar('s1',id,{papel:'profissional',profissionalId:'p2'}),/NAO_ENCONTRADO/)
 await assert.rejects(s.agir('s1',id,{papel:'cliente',token:r.token},{tipo:'confirmar'},1,config),/TRANSICAO/)
 await assert.rejects(s.solicitar('s1',config,{...pedido,inicio:inicio+60000}),/HORARIO_INVALIDO/)
 assert.equal((await repo.ler('s1')).reservas[0].reserva.fim,inicio+30*60000)
})
test('transação falha sem alterar dados ou histórico',async()=>{
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>agora)
 const a=await s.solicitar('s1',config,pedido)
 await s.solicitar('s1',config,{...pedido,inicio:inicio+60*60000})
 const antes=await repo.ler('s1')
 await assert.rejects(s.agir('s1',a.reserva.id,{papel:'cliente',token:a.token},{tipo:'reagendar',inicio:inicio+60*60000,fim:0},1,config),/OCUPADO/)
 assert.deepEqual(await repo.ler('s1'),antes)
})
