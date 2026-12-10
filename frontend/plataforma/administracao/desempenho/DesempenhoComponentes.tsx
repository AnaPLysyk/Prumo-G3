import {useState} from 'react'
import {rotulosDeEvento,type AcaoMonitorada,type ComponenteMonitorado,type MedicaoComponente} from '../../../../backend/sites-gerados/monitoramento/contrato-monitoramento'
import {GraficoInteracoes} from './GraficosDeDesempenho'

export default function DesempenhoComponentes({componentes,medicoes}:{componentes:ComponenteMonitorado[];medicoes:MedicaoComponente[]}){
 const [filtro,setFiltro]=useState(''),[busca,setBusca]=useState('')
 const acoes=[...new Set(componentes.flatMap(c=>c.acoes))]
 const acao=(acoes.includes(filtro as AcaoMonitorada)?filtro:acoes[0]) as AcaoMonitorada|undefined
 const resumo=(c:ComponenteMonitorado,a:AcaoMonitorada)=>medicoes.find(m=>m.paginaId===c.paginaId&&m.componenteId===c.id&&m.acao===a)
 const selecionados=componentes.filter(c=>[c.nome,c.tipo,c.paginaNome].join(' ').toLowerCase().includes(busca.toLowerCase()))
 const grupos=selecionados.filter(c=>acao&&c.acoes.includes(acao)).map(c=>{const m=resumo(c,acao!);return {rotulo:c.nome+' · '+c.paginaId,quantidade:acao==='video_tempo'?Math.round((m?.duracaoMs??0)/1000):m?.quantidade??0}}).sort((a,b)=>b.quantidade-a.quantidade)
 return <>
 <div className="des-heading"><h2>Desempenho dos componentes</h2><input type="search" aria-label="Buscar componente" placeholder="Buscar componente" value={busca} onChange={e=>setBusca(e.target.value)}/></div>
 <p className="comercial__nota">Somente recursos monitoráveis na versão publicada. Exibições não são cliques; os eventos do navegador são estimativas.</p>
 {acao&&<section className="des-bloco"><header><h2 className="comercial__secao">Comparar componentes</h2><label>Indicador <select aria-label="Indicador dos componentes" value={acao} onChange={e=>setFiltro(e.target.value)}>{acoes.map(a=><option key={a} value={a}>{rotulosDeEvento[a]}</option>)}</select></label></header><GraficoInteracoes grupos={grupos} rotulo={rotulosDeEvento[acao]} unidade={acao==='video_tempo'?'s':'eventos'}/></section>}
 <div className="des-table"><table><thead><tr><th>Componente</th><th>Página</th><th>Indicador</th><th>Resultado</th></tr></thead><tbody>{selecionados.flatMap(c=>c.acoes.map(a=>{const m=resumo(c,a);return <tr key={JSON.stringify([c.paginaId,c.id,a])}><td>{c.nome}</td><td>{c.paginaNome}</td><td>{rotulosDeEvento[a]}</td><td>{a==='video_tempo'?Math.round((m?.duracaoMs??0)/1000).toLocaleString('pt-BR')+' s':(m?.quantidade??0).toLocaleString('pt-BR')}</td></tr>}))}</tbody></table></div>
 {!selecionados.length&&<p className="comercial__nota">Nenhum componente correspondente.</p>}
 </>
}
