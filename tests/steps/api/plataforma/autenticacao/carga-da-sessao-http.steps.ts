import { expect, request as playwrightRequest, type APIRequestContext } from '@playwright/test'
import { Dado, Quando, Entao } from '../../../../fixtures'
import { gerarEmailDeTeste, SENHA_PADRAO, CODIGO_DE_EMAIL_DE_TESTE } from '../../../../utils/autenticacao/conta-de-teste'

type ContaComCookie = { email: string; headers: Record<string, string> }

// Cada conta usa um contexto HTTP próprio para não compartilhar o cookie com a outra.
async function criarContaComCookie(request: APIRequestContext, numero: number): Promise<ContaComCookie> {
  const email = gerarEmailDeTeste(`carga-http.${numero}`)
  expect((await request.post('/api/v1/auth/register', { data: { nome: `QA Carga ${numero}`, email, password: SENHA_PADRAO } })).status()).toBe(202)
  const sessao = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: CODIGO_DE_EMAIL_DE_TESTE }, headers: { 'x-prumo-session': 'cookie' } })
  expect(sessao.status()).toBe(200)
  const dados = await sessao.json()
  return { email, headers: { 'x-prumo-session': 'cookie', 'x-prumo-session-id': dados.sessionId, cookie: sessao.headers()['set-cookie'].split(';')[0] } }
}

Dado('que duas contas verificadas têm sessão em cookie', async ({ request, memoria }) => {
  memoria.contextos = await Promise.all([playwrightRequest.newContext(), playwrightRequest.newContext()])
  memoria.contas = await Promise.all([criarContaComCookie(request, 1), criarContaComCookie(request, 2)])
  memoria.base = (await request.get('/api/v1/health')).url()
})

Quando('as duas contas consultam a própria conta em {int}, {int} e {int} chamadas simultâneas', async ({ memoria }, a: number, b: number, c: number) => {
  const url = (caminho: string) => new URL(caminho, memoria.base).href
  memoria.respostasConferidas = 0
  memoria.respostasEsperadas = (a + b + c) * 3
  for (const concorrencia of [a, b, c]) {
    const tempos: number[] = []
    for (let rodada = 0; rodada < 3; rodada++) {
      await Promise.all(Array.from({ length: concorrencia }, async (_, i) => {
        const indice = i % 2
        const conta: ContaComCookie = memoria.contas[indice]
        const inicio = performance.now()
        const resposta = await memoria.contextos[indice].get(url('/api/v1/auth/me'), { headers: conta.headers })
        expect(resposta.status()).toBe(200)
        expect((await resposta.json()).email).toBe(conta.email)
        expect(resposta.headers()['cache-control']).toBe('no-store')
        tempos.push(performance.now() - inicio)
        memoria.respostasConferidas++
      }))
    }
    tempos.sort((x, y) => x - y)
    console.log('CARGA_HTTP_LOCAL', JSON.stringify({ concorrencia, amostras: tempos.length, p95: Math.round(tempos[Math.ceil(tempos.length * 0.95) - 1]), max: Math.round(tempos.at(-1) ?? 0), erros: 0 }))
  }
})

// Cada chamada confere 200, o e-mail da conta certa e Cache-Control: no-store; aqui se confirma que todas foram conferidas.
Entao('cada resposta é 200, traz o e-mail da conta certa e não pode ser guardada em cache', async ({ memoria }) => {
  expect(memoria.respostasConferidas).toBe(memoria.respostasEsperadas)
})

Quando('a primeira conta encerra a sessão', async ({ memoria }) => {
  const url = (caminho: string) => new URL(caminho, memoria.base).href
  const primeira: ContaComCookie = memoria.contas[0]
  expect((await memoria.contextos[0].post(url('/api/v1/auth/logout'), { headers: primeira.headers })).status()).toBe(204)
})

Entao('a primeira conta recebe 401 e a segunda continua recebendo 200', async ({ memoria }) => {
  const url = (caminho: string) => new URL(caminho, memoria.base).href
  try {
    expect((await memoria.contextos[0].get(url('/api/v1/auth/me'), { headers: memoria.contas[0].headers })).status()).toBe(401)
    expect((await memoria.contextos[1].get(url('/api/v1/auth/me'), { headers: memoria.contas[1].headers })).status()).toBe(200)
  } finally {
    await Promise.all(memoria.contextos.map((c: APIRequestContext) => c.dispose()))
  }
})
