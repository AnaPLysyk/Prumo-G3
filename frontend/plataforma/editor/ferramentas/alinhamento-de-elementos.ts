import type {PaginaDoSite,ComponenteDoSite} from '../../../sites-gerados/documento-do-site/modelo-site'
import {selecionadosDaPagina,type Retangulo} from './selecao-em-lote'
export type AcaoDeAlinhamento='esquerda'|'centro-x'|'direita'|'topo'|'centro-y'|'base'|'distribuir-x'|'distribuir-y'
export interface CaixaDeElemento extends Retangulo{id:string}
export function calcularAlinhamento(caixas:CaixaDeElemento[],acao:AcaoDeAlinhamento){
 const deltas=new Map<string,{dx:number;dy:number}>()
 const x=['esquerda','centro-x','direita','distribuir-x'].includes(acao)
 const inicio=(c:CaixaDeElemento)=>x?c.left:c.top
 const fim=(c:CaixaDeElemento)=>x?c.right:c.bottom
 if(caixas.length<2||caixas.some(c=>![c.left,c.top,c.right,c.bottom].every(Number.isFinite)||c.right<=c.left||c.bottom<=c.top))return deltas
 const menor=Math.min(...caixas.map(inicio)),maior=Math.max(...caixas.map(fim))
 const delta=(c:CaixaDeElemento,d:number)=>deltas.set(c.id,x?{dx:d,dy:0}:{dx:0,dy:d})
 if(acao.startsWith('distribuir')){
  if(caixas.length<3)return deltas
  const ordenadas=[...caixas].sort((a,b)=>inicio(a)-inicio(b))
  const espaco=(maior-menor-ordenadas.reduce((n,c)=>n+fim(c)-inicio(c),0))/(caixas.length-1)
  if(espaco<0)return deltas
  let pos=menor
  for(const c of ordenadas){delta(c,pos-inicio(c));pos+=fim(c)-inicio(c)+espaco}
 }else for(const c of caixas){
  delta(c,acao==='esquerda'||acao==='topo'?menor-inicio(c):acao==='direita'||acao==='base'?maior-fim(c):(menor+maior-inicio(c)-fim(c))/2)
 }
 return deltas
}
export function alinharElementos(pagina:PaginaDoSite,ids:string[],caixas:CaixaDeElemento[],acao:AcaoDeAlinhamento,escala=1){
 const itens=selecionadosDaPagina(pagina,ids)
 if(itens.length<2||new Set(itens.map(i=>i.secaoId)).size!==1||!Number.isFinite(escala)||escala<=0)return null
 const escolhidos=new Set(itens.map(i=>i.componente.id))
 const medidas=caixas.filter(c=>escolhidos.has(c.id))
 if(medidas.length!==itens.length||new Set(medidas.map(c=>c.id)).size!==itens.length)return null
 const d=calcularAlinhamento(medidas,acao)
 if(d.size!==itens.length)return null
 const estilos=new Map<string,{x:number;y:number}>()
 for(const {componente:c} of itens){
  const v=d.get(c.id)!
  const x=(c.estilo?.posicaoLivre?c.estilo.deslocamentoX??0:0)+Math.round(v.dx/escala)
  const y=(c.estilo?.posicaoLivre?c.estilo.deslocamentoY??0:0)+Math.round(v.dy/escala)
  if(Math.abs(x)>800||Math.abs(y)>800)return null
  estilos.set(c.id,{x,y})
 }
 const visitar=(lista:ComponenteDoSite[]):ComponenteDoSite[]=>lista.map(c=>{
  const e=estilos.get(c.id)
  return e?{...c,estilo:{...c.estilo,posicaoLivre:true,deslocamentoX:e.x,deslocamentoY:e.y}}:c.filhos?.length?{...c,filhos:visitar(c.filhos)}:c
 })
 return {...pagina,secoes:pagina.secoes.map(s=>s.id===itens[0].secaoId?{...s,componentes:visitar(s.componentes)}:s)}
}
