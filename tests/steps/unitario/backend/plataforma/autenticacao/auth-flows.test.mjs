import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'auth-flows-admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-inicial-admin-testes'
process.env.JWT_SECRET = 'segredo-dos-fluxos-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '200'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { BrevoEmailSender } = await import('../../../../../../backend/plataforma/autenticacao/servico-email.ts')
const { GoogleOAuthService } = await import('../../../../../../backend/plataforma/autenticacao/servico-google.ts')

const repositorio = new RepositorioPlataformaEmMemoria()
const emailsEnviados = []
let perfilGoogle = {
  subject: 'google-subject-novo',
  nome: 'Conta Google',
  email: 'google-nova@teste.local',
}
let app

const autenticacao = {
  enviadorEmail: {
    estaConfigurado: () => true,
    enviar: async (email) => { emailsEnviados.push(email) },
  },
  gerarCodigo: () => '123456',
  googleOAuth: {
    estaConfigurado: () => true,
    criarUrlAutorizacao: (state, challenge) =>
      `https://accounts.google.com/mock?state=${state}&challenge=${challenge}&code_challenge_method=S256`,
    obterPerfilGoogle: async (code, verifier) => {
      assert.equal(code, 'codigo-google-mock')
      assert.ok(verifier.length >= 32)
      return perfilGoogle
    },
  },
}

before(async () => {
  app = await buildApp({ repositorioPlataforma: repositorio, autenticacao })
  await app.ready()
})

after(async () => app.close())

const enviar = (method, url, payload, headers) =>
  app.inject({ method, url, payload, headers })

const cabecalho = (token) => ({ authorization: `Bearer ${token}` })

async function solicitarCadastro(nome, email, password) {
  const resposta = await enviar('POST', '/api/v1/auth/register', { nome, email, password })
  assert.equal(resposta.statusCode, 202, resposta.body)
  return resposta
}

async function confirmarCadastro(email, codigo = '123456') {
  return enviar('POST', '/api/v1/auth/register/verify', { email, codigo })
}

async function iniciarGoogle(rota = '/api/v1/auth/google/start', headers) {
  const resposta = await enviar('POST', rota, {}, headers)
  assert.equal(resposta.statusCode, 200, resposta.body)
  const url = new URL(resposta.json().authorizationUrl)
  return { state: url.searchParams.get('state'), url }
}

async function concluirGoogle(state) {
  return enviar('GET', `/api/v1/auth/google/callback?code=codigo-google-mock&state=${state}`)
}

test('cadastro aguarda confirmação, não revela conta existente e consome o código uma única vez', async () => {
  const email = 'nova-conta@teste.local'
  const quantidadeEmailsAntes = emailsEnviados.length
  const novaConta = await solicitarCadastro('Nova Conta', email, 'senha-segura-123')
  const duplicado = await solicitarCadastro('Outra tentativa', 'auth-flows-admin@teste.local', 'senha-segura-123')

  assert.deepEqual(novaConta.json(), duplicado.json())
  assert.equal(novaConta.json().accessToken, undefined)
  assert.equal(emailsEnviados.length, quantidadeEmailsAntes + 1)
  assert.equal(await repositorio.buscarUsuarioPorEmail(email), undefined)

  const codigoErrado = await confirmarCadastro(email, '000000')
  assert.equal(codigoErrado.statusCode, 401)

  const confirmado = await confirmarCadastro(email)
  assert.equal(confirmado.statusCode, 200, confirmado.body)
  assert.equal(confirmado.json().usuario.email, email)
  assert.equal((await repositorio.buscarUsuarioPorEmail(email)).emailVerificado, true)
  assert.equal((await confirmarCadastro(email)).statusCode, 401)
})

test('login não revela se uma conta está bloqueada ou não existe', async () => {
  const email = 'conta-bloqueada@teste.local'
  await solicitarCadastro('Conta bloqueada', email, 'senha-segura-123')
  const cadastro = await confirmarCadastro(email)
  await repositorio.atualizarStatusUsuario(cadastro.json().usuario.id, 'bloqueado')

  const bloqueada = await enviar('POST', '/api/v1/auth/login', { email, password: 'senha-segura-123' })
  const inexistente = await enviar('POST', '/api/v1/auth/login', {
    email: 'conta-inexistente@teste.local',
    password: 'senha-segura-123',
  })

  assert.equal(bloqueada.statusCode, 401)
  assert.equal(bloqueada.json().message, inexistente.json().message)
})

