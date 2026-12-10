// Adaptador isolado. Não é chamado pelo aplicativo enquanto não houver fila e configuração privada.
export interface ConfigWhatsApp {
 versao: string
 telefoneId: string
 token: string
}
export interface MensagemWhatsApp {
 destinatario: string
 modelo: string
 idioma: string
 parametros: string[]
 sufixoLink?: string
}
export type ResultadoWhatsApp = {estado:'aceito';idProvedor:string} | {estado:'bloqueado'|'falha'|'incerto';motivo:string}
export async function enviarWhatsApp(c:ConfigWhatsApp,m:MensagemWhatsApp,transporte:typeof fetch=fetch):Promise<ResultadoWhatsApp>{
 if(!/^v\d+\.\d+$/.test(c.versao)||!/^\d{5,30}$/.test(c.telefoneId)||!c.token.trim()||!/^\d{8,15}$/.test(m.destinatario)||! /^[a-z0-9_]{1,100}$/.test(m.modelo)||! /^[a-z]{2}(?:_[A-Z]{2})?$/.test(m.idioma)||m.parametros.length>20||m.parametros.some(p=>!p.trim()||p.length>1024)|| (m.sufixoLink!==undefined&&!/^[A-Za-z0-9_.-]{1,100}$/.test(m.sufixoLink)))return {estado:'bloqueado',motivo:'CONFIGURACAO_INVALIDA'}
 const components:unknown[]=[]
 if(m.parametros.length)components.push({type:'body',parameters:m.parametros.map(text=>({type:'text',text}))})
 if(m.sufixoLink)components.push({type:'button',sub_type:'url',index:'0',parameters:[{type:'text',text:m.sufixoLink}]})
 try{
  const r=await transporte('https://graph.facebook.com/'+c.versao+'/'+c.telefoneId+'/messages',{
   method:'POST',headers:{Authorization:'Bearer '+c.token,'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),
   body:JSON.stringify({messaging_product:'whatsapp',to:m.destinatario,type:'template',template:{name:m.modelo,language:{code:m.idioma},components}})
  })
  if(!r.ok)return {estado:r.status===429||r.status>=500?'incerto':'falha',motivo:'HTTP_'+r.status}
  const body=await r.json() as {messages?:{id?:unknown}[]}
  const id=body.messages?.[0]?.id
  return typeof id==='string'&&id.length>0?{estado:'aceito',idProvedor:id}:{estado:'incerto',motivo:'SEM_ID_PROVEDOR'}
 }catch{return {estado:'incerto',motivo:'TRANSPORTE_INDISPONIVEL'}}
}
