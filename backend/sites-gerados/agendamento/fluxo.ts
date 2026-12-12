// Núcleo de domínio: sem transporte, sem envio externo e sem estado global.
export type Estado = 'solicitado' | 'confirmado' | 'em_atendimento' | 'concluido' | 'cancelado' | 'aguardando_encaixe' | 'encaixe_ofertado' | 'expirado' | 'recusado'
export type Papel = 'cliente' | 'profissional' | 'gestor'
export type Evento = 'agendado' | 'confirmado' | 'reagendado' | 'cancelado' | 'atraso' | 'mensagem' | 'lembrete' | 'inicio' | 'concluido' | 'encaixe_solicitado' | 'encaixe_ofertado' | 'encaixe_recusado' | 'encaixe_expirado' | 'encaixe_dispensa_profissional' | 'encaixe_repassado' | 'presenca_confirmada' | 'presenca_recusada' | 'encaixe_contraproposto' | 'lembrete_retorno'
export interface Reserva {
 id: string; siteId: string; profissionalId: string; clienteId: string
 inicio: number; fim: number; estado: Estado; revisao: number
 retorno?:{em:number;criadoEm:number;papel:'profissional'|'gestor'};
 presenca?: {situacao:'confirmada'|'recusada';em:number};
 encaixe?: { solicitadoEm:number; limite:number; ofertaAte?:number; contraproposta?:boolean; chamada?:{ recusas:string[]; precoCentavos:number; servicoNome:string; sequencia?:{ordem:string[];indice:number;ate:number;respostaMin:number;antecedenciaMin:number} } }; lembretes: number[]; clienteAceitaWhatsApp: boolean; profissionalAceitaWhatsApp: boolean
}
export interface Aviso {
 chave: string; siteId: string; reservaId: string; revisao: number
 evento: Evento; destinatario: 'cliente' | 'profissional'; enviarEm: number
 antecedencia?: number
}
export type Comando =
 | { tipo: 'confirmar' | 'cancelar' | 'iniciar' | 'concluir'; papel: Papel }
 | { tipo: 'reagendar'; papel: Papel; inicio: number; fim: number }
 | { tipo: 'atraso'; papel: Papel; minutos: number }
 | { tipo: 'mensagem'; papel: Papel; texto: string }
export const terminal = (r: Reserva) => ['cancelado','concluido','expirado','recusado'].includes(r.estado)
export const intervaloValido = (inicio: number, fim: number, agora: number) =>
 Number.isSafeInteger(inicio) && Number.isSafeInteger(fim) && inicio > agora && fim > inicio && fim-inicio <= 8*3600000
export function semConflito(r: Reserva, existentes: readonly Reserva[]) {
 return !existentes.some(x => x.id !== r.id && x.siteId === r.siteId && x.profissionalId === r.profissionalId && !terminal(x) && x.estado!=='aguardando_encaixe' && r.inicio < x.fim && r.fim > x.inicio)
}
export function avisos(r: Reserva, evento: Evento, agora: number, antecedencia?: number, alvo?: Aviso['destinatario']): Aviso[] {
 const destinatarios: Aviso['destinatario'][] = alvo ? [alvo] : ['cliente','profissional']
 return destinatarios.filter(d=>d==='cliente'?r.clienteAceitaWhatsApp:r.profissionalAceitaWhatsApp).map(destinatario=>({
  chave:[r.siteId,r.id,r.revisao,evento,destinatario,antecedencia??''].join(':'),siteId:r.siteId,reservaId:r.id,revisao:r.revisao,evento,destinatario,enviarEm:agora,...(antecedencia===undefined?{}:{antecedencia})
 }))
}
export function lembretes(r: Reserva, agora: number): Aviso[] {
 if(r.estado!=='confirmado')return []
 return [...new Set(r.lembretes)].filter(m=>Number.isInteger(m)&&m>=5&&m<=10080&&r.inicio-m*60000>agora)
  .flatMap(m=>avisos(r,'lembrete',r.inicio-m*60000,m))
}
export function criarReserva(r: Reserva, existentes: readonly Reserva[], agora: number) {
 if(r.estado!=='solicitado'||r.revisao!==1||!intervaloValido(r.inicio,r.fim,agora)||!semConflito(r,existentes))throw new Error('RESERVA_INVALIDA_OU_CONFLITO')
 return {reserva:{...r},avisos:avisos(r,'agendado',agora)}
}
export function aplicarComando(r: Reserva, cmd: Comando, existentes: readonly Reserva[], agora: number, revisaoEsperada: number) {
 if(r.revisao!==revisaoEsperada)throw new Error('REVISAO_CONFLITANTE')
 if(terminal(r))throw new Error('RESERVA_ENCERRADA')
 if(['aguardando_encaixe','encaixe_ofertado'].includes(r.estado)&&!['cancelar','mensagem'].includes(cmd.tipo))throw new Error('TRANSICAO_INVALIDA')
 const n:Reserva={...r,revisao:r.revisao+1}
 const equipe=cmd.papel==='profissional'||cmd.papel==='gestor'
 let evento:Evento; let alvo:Aviso['destinatario']|undefined
 switch(cmd.tipo){
  case 'confirmar':if(!equipe||r.estado!=='solicitado'||r.inicio<=agora)throw new Error('TRANSICAO_INVALIDA');n.estado='confirmado';evento='confirmado';break
  case 'cancelar':n.estado='cancelado';evento='cancelado';break
  case 'iniciar':if(!equipe||r.estado!=='confirmado')throw new Error('TRANSICAO_INVALIDA');n.estado='em_atendimento';evento='inicio';break
  case 'concluir':if(!equipe||r.estado!=='em_atendimento')throw new Error('TRANSICAO_INVALIDA');n.estado='concluido';evento='concluido';break
  case 'reagendar':if(r.estado==='em_atendimento'||!intervaloValido(cmd.inicio,cmd.fim,agora))throw new Error('TRANSICAO_INVALIDA');n.inicio=cmd.inicio;n.fim=cmd.fim;n.estado='solicitado';delete n.presenca;if(!semConflito(n,existentes))throw new Error('HORARIO_OCUPADO');evento='reagendado';break
  case 'atraso':if(!Number.isInteger(cmd.minutos)||cmd.minutos<1||cmd.minutos>180||r.estado==='em_atendimento')throw new Error('ATRASO_INVALIDO');evento='atraso';alvo=cmd.papel==='cliente'?'profissional':'cliente';break
  case 'mensagem':if(!cmd.texto.trim()||cmd.texto.length>1000)throw new Error('MENSAGEM_INVALIDA');evento='mensagem';alvo=cmd.papel==='cliente'?'profissional':'cliente';break
 }
 return {reserva:n,avisos:[...avisos(n,evento,agora,undefined,alvo),...lembretes(n,agora)]}
}
// O worker deve verificar estado/revisão novamente antes de entregar lembretes.
export function lembreteAindaValido(a: Aviso, r: Reserva, agora: number) {
 return a.evento==='lembrete'&&a.siteId===r.siteId&&a.reservaId===r.id&&a.revisao===r.revisao&&r.estado==='confirmado'&&a.enviarEm<=agora&&agora<r.inicio&&(a.destinatario==='cliente'?r.clienteAceitaWhatsApp:r.profissionalAceitaWhatsApp)
}
