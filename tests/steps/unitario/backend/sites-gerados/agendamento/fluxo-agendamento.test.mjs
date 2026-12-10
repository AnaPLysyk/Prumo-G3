import test from 'node:test'
import assert from 'node:assert/strict'
import { criarReserva, aplicarComando, semConflito, lembreteAindaValido } from '../../../../../../backend/sites-gerados/agendamento/fluxo.ts'
const agora=Date.UTC(2026,11,6,12), min=60000
const base={id:'r1',siteId:'s1',profissionalId:'p1',clienteId:'c1',inicio:agora+120*min,fim:agora+150*min,estado:'solicitado',revisao:1,lembretes:[60,30,15,15],clienteAceitaWhatsApp:true,profissionalAceitaWhatsApp:true}
const cmd=(r,c,t=agora,existentes=[])=>aplicarComando(r,c,existentes,t,r.revisao)
test('solicitação gera avisos para cliente e profissional, sem confirmar',()=>{
 const x=criarReserva(base,[],agora);assert.equal(x.reserva.estado,'solicitado');assert.equal(x.avisos.length,2);assert.ok(x.avisos.every(a=>a.evento==='agendado'))
})
test('reserva sobreposta bloqueada, adjacente e profissional distinto permitidos',()=>{
 const outra={...base,id:'r2',inicio:base.inicio+5*min};assert.equal(semConflito(outra,[base]),false)
 assert.throws(()=>criarReserva(outra,[base],agora),/CONFLITO/)
 assert.equal(semConflito({...outra,inicio:base.fim,fim:base.fim+30*min},[base]),true)
 assert.equal(semConflito({...outra,profissionalId:'p2'},[base]),true)
 assert.equal(semConflito({...outra,siteId:'s2'},[base]),true)
})
test('cliente não confirma atendimento; profissional confirma e programa 3 lembretes por pessoa',()=>{
 assert.throws(()=>cmd(base,{tipo:'confirmar',papel:'cliente'}),/TRANSICAO/)
 const x=cmd(base,{tipo:'confirmar',papel:'profissional'})
 assert.equal(x.reserva.estado,'confirmado');assert.equal(x.avisos.filter(a=>a.evento==='lembrete').length,6)
 assert.equal(new Set(x.avisos.map(a=>a.chave)).size,x.avisos.length)
 const a=x.avisos.find(a=>a.evento==='lembrete'&&a.antecedencia===30)
 assert.equal(lembreteAindaValido(a,x.reserva,a.enviarEm-1),false)
 assert.equal(lembreteAindaValido(a,x.reserva,a.enviarEm),true)
 assert.equal(lembreteAindaValido(a,x.reserva,x.reserva.inicio),false)
})
test('cancelamento por qualquer participante encerra avisos e libera a vaga',()=>{
 const x=cmd(base,{tipo:'confirmar',papel:'gestor'});const a=x.avisos.find(a=>a.evento==='lembrete')
 for(const papel of ['cliente','profissional']){
  const y=cmd(x.reserva,{tipo:'cancelar',papel});assert.equal(y.reserva.estado,'cancelado')
  assert.equal(y.avisos.length,2);assert.ok(y.avisos.every(a=>a.evento==='cancelado'))
  assert.equal(lembreteAindaValido(a,y.reserva,a.enviarEm),false)
  assert.equal(semConflito({...base,id:'r2'},[y.reserva]),true)
  assert.throws(()=>cmd(y.reserva,{tipo:'mensagem',papel:'cliente',texto:'Oi'}),/ENCERRADA/)
 }
})
test('aviso de atraso e conversa são dirigidos ao outro participante',()=>{
 const x=cmd(base,{tipo:'confirmar',papel:'gestor'}).reserva
 const y=cmd(x,{tipo:'atraso',papel:'cliente',minutos:10})
 assert.equal(y.reserva.estado,'confirmado');assert.deepEqual(y.avisos.filter(a=>a.evento==='atraso').map(a=>a.destinatario),['profissional'])
 const z=cmd(y.reserva,{tipo:'mensagem',papel:'profissional',texto:'Tudo bem'})
 assert.deepEqual(z.avisos.filter(a=>a.evento==='mensagem').map(a=>a.destinatario),['cliente'])
 assert.throws(()=>cmd(x,{tipo:'atraso',papel:'cliente',minutos:-1}),/ATRASO/)
 assert.throws(()=>cmd(x,{tipo:'mensagem',papel:'cliente',texto:' '}),/MENSAGEM/)
})
test('reagendamento invalida lembrete antigo, nova confirmação programa o novo horário',()=>{
 const x=cmd(base,{tipo:'confirmar',papel:'profissional'});const a=x.avisos.find(a=>a.evento==='lembrete')
 const y=cmd(x.reserva,{tipo:'reagendar',papel:'cliente',inicio:base.inicio+60*min,fim:base.fim+60*min})
 assert.equal(y.reserva.estado,'solicitado');assert.equal(lembreteAindaValido(a,y.reserva,a.enviarEm),false)
 const z=cmd(y.reserva,{tipo:'confirmar',papel:'profissional'})
 assert.equal(z.avisos.find(a=>a.antecedencia===30).enviarEm,z.reserva.inicio-30*min)
 assert.throws(()=>cmd(x.reserva,{tipo:'reagendar',papel:'cliente',inicio:base.inicio+60*min,fim:base.fim+60*min},agora,[{...base,id:'r2',inicio:base.inicio+60*min,fim:base.fim+60*min}]),/OCUPADO/)
})
test('controle otimista rejeita comandos repetidos e antigos',()=>{
 const x=cmd(base,{tipo:'confirmar',papel:'gestor'}).reserva
 assert.throws(()=>aplicarComando(x,{tipo:'cancelar',papel:'cliente'},[],agora,1),/REVISAO/)
})
test('consentimento ausente bloqueia aviso ao destinatário',()=>{
 const x=criarReserva({...base,clienteAceitaWhatsApp:false},[],agora)
 assert.deepEqual(x.avisos.map(a=>a.destinatario),['profissional'])
 const y=cmd(x.reserva,{tipo:'confirmar',papel:'gestor'})
 assert.ok(y.avisos.every(a=>a.destinatario==='profissional'))
})
test('conclusão encerra conversa e impede lembrete; cliente não pode concluir',()=>{
 const x=cmd(base,{tipo:'confirmar',papel:'gestor'})
 const y=cmd(x.reserva,{tipo:'iniciar',papel:'profissional'},base.inicio)
 assert.throws(()=>cmd(y.reserva,{tipo:'concluir',papel:'cliente'}),/TRANSICAO/)
 const z=cmd(y.reserva,{tipo:'concluir',papel:'profissional'},base.fim)
 assert.equal(z.reserva.estado,'concluido')
 assert.throws(()=>cmd(z.reserva,{tipo:'mensagem',papel:'cliente',texto:'Oi'}),/ENCERRADA/)
 assert.equal(lembreteAindaValido(x.avisos.find(a=>a.evento==='lembrete'),z.reserva,base.inicio),false)
})
test('horário passado e duração inválida não entram na agenda',()=>{
 assert.throws(()=>criarReserva({...base,inicio:agora-1},[],agora),/INVALIDA/)
 assert.throws(()=>criarReserva({...base,fim:base.inicio},[],agora),/INVALIDA/)
})
