export interface CaixaGuia{left:number;top:number;width:number;height:number}
const pontos=(c:CaixaGuia,eixo:'x'|'y')=>eixo==='x'?[c.left,c.left+c.width/2,c.left+c.width]:[c.top,c.top+c.height/2,c.top+c.height]
export function encaixarCaixa(caixa:CaixaGuia,referencias:CaixaGuia[],dx:number,dy:number,tolerancia=6){
 const mover={...caixa,left:caixa.left+dx,top:caixa.top+dy}
 function eixo(k:'x'|'y'){
  let melhor:{delta:number;guia:number}|undefined
  for(const r of referencias)for(const alvo of pontos(r,k))for(const origem of pontos(mover,k)){
   const delta=alvo-origem
   if(Math.abs(delta)<=tolerancia&&(!melhor||Math.abs(delta)<Math.abs(melhor.delta)))melhor={delta,guia:alvo}
  }
  return melhor
 }
 const x=eixo('x'),y=eixo('y')
 return {dx:dx+(x?.delta??0),dy:dy+(y?.delta??0),x:x?.guia,y:y?.guia}
}
