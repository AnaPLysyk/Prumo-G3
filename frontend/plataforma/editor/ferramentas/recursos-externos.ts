export interface RecursoExterno {id:number;nome:string;url:string;pagina:string;licenca:string}
const seguro=(v:unknown,host:string):v is string=>{try{const u=new URL(String(v));return u.protocol==='https:'&&u.hostname===host&&!u.username&&!u.password&&!u.port}catch{return false}}
export function recursosDoCommons(dados:unknown):RecursoExterno[]{
 const paginas=(dados as {query?:{pages?:unknown[]}})?.query?.pages
 if(!Array.isArray(paginas))return []
 return paginas.flatMap((p:any):RecursoExterno[]=>{
  const i=p?.imageinfo?.[0],l=i?.extmetadata?.LicenseShortName?.value
  if(!['CC0','CC0 1.0','Public domain'].includes(l)||!['image/jpeg','image/png','image/webp'].includes(i?.mime)||!seguro(i?.thumburl,'upload.wikimedia.org')||!seguro(i?.descriptionurl,'commons.wikimedia.org'))return []
  return [{id:p.pageid,nome:String(p.title??'Imagem').replace(/^File:/,'').slice(0,160),url:i.thumburl,pagina:i.descriptionurl,licenca:l}]
 }).slice(0,20)
}
export async function buscarRecursos(consulta:string,signal?:AbortSignal){
 const q=new URLSearchParams({action:'query',generator:'search',gsrsearch:consulta.slice(0,100)+' filetype:bitmap',gsrnamespace:'6',gsrlimit:'30',prop:'imageinfo',iiprop:'url|mime|extmetadata',iiurlwidth:'640',iiextmetadatafilter:'LicenseShortName',format:'json',formatversion:'2',origin:'*'})
 const r=await fetch('https://commons.wikimedia.org/w/api.php?'+q,{signal,credentials:'omit',referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error('A biblioteca externa está indisponível.')
 return recursosDoCommons(await r.json())
}
export async function baixarRecurso(r:RecursoExterno,signal?:AbortSignal){
 if(!seguro(r.url,'upload.wikimedia.org'))throw Error('Origem da imagem não permitida.')
 const resposta=await fetch(r.url,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
 if(!resposta.ok)throw Error('Não foi possível baixar esta imagem.')
 const tipo=resposta.headers.get('content-type')?.split(';')[0]??''
 if(!['image/jpeg','image/png','image/webp'].includes(tipo)||!resposta.body)throw Error('Formato externo não permitido.')
 const max=5*1024*1024,leitor=resposta.body.getReader(),partes:Uint8Array<ArrayBuffer>[]=[]
 let total=0
 try{while(true){const {value,done}=await leitor.read();if(done)break;total+=value.length;if(total>max)throw Error('Imagem externa acima de 5 MB.');partes.push(new Uint8Array(value))}}finally{await leitor.cancel().catch(()=>{});leitor.releaseLock()}
 return new File(partes,'commons-'+r.id,{type:tipo})
}
