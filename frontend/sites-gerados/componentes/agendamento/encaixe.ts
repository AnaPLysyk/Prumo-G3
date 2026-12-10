import {diaLocal,minutos,horario,type ConfigAgendamento,type ReservaDemo} from './agendamento'

export type EstadoEncaixe='aguardando'|'ofertado'|'confirmado'|'recusado'|'cancelado'|'expirado'
export interface Encaixe {
 id:string; nome:string; servico:string; profissional:string; criadoEm:number; limite:number;
 status:EstadoEncaixe; dispensas?:string[]; oferta?:string; ofertaAte?:number;
 historico:{em:number;estado:EstadoEncaixe;motivo:string}[]
}
export function registrarEncaixe(nome:string,servico:string,profissional:string,janela:number,agora:number,id:string):Encaixe {
 return {id,nome:nome.trim(),servico,profissional,criadoEm:agora,limite:agora+janela*60000,status:'aguardando',historico:[{em:agora,estado:'aguardando',motivo:'Solicitação recebida'}]}
}
export function mudarEncaixe(r:Encaixe,status:EstadoEncaixe,motivo:string,agora:number,oferta?:string):Encaixe {
 return {...r,status,oferta:oferta??r.oferta,ofertaAte:status==='ofertado'?Math.min(r.limite,agora+5*60000):r.ofertaAte,historico:[...r.historico,{em:agora,estado:status,motivo}]}
}
export function horarioEncaixe(c:ConfigAgendamento,r:Encaixe,reservas:ReservaDemo[],agora:number,preferido?:string):string|undefined {
 const data=diaLocal(new Date(agora)),d=new Date(data+'T12:00:00-03:00'),base=+new Date(data+'T00:00:00-03:00'),s=c.servicos.find(x=>x.id===r.servico)
 if(!s||!c.profissionais.some(x=>x.id===r.profissional)||!c.dias.includes(d.getUTCDay())||diaLocal(new Date(r.criadoEm))!==data||agora>=r.limite)return
 const inicio=Math.max(minutos(c.abertura),Math.floor((agora-base)/60000)+1),fim=Math.min(minutos(c.fechamento)-s.duracao,Math.floor((r.limite-base)/60000))
 if(!Number.isFinite(inicio+fim))return
 const livre=(t:number)=>t>=inicio&&t<=fim&&!reservas.some(x=>x.data===data&&x.profissional===r.profissional&&x.status!=='cancelado'&&t<minutos(x.horario)+x.duracao&&t+s.duracao>minutos(x.horario))
 if(preferido!==undefined)return livre(minutos(preferido))?preferido:undefined
 for(let t=inicio;t<=fim;t++)if(livre(t))return horario(t)
}
export function candidatosDemo(c:ConfigAgendamento,r:Encaixe,reservas:ReservaDemo[],fila:Encaixe[],agora:number){
 if(r.profissional!=='*'||r.status!=='aguardando')return []
 const dia=diaLocal(new Date(agora)),m=new Date(agora-3*3600000),min=m.getUTCHours()*60+m.getUTCMinutes()
 const candidatos=c.profissionais.filter(p=>!r.dispensas?.includes(p.id)&&!fila.some(x=>x.status==='ofertado'&&x.profissional===p.id)).flatMap(p=>{
  const slot=horarioEncaixe(c,{...r,profissional:p.id},reservas,agora)
  if(!slot)return []
  const ocupado=reservas.some(x=>x.data===dia&&x.profissional===p.id&&x.status!=='cancelado'&&minutos(x.horario)<=min&&minutos(x.horario)+x.duracao>min)
  return [{id:p.id,nome:p.nome,slot,ocupado}]
 })
 const livres=candidatos.filter(p=>!p.ocupado)
 return agora<r.criadoEm+30000&&livres.length?livres:candidatos
}
export function atualizarFila(c:ConfigAgendamento,fila:Encaixe[],reservas:ReservaDemo[],agora:number):Encaixe[]{
 const resultado=fila.map(r=>['aguardando','ofertado'].includes(r.status)&& (agora>=r.limite||diaLocal(new Date(r.criadoEm))!==diaLocal(new Date(agora)))?mudarEncaixe(r,'expirado','Prazo encerrado',agora):r.status==='ofertado'&&agora>=(r.ofertaAte??0)?mudarEncaixe(r,'expirado','Oferta não respondida no prazo',agora):r)
 const usados=new Set(resultado.filter(r=>r.status==='ofertado').map(r=>r.profissional))
 for(const r of resultado.filter(r=>r.status==='aguardando').sort((a,b)=>a.criadoEm-b.criadoEm)){
  if(usados.has(r.profissional))continue
  const canceladas=reservas.filter(x=>x.status==='cancelado'&&x.canceladoEm!==undefined&&x.canceladoEm>=r.criadoEm&&x.profissional===r.profissional&&x.data===diaLocal(new Date(agora))).sort((a,b)=>minutos(a.horario)-minutos(b.horario))
  const oferta=canceladas.map(x=>horarioEncaixe(c,r,reservas,agora,x.horario)).find(Boolean)
  if(oferta){resultado[resultado.findIndex(x=>x.id===r.id)]=mudarEncaixe(r,'ofertado','Vaga liberada por cancelamento',agora,oferta);usados.add(r.profissional)}
 }
 return resultado
}
export function reservaDoEncaixe(c:ConfigAgendamento,r:Encaixe,reservas:ReservaDemo[],agora:number):ReservaDemo|undefined{
 if(r.status!=='ofertado'||!r.oferta||agora>=(r.ofertaAte??0)||!horarioEncaixe(c,r,reservas,agora,r.oferta))return
 return {id:r.id,data:diaLocal(new Date(agora)),horario:r.oferta,profissional:r.profissional,servico:r.servico,duracao:c.servicos.find(s=>s.id===r.servico)!.duracao,status:'confirmado',nome:r.nome}
}
