import { idNovo, todosOsComponentes, type ComponenteDoSite, type WebsiteDocument, type EstiloDoSite } from './modelo-site'
const tipos = new Set(['titulo','texto','imagem','gif','video','botao','link','icone','forma','divisor','produto','projeto'])
const locais = new Set(['deslocamentoX','deslocamentoY','larguraPercentual','larguraTablet','larguraCelular','colunasOcupadas','linhasOcupadas','altura','camada','gatilhoLocal','duracaoLocalMs','atrasoLocalMs','intensidadeLocal','curvaLocal','animacaoDeEntrada'])
export const podeVincular = (c:ComponenteDoSite) => tipos.has(c.tipo) && !c.filhos?.length && !c.exemplo
function membros(s:WebsiteDocument){return s.paginas.flatMap(p=>p.secoes.flatMap(sec=>todosOsComponentes(sec.componentes))).filter(c=>c.vinculo && podeVincular(c))}
function mapear(s:WebsiteDocument,fn:(c:ComponenteDoSite)=>ComponenteDoSite):WebsiteDocument{
 const arvore=(c:ComponenteDoSite):ComponenteDoSite=>{
  const novo=fn(c)
  if(!novo.filhos?.length)return novo
  const filhos=novo.filhos.map(arvore)
  return filhos.some((f,i)=>f!==novo.filhos![i])?{...novo,filhos}:novo
 }
 return {...s,paginas:s.paginas.map(p=>({...p,secoes:p.secoes.map(sec=>({...sec,componentes:sec.componentes.map(arvore)}))}))}
}
function compartilhado(c:ComponenteDoSite){
 const {id,vinculo,grupoEdicao,bloqueadoEdicao,filhos,estilo,...conteudo}=c
 return {...conteudo,estilo:Object.fromEntries(Object.entries(estilo??{}).filter(([k])=>!locais.has(k)))}
}
function replicar(origem:ComponenteDoSite,destino:ComponenteDoSite):ComponenteDoSite{
 const estilo={...compartilhado(origem).estilo,...Object.fromEntries(Object.entries(destino.estilo??{}).filter(([k])=>locais.has(k)))} as EstiloDoSite
 return {...structuredClone(origem),id:destino.id,vinculo:destino.vinculo,grupoEdicao:destino.grupoEdicao,bloqueadoEdicao:destino.bloqueadoEdicao,estilo}
}
export function sincronizarVinculos(antes:WebsiteDocument,depois:WebsiteDocument):WebsiteDocument {
 const antigos=membros(antes)
 if(!antigos.length)return depois
 const novos=membros(depois)
 const porId=new Map(antigos.map(c=>[c.id,c]))
 const fontes=new Map<string,ComponenteDoSite[]>()
 for(const c of novos){
  const a=porId.get(c.id)
  if(!a||a===c||a.vinculo!==c.vinculo||a.tipo!==c.tipo||JSON.stringify(compartilhado(a))===JSON.stringify(compartilhado(c)))continue
  const chave=c.vinculo!+':'+c.tipo
  fontes.set(chave,[...(fontes.get(chave)??[]),c])
 }
 if(!fontes.size)return depois
 return mapear(depois,c=>{
  if(!c.vinculo||!podeVincular(c))return c
  const f=fontes.get(c.vinculo+':'+c.tipo)
  if(!f?.length||f.some(x=>JSON.stringify(compartilhado(x))!==JSON.stringify(compartilhado(f[0]))))return c
  return f.some(x=>x.id===c.id)?c:replicar(f[0],c)
 })
}
export function criarCopiaVinculada(site:WebsiteDocument,origemId:string,paginaId:string,secaoId:string):{site:WebsiteDocument;id:string}|undefined{
 const origem=site.paginas.flatMap(p=>p.secoes.flatMap(s=>todosOsComponentes(s.componentes))).find(c=>c.id===origemId)
 const pagina=site.paginas.find(p=>p.id===paginaId)
 const secao=pagina?.secoes.find(s=>s.id===secaoId)
 if(!origem||!podeVincular(origem)||!pagina||!secao||secao.componentes.length>=100||pagina.secoes.flatMap(s=>todosOsComponentes(s.componentes)).length>=300)return
 const vinculo=origem.vinculo??idNovo('vinculo')
 const novo={...structuredClone(origem),id:idNovo('componente'),vinculo};delete novo.grupoEdicao;delete novo.bloqueadoEdicao
 const atualizado=mapear(site,c=>c.id===origemId?{...c,vinculo}:c)
 return {id:novo.id,site:{...atualizado,paginas:atualizado.paginas.map(p=>p.id!==paginaId?p:{...p,secoes:p.secoes.map(s=>s.id!==secaoId?s:{...s,componentes:[...s.componentes,novo]})})}}
}
export function contarVinculos(s:WebsiteDocument,c:ComponenteDoSite){return c.vinculo?membros(s).filter(m=>m.vinculo===c.vinculo&&m.tipo===c.tipo).length:0}
export function desvincularComponente(s:WebsiteDocument,id:string){return mapear(s,c=>{if(c.id!==id)return c;const {vinculo,...resto}=c;return resto})}
