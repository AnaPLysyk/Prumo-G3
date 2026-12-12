import {useEffect,useState} from 'react'
import {useAtualizacaoAgenda} from './atualizacao-agenda'
import {diaLocal,horariosDisponiveis,moeda,rotuloRecebimento,type RecebimentoPublico,type ConfigAgendamento} from './agendamento'
import {api as urlDaApi} from '../../../compartilhado/chamadas-ao-servidor/origem-da-api'
import './agenda-demo.css'

type Reserva={presenca?:{situacao:'confirmada'|'recusada';em:number};id:string;estado:string;revisao:number;inicio:number;fim:number;profissionalId:string;encaixe?:{solicitadoEm:number;limite:number;ofertaAte?:number;contraproposta?:boolean;chamada?:{sequencia?:unknown}}}
type Atendimento={reserva:Reserva;eventos:{evento:string;texto?:string;minutos?:number;papel:string;em:number}[]}
type Acesso={id:string;token:string}
function lerAcesso():Acesso|undefined{
 try{
  const hash=window.parent.location.hash
  const m=/^#atendimento=([a-f0-9-]{36})\.([A-Za-z0-9_-]{43})$/.exec(hash)
  return m?{id:m[1],token:m[2]}:undefined
 }catch{return undefined}
}
const mensagens:Record<string,string>={DADOS_INVALIDOS:'Confira o nome e o telefone celular, com DDD e nove dígitos.',HORARIO_INVALIDO:'Escolha um horário válido.',RESERVA_INVALIDA_OU_CONFLITO:'Este horário acabou de ser reservado. Escolha outro.',REVISAO_CONFLITANTE:'O atendimento foi atualizado. Consulte a situação atual.',RESERVA_ENCERRADA:'Este atendimento foi encerrado.',NAO_ENCONTRADO:'Atendimento indisponível ou acesso inválido.'}
export default function AgendaReal({config:c,endereco,edicao}:{config:ConfigAgendamento;endereco?:string;edicao:boolean}){
 const [modo,setModo]=useState<'agendar'|'agora'>('agendar'),[espera,setEspera]=useState(60)
 const [servico,setServico]=useState(c.servicos[0]?.id??''),[profissional,setProfissional]=useState(c.profissionais[0]?.id??'')
 const [data,setData]=useState(diaLocal),[hora,setHora]=useState(''),[nome,setNome]=useState(''),[telefone,setTelefone]=useState(''),[consentimento,setConsentimento]=useState(false)
 useEffect(()=>{if(edicao)return;const escolher=(e:Event)=>{const id=(e as CustomEvent<{id?:string}>).detail?.id;if(id&&c.profissionais.some(x=>x.id===id))setProfissional(id)};window.addEventListener('prumo-escolher-profissional',escolher);return()=>window.removeEventListener('prumo-escolher-profissional',escolher)},[c.profissionais,edicao])
 const [horarios,setHorarios]=useState<{inicio:number;disponivel:boolean}[]>([])
 const [acesso,setAcesso]=useState<Acesso|undefined>(()=>edicao?undefined:lerAcesso()),[atendimento,setAtendimento]=useState<Atendimento>()
 const [aviso,setAviso]=useState(''),[ocupado,setOcupado]=useState(false),[mensagem,setMensagem]=useState(''),[minutos,setMinutos]=useState(10)
 const [contraproposta,setContraproposta]=useState('')
 const [arquivoComprovante,setArquivoComprovante]=useState<File>()
 const [recebimento,setRecebimento]=useState<{id:string;dados:RecebimentoPublico}>()
 const base=urlDaApi('/agenda/'+encodeURIComponent(endereco??''))
 async function api(path:string,body?:unknown,credencial?:Acesso,signal?:AbortSignal){
  const resposta=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(credencial?{'x-agendamento-token':credencial.token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal,cache:'no-store'})
  if(!resposta.ok){let code='';try{code=(await resposta.json()).code}catch{}throw new Error(mensagens[code]??'Agenda indisponível. Nenhuma confirmação foi realizada.')}
  return resposta.json()
 }
 async function consultar(a:Acesso,signal?:AbortSignal){const doc=await api('/reservas/'+a.id,undefined,a,signal) as Atendimento;if(!signal?.aborted)setAtendimento(anterior=>!anterior||anterior.reserva.id!==doc.reserva.id||doc.reserva.revisao>=anterior.reserva.revisao?doc:anterior)}
 const candidatos=()=>horariosDisponiveis(c,data,profissional,servico,[]).filter(h=>h.disponivel).map(h=>+new Date(data+'T'+h.hora+':00-03:00'))
 useEffect(()=>{
  if(edicao||!endereco||acesso||modo==='agora')return
  const ctrl=new AbortController();setHora('');setHorarios([])
  const inicios=candidatos()
  if(inicios.length)void api('/horarios',{servicoId:servico,profissionalId:profissional,inicios},undefined,ctrl.signal).then(x=>{if(!ctrl.signal.aborted)setHorarios(x)}).catch(e=>{if(!ctrl.signal.aborted)setAviso(e.message)})
  return()=>ctrl.abort()
 },[edicao,endereco,servico,profissional,data,acesso,modo])
 useEffect(()=>{if(edicao||!endereco||!acesso)return;const ctrl=new AbortController();void consultar(acesso,ctrl.signal).catch(e=>{if(!ctrl.signal.aborted)setAviso(e.message)});return()=>ctrl.abort()},[edicao,endereco,acesso])
 useAtualizacaoAgenda(Boolean(!edicao&&endereco&&acesso&&!ocupado&&atendimento&&!['cancelado','concluido','expirado','recusado'].includes(atendimento.reserva.estado)),base+':'+(acesso?.id??''),async signal=>{if(acesso)await consultar(acesso,signal)})
 useAtualizacaoAgenda(Boolean(c.recebimentos&&!edicao&&endereco&&acesso&&atendimento&&['confirmado','em_atendimento','concluido'].includes(atendimento.reserva.estado)),base+':recebimento:'+(acesso?.id??''),async signal=>{
  if(!acesso)return
  const dados=await api('/reservas/'+acesso.id+'/recebimento',undefined,acesso,signal) as RecebimentoPublico
  if(!signal.aborted)setRecebimento({id:acesso.id,dados})
 })
 const pagamento=recebimento?.id===acesso?.id?recebimento?.dados:undefined
 const formatarHora=(inicio:number)=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}).format(inicio)
 async function solicitar(){
  if(edicao||!endereco)return
  setOcupado(true);setAviso('')
  try{
   const doc=await api(modo==='agora'?'/encaixes':'/reservas',{servicoId:servico,profissionalId:profissional,...(modo==='agora'?{espera}:{inicio:Number(hora)}),nome,telefone,aceitaWhatsApp:consentimento})
   const a={id:doc.reserva.id,token:doc.token}
   setAcesso(a);setAtendimento({reserva:doc.reserva,eventos:[]})
   try{window.parent.history.replaceState(null,'','#atendimento='+a.id+'.'+a.token)}catch{}
   setAviso(modo==='agora'?'Solicitação de encaixe registrada. Aguarde uma oferta; ainda não há horário confirmado.':'Solicitação registrada. Aguarde a confirmação.')
  }catch(e){setAviso((e as Error).message);setHora('');try{setHorarios(await api('/horarios',{servicoId:servico,profissionalId:profissional,inicios:candidatos()}))}catch{}}
  finally{setOcupado(false)}
 }
 async function enviarComprovante(){
  if(!acesso||edicao||!arquivoComprovante)return
  setOcupado(true);setAviso('')
  try{
   if(arquivoComprovante.size>262144||!['image/jpeg','image/png'].includes(arquivoComprovante.type))throw new Error('Envie uma imagem JPG ou PNG de até 256 KB.')
   const conteudo=await new Promise<string>((resolve,reject)=>{const leitor=new FileReader();leitor.onerror=()=>reject(new Error('Não foi possível ler o arquivo.'));leitor.onload=()=>resolve(String(leitor.result).split(',')[1]??'');leitor.readAsDataURL(arquivoComprovante)})
   await api('/reservas/'+acesso.id+'/comprovante',{conteudo},acesso)
   const dados=await api('/reservas/'+acesso.id+'/recebimento',undefined,acesso) as RecebimentoPublico
   setRecebimento({id:acesso.id,dados});setArquivoComprovante(undefined);setAviso('Comprovante enviado. Aguarde a conferência do profissional; o pagamento ainda não foi confirmado.')
  }catch(e){setAviso((e as Error).message)}finally{setOcupado(false)}
 }
 async function escolherPagamento(momento:'agora'|'atendimento'){
  if(!acesso||edicao)return
  setOcupado(true);setAviso('')
  try{await api('/reservas/'+acesso.id+'/recebimento',{momento},acesso);const dados=await api('/reservas/'+acesso.id+'/recebimento',undefined,acesso) as RecebimentoPublico;setRecebimento({id:acesso.id,dados})}
  catch(e){setAviso((e as Error).message)}finally{setOcupado(false)}
 }
 async function agir(tipo:string,dados:object={}){
  if(!acesso||!atendimento)return
  setOcupado(true);setAviso('')
  try{setAtendimento(await api('/reservas/'+acesso.id+'/acoes',{tipo,revisao:atendimento.reserva.revisao,...dados},acesso));setMensagem('')}
  catch(e){setAviso((e as Error).message);try{await consultar(acesso)}catch{}}
  finally{setOcupado(false)}
 }
 // A prévia utiliza a mesma estrutura visual, sem consultar a agenda nem criar reservas.
 const horariosVisiveis=edicao?horariosDisponiveis(c,data,profissional,servico,[]).map(h=>({inicio:+new Date(data+'T'+h.hora+':00-03:00'),disponivel:h.disponivel})):horarios
 const encerrado=atendimento&&['cancelado','concluido','expirado','recusado'].includes(atendimento.reserva.estado)
 return <section className="agenda-demo agenda-integrada" aria-label="Agenda integrada" data-modalidade={modo}>
  <div className="agenda-topo"><span>RESERVA / EXPRESS</span><small>Piloto · notificações externas conforme configuração</small></div>
  {!acesso?<><nav className="agenda-modalidades" aria-label="Modalidade de atendimento"><button type="button" aria-pressed={modo==='agendar'} onClick={()=>{setModo('agendar');if(profissional==='*')setProfissional(c.profissionais[0]?.id??'')}}>Agendar horário</button><button type="button" aria-pressed={modo==='agora'} onClick={()=>{setModo('agora');setProfissional('*')}}>Quero atendimento agora</button></nav><form className="agenda-formulario-integrado" onSubmit={e=>{e.preventDefault();void solicitar()}}>
   <label>Serviço<select value={servico} onChange={e=>setServico(e.target.value)}>{c.servicos.map(s=><option key={s.id} value={s.id}>{s.nome} · {moeda(s.precoCentavos)} · {s.duracao} min</option>)}</select></label>
   <label>Profissional<select value={profissional} onChange={e=>setProfissional(e.target.value)}>{modo==='agora'&&<option value="*">Qualquer barbeiro disponível</option>}{c.profissionais.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
   {modo==='agora'?<><p>Sem preferência? Procuramos primeiro os barbeiros livres e depois os que podem encaixar você. Aguarde a confirmação antes de ir.</p><label>Quanto tempo pode aguardar?<select value={espera} onChange={e=>setEspera(Number(e.target.value))}><option value={30}>30 minutos</option><option value={60}>1 hora</option><option value={120}>2 horas</option></select></label></>:<><label>Data<input type="date" min={diaLocal()} value={data} onChange={e=>setData(e.target.value)}/></label>
   <div className="agenda-horas" role="group" aria-label="Horários">{horariosVisiveis.map(h=><button type="button" key={h.inicio} disabled={!h.disponivel||ocupado} aria-pressed={hora===String(h.inicio)} onClick={()=>setHora(String(h.inicio))}>{formatarHora(h.inicio)}</button>)}</div></>}
   <div className="agenda-dados-cliente"><label>Nome<input required maxLength={80} value={nome} onChange={e=>setNome(e.target.value)}/></label>
   <label>Celular<input type="tel" required maxLength={25} value={telefone} onChange={e=>setTelefone(e.target.value)}/></label></div>
   <label className="agenda-consentimento"><input type="checkbox" checked={consentimento} onChange={e=>setConsentimento(e.target.checked)}/> Aceito receber avisos sobre este atendimento pelo WhatsApp</label>
   <div className="agenda-resumo-integrado"><div><small>Seu serviço</small><strong>{c.servicos.find(s=>s.id===servico)?.nome}</strong></div><div><small>{c.servicos.find(s=>s.id===servico)?.duracao} min</small><strong>{moeda(c.servicos.find(s=>s.id===servico)?.precoCentavos??0)}</strong></div></div>
   <button className="agenda-acao" disabled={edicao||(modo==='agendar'&&!hora)||!nome.trim()||!telefone||ocupado} type="submit">{modo==='agora'?'Entrar na fila de espera':'Solicitar horário'}</button>
  </form></>:<>
   {atendimento&&<div className="agenda-confirmacao" data-estado={atendimento.reserva.estado}>
    <h4 aria-live="polite">Situação: {({aguardando_encaixe:'Aguardando encaixe',encaixe_ofertado:'Vaga disponível',expirado:'Prazo encerrado',recusado:'Encaixe recusado'} as Record<string,string>)[atendimento.reserva.estado]??atendimento.reserva.estado}</h4><p>{atendimento.reserva.estado==='aguardando_encaixe'?'Aguarde até '+formatarHora(atendimento.reserva.encaixe!.limite):formatarHora(atendimento.reserva.inicio)} · protocolo {atendimento.reserva.id.slice(0,8)}</p>{atendimento.reserva.profissionalId==='*'&&atendimento.reserva.estado==='aguardando_encaixe'&&<><div className="agenda-radar" aria-hidden="true"><i/><i/><i/><span/></div><p role="status" className="agenda-busca-status">Buscando barbeiros disponíveis. Sua solicitação está na fila.</p></>}{atendimento.reserva.profissionalId!=='*'&&atendimento.reserva.encaixe&&<p>Barbeiro: {c.profissionais.find(p=>p.id===atendimento.reserva.profissionalId)?.nome??'Profissional atribuído'}</p>}{atendimento.reserva.estado==='encaixe_ofertado'&&<div className="agenda-acoes"><p>Responda até {formatarHora(atendimento.reserva.encaixe!.ofertaAte!)}.</p>{atendimento.reserva.encaixe?.contraproposta?<p>Aguardando resposta do profissional à sua contraproposta.</p>:<><button type="button" className="agenda-acao" disabled={ocupado} onClick={()=>void agir('aceitar_encaixe')}>Aceitar vaga</button>{atendimento.reserva.encaixe?.chamada?.sequencia&&<><label>Propor outro horário de hoje<input type="time" value={contraproposta} onChange={e=>setContraproposta(e.target.value)}/></label><button type="button" disabled={ocupado||!contraproposta} onClick={()=>void agir('contrapropor_encaixe',{inicio:+new Date(diaLocal()+'T'+contraproposta+':00-03:00')})}>Enviar contraproposta</button></>}</>}<button type="button" disabled={ocupado} onClick={()=>void agir('recusar_encaixe')}>Recusar vaga</button></div>}
    {c.recebimentos&&['confirmado','em_atendimento','concluido'].includes(atendimento.reserva.estado)&&pagamento&&<section aria-label="Pagamento do atendimento"><h4>Pagamento</h4>{pagamento.confirmado?<p role="status">Recebimento confirmado pelo estabelecimento: {rotuloRecebimento[pagamento.confirmado.modalidade]} · {moeda(pagamento.confirmado.valorCentavos)}</p>:<>{atendimento.reserva.estado==='confirmado'&&pagamento.modalidades.length>0&&<div className="agenda-acoes"><p>Quando deseja pagar? {pagamento.momento==='agora'?'Pix antecipado':pagamento.momento==='atendimento'?'No atendimento':'Ainda não escolhido'}</p>{pagamento.antecipado&&<button type="button" disabled={ocupado} onClick={()=>void escolherPagamento('agora')}>Pagar agora por Pix</button>}<button type="button" disabled={ocupado} onClick={()=>void escolherPagamento('atendimento')}>Pagar no atendimento</button></div>}<p>Modalidades aceitas: {pagamento.modalidades.map(m=>rotuloRecebimento[m]).join(', ')||'A combinar com o estabelecimento'}.</p>{pagamento.pix&&<><p>Pix — titular: {pagamento.pix.titular}</p><p style={{overflowWrap:'anywhere'}}>Chave: {pagamento.pix.chave}</p><button type="button" onClick={()=>void navigator.clipboard.writeText(pagamento.pix!.chave).then(()=>setAviso('Chave Pix copiada.')).catch(()=>setAviso('Copie a chave exibida.'))}>Copiar chave Pix</button></>}{pagamento.modalidades.includes('pix')&&pagamento.comprovantePix!=='nenhum'&&pagamento.pix&&<div className="agenda-acoes"><p>{pagamento.comprovanteEnviado?'Comprovante enviado — aguardando conferência.':'Nenhum comprovante enviado.'}</p><label>Comprovante Pix ({pagamento.comprovantePix==='obrigatorio'?'obrigatório':'opcional'})<input type="file" accept="image/jpeg,image/png" onChange={e=>setArquivoComprovante(e.target.files?.[0])}/></label><small>Imagem JPG ou PNG, até 256 KB. Visível ao profissional responsável.</small><button type="button" disabled={ocupado||!arquivoComprovante} onClick={()=>void enviarComprovante()}>Enviar comprovante</button></div>}<p>Confira o recebedor no banco. O envio de comprovante não confirma o pagamento. Para cartão ou dinheiro, combine com o estabelecimento. O profissional fará a conferência manual.</p></>}</section>}
    {atendimento.reserva.estado==='confirmado'&&diaLocal(new Date(atendimento.reserva.inicio))===diaLocal()&&Date.now()<atendimento.reserva.inicio&&<section aria-label="Confirmar presença"><p>Presença: {atendimento.reserva.presenca?.situacao??'Aguardando sua confirmação'}</p><button type="button" disabled={ocupado||atendimento.reserva.presenca?.situacao==='confirmada'} onClick={()=>void agir('confirmar_presenca')}>Confirmar que vou comparecer</button><button type="button" disabled={ocupado} onClick={()=>{if(window.confirm('Cancelar o atendimento de hoje?'))void agir('recusar_presenca')}}>Não vou comparecer</button></section>}
    {encerrado&&<section><p>{atendimento.reserva.estado==='concluido'?'Deseja marcar seu próximo atendimento?':'Não foi possível manter este horário. Você pode solicitar outro.'}</p><button type="button" onClick={()=>{setAcesso(undefined);setAtendimento(undefined);setRecebimento(undefined);setArquivoComprovante(undefined);setModo('agendar');setData(diaLocal());setHora('');setAviso('');if(profissional==='*')setProfissional(c.profissionais[0]?.id??'');try{window.parent.history.replaceState(null,'',window.parent.location.pathname+window.parent.location.search)}catch{}}}>Agendar novo horário</button></section>}
    <p>Use o endereço desta página para voltar ao atendimento. Mantenha o link privado.</p>
    <ol aria-label="Histórico do atendimento">{atendimento.eventos.map((e,i)=><li key={i}>{e.papel}: {e.evento}{e.texto?' — '+e.texto:''}{e.minutos?' — '+e.minutos+' min':''}</li>)}</ol>
    {!encerrado&&<>
      <label>Mensagem<textarea maxLength={1000} value={mensagem} onChange={e=>setMensagem(e.target.value)}/></label>
      <button type="button" disabled={ocupado||!mensagem.trim()} onClick={()=>void agir('mensagem',{texto:mensagem})}>Enviar mensagem</button>
      {!['aguardando_encaixe','encaixe_ofertado'].includes(atendimento.reserva.estado)&&<><label>Minutos de atraso<input type="number" min={1} max={180} value={minutos} onChange={e=>setMinutos(Number(e.target.value))}/></label>
      <button type="button" disabled={ocupado||minutos<1||minutos>180} onClick={()=>void agir('atraso',{minutos})}>Avisar atraso</button></>}
      <button type="button" disabled={ocupado} onClick={()=>void agir('cancelar')}>{atendimento.reserva.encaixe?'Cancelar encaixe':'Cancelar agendamento'}</button>
    </>}
    </div>}
    <button type="button" disabled={ocupado} onClick={()=>void consultar(acesso).catch(e=>setAviso(e.message))}>Atualizar atendimento</button>
  </>}
  {aviso&&<p role="status">{aviso}</p>}
 </section>
}