test('código de acesso é reenviado com limite, autentica e não pode ser reutilizado', async () => {
  const email = 'login-codigo@teste.local'
  await solicitarCadastro('Login por código', email, 'senha-segura-123')
  assert.equal((await confirmarCadastro(email)).statusCode, 200)

  const quantidadeEmailsAntes = emailsEnviados.length
  const primeiro = await enviar('POST', '/api/v1/auth/login/code', { email })
  const segundo = await enviar('POST', '/api/v1/auth/login/code', { email })
  assert.equal(primeiro.statusCode, 202)
  assert.deepEqual(primeiro.json(), segundo.json())
  assert.equal(emailsEnviados.length, quantidadeEmailsAntes + 1)

  const login = await enviar('POST', '/api/v1/auth/login/code/verify', { email, codigo: '123456' })
  assert.equal(login.statusCode, 200, login.body)
  assert.equal(login.json().usuario.email, email)
  assert.equal((await enviar('POST', '/api/v1/auth/login/code/verify', { email, codigo: '123456' })).statusCode, 401)
})

test('recuperação de senha revoga sessões e confirma notificação', async () => {
  const email = 'recuperar-senha@teste.local'
  await solicitarCadastro('Recuperar senha', email, 'senha-segura-123')
  const cadastro = await confirmarCadastro(email)
  const tokenAntigo = cadastro.json().accessToken

  const pedido = await enviar('POST', '/api/v1/auth/password/forgot', { email })
  assert.equal(pedido.statusCode, 202)
  const codigoErrado = await enviar('POST', '/api/v1/auth/password/reset', {
    email,
    codigo: '000000',
    senhaNova: 'senha-nova-segura',
  })
  assert.equal(codigoErrado.statusCode, 401)

  const redefinicao = await enviar('POST', '/api/v1/auth/password/reset', {
    email,
    codigo: '123456',
    senhaNova: 'senha-nova-segura',
  })
  assert.equal(redefinicao.statusCode, 200)
  assert.equal(redefinicao.json().notificationSent, true)
  assert.equal(emailsEnviados.at(-1).tipo, 'senha-alterada')

  const sessaoAntiga = await enviar('GET', '/api/v1/auth/me', undefined, cabecalho(tokenAntigo))
  assert.equal(sessaoAntiga.statusCode, 401)
  assert.equal((await enviar('POST', '/api/v1/auth/login', { email, password: 'senha-segura-123' })).statusCode, 401)
  assert.equal((await enviar('POST', '/api/v1/auth/login', { email, password: 'senha-nova-segura' })).statusCode, 200)
  assert.equal((await enviar('POST', '/api/v1/auth/password/reset', {
    email,
    codigo: '123456',
    senhaNova: 'outra-senha-segura',
  })).statusCode, 401)
})

test('códigos expirados e tentativas acima do limite não podem ser aceitos', async () => {
  const expirado = {
    email: 'codigo-expirado@teste.local',
    tipo: 'login',
    codigoHash: 'hash-valido',
    expiraEm: new Date(Date.now() - 1_000).toISOString(),
  }
  assert.equal(await repositorio.criarCodigoAutenticacao(expirado), true)
  assert.equal((await repositorio.verificarCodigoAutenticacao(expirado.email, 'login', 'hash-valido')).valido, false)

  const tentativas = {
    email: 'codigo-tentativas@teste.local',
    tipo: 'login',
    codigoHash: 'hash-valido',
    expiraEm: new Date(Date.now() + 60_000).toISOString(),
  }
  assert.equal(await repositorio.criarCodigoAutenticacao(tentativas), true)
  for (let tentativa = 0; tentativa < 5; tentativa += 1) {
    assert.equal((await repositorio.verificarCodigoAutenticacao(tentativas.email, 'login', 'hash-errado')).valido, false)
  }
  assert.equal((await repositorio.verificarCodigoAutenticacao(tentativas.email, 'login', 'hash-valido')).valido, false)
})

