import {useState,useEffect,useRef} from 'react'
import {diaLocal,horariosDisponiveis,moeda,precoDoServico,mensagemReserva,linkWhatsapp,type ConfigAgendamento,type ReservaDemo} from './agendamento'
import EncaixeDemo from './EncaixeDemo'
import './agenda-demo.css'
const status=(r:ReservaDemo)=>r.status==='solicitado'?'Aguardando confirmação':r.status==='confirmado'?'Confirmado':'Cancelado'
const formato=(d:string)=>d.split('-').reverse().join('/')
const dias=(inicio:string)=>Array.from({length:7},(_,i)=>{const d=new Date(inicio+'T12:00:00-03:00');d.setUTCDate(d.getUTCDate()+i);return {iso:diaLocal(d),semana:new Intl.DateTimeFormat('pt-BR',{weekday:'short',timeZone:'America/Sao_Paulo'}).format(d),numero:d.getUTCDate(),dia:d.getUTCDay()}})
export default function AgendaDemo({config:c,id,edicao}:{config:ConfigAgendamento;id:string;edicao:boolean}){
 const chave='g3-agenda-demo:'+id
 const ler=():ReservaDemo[]=>{try{const x=JSON.parse(localStorage.getItem(chave)||'[]');return Array.isArray(x)?x:[]}catch{return []}}
 const [reservas,setReservas]=useState<ReservaDemo[]>(()=>edicao?[]:ler())
 const recente=reservas.at(-1)
 const [servico,setServico]=useState(()=>c.servicos.some(x=>x.id===recente?.servico)?recente!.servico:c.servicos[0]?.id??'')
 const [profissional,setProfissional]=useState(()=>c.profissionais.some(x=>x.id===recente?.profissional)?recente!.profissional:c.profissionais[0]?.id??'')
 const [data,setData]=useState(()=>recente&&recente.data>=diaLocal()?recente.data:diaLocal())
 const [hora,setHora]=useState('')
 const [nome,setNome]=useState('')
 const [aviso,setAviso]=useState('')
 const [ultima,setUltima]=useState(()=>edicao?'':ler().at(-1)?.id??'')
 const [reagendar,setReagendar]=useState('')
 const [gestao,setGestao]=useState(false)
 const [etapa,setEtapa]=useState(()=>recente&&!edicao?4:1)
 const etapaRef=useRef<HTMLDivElement>(null)
 const etapaAnterior=useRef(etapa)
 useEffect(()=>{
  if(etapaAnterior.current===etapa||edicao)return
  etapaAnterior.current=etapa
  const el=etapaRef.current
  if(!el)return
  const w=el.ownerDocument.defaultView
  if(!w)return
  const frame=w.requestAnimationFrame(()=>el.scrollIntoView({block:'start',behavior:'instant'}))
  return()=>w.cancelAnimationFrame(frame)
 },[etapa,edicao])
 useEffect(()=>{if(edicao)return;const atualizar=()=>setReservas(ler());window.addEventListener('storage',atualizar);return()=>window.removeEventListener('storage',atualizar)},[chave,edicao])
 useEffect(()=>{if(edicao)return;const escolher=(e:Event)=>{const id=(e as CustomEvent<{id?:string}>).detail?.id;if(id&&c.profissionais.some(x=>x.id===id)){setProfissional(id);setHora('');setEtapa(1)}};window.addEventListener('prumo-escolher-profissional',escolher);return()=>window.removeEventListener('prumo-escolher-profissional',escolher)},[c.profissionais,edicao])
 const horarios=horariosDisponiveis(c,data,profissional,servico,reservas.filter(r=>r.id!==reagendar))
 const s=c.servicos.find(x=>x.id===servico),p=c.profissionais.find(x=>x.id===profissional)
 const salvar=(r:ReservaDemo[])=>{try{localStorage.setItem(chave,JSON.stringify(r));setReservas(r);return true}catch{setAviso('Não foi possível guardar a simulação neste navegador.');return false}}
 const alterar=(id:string,estado:ReservaDemo['status'])=>{const atual=ler();if(salvar(atual.map(r=>r.id===id?{...r,status:estado,canceladoEm:estado==='cancelado'?Date.now():undefined}:r)))setAviso(estado==='confirmado'?'Horário confirmado na demonstração.':'Horário cancelado. A vaga voltou à agenda de demonstração.')}
 const r=reservas.find(x=>x.id===ultima),whatsapp=r?linkWhatsapp(c,r):undefined
 const ir=(n:number)=>{setEtapa(n);setAviso('')}
 const escolherData=(v:string)=>{setData(v);setHora('')}
 const voltar=()=>ir(Math.max(1,etapa-1))
 const novo=()=>{setReagendar('');setHora('');setNome('');ir(1)}
 if(edicao)return <div className="agenda-demo"><div className="agenda-passos">{['Serviço','Data e hora','Confirmação'].map((t,i)=><span key={t}><b>0{i+1}</b>{t}</span>)}</div><div className="agenda-servicos">{c.servicos.map(s=><div key={s.id}><strong>{s.nome}</strong><span>{precoDoServico(s.precoCentavos)} · {s.duracao} min</span></div>)}</div><p>Selecione o elemento para configurar serviços, profissionais, dias, horários e WhatsApp em Conteúdo.</p></div>
 return <div className="agenda-demo">
 <div className="agenda-topo"><span>RESERVA ONLINE</span><small>Ambiente demonstrativo</small></div>
 <nav className="agenda-passos" aria-label="Etapas do agendamento">{['Serviço','Data e hora','Confirmação'].map((t,i)=><button type="button" key={t} disabled={etapa===4||i+1>etapa} aria-current={etapa===i+1?'step':undefined} onClick={()=>ir(i+1)}><b>{etapa>i+1?'✓':'0'+(i+1)}</b><span>{t}</span></button>)}</nav>
 <div className="agenda-layout">
 <div className="agenda-etapa" ref={etapaRef} key={etapa}>
 {etapa===1&&<><h4>Qual será o seu próximo estilo?</h4><p>Escolha um serviço e o profissional.</p><div className="agenda-servicos" role="group" aria-label="Escolha o serviço">{c.servicos.map((s,i)=><button key={s.id} type="button" aria-pressed={servico===s.id} onClick={()=>{setServico(s.id);setHora('')}}><span className="agenda-indice">0{i+1}</span><strong>{s.nome}</strong><span>{s.duracao} min</span><b>{precoDoServico(s.precoCentavos)}</b></button>)}</div><label>Profissional<select value={profissional} onChange={e=>{setProfissional(e.target.value);setHora('')}}>{c.profissionais.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label><button className="agenda-acao" type="button" disabled={!s||!p} onClick={()=>ir(2)}>Escolher horário <span aria-hidden="true">→</span></button></>}
 {etapa===2&&<><h4>Encontre seu momento.</h4><div className="agenda-dias" role="group" aria-label="Próximos sete dias">{dias(diaLocal()).map(d=><button key={d.iso} type="button" aria-pressed={data===d.iso} disabled={!c.dias.includes(d.dia)} onClick={()=>escolherData(d.iso)}><span>{d.semana}</span><b>{d.numero}</b></button>)}</div><label className="agenda-data">Outra data<input type="date" aria-label="Data" min={diaLocal()} value={data} onChange={e=>escolherData(e.target.value)}/></label>
 {['Manhã','Tarde'].map((periodo,i)=>{const hs=horarios.filter(h=>i===0?h.hora<'12:00':h.hora>='12:00');return hs.length>0&&<div key={periodo}><h5>{periodo}</h5><div className="agenda-horas" role="group" aria-label={'Horários disponíveis — '+periodo}>{hs.map(h=><button type="button" key={h.hora} disabled={!h.disponivel} aria-pressed={hora===h.hora} onClick={()=>setHora(h.hora)}>{h.hora}</button>)}</div></div>})}
 {!horarios.some(h=>h.disponivel)&&<p>Não há horários disponíveis. Escolha outra data ou profissional, ou solicite um encaixe para hoje.</p>}<div className="agenda-acoes"><button type="button" onClick={voltar}>Voltar</button><button type="button" className="agenda-acao" disabled={!hora||!horarios.some(h=>h.hora===hora&&h.disponivel)} onClick={()=>ir(3)}>Continuar →</button></div></>}
 {etapa===3&&<><h4>Quase pronto.</h4><p>Revise os dados e confirme a solicitação de exemplo.</p><form onSubmit={e=>{e.preventDefault();const atual=ler();if(!s||!nome.trim()||!horariosDisponiveis(c,data,profissional,servico,atual.filter(r=>r.id!==reagendar)).some(h=>h.hora===hora&&h.disponivel)){setAviso('Escolha um horário disponível e informe seu nome.');setEtapa(2);return}const item:ReservaDemo={id:reagendar||crypto.randomUUID(),data,horario:hora,profissional,servico,duracao:s.duracao,status:'solicitado',nome:nome.trim()};if(salvar([...atual.filter(x=>x.id!==item.id),item])){setUltima(item.id);setHora('');setAviso(reagendar?'Reagendamento registrado. Aguarde nova confirmação.':'Solicitação registrada na demonstração. Confira a confirmação abaixo.');setReagendar('');setEtapa(4)}}}><label>Nome para demonstração<input required maxLength={80} value={nome} onChange={e=>setNome(e.target.value)} placeholder="Use um nome fictício"/></label><div className="agenda-acoes"><button type="button" onClick={voltar}>Voltar</button><button type="submit" className="agenda-acao" disabled={!hora||!nome.trim()}>{reagendar?'Solicitar reagendamento':'Solicitar agendamento'}</button></div></form></>}
 {etapa===4&&r&&<section className="agenda-confirmacao"><span className="agenda-sinal" aria-hidden="true">{r.status==='cancelado'?'×':r.status==='confirmado'?'✓':'◷'}</span><h4>Seu agendamento · {status(r)}</h4><p>{formato(r.data)} às {r.horario} · {c.servicos.find(s=>s.id===r.servico)?.nome}</p><p aria-live="polite">{r.status==='confirmado'?'Aviso: seu horário foi confirmado na demonstração.':r.status==='cancelado'?'Aviso: o agendamento foi cancelado.':'Aviso: a barbearia recebeu a solicitação na demonstração.'}</p>{r.status!=='cancelado'&&<><details><summary>Mensagem de WhatsApp</summary><pre>{mensagemReserva(r,c)}</pre>{whatsapp?<a href={whatsapp} target="_blank" rel="noopener noreferrer">Abrir WhatsApp (envio manual)</a>:<p>Simulação. Nenhuma mensagem foi enviada; telefone comercial não configurado.</p>}</details><div className="agenda-acoes"><button type="button" onClick={()=>{setReagendar(r.id);setServico(r.servico);setProfissional(r.profissional);setData(r.data);setNome(r.nome);setHora('');setEtapa(2);setAviso('O horário anterior fica reservado até a troca.')}}>Reagendar</button><button type="button" onClick={()=>{setReagendar('');alterar(r.id,'cancelado')}}>Cancelar solicitação</button></div></>}<button type="button" onClick={novo}>Novo agendamento</button></section>}
 {reagendar&&etapa!==4&&<button type="button" onClick={()=>{setReagendar('');setHora('');ir(4)}}>Desistir do reagendamento</button>}
 {aviso&&<p role="status" aria-live="polite" className="agenda-aviso">{aviso}</p>}
 </div>
 <aside className="agenda-resumo"><span>SEU ATENDIMENTO</span><strong>{etapa===4&&r?c.servicos.find(x=>x.id===r.servico)?.nome:s?.nome??'Escolha um serviço'}</strong><dl><div><dt>Profissional</dt><dd>{etapa===4&&r?c.profissionais.find(x=>x.id===r.profissional)?.nome:p?.nome??'—'}</dd></div><div><dt>Data</dt><dd>{formato(etapa===4&&r?r.data:data)}</dd></div><div><dt>Horário</dt><dd>{etapa===4&&r?r.horario:hora||'A escolher'}</dd></div><div><dt>Duração</dt><dd>{etapa===4&&r?r.duracao:s?.duracao??0} min</dd></div></dl><div className="agenda-total"><span>Total</span><strong>{(()=>{const x=etapa===4&&r?c.servicos.find(y=>y.id===r.servico):s;return x?precoDoServico(x.precoCentavos):moeda(0)})()}</strong></div><small>Sem cobrança real</small></aside>
 </div>
 <EncaixeDemo config={c} id={id} servico={servico} profissional={profissional} reservas={reservas} lerReservas={ler} salvarReservas={salvar} gestao={gestao}/>
 <div className="agenda-rodape"><small>Simulação local. Nenhuma reserva real ou mensagem automática é enviada.</small><button type="button" className="agenda-gestao" onClick={()=>setGestao(!gestao)} aria-expanded={gestao}>Ver painel demonstrativo da barbearia</button></div>
 {gestao&&<section className="agenda-confirmacao"><h4>Agenda da barbearia (simulação)</h4>{reservas.length===0&&<p>Sem solicitações.</p>}{reservas.map(r=><div key={r.id} className="agenda-reserva"><strong>{r.nome} · {formato(r.data)} às {r.horario}</strong><span>{status(r)}</span>{r.status==='solicitado'&&<button type="button" onClick={()=>alterar(r.id,'confirmado')}>Confirmar horário</button>}{r.status!=='cancelado'&&<button type="button" onClick={()=>alterar(r.id,'cancelado')}>Cancelar</button>}</div>)}</section>}
 </div>
}
