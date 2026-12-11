import TrilhoVisual from './TrilhoVisual'
import { useEffect, useRef, useState } from 'react'
import type { Edicao } from '../EditorDeSite'
import { CampoDeImagem } from './PainelDeConteudo'
import PainelDaEquipe from './PainelDaEquipe'
import PainelDoPrototipo from './PainelDoPrototipo'
import { camposDoComponente,ROTULO_COMPONENTE } from '../biblioteca/catalogo-de-componentes'
import MiniaturaDeComponente from '../biblioteca/MiniaturaDeComponente'

export default function PainelDeItens({edicao,aoErrar}:{edicao:Edicao;aoErrar:(msg:string)=>void}) {
  const c=edicao.componente
  const [busca,setBusca]=useState('')
  const [adicionando,setAdicionando]=useState(false)
  const [novaImagem,setNovaImagem]=useState('')
  const painel=useRef<HTMLElement>(null)
  useEffect(()=>{if(edicao.itemIndice===undefined)return;setBusca('');const alvo=painel.current?.querySelector<HTMLDetailsElement>('[data-item-editor="'+edicao.itemIndice+'"]');if(alvo)alvo.open=true},[edicao.itemIndice])
  if(!c)return null
  const campo=camposDoComponente(c.tipo,edicao.site.tipo).find(x=>x.chave==='itens')
  if(!campo)return null
  // Equipe e Protótipo incorporado têm formulário próprio: foto, nome e função de cada pessoa (e módulos, regras e conteúdo do protótipo).
  if(c.tipo==='equipe')return <section className="editor-itens" aria-label="Itens do elemento selecionado"><PainelDaEquipe itens={c.itens} aoMudar={itens=>edicao.atualizarComponente(c.id,atual=>({...atual,exemplo:false,itens}))} aoErrar={aoErrar}/></section>
  if(c.tipo==='incorporar')return <section className="editor-itens" aria-label="Itens do elemento selecionado"><PainelDoPrototipo itens={c.itens} aoMudar={itens=>edicao.atualizarComponente(c.id,atual=>({...atual,exemplo:false,itens}))} aoErrar={aoErrar} aoAbrirAparencia={()=>edicao.abrirAjusteVisual?.(edicao.secao?.id??'',c.id,'Este elemento')}/></section>
  const fotos=campo.forma==='imagens'
  const principal=fotos&&Boolean(c.midia)
  const valores=principal?[c.midia,...c.itens]:c.itens
  const limite=principal?101:100
  const atualizar=(valoresNovos:string[])=>edicao.atualizarComponente(c.id,atual=>({...atual,exemplo:false,...(principal?{midia:valoresNovos[0]??'',itens:valoresNovos.slice(1)}:{itens:valoresNovos})}))
  function acao(i:number,op:'duplicar'|'subir'|'descer'|'excluir') {
    const lista=[...valores]
    if(op==='duplicar'){if(lista.length>=limite)return;lista.splice(i+1,0,lista[i])}
    else if(op==='excluir')lista.splice(i,1)
    else {const j=i+(op==='subir'?-1:1);if(j<0||j>=lista.length)return;[lista[i],lista[j]]=[lista[j],lista[i]]}
    atualizar(lista)
    const pos=op==='duplicar'?i+1:op==='subir'?i-1:op==='descer'?i+1:Math.min(i,lista.length-1)
    if(edicao.secao){if(lista.length)edicao.selecionarItem?.(edicao.secao.id,c!.id,principal?pos-1:pos);else edicao.selecionar(edicao.secao.id,c!.id)}
  }
  const normalizar=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  const nomeItem=(v:string,i:number)=>fotos?'Imagem '+(i+1):v.slice(0,100)||'Item '+(i+1)
  const encontrados=valores.map((v,i)=>({v,i,nome:nomeItem(v,i)})).filter(x=>normalizar(x.nome).includes(normalizar(busca))||(principal?x.i-1:x.i)===edicao.itemIndice)
  const selecionar=(i:number)=>{
    const indice=principal?i-1:i
    if(edicao.secao)edicao.selecionarItem?.(edicao.secao.id,c.id,indice)
    const alvo=painel.current?.querySelector<HTMLDetailsElement>('[data-item-editor="'+indice+'"]')
    if(alvo){alvo.open=true;alvo.scrollIntoView({block:'nearest'})}
  }
  return <section ref={painel} className="editor-produtos-cardapio editor-itens" aria-label="Itens do elemento selecionado">
    <header className="composicao-cabecalho"><span className="composicao-marca" aria-hidden="true">▥</span><div><h4>{ROTULO_COMPONENTE[c.tipo]} · {campo.rotulo}</h4><p>{valores.length} {fotos?'imagens':'itens'} · selecione para editar</p></div></header>
    {edicao.itemIndice!==undefined&&<button type="button" onClick={()=>edicao.secao&&edicao.selecionar(edicao.secao.id,c.id)}>Selecionar elemento inteiro</button>}
    {c.colecaoId&&<p className="dica">Coleção vinculada: {edicao.site.colecoes?.find(f=>f.id===c.colecaoId)?.nome??'Coleção dinâmica'}. Alterar os registros aqui também atualiza os outros elementos vinculados.</p>}
    <>
      <label className="campo">Buscar itens<input type="search" value={busca} onChange={e=>setBusca(e.target.value)} /></label>
      {campo.dica&&<small>{campo.dica}</small>}
      <TrilhoVisual grade classe="editor-galeria-produtos editor-galeria-itens" rotulo="Galeria visual de itens">
        {encontrados.map(({v,i,nome})=><div key={i} className="editor-galeria-produto" data-item-miniatura={principal?i-1:i} data-selecionado={(principal?i-1:i)===edicao.itemIndice}>
          <button type="button" className="editor-galeria-produto__selecionar" aria-label={'Editar item na galeria: '+nome} onClick={()=>selecionar(i)}>
            <MiniaturaDeComponente c={{...c,tipo:fotos?'imagem':'texto',midia:fotos?v:'',titulo:nome,texto:fotos?'':v,itens:[]}}/>
            <strong>{nome}</strong>
          </button>
          <div className="editor-galeria-produto__acoes">
            <button type="button" aria-label={'Duplicar item na galeria: '+nome} disabled={valores.length>=limite} onClick={()=>acao(i,'duplicar')}>Duplicar</button>
            <button type="button" aria-label={'Mover item antes na galeria: '+nome} disabled={i===0} onClick={()=>acao(i,'subir')}>↑</button>
            <button type="button" aria-label={'Mover item depois na galeria: '+nome} disabled={i===valores.length-1} onClick={()=>acao(i,'descer')}>↓</button>
          </div>
        </div>)}
      </TrilhoVisual>
      {encontrados.filter(x=>(principal?x.i-1:x.i)===edicao.itemIndice).map(({v,i,nome})=>{return <details key={i} className="detalhes" open data-item-editor={principal?i-1:i}>
        <summary>{nome}</summary>
        <button type="button" onClick={()=>edicao.secao&&edicao.selecionarItem?.(edicao.secao.id,c.id,principal?i-1:i)}>Selecionar item</button>
        {fotos?<CampoDeImagem rotulo={'Imagem '+(i+1)} valor={v} aoErrar={aoErrar} aoMudar={valor=>atualizar(valores.map((x,j)=>i===j?valor:x))}/>:<label className="campo">Conteúdo do item<textarea value={v} maxLength={c.colecaoId?500:10000} onChange={e=>atualizar(valores.map((x,j)=>i===j?e.target.value:x))}/></label>}
        <div className="editor-itens-acoes">
          <button type="button" disabled={valores.length>=limite} onClick={()=>acao(i,'duplicar')}>Duplicar item</button>
          <button type="button" disabled={i===0} onClick={()=>acao(i,'subir')}>Subir item</button>
          <button type="button" disabled={i===valores.length-1} onClick={()=>acao(i,'descer')}>Descer item</button>
          <button type="button" onClick={()=>acao(i,'excluir')}>Excluir item</button>
        </div>
      </details>})}
      {fotos?<><button type="button" className="composicao-acao" disabled={valores.length>=limite} aria-expanded={adicionando} onClick={()=>setAdicionando(v=>!v)}>+ Adicionar imagem</button>{adicionando&&<div className="conteudo-ajuste"><CampoDeImagem rotulo="Nova imagem" valor={novaImagem} aoMudar={setNovaImagem} aoErrar={aoErrar}/><button type="button" disabled={!novaImagem.trim()||valores.length>=limite} onClick={()=>{atualizar([...valores,novaImagem.trim()]);setNovaImagem('');setAdicionando(false);if(edicao.secao)edicao.selecionarItem?.(edicao.secao.id,c.id,principal?valores.length-1:valores.length)}}>Incluir imagem</button></div>}</>:<button type="button" disabled={valores.length>=limite} onClick={()=>{atualizar([...valores,'Novo item']);if(edicao.secao)edicao.selecionarItem?.(edicao.secao.id,c.id,valores.length)}}>Adicionar item</button>}
    </>
  </section>
}
