import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

// Journey do painel Minha conta: errar a senha atual precisa dizer "senha atual incorreta"
// (não "e-mail, senha ou código inválidos"), e conta criada pelo Google sem senha local
// precisa conseguir criar a primeira senha pelo código do e-mail e depois entrar com ela.
// Rodar: node --import tsx --test tests/steps/unitario/backend/plataforma/autenticacao/alterar-senha-recuperacao.test.mjs
process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'alterar-senha-admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-inicial-admin-testes'
process.env.JWT_SECRET = 'segredo-da-recuperacao-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '200'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

const repositorio = new RepositorioPlataformaEmMemoria()
const emailsEnviados = []
const autenticacao = {
  enviadorEmail: {
    estaConfigurado: () => true,
    enviar: async (email) => { emailsEnviados.push(email) },
  },
  gerarCodigo: () => '123456',
  googleOAuth: {
    estaConfigurado: () => true,
    criarUrlAutorizacao: (state) => `https://accounts.google.com/mock?state=${state}`,
    obterPerfilGoogle: async () => ({
      subject: 'google-subject-sem-senha',
      nome: 'Conta Google Sem Senha',
      email: 'google-sem-senha@teste.local',
    }),
  },
}

let app
before(async () => {
  app = await buildApp({ repositorioPlataforma: repositorio, autenticacao })
  await app.ready()
})
after(async () => app.close())

const enviar = (method, url, payload, headers) => app.inject({ method, url, payload, headers })
const cabecalho = (token) => ({ authorization: `Bearer ${token}` })

async function entrarAdmin() {
  const login = await enviar('POST', '/api/v1/auth/login', {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  })
  assert.equal(login.statusCode, 200)
  return login.json().accessToken
}

test('senha atual errada devolve erro próprio, não credencial genérica', async () => {
  const token = await entrarAdmin()
  const resposta = await enviar('PUT', '/api/v1/auth/password', {
    senhaAtual: 'senha-errada-de-teste',
    senhaNova: 'nova-senha-de-teste-123',
  }, cabecalho(token))
  assert.equal(resposta.statusCode, 401)
  const corpo = resposta.json()
  assert.equal(corpo.code, 'SENHA_ATUAL_INCORRETA')
  assert.match(corpo.message, /Senha atual incorreta/)
  assert.match(corpo.message, /código de e-mail/, 'a mensagem aponta a criação de senha por código para contas Google')
  // A sessão continua viva: errar a senha atual não pode deslogar a pessoa.
  const me = await enviar('GET', '/api/v1/auth/me', undefined, cabecalho(token))
  assert.equal(me.statusCode, 200)
})

test('senha atual correta troca a senha e revoga as sessões', async () => {
  const token = await entrarAdmin()
  const resposta = await enviar('PUT', '/api/v1/auth/password', {
    senhaAtual: process.env.ADMIN_PASSWORD,
    senhaNova: 'senha-trocada-de-teste-123',
  }, cabecalho(token))
  assert.equal(resposta.statusCode, 200)
  const me = await enviar('GET', '/api/v1/auth/me', undefined, cabecalho(token))
  assert.equal(me.statusCode, 401, 'a sessão antiga precisa ser revogada após a troca')
  const login = await enviar('POST', '/api/v1/auth/login', {
    email: process.env.ADMIN_EMAIL,
    password: 'senha-trocada-de-teste-123',
  })
  assert.equal(login.statusCode, 200)
  // Devolve a senha inicial para os demais testes deste arquivo.
  const tokenNovo = login.json().accessToken
  await enviar('PUT', '/api/v1/auth/password', {
    senhaAtual: 'senha-trocada-de-teste-123',
    senhaNova: process.env.ADMIN_PASSWORD,
  }, cabecalho(tokenNovo))
})

test('conta Google sem senha local cria a primeira senha pelo código e entra com ela', async () => {
  // Primeiro login Google: a conta nasce com senha aleatória (nenhuma senha conhecida).
  const inicio = await enviar('POST', '/api/v1/auth/google/start', {})
  assert.equal(inicio.statusCode, 200)
  const state = new URL(inicio.json().authorizationUrl).searchParams.get('state')
  const callback = await enviar('GET', `/api/v1/auth/google/callback?code=codigo-google-mock&state=${state}`)
  assert.equal(callback.statusCode, 302)
  const destino = new URL(callback.headers.location)
  assert.equal(destino.searchParams.get('google_password'), 'setup')
  const ticket = destino.searchParams.get('google_ticket')
  const sessao = await enviar('POST', '/api/v1/auth/google/session', { ticket })
  assert.equal(sessao.statusCode, 200)
  const token = sessao.json().accessToken

  // A pessoa pulou a criação de senha: trocar por "senha atual" nunca pode funcionar.
  const troca = await enviar('PUT', '/api/v1/auth/password', {
    senhaAtual: 'qualquer-senha-que-a-pessoa-tentar',
    senhaNova: 'senha-google-local-123',
  }, cabecalho(token))
  assert.equal(troca.statusCode, 401)
  assert.equal(troca.json().code, 'SENHA_ATUAL_INCORRETA')

  // Caminho do painel: código por e-mail + nova senha criam a primeira senha local.
  emailsEnviados.length = 0
  const pedido = await enviar('POST', '/api/v1/auth/password/forgot', { email: 'google-sem-senha@teste.local' })
  assert.equal(pedido.statusCode, 202)
  const codigo = emailsEnviados.find((email) => email.tipo === 'redefinir-senha')?.codigo
  assert.equal(codigo, '123456')
  const reset = await enviar('POST', '/api/v1/auth/password/reset', {
    email: 'google-sem-senha@teste.local',
    codigo,
    senhaNova: 'senha-google-local-123',
  })
  assert.equal(reset.statusCode, 200)

  // Requisito do fluxo Google: depois disso, e-mail + senha entram direto, sem Google.
  const login = await enviar('POST', '/api/v1/auth/login', {
    email: 'google-sem-senha@teste.local',
    password: 'senha-google-local-123',
  })
  assert.equal(login.statusCode, 200)
  assert.ok(login.json().accessToken)
})