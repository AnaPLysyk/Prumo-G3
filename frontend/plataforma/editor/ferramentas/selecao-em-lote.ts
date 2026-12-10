import { copiaDoComponenteComIdsNovos, todosOsComponentes, removerComponenteDaArvore, type ComponenteDoSite, type PaginaDoSite } from '../../../sites-gerados/documento-do-site/modelo-site'

export function selecionadosDaPagina(pagina: PaginaDoSite, ids: readonly string[]) {
  const escolhidos = new Set(ids)
  const resultado: {secaoId:string;componente:ComponenteDoSite}[] = []
  function visitar(lista:ComponenteDoSite[],secaoId:string) {
    for(const componente of lista) {
      if(escolhidos.has(componente.id)) resultado.push({secaoId,componente})
      else visitar(componente.filhos??[],secaoId)
    }
  }
  for(const secao of pagina.secoes) visitar(secao.componentes,secao.id)
  return resultado
}
export function copiarSelecao(pagina:PaginaDoSite,ids:readonly string[]) {
  return selecionadosDaPagina(pagina,ids).map(({componente})=>structuredClone(componente))
}
export function colarSelecao(pagina:PaginaDoSite,secaoId:string,originais:ComponenteDoSite[]) {
  const destino=pagina.secoes.find(s=>s.id===secaoId)
  const novos=originais.map(copiaDoComponenteComIdsNovos)
  const total=pagina.secoes.reduce((n,s)=>n+todosOsComponentes(s.componentes).length,0)
  if(!destino||!novos.length||destino.componentes.length+novos.length>100||total+todosOsComponentes(novos).length>300)return null
  return {pagina:{...pagina,secoes:pagina.secoes.map(s=>s.id===secaoId?{...s,componentes:[...s.componentes,...novos]}:s)},ids:novos.map(c=>c.id)}
}
export function moverSelecao(pagina:PaginaDoSite,ids:readonly string[],secaoId:string,indice:number) {
  const selecionados=selecionadosDaPagina(pagina,ids)
  if(!selecionados.length||!pagina.secoes.some(s=>s.id===secaoId))return pagina
  const removidos=pagina.secoes.map(s=>({...s,componentes:selecionados.filter(c=>c.secaoId===s.id).reduce((lista,c)=>removerComponenteDaArvore(lista,c.componente.id),s.componentes)}))
  const destino=removidos.find(s=>s.id===secaoId)!
  if(destino.componentes.length+selecionados.length>100)return pagina
  const pos=Math.max(0,Math.min(destino.componentes.length,indice))
  return {...pagina,secoes:removidos.map(s=>s.id!==secaoId?s:{...s,componentes:[...s.componentes.slice(0,pos),...selecionados.map(c=>c.componente),...s.componentes.slice(pos)]})}
}

// Um único deslocamento limitado para todos preserva a distância entre elementos.
export function limitarDeslocamentoSelecao(pagina:PaginaDoSite,ids:readonly string[],dx:number,dy:number) {
  const escolhidos=selecionadosDaPagina(pagina,ids)
  let minX=-1600,maxX=1600,minY=-1600,maxY=1600
  for(const {componente:c} of escolhidos){
    const x=c.estilo?.posicaoLivre?c.estilo.deslocamentoX??0:0
    const y=c.estilo?.posicaoLivre?c.estilo.deslocamentoY??0:0
    minX=Math.max(minX,-800-x);maxX=Math.min(maxX,800-x)
    minY=Math.max(minY,-800-y);maxY=Math.min(maxY,800-y)
  }
  return {dx:Math.round(Math.max(minX,Math.min(maxX,dx))),dy:Math.round(Math.max(minY,Math.min(maxY,dy)))}
}
export function deslocarSelecao(pagina:PaginaDoSite,ids:readonly string[],dx:number,dy:number) {
  const escolhidos=new Set(selecionadosDaPagina(pagina,ids).map(x=>x.componente.id))
  const delta=limitarDeslocamentoSelecao(pagina,ids,dx,dy)
  if(!escolhidos.size||(!delta.dx&&!delta.dy))return pagina
  const visitar=(lista:ComponenteDoSite[]):ComponenteDoSite[]=>lista.map(c=>escolhidos.has(c.id)?{
    ...c,estilo:{...c.estilo,posicaoLivre:true,deslocamentoX:(c.estilo?.posicaoLivre?c.estilo.deslocamentoX??0:0)+delta.dx,deslocamentoY:(c.estilo?.posicaoLivre?c.estilo.deslocamentoY??0:0)+delta.dy}
  }:c.filhos?.length?{...c,filhos:visitar(c.filhos)}:c)
  return {...pagina,secoes:pagina.secoes.map(s=>({...s,componentes:visitar(s.componentes)}))}
}

// Agrupamento de edição: não altera a estrutura nem o layout publicado.
export function expandirGrupos(pagina:PaginaDoSite,ids:readonly string[]) {
  const todos=pagina.secoes.flatMap(s=>todosOsComponentes(s.componentes))
  const selecionados=new Set(ids)
  const grupos=new Set(todos.filter(c=>selecionados.has(c.id)&&c.grupoEdicao).map(c=>c.grupoEdicao))
  return todos.filter(c=>selecionados.has(c.id)||(c.grupoEdicao&&grupos.has(c.grupoEdicao))).map(c=>c.id)
}
export function alterarGrupo(pagina:PaginaDoSite,ids:readonly string[],grupo?:string) {
  const selecionados=new Set(selecionadosDaPagina(pagina,expandirGrupos(pagina,ids)).map(x=>x.componente.id))
  if(!selecionados.size|| (grupo&&selecionados.size<2))return pagina
  const visitar=(lista:ComponenteDoSite[]):ComponenteDoSite[]=>lista.map(c=>{
    let novo=c
    if(selecionados.has(c.id)){novo={...c};if(grupo)novo.grupoEdicao=grupo;else delete novo.grupoEdicao}
    return novo.filhos?.length?{...novo,filhos:visitar(novo.filhos)}:novo
  })
  return {...pagina,secoes:pagina.secoes.map(s=>({...s,componentes:visitar(s.componentes)}))}
}
export interface Retangulo {left:number;top:number;right:number;bottom:number}
export function cruzaRetangulo(a:Retangulo,b:Retangulo){return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top}
