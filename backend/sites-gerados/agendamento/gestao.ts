import type {RepositorioAgenda, EstadoAgenda} from './repositorio.js'
import {atualizarEncaixes,expirarEncaixes,chamadasProfissional,type ConfigAgendaReal} from './servico.js'
import {normalizarCelular} from './telefone.js'

export interface DistribuicaoAgenda { modo:'automatico'|'manual'; ordem:string[]; respostaMin:number; antecedenciaMin:number }
export interface ConfigPrivadaAgenda {
 distribuicao?:DistribuicaoAgenda
 comercial:string
 profissionais:{id:string;telefone:string;aceitaWhatsApp:boolean;emailConta?:string}[]
 lembretes:number[]
}
export const configPrivadaVazia=():ConfigPrivadaAgenda=>({comercial:'',profissionais:[],lembretes:[60,15]})
export class GestaoAgenda{
 constructor(private repo:RepositorioAgenda,private agora=()=>Date.now()){}
 async listar(siteId:string,c?:ConfigAgendaReal){
  const a=await this.repo.alterar(siteId,a=>{if(c)atualizarEncaixes(a,c,this.agora());else expirarEncaixes(a,this.agora());return a})
  return {
   reservas:a.reservas.map(({reserva,nome,servicoId,servicoNome,valorAgendadoCentavos,arquivamento,comprovantePix})=>({reserva,nome,servicoId,servicoNome,valorAgendadoCentavos,arquivado:!!arquivamento,comprovanteEnviado:!!comprovantePix,pago:!!a.recebimentos?.some(r=>r.reservaId===reserva.id&&r.canceladoEm===undefined)})).sort((x,y)=>x.reserva.inicio-y.reserva.inicio),
   avisos:a.avisos.map(({chave,reservaId,evento,destinatario,enviarEm,situacao,motivo,entrega})=>({chave,reservaId,evento,destinatario,enviarEm,situacao,motivo,entrega})),
   config:a.configPrivada??configPrivadaVazia()
  }
 }
 async detalhes(siteId:string,id:string){
  const a=await this.repo.ler(siteId),reg=a.reservas.find(x=>x.reserva.id===id)
  if(!reg)throw new Error('NAO_ENCONTRADO')
  return {reserva:reg.reserva,nome:reg.nome,servicoId:reg.servicoId,servicoNome:reg.servicoNome,valorAgendadoCentavos:reg.valorAgendadoCentavos??null,momentoPagamento:reg.momentoPagamento,comprovante:reg.comprovantePix??null,arquivamento:reg.arquivamento??null,recebimentos:(a.recebimentos??[]).filter(r=>r.reservaId===id),eventos:a.eventos.filter(e=>e.reservaId===id)}
 }
 async arquivar(siteId:string,id:string,usuarioId:string,motivo:string,revisao:number){
  if(!usuarioId||!motivo.trim()||motivo.trim().length>300)throw new Error('DADOS_INVALIDOS')
  await this.repo.alterar(siteId,a=>{
   const reg=a.reservas.find(x=>x.reserva.id===id)
   if(!reg)throw new Error('NAO_ENCONTRADO')
   if(reg.arquivamento||reg.reserva.revisao!==revisao)throw new Error('REVISAO_CONFLITANTE')
   if(!['concluido','cancelado','recusado','expirado'].includes(reg.reserva.estado))throw new Error('TRANSICAO_INVALIDA')
   reg.arquivamento={em:this.agora(),usuarioId,motivo:motivo.trim()}
   reg.reserva.revisao++
  })
  return this.detalhes(siteId,id)
 }
 async listarProfissional(siteId:string,profissionalId:string,c?:ConfigAgendaReal){
  const a=await this.repo.alterar(siteId,a=>{if(c)atualizarEncaixes(a,c,this.agora());else expirarEncaixes(a,this.agora());return a})
  return {chamadas:c?chamadasProfissional(a,c,profissionalId,this.agora()):[],reservas:a.reservas.filter(x=>x.reserva.profissionalId===profissionalId).map(({reserva,nome,servicoId,comprovantePix,momentoPagamento})=>({reserva,nome,servicoId,...(c?.recebimentos?{pagamento:{comprovanteEnviado:!!comprovantePix,confirmado:!!a.recebimentos?.some(r=>r.reservaId===reserva.id&&r.canceladoEm===undefined),momento: momentoPagamento}}:{})})).sort((x,y)=>x.reserva.inicio-y.reserva.inicio)}
 }
 async configurar(siteId:string,config:ConfigPrivadaAgenda,ids:readonly string[]){
  const comercial=config.comercial?normalizarCelular(config.comercial):''
  if(comercial===undefined||!Array.isArray(config.profissionais)||config.profissionais.length>20||!Array.isArray(config.lembretes)||config.lembretes.length>12||config.lembretes.some(n=>!Number.isInteger(n)||n<5||n>10080))throw new Error('DADOS_INVALIDOS')
  const dist=config.distribuicao
  if(dist&&(!['automatico','manual'].includes(dist.modo)||!Array.isArray(dist.ordem)||new Set(dist.ordem).size!==dist.ordem.length||dist.ordem.some(id=>!ids.includes(id))||dist.modo==='manual'&&(!dist.ordem.length||dist.ordem.length!==ids.length)||!Number.isInteger(dist.respostaMin)||dist.respostaMin<1||dist.respostaMin>15||![5,10,15,30].includes(dist.antecedenciaMin)))throw new Error('DADOS_INVALIDOS')
  const profissionais=config.profissionais.map(p=>{
   const telefone=p.telefone?normalizarCelular(p.telefone):''
   if(!ids.includes(p.id)||telefone===undefined||typeof p.aceitaWhatsApp!=='boolean'||(p.aceitaWhatsApp&&!telefone))throw new Error('DADOS_INVALIDOS')
   const emailConta=p.emailConta?.trim().toLowerCase()??''
   if(emailConta&&(emailConta.length>254||!/^\S+@\S+\.\S+$/.test(emailConta)))throw new Error('DADOS_INVALIDOS')
   return {id:p.id,telefone,aceitaWhatsApp:p.aceitaWhatsApp,...(emailConta?{emailConta}:{})}
  })
  const emails=profissionais.flatMap(p=>p.emailConta?[p.emailConta]:[])
  if(new Set(emails).size!==emails.length)throw new Error('DADOS_INVALIDOS')
  if(new Set(profissionais.map(p=>p.id)).size!==profissionais.length)throw new Error('DADOS_INVALIDOS')
  return this.repo.alterar(siteId,a=>{
   const anterior=a.configPrivada
   a.configPrivada={comercial,profissionais,...(dist?{distribuicao:{...dist,ordem:[...dist.ordem]}}:{}),lembretes:[...new Set(config.lembretes)].sort((a,b)=>b-a)}
   for(const x of a.reservas)if(!profissionais.find(p=>p.id===x.reserva.profissionalId)?.aceitaWhatsApp||anterior?.profissionais.find(p=>p.id===x.reserva.profissionalId)?.telefone!==profissionais.find(p=>p.id===x.reserva.profissionalId)?.telefone){
    x.reserva.profissionalAceitaWhatsApp=false
    for(const av of a.avisos)if(av.reservaId===x.reserva.id&&av.destinatario==='profissional'&&av.situacao==='pendente')av.situacao='cancelado'
   }
   return a.configPrivada
  })
 }
}
export function preferenciasAgenda(a:EstadoAgenda){return a.configPrivada??configPrivadaVazia()}
