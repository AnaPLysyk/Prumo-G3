import {useState,type ReactNode} from 'react'
import type {Edicao} from '../EditorDeSite'
import type {ComponenteDoSite} from '../../../sites-gerados/documento-do-site/modelo-site'
import {ROTULO_COMPONENTE,SIMBOLO_COMPONENTE} from '../biblioteca/catalogo-de-componentes'
import {correspondeBusca} from '../ferramentas/busca-do-editor'
import MiniaturaDeComponente from '../biblioteca/MiniaturaDeComponente'

export default function PainelDeCamadas({edicao,aoBloquear}:{edicao:Edicao;aoBloquear:(id:string)=>void}){
 const [aberto,setAberto]=useState(false)
 const [busca,setBusca]=useState('')
 const [ramos,setRamos]=useState<Record<string,boolean>>({})
 const [miniaturas,setMiniaturas]=useState(false)
 const consulta=busca.trim()
 const temSelecao=(c:ComponenteDoSite):boolean=>c.id===edicao.componente?.id||Boolean(c.filhos?.some(temSelecao))
 const expandido=(id:string,padrao:boolean)=>Boolean(consulta)|| (ramos[id]??padrao)
 const expandir=(id:string,nome:string,estado:boolean,quantidade:number)=><button type="button" className="camadas-expandir" aria-label={(estado?'Recolher ':'Expandir ')+nome} aria-expanded={estado} disabled={Boolean(consulta)} onClick={()=>setRamos(a=>({...a,[id]:!estado}))}><span aria-hidden="true">{estado?'⌄':'›'}</span><small aria-hidden="true">{quantidade}</small></button>
 const rotulo=(nome:string,tipo?:string,simbolo?:ReactNode)=><><span className="camadas-icone" aria-hidden="true">{simbolo??'◇'}</span><span className="camadas-texto"><span>{nome}</span>{tipo&&<small>{tipo}</small>}</span></>
 const ajuste=(nome:string,sid:string,cid:string,rotuloDoPainel:string,bloqueado=false)=><li key={'ajuste:'+nome} className="camadas-subparte"><button type="button" className="camadas-alvo" aria-label={nome+' Ajuste visual'} disabled={bloqueado} onClick={()=>edicao.abrirAjusteVisual?.(sid,cid,rotuloDoPainel)}>{rotulo(nome,'Ajuste visual',nome.includes('Anima')?'↝':nome.includes('Cursor')?'⌖':'▤')}</button></li>
 const camada=(nome:string,sid:string,tipo:'fundo'|'particulas')=><li key={tipo} className="camadas-subparte"><button type="button" className="camadas-alvo" onClick={()=>edicao.irPara({paginaId:edicao.pagina?.id??'',secaoId:sid||undefined,camada:tipo})}>{rotulo(nome,'Camada visual',tipo==='fundo'?'▧':'✦')}</button></li>
 function elemento(c:ComponenteDoSite,sid:string,herdado=false):ReactNode{
  const bloqueado=herdado||c.bloqueadoEdicao===true
  const nome=c.titulo||c.texto?.slice(0,50)||ROTULO_COMPONENTE[c.tipo]
  const produtos=(c.cardapio?.produtos??[]).filter(p=>correspondeBusca(busca,p.nome,p.tamanho,p.descricao,'produto copo cardápio')).map(p=><li key={p.id}><button type="button" className="camadas-alvo" aria-pressed={edicao.componente?.id===c.id&&edicao.produtoId===p.id} disabled={bloqueado} onClick={()=>edicao.selecionarProduto?.(sid,c.id,p.id)}>{rotulo(p.nome+' '+p.tamanho,'Produto do cardápio',miniaturas?<MiniaturaDeComponente c={{...c,tipo:'imagem',midia:p.imagem}} compacta/>:'▣')}</button></li>)
  const fotos=['galeria','carrossel'].includes(c.tipo)
  const itens=[...(fotos&&c.midia?[{valor:c.midia,indice:-1}]:[]),...c.itens.map((valor,indice)=>({valor,indice}))].filter(x=>correspondeBusca(busca,fotos?'Imagem '+(x.indice+(c.midia?2:1)):x.valor)).map(x=><li key={'item:'+x.indice}><button type="button" className="camadas-alvo" disabled={bloqueado} aria-pressed={edicao.componente?.id===c.id&&edicao.itemIndice===x.indice} onClick={()=>edicao.selecionarItem?.(sid,c.id,x.indice)}>{rotulo(fotos?'Imagem '+(x.indice+(c.midia?2:1)):x.valor.slice(0,60)||'Item vazio','Item',fotos&&miniaturas?<MiniaturaDeComponente c={{...c,tipo:'imagem',midia:x.valor}} compacta/>:'·')}</button></li>)
  const partes=c.tipo==='fluxo'?(c.fluxo?.modo==='cascata'?[['origem',c.fluxo?.imagemMao===undefined?'Imagem de origem (mão e copo)':'Copo e líquido de origem'],...(c.fluxo?.imagemMao!==undefined?[['mao','Mão independente']]:[]),['textura','Textura do líquido'],['contorno','Contorno do líquido'],['interno','Movimento interno'],['gotas','Gotas e respingos'],['velocidade','Velocidade da animação']]:[['origem','Mídia de origem'],['velocidade','Velocidade da animação'],['midia','Posição e aparência']]):c.tipo==='cena-3d'?[['3d-geometria','Geometria 3D'],['3d-material','Material 3D'],['3d-camera','Iluminação e câmera'],['3d-movimento','Movimento e interação'],...Array.from({length:Math.min(5,Math.max(1,c.cena3d?.quantidade??1))},(_,i)=>['3d-objeto-'+i,'Objeto 3D '+(i+1)])]:[]
  const subcamadas=partes.filter(([,nome])=>correspondeBusca(busca,nome)).map(([parte,nome])=><li key={parte} className="camadas-subparte"><button type="button" className="camadas-alvo" aria-label={nome+' Parte da composição'} disabled={bloqueado} aria-pressed={edicao.componente?.id===c.id&&edicao.parteFluxo===parte} onClick={()=>edicao.selecionarParteFluxo?.(sid,c.id,parte)}>{rotulo(nome,'Parte da composição',parte==='origem'||parte==='mao'||parte==='textura'?<MiniaturaDeComponente c={{...c,tipo:'imagem',midia:parte==='mao'?c.fluxo?.imagemMao??'':parte==='textura'?c.fluxo?.texturaLiquido??'':c.midia}} compacta/>:parte.startsWith('3d-objeto')?'⬡':parte==='gotas'?'♧':parte==='velocidade'?'◷':parte.includes('movimento')||parte==='interno'?'↝':'◇')}</button></li>)
  const filhos=[...(c.filhos??[]).map(f=>elemento(f,sid,bloqueado)).filter(Boolean),...produtos,...itens,...subcamadas,...(correspondeBusca(busca,'Animação do elemento')?[ajuste('Animação do elemento',sid,c.id,'Movimento',bloqueado)]:[])]
  if(!correspondeBusca(busca,nome,ROTULO_COMPONENTE[c.tipo])&&!filhos.length)return null
  const id='elemento:'+c.id,estado=expandido(id,temSelecao(c))
  return <li key={c.id} data-camada-cid={c.id}><div className="camadas-linha">
   {filhos.length?expandir(id,nome,estado,filhos.length):<span className="camadas-espaco" aria-hidden="true"/>}
   <button type="button" className="camadas-alvo" aria-pressed={edicao.componente?.id===c.id&&!edicao.produtoId&&edicao.itemIndice===undefined&&!edicao.parteFluxo} onClick={()=>{edicao.localizarNaPrevia?.(sid,c.id);if(filhos.length)setRamos(a=>({...a,[id]:true}))}}>{rotulo(nome,ROTULO_COMPONENTE[c.tipo],miniaturas?<MiniaturaDeComponente c={c} compacta/>:SIMBOLO_COMPONENTE[c.tipo])}</button>
   <button className="camadas-bloqueio" type="button" disabled={herdado} aria-label={(c.bloqueadoEdicao?'Desbloquear ':'Bloquear ')+nome} aria-pressed={bloqueado} title={herdado?'Bloqueado pelo elemento pai':bloqueado?'Desbloquear elemento':'Bloquear elemento'} onClick={()=>aoBloquear(c.id)}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d={bloqueado?'M8 10V6a4 4 0 0 1 8 0v4':'M8 10V6a4 4 0 0 1 8 0'}/></svg></button>
  </div>{filhos.length>0&&estado&&<ul>{filhos}</ul>}</li>
 }
 return <section className="editor-arvore-camadas" aria-label="Painel de camadas">
  <button type="button" className="camadas-abrir" aria-expanded={aberto} onClick={()=>setAberto(v=>!v)}>Camadas da página <span aria-hidden="true">{aberto?'−':'+'}</span></button>
  {aberto&&<><div className="camadas-ferramentas"><input type="search" placeholder="Buscar camada…" aria-label="Buscar camada" value={busca} onChange={e=>setBusca(e.target.value)}/><button type="button" aria-label="Mostrar miniaturas das camadas" aria-pressed={miniaturas} title="Alternar miniaturas" onClick={()=>setMiniaturas(v=>!v)}>▧</button></div>
  <ul className="camadas-arvore"><li className="camadas-grupo-titulo" aria-hidden="true">Site · aparência global</li><li><button type="button" className="camadas-alvo" onClick={()=>edicao.irPara({paginaId:edicao.pagina?.id??'',camada:'fundo'})}>{rotulo('Fundo do site',undefined,'▧')}</button></li>
  <li><button type="button" className="camadas-alvo" onClick={()=>edicao.irPara({paginaId:edicao.pagina?.id??'',camada:'particulas'})}>{rotulo('Partículas do site',undefined,'✦')}</button></li>
  {correspondeBusca(busca,'Cabeçalho')&&ajuste('Cabeçalho','','','Cabeçalho')}
  {correspondeBusca(busca,'Rodapé')&&ajuste('Rodapé','','','Rodapé')}
  {correspondeBusca(busca,'Cursor e interação')&&ajuste('Cursor e interação','','','Cursor e interação')}
  {correspondeBusca(busca,'Animações do site')&&ajuste('Animações do site','','','Movimento')}
  <li className="camadas-grupo-titulo" aria-hidden="true">Página · estrutura e elementos</li>
  {edicao.pagina?.secoes.map(s=>{const filhos=[...(correspondeBusca(busca,'Fundo da seção')?[camada('Fundo da seção',s.id,'fundo')]:[]),...(correspondeBusca(busca,'Partículas da seção')?[camada('Partículas da seção',s.id,'particulas')]:[]),...(correspondeBusca(busca,'Animação da seção')?[ajuste('Animação da seção',s.id,'','Movimento')]:[]),...s.componentes.map(c=>elemento(c,s.id)).filter(Boolean)];if(consulta&&!filhos.length&&!correspondeBusca(busca,s.titulo))return null;const nome=s.titulo||'Seção',id='secao:'+s.id,estado=expandido(id,true);return <li className="camadas-secao" key={s.id}><div className="camadas-linha">{expandir(id,nome,estado,filhos.length)}<button type="button" className="camadas-alvo" aria-pressed={edicao.secao?.id===s.id&&!edicao.componente} onClick={()=>edicao.localizarNaPrevia?.(s.id,'')}>{rotulo(nome+(!s.visivel?' (oculta)':''),undefined,'▤')}</button></div>{estado&&<ul>{filhos}</ul>}</li>})}</ul></>}
 </section>
}
