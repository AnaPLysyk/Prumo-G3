import {useEffect,useState} from 'react'
import {api,cabecalho} from '../../../autenticacao/sessao'
import {moeda,modalidadesRecebimento,rotuloRecebimento,type ConfigAgendamento,type ConfigRecebimentos,type ModalidadeRecebimento,type RecebimentoConfirmado,type DestinoPix} from '../../../../sites-gerados/componentes/agendamento/agendamento'
type Atendimento={id:string;nome:string;profissionalId:string;servicoId:string;inicio:number}
type Dados={config:ConfigRecebimentos;registros:RecebimentoConfirmado[];atendimentos:Atendimento[]}
const data=(n:number)=>new Date(n).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})
const dia=(n:number)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(n)
function CamposPix({pix,mudar}:{pix:DestinoPix;mudar:(p:DestinoPix)=>void}){
 return <><label>Titular da chave Pix<input maxLength={120} value={pix.titular} onChange={e=>mudar({...pix,titular:e.target.value})}/></label><label>Chave Pix<input maxLength={254} value={pix.chave} onChange={e=>mudar({...pix,chave:e.target.value})}/></label></>
}
export default function RecebimentosAgenda({endereco,agenda}:{endereco:string;agenda:ConfigAgendamento}){
 const [dados,setDados]=useState<Dados>(),[config,setConfig]=useState<ConfigRecebimentos>(),[erro,setErro]=useState(''),[aviso,setAviso]=useState(''),[ocupado,setOcupado]=useState(false)
 const [reserva,setReserva]=useState(''),[modalidade,setModalidade]=useState<ModalidadeRecebimento>('pix'),[valor,setValor]=useState(''),[cancelar,setCancelar]=useState(''),[motivo,setMotivo]=useState(''),[filtro,setFiltro]=useState(''),[de,setDe]=useState(''),[ate,setAte]=useState('')
 const base='/agenda/'+encodeURIComponent(endereco)+'/gestao/recebimentos'
 async function chamar(path='',metodo='GET',body?:unknown){
  const r=await fetch(api(base+path),{method:metodo,headers:{...cabecalho(),...(body===undefined?{}:{'Content-Type':'application/json'})},credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{body:JSON.stringify(body)})})
  if(!r.ok)throw Error(r.status===404?'Recebimentos indisponíveis. Ative o componente em uma agenda integrada no ambiente habilitado.':r.status===400?'Revise as modalidades, chaves Pix e comissões.':r.status===409?'O registro já foi alterado. Atualize a lista.':'Não foi possível concluir a operação.')
  return r.json()
 }
 async function carregar(){const d=await chamar() as Dados;setDados(d);setConfig({...d.config,profissionais:agenda.profissionais.map(p=>d.config.profissionais.find(x=>x.id===p.id)??{id:p.id,pix:{titular:'',chave:''},comissaoBps:null})});setModalidade(m=>d.config.modalidades.includes(m)?m:d.config.modalidades[0]??'pix')}
 async function executar(fn:()=>Promise<void>){setOcupado(true);setErro('');setAviso('');try{await fn()}catch(e){setErro((e as Error).message)}finally{setOcupado(false)}}
 useEffect(()=>{if(!agenda.demonstrativo)void executar(carregar)},[endereco,agenda.demonstrativo])
 if(agenda.demonstrativo)return <section className="des-gestao"><h2>Recebimentos e comissões</h2><p>Componente ativado. A agenda deste site é demonstrativa: nenhum pagamento real é registrado. A agenda integrada deve ser validada antes do uso comercial.</p></section>
 const lista=(dados?.registros??[]).filter(r=>(!filtro||r.profissionalId===filtro)&&(!de||dia(r.confirmadoEm)>=de)&&(!ate||dia(r.confirmadoEm)<=ate))
 const ativos=lista.filter(r=>r.canceladoEm===undefined)
 const total=ativos.reduce((n,r)=>n+r.valorCentavos,0)
 const pendentes=(dados?.atendimentos??[]).filter(a=>!dados?.registros.some(r=>r.reservaId===a.id&&r.canceladoEm===undefined))
 const nomeProf=(id:string)=>agenda.profissionais.find(p=>p.id===id)?.nome??id
 const nomeServ=(id:string)=>agenda.servicos.find(s=>s.id===id)?.nome??id
 const centavos=Math.round(Number(valor)*100)
 return <section className="des-gestao recebimentos-agenda" aria-label="Recebimentos e comissões"><h2>Recebimentos e comissões</h2><p className="comercial__nota">Controle manual por atendimento concluído. Confira o extrato, a maquininha ou o dinheiro antes de confirmar. Não há integração bancária, transferência, armazenamento de dados de cartão ou cobrança pelo Prumo G3.</p>
 <button type="button" disabled={ocupado} onClick={()=>void executar(carregar)}>Atualizar recebimentos</button>
 {erro&&<p role="alert">{erro}</p>}{aviso&&<p role="status">{aviso}</p>}
 {config&&dados&&<>
 <details><summary>Configurar recebimentos</summary><form onSubmit={e=>{e.preventDefault();void executar(async()=>{await chamar('','PUT',config);await carregar();setAviso('Configurações salvas.')})}}>
 <fieldset><legend>Modalidades aceitas</legend>{modalidadesRecebimento.map(m=><label className="comercial__marcar" key={m}><input type="checkbox" checked={config.modalidades.includes(m)} onChange={e=>setConfig({...config,modalidades:e.target.checked?[...config.modalidades,m]:config.modalidades.filter(x=>x!==m)})}/>{rotuloRecebimento[m]}</label>)}</fieldset>
 <label>Recebedor<select value={config.destino} onChange={e=>setConfig({...config,destino:e.target.value==='profissional'?'profissional':'estabelecimento',diretoAutorizado:false})}><option value="estabelecimento">Estabelecimento</option><option value="profissional">Profissional independente</option></select></label>
 {config.destino==='profissional'&&<label className="comercial__marcar"><input type="checkbox" checked={config.diretoAutorizado} onChange={e=>setConfig({...config,diretoAutorizado:e.target.checked})}/> Confirmo que o recebimento direto é permitido pelo regime contratual. No regime salão-parceiro, os recebimentos devem ser centralizados pelo salão.</label>}
 {config.destino==='estabelecimento'&&config.modalidades.includes('pix')&&<CamposPix pix={config.pix} mudar={pix=>setConfig({...config,pix})}/>}
 {config.profissionais.map(p=><fieldset key={p.id}><legend>{nomeProf(p.id)}</legend><label>Comissão bruta (%) — vazio = não definida<input type="number" min={0} max={100} step=".01" value={p.comissaoBps===null?'':p.comissaoBps/100} onChange={e=>setConfig({...config,profissionais:config.profissionais.map(x=>x.id===p.id?{...x,comissaoBps:e.target.value===''?null:Math.round(Number(e.target.value)*100)}:x)})}/></label>{config.destino==='profissional'&&config.modalidades.includes('pix')&&<CamposPix pix={p.pix} mudar={pix=>setConfig({...config,profissionais:config.profissionais.map(x=>x.id===p.id?{...x,pix}:x)})}/>}</fieldset>)}
 <button disabled={ocupado} type="submit">Salvar configuração</button></form></details>
 <section className="des-bloco"><h3>Confirmar recebimento</h3><form onSubmit={e=>{e.preventDefault();if(!window.confirm('Confirma que conferiu o recebimento e o valor fora do Prumo?'))return;void executar(async()=>{await chamar('/'+encodeURIComponent(reserva)+'/confirmar','POST',{modalidade,valorCentavos:centavos});setReserva('');setValor('');await carregar();setAviso('Recebimento registrado manualmente.')})}}>
 <label>Atendimento concluído<select required value={reserva} onChange={e=>{const id=e.target.value,a=pendentes.find(x=>x.id===id),v=agenda.servicos.find(s=>s.id===a?.servicoId)?.precoCentavos;setReserva(id);setValor(v&&v>0?String(v/100):'')}}><option value="">Selecionar</option>{pendentes.map(a=><option key={a.id} value={a.id}>{a.nome} · {nomeServ(a.servicoId)} · {nomeProf(a.profissionalId)} · {data(a.inicio)}</option>)}</select></label>
 <label>Modalidade efetivamente utilizada<select value={modalidade} onChange={e=>setModalidade(e.target.value as ModalidadeRecebimento)}>{dados.config.modalidades.map(m=><option key={m} value={m}>{rotuloRecebimento[m]}</option>)}</select></label>
 <label>Valor efetivamente recebido (R$)<input required type="number" min=".01" max="100000" step=".01" value={valor} onChange={e=>setValor(e.target.value)}/></label>
 <button type="submit" disabled={ocupado||!reserva||!dados.config.modalidades.includes(modalidade)||!Number.isSafeInteger(centavos)||centavos<1||centavos>10000000}>Confirmar recebimento manual</button></form><p>{pendentes.length} atendimento(s) concluído(s) sem confirmação.</p></section>
 <section className="des-bloco"><h3>Histórico de recebimentos</h3><div className="comercial__filtros"><label>Profissional<select value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="">Todos</option>{agenda.profissionais.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label><label>De<input type="date" value={de} onChange={e=>setDe(e.target.value)}/></label><label>Até<input type="date" value={ate} onChange={e=>setAte(e.target.value)}/></label></div>
 <ul className="comercial__kpis"><li><span>Total bruto confirmado</span><strong>{moeda(total)}</strong></li>{modalidadesRecebimento.map(m=><li key={m}><span>{rotuloRecebimento[m]}</span><strong>{moeda(ativos.filter(r=>r.modalidade===m).reduce((n,r)=>n+r.valorCentavos,0))}</strong></li>)}</ul>
 <p>Comissões brutas calculadas: {moeda(ativos.reduce((n,r)=>n+(r.profissionalCentavos??0),0))}. {ativos.filter(r=>r.comissaoBps===null).length} registro(s) sem comissão definida. Não são repasses executados.</p>
 {lista.length?<div className="des-table"><table><thead><tr><th>Data / referência</th><th>Profissional</th><th>Modalidade / destino</th><th>Valor bruto</th><th>Profissional / estabelecimento</th><th>Registro</th></tr></thead><tbody>{[...lista].sort((a,b)=>b.confirmadoEm-a.confirmadoEm).map(r=><tr key={r.id}><td>{data(r.confirmadoEm)} · {r.reservaId.slice(0,8)}</td><td>{nomeProf(r.profissionalId)}</td><td>{rotuloRecebimento[r.modalidade]} · {r.destino}</td><td>{moeda(r.valorCentavos)}</td><td>{r.profissionalCentavos===null||r.estabelecimentoCentavos===null?'Não definida':moeda(r.profissionalCentavos)+' / '+moeda(r.estabelecimentoCentavos)}</td><td>{r.canceladoEm!==undefined?<span>Registro cancelado · {r.motivoCancelamento}</span>:<button type="button" disabled={ocupado} onClick={()=>{setCancelar(r.id);setMotivo('')}}>Corrigir registro</button>}<small>Confirmado por {r.confirmadoPor}{r.canceladoPor?' · Cancelado por '+r.canceladoPor:''}</small></td></tr>)}</tbody></table></div>:<p>Nenhum recebimento no período.</p>}
 {cancelar&&<form onSubmit={e=>{e.preventDefault();void executar(async()=>{await chamar('/'+encodeURIComponent(cancelar)+'/cancelar','POST',{motivo});setCancelar('');setMotivo('');await carregar();setAviso('Registro cancelado. Nenhum estorno bancário foi realizado.')})}}><label>Motivo da correção<input required maxLength={300} value={motivo} onChange={e=>setMotivo(e.target.value)}/></label><p>O histórico será mantido. Esta ação não devolve dinheiro ao cliente.</p><button disabled={ocupado||!motivo.trim()} type="submit">Cancelar registro</button><button type="button" onClick={()=>setCancelar('')}>Voltar</button></form>}</section>
 </>}
 </section>
}
