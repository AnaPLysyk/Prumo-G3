import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agendaPadrao,horariosDisponiveis,linkWhatsapp,mensagemReserva} from '../../../../../../../frontend/sites-gerados/componentes/agendamento/agendamento.ts'
const agora=new Date('2026-12-05T12:00:00-03:00'),dia='2026-12-07'
test('agenda: duração, dias úteis, passado e horário de encerramento',()=>{
 const horas=horariosDisponiveis(agendaPadrao,dia,'leo','combo',[],agora)
 assert.equal(horas[0].hora,'09:00');assert.equal(horas.at(-1).hora,'18:00')
 assert.equal(horariosDisponiveis(agendaPadrao,'2026-12-06','leo','corte',[],agora).length,0)
 assert.equal(horariosDisponiveis(agendaPadrao,'2026-12-04','leo','corte',[],agora).length,0)
 assert.equal(horariosDisponiveis(agendaPadrao,'2026-02-30','leo','corte',[],agora).length,0)
})
test('agenda: conflitos por duração, profissional e cancelamento',()=>{
 const r={id:'x',data:dia,horario:'09:30',profissional:'leo',servico:'combo',duracao:60,status:'confirmado',nome:'QA'}
 const buscar=(p,rs)=>horariosDisponiveis(agendaPadrao,dia,p,'corte',rs,agora).filter(h=>h.disponivel).map(h=>h.hora)
 assert.ok(!buscar('leo',[r]).includes('09:30'));assert.ok(!buscar('leo',[r]).includes('10:00'))
 assert.ok(buscar('leo',[r]).includes('10:30'));assert.ok(buscar('rafa',[r]).includes('09:30'))
 assert.ok(buscar('leo',[{...r,status:'cancelado'}]).includes('09:30'))
 assert.ok(mensagemReserva(r,agendaPadrao).includes('07/12/2026'))
 assert.equal(linkWhatsapp(agendaPadrao,r),undefined)
 assert.match(linkWhatsapp({...agendaPadrao,whatsapp:'5511999990001'},r),/^https:\/\/wa\.me\/5511999990001\?text=/)
})
