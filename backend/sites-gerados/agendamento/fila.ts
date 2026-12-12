import {randomUUID} from 'node:crypto'
import type {RepositorioAgenda, AvisoPersistido, RegistroReserva, RegistroEvento} from './repositorio.js'
import {terminal} from './fluxo.js'
import {expirarEncaixes} from './servico.js'
import type {ResultadoWhatsApp} from './whatsapp.js'

export type Entrega = {aviso:AvisoPersistido; registro:RegistroReserva; evento?:RegistroEvento; tentativa:string}
// Reserva e outbox são alteradas na mesma transação. Nunca repetir automaticamente uma entrega incerta.
export class FilaAgenda {
 constructor(private repo:RepositorioAgenda,private agora=()=>Date.now()){}
 async reservar(siteId:string):Promise<Entrega|undefined>{
  const agora=this.agora()
  return this.repo.alterar(siteId,a=>{
   expirarEncaixes(a,agora)
   for(const av of a.avisos){
    if(av.situacao==='enviando'&&av.reservadoEm!==undefined&&av.reservadoEm<agora-60000){av.situacao='incerto';av.motivo='WORKER_INTERROMPIDO'}
    if(av.situacao!=='pendente'||av.enviarEm>agora)continue
    const reg=a.reservas.find(x=>x.reserva.id===av.reservaId),r=reg?.reserva
    if(!reg||!r){av.situacao='cancelado';continue}
    const consentiu=av.destinatario==='cliente'?r.clienteAceitaWhatsApp:r.profissionalAceitaWhatsApp
    if((av.evento==='lembrete_retorno'&&(r.estado!=='concluido'||r.retorno?.em!==av.enviarEm))||!consentiu||(av.evento==='encaixe_ofertado'&&r.estado!=='encaixe_ofertado')||(av.evento==='lembrete'&&(r.estado!=='confirmado'||agora>=r.inicio||av.enviarEm!==r.inicio-(av.antecedencia??0)*60000))||(terminal(r)&&!['cancelado','concluido','encaixe_expirado','encaixe_recusado','presenca_recusada','lembrete_retorno'].includes(av.evento))){
     av.situacao='cancelado';continue
    }
    const tentativa=randomUUID()
    av.situacao='enviando';av.tentativa=tentativa;av.reservadoEm=agora
    const evento=a.eventos.find(e=>e.reservaId===av.reservaId&&e.revisao===av.revisao&&e.evento===av.evento)
    return {aviso:av,registro:reg,evento,tentativa}
   }
   return undefined
  })
 }
 async registrarResultado(siteId:string,chave:string,tentativa:string,r:ResultadoWhatsApp){
  return this.repo.alterar(siteId,a=>{
   const av=a.avisos.find(x=>x.chave===chave)
   if(!av||av.tentativa!==tentativa||av.situacao!=='enviando')return false
   av.situacao=r.estado
   if(r.estado==='aceito')av.idProvedor=r.idProvedor
   else av.motivo=r.motivo
   return true
  })
 }
}
