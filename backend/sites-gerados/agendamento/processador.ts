import {createHmac,createHash} from 'node:crypto'
import {atualizarEncaixes,expirarEncaixes,type ConfigAgendaReal} from './servico.js'
import {FilaAgenda,type Entrega} from './fila.js'
import type {RepositorioAgenda} from './repositorio.js'
import type {Evento} from './fluxo.js'
import {enviarWhatsApp,type ConfigWhatsApp,type MensagemWhatsApp,type ResultadoWhatsApp} from './whatsapp.js'
import {normalizarCelular} from './telefone.js'

type Modelos=Partial<Record<Evento,{cliente:string;profissional:string}>>
export interface ConfigProcessador {
 provedor:ConfigWhatsApp
 chaveLinks:string
 modelos:Modelos
 // Piloto exige uma lista explícita. Nunca inferir destinatário a partir de dados públicos.
 destinatariosPermitidos:readonly string[]
}
const hash=(token:string)=>createHash('sha256').update(token).digest('hex')
const textoEvento=(e:Entrega)=>e.aviso.evento==='lembrete'?String(e.aviso.antecedencia)+' minutos antes':e.aviso.evento==='atraso'?String(e.evento?.minutos??0)+' minutos de atraso':e.aviso.evento
export class ProcessadorAgenda{
 private fila:FilaAgenda
 constructor(private repo:RepositorioAgenda,private config:ConfigProcessador,private transporte:typeof fetch,private agora=()=>Date.now()){
  this.fila=new FilaAgenda(repo,agora)
 }
 private async preparar(siteId:string,e:Entrega):Promise<MensagemWhatsApp|undefined>{
  return this.repo.alterar(siteId,a=>{
   expirarEncaixes(a,this.agora())
   const av=a.avisos.find(x=>x.chave===e.aviso.chave&&x.tentativa===e.tentativa&&x.situacao==='enviando')
   const reg=a.reservas.find(x=>x.reserva.id===e.registro.reserva.id)
   if(!av||!reg)return undefined
   const r=reg.reserva,p=a.configPrivada?.profissionais.find(x=>x.id===r.profissionalId)
   const cliente=av.destinatario==='cliente'
   if((av.evento==='lembrete_retorno'&&(r.estado!=='concluido'||r.retorno?.em!==av.enviarEm))||(av.evento==='encaixe_ofertado'&&r.estado!=='encaixe_ofertado')||(['cancelado','concluido','expirado','recusado'].includes(r.estado)&&!['cancelado','concluido','encaixe_expirado','encaixe_recusado','presenca_recusada','lembrete_retorno'].includes(av.evento))||
     (av.evento==='lembrete'&&(r.estado!=='confirmado'||this.agora()>=r.inicio||av.enviarEm!==r.inicio-(av.antecedencia??0)*60000))||
     !(cliente?r.clienteAceitaWhatsApp:r.profissionalAceitaWhatsApp&&p?.aceitaWhatsApp)){
    av.situacao='cancelado';return undefined
   }
   const destinatario=normalizarCelular(cliente?reg.telefone:p?.telefone??'')
   const modelo=this.config.modelos[av.evento]?.[av.destinatario]
   if(!destinatario||!this.config.destinatariosPermitidos.includes(destinatario)||!modelo||this.config.chaveLinks.length<32){
    av.situacao='bloqueado';av.motivo='DESTINATARIO_OU_MODELO_NAO_CONFIGURADO';return undefined
   }
   let sufixoLink:string|undefined
   // O link de cliente não é compartilhado com o profissional. O hash secundário
   // preserva o acesso original do navegador, sem guardar a credencial em texto.
   if(cliente&&reg.acesso.expiraEm>this.agora()&&!reg.acesso.revogado){
    const token=createHmac('sha256',this.config.chaveLinks).update(JSON.stringify(['agenda-cliente-v1',siteId,r.id])).digest('base64url')
    reg.acesso.hashNotificacao=hash(token)
    sufixoLink=r.id+'.'+token
   }
   return {destinatario,modelo,idioma:'pt_BR',parametros:[textoEvento(e),new Date(r.inicio).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})],...(sufixoLink?{sufixoLink}:{})}
  })
 }
 async processar(siteId:string,limite=20,c?:ConfigAgendaReal){
  if(c)await this.repo.alterar(siteId,a=>atualizarEncaixes(a,c,this.agora()))
  const resultados:ResultadoWhatsApp[]=[]
  for(let i=0;i<Math.min(100,Math.max(0,limite));i++){
   const e=await this.fila.reservar(siteId);if(!e)break
   const mensagem=await this.preparar(siteId,e);if(!mensagem)continue
   const resultado=await enviarWhatsApp(this.config.provedor,mensagem,this.transporte)
   await this.fila.registrarResultado(siteId,e.aviso.chave,e.tentativa,resultado)
   resultados.push(resultado)
  }
  return resultados
 }
}
