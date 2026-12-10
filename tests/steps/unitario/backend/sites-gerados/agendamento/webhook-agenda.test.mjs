import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import Fastify from 'fastify'
import {AgendaMemoria} from '../../../../../../backend/sites-gerados/agendamento/repositorio.ts'
import {registrarWebhookAgenda} from '../../../../../../backend/sites-gerados/agendamento/webhook.ts'
const segredo='segredo-ficticio-webhook',siteId='site-a',telefoneId='123456789'
const envelope=(status,phone=telefoneId,id='wamid.qa',timestamp='1796644800')=>JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:phone},statuses:[{id,status,timestamp}]}}]}]})
const assinar=raw=>'sha256='+createHmac('sha256',segredo).update(raw).digest('hex')
test('webhook HTTP valida assinatura original, remetente, id e ordem dos recibos',async()=>{
 const repo=new AgendaMemoria(),app=Fastify({logger:false})
 const aviso={chave:'qa',siteId,reservaId:'r1',revisao:1,evento:'agendado',destinatario:'cliente',enviarEm:0,situacao:'aceito',idProvedor:'wamid.qa'}
 await repo.alterar(siteId,a=>a.avisos.push(aviso))
 await repo.alterar('site-b',a=>a.avisos.push({...aviso,siteId:'site-b'}))
 await registrarWebhookAgenda(app,repo,{siteId,telefoneId,segredo,verificacao:'fixture-verificacao'})
 const url='/api/v1/agenda-webhook/whatsapp'
 const enviar=(payload,signature=assinar(payload))=>app.inject({method:'POST',url,headers:{'content-type':'application/json','x-hub-signature-256':signature},payload})
 const status=async()=>(await repo.ler(siteId)).avisos[0].entrega?.status
 try{
 assert.equal((await app.inject({url:url+'?hub.mode=subscribe&hub.verify_token=fixture-verificacao&hub.challenge=1234'})).body,'1234')
 assert.equal((await app.inject({url:url+'?hub.mode=subscribe&hub.verify_token=errado&hub.challenge=1234'})).statusCode,403)
 assert.equal((await enviar(envelope('delivered'),assinar(envelope('sent')))).statusCode,401)
 assert.equal(await status(),undefined)
 assert.equal((await enviar(envelope('delivered','99999'))).statusCode,200);assert.equal(await status(),undefined)
 assert.equal((await enviar(envelope('delivered',telefoneId,'wamid.outro'))).statusCode,200);assert.equal(await status(),undefined)
 assert.equal((await enviar(envelope('sent'))).statusCode,200);assert.equal(await status(),'sent')
 assert.equal((await enviar(envelope('delivered'))).statusCode,200);assert.equal(await status(),'delivered')
 assert.equal((await enviar(envelope('read'))).statusCode,200);assert.equal(await status(),'read')
 const antes=await repo.ler(siteId)
 for(const s of ['read','sent','delivered','failed'])assert.equal((await enviar(envelope(s))).statusCode,200)
 assert.deepEqual(await repo.ler(siteId),antes)
 assert.equal((await repo.ler('site-b')).avisos[0].entrega,undefined)
 assert.equal((await repo.ler(siteId)).avisos[0].situacao,'aceito')
 }finally{await app.close()}
})
test('falha de entrega permanece distinta de aceitação e pode ser superada por entrega confirmada',async()=>{
 const repo=new AgendaMemoria(),app=Fastify({logger:false})
 await repo.alterar(siteId,a=>a.avisos.push({chave:'qa',situacao:'aceito',idProvedor:'wamid.qa'}))
 await registrarWebhookAgenda(app,repo,{siteId,telefoneId,segredo,verificacao:'fixture'})
 try{
 for(const s of ['failed','sent','delivered']){
 const payload=envelope(s)
 assert.equal((await app.inject({method:'POST',url:'/api/v1/agenda-webhook/whatsapp',headers:{'content-type':'application/json','x-hub-signature-256':assinar(payload)},payload})).statusCode,200)
 assert.equal((await repo.ler(siteId)).avisos[0].entrega.status,s==='sent'?'failed':s)
 }
 }finally{await app.close()}
})
