import { createHash, randomBytes } from 'node:crypto'
import type { PerfilGoogle } from '../../compartilhado/contratos.js'

export interface GoogleOAuth {
  estaConfigurado(): boolean
  criarUrlAutorizacao(state: string, desafioPkce: string): string
  obterPerfilGoogle(code: string, verificadorPkce: string): Promise<PerfilGoogle>
}

export const hashSha256 = (valor: string) => createHash('sha256').update(valor).digest('hex')

export class GoogleOAuthService implements GoogleOAuth {
  constructor(
    private readonly clientId = process.env.GOOGLE_CLIENT_ID,
    private readonly clientSecret = process.env.GOOGLE_CLIENT_SECRET,
    private readonly callbackUrl = `${process.env.RENDER_EXTERNAL_URL ?? `http://127.0.0.1:${process.env.API_PORT ?? '3333'}`}/api/v1/auth/google/callback`,
    private readonly enviarRequisicao: typeof fetch = fetch,
  ) {}

  estaConfigurado() {
    return Boolean(this.clientId && this.clientSecret)
  }

  criarUrlAutorizacao(state: string, desafioPkce: string) {
    if (!this.estaConfigurado()) throw new Error('GOOGLE_NAO_CONFIGURADO')
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    url.search = new URLSearchParams({
      client_id: this.clientId!,
      redirect_uri: this.callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: desafioPkce,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString()
    return url.toString()
  }

  async obterPerfilGoogle(code: string, verificadorPkce: string): Promise<PerfilGoogle> {
    if (!this.estaConfigurado()) throw new Error('GOOGLE_NAO_CONFIGURADO')
    const respostaToken = await this.enviarRequisicao('https://oauth2.googleapis.com/token', {
      method: 'POST',
      // Seguir um redirecionamento levaria o client_secret para outro destino; melhor falhar.
      redirect: 'error',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.clientId!,
        client_secret: this.clientSecret!,
        redirect_uri: this.callbackUrl,
        grant_type: 'authorization_code',
        code_verifier: verificadorPkce,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!respostaToken.ok) {
      // O Google devolve um código curto (ex.: redirect_uri_mismatch); o corpo nunca traz segredo.
      const corpo = await respostaToken.json().catch(() => ({})) as { error?: unknown }
      const codigo = typeof corpo.error === 'string' ? `: ${corpo.error.slice(0, 80)}` : ''
      throw new Error(`GOOGLE_TOKEN_FALHOU_${respostaToken.status}${codigo}`)
    }
    const token = await respostaToken.json() as { access_token?: string }
    if (!token.access_token) throw new Error('GOOGLE_TOKEN_INVALIDO')

    const respostaPerfil = await this.enviarRequisicao('https://openidconnect.googleapis.com/v1/userinfo', {
      redirect: 'error',
      headers: { authorization: `Bearer ${token.access_token}` },
      signal: AbortSignal.timeout(10_000),
    })
    if (!respostaPerfil.ok) throw new Error(`GOOGLE_PERFIL_FALHOU_${respostaPerfil.status}`)
    const perfil = await respostaPerfil.json() as {
      sub?: string
      name?: string
      email?: string
      email_verified?: boolean
    }
    if (!perfil.sub || !perfil.name || !perfil.email || perfil.email_verified !== true) {
      throw new Error('GOOGLE_PERFIL_NAO_VERIFICADO')
    }
    return {
      subject: perfil.sub,
      nome: perfil.name,
      email: perfil.email.trim().toLowerCase(),
    }
  }
}

export const criarSegredoPkce = () => randomBytes(32).toString('base64url')

export const criarDesafioPkce = (verificador: string) =>
  createHash('sha256').update(verificador).digest('base64url')