test('falha no envio não cria conta nem permite confirmar código inexistente', async () => {
  const repositorioComFalha = new RepositorioPlataformaEmMemoria()
  const appComFalha = await buildApp({
    repositorioPlataforma: repositorioComFalha,
    autenticacao: {
      enviadorEmail: {
        estaConfigurado: () => true,
        enviar: async () => { throw new Error('BREVO_ENVIO_FALHOU_503: teste') },
      },
      gerarCodigo: () => '654321',
    },
  })
  await appComFalha.ready()
  try {
    const solicitacao = await appComFalha.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { nome: 'Envio com falha', email: 'falha-email@teste.local', password: 'senha-segura-123' },
    })
    assert.equal(solicitacao.statusCode, 503)
    assert.equal(solicitacao.json().code, 'EMAIL_INDISPONIVEL')
    assert.equal(await repositorioComFalha.buscarUsuarioPorEmail('falha-email@teste.local'), undefined)
    const confirmacao = await appComFalha.inject({
      method: 'POST',
      url: '/api/v1/auth/register/verify',
      payload: { email: 'falha-email@teste.local', codigo: '654321' },
    })
    assert.equal(confirmacao.statusCode, 401)
  } finally {
    await appComFalha.close()
  }
})

test('o cliente Brevo envia os campos transacionais e o código com identidade visual do Prumo', async () => {
  let requisicao
  const sender = new BrevoEmailSender('chave-ficticia-de-teste', 'remetente@exemplo.test', 'Prumo G3', async (url, init) => {
    requisicao = { url, init }
    return new Response(null, { status: 201 })
  })
  await sender.enviar({ para: 'destino@exemplo.test', tipo: 'confirmar-cadastro', codigo: '123456' })

  assert.equal(requisicao.url, 'https://api.brevo.com/v3/smtp/email')
  assert.equal(requisicao.init.headers['api-key'], 'chave-ficticia-de-teste')
  const corpo = JSON.parse(requisicao.init.body)
  assert.equal(corpo.sender.email, 'remetente@exemplo.test')
  assert.equal(corpo.to[0].email, 'destino@exemplo.test')
  assert.match(corpo.htmlContent, /PRUMO · G3/)
  assert.match(corpo.htmlContent, /123456/)
})

test('OAuth Google valida a resposta por userinfo e usa redirect e PKCE configurados', async () => {
  const requisicoes = []
  const oauth = new GoogleOAuthService(
    'client-id-ficticio',
    'client-secret-ficticio',
    'https://g3-api-hml.onrender.com/api/v1/auth/google/callback',
    async (url, init) => {
      requisicoes.push({ url, init })
      if (url === 'https://oauth2.googleapis.com/token') {
        return new Response(JSON.stringify({ access_token: 'token-google-ficticio' }), { status: 200 })
      }
      return new Response(JSON.stringify({
        sub: 'google-subject',
        name: 'Pessoa Google',
        email: 'pessoa@exemplo.test',
        email_verified: true,
      }), { status: 200 })
    },
  )

  const url = new URL(oauth.criarUrlAutorizacao('state-unico', 'desafio-pkce'))
  assert.equal(url.searchParams.get('redirect_uri'), 'https://g3-api-hml.onrender.com/api/v1/auth/google/callback')
  assert.equal(url.searchParams.get('state'), 'state-unico')
  assert.equal(url.searchParams.get('code_challenge'), 'desafio-pkce')
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256')

  const perfil = await oauth.obterPerfilGoogle('codigo-autorizacao', 'verificador-pkce')
  assert.deepEqual(perfil, { subject: 'google-subject', nome: 'Pessoa Google', email: 'pessoa@exemplo.test' })
  assert.equal(requisicoes.length, 2)
  assert.equal(requisicoes[0].init.method, 'POST')
  assert.equal(new URLSearchParams(requisicoes[0].init.body).get('code_verifier'), 'verificador-pkce')
  assert.equal(requisicoes[1].init.headers.authorization, 'Bearer token-google-ficticio')
})

