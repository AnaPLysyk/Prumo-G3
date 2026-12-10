import type {AcaoMonitorada,MedicaoComponente} from './contrato-monitoramento.js'
import type {DetalhePedido} from './desempenho-pedido.js'
export type TipoEventoSite = 'acesso' | 'interacao' | 'pedido' | 'whatsapp' | 'permanencia' | 'observacao'
export type EventoSite = { id:string; portfolioId:string; visita:string; tipo:TipoEventoSite; rotulo:string; origem:string; criadoEm:string; canalId?:string; componenteId?:string; paginaId?:string; acao?:AcaoMonitorada; duracaoMs?:number; detalhe?: DetalhePedido }
export type MetricasIntervalo = {acessos:number;visitantes:number;interacoes:number;pedidos:number;contatosWhatsapp:number;tempoMedioMs:number|null}
export type ResumoEventoSite = { medicoes:MedicaoComponente[]; acessos:number; visitantes:number; tempoMedioMs:number|null; sessoesComTempo:number; interacoes:number; pedidos:number; contatosWhatsapp:number; contatos:{id:string;criadoEm:string;origem:string;canalId?:string;tipo:"pedido"|"whatsapp"}[]; dias:({dia:string}&MetricasIntervalo)[];horas:({hora:number}&MetricasIntervalo)[]; origens:{rotulo:string;quantidade:number}[]; acoes:{rotulo:string;quantidade:number}[]; registros:{id:string;criadoEm:string;detalhe:NonNullable<EventoSite['detalhe']>}[] }
export function resumirEventos(eventos:EventoSite[],detalhes=true,limiteRegistros=100,intervalos:import('./desempenho-periodo.js').IntervaloSite[]=[]):ResumoEventoSite {
 const acessos=eventos.filter(e=>e.tipo==='acesso'), interacoes=eventos.filter(e=>e.tipo==='interacao'), pedidos=eventos.filter(e=>e.tipo==='pedido'), contatos=eventos.filter(e=>e.tipo==='pedido'||e.tipo==='whatsapp')
 const grupo=(lista:EventoSite[],chave:(e:EventoSite)=>string)=>{const m=new Map<string,number>();for(const e of lista){const k=chave(e);m.set(k,(m.get(k)??0)+1)}return [...m].map(([rotulo,quantidade])=>({rotulo,quantidade})).sort((a,b)=>b.quantidade-a.quantidade)}
 const medicoes=new Map<string,MedicaoComponente>();if(detalhes)for(const e of eventos){if(!e.acao||!e.componenteId||!e.paginaId)continue;const k=JSON.stringify([e.paginaId,e.componenteId,e.acao]);const m=medicoes.get(k)??{paginaId:e.paginaId,componenteId:e.componenteId,acao:e.acao,quantidade:0,duracaoMs:0};m.quantidade++;m.duracaoMs+=e.duracaoMs??0;medicoes.set(k,m)}
 const tempos=new Map<string,number>();for(const e of eventos)if(e.tipo==='permanencia'&&e.duracaoMs){const k=e.portfolioId+':'+e.visita;tempos.set(k,(tempos.get(k)??0)+e.duracaoMs)}
 const porFaixa=(chave:(e:EventoSite)=>string)=>{
  const m=new Map<string,{v:Set<string>;t:Set<string>;acessos:number;interacoes:number;pedidos:number;contatosWhatsapp:number;ms:number}>()
  for(const e of eventos){
   const k=chave(e),v=m.get(k)??{v:new Set<string>(),t:new Set<string>(),acessos:0,interacoes:0,pedidos:0,contatosWhatsapp:0,ms:0},sessao=e.portfolioId+':'+e.visita
   if(e.tipo==='acesso'){v.acessos++;v.v.add(sessao)}
   if(e.tipo==='interacao')v.interacoes++
   if(e.tipo==='pedido')v.pedidos++
   if(e.tipo==='pedido'||e.tipo==='whatsapp')v.contatosWhatsapp++
   if(e.tipo==='permanencia'&&e.duracaoMs){v.t.add(sessao);v.ms+=e.duracaoMs}
   m.set(k,v)
  }
  return [...m].map(([k,v])=>({k,acessos:v.acessos,visitantes:v.v.size,interacoes:v.interacoes,pedidos:v.pedidos,contatosWhatsapp:v.contatosWhatsapp,tempoMedioMs:v.t.size?Math.round(v.ms/v.t.size):null}))
 }
 const hora=(e:EventoSite)=>String(new Date(Date.parse(e.criadoEm)-3*3600000).getUTCHours())
 const dia=(e:EventoSite)=>new Date(Date.parse(intervalos.find(i=>e.criadoEm>=i.inicio&&e.criadoEm<i.fim)?.inicio??e.criadoEm)-3*3600000).toISOString().slice(0,10)
 const porHora=porFaixa(hora),porDia=porFaixa(dia)
 const primeiras=[...new Map([...acessos].sort((a,b)=>b.criadoEm.localeCompare(a.criadoEm)).map(e=>[e.portfolioId+':'+e.visita,e])).values()]
 return {medicoes:[...medicoes.values()],tempoMedioMs:tempos.size?Math.round([...tempos.values()].reduce((a,b)=>a+b,0)/tempos.size):null,sessoesComTempo:tempos.size,acessos:acessos.length,visitantes:new Set(acessos.map(e=>e.portfolioId+":"+e.visita)).size,interacoes:interacoes.length,pedidos:pedidos.length,contatosWhatsapp:contatos.length,contatos:detalhes?contatos.sort((a,b)=>b.criadoEm.localeCompare(a.criadoEm)||a.id.localeCompare(b.id)).slice(0,limiteRegistros).map(e=>({id:e.id,criadoEm:e.criadoEm,origem:e.origem,canalId:e.canalId,tipo:e.tipo as "pedido"|"whatsapp"})):[],horas:porHora.map(({k,...v})=>({hora:Number(k),...v})).sort((a,b)=>a.hora-b.hora),dias:porDia.map(({k,...v})=>({dia:k,...v})).sort((a,b)=>a.dia.localeCompare(b.dia)),origens:grupo(primeiras,e=>e.origem),acoes:grupo(interacoes,e=>e.rotulo).slice(0,30),registros:detalhes?pedidos.filter(e=>e.detalhe).sort((a,b)=>b.criadoEm.localeCompare(a.criadoEm)).slice(0,limiteRegistros).map(e=>({id:e.id,criadoEm:e.criadoEm,detalhe:e.detalhe!})):[]}
}
