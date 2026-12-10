import { criarComponente, copiaDoComponenteComIdsNovos, idNovo, todosOsComponentes, estiloDaSecaoComAcabamento, destacaUltimaLinha, type ComponenteDoSite, type EstiloDoSite, type SecaoDoSite, type WebsiteDocument, type AparenciaDoSite } from '../../../sites-gerados/documento-do-site/modelo-site'
import { correspondeBusca, APELIDOS } from '../ferramentas/busca-do-editor'
import { ROTULO_COMPONENTE } from './catalogo-de-componentes'
import { marcaComPadraoDaG3 } from '../../../compartilhado/visual/marca-fragmentavel'
import { resolverColecao } from '../../../sites-gerados/documento-do-site/colecoes-do-site'

export interface FonteDeBiblioteca {id:string;nome:string;site:WebsiteDocument}
export interface ItemDoInventario {
  chave:string; fonte:string; fonteId:string; pagina:string; secao:string; nome:string
  tipo:'secao'|'elemento'; elemento?:ComponenteDoSite; bloco?:SecaoDoSite
}
export function inventariarFontes(fontes:readonly FonteDeBiblioteca[]):ItemDoInventario[] {
  return fontes.flatMap(f=>f.site.paginas.flatMap(p=>p.secoes.flatMap(original=>{
    // Materializa valores legados antes de gerar novos IDs na inserção.
    // A origem permanece intocada, inclusive coleções e componentes bloqueados.
    const materializar=(entrada:ComponenteDoSite):ComponenteDoSite=>{
      const c=resolverColecao(f.site,entrada)
      return {...c,
        ...(c.tipo==='marca-animada'?{marca:marcaComPadraoDaG3(c.marca,original.id)}:{}),
        ...(c.tipo==='titulo'?{estilo:{...c.estilo,destacarUltimaLinha:destacaUltimaLinha(c)}}:{}),
        ...(c.filhos?.length?{filhos:c.filhos.map(materializar)}:{})
      }
    }
    const s:SecaoDoSite={...original,estilo:estiloDaSecaoComAcabamento(original),componentes:original.componentes.map(materializar),
      ...(original.id==='acai-da-thais-inicio'?{sobretitulo:original.sobretitulo??f.site.nome,chamadaDeRolagem:original.chamadaDeRolagem??{texto:'Deslize para escolher',link:'#cardapio'}}:{})}
    return [
      {chave:JSON.stringify([f.id,p.id,s.id]),fonte:f.nome,fonteId:f.id,pagina:p.titulo,secao:s.titulo,nome:s.titulo||'Seção',tipo:'secao' as const,bloco:s},
      ...todosOsComponentes(s.componentes).map(c=>({chave:JSON.stringify([f.id,p.id,s.id,c.id]),fonte:f.nome,fonteId:f.id,pagina:p.titulo,secao:s.titulo,nome:c.titulo||c.texto?.slice(0,65)||ROTULO_COMPONENTE[c.tipo],tipo:'elemento' as const,elemento:c}))
    ]
  })))
}
export function filtrarInventario(itens:readonly ItemDoInventario[],busca:string,fonte='',tipo='') {
  return itens.filter(i=>(!fonte||i.fonteId===fonte)&&(!tipo||i.tipo===tipo||i.elemento?.tipo===tipo)&&correspondeBusca(busca,i.nome,i.fonte,i.pagina,i.secao,i.tipo,i.elemento?ROTULO_COMPONENTE[i.elemento.tipo]:'',i.elemento?APELIDOS[i.elemento.tipo]??'':'',i.elemento?.texto??'',...(i.elemento?.itens??[]).map(v=>v.startsWith('data:')?'':v.slice(0,500))))
}
export function copiarItemDoInventario(item:ItemDoInventario):ComponenteDoSite|SecaoDoSite {
  if(item.elemento)return copiaDoComponenteComIdsNovos(item.elemento)
  if(!item.bloco)throw Error('Seção indisponível')
  const {id:_,...bloco}=structuredClone(item.bloco)
  return {...bloco,id:idNovo('secao'),componentes:bloco.componentes.map(copiaDoComponenteComIdsNovos)}
}
// Uma receita não carrega dados da marca, mídia, contatos nem conteúdo de terceiros.
export function estiloReutilizavel(estilo?:EstiloDoSite):EstiloDoSite|undefined {
  if(!estilo)return undefined
  const {imagemDeFundo,barraInferior,rotuloNumerado,rotuloSuperior,faixaEsquerda,faixaDireita,fragmentos,...resto}=estilo
  if(['imagem','gif','video'].includes(resto.tipoDeFundo??''))delete resto.tipoDeFundo
  if(fragmentos){const {imagem,...config}=fragmentos;return {...resto,fragmentos:{...config,forma:config.forma==='imagem'?'metal':config.forma,formas:config.formas?.filter(f=>f!=='imagem'),recorteImagem:false}}}
  return resto
}
export function receitaDeElemento(c:ComponenteDoSite):ComponenteDoSite{
  const base=criarComponente(c.tipo)
  if(base.cardapio)base.cardapio={...base.cardapio,categorias:base.cardapio.categorias.map((cat,i)=>({...cat,id:'categoria-'+(i+1)}))}
  return {...base,estilo:estiloReutilizavel(c.estilo),formato:c.formato,filhos:c.filhos?.map(receitaDeElemento)}
}
export function receitaDeSecao(s:SecaoDoSite):SecaoDoSite {
  return {id:idNovo('secao'),titulo:'Nova seção',visivel:true,estilo:estiloReutilizavel(s.estilo),componentes:s.componentes.map(receitaDeElemento)}
}
export function receitaDeAparencia(a:AparenciaDoSite):Partial<AparenciaDoSite>{
  const {imagemDeFundo,fragmentos,...resto}=a
  return {...resto,imagemDeFundo:'',tipoDeFundo:['imagem','gif','video'].includes(a.tipoDeFundo)?'solido':a.tipoDeFundo,...(fragmentos?{fragmentos:{...fragmentos,imagem:undefined,forma:fragmentos.forma==='imagem'?'metal':fragmentos.forma,formas:fragmentos.formas?.filter(f=>f!=='imagem'),recorteImagem:false}}:{fragmentos:undefined})}
}
