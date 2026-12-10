// Caso do Prumo d0ca08e3-4378-4efb-bf11-df307ca334b2 (rascunho): login com senha inválida.
// Rodar: node --import tsx --test tests/steps/unitario/backend/plataforma/autenticacao/auth-login-invalido.test.mjs
// Sem rede e sem dependência nova: usa app.inject do Fastify e o runner nativo do Node.
// O oráculo vem do contrato em backend/plataforma/autenticacao/controlador.ts, não de um requisito aprovado.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

// Credenciais só deste processo de teste; nenhuma senha real é usada.
process.env.ADMIN_EMAIL = 'editor-de-teste@teste.local'
process.env.ADMIN_PASSWORD = 'senha-correta-de-teste'
process.env.JWT_SECRET = 'segredo-so-para-teste'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')

let app

before(async () => {
  app = await buildApp()
  await app.ready()
})

after(async () => {
  await app.close()
})

const entrar = (payload) => app.inject({ method: 'POST', url: '/api/v1/auth/login', payload })

test('senha inválida: 401 CREDENCIAIS_INVALIDAS e nenhum token emitido', async () => {
  const resposta = await entrar({ email: 'editor-de-teste@teste.local', password: 'senha-errada' })

  assert.equal(resposta.statusCode, 401)
  const corpo = resposta.json()
  assert.equal(corpo.code, 'CREDENCIAIS_INVALIDAS')
  assert.equal(corpo.message, 'E-mail, senha ou código inválidos.')
  assert.equal(corpo.accessToken, undefined)
  assert.doesNotMatch(resposta.body, /eyJ[\w-]+\./, 'o corpo não pode conter um JWT')
})

test('login exige e-mail e não aceita o campo legado de usuário', async () => {
  const resposta = await entrar({ username: 'editor-de-teste', password: 'senha-correta-de-teste' })

  assert.equal(resposta.statusCode, 400)
  assert.equal(resposta.json().code, 'VALIDATION_ERROR')
})

test('após a falha, token inventado não abre rota protegida', async () => {
  const resposta = await app.inject({
    method: 'GET',
    url: '/api/v1/auth/me',
    headers: { authorization: 'Bearer token.inventado.invalido' },
  })

  assert.equal(resposta.statusCode, 401)
})

test('controle positivo: credencial correta emite token que a rota protegida aceita', async () => {
  const login = await entrar({ email: 'editor-de-teste@teste.local', password: 'senha-correta-de-teste' })
  assert.equal(login.statusCode, 200)

  const { accessToken } = login.json()
  const me = await app.inject({
    method: 'GET',
    url: '/api/v1/auth/me',
    headers: { authorization: `Bearer ${accessToken}` },
  })

  assert.equal(me.statusCode, 200)
  assert.equal(me.json().email, 'editor-de-teste@teste.local')
  assert.equal(me.json().papel, 'administradora')
})
