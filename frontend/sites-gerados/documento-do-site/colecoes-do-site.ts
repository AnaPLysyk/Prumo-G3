import type {ComponenteDoSite,WebsiteDocument} from './modelo-site'
export interface ColecaoDoSite {id:string;nome:string;itens:string[]}
export const TIPOS_COM_COLECAO=new Set(['lista','grade','colunas','catalogo','tabela','linha-do-tempo','faq','indicadores','grafico'])
export const LINHAS_MAX=100
export function linhasDaColecao(texto:string){return texto.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).slice(0,LINHAS_MAX).map(s=>s.slice(0,500))}
export function colecaoDe(site:WebsiteDocument,c:ComponenteDoSite){return TIPOS_COM_COLECAO.has(c.tipo)&&c.colecaoId?site.colecoes?.find(x=>x.id===c.colecaoId):undefined}
export function resolverColecao(site:WebsiteDocument,c:ComponenteDoSite):ComponenteDoSite{
 const fonte=colecaoDe(site,c)
 return fonte?{...c,itens:fonte.itens}:c
}
function elementos(site:WebsiteDocument){
 const r:ComponenteDoSite[]=[]
 const visitar=(cs:ComponenteDoSite[])=>{for(const c of cs){r.push(c);visitar(c.filhos??[])}}
 for(const p of site.paginas)for(const s of p.secoes)visitar(s.componentes)
 return r
}
const igual=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
// Fonte central por site. Edição no canvas ou nos campos de itens atualiza a fonte;
// mudar a fonte atualiza as cópias locais, sem alterar o formato ou estilo de cada componente.
export function sincronizarColecoes(antes:WebsiteDocument,depois:WebsiteDocument):WebsiteDocument{
 if(!antes.colecoes?.length&&!depois.colecoes?.length)return depois
 const anteriores=new Map((antes.colecoes??[]).map(c=>[c.id,c]))
 const antigos=new Map(elementos(antes).map(c=>[c.id,c]))
 const propostas=new Map<string,string[][]>()
 for(const c of elementos(depois)){
  const a=antigos.get(c.id)
  if(!a||!c.colecaoId||a.colecaoId!==c.colecaoId||!TIPOS_COM_COLECAO.has(c.tipo)||igual(a.itens,c.itens))continue
  const fonte=depois.colecoes?.find(x=>x.id===c.colecaoId)
  if(!fonte||!igual(fonte.itens,anteriores.get(fonte.id)?.itens))continue
  propostas.set(fonte.id,[...(propostas.get(fonte.id)??[]),linhasDaColecao(c.itens.join('\n'))])
 }
 const colecoes=(depois.colecoes??[]).map(f=>{
  const p=propostas.get(f.id)
  return p?.length&&p.every(i=>igual(i,p[0]))?{...f,itens:p[0]}:f
 })
 const fontes=new Map(colecoes.map(c=>[c.id,c]))
 const visitar=(cs:ComponenteDoSite[]):ComponenteDoSite[]=>cs.map(c=>{
  let novo=c
  if(c.colecaoId){
   const f=fontes.get(c.colecaoId)
   if(f&&TIPOS_COM_COLECAO.has(c.tipo)){if(!igual(c.itens,f.itens))novo={...c,itens:f.itens}}
   else {novo={...c,itens:anteriores.get(c.colecaoId)?.itens??c.itens};delete novo.colecaoId}
  }
  return novo.filhos?.length?{...novo,filhos:visitar(novo.filhos)}:novo
 })
 return {...depois,colecoes,paginas:depois.paginas.map(p=>({...p,secoes:p.secoes.map(s=>({...s,componentes:visitar(s.componentes)}))}))}
}
