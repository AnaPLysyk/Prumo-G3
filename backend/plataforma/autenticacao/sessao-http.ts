import type { FastifyReply, FastifyRequest } from 'fastify'
import { isLocalDevelopment } from '../../compartilhado/configuracao.js'

// Transporte opcional, isolado do contrato Bearer existente.
const nome = isLocalDevelopment ? 'prumo_sessao_dev' : '__Host-prumo_sessao'
const atributos = 'Path=/; HttpOnly; SameSite=Strict' + (isLocalDevelopment ? '' : '; Secure')
export const solicitaCookie = (request: FastifyRequest) => request.headers['x-prumo-session'] === 'cookie'

export function origemDoCookieValida(request: FastifyRequest) {
  const site = request.headers['sec-fetch-site']
  if (site && site !== 'same-origin' && site !== 'none') return false
  const origem = request.headers.origin
  return !origem || origem === request.protocol + '://' + request.host
}

export function tokenDoCookie(request: FastifyRequest): string | undefined {
  const valores = (request.headers.cookie ?? '').split(';').map(v => v.trim()).filter(v => v.startsWith(nome + '='))
  if (valores.length !== 1) return undefined
  const token = valores[0].slice(nome.length + 1)
  return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) && token.length <= 8192 ? token : undefined
}

export function emitirCookie(reply: FastifyReply, token: string) {
  reply.header('Set-Cookie', nome + '=' + token + '; Max-Age=7200; ' + atributos)
}

export function apagarCookie(reply: FastifyReply) {
  reply.header('Set-Cookie', nome + '=; Max-Age=0; ' + atributos)
}
