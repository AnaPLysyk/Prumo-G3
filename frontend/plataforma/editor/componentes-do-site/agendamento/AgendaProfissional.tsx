import {useEffect,useState} from 'react'
import {moeda,rotuloRecebimento,type ModalidadeRecebimento,type ComprovantePrivado,type ConfigRecebimentos} from '../../../../sites-gerados/componentes/agendamento/agendamento'
import './agenda-profissional.css'
import {api,cabecalho} from '../../../autenticacao/sessao'
import {useAtualizacaoAgenda} from '../../../../sites-gerados/componentes/agendamento/atualizacao-agenda'
type Reserva={retorno?:{em:number};presenca?:{situacao:'confirmada'|'recusada';em:number};id:string;estado:string;revisao:number;inicio:number;fim:number;encaixe?:{solicitadoEm:number;limite:number;ofertaAte?:number;contraproposta?:boolean}}
type Chamada={id:string;revisao:number;inicio:number;fim:number;limite:number;servicoNome:string;precoCentavos:number}
type Item={reserva:Reserva;nome:string;servicoId:string}
type Atendimento={reserva:Reserva;eventos:{evento:string;papel:string;texto?:string;minutos?:number}[]}
const data=(n:number)=>new Date(n).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})
export default function AgendaProfissional({aoFechar}:{aoFechar:()=>void}){
 const [dataRetorno,setDataRetorno]=useState('')
 const [propostas,setPropostas]=useState<Record<string,string>>({})
 const [entrada,setEntrada]=useState(''),[endereco,setEndereco]=useState(''),[itens,setItens]=useState<Item[]>([]),[chamadas,setChamadas]=useState<Chamada[]>([]),[atendimento,setAtendimento]=useState<Atendimento>(),[mensagem,setMensagem]=useState(''),[minutos,setMinutos]=useState(10),[erro,setErro]=useState(''),[ocupado,setOcupado]=useState(false),[aba,setAba]=useState('agenda')
 async function chamar(site:string,path:string,body?:object,signal?:AbortSignal){
  const r=await fetch(api('/agenda/'+encodeURIComponent(site)+path),{method:body?'POST':'GET',headers:{...cabecalho(),...(body?{'Content-Type':'application/json'}:{})},credentials:'same-origin',cache:'no-store',signal,...(body?{body:JSON.stringify(body)}:{})})
  if(!r.ok)throw new Error(r.status===404?'Agenda não encontrada ou sua conta não está autorizada.':r.status===409?'O atendimento mudou. Consulte novamente.':'Não foi possível consultar a agenda.')
  return r.json()
 }
 async function executar(fn:()=>Promise<void>){setOcupado(true);setErro('');try{await fn()}catch(e){setErro((e as Error).message)}finally{setOcupado(false)}}
 async function abrirAgenda(){
  const site=entrada.trim().toLowerCase()
  setEndereco('');setItens([]);setChamadas([]);setAtendimento(undefined)
  if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(site)){setErro('Informe o endereço curto do site.');return}
  await executar(async()=>{const r=await chamar(site,'/profissional');setItens(r.reservas);setChamadas(r.chamadas??[]);setEndereco(site)})
 }
 async function responder(chamada:Chamada,aceitar:boolean){
  await executar(async()=>{try{const resposta=await chamar(endereco,'/reservas/'+chamada.id+'/acoes',{tipo:aceitar?'oferecer_encaixe':'recusar_encaixe',revisao:chamada.revisao,...(aceitar&&propostas[chamada.id]?{inicio:+new Date(propostas[chamada.id]+'-03:00')}: {})});if(aceitar){setAtendimento(resposta);setAba('fila')}}finally{const atual=await chamar(endereco,'/profissional');setItens(atual.reservas);setChamadas(atual.chamadas??[])}})
 }
 async function abrir(id:string){setAtendimento(await chamar(endereco,'/reservas/'+id))}
 async function agir(tipo:string,extra:object={}){
  if(!atendimento)return
  await executar(async()=>{setAtendimento(await chamar(endereco,'/reservas/'+atendimento.reserva.id+'/acoes',{tipo,revisao:atendimento.reserva.revisao,...extra}));setMensagem('');setItens((await chamar(endereco,'/profissional')).reservas)})
 }
 useAtualizacaoAgenda(Boolean(endereco&&!ocupado),endereco+':'+(atendimento?.reserva.id??''),async signal=>{
  try{
   const r=await chamar(endereco,'/profissional',undefined,signal);if(signal.aborted)return;setItens(r.reservas);setChamadas(r.chamadas??[])
   if(atendimento){const id=atendimento.reserva.id;if(!r.reservas.some((x:Item)=>x.reserva.id===id)){setAtendimento(undefined);return}const a=await chamar(endereco,'/reservas/'+id,undefined,signal) as Atendimento;if(!signal.aborted)setAtendimento(x=>x?.reserva.id===id&&a.reserva.revisao>=x.reserva.revisao?a:x)}
  }catch(e){if(!signal.aborted){setEndereco('');setItens([]);setChamadas([]);setAtendimento(undefined);setErro((e as Error).message)}}
 })
 const r=atendimento?.reserva
 const [pagamento,setPagamento]=useState<{modalidades:ModalidadeRecebimento[];valorSugerido:number;momento?:string;comprovantePix?:ConfigRecebimentos['comprovantePix'];comprovante:ComprovantePrivado|null;destino:ConfigRecebimentos['destino'];confirmado?:{modalidade:ModalidadeRecebimento;valorCentavos:number}}>(),[modalidade,setModalidade]=useState<ModalidadeRecebimento>('pix'),[valor,setValor]=useState(''),[conferido,setConferido]=useState(false)
 useEffect(()=>{setPagamento(undefined);setConferido(false);if(!endereco||!r||!['confirmado','em_atendimento','concluido'].includes(r.estado))return;const ctrl=new AbortController();void chamar(endereco,'/reservas/'+r.id+'/recebimento-profissional',undefined,ctrl.signal).then(p=>{if(!ctrl.signal.aborted){setPagamento(p);setValor(p.valorSugerido>0?String(p.valorSugerido/100):'');setModalidade(p.modalidades[0]??'pix')}}).catch(()=>{});return()=>ctrl.abort()},[endereco,r?.id,r?.estado])
 const pagamentoAtivo=Boolean(endereco&&r&&['confirmado','em_atendimento','concluido'].includes(r.estado))
 useAtualizacaoAgenda(pagamentoAtivo&&!ocupado,endereco+':pagamento:'+(r?.id??''),async signal=>{
  if(!r)return
  const p=await chamar(endereco,'/reservas/'+r.id+'/recebimento-profissional',undefined,signal).catch(()=>undefined)
  if(signal.aborted||!p)return
  if((pagamento?.comprovante?.id??null)!==(p.comprovante?.id??null)||pagamento?.momento!==p.momento)setConferido(false)
  setPagamento(p)
 })
 async function confirmarPagamento(){
  if(!r||!pagamento||!conferido||!window.confirm('Você tem certeza que este pagamento foi realizado? O valor será registrado no caixa da gestão do site, com o recebedor e a modalidade informados.'))return
  await executar(async()=>{const p=await chamar(endereco,'/reservas/'+r.id+'/recebimento-profissional',{modalidade,valorCentavos:Math.round(Number(valor)*100),conferidoNoRecebedor:true,comprovanteId:pagamento.comprovante?.id??null});setPagamento(v=>v&&({...v,confirmado:{modalidade:p.modalidade,valorCentavos:p.valorCentavos}}));setConferido(false)})
 }
 return <section className="barra-conta-seguranca barra-leve barra-sites agenda-profissional-painel" aria-label="Minha agenda profissional" style={{width:'min(640px,calc(100vw - 32px))',maxHeight:'80vh',overflowY:'auto'}}>
  <div className="barra-seguranca-cabecalho"><h2>Minha agenda profissional</h2><button type="button" aria-label="Fechar agenda profissional" onClick={aoFechar}>×</button></div>
  <form onSubmit={e=>{e.preventDefault();void abrirAgenda()}}><label>Endereço curto do estabelecimento<input required value={entrada} onChange={e=>setEntrada(e.target.value)} placeholder="nome-da-barbearia"/></label><button disabled={ocupado} type="submit">Abrir agenda profissional</button></form>
  {erro&&<p role="alert">{erro}</p>}
  {endereco&&<><section aria-label="Chamadas de atendimento" aria-live="polite" className="agenda-chamadas"><h3>Chamadas de atendimento ({chamadas.length})</h3>{chamadas.length===0?<p>Nenhuma chamada disponível neste momento.</p>:chamadas.map(ch=><article key={ch.id} className="agenda-chamada"><div className="agenda-chamada-titulo"><div><small>ATENDIMENTO EXPRESS</small><strong>{ch.servicoNome}</strong></div><b>{new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(ch.precoCentavos/100)}</b></div><p>Horário disponível: {data(ch.inicio)} · {Math.round((ch.fim-ch.inicio)/60000)} min</p><p>Cliente aguarda até {data(ch.limite)}.</p><label>Propor outro horário de hoje (opcional)<input type="datetime-local" value={propostas[ch.id]??''} onChange={e=>setPropostas(v=>({...v,[ch.id]:e.target.value}))}/></label><div className="agenda-chamada-acoes"><button type="button" disabled={ocupado} onClick={()=>void responder(ch,false)}>Dispensar chamada</button><button type="button" disabled={ocupado} onClick={()=>void responder(ch,true)}>Aceitar chamada</button></div></article>)}</section><h3>Meus atendimentos ({itens.length})</h3><nav aria-label="Áreas da agenda"><button type="button" aria-pressed={aba==='agenda'} onClick={()=>{setAba('agenda');setAtendimento(undefined)}}>Agenda</button><button type="button" aria-pressed={aba==='fila'} onClick={()=>{setAba('fila');setAtendimento(undefined)}}>Fila de espera</button><button type="button" aria-pressed={aba==='historico'} onClick={()=>{setAba('historico');setAtendimento(undefined)}}>Histórico</button></nav><ul>{itens.filter(x=>aba==='fila'?['aguardando_encaixe','encaixe_ofertado'].includes(x.reserva.estado):aba==='historico'?['cancelado','concluido','expirado','recusado'].includes(x.reserva.estado):!['aguardando_encaixe','encaixe_ofertado','cancelado','concluido','expirado','recusado'].includes(x.reserva.estado)).map(x=><li key={x.reserva.id}><button disabled={ocupado} onClick={()=>void executar(()=>abrir(x.reserva.id))}>{x.nome} · {data(x.reserva.estado==='aguardando_encaixe'?x.reserva.encaixe!.solicitadoEm:x.reserva.inicio)} · {x.reserva.estado}</button></li>)}</ul></>}
  {r&&<section aria-label="Atendimento profissional"><h3>Situação: {r.estado}</h3><p>Presença do cliente: {r.presenca?.situacao??'Ainda não confirmada'}</p><p>{r.estado==='aguardando_encaixe'?'Aguarda até '+data(r.encaixe!.limite):data(r.inicio)}</p><ol aria-label="Histórico do atendimento">{atendimento?.eventos.map((e,i)=><li key={i}>{e.papel}: {e.evento}{e.texto?' — '+e.texto:''}{e.minutos?' — '+e.minutos+' min':''}</li>)}</ol>
  {!['cancelado','concluido','expirado','recusado'].includes(r.estado)&&<>
   {r.estado==='aguardando_encaixe'&&<button disabled={ocupado} onClick={()=>void agir('oferecer_encaixe')}>Oferecer encaixe</button>}{['aguardando_encaixe','encaixe_ofertado'].includes(r.estado)&&<button disabled={ocupado} onClick={()=>void agir('recusar_encaixe')}>Não consigo atender</button>}
   {r.estado==='encaixe_ofertado'&&r.encaixe?.contraproposta&&<button disabled={ocupado} onClick={()=>void agir('aceitar_encaixe')}>Aceitar contraproposta do cliente</button>}{r.estado==='solicitado'&&<button disabled={ocupado} onClick={()=>void agir('confirmar')}>Confirmar horário</button>}
   {r.estado==='confirmado'&&<button disabled={ocupado} onClick={()=>void agir('iniciar')}>Iniciar atendimento</button>}
   {r.estado==='em_atendimento'&&<button disabled={ocupado} onClick={()=>void agir('concluir')}>Concluir atendimento</button>}
   <label>Mensagem ao cliente<textarea maxLength={1000} value={mensagem} onChange={e=>setMensagem(e.target.value)}/></label><button disabled={ocupado||!mensagem.trim()} onClick={()=>void agir('mensagem',{texto:mensagem})}>Enviar mensagem</button>
   {!['aguardando_encaixe','encaixe_ofertado'].includes(r.estado)&&<><label>Minutos de atraso<input type="number" min={1} max={180} value={minutos} onChange={e=>setMinutos(Number(e.target.value))}/></label><button disabled={ocupado||!Number.isInteger(minutos)||minutos<1||minutos>180} onClick={()=>void agir('atraso',{minutos})}>Avisar atraso</button></>}
   <button disabled={ocupado} onClick={()=>void agir('cancelar')}>Cancelar atendimento</button>
  </>}{r.estado==='concluido'&&<section aria-label="Próximo atendimento"><h4>Lembrar próximo atendimento</h4>{r.retorno&&<p>Retorno previsto: {data(r.retorno.em)}</p>}<label>Data do lembrete<input type="date" value={dataRetorno} onChange={e=>setDataRetorno(e.target.value)}/></label><button type="button" disabled={ocupado||!dataRetorno} onClick={()=>void agir('lembrar_retorno',{inicio:+new Date(dataRetorno+'T09:00:00-03:00')})}>Programar lembrete</button><p>O lembrete não reserva horário. Envio externo depende de autorização e configuração.</p></section>}{pagamento&&<section aria-label="Recebimento do atendimento"><h4>Conferência de pagamento</h4><p role="status">{pagamento.comprovante?'Comprovante anexado pelo cliente.':'Nenhum comprovante foi encaminhado pelo cliente.'}</p>{pagamento.comprovante&&<details open><summary>Visualizar comprovante</summary><img alt="Comprovante de pagamento enviado pelo cliente" src={'data:'+pagamento.comprovante.formato+';base64,'+pagamento.comprovante.conteudo} style={{display:'block',maxWidth:'100%',maxHeight:'60vh',objectFit:'contain'}}/><small>Enviado em {data(pagamento.comprovante.enviadoEm)}. Não comprova por si só o crédito.</small></details>}<p>Destino: {pagamento.destino==='estabelecimento'?'Conta do estabelecimento':'Conta individual do profissional'}</p>{pagamento.confirmado?<p>Confirmado: {rotuloRecebimento[pagamento.confirmado.modalidade]} · {moeda(pagamento.confirmado.valorCentavos)}</p>:(r.estado==='concluido'||pagamento.momento==='agora')?<form onSubmit={e=>{e.preventDefault();void confirmarPagamento()}}><label>Modalidade<select value={modalidade} onChange={e=>{setModalidade(e.target.value as ModalidadeRecebimento);setConferido(false)}}>{pagamento.modalidades.filter(m=>r.estado==='concluido'||m==='pix').map(m=><option key={m} value={m}>{rotuloRecebimento[m]}</option>)}</select></label><label>Valor recebido (R$)<input type="number" required min=".01" max="100000" step=".01" value={valor} onChange={e=>{setValor(e.target.value);setConferido(false)}}/></label><p>Você confirmou o recebimento no aplicativo do banco, na maquininha ou em dinheiro? O valor será registrado na gestão comercial deste site.</p><label><input type="checkbox" checked={conferido} onChange={e=>setConferido(e.target.checked)}/> Conferi o recebimento e o valor efetivo.</label><button type="submit" disabled={ocupado||!conferido||modalidade==='pix'&&pagamento.comprovantePix==='obrigatorio'&&!pagamento.comprovante||!Number.isFinite(Number(valor))||Number(valor)<=0||!pagamento.modalidades.includes(modalidade)||r.estado!=='concluido'&&modalidade!=='pix'}>Confirmar pagamento manualmente</button></form>:<p>Aguardando conclusão do atendimento.</p>}</section>}</section>}
 </section>
}
