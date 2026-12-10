import TrilhoVisual from '../paineis/TrilhoVisual'
import { useEffect,useMemo,useRef,useState } from 'react'
import type {Edicao} from '../EditorDeSite'
import {acompanharFundo,estruturaDoSite,type AparenciaDoSite,type ComponenteDoSite,type SecaoDoSite,type EstiloDoSite,type FormatoDeLista} from '../../../sites-gerados/documento-do-site/modelo-site'
import {listarMeusSites,buscarMeuPortfolio} from '../../autenticacao/sessao'
import {obterSiteDoPortfolio} from '../../../sites-gerados/modelos/modelo-portfolio-profissional'
import {inventariarFontes,receitaDeAparencia,estiloReutilizavel,type FonteDeBiblioteca} from './inventario-da-biblioteca'
import {VARIANTES_ADICIONAIS,BLOCOS_ADICIONAIS,APARENCIAS_ADICIONAIS} from './variacoes-de-catalogo'
import {inserirReceitasEmLote,type ReceitaDeInsercao} from './insercao-da-biblioteca'
import {CATEGORIAS_DE_COMPONENTES} from './catalogo-de-componentes'
import {correspondeBusca,APELIDOS} from '../ferramentas/busca-do-editor'
import MiniaturaDeComponente,{MiniaturaDeSecao} from './MiniaturaDeComponente'
import dados from '../../../sites-gerados/modelos/receitas-dos-modelos.json'
import './biblioteca-de-variacoes.css'