test('sessões não expõem tokens e uma conta não pode revogar sessão de outra', async () => {
  const email = 'sessoes@teste.local'
  await solicitarCadastro('Gerenciar sessões', email, 'senha-segura-123')
  const primeiroLogin = await confirmarCadastro(email)
  const segundoLogin = await enviar('POST', '/api/v1/auth/login', { email, password: 'senha-segura-123' })
  const sessoes = await enviar('GET', '/api/v1/auth/sessions', undefined, cabecalho(primeiroLogin.json().accessToken))

  assert.equal(sessoes.statusCode, 200)
  assert.equal(sessoes.json().length, 2)
  assert.equal(sessoes.json().filter((sessao) => sessao.atual).length, 1)
  assert.equal(JSON.stringify(sessoes.json()).includes('tokenHash'), false)

  const outroEmail = 'outra-sessao@teste.local'
  await solicitarCadastro('Outra sessão', outroEmail, 'senha-segura-123')
  const loginDeOutraConta = await confirmarCadastro(outroEmail)
  const sessaoDeOutraContaId = (await enviar(
    'GET',
    '/api/v1/auth/sessions',
    undefined,
    cabecalho(loginDeOutraConta.json().accessToken),
  )).json()[0].id
  const sessaoDeOutraConta = await enviar(
    'DELETE',
    `/api/v1/auth/sessions/${sessaoDeOutraContaId}`,
    undefined,
    cabecalho(primeiroLogin.json().accessToken),
  )
  assert.equal(sessaoDeOutraConta.statusCode, 204)
  assert.equal((await enviar('GET', '/api/v1/auth/me', undefined, cabecalho(loginDeOutraConta.json().accessToken))).statusCode, 200)

  const outraSessaoDaConta = sessoes.json().find((sessao) => !sessao.atual)
  assert.ok(outraSessaoDaConta)
  assert.equal((await enviar(
    'DELETE',
    `/api/v1/auth/sessions/${outraSessaoDaConta.id}`,
    undefined,
    cabecalho(primeiroLogin.json().accessToken),
  )).statusCode, 204)
  assert.equal((await enviar('GET', '/api/v1/auth/me', undefined, cabecalho(segundoLogin.json().accessToken))).statusCode, 401)
})

test('Google usa state de uso único, PKCE e ticket curto em vez de colocar JWT na URL', async () => {
  const { state, url } = await iniciarGoogle()
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256')

  const callback = await concluirGoogle(state)
  assert.equal(callback.statusCode, 302)
  const destino = new URL(callback.headers.location)
  const ticket = destino.searchParams.get('google_ticket')
  assert.ok(ticket)
  assert.equal(destino.searchParams.get('accessToken'), null)
  assert.equal(destino.searchParams.get('google_password'), 'setup')

  const sessao = await enviar('POST', '/api/v1/auth/google/session', { ticket })
  assert.equal(sessao.statusCode, 200, sessao.body)
  assert.equal(sessao.json().usuario.email, perfilGoogle.email)
  assert.equal((await enviar('POST', '/api/v1/auth/google/session', { ticket })).statusCode, 401)
  assert.equal((await concluirGoogle(state)).headers.location.includes('google_error'), true)

  const codigoSenha = await enviar('POST', '/api/v1/auth/password/forgot', { email: perfilGoogle.email })
  assert.equal(codigoSenha.statusCode, 202)
  assert.equal(emailsEnviados.at(-1).tipo, 'redefinir-senha')
  const redefinicao = await enviar('POST', '/api/v1/auth/password/reset', {
    email: perfilGoogle.email,
    codigo: '123456',
    senhaNova: 'senha-google-local-123',
  })
  assert.equal(redefinicao.statusCode, 200)
  const loginLocal = await enviar('POST', '/api/v1/auth/login', {
    email: perfilGoogle.email,
    password: 'senha-google-local-123',
  })
  assert.equal(loginLocal.statusCode, 200, loginLocal.body)
})

test('Google vincula somente conta autenticada com o mesmo e-mail verificado', async () => {
  const email = 'vincular-google@teste.local'
  await solicitarCadastro('Vincular Google', email, 'senha-segura-123')
  await confirmarCadastro(email)
  const login = await enviar('POST', '/api/v1/auth/login', { email, password: 'senha-segura-123' })
  const { state } = await iniciarGoogle('/api/v1/auth/google/link', cabecalho(login.json().accessToken))

  perfilGoogle = { subject: 'google-subject-vinculado', nome: 'Vincular Google', email }
  const vinculo = await concluirGoogle(state)
  assert.equal(vinculo.statusCode, 302)
  assert.equal(new URL(vinculo.headers.location).searchParams.get('google'), 'vinculado')
  assert.equal((await repositorio.buscarUsuarioPorGoogle(perfilGoogle.subject)).email, email)

  const { state: stateLogin } = await iniciarGoogle()
  const loginGoogle = await concluirGoogle(stateLogin)
  const ticket = new URL(loginGoogle.headers.location).searchParams.get('google_ticket')
  const sessao = await enviar('POST', '/api/v1/auth/google/session', { ticket })
  assert.equal(sessao.json().usuario.id, login.json().usuario.id)

  const { state: stateOutro } = await iniciarGoogle('/api/v1/auth/google/link', cabecalho(login.json().accessToken))
  perfilGoogle = { subject: 'google-subject-diferente', nome: 'Outra Conta', email: 'outra-conta@teste.local' }
  const rejeitado = await concluirGoogle(stateOutro)
  assert.equal(new URL(rejeitado.headers.location).searchParams.get('google_error'), 'falha')
  assert.equal(await repositorio.buscarUsuarioPorGoogle(perfilGoogle.subject), undefined)
})

