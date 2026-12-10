import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
export interface AcessoConversa {
 siteId: string
 reservaId: string
 hash: string
 hashNotificacao?:string
 expiraEm: number
 revogado: boolean
}
const digest = (token: string) => createHash('sha256').update(token).digest()
export function emitirAcesso(siteId:string,reservaId:string,agora:number,expiraEm:number) {
 if(!siteId||!reservaId||!Number.isSafeInteger(expiraEm)||expiraEm<=agora||expiraEm-agora>30*86400000)throw new Error('ACESSO_INVALIDO')
 const token=randomBytes(32).toString('base64url')
 const acesso:AcessoConversa={siteId,reservaId,hash:digest(token).toString('hex'),expiraEm,revogado:false}
 return {token,acesso}
}
export function validarAcesso(a:AcessoConversa,token:string,siteId:string,reservaId:string,agora:number) {
 if(a.revogado||a.expiraEm<=agora||a.siteId!==siteId||a.reservaId!==reservaId||!/^[A-Za-z0-9_-]{43}$/.test(token)||!(/^[a-f0-9]{64}$/.test(a.hash)))return false
 const recebido=digest(token)
 return timingSafeEqual(recebido,Buffer.from(a.hash,'hex'))||Boolean(a.hashNotificacao&&/^[a-f0-9]{64}$/.test(a.hashNotificacao)&&timingSafeEqual(recebido,Buffer.from(a.hashNotificacao,'hex')))
}
// Fragmento não entra em logs HTTP. A interface deverá trocar o token por autorização
// restrita à reserva via HTTPS, removendo o fragmento antes de carregar recursos externos.
export function linkConversa(origem:string,token:string){
 const url=new URL(origem)
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!(/^[A-Za-z0-9_-]{43}$/.test(token)))throw new Error('LINK_INVALIDO')
 url.hash='atendimento='+token
 return url.toString()
}
