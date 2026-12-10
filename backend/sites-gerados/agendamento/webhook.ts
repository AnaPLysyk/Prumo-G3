import {createHmac,timingSafeEqual} from 'node:crypto'
import type {FastifyInstance} from 'fastify'
import type {RepositorioAgenda} from './repositorio.js'

type Status='sent'|'delivered'|'read'|'failed'
type Recibo={id:string;status:Status;em:number}
type Config={telefoneId:string;segredo:string;verificacao:string;siteId:string}
const statusValidos=new Set(['sent','delivered','read','failed'])
const ordem:Record<string,number>={sent:1,delivered:2,read:3}
export function assinaturaValida(raw:Buffer,assinatura:unknown,segredo:string){
 if(!segredo||typeof assinatura!=='string'||!/^sha256=[a-f0-9]{64}$/.test(assinatura))return false
 return timingSafeEqual(createHmac('sha256',segredo).update(raw).digest(),Buffer.from(assinatura.slice(7),'hex'))
}
export function extrairRecibos(payload:unknown,telefoneId:string):Recibo[]{
 const p=payload as any
 if(p?.object!=='whatsapp_business_account'||!Array.isArray(p.entry))return []
 const recibos:Recibo[]=[]
 for(const entry of p.entry)for(const c of Array.isArray(entry?.changes)?entry.changes:[]){
  if(c?.field!=='messages'||c.value?.metadata?.phone_number_id!==telefoneId)continue
  for(const s of Array.isArray(c.value.statuses)?c.value.statuses:[]){
   const em=Number(s?.timestamp)*1000
   if(typeof s?.id==='string'&&s.id.length<=256&&statusValidos.has(s.status)&&Number.isSafeInteger(em)&&em>0)recibos.push({id:s.id,status:s.status,em})
  }
 }
 return recibos
}
export async function registrarRecibos(repo:RepositorioAgenda,siteId:string,recibos:Recibo[]){
 return repo.alterar(siteId,a=>{
  let alterados=0
  for(const r of recibos){
   const aviso=a.avisos.find(x=>x.idProvedor===r.id)
   if(!aviso)continue
   const antigo=aviso.entrega
   if(antigo?.status===r.status)continue
   if(antigo&&((ordem[antigo.status]??0)>=2&&r.status==='failed'||r.status!=='failed'&&(ordem[r.status]??0)<(ordem[antigo.status]??0)||r.status==='sent'&&antigo.status==='failed'||r.status==='failed'&&r.em<antigo.em))continue
   aviso.entrega={status:r.status,em:r.em}
   alterados++
  }
  return alterados
 })
}
export async function registrarWebhookAgenda(app:FastifyInstance,repo:RepositorioAgenda,c:Config){
 if(!c.segredo||!c.verificacao||!c.telefoneId||!c.siteId)throw new Error('WEBHOOK_CONFIG_INVALIDA')
 await app.register(async scope=>{
  scope.removeContentTypeParser('application/json')
  scope.addContentTypeParser('application/json',{parseAs:'buffer',bodyLimit:262144},(_q,body,done)=>done(null,body))
  scope.get('/api/v1/agenda-webhook/whatsapp',async(q,r)=>{
   const query=q.query as Record<string,unknown>
   if(query['hub.mode']!=='subscribe'||query['hub.verify_token']!==c.verificacao||typeof query['hub.challenge']!=='string')return r.code(403).send()
   return r.type('text/plain').send(query['hub.challenge'])
  })
  scope.post('/api/v1/agenda-webhook/whatsapp',async(q,r)=>{
   if(!Buffer.isBuffer(q.body)||!assinaturaValida(q.body,q.headers['x-hub-signature-256'],c.segredo))return r.code(401).send()
   let p:unknown
   try{p=JSON.parse(q.body.toString('utf8'))}catch{return r.code(400).send()}
   await registrarRecibos(repo,c.siteId,extrairRecibos(p,c.telefoneId))
   return r.code(200).send({ok:true})
  })
 })
}