test('a pessoa altera o próprio nome e exclui a conta digitando o e-mail; o site e as sessões somem', async () => {
  const email = 'excluir-conta@teste.local'
  await solicitarCadastro('Vai Sair', email, 'senha-segura-123')
  const token = (await confirmarCadastro(email)).json().accessToken

  const nomeCurto = await enviar('PATCH', '/api/v1/auth/account', { nome: 'A' }, cabecalho(token))
  assert.equal(nomeCurto.statusCode, 400)
  const renomeada = await enviar('PATCH', '/api/v1/auth/account', { nome: '  Novo Nome  ' }, cabecalho(token))
  assert.equal(renomeada.statusCode, 200, renomeada.body)
  assert.equal(renomeada.json().nome, 'Novo Nome')
  assert.equal((await enviar('GET', '/api/v1/auth/me', undefined, cabecalho(token))).json().nome, 'Novo Nome')

  const semConfirmar = await enviar('DELETE', '/api/v1/auth/account', { confirmacaoEmail: 'outro@teste.local' }, cabecalho(token))
  assert.equal(semConfirmar.statusCode, 400)
  assert.ok(await repositorio.buscarUsuarioPorEmail(email), 'conta continua existindo sem a confirmação correta')

  const usuarioId = (await repositorio.buscarUsuarioPorEmail(email)).id
  const excluida = await enviar('DELETE', '/api/v1/auth/account', { confirmacaoEmail: 'EXCLUIR-CONTA@teste.local' }, cabecalho(token))
  assert.equal(excluida.statusCode, 204, excluida.body)
  assert.equal(await repositorio.buscarUsuarioPorEmail(email), undefined)
  assert.equal(await repositorio.buscarPortfolioPorUsuario(usuarioId), undefined)
  assert.equal((await enviar('GET', '/api/v1/auth/sessions', undefined, cabecalho(token))).statusCode, 401)
  assert.equal((await enviar('POST', '/api/v1/auth/login', { email, password: 'senha-segura-123' })).statusCode, 401)
})

test('a conta da administradora não pode ser excluída pela tela de configurações', async () => {
  const login = await enviar('POST', '/api/v1/auth/login', { email: 'auth-flows-admin@teste.local', password: 'senha-inicial-admin-testes' })
  const token = login.json().accessToken
  const resposta = await enviar('DELETE', '/api/v1/auth/account', { confirmacaoEmail: 'auth-flows-admin@teste.local' }, cabecalho(token))
  assert.equal(resposta.statusCode, 403)
  assert.ok(await repositorio.buscarUsuarioPorEmail('auth-flows-admin@teste.local'))
})


