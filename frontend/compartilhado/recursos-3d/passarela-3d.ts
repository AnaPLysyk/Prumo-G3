export interface PontoDeVitrine {titulo:string;link:string;x:number;y:number}
export interface VideoPassarela { url:string; inicio:number; fim:number; recorte:'nenhum'|'verde'|'azul'|'ia'; escala:number; x:number; y:number; intensidade?:number; suavidade?:number; fundoTransparente?:boolean; profundidade?:number; textoCamada?:'fora'|'frente'|'atras'; sombra?:number; pontos?:PontoDeVitrine[]; qualidade?:'economica'|'equilibrada'|'alta'; ajuste?:'contain'|'cover'; reproduzirUmaVez?:boolean; revelarMarcaNoFim?:boolean; composicaoCinematografica?:boolean }
export interface ConfigPassarela3D {
 video?:VideoPassarela
 videoSecundario?:VideoPassarela
 telaCheia?:boolean
 modelos: string[]
 movimento: 'automatico'|'rolagem'
 velocidade: number
 altura: number
 fundo: string
 luz: string
}
export const LIMITE_GLB=12*1024*1024
// URLs nunca são buscadas pelo servidor. Não aceitar protocolos executáveis,
// referências de rede local explícitas ou credenciais na URL.
export function urlModelo3D(valor:unknown):string{
 if(typeof valor!=='string'||valor.length>2048)return ''
 const s=valor.trim()
 if(!s||/[\s"'<>\\]/.test(s))return ''
 if(/^\/(?!\/)[^?#]+\.glb$/i.test(s))return s
 try{
  const u=new URL(s)
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!u.pathname.toLowerCase().endsWith('.glb'))return ''
  if(!/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname)||/\.(?:local|localhost|internal|test)$/i.test(u.hostname))return ''
  return u.href
 }catch{return ''}
}
const numero=(v:unknown,min:number,max:number,padrao:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):padrao
const cor=(v:unknown,padrao:string)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:padrao
export const LIMITE_VIDEO_LOCAL=512*1024
export function videoLocalValido(v:unknown):v is string{
 if(typeof v!=='string'||v.length>Math.ceil(LIMITE_VIDEO_LOCAL/3)*4+30)return false
 const m=/^data:video\/(mp4|webm);base64,([A-Za-z0-9+/]+={0,2})$/.exec(v)
 if(!m||m[2].length%4!==0||m[2].length*3/4-(m[2].endsWith('==')?2:m[2].endsWith('=')?1:0)>LIMITE_VIDEO_LOCAL)return false
 try{
  const h=atob(m[2].slice(0,32))
  return m[1]==='mp4'?h.length>=12&&h.slice(4,8)==='ftyp':h.length>=4&&[0x1a,0x45,0xdf,0xa3].every((n,i)=>h.charCodeAt(i)===n)
 }catch{return false}
}
export function urlVideoPassarela(v:unknown):string {
 if(videoLocalValido(v))return v
 if(typeof v!=='string'||v.length>2048||/[\s"'<>\\]/.test(v))return ''
 try {
  const u=new URL(v)
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!/\.(mp4|webm)$/i.test(u.pathname)||!/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname)||/\.(local|localhost|internal|test)$/i.test(u.hostname))return ''
  return u.href
 }catch{return ''}
}
export function linkPontoVitrine(v:unknown):string{
 if(typeof v!=='string'||v.length>512||/[\s"'<>\\]/.test(v))return ''
 try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
export function normalizarPontos(v:unknown):PontoDeVitrine[]{
 return Array.isArray(v)?v.slice(0,6).filter(p=>p&&typeof p==='object').map(p=>({titulo:typeof p.titulo==='string'?p.titulo.trim().slice(0,80):'',link:linkPontoVitrine(p.link),x:numero(p.x,5,95,50),y:numero(p.y,5,95,50)})):[]
}
export function normalizarVideoPassarela(v?:Partial<VideoPassarela>):VideoPassarela{
 const inicio=numero(v?.inicio,0,599,0)
 return {...(v?.composicaoCinematografica===true?{composicaoCinematografica:true}:{}),...(v?.reproduzirUmaVez===true?{reproduzirUmaVez:true}:{}),...(v?.reproduzirUmaVez===true&&v?.revelarMarcaNoFim===true?{revelarMarcaNoFim:true}:{}),...(v?.qualidade==='economica'||v?.qualidade==='alta'?{qualidade:v.qualidade}:{}),...(v?.ajuste==='cover'?{ajuste:v.ajuste}:{}),...(Array.isArray(v?.pontos)?{pontos:normalizarPontos(v.pontos)}:{}),...(v?.textoCamada==='frente'||v?.textoCamada==='atras'?{textoCamada:v.textoCamada}:{}),...(v?.sombra!==undefined?{sombra:numero(v.sombra,0,100,0)}:{}),...(v?.profundidade!==undefined?{profundidade:numero(v.profundidade,0,100,0)}:{}),...(v?.intensidade!==undefined?{intensidade:numero(v.intensidade,0,100,50)}:{}),...(v?.suavidade!==undefined?{suavidade:numero(v.suavidade,0,100,50)}:{}),...(v?.fundoTransparente===true?{fundoTransparente:true}:{}),url:urlVideoPassarela(v?.url),inicio,fim:numero(v?.fim,inicio+.1,600,Math.max(inicio+.1,10)),recorte:v?.recorte==='verde'||v?.recorte==='azul'||v?.recorte==='ia'?v.recorte:'nenhum',escala:numero(v?.escala,50,200,100),x:numero(v?.x,-50,50,0),y:numero(v?.y,-50,50,0)}
}
// Chroma key por dominancia de canal, com borda suave e reducao do reflexo da cor.
export function recortarCorVideo(d:Uint8ClampedArray,recorte:'verde'|'azul',intensidade=50,suavidade=50){
 const k=recorte==='verde'?1:2,limiar=40-intensidade*.5,borda=1+suavidade*1.08
 for(let i=0;i<d.length;i+=4){
  const cor=d[i+k],outro=Math.max(d[i],d[i+(k===1?2:1)]),dif=cor-outro
  if(dif>limiar&&cor>65){const remover=Math.min(1,(dif-limiar)/borda);d[i+3]=Math.round(d[i+3]*(1-remover));d[i+k]=Math.round(cor-(cor-outro)*remover)}
 }
}
export function normalizarPassarela(v:Partial<ConfigPassarela3D>|null|undefined):ConfigPassarela3D{
 return {...(v?.telaCheia===true?{telaCheia:true}:{}),...(v?.videoSecundario&&v?.video?{videoSecundario:normalizarVideoPassarela(v.videoSecundario)}:{}),...(v?.video?{video:normalizarVideoPassarela(v.video)}:{}),modelos:Array.isArray(v?.modelos)?v.modelos.slice(0,3).map(urlModelo3D):[],movimento:v?.movimento==='rolagem'?'rolagem':'automatico',velocidade:numero(v?.velocidade,20,160,75),altura:numero(v?.altura,320,1000,620),fundo:cor(v?.fundo,'#221a19'),luz:cor(v?.luz,'#f6d5a6')}
}
// O GLB deve ser autocontido; não permitir que o parser carregue URIs externas.
export function validarGlb(buffer:ArrayBuffer){
 if(buffer.byteLength<20||buffer.byteLength>LIMITE_GLB)throw Error('Arquivo GLB fora do limite de 12 MB.')
 const v=new DataView(buffer)
 if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==buffer.byteLength||v.getUint32(16,true)!==0x4e4f534a)throw Error('GLB 2.0 inválido.')
 const n=v.getUint32(12,true)
 if(n<2||n>buffer.byteLength-20||n%4!==0)throw Error('Cabeçalho GLB inválido.')
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)))
 if(!json||json.asset?.version!=='2.0'||!Array.isArray(json.nodes)||json.nodes.length>2000||!Array.isArray(json.meshes)||json.meshes.length>256)throw Error('Cena GLB inválida ou muito complexa.')
 if([...(json.buffers??[]),...(json.images??[])].some(o=>o.uri!==undefined))throw Error('Exporte o GLB com texturas e buffers incorporados.')
 if((json.images?.length??0)>32||(json.animations?.length??0)>64||(json.accessors??[]).some((a:{count:number})=>!Number.isSafeInteger(a.count)||a.count<0||a.count>500000))throw Error('Modelo acima dos limites de complexidade.')
 return json
}
export async function baixarGlb(url:string,signal:AbortSignal){
 const segura=urlModelo3D(url);if(!segura)throw Error('Endereço de modelo inválido.')
 const r=await fetch(segura,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
 if(!r.ok||!r.body)throw Error('Não foi possível carregar o GLB.')
 if(Number(r.headers.get('content-length'))>LIMITE_GLB)throw Error('GLB acima de 12 MB.')
 const leitor=r.body.getReader(),partes:Uint8Array[]=[];let tamanho=0
 try{for(;;){const {done,value}=await leitor.read();if(done)break;tamanho+=value.byteLength;if(tamanho>LIMITE_GLB)throw Error('GLB acima de 12 MB.');partes.push(value)}}finally{await leitor.cancel().catch(()=>{});leitor.releaseLock()}
 const bytes=new Uint8Array(tamanho);let offset=0;for(const parte of partes){bytes.set(parte,offset);offset+=parte.byteLength}
 validarGlb(bytes.buffer);return bytes.buffer
}
