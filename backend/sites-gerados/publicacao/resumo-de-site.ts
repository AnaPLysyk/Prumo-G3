import type { PortfolioUsuario } from '../../compartilhado/contratos.js'
import { sanitizarEstadoVisual } from './sanitizar-estado-visual.js'

export function textoEstavel(valor: unknown): string {
  if (Array.isArray(valor)) return '['+valor.map(textoEstavel).join(',')+']'
  if (valor && typeof valor === 'object') {
    const registro = valor as Record<string, unknown>
    return '{'+Object.keys(registro).sort().map(chave=>JSON.stringify(chave)+':'+textoEstavel(registro[chave])).join(',')+'}'
  }
  return JSON.stringify(valor) ?? 'null'
}

export type ResumoDeSitePersistido = Pick<PortfolioUsuario,'id'|'endereco'|'publicado'|'emExemplos'|'atualizadoEm'> & {
  nome: string; alteracoesNaoPublicadas: boolean
}
export function nomeDoSite(website:unknown, editor:unknown, profile:unknown):string {
  let nomeDoEditorOriginal:unknown
  if(typeof editor==='string')try{nomeDoEditorOriginal=JSON.parse(editor)?.identity?.name}catch{}
  return [website,nomeDoEditorOriginal,profile].map(v=>typeof v==='string'?v.trim():'').find(Boolean)?.slice(0,80)??''
}
export function alteracoesNoResumo(outrosIguais:boolean,estado:Record<string,string>|undefined,estadoPublicado:unknown,publicadoTemEstado:boolean):boolean{
  return !outrosIguais||!publicadoTemEstado||textoEstavel(sanitizarEstadoVisual(estado))!==textoEstavel(estadoPublicado)
}
export function resumirSite(p:PortfolioUsuario):ResumoDeSitePersistido{
 const {id,endereco,publicado,emExemplos,atualizadoEm}=p
 const estado=p.conteudo.prototypeState
 const publicadoDoc=p.conteudoPublicado
 return {id,endereco,publicado,emExemplos,atualizadoEm,nome:nomeDoSite(p.conteudo.website?.nome,estado?.ana_portfolio_editor_v106,p.conteudo.profile?.name),alteracoesNaoPublicadas:!publicadoDoc||textoEstavel({...p.conteudo,prototypeState:sanitizarEstadoVisual(estado)})!==textoEstavel(publicadoDoc)}
}
