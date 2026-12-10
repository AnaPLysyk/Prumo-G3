import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agendaPadrao} from '../../../../../../../frontend/sites-gerados/componentes/agendamento/agendamento.ts'
import {registrarEncaixe,atualizarFila,horarioEncaixe,reservaDoEncaixe,mudarEncaixe} from '../../../../../../../frontend/sites-gerados/componentes/agendamento/encaixe.ts'
const t=+new Date('2026-12-07T10:00:00-03:00')
const criar=(id,prof='leo',quando=t)=>registrarEncaixe('Cliente '+id,'corte',prof,60,quando,id)
const reserva={id:'agendamento',data:'2026-12-07',horario:'10:30',profissional:'leo',servico:'corte',duracao:30,status:'confirmado',nome:'Outro'}
test('encaixe: oferta por cancelamento respeita prioridade, profissional e prazo',()=>{
 const a=criar('a'),b=criar('b','leo',t+1000),c=criar('c','rafa')
 const cancelada={...reserva,status:'cancelado',canceladoEm:t+2000}
 const fila=atualizarFila(agendaPadrao,[b,a,c],[cancelada],t+3000)
 assert.equal(fila.find(x=>x.id==='a').status,'ofertado')
 assert.equal(fila.find(x=>x.id==='a').oferta,'10:30')
 assert.equal(fila.find(x=>x.id==='b').status,'aguardando')
 assert.equal(fila.find(x=>x.id==='c').status,'aguardando')
 assert.equal(atualizarFila(agendaPadrao,[a],[{...cancelada,canceladoEm:t-1}],t+3000)[0].status,'aguardando')
 const proxima=atualizarFila(agendaPadrao,[mudarEncaixe(fila[1],'recusado','Recusou',t+4000),b],[cancelada],t+4000)
 assert.equal(proxima.find(x=>x.id==='b').status,'ofertado')
})
test('encaixe: aceite revalida conflitos e expiração; mantém protocolo',()=>{
 const r=mudarEncaixe(criar('a'),'ofertado','Oferta',t,'10:30')
 assert.equal(reservaDoEncaixe(agendaPadrao,r,[reserva],t+1000),undefined)
 const ok=reservaDoEncaixe(agendaPadrao,r,[],t+1000)
 assert.equal(ok.id,'a');assert.equal(ok.status,'confirmado')
 assert.equal(reservaDoEncaixe(agendaPadrao,r,[],t+300001),undefined)
 assert.equal(atualizarFila(agendaPadrao,[r],[],t+300001)[0].status,'expirado')
 assert.equal(atualizarFila(agendaPadrao,[criar('a')],[],t+3600000)[0].status,'expirado')
 assert.equal(horarioEncaixe(agendaPadrao,criar('a'),[reserva],t,'10:30'),undefined)
 assert.equal(horarioEncaixe(agendaPadrao,criar('a'),[],t,'10:00'),undefined)
 assert.equal(horarioEncaixe(agendaPadrao,criar('a'),[],t,'11:30'),undefined)
})
test('encaixe: não oferece fora do expediente ou atravessando fechamento',()=>{
 const domingo=+new Date('2026-12-06T10:00:00-03:00')
 assert.equal(horarioEncaixe(agendaPadrao,criar('a','leo',domingo),[],domingo),undefined)
 const fim=+new Date('2026-12-07T18:45:00-03:00')
 assert.equal(horarioEncaixe(agendaPadrao,criar('a','leo',fim),[],fim),undefined)
})
