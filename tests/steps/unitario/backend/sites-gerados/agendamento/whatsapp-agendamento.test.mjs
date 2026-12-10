import test from 'node:test'
import assert from 'node:assert/strict'
import { enviarWhatsApp } from '../../../../../../backend/sites-gerados/agendamento/whatsapp.ts'
const config={versao:'v27.0',telefoneId:'123456789',token:'token-ficticio'}
const mensagem={destinatario:'5551000000000',modelo:'lembrete_agendamento',idioma:'pt_BR',parametros:['15 minutos'],sufixoLink:'token-de-teste'}
test('adaptador envia template e link dinâmico, mas aceitação não significa entrega',async()=>{
 const r=await enviarWhatsApp(config,mensagem,async(url,opts)=>{
  assert.equal(url,'https://graph.facebook.com/v27.0/123456789/messages')
  assert.equal(opts.headers.Authorization,'Bearer token-ficticio')
  const body=JSON.parse(opts.body)
  assert.equal(body.template.name,'lembrete_agendamento')
  assert.equal(body.template.components[1].parameters[0].text,'token-de-teste')
  return Response.json({messages:[{id:'wamid.teste'}]})
 })
 assert.deepEqual(r,{estado:'aceito',idProvedor:'wamid.teste'})
})
test('config inválida não dispara requisição; erros e timeout não viram sucesso',async()=>{
 let chamadas=0
 const r=await enviarWhatsApp({...config,token:''},mensagem,async()=>{chamadas++;return Response.json({})})
 assert.equal(r.estado,'bloqueado');assert.equal(chamadas,0)
 for(const status of [400,401,429,503]){
  const x=await enviarWhatsApp(config,mensagem,async()=>new Response('',{status}))
  assert.equal(x.estado,status===429||status>=500?'incerto':'falha')
 }
 assert.equal((await enviarWhatsApp(config,mensagem,async()=>{throw new Error('rede')})).estado,'incerto')
 assert.equal((await enviarWhatsApp(config,mensagem,async()=>Response.json({}))).estado,'incerto')
})
