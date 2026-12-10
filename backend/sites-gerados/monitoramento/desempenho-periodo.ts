export type ConsultaPeriodo = { dias?:number; data?:string; horaInicio?:string; horaFim?:string }
export type IntervaloSite = {inicio:string;fim:string}
export const hojeBrasilia=(agora=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(agora)
const minutos=(h:string)=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(h)&&h!=='24:00')return NaN;const [a,b]=h.split(':').map(Number);return a*60+b}
export function periodoSite(q:ConsultaPeriodo,agora=new Date()):IntervaloSite[]|null{
 const data=q.data??hojeBrasilia(agora), dias=q.dias??1
 if(!/^\d{4}-\d{2}-\d{2}$/.test(data)||!Number.isFinite(Date.parse(data+'T00:00:00Z'))||new Date(data+'T00:00:00Z').toISOString().slice(0,10)!==data||data>hojeBrasilia(agora)||![1,7,30].includes(dias))return null
 if((q.horaInicio===undefined)!==(q.horaFim===undefined))return null
 const inicio=minutos(q.horaInicio??'00:00'),fim=minutos(q.horaFim??'24:00')
 if(!Number.isFinite(inicio)||!Number.isFinite(fim)||inicio>=1440||inicio===fim)return null
 const base=Date.parse(data+'T00:00:00-03:00')
 return Array.from({length:dias},(_,i)=>{const dia=base-(dias-1-i)*86400000;return {inicio:new Date(dia+inicio*60000).toISOString(),fim:new Date(dia+(fim<inicio?fim+1440:fim)*60000).toISOString()}})
}
