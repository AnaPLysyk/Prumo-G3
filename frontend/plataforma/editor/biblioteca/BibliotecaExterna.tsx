import {useState,useRef,useEffect} from 'react'
import {buscarRecursos,baixarRecurso,type RecursoExterno} from '../ferramentas/recursos-externos'
import TrilhoVisual from '../paineis/TrilhoVisual'
export default function BibliotecaExterna({aoImportar}:{aoImportar:(arquivo:File,recurso:RecursoExterno)=>Promise<void>}){
 const [aberta,setAberta]=useState(false),[busca,setBusca]=useState(''),[itens,setItens]=useState<RecursoExterno[]>([]),[ocupado,setOcupado]=useState(false),[aviso,setAviso]=useState('')
 const requisicao=useRef<AbortController|null>(null)
 useEffect(()=>()=>requisicao.current?.abort(),[])
 async function executar(acao:(signal:AbortSignal)=>Promise<void>){
  requisicao.current?.abort()
  const ctrl=new AbortController();requisicao.current=ctrl;setOcupado(true);setAviso('')
  const prazo=setTimeout(()=>ctrl.abort(),15000)
  try{await acao(ctrl.signal)}catch(e){setAviso(ctrl.signal.aborted?'A consulta expirou. Tente novamente.':e instanceof Error?e.message:'Recurso indisponível.')}
  finally{clearTimeout(prazo);if(requisicao.current===ctrl)setOcupado(false)}
 }
 return <section className="bv" aria-label="Recursos externos">
 <button className="bv-abrir" type="button" aria-expanded={aberta} onClick={()=>setAberta(v=>!v)}>Recursos externos <small>Wikimedia Commons</small></button>
 {aberta&&<><form className="bv-filtros" onSubmit={e=>{e.preventDefault();void executar(async signal=>{setItens([]);const r=await buscarRecursos(busca,signal);if(signal.aborted)return;setItens(r);if(!r.length)setAviso('Nenhuma imagem CC0 ou de domínio público encontrada. Tente outra palavra.')})}}>
 <input type="search" aria-label="Buscar imagens externas" value={busca} maxLength={100} onChange={e=>setBusca(e.target.value)} placeholder="Ex.: natureza, tecnologia, pizza"/>
 <button type="submit" disabled={ocupado||!busca.trim()}>Pesquisar imagens</button></form>
 <small>Somente PNG, JPEG e WebP identificados como CC0 ou domínio público. A pesquisa é enviada ao Wikimedia Commons.</small>
 <TrilhoVisual rotulo="Imagens externas" classe="bv-trilho">{itens.map(i=><div className="bv-card" key={i.id}><img src={i.url} alt={i.nome} loading="lazy" referrerPolicy="no-referrer" style={{width:'100%',height:64,objectFit:'contain'}}/><small>{i.nome}</small><small>{i.licenca}</small><a href={i.pagina} target="_blank" rel="noopener noreferrer">Fonte e licença</a><button type="button" disabled={ocupado} aria-label={'Importar '+i.nome} onClick={()=>void executar(async signal=>{const f=await baixarRecurso(i,signal);if(signal.aborted)return;await aoImportar(f,i);setAviso('Imagem importada.')})}>Importar</button></div>)}</TrilhoVisual>
 {ocupado&&<small role="status">Consultando biblioteca…</small>}{aviso&&<small role="status">{aviso}</small>}</>}
 </section>
}