type Base={chave:string;rotulo:string;categoria:string;fonte:string;termos:string}
type Conteudo=Base&ReceitaDeInsercao
type Visual=Base&{receita:Partial<AparenciaDoSite>;estiloLocal?:EstiloDoSite;formatoLocal?:FormatoDeLista}
type Modelo<T>={chave:string;rotulo:string;grupo:string;fontes:string[];receita:T}
const mapa=dados as unknown as {elementos:Modelo<ComponenteDoSite>[];secoes:Modelo<SecaoDoSite>[];aparencias:Modelo<Partial<AparenciaDoSite>>[]}
const categoria=(c:ComponenteDoSite)=>CATEGORIAS_DE_COMPONENTES.find(g=>g.tipos.includes(c.tipo))?.rotulo??'Outros'
const modelos:Conteudo[]=[
 ...mapa.elementos.map(m=>({chave:'modelo-elemento-'+m.chave,rotulo:m.rotulo,categoria:categoria(m.receita),fonte:'Modelos existentes',termos:[...m.fontes,m.receita.tipo,APELIDOS[m.receita.tipo]??''].join(' '),tipo:'elemento' as const,receita:m.receita})),
 ...mapa.secoes.map(m=>({chave:'modelo-secao-'+m.chave,rotulo:m.rotulo,categoria:'Seções · '+m.grupo,fonte:'Modelos existentes',termos:m.fontes.join(' '),tipo:'secao' as const,receita:m.receita})),
 ...VARIANTES_ADICIONAIS.map(m=>({...m,fonte:'Novas variações',tipo:'elemento' as const})),
 ...BLOCOS_ADICIONAIS.map(m=>({...m,categoria:'Seções · '+m.categoria,fonte:'Novas variações',tipo:'secao' as const}))
]
const visuais:Visual[]=[
 ...mapa.aparencias.map(m=>({chave:'aparencia-'+m.chave,rotulo:m.rotulo,categoria:m.grupo,fonte:'Modelos existentes',termos:m.fontes.join(' '),receita:m.receita})),
 ...APARENCIAS_ADICIONAIS.map(m=>({...m,fonte:'Novas variações',termos:m.rotulo+' '+m.categoria}))
]
function Miniatura({item}:{item:Conteudo}){
 return item.tipo==='elemento'?<MiniaturaDeComponente c={item.receita}/>:<MiniaturaDeSecao secao={item.receita}/>
}
export default function BibliotecaDeVariacoes({edicao,modo='conteudo',buscaExterna=''}:{edicao:Edicao;modo?:'conteudo'|'aparencia';buscaExterna?:string}){
 const [busca,setBusca]=useState('')
 const [fonte,setFonte]=useState('')
 const [filtro,setFiltro]=useState('')
 const [selecionados,setSelecionados]=useState<Record<string,{item:Conteudo;q:number}>>({})
 const [fontes,setFontes]=useState<FonteDeBiblioteca[]>([])
 const [origemVisual,setOrigemVisual]=useState('')
 const [carregando,setCarregando]=useState(false)
 const [mensagem,setMensagem]=useState('')
 const [aberta,setAberta]=useState(false)
 const [ampliada,setAmpliada]=useState(false)
 const dialogo=useRef<HTMLDialogElement>(null)
 const ampliar=useRef<HTMLButtonElement>(null)
 useEffect(()=>{if(ampliada&&!dialogo.current?.open)dialogo.current?.showModal()},[ampliada])
 function fecharGaleria(){dialogo.current?.close();setAmpliada(false);requestAnimationFrame(()=>ampliar.current?.focus())}
 const [destino,setDestino]=useState('')
 const propria=useMemo(()=>[{id:'atual',nome:'Este site',site:edicao.site},...fontes],[edicao.site,fontes])
 const pessoais=useMemo<Conteudo[]>(()=>inventariarFontes(propria).flatMap((i):Conteudo[]=>{
  const b={chave:'proprio-'+i.chave,rotulo:i.nome,categoria:i.elemento?categoria(i.elemento):'Seções · '+i.fonte,fonte:i.fonte,termos:[i.pagina,i.secao,i.fonte,i.elemento?.tipo??'',i.elemento?.texto??'',i.elemento?APELIDOS[i.elemento.tipo]??'':'',...(i.elemento?.itens??[]).filter(v=>!v.startsWith('data:')).map(v=>v.slice(0,500))].join(' ')}
  return i.elemento?[{...b,tipo:'elemento',receita:i.elemento}]:i.bloco?[{...b,tipo:'secao',receita:i.bloco}]:[]
 }),[propria])
 const aparencias=useMemo(()=>[...visuais,...propria.map(f=>({chave:'proprio-visual-'+f.id,rotulo:f.nome,categoria:'Meus projetos',fonte:f.nome,termos:f.nome,receita:receitaDeAparencia(f.site.aparencia)}))],[propria])
 const escopo=edicao.componente?'elemento':edicao.secao?'secao':'site'
 const locais:Visual[]=escopo==='site'?[]:[...modelos,...pessoais].flatMap((i):Visual[]=>{
   if(i.tipo!==escopo||i.tipo==='elemento'&&i.receita.tipo!==edicao.componente?.tipo)return []
   const {posicaoLivre,deslocamentoX,deslocamentoY,camada,larguraPercentual,larguraTablet,larguraCelular,...estilo}=estiloReutilizavel(i.receita.estilo)??{}
   const formato=i.tipo==='elemento'?i.receita.formato:undefined
   if(!Object.keys(estilo).length&&!formato)return []
   return [{chave:'visual-'+i.chave,rotulo:i.rotulo,categoria:i.categoria,fonte:i.fonte,termos:i.termos,receita:{},estiloLocal:estilo,formatoLocal:formato}]
 })
 const itens=modo==='conteudo'?[...modelos,...pessoais]:escopo==='site'?aparencias:locais
 const consulta=[buscaExterna,busca].filter(Boolean).join(' ')
 const origens=[...new Set(itens.map(i=>i.fonte))]
 const categorias=[...new Set(itens.filter(i=>!fonte||i.fonte===fonte).map(i=>i.categoria))]
 const filtrados=itens.filter(i=>(!fonte||i.fonte===fonte)&&(!filtro||i.categoria===filtro)&&correspondeBusca(consulta,i.rotulo,i.categoria,i.fonte,i.termos))
 const grupos=[...new Set(filtrados.map(i=>i.categoria))]
 const quantidade=Object.values(selecionados).reduce((n,v)=>n+v.q,0)
 async function carregar(){
  if(carregando)return
  setCarregando(true);setMensagem('')
  try{
   const lista=await listarMeusSites()
   const todos:FonteDeBiblioteca[]=[]
   let indisponiveis=0
   for(const resumo of lista){
    try{const p=await buscarMeuPortfolio(resumo.endereco);if(p)todos.push({id:p.endereco,nome:resumo.nome||p.endereco,site:obterSiteDoPortfolio(p.endereco,p.conteudo??{})});else indisponiveis++}
    catch{indisponiveis++}
   }
   setFontes(todos);setMensagem(todos.length+' projetos carregados'+(indisponiveis?' · '+indisponiveis+' indisponíveis.':'.'))
  }catch{setMensagem('Não foi possível carregar os seus projetos. A biblioteca de modelos continua disponível.')}
  finally{setCarregando(false)}
 }
 function escolher(item:Conteudo,delta:number){
  setSelecionados(ant=>{const q=(ant[item.chave]?.q??0)+delta;const novo={...ant};if(q<=0)delete novo[item.chave];else if(q<=300)novo[item.chave]={item,q};return novo})
 }
 function inserir(direto?:Conteudo){
  if(!edicao.pagina)return
  const resultado=inserirReceitasEmLote(edicao.pagina,destino||edicao.secao?.id,direto?[{item:direto,quantidade:1}]:Object.values(selecionados).map(v=>({item:v.item,quantidade:v.q})))
  if('erro' in resultado){setMensagem(resultado.erro);return}
  edicao.atualizarPagina(()=>resultado.pagina)
  ;(edicao.localizarNaPrevia??edicao.selecionar)(resultado.secaoId,resultado.componenteId)
  if(ampliada)fecharGaleria()
  if(!direto)setSelecionados({});setMensagem(resultado.quantidade+' itens inseridos. Desfaça em uma única operação se necessário.')
 }
 function aplicar(item:Visual){
  if(item.estiloLocal&&edicao.componente){
    edicao.atualizarComponente(edicao.componente.id,c=>({...c,estilo:{...c.estilo,...item.estiloLocal},...(item.formatoLocal?{formato:item.formatoLocal}:{})}))
    if(ampliada)fecharGaleria()
    setMensagem('Estilo aplicado ao elemento. O conteúdo foi preservado.')
    return
  }
  if(item.estiloLocal&&edicao.secao){
    edicao.atualizarSecao(edicao.secao.id,s=>({...s,estilo:{...s.estilo,...item.estiloLocal}}))
    if(ampliada)fecharGaleria()
    setMensagem('Estilo aplicado à seção. O conteúdo foi preservado.')
    return
  }
  const {imagemDeFundo,fragmentos,...receita}=item.receita
  edicao.atualizarSite(atual=>acompanharFundo({...atual,aparencia:{...atual.aparencia,...receita,...(fragmentos?{fragmentos}:{}),imagemDeFundo:atual.aparencia.imagemDeFundo}}))
  if(ampliada)fecharGaleria()
  setMensagem('Aparência aplicada ao site: '+item.rotulo+'. O conteúdo foi preservado.')
 }
 if(!aberta&&!buscaExterna)return <button type="button" className="bv-abrir" onClick={()=>setAberta(true)}> {modo==='conteudo'?'Biblioteca ampliada de modelos':'Biblioteca de estilos e temas'} <small>{itens.length} opções</small></button>
 const galeria=<section className="bv" aria-label={modo==='conteudo'?'Biblioteca ampliada de modelos':'Biblioteca de estilos e temas'}>
  <header><strong>{modo==='conteudo'?'Modelos e variações':'Estilos e temas'}</strong><div className="bv-acoes-topo">{ampliada?<button type="button" onClick={fecharGaleria} aria-label="Voltar ao painel">Voltar ao painel</button>:<><button ref={ampliar} type="button" onClick={()=>setAmpliada(true)}>Ampliar galeria</button><button type="button" aria-label="Recolher biblioteca ampliada" onClick={()=>setAberta(false)}>−</button></>}</div></header>
  <input type="search" aria-label="Filtrar biblioteca ampliada" value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Buscar modelo, estilo ou projeto"/>
  <details className="bv-opcoes"><summary>Filtros e meus projetos</summary><div className="bv-filtros"><select aria-label="Origem dos modelos" value={fonte} onChange={e=>{setFonte(e.target.value);setFiltro('')}}><option value="">Todas as origens</option>{origens.map(o=><option key={o}>{o}</option>)}</select>
  <select aria-label="Categoria dos modelos" value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="">Todas as categorias</option>{categorias.map(c=><option key={c}>{c}</option>)}</select></div>
  <button type="button" onClick={carregar} disabled={carregando}>{carregando?'Carregando...':'Buscar nos meus sites salvos'}</button></details>
  <small>{filtrados.length} opções · {modo==='conteudo'?'Escolha vários itens e quantidades.':'Cada escolha aplica propriedades ao '+(escopo==='elemento'?'elemento':escopo==='secao'?'seção':'site')+'.'}</small>
  {modo==='aparencia'&&escopo==='site'&&fontes.length>0&&<details className="conteudo-ajuste"><summary>Reutilizar aparência completa de um projeto próprio</summary>
    <small>Inclui fundos, imagens de partículas e efeitos do site de origem. Não copia páginas, textos, contatos nem dados da conta. Altera apenas o rascunho atual.</small>
    <label className="campo">Projeto de origem<select aria-label="Projeto para aparência completa" value={origemVisual} onChange={e=>setOrigemVisual(e.target.value)}><option value="">Escolha um projeto</option>{fontes.map(f=><option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>
    <button type="button" disabled={!fontes.some(f=>f.id===origemVisual)} onClick={()=>{const f=fontes.find(x=>x.id===origemVisual);if(!f)return;const aparencia={...structuredClone(f.site.aparencia),estruturaDoSite:estruturaDoSite(f.site.aparencia,f.site.paginas.flatMap(p=>p.secoes))};edicao.atualizarSite(s=>({...s,aparencia}));if(ampliada)fecharGaleria();setMensagem('Aparência completa aplicada. Conteúdo preservado.')}}>Aplicar aparência completa</button>
  </details>}
  {modo==='conteudo'&&<div className="bv-lote">
   <select aria-label="Destino dos modelos" value={destino} onChange={e=>setDestino(e.target.value)}><option value="">Seção selecionada / nova seção</option>{edicao.pagina?.secoes.map(s=><option key={s.id} value={s.id}>{s.titulo||'Seção'}</option>)}</select>
   <button type="button" disabled={!quantidade||!edicao.pagina} onClick={()=>inserir()}>Inserir selecionados ({quantidade})</button>
   {quantidade>0&&<button type="button" onClick={()=>setSelecionados({})}>Limpar seleção da biblioteca</button>}
  </div>}
  {grupos.map(g=><section key={g} className="biblioteca-categoria"><h3>{g}</h3><TrilhoVisual grade classe="bv-grid" rotulo={'Modelos: '+g}>
  {filtrados.filter(i=>i.categoria===g).map(i=>modo==='conteudo'?(()=>{
    const c=i as Conteudo,q=selecionados[c.chave]?.q??0
    return <div key={c.chave} className="bv-card" data-selecionado={q>0}><button type="button" aria-label={'Adicionar à seleção: '+c.rotulo} onClick={()=>escolher(c,1)}><Miniatura item={c}/><small>{c.rotulo}</small><span className="bv-origem">{c.fonte}</span></button><button type="button" className="bv-inserir-direto" aria-label={'Inserir modelo: '+c.rotulo} disabled={!edicao.pagina} onClick={()=>inserir(c)}>Inserir +</button><div className="bv-q"><button type="button" aria-label={'Diminuir quantidade: '+c.rotulo} disabled={!q} onClick={()=>escolher(c,-1)}>−</button><span>{q}</span><button type="button" aria-label={'Aumentar quantidade: '+c.rotulo} onClick={()=>escolher(c,1)}>+</button></div></div>
  })():(()=>{
   const v=i as Visual,a={...v.receita,...v.estiloLocal}
   return <button key={v.chave} type="button" className="bv-card bv-tema" aria-label={'Aplicar estilo: '+v.rotulo} onClick={()=>aplicar(v)}>{v.estiloLocal&&edicao.componente?<MiniaturaDeComponente c={{...edicao.componente,estilo:{...edicao.componente.estilo,...v.estiloLocal},formato:v.formatoLocal??edicao.componente.formato}}/>:v.estiloLocal&&edicao.secao?<MiniaturaDeSecao secao={{...edicao.secao,estilo:{...edicao.secao.estilo,...v.estiloLocal}}}/>:<span className="bv-mini bv-mini-tema" aria-hidden="true" style={{background:a.tipoDeFundo==='degrade'?'linear-gradient(135deg,'+a.inicioDoDegrade+','+a.fimDoDegrade+')':a.corDeFundo??'transparent',color:a.corDosTitulos??'currentColor'}}><b>Aa</b><span className="bv-amostra-texto">Título e texto</span><span className="bv-amostra-botao" style={{background:a.corDeDestaque??'#086570'}}>Botão</span><span className="bv-amostra-paleta">{[a.corDeFundo,a.corDosTitulos,a.corDeDestaque].map((cor,j)=><i key={j} style={{background:cor??['#fff','#1c2932','#086570'][j]}}/>)}</span></span>}<small>{v.rotulo}</small><span className="bv-origem">{v.fonte}</span></button>
  })())}
  </TrilhoVisual></section>)}
  {!filtrados.length&&<small>Nenhum modelo corresponde aos filtros.</small>}
  {mensagem&&<small role="status">{mensagem}</small>}
 </section>
 return ampliada?<dialog ref={dialogo} className="bv-dialogo" aria-label="Galeria visual ampliada" onClose={()=>{setAmpliada(false);requestAnimationFrame(()=>ampliar.current?.focus())}}>{galeria}</dialog>:galeria
}
