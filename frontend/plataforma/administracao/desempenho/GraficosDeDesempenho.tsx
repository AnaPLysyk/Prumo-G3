import {lazy,Suspense,useState,useMemo} from 'react'
import type {PontoGrafico} from './EchartsDesempenho'
const Echarts=lazy(()=>import('./EchartsDesempenho'))
export type Grupo={rotulo:string;quantidade:number}
export type Metrica='visitantes'|'tempoMedioMs'|'interacoes'|'contatosWhatsapp'|'pedidos'
export type FaixaMetrica={acessos:number;visitantes?:number;tempoMedioMs?:number|null;interacoes?:number;contatosWhatsapp?:number;pedidos?:number}
type Serie={acessos:number;visitantes?:number;dias:({dia:string}&FaixaMetrica)[];horas:({hora:number}&FaixaMetrica)[];origens:Grupo[]}
const nomes:Record<Metrica,string>={visitantes:'Visitantes',tempoMedioMs:'Tempo visivel medio',interacoes:'Interacoes',contatosWhatsapp:'Cliques no WhatsApp',pedidos:'Pedidos encaminhados'}
const unidades:Record<Metrica,string>={visitantes:'visitantes',tempoMedioMs:'s',interacoes:'cliques',contatosWhatsapp:'cliques',pedidos:'pedidos'}
function valorDe(v:FaixaMetrica|undefined,m:Metrica){if(m==='tempoMedioMs')return v?.tempoMedioMs==null?null:Math.round(v.tempoMedioMs/1000);return m==='visitantes'?v?.visitantes??v?.acessos??0:v?.[m]??0}
const nf=(v:number)=>v.toLocaleString('pt-BR')
const hora=(h:number)=>String(h).padStart(2,'0')+'h'
const cores=['var(--ds-azul)','var(--ds-ciano)','var(--ds-roxo)','var(--ds-amarelo)','var(--ds-cinza)']
export function Vazio({texto}:{texto:string}){return <div className="des-vazio"><strong>Sem dados no período</strong><span>{texto}</span></div>}
function horasDaFaixa(faixa?:[string,string]){
 const minutos=(t:string)=>{const [h,m]=t.split(':').map(Number);return h*60+m}
 const inicio=faixa?minutos(faixa[0]):0,fim=faixa?minutos(faixa[1]):1440,final=fim<=inicio?fim+1440:fim
 return [...new Set(Array.from({length:Math.min(24,Math.ceil(final/60)-Math.floor(inicio/60))},(_,i)=>(Math.floor(inicio/60)+i)%24))]
}
export function serieDeHoras(dados:Serie,faixa?:[string,string],metrica:Metrica="visitantes"):PontoGrafico[]{
 return horasDaFaixa(faixa).map(h=>{const v=dados.horas?.find(x=>x.hora===h);return {rotulo:hora(h),valor:valorDe(v,metrica)}})
}
export function serieDeDias(dados:Serie,data:string,dias:number,metrica:Metrica="visitantes"):PontoGrafico[]{
 return Array.from({length:dias},(_,i)=>{const d=new Date(Date.parse(data+'T12:00:00Z')-(dias-1-i)*86400000).toISOString().slice(0,10),v=dados.dias.find(x=>x.dia===d);return {rotulo:d.slice(8)+'/'+d.slice(5,7),valor:valorDe(v,metrica)}})
}
function GraficoSerie({pontos,barras,rotulo,unidade='visitantes'}:{pontos:PontoGrafico[];barras:boolean;rotulo:string;unidade?:string}){
 const [ativo,setAtivo]=useState<number|undefined>(undefined),indice=ativo===undefined?undefined:Math.min(ativo,pontos.length-1)
 if(!pontos.some(p=>p.valor!==null&&(p.valor>0||unidade==="s")))return <Vazio texto="Os registros neste intervalo aparecerão aqui."/>
 return <div className="des-chart-wrap" role="group" aria-label={rotulo}>
  <div className="des-chart-info"><label>Consultar <select aria-label={'Detalhes de '+rotulo} value={indice??""} onChange={e=>setAtivo(e.target.value===""?undefined:Number(e.target.value))}><option value="">Selecionar</option>{pontos.map((p,i)=><option key={i} value={i}>{p.rotulo}</option>)}</select></label><strong aria-live="polite">{indice===undefined?"":pontos[indice].valor===null?"Sem medicao":nf(pontos[indice].valor??0)+" "+unidade}</strong></div>
  <Suspense fallback={<div className="des-echarts" role="status">Carregando gráfico…</div>}><Echarts pontos={pontos} tipo={barras?'barras':'linha'} rotulo={rotulo} ativo={indice} unidade={unidade}/></Suspense>
 </div>
}
export function Grafico({dados,data,dias,faixa,metrica="visitantes"}:{dados:Serie;data:string;dias:number;faixa?:[string,string];metrica?:Metrica}){
 const pontos=useMemo(()=>dias===1?serieDeHoras(dados,faixa,metrica):serieDeDias(dados,data,dias,metrica),[dados,data,dias,faixa?.join('-'),metrica])
 return <GraficoSerie key={data+'-'+dias+'-'+faixa?.join('-')+'-'+metrica} pontos={pontos} barras={dias===1} rotulo={nomes[metrica]+(dias===1?' por hora':' por dia')} unidade={unidades[metrica]}/>
}
export function GraficoHoras({dados,faixa}:{dados:Serie;faixa?:[string,string]}){
 const pontos=useMemo(()=>serieDeHoras(dados,faixa),[dados,faixa?.join('-')])
 return <GraficoSerie pontos={pontos} barras rotulo="Distribuição horária"/>
}
export function GraficoInteracoes({grupos,rotulo="Cliques por componente",unidade="cliques"}:{grupos:Grupo[];rotulo?:string;unidade?:string}){
 const pontos=useMemo(()=>grupos.slice(0,12).map(g=>({rotulo:g.rotulo,valor:g.quantidade})),[grupos])
 return <GraficoSerie pontos={pontos} barras rotulo={rotulo} unidade={unidade}/>
}
export function Origem({dados}:{dados:Serie}){
 const grupos=dados.origens.filter(g=>g.quantidade>0),total=grupos.reduce((n,g)=>n+g.quantidade,0)
 const pontos=useMemo(()=>dados.origens.filter(g=>g.quantidade>0).map(g=>({rotulo:g.rotulo,valor:g.quantidade})),[dados.origens])
 if(!total)return <Vazio texto="As origens das visitas serão exibidas após a primeira visita."/>
 return <div className="des-origem"><div className="des-anel" role="img" aria-label={'Origem de '+nf(total)+' visitantes'}><Suspense fallback={null}><Echarts pontos={pontos} tipo="origem" rotulo="Origem dos visitantes"/></Suspense><span><strong>{nf(total)}</strong><small>Visitantes</small></span></div><div className="des-origem-lista">{grupos.map((g,i)=><div className="des-legenda" key={g.rotulo}><i style={{background:cores[i%cores.length]}}/><span>{g.rotulo}</span><b>{nf(g.quantidade)}</b><small>{Math.round(g.quantidade/total*100)}%</small></div>)}</div></div>
}
export function ResumoHorarios({dados,faixa}:{dados:Serie;faixa?:[string,string]}){
 const pontos=serieDeHoras(dados,faixa),max=Math.max(0,...pontos.map(p=>p.valor??0)),picos=pontos.filter(p=>p.valor===max)
 return max>0?<div className="des-resumo-hora"><span>Horário{picos.length>1?'s':''} de pico</span><strong>{picos.map(p=>p.rotulo).join(', ')}</strong><small>{nf(max)} visitantes por hora</small></div>:<p className="des-muted">Ainda não há horários de pico neste período.</p>
}
