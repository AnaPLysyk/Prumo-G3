import {criarComponente,idNovo,todosOsComponentes,type WebsiteDocument,type PaginaDoSite,type SecaoDoSite} from '../../../sites-gerados/documento-do-site/modelo-site'
import {validarPlanoGerado,type ModoGeracao,type PlanoGerado,type ElementoGerado} from './contrato-geracao-ia'
import {inserirReceitasEmLote} from '../biblioteca/insercao-da-biblioteca'
function componente(e:ElementoGerado){return {...criarComponente(e.tipo),titulo:e.titulo,texto:e.texto,itens:e.itens.slice(),exemplo:false}}
export function aplicarPlanoGerado(site:WebsiteDocument,plano:PlanoGerado,modo:ModoGeracao,paginaId:string,secaoId?:string,paleta=false):{erro:string}|{site:WebsiteDocument;paginaId:string;secaoId:string;componenteId:string}{
 if(!validarPlanoGerado(plano,modo))return {erro:'Proposta inválida.'}
 if(modo==='componente'){
  const pagina=site.paginas.find(p=>p.id===paginaId)
  if(!pagina)return {erro:'Selecione uma página.'}
  const destino=pagina.secoes.find(s=>s.id===secaoId)
  if(destino&&todosOsComponentes(destino.componentes).some(c=>c.bloqueadoEdicao))return {erro:'Escolha uma seção sem elementos bloqueados.'}
  const r=inserirReceitasEmLote(pagina,secaoId,[{item:{tipo:'elemento',receita:componente(plano.paginas[0].secoes[0].elementos[0])},quantidade:1}])
  if('erro'in r)return r
  return {site:{...site,paginas:site.paginas.map(p=>p.id===paginaId?r.pagina:p)},paginaId,secaoId:r.secaoId,componenteId:r.componenteId}
 }
 const vazia=site.paginas.length===1&&site.paginas[0].secoes.length===0
 if(site.paginas.length+plano.paginas.length-(vazia?1:0)>50)return {erro:'Limite de 50 páginas atingido.'}
 const slugs=new Set(site.paginas.map(p=>p.slug))
 const paginas:PaginaDoSite[]=plano.paginas.map((p,i)=>{
  const id=idNovo('pagina')
  const secoes:SecaoDoSite[]=p.secoes.map(s=>({id:idNovo('secao'),titulo:s.titulo,visivel:true,componentes:s.elementos.map(componente)}))
  if(vazia&&i===0)return {...site.paginas[0],titulo:p.titulo,secoes}
  const base='/'+(p.titulo.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'pagina')
  let slug=base,n=2;while(slugs.has(slug))slug=base+'-'+n++;slugs.add(slug)
  return {id,titulo:p.titulo,slug,visivel:true,inicial:false,noMenu:true,secoes}
 })
 const novo={...site,nome:site.nome||plano.titulo,paginas:vazia?paginas:[...site.paginas,...paginas],aparencia:paleta?{...site.aparencia,corDeFundo:plano.corFundo,corDoTexto:plano.corTexto,corDosTitulos:plano.corTexto,corDeDestaque:plano.corDestaque}:site.aparencia}
 return {site:novo,paginaId:paginas[0].id,secaoId:paginas[0].secoes[0].id,componenteId:''}
}
