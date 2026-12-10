import type {ComponenteDoSite, WebsiteDocument} from '../../../sites-gerados/documento-do-site/modelo-site'
type Registro={c:ComponenteDoSite;caminho:string[];herdado:boolean}
function indexar(site:WebsiteDocument){
 const mapa=new Map<string,Registro>()
 function visitar(lista:ComponenteDoSite[],caminho:string[],herdado=false){
  for(const c of lista){mapa.set(c.id,{c,caminho,herdado});visitar(c.filhos??[],[...caminho,c.id],herdado||c.bloqueadoEdicao===true)}
 }
 for(const p of site.paginas)for(const s of p.secoes)visitar(s.componentes,[p.id,s.id])
 return mapa
}
export function elementoBloqueado(site:WebsiteDocument,id:string){const r=indexar(site).get(id);return Boolean(r&&(r.herdado||r.c.bloqueadoEdicao))}
export function contemBloqueio(c:ComponenteDoSite):boolean{return c.bloqueadoEdicao===true||Boolean(c.filhos?.some(contemBloqueio))}
export function preservaBloqueios(antes:WebsiteDocument,depois:WebsiteDocument,alternando?:string){
 const a=indexar(antes),b=indexar(depois)
 for(const [id,reg] of a){
  if(!reg.c.bloqueadoEdicao)continue
  const novo=b.get(id)
  if(!novo||JSON.stringify(reg.caminho)!==JSON.stringify(novo.caminho))return false
  const {bloqueadoEdicao:antigo,...conteudo}=reg.c
  const {bloqueadoEdicao:atual,...outro}=novo.c
  if(JSON.stringify(conteudo)!==JSON.stringify(outro)||id!==alternando&&antigo!==atual)return false
 }
 return true
}