test('sessão HTTP opcional não expõe o token no JSON e exige origem compatível', async () => {
  const email = 'cookie-qa@teste.local'
  await solicitarCadastro('Conta QA Cookie', email, 'senha-segura-123')
  const modo = { 'x-prumo-session': 'cookie' }
  const sessao = await enviar('POST', '/api/v1/auth/register/verify', { email, codigo: '123456' }, modo)
  assert.equal(sessao.statusCode, 200, sessao.body)
  assert.equal(sessao.json().tokenType, 'Cookie')
  assert.equal(sessao.json().accessToken, undefined)
  assert.equal(sessao.json().usuario.email, email)
  const cookie = sessao.headers['set-cookie']
  assert.match(cookie, /HttpOnly/)
  assert.match(cookie, /SameSite=Strict/)
  assert.match(cookie, /Max-Age=7200/)
  const transporte = { ...modo, 'x-prumo-session-id': sessao.json().sessionId, cookie: cookie.split(';')[0] }
  assert.equal((await enviar('GET', '/api/v1/auth/me', undefined, { ...modo, cookie: transporte.cookie })).statusCode, 401)
  assert.equal((await enviar('GET', '/api/v1/auth/me', undefined, { ...transporte, 'x-prumo-session-id': 'outra-sessao' })).statusCode, 401)
  assert.equal((await enviar('GET', '/api/v1/auth/me', undefined, { cookie: transporte.cookie })).statusCode, 401)
  const identidade = await enviar('GET', '/api/v1/auth/me', undefined, transporte)
  assert.equal(identidade.statusCode, 200, identidade.body)
  assert.equal(identidade.json().email, email)
  assert.equal(identidade.headers['cache-control'], 'no-store')
  const externa = await enviar('GET', '/api/v1/auth/me', undefined, { ...transporte, origin: 'https://externo.example', 'sec-fetch-site': 'cross-site' })
  assert.equal(externa.statusCode, 403)
  const outraOrigem = await enviar('GET', '/api/v1/auth/me', undefined, { ...transporte, origin: 'https://externo.example' })
  assert.equal(outraOrigem.statusCode, 403)
  const logout = await enviar('POST', '/api/v1/auth/logout', undefined, transporte)
  assert.equal(logout.statusCode, 204)
  assert.match(logout.headers['set-cookie'], /Max-Age=0/)
  assert.equal((await enviar('GET', '/api/v1/auth/me', undefined, transporte)).statusCode, 401)
  const legado = await enviar('POST', '/api/v1/auth/login', { email, password: 'senha-segura-123' })
  assert.equal(legado.statusCode, 200)
  assert.equal(legado.json().tokenType, 'Bearer')
  assert.equal(typeof legado.json().accessToken, 'string')
  assert.equal(legado.headers['set-cookie'], undefined)
})


test('Google e código por e-mail emitem sessão HttpOnly sem JWT no JSON', async () => {
  const email = 'cookie-codigo@teste.local'
  await solicitarCadastro('QA Código', email, 'senha-segura-123')
  assert.equal((await confirmarCadastro(email)).statusCode, 200)
  assert.equal((await enviar('POST','/api/v1/auth/login/code',{email})).statusCode,202)
  const modo = {'x-prumo-session':'cookie'}
  const validar = async (r, esperado) => {
    assert.equal(r.statusCode,200,r.body)
    const dados = r.json()
    assert.equal(dados.tokenType,'Cookie')
    assert.equal(dados.accessToken,undefined)
    assert.equal(dados.usuario.email,esperado)
    const headers = {...modo,'x-prumo-session-id':dados.sessionId,cookie:r.headers['set-cookie'].split(';')[0]}
    assert.equal((await enviar('GET','/api/v1/auth/me',undefined,headers)).json().email,esperado)
    return headers
  }
  const codigo = await enviar('POST','/api/v1/auth/login/code/verify',{email,codigo:'123456'},modo)
  const headers = await validar(codigo,email)
  assert.equal((await enviar('POST','/api/v1/auth/login/code/verify',{email,codigo:'123456'},modo)).statusCode,401)
  const anterior = perfilGoogle
  try {
    perfilGoogle = {subject:'google-cookie-qa',nome:'Google Cookie QA',email:'google-cookie-qa@teste.local'}
    const {state} = await iniciarGoogle()
    const callback = await concluirGoogle(state)
    const ticket = new URL(callback.headers.location).searchParams.get('google_ticket')
    assert.ok(ticket)
    const google = await enviar('POST','/api/v1/auth/google/session',{ticket},modo)
    const googleHeaders = await validar(google,perfilGoogle.email)
    assert.equal((await enviar('POST','/api/v1/auth/google/session',{ticket},modo)).statusCode,401)
    assert.equal((await enviar('GET','/api/v1/auth/me',undefined,{...googleHeaders,'x-prumo-session-id':headers['x-prumo-session-id']})).statusCode,401)
    assert.equal((await enviar('POST','/api/v1/auth/logout',undefined,googleHeaders)).statusCode,204)
    assert.equal((await enviar('GET','/api/v1/auth/me',undefined,headers)).statusCode,200)
  } finally { perfilGoogle = anterior }
})
