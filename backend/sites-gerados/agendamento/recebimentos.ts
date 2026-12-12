import {randomUUID} from 'node:crypto'
import type {RepositorioAgenda, EstadoAgenda} from './repositorio.js'
import type {ConfigAgendaReal} from './servico.js'
import {validarAcesso} from './acesso-conversa.js'
import {configRecebimentosVazia,modalidadesRecebimento,type ConfigRecebimentos,type DestinoPix,type ModalidadeRecebimento,type RecebimentoConfirmado,type RecebimentoPublico} from '../../../frontend/sites-gerados/componentes/agendamento/agendamento.js'

const invalido=()=>{throw new Error('DADOS_INVALIDOS')}
const ausente=()=>{throw new Error('NAO_ENCONTRADO')}
const habilitado=(c:ConfigAgendaReal)=>{if(c.recebimentos!==true)ausente()}
function validarPix(p:DestinoPix,obrigatorio:boolean):DestinoPix{
 const titular=p.titular.trim(),chave=p.chave.trim()
 if(titular.length>120||chave.length>254)invalido()
 if(!chave&&!titular&&!obrigatorio)return {titular:'',chave:''}
 // Validação de formato apenas. O banco é responsável por confirmar o titular e a chave.
 if(!titular||!(/^[0-9]{11}$|^[0-9]{14}$|^\+[1-9][0-9]{7,14}$|^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(chave)||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(chave)))invalido()
 return {titular,chave}
}
const ativo=(a:EstadoAgenda,id:string)=>(a.recebimentos??[]).find(x=>x.reservaId===id&&x.canceladoEm===undefined)
export class RecebimentosAgenda{
 constructor(private repo:RepositorioAgenda,private agora=()=>Date.now()){}
 async listar(siteId:string,c:ConfigAgendaReal){
  habilitado(c)
  const a=await this.repo.ler(siteId)
  return {config:a.configRecebimentos??configRecebimentosVazia(),registros:a.recebimentos??[],atendimentos:a.reservas.filter(x=>x.reserva.estado==='concluido').map(x=>({id:x.reserva.id,nome:x.nome,profissionalId:x.reserva.profissionalId,servicoId:x.servicoId,inicio:x.reserva.inicio}))}
 }
 async configurar(siteId:string,c:ConfigAgendaReal,config:ConfigRecebimentos){
  habilitado(c)
  const modalidades=[...new Set(config.modalidades)]
  if(modalidades.some(m=>!modalidadesRecebimento.includes(m))||!['estabelecimento','profissional'].includes(config.destino)||(config.destino==='profissional'&&!config.diretoAutorizado))invalido()
  const ids=c.profissionais.map(p=>p.id)
  if(new Set(config.profissionais.map(p=>p.id)).size!==config.profissionais.length||config.profissionais.some(p=>!ids.includes(p.id)))invalido()
  const pixAtivo=modalidades.includes('pix')
  const pix=validarPix(config.pix,pixAtivo&&config.destino==='estabelecimento')
  const profissionais=config.profissionais.map(p=>{
   if(p.comissaoBps!==null&&(!Number.isInteger(p.comissaoBps)||p.comissaoBps<0||p.comissaoBps>10000))invalido()
   return {id:p.id,comissaoBps:p.comissaoBps,pix:validarPix(p.pix,pixAtivo&&config.destino==='profissional')}
  })
  if(pixAtivo&&config.destino==='profissional'&&ids.some(id=>!profissionais.some(p=>p.id===id&&p.pix.chave)))invalido()
  return this.repo.alterar(siteId,a=>{a.configRecebimentos={modalidades,destino:config.destino,diretoAutorizado:config.diretoAutorizado,pix,profissionais};return a.configRecebimentos})
 }
 async confirmar(siteId:string,c:ConfigAgendaReal,reservaId:string,usuarioId:string,modalidade:ModalidadeRecebimento,valorCentavos:number){
  habilitado(c)
  if(!usuarioId||!Number.isSafeInteger(valorCentavos)||valorCentavos<=0||valorCentavos>10000000)invalido()
  return this.repo.alterar(siteId,a=>{
   const r=a.reservas.find(x=>x.reserva.id===reservaId)
   if(!r||r.reserva.estado!=='concluido')throw new Error('TRANSICAO_INVALIDA')
   if(ativo(a,reservaId))throw new Error('REVISAO_CONFLITANTE')
   const config=a.configRecebimentos
   if(!config||!config.modalidades.includes(modalidade))throw new Error('DADOS_INVALIDOS')
   if(config.destino==='profissional'&&(!config.diretoAutorizado||!c.profissionais.some(p=>p.id===r.reserva.profissionalId)))throw new Error('DADOS_INVALIDOS')
   const p=config.profissionais.find(p=>p.id===r.reserva.profissionalId)
   if(modalidade==='pix'&&!(config.destino==='profissional'?p?.pix.chave:config.pix.chave))throw new Error('DADOS_INVALIDOS')
   const comissaoBps=p?.comissaoBps??null
   const parte=comissaoBps===null?null:Math.round(valorCentavos*comissaoBps/10000)
   const registro:RecebimentoConfirmado={id:randomUUID(),reservaId,profissionalId:r.reserva.profissionalId,servicoId:r.servicoId,modalidade,valorCentavos,destino:config.destino,comissaoBps,profissionalCentavos:parte,estabelecimentoCentavos:parte===null?null:valorCentavos-parte,confirmadoEm:this.agora(),confirmadoPor:usuarioId}
   ;(a.recebimentos??=[]).push(registro)
   return registro
  })
 }
 async cancelarRegistro(siteId:string,c:ConfigAgendaReal,id:string,usuarioId:string,motivo:string){
  habilitado(c)
  if(!usuarioId||!motivo.trim()||motivo.trim().length>300)invalido()
  return this.repo.alterar(siteId,a=>{
   const r=(a.recebimentos??[]).find(x=>x.id===id)
   if(!r)throw new Error('NAO_ENCONTRADO')
   if(r.canceladoEm!==undefined)throw new Error('REVISAO_CONFLITANTE')
   r.canceladoEm=this.agora();r.canceladoPor=usuarioId;r.motivoCancelamento=motivo.trim()
   return r
  })
 }
 async consultarCliente(siteId:string,c:ConfigAgendaReal,id:string,token:string):Promise<RecebimentoPublico>{
  habilitado(c)
  const a=await this.repo.ler(siteId),reg=a.reservas.find(x=>x.reserva.id===id)
  if(!reg||!validarAcesso(reg.acesso,token,siteId,id,this.agora()))throw new Error('NAO_ENCONTRADO')
  const confirmado=ativo(a,id)
  if(confirmado)return {modalidades:[],confirmado:{modalidade:confirmado.modalidade,valorCentavos:confirmado.valorCentavos,confirmadoEm:confirmado.confirmadoEm}}
  const config=a.configRecebimentos
  if(!config||reg.reserva.estado!=='concluido')return {modalidades:[]}
  const pix=config.destino==='estabelecimento'?config.pix:config.diretoAutorizado?config.profissionais.find(p=>p.id===reg.reserva.profissionalId)?.pix:undefined
  return {modalidades:config.modalidades.filter(m=>m!=='pix'||!!pix?.chave),...(config.modalidades.includes('pix')&&pix?.chave?{pix}:{})}
 }
}
