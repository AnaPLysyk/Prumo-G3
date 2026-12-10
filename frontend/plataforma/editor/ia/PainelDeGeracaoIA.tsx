import {useState,useRef,useEffect} from 'react'
import type {Edicao} from '../EditorDeSite'
import {api,cabecalho,mensagemDeErro} from '../../autenticacao/sessao'
import {validarPlanoGerado,type ModoGeracao,type PlanoGerado} from './contrato-geracao-ia'
import {aplicarPlanoGerado} from './geracao-de-layout'
export default function PainelDeGeracaoIA({edicao,aoInserir}:{edicao:Edicao;aoInserir?:()=>void}){
 const [aberto,abrir]=useState(false),[modo,setModo]=useState<ModoGeracao>('componente'),[pedido,setPedido]=useState(''),[ocupado,setOcupado]=useState(false),[aviso,setAviso]=useState(''),[plano,setPlano]=useState<PlanoGerado|null>(null),[paleta,setPaleta]=useState(false)
 const [cota,setCota]=useState<{disponivel:boolean;limite:number;usadas:number;restantes:number}|null>(null)
 async function consultarCota(){
  try{const r=await fetch(api('/editor/geracao-ia'),{headers:cabecalho()});setCota(r.ok?await r.json():null)}catch{setCota(null)}
 }
 useEffect(()=>{if(aberto)void consultarCota()},[aberto])
 const requisicao=useRef<AbortController|null>(null)
 useEffect(()=>()=>requisicao.current?.abort(),[])
 async function gerar(){
  setOcupado(true);setAviso('');setPlano(null)
  const ctrl=new AbortController();requisicao.current=ctrl
  const timer=setTimeout(()=>ctrl.abort(),35000)
  try{
   const r=await fetch(api('/editor/geracao-ia'),{method:'POST',headers:{...cabecalho(),'Content-Type':'application/json'},body:JSON.stringify({modo,pedido:pedido.trim()}),signal:ctrl.signal})
   if(!r.ok)throw new Error(await mensagemDeErro(r))
   const p:unknown=await r.json()
   if(!validarPlanoGerado(p,modo))throw new Error('A proposta recebida é inválida.')
   setPlano(p)
  }catch(e){setAviso(e instanceof Error&&e.name!=='AbortError'?e.message:'Geração interrompida. Nenhum conteúdo alterado.')}
  finally{clearTimeout(timer);setOcupado(false);void consultarCota()}
 }
 function inserir(){
  if(!plano)return
  const r=aplicarPlanoGerado(edicao.site,plano,modo,edicao.pagina?.id??'',edicao.secao?.id,paleta)
  if('erro'in r){setAviso(r.erro);return}
  edicao.atualizarSite(()=>r.site)
  edicao.definirPaginaId(r.paginaId);edicao.selecionar(r.secaoId,r.componenteId)
  setPlano(null);setAviso('Proposta inserida no rascunho. Revise e salve quando desejar.');aoInserir?.()
 }
 return <section className="biblioteca-categoria" aria-label="Criação por IA">
 <button type="button" className="busca-editor-item" aria-expanded={aberto} onClick={()=>abrir(!aberto)}>✦ Criar com IA <small>Piloto</small></button>
 {aberto&&<div style={{display:'grid',gap:8}}>
 <p role="status">{cota?.disponivel?cota.restantes+' de '+cota.limite+' tentativas restantes no mês (UTC).':cota?'IA não disponível para sua conta neste ambiente.':'Consultando disponibilidade de IA.'}</p>
 <small>Somente a descrição digitada será enviada ao provedor. Não inclua dados confidenciais. A criação gera uma proposta; não publica nada.</small>
 <label>Tipo de criação<select value={modo} disabled={ocupado} onChange={e=>{setModo(e.target.value as ModoGeracao);setPlano(null);setAviso('')}}><option value="componente">Componente</option><option value="site">Site / páginas</option></select></label>
 <label>Descreva sua criação<textarea rows={4} maxLength={2000} value={pedido} disabled={ocupado} onChange={e=>{setPedido(e.target.value);setPlano(null)}} placeholder="Ex.: página de serviços de desenvolvimento de software"/></label>
 <button type="button" onClick={gerar} disabled={ocupado||!cota?.disponivel||cota.restantes<=0||pedido.trim().length<10}>{ocupado?'Gerando proposta…':'Gerar proposta'}</button>
 {plano&&<div style={{display:'grid',gap:6,maxHeight:300,overflow:'auto'}}>
 <strong>{plano.titulo}</strong>
 {plano.paginas.map((p,i)=><div key={i}><strong>{p.titulo}</strong>{p.secoes.map((s,j)=><div key={j}><small>{s.titulo}</small>{s.elementos.map((e,k)=><div key={k}><b>{e.titulo||e.tipo}</b><p>{e.texto}</p>{e.itens.length>0&&<small>{e.itens.join(' · ')}</small>}</div>)}</div>)}</div>)}
 {modo==='site'&&<label><input type="checkbox" checked={paleta} onChange={e=>setPaleta(e.target.checked)}/> Aplicar também a paleta proposta ao site inteiro</label>}
 <small>Páginas existentes serão preservadas. Apenas uma página inicial completamente vazia pode ser preenchida.</small>
 <button type="button" onClick={inserir}>Inserir proposta</button><button type="button" onClick={()=>setPlano(null)}>Descartar proposta</button></div>}
 {aviso&&<p role="status">{aviso}</p>}
 </div>}
 </section>
}
