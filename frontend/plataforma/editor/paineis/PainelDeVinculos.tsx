import { useState } from 'react'
import { contarVinculos, criarCopiaVinculada, desvincularComponente, podeVincular } from '../../../sites-gerados/documento-do-site/componentes-vinculados'
import type { Edicao } from '../EditorDeSite'
export default function PainelDeVinculos({edicao}:{edicao:Edicao}){
 const [destino,setDestino]=useState('')
 const [aviso,setAviso]=useState('')
 const {site,componente:c}=edicao
 if(!c||!podeVincular(c))return null
 const destinos=site.paginas.flatMap(p=>p.secoes.map(s=>({p,s})))
 const escolhido=destinos.find(({p,s})=>p.id+'|'+s.id===destino)??destinos.find(({p,s})=>p.id===edicao.pagina?.id&&s.id===edicao.secao?.id)
 const quantidade=contarVinculos(site,c)
 return <details className="inspetor-cena"><summary>Componente reutilizável {quantidade>0&&'· '+quantidade+' vinculados'}</summary>
 <div className="cena-gatilho"><label htmlFor="vinculo-destino">Inserir cópia vinculada em</label><select id="vinculo-destino" value={escolhido?escolhido.p.id+'|'+escolhido.s.id:''} onChange={e=>setDestino(e.target.value)}>{destinos.map(({p,s})=><option key={p.id+'|'+s.id} value={p.id+'|'+s.id}>{p.titulo} / {s.titulo||'Seção'}</option>)}</select></div>
 <button className="inspetor-reset" type="button" disabled={!escolhido} onClick={()=>{if(!escolhido)return;const resultado=criarCopiaVinculada(site,c.id,escolhido.p.id,escolhido.s.id);if(!resultado){setAviso('Limite de elementos atingido.');return}edicao.atualizarSite(()=>resultado.site);setAviso('Cópia vinculada inserida.')}}>+ Inserir cópia vinculada</button>
 {quantidade>0&&<button className="inspetor-reset" type="button" onClick={()=>{edicao.atualizarSite(atual=>desvincularComponente(atual,c.id));setAviso('Elemento independente.')}}>Desvincular este elemento</button>}
 <small>Conteúdo e acabamento sincronizados neste site. Posição, dimensões de layout e entrada independentes.</small>
 {aviso&&<small role="status">{aviso}</small>}
 </details>
}
