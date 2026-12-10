import { useState, type CSSProperties } from 'react'
import { todosOsComponentes, type EstiloDoSite } from '../../../sites-gerados/documento-do-site/modelo-site'
import { ROTULO_COMPONENTE } from '../biblioteca/catalogo-de-componentes'
import type { Edicao } from '../EditorDeSite'

export default function LinhaDoTempoDaSecao({edicao,aoReproduzir}:{edicao:Edicao;aoReproduzir?:()=>boolean}) {
 const [aviso,setAviso]=useState('')
 const s=edicao.secao
 if(!s)return null
 const itens=todosOsComponentes(s.componentes)
 const duracaoPadrao=s.estilo?.duracaoLocalMs??edicao.site.aparencia.duracaoDaAnimacao??600
 const faixas=itens.map(c=>({c,atraso:c.estilo?.atrasoLocalMs??0,duracao:c.estilo?.duracaoLocalMs??duracaoPadrao,entrada:c.estilo?.animacaoDeEntrada??'nenhuma',gatilho:c.estilo?.gatilhoLocal??'elemento'}))
 const total=Math.max(1000,...faixas.filter(f=>f.entrada!=='nenhuma'&&f.gatilho!=='rolagem').map(f=>f.atraso+f.duracao))
 const mudar=(id:string,estilo:Partial<EstiloDoSite>)=>{setAviso('');edicao.atualizarComponente(id,c=>({...c,estilo:{...c.estilo,...estilo}}))}
 return <details className="inspetor-cena">
  <summary>Linha do tempo da seção</summary>
  <div className="cena-topo"><span>{s.titulo||'Seção'}</span><button type="button" disabled={!aoReproduzir||edicao.site.aparencia.movimento==='nenhum'} onClick={()=>setAviso(aoReproduzir?.()?'':'Nenhuma animação temporal disponível ou movimento reduzido.')}>▷ Reproduzir cena</button></div>
  <div className="cena-regua" aria-hidden="true"><span>0</span><span>{Math.round(total/2)} ms</span><span>{total} ms</span></div>
  {faixas.length===0&&<small>Adicione elementos à seção.</small>}
  <div className="cena-faixas">
   {faixas.map(({c,atraso,duracao,entrada,gatilho})=><div className="cena-faixa" key={c.id} data-ativa={edicao.componente?.id===c.id}>
    <div className="cena-identidade"><button type="button" title={c.titulo||ROTULO_COMPONENTE[c.tipo]} onClick={()=>edicao.localizarNaPrevia?edicao.localizarNaPrevia(s.id,c.id):edicao.selecionar(s.id,c.id)}>{c.titulo||ROTULO_COMPONENTE[c.tipo]}</button><select aria-label={'Entrada de '+(c.titulo||ROTULO_COMPONENTE[c.tipo])} value={entrada} onChange={e=>mudar(c.id,{animacaoDeEntrada:e.target.value as EstiloDoSite['animacaoDeEntrada'],gatilhoLocal:'secao'})}><option value="nenhuma">Sem efeito</option><option value="suave">Suave</option><option value="deslizar">Subir</option><option value="zoom">Zoom</option><option value="esquerda">Esquerda</option><option value="direita">Direita</option><option value="perspectiva">Perspectiva 3D</option></select></div>
    {entrada!=='nenhuma'&&<><select aria-label={'Gatilho de '+(c.titulo||ROTULO_COMPONENTE[c.tipo])} value={gatilho} onChange={e=>mudar(c.id,{gatilhoLocal:e.target.value as EstiloDoSite['gatilhoLocal']})}><option value="secao">Junto da cena</option><option value="elemento">Ao aparecer</option><option value="rolagem">Progresso da rolagem</option></select>
    {gatilho==='rolagem'?<small>Progresso contínuo · 0–100%</small>:<><div className="cena-trilho" style={{'--inicio':atraso/total*100+'%','--tempo':duracao/total*100+'%'} as CSSProperties}><i/></div><div className="cena-tempos"><label>Atraso <input type="number" aria-label={'Atraso de '+(c.titulo||ROTULO_COMPONENTE[c.tipo])} min={0} max={1500} step={50} value={atraso} onChange={e=>mudar(c.id,{atrasoLocalMs:Math.min(1500,Math.max(0,Math.round(Number(e.target.value))))})}/></label><label>Duração <input type="number" aria-label={'Duração de '+(c.titulo||ROTULO_COMPONENTE[c.tipo])} min={200} max={1500} step={50} value={duracao} onChange={e=>mudar(c.id,{duracaoLocalMs:Math.min(1500,Math.max(200,Math.round(Number(e.target.value))))})}/></label></div></>}</>}
   </div>)}
  </div>
  {aviso&&<small role="status">{aviso}</small>}
 </details>
}
