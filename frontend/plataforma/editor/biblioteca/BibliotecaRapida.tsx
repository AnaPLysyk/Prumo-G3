import TrilhoVisual from '../paineis/TrilhoVisual'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { criarComponente,idNovo,inserirComponenteNaArvore,TIPOS_QUE_ACEITAM_FILHOS,caminhoDoComponente,todosOsComponentes,LIMITE_DE_NIVEIS_DE_ELEMENTOS,LIMITE_DE_FILHOS_POR_ELEMENTO,LIMITE_DE_ELEMENTOS_POR_PAGINA, type ComponenteDoSite,type TipoDeComponente } from '../../../sites-gerados/documento-do-site/modelo-site'
import { CATEGORIAS_DE_COMPONENTES,ROTULO_COMPONENTE,SECOES_PRONTAS,montarSecaoPronta,type SecaoPronta } from './catalogo-de-componentes'
import { FormularioNovoWhatsapp } from '../paineis/PainelDeRecursos'
import type { Edicao } from '../EditorDeSite'
import MiniaturaDeComponente,{MiniaturaDeSecao} from './MiniaturaDeComponente'
import BibliotecaDeVariacoes from './BibliotecaDeVariacoes'
import BibliotecaExterna from './BibliotecaExterna'
import PainelDeColecoes from '../paineis/PainelDeColecoes'
import {importarImagem} from '../ferramentas/importar-imagem'
import { correspondeBusca, APELIDOS } from '../ferramentas/busca-do-editor'
import { buscarNoSite, type GrupoDeBusca, type ResultadoDeBusca } from '../ferramentas/busca-global'

const ROTULO_DO_GRUPO: Record<GrupoDeBusca, string> = { pagina: 'Páginas', secao: 'Seções', elemento: 'Elementos', camada: 'Camadas' }

