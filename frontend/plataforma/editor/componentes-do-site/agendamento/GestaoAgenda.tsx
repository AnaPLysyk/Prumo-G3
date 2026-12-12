import {useEffect,useState} from 'react'
import {useAtualizacaoAgenda} from '../../../../sites-gerados/componentes/agendamento/atualizacao-agenda'
import {api,cabecalho} from '../../../autenticacao/sessao'
import type {ConfigAgendamento} from '../../../../sites-gerados/componentes/agendamento/agendamento'
type Reserva={id:string;inicio:number;fim:number;estado:string;revisao:number;profissionalId:string;encaixe?:{solicitadoEm:number;limite:number;ofertaAte?:number}}
type Config={comercial:string;profissionais:{id:string;telefone:string;aceitaWhatsApp:boolean;emailConta?:string}[];lembretes:number[]}
type Dados={reservas:{reserva:Reserva;nome:string;servicoId:string}[];avisos:{chave:string;reservaId:string;evento:string;destinatario:string;enviarEm:number;situacao:string;motivo?:string;entrega?:{status:'sent'|'delivered'|'read'|'failed';em:number}}[];config:Config}
type Atendimento={reserva:Reserva;eventos:{evento:string;texto?:string;minutos?:number;papel:string;em:number}[]}
const data=(n:number)=>new Date(n).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})
export default function GestaoAgenda({endereco,agenda,aoFechar,embutido=false}:{endereco:string;agenda:ConfigAgendamento;aoFechar?:()=>void;embutido?:boolean}){
 const [dados,setDados]=useState<Dados>(),[config,setConfig]=useState<Config>(),[selecionado,setSelecionado]=useState<Atendimento>(),[mensagem,setMensagem]=useState(''),[erro,setErro]=useState(''),[ocupado,setOcupado]=useState(false),[filtro,setFiltro]=useState(''),[aba,setAba]=useState('agenda')
 const base='/agenda/'+encodeURIComponent(endereco)
 async function chamar(caminho:string,metodo='GET',body?:unknown,signal?:AbortSignal){
  const r=await fetch(api(base+caminho),{method:metodo,headers:{...cabecalho(),...(body===undefined?{}:{'Content-Type':'application/json'})},credentials:'same-origin',cache:'no-store',signal,...(body===undefined?{}:{body:JSON.stringify(body)})})
  if(!r.ok)throw new Error(r.status===404?'Agenda piloto indisponível ou acesso não autorizado.':r.status===400?'Revise os telefones e configurações.':r.status===409?'Atendimento alterado. Atualize a lista.':'Não foi possível concluir a operação.')
  return r.json()
 }
 async function carregar(){const d=await chamar('/gestao') as Dados;setDados(d);setConfig({...d.config,profissionais:agenda.profissionais.map(p=>d.config.profissionais.find(x=>x.id===p.id)??{id:p.id,telefone:'',aceitaWhatsApp:false})})}
 async function executar(fn:()=>Promise<void>){setOcupado(true);setErro('');try{await fn()}catch(e){setErro((e as Error).message)}finally{setOcupado(false)}}
 useEffect(()=>{void executar(carregar)},[endereco])
 useAtualizacaoAgenda(Boolean(dados&&!ocupado),base+':'+(selecionado?.reserva.id??''),async signal=>{
  const d=await chamar('/gestao','GET',undefined,signal) as Dados
  if(signal.aborted)return;setDados(d)
  if(selecionado){const id=selecionado.reserva.id;const doc=await chamar('/reservas/'+id,'GET',undefined,signal) as Atendimento;if(!signal.aborted)setSelecionado(atual=>atual?.reserva.id===id&&doc.reserva.revisao>=atual.reserva.revisao?doc:atual)}
 })
 async function abrir(id:string){setSelecionado(await chamar('/reservas/'+id));setMensagem('')}
 async function agir(tipo:string,extra:object={}){
  if(!selecionado)return
  await executar(async()=>{setSelecionado(await chamar('/reservas/'+selecionado.reserva.id+'/acoes','POST',{tipo,revisao:selecionado.reserva.revisao,...extra}));setMensagem('');setDados(await chamar('/gestao') as Dados)})
 }
 const patchProf=(id:string,v:Partial<Config['profissionais'][number]>)=>setConfig(c=>c&&({...c,profissionais:c.profissionais.map(p=>p.id===id?{...p,...v}:p)}))
 const r=selecionado?.reserva
 const encerrado=r&&['cancelado','concluido','expirado','recusado'].includes(r.estado)
 return <section className={embutido?'des-gestao recebimentos-agenda':'barra-conta-seguranca barra-leve barra-sites'} aria-label="Gestão de agendamentos" style={embutido?undefined:{width:'min(760px,calc(100vw - 32px))',maxHeight:'80vh',overflowY:'auto'}}>
  <div className="barra-seguranca-cabecalho"><h2>Gestão de agendamentos</h2>{aoFechar&&<button type="button" aria-label="Fechar gestão de agendamentos" onClick={aoFechar}>×</button>}</div>
  <p>Piloto privado · envio externo desativado.</p>
  <button type="button" disabled={ocupado} onClick={()=>void executar(carregar)}>Atualizar agenda</button>
  {erro&&<p role="alert">{erro}</p>}
  {dados&&<><h3>Atendimentos ({dados.reservas.length})</h3><nav aria-label="Áreas de gestão"><button type="button" aria-pressed={aba==='agenda'} onClick={()=>{setAba('agenda');setSelecionado(undefined)}}>Agenda</button><button type="button" aria-pressed={aba==='fila'} onClick={()=>{setAba('fila');setSelecionado(undefined)}}>Fila de espera ({dados.reservas.filter(x=>['aguardando_encaixe','encaixe_ofertado'].includes(x.reserva.estado)).length})</button><button type="button" aria-pressed={aba==='historico'} onClick={()=>{setAba('historico');setSelecionado(undefined)}}>Histórico</button><button type="button" aria-pressed={aba==='avisos'} onClick={()=>{setAba('avisos');setSelecionado(undefined)}}>Notificações</button></nav><label>Profissional<select value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="">Todos</option>{agenda.profissionais.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
  {aba!=='avisos'&&<ul>{dados.reservas.filter(x=>(!filtro||x.reserva.profissionalId===filtro)&&(aba==='fila'?['aguardando_encaixe','encaixe_ofertado'].includes(x.reserva.estado):aba==='historico'?['cancelado','concluido','expirado','recusado'].includes(x.reserva.estado):!['aguardando_encaixe','encaixe_ofertado','expirado','recusado','cancelado','concluido'].includes(x.reserva.estado))).map(x=><li key={x.reserva.id}><button type="button" onClick={()=>void executar(()=>abrir(x.reserva.id))}>{x.nome} · {data(aba==='fila'?(x.reserva.encaixe?.solicitadoEm??x.reserva.inicio):x.reserva.inicio)} · {x.reserva.estado}</button></li>)}</ul>}
  {r&&<section aria-label="Detalhes do atendimento"><h3>Situação: {r.estado}</h3><p>{r.estado==='aguardando_encaixe'?'Aguarda até '+data(r.encaixe!.limite):data(r.inicio)} · {r.profissionalId==='*'?'Buscando profissional':agenda.profissionais.find(p=>p.id===r.profissionalId)?.nome}</p>
  <ol aria-label="Histórico do atendimento">{selecionado?.eventos.map((e,i)=><li key={i}>{e.papel}: {e.evento}{e.texto?' — '+e.texto:''}{e.minutos?' — '+e.minutos+' min':''}</li>)}</ol>
  {!encerrado&&<><div>{r.estado==='aguardando_encaixe'&&r.profissionalId!=='*'&&<button disabled={ocupado} onClick={()=>void agir('oferecer_encaixe')}>Oferecer encaixe</button>}{['aguardando_encaixe','encaixe_ofertado'].includes(r.estado)&&<button disabled={ocupado} onClick={()=>void agir('recusar_encaixe')}>Não consigo atender</button>}{r.estado==='solicitado'&&<button disabled={ocupado} onClick={()=>void agir('confirmar')}>Confirmar horário</button>}{r.estado==='confirmado'&&<button disabled={ocupado} onClick={()=>void agir('iniciar')}>Iniciar atendimento</button>}{r.estado==='em_atendimento'&&<button disabled={ocupado} onClick={()=>void agir('concluir')}>Concluir atendimento</button>}<button disabled={ocupado} onClick={()=>void agir('cancelar')}>Cancelar atendimento</button></div><label>Mensagem ao cliente<textarea maxLength={1000} value={mensagem} onChange={e=>setMensagem(e.target.value)}/></label><button disabled={ocupado||!mensagem.trim()} onClick={()=>void agir('mensagem',{texto:mensagem})}>Enviar mensagem</button></>}
  <button disabled={ocupado} onClick={()=>void executar(()=>abrir(r.id))}>Atualizar conversa</button></section>}
  <details open={aba==='avisos'}><summary>Notificações ({dados.avisos.length})</summary><ul>{dados.avisos.map(a=><li key={a.chave}>{data(a.enviarEm)} · {a.evento} · {a.destinatario} · {a.situacao}{a.entrega?' · '+({sent:'Enviada',delivered:'Entregue',read:'Lida',failed:'Falha de entrega'}[a.entrega.status]):''}</li>)}</ul></details></>}
  {config&&<form onSubmit={e=>{e.preventDefault();void executar(async()=>{await chamar('/gestao/configuracao','PUT',config);await carregar()})}}><h3>Configuração privada do WhatsApp</h3><label>Número comercial<input type="tel" value={config.comercial} onChange={e=>setConfig({...config,comercial:e.target.value})}/></label>
   {config.profissionais.map(p=><fieldset key={p.id}><legend>{agenda.profissionais.find(x=>x.id===p.id)?.nome}</legend><label>E-mail da conta Prumo do profissional<input type="email" value={p.emailConta??''} onChange={e=>patchProf(p.id,{emailConta:e.target.value})}/></label><label>Celular do profissional<input type="tel" value={p.telefone} onChange={e=>patchProf(p.id,{telefone:e.target.value})}/></label><label><input type="checkbox" checked={p.aceitaWhatsApp} onChange={e=>patchProf(p.id,{aceitaWhatsApp:e.target.checked})}/> Profissional autorizou receber avisos</label></fieldset>)}
   <h4>Lembretes antes do horário</h4>{[1440,120,60,30,15,5].map(n=><label key={n}><input type="checkbox" checked={config.lembretes.includes(n)} onChange={e=>setConfig({...config,lembretes:e.target.checked?[...config.lembretes,n]:config.lembretes.filter(x=>x!==n)})}/>{n} min </label>)}
   <button type="submit" disabled={ocupado}>Salvar configurações privadas</button></form>}
 </section>
}
