
import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'qa-local-only-password-123'
process.env.JWT_SECRET = 'qa-local-only-security-regression-secret'
const { buildApp } = await import('../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const repo = new RepositorioPlataformaEmMemoria()
let app, cliente, admin
const auth = token => ({ authorization: 'Bearer ' + token })
before(async () => {
  app = await buildApp({ repositorioPlataforma: repo, autenticacao: {
    enviadorEmail: { estaConfigurado: () => true, enviar: async () => ({}) },
    gerarCodigo: () => '123456',
  } })
  await app.ready()
  const email = 'cliente-seguranca@teste.local'
  const r = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { nome: 'Cliente QA', email, password: 'qa-local-only-password-456' } })
  assert.equal(r.statusCode, 202)
  const v = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(v.statusCode, 200)
  cliente = v.json()
  const a = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } })
  assert.equal(a.statusCode, 200)
  admin = a.json()
})
after(async () => app?.close())
for (const path of ['planos','campanha','cupons','comunicacoes','pagamentos','auditoria']) {
  const url = '/api/v1/admin/comercial/' + path
  test('controle de acesso comercial: ' + path, async () => {
    const anon = await app.inject({ method: 'GET', url })
    assert.equal(anon.statusCode, 401)
    assert.equal(anon.headers['cache-control'], 'no-store')
    const comum = await app.inject({ method: 'GET', url, headers: auth(cliente.accessToken) })
    assert.equal(comum.statusCode, 403)
    assert.equal(comum.headers['cache-control'], 'no-store')
    assert.equal((await app.inject({ method: 'GET', url, headers: auth(admin.accessToken) })).statusCode, 200)
  })
}
test('papel atual no banco prevalece sobre sessao anterior', async () => {
  await repo.atualizarPapelUsuario(cliente.usuario.id, 'administradora')
  try {
    const resposta = await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(cliente.accessToken) })
    assert.equal(resposta.statusCode, 401)
  } finally {
    await repo.atualizarPapelUsuario(cliente.usuario.id, 'usuario')
  }
})
test('conta bloqueada perde acesso mesmo antes da limpeza de sessoes', async () => {
  await repo.atualizarStatusUsuario(cliente.usuario.id, 'bloqueado')
  try {
    const resposta = await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(cliente.accessToken) })
    assert.equal(resposta.statusCode, 401)
  } finally {
    await repo.atualizarStatusUsuario(cliente.usuario.id, 'ativo')
  }
})
test('administracao rebaixada perde acesso mesmo antes da limpeza de sessoes', async () => {
  await repo.atualizarPapelUsuario(admin.usuario.id, 'usuario')
  try {
    const resposta = await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/planos', headers: auth(admin.accessToken) })
    assert.equal(resposta.statusCode, 401)
  } finally {
    await repo.atualizarPapelUsuario(admin.usuario.id, 'administradora')
  }
})