const DESTAQUES:TipoDeComponente[]=['titulo','texto','imagem','botao','cartao','cardapio','produto','whatsapp']
const PREVIAS=Object.fromEntries(CATEGORIAS_DE_COMPONENTES.flatMap(g=>g.tipos).map(t=>[t,criarComponente(t)])) as Record<TipoDeComponente,ComponenteDoSite>
const PREVIAS_SECOES=Object.fromEntries(SECOES_PRONTAS.map(s=>[s.chave,montarSecaoPronta(s)]))
export default function BibliotecaRapida({edicao,aoConteudo,aoMovimento}:{edicao:Edicao;aoConteudo:()=>void;aoMovimento:()=>void}) {
  const [whatsapp,setWhatsapp]=useState(false)
  const [aviso,setAviso]=useState('')
  const [busca,setBusca]=useState('')
  const [categoriaAtiva,setCategoriaAtiva]=useState('__destaques')
  const consulta=busca.trim()
  const inserir=(tipo:TipoDeComponente,extra:Partial<ComponenteDoSite>={})=>{
    if(!edicao.pagina)return
    setAviso('')
    const total=edicao.pagina.secoes.flatMap(s=>todosOsComponentes(s.componentes)).length
    if(total>=LIMITE_DE_ELEMENTOS_POR_PAGINA){setAviso('Limite de elementos da página atingido.');return}
    const novo={...criarComponente(tipo),...extra}
    if(edicao.secao){
      const id=edicao.secao.id
      const recipiente=edicao.componente && TIPOS_QUE_ACEITAM_FILHOS.has(edicao.componente.tipo) ? edicao.componente : undefined
      if(!recipiente&&edicao.secao.componentes.length>=100){setAviso('Limite de elementos desta seção atingido.');return}
      if(recipiente&&(caminhoDoComponente(edicao.secao.componentes,recipiente.id).length>=LIMITE_DE_NIVEIS_DE_ELEMENTOS||(recipiente.filhos?.length??0)>=LIMITE_DE_FILHOS_POR_ELEMENTO)){setAviso('Este recipiente atingiu o limite de elementos. Selecione a seção.');return}
      edicao.atualizarSecao(id,s=>({...s,componentes:recipiente?inserirComponenteNaArvore(s.componentes,recipiente.id,recipiente.filhos?.length??0,novo):[...s.componentes,novo]}))
      ;(edicao.localizarNaPrevia??edicao.selecionar)(id,novo.id)
    }else{
      if(edicao.pagina.secoes.length>=100){setAviso('Limite de seções da página atingido.');return}
      const id=idNovo('secao')
      edicao.atualizarPagina(p=>({...p,secoes:[...p.secoes,{id,titulo:'Nova seção',visivel:true,componentes:[novo]}]}))
      ;(edicao.localizarNaPrevia??edicao.selecionar)(id,novo.id)
    }
    setWhatsapp(false)
    aoConteudo()
  }
  const inserirSecao=(pronta?:SecaoPronta,nome?:string)=>{
    if(!edicao.pagina)return
    setAviso('')
    const nova=pronta?montarSecaoPronta(pronta):{id:idNovo('secao'),titulo:nome||'Nova seção',visivel:true,componentes:nome?[{...criarComponente('titulo'),titulo:nome,exemplo:false}]:[]}
    if(edicao.pagina.secoes.length>=100||edicao.pagina.secoes.flatMap(s=>todosOsComponentes(s.componentes)).length+todosOsComponentes(nova.componentes).length>LIMITE_DE_ELEMENTOS_POR_PAGINA){setAviso('Limite de seções ou elementos da página atingido.');return}
    edicao.atualizarPagina(p=>({...p,secoes:[...p.secoes,nova]}))
    ;(edicao.localizarNaPrevia??edicao.selecionar)(nova.id,'')
    aoConteudo()
  }
  const categorias=CATEGORIAS_DE_COMPONENTES.map(c=>({...c,tipos:c.tipos.filter(t=>correspondeBusca(consulta,ROTULO_COMPONENTE[t],t,c.rotulo,APELIDOS[t]??''))})).filter(c=>c.tipos.length)
  const modelos=SECOES_PRONTAS.filter(p=>correspondeBusca(consulta,p.rotulo,p.titulo,p.chave,'seção modelo'))
  // A lupa varre o site inteiro (páginas, seções, elementos e camadas), não só a página aberta.
  const globais=buscarNoSite(edicao.site,consulta)
  const grupos:GrupoDeBusca[]=['pagina','secao','elemento','camada']
  const acoes=[
    {nome:'Estúdio de movimento',termos:'animação movimento entrada rolagem timeline cena',acao:aoMovimento},
    ...(edicao.pagina?[{nome:'Página atual',termos:'abrir ir para esta pagina',acao:()=>edicao.irPara({paginaId:edicao.pagina!.id})}]:[])
  ].filter(a=>consulta&&correspondeBusca(consulta,a.nome,a.termos))
  const totalResultados=categorias.reduce((n,c)=>n+c.tipos.length,0)+modelos.length+globais.length+acoes.length
  const irPara=(r:ResultadoDeBusca)=>{edicao.irPara(r.destino);setBusca('')}
  const card=(tipo:TipoDeComponente)=><button className="biblioteca-card-visual" type="button" key={tipo} aria-label={'Inserir '+ROTULO_COMPONENTE[tipo]} onClick={()=>tipo==='whatsapp'?setWhatsapp(v=>!v):inserir(tipo)} disabled={!edicao.pagina}><MiniaturaDeComponente c={PREVIAS[tipo]}/><span className="biblioteca-card-rotulo"><strong>{ROTULO_COMPONENTE[tipo]}</strong><i aria-hidden="true">+</i></span></button>
  const mostrarDestaques=!consulta&&categoriaAtiva==='__destaques'
  const categoriasVisiveis=categorias.filter(c=>consulta||!categoriaAtiva||c.rotulo===categoriaAtiva)

  return <section className="biblioteca-rapida" aria-label="Inserção rápida">
    <div className="biblioteca-rapida-topo"><strong>Inserir elementos</strong><button type="button" aria-label="Abrir estúdio de movimento" className="biblioteca-movimento" onClick={aoMovimento} disabled={!edicao.secao}>▷ Movimento</button></div>
    <div className="biblioteca-destino" title={edicao.componente&&TIPOS_QUE_ACEITAM_FILHOS.has(edicao.componente.tipo)?edicao.componente.titulo:edicao.secao?.titulo}><span>Em:</span> {edicao.componente&&TIPOS_QUE_ACEITAM_FILHOS.has(edicao.componente.tipo)?edicao.componente.titulo||ROTULO_COMPONENTE[edicao.componente.tipo]:edicao.secao?.titulo||"Nova seção"}</div>
    <div className="biblioteca-busca"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input id="busca-universal-editor" type="search" aria-label="Buscar ou criar no editor" placeholder="Buscar ou criar..." maxLength={100} value={busca} onChange={e=>setBusca(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setBusca('')}}/>{consulta&&<button type="button" aria-label="Limpar busca" onClick={()=>setBusca('')}>×</button>}</div>
    {consulta&&<><div className="busca-editor-resultados" role="status">{totalResultados} resultados</div>{grupos.map(g=>{const itens=globais.filter(r=>r.grupo===g);return itens.length?<section className="biblioteca-categoria" key={g} data-grupo={g}><h3>{ROTULO_DO_GRUPO[g]}</h3>{itens.map(r=><button key={r.chave} type="button" className="busca-editor-item" data-destino={r.grupo} onClick={()=>irPara(r)}><span>{r.rotulo}</span><small>{r.detalhe} ↗</small></button>)}</section>:null})}{acoes.length>0&&<section className="biblioteca-categoria"><h3>Ajustar</h3>{acoes.map(a=><button key={a.nome} type="button" className="busca-editor-item" onClick={a.acao}>{a.nome}<small>↗</small></button>)}</section>}</>}
    {edicao.componente && <button type="button" className="busca-editor-item" onClick={()=>setBusca(ROTULO_COMPONENTE[edicao.componente!.tipo])}>Buscar elementos semelhantes <small>{ROTULO_COMPONENTE[edicao.componente.tipo]}</small></button>}
    <BibliotecaDeVariacoes edicao={edicao} buscaExterna={consulta}/>
    {mostrarDestaques&&<section className="biblioteca-categoria biblioteca-destaques"><h3>Mais usados</h3><TrilhoVisual grade classe="biblioteca-grid-visual" rotulo="Elementos mais usados">{DESTAQUES.map(card)}</TrilhoVisual></section>}
    <TrilhoVisual rotulo="Categorias de elementos" classe="biblioteca-categorias-visuais">
      {['__destaques','',...CATEGORIAS_DE_COMPONENTES.map(c=>c.rotulo)].map(g=><button type="button" key={g} aria-label={'Filtrar elementos: '+(g==='__destaques'?'Destaques':g||'Todos')} aria-pressed={!consulta&&categoriaAtiva===g} onClick={()=>{setBusca('');setCategoriaAtiva(g)}}>{g==='__destaques'?'Destaques':g||'Todos'}</button>)}
    </TrilhoVisual>
    {categoriasVisiveis.map(c=><section className="biblioteca-categoria" key={c.rotulo}><h3>{c.rotulo}</h3><TrilhoVisual grade classe="biblioteca-grid-visual" rotulo={c.rotulo}>{c.tipos.map(card)}</TrilhoVisual></section>)}
    {(!consulta||modelos.length>0)&&<section className="biblioteca-categoria"><h3>Seções prontas</h3><TrilhoVisual grade classe="biblioteca-grid-visual biblioteca-grid-secoes" rotulo="Seções disponíveis">
      <button type="button" className="biblioteca-card-visual" onClick={()=>inserirSecao()} aria-label="Inserir seção vazia"><span className="mini-preview mini-vazio" aria-hidden="true">+</span><span className="biblioteca-card-rotulo"><strong>Em branco</strong><i aria-hidden="true">+</i></span></button>
      {modelos.map(p=><button className="biblioteca-card-visual" key={p.chave} type="button" aria-label={'Inserir seção '+p.rotulo} onClick={()=>inserirSecao(p)}><MiniaturaDeSecao secao={PREVIAS_SECOES[p.chave]}/><span className="biblioteca-card-rotulo"><strong>{p.rotulo}</strong><i aria-hidden="true">+</i></span></button>)}
    </TrilhoVisual></section>}
    <PainelDeColecoes edicao={edicao}/>
    <BibliotecaExterna aoImportar={async(f,r)=>{const midia=await importarImagem(f);inserir('imagem',{midia,titulo:r.nome,alt:r.nome,exemplo:false})}}/>
    {consulta&&<section className="biblioteca-categoria busca-editor-criar"><h3>Criar com este nome</h3><button type="button" className="busca-editor-item" onClick={()=>{inserirSecao(undefined,consulta);setBusca('')}}>+ Seção <small>{consulta}</small></button><button type="button" className="busca-editor-item" onClick={()=>{inserir('cartao',{titulo:consulta,exemplo:false});setBusca('')}}>+ Card <small>{consulta}</small></button></section>}
    {aviso&&<small role="status">{aviso}</small>}
    {whatsapp&&createPortal(<div className="editor-config-whatsapp" role="dialog" aria-label="Configurar WhatsApp"><FormularioNovoWhatsapp aoCancelar={()=>setWhatsapp(false)} aoAdicionar={config=>inserir('whatsapp',{whatsapp:config,exemplo:false,titulo:'WhatsApp'})}/></div>,document.querySelector('.site-editor__previa')??document.body)}
  </section>
}
