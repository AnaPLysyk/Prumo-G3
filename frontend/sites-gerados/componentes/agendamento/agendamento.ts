export interface ConfigAgendamento {
  demonstrativo: boolean
 recebimentos?: boolean
  abertura: string
  fechamento: string
  dias: number[]
  intervalo: number
  whatsapp?: string
  servicos: {id:string;nome:string;precoCentavos:number;duracao:number}[]
  profissionais: {id:string;nome:string}[]
}
export interface ReservaDemo { id:string; data:string; horario:string; profissional:string; servico:string; duracao:number; status:'solicitado'|'confirmado'|'cancelado'; nome:string; canceladoEm?:number }
export const minutos=(h:string)=>{const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(h);return m?Number(m[1])*60+Number(m[2]):NaN}
export const horario=(m:number)=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
export const diaLocal=(agora=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(agora)
export function horariosDisponiveis(c:ConfigAgendamento,data:string,profissional:string,servico:string,reservas:ReservaDemo[],agora=new Date()){
 const s=c.servicos.find(x=>x.id===servico),d=new Date(data+'T12:00:00-03:00')
 if(!s||!c.profissionais.some(p=>p.id===profissional)||!/^\d{4}-\d{2}-\d{2}$/.test(data)||!Number.isFinite(+d)||diaLocal(d)!==data||data<diaLocal(agora)||!c.dias.includes(d.getUTCDay())||!Number.isInteger(c.intervalo)||c.intervalo<5||s.duracao<5)return []
 const a=minutos(c.abertura),b=minutos(c.fechamento),res:{hora:string;disponivel:boolean}[]=[]
 if(!Number.isFinite(a+b)||b<=a)return []
 for(let t=a;t+s.duracao<=b;t+=c.intervalo){
  const hora=horario(t),passou=+new Date(data+'T'+hora+':00-03:00')<=+agora
  const ocupado=reservas.some(r=>r.data===data&&r.profissional===profissional&&r.status!=='cancelado'&&t<minutos(r.horario)+r.duracao&&t+s.duracao>minutos(r.horario))
  res.push({hora,disponivel:!passou&&!ocupado})
 }
 return res
}
export const moeda=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100)
// Serviço sem valor fixo ("Consultar") entra na agenda com preço 0: mostra o texto em vez de R$ 0,00.
export const precoDoServico=(centavos:number|undefined)=>centavos===0?'Consultar':moeda(centavos??0)
export function mensagemReserva(r:ReservaDemo,c:ConfigAgendamento){
 return ['Olá! Gostaria de solicitar um horário.', 'Serviço: '+(c.servicos.find(s=>s.id===r.servico)?.nome??r.servico),'Profissional: '+(c.profissionais.find(p=>p.id===r.profissional)?.nome??r.profissional),'Data: '+r.data.split('-').reverse().join('/'),'Horário: '+r.horario,'Nome: '+r.nome,'Aguardo confirmação da barbearia.'].join('\n')
}
export function linkWhatsapp(c:ConfigAgendamento,r:ReservaDemo){const n=c.whatsapp?.replace(/\D/g,'');return n&&/^55\d{10,11}$/.test(n)?'https://wa.me/'+n+'?text='+encodeURIComponent(mensagemReserva(r,c)):undefined}
export const agendaPadrao:ConfigAgendamento={demonstrativo:true,abertura:'09:00',fechamento:'19:00',dias:[1,2,3,4,5,6],intervalo:30,servicos:[{id:'corte',nome:'Corte clássico',precoCentavos:4500,duracao:30},{id:'degrade',nome:'Corte degradê',precoCentavos:5500,duracao:45},{id:'barba',nome:'Barba completa',precoCentavos:3500,duracao:30},{id:'combo',nome:'Corte + barba',precoCentavos:7500,duracao:60}],profissionais:[{id:'leo',nome:'Léo'},{id:'rafa',nome:'Rafael'}]}

/** Registro manual do negócio, independente das assinaturas do Prumo. Valores em centavos. */
export const modalidadesRecebimento = ['pix','credito','debito','dinheiro'] as const
export type ModalidadeRecebimento = typeof modalidadesRecebimento[number]
export const rotuloRecebimento: Record<ModalidadeRecebimento,string> = {pix:'Pix',credito:'Cartão de crédito',debito:'Cartão de débito',dinheiro:'Dinheiro'}
export interface DestinoPix { titular:string; chave:string }
export interface ConfigRecebimentos {
 antecipado?:boolean
 profissionalConfirma?:boolean
 comprovantePix?:'opcional'|'obrigatorio'|'nenhum'
 modalidades:ModalidadeRecebimento[]
 destino:'estabelecimento'|'profissional'
 diretoAutorizado:boolean
 pix:DestinoPix
 profissionais:{id:string;pix:DestinoPix;comissaoBps:number|null}[]
}
export interface RecebimentoConfirmado {
 id:string; reservaId:string; profissionalId:string; servicoId:string
 modalidade:ModalidadeRecebimento; valorCentavos:number; destino:ConfigRecebimentos['destino']
 comissaoBps:number|null; profissionalCentavos:number|null; estabelecimentoCentavos:number|null
 confirmadoEm:number; confirmadoPor:string
 comprovanteId?:string|null; conferidoNoRecebedor?:true
 canceladoEm?:number; canceladoPor?:string; motivoCancelamento?:string
}
export interface ComprovantePrivado {id:string;formato:'image/jpeg'|'image/png';conteudo:string;enviadoEm:number}
export interface RecebimentoPublico {
 comprovantePix?:ConfigRecebimentos['comprovantePix']; comprovanteEnviado?:boolean
 antecipado?:boolean
 momento?:'agora'|'atendimento'
 modalidades:ModalidadeRecebimento[]; pix?:DestinoPix
 confirmado?:{modalidade:ModalidadeRecebimento;valorCentavos:number;confirmadoEm:number}
}
export const configRecebimentosVazia = ():ConfigRecebimentos => ({modalidades:[],destino:'estabelecimento',diretoAutorizado:false,pix:{titular:'',chave:''},profissionais:[]})
