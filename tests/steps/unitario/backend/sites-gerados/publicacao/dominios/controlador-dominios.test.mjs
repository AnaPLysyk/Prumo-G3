// Testes de API (HTTP) para as rotas de domínios personalizados.
// Foco: validar os endpoints HTTP, não o fluxo de autenticação.
// Os testes de serviço (servico-dominios.test.mjs) cobrem a lógica de negócio completa.

import assert from 'node:assert/strict'
import { before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@dominio-api-teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

const repositorio = new RepositorioPlataformaEmMemoria()
let app
const auth = (token) => ({ authorization: `Bearer ${token}` })

// Cria dados de teste diretamente no repositório (sem passar pelo fluxo de auth)
async function criarDadosTeste(usuarioId, portfolioId) {
  // Cria usuário e portfolio
  await repositorio.criarUsuarioComPortfolio(
    {
      id: usuarioId,
      nome: 'Test User',
      email: `${usuarioId}@teste.local`,
      senhaHash: 'hash',
      papel: 'usuario',
      status: 'ativo',
      criadoEm: new Date().toISOString(),
    },
    {
      id: portfolioId,
      usuarioId,
      endereco: usuarioId, // Usa usuarioId como endereco para garantir unicidade
      conteudo: { paginas: [], tipo: 'portfolio' },
      publicado: true,
      emExemplos: false,
      revisao: 1,
      atualizadoEm: new Date().toISOString(),
    }
  )

  // Cria plano com domínios habilitados
  const planoId = 'essencial'
  if (!await repositorio.buscarPlano(planoId)) {
    await repositorio.salvarPlano({
      id: planoId,
      nome: 'Essencial',
      descricao: 'Teste',
      valorCentavos: 1990,
      periodicidade: 'mensal',
      limiteSitesPublicados: 1,
      valorCriacaoCentavos: 0,
      limiteManutencao: 0,
      servicosInclusos: [],
      dominioProprioDisponivel: true,
      limiteDominiosPorSite: 3,
      limiteDominiosPorConta: 5,
      disponivel: true,
      atualizadoEm: new Date().toISOString(),
    })
  }

  // Cria assinatura
  await repositorio.salvarAssinatura({
    id: crypto.randomUUID(),
    usuarioId,
    planoId,
    valorCentavos: 1990,
    periodicidade: 'mensal',
    limiteSitesPublicados: 1,
    status: 'ativa',
    criadoEm: new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
  })

  // Cria sessão
  const sessaoId = crypto.randomUUID()
  await repositorio.criarSessao({
    id: sessaoId,
    usuarioId,
    papel: 'usuario',
    criadoEm: new Date().toISOString(),
    expiraEm: new Date(Date.now() + 3600000).toISOString(),
  })

  // Gera token JWT
  const token = app.jwt.sign({
    usuarioId,
    papel: 'usuario',
    sessaoId,
  })

  return { token, usuarioId, portfolioId }
}

before(async () => {
  app = await buildApp({
    repositorioPlataforma: repositorio,
  })
})

// --- GET /api/v1/me/dominios ---

test('GET /me/dominios: requer autenticação', async () => {
  const resposta = await app.inject({ method: 'GET', url: '/api/v1/me/dominios' })
  assert.equal(resposta.statusCode, 401)
})

test('GET /me/dominios: lista vazia para conta sem domínios', async () => {
  const usuarioId = crypto.randomUUID()
  const portfolioId = crypto.randomUUID()
  const { token } = await criarDadosTeste(usuarioId, portfolioId)
  
  const resposta = await app.inject({ 
    method: 'GET', 
    url: '/api/v1/me/dominios', 
    headers: auth(token) 
  })
  
  assert.equal(resposta.statusCode, 200)
  const body = resposta.json()
  assert.ok(Array.isArray(body))
  assert.equal(body.length, 0)
})

// --- POST /api/v1/me/dominios ---

test('POST /me/dominios: adiciona domínio com sucesso', async () => {
  const usuarioId = crypto.randomUUID()
  const portfolioId = crypto.randomUUID()
  const { token } = await criarDadosTeste(usuarioId, portfolioId)
  
  const resposta = await app.inject({
    method: 'POST',
    url: '/api/v1/me/dominios',
    headers: { ...auth(token), 'content-type': 'application/json' },
    payload: { portfolioId, nome: 'marca.com.br' },
  })
  
  assert.equal(resposta.statusCode, 201, resposta.body)
  const body = resposta.json()
  assert.equal(body.nome, 'marca.com.br')
  assert.equal(body.statusVerificacao, 'pendente')
  assert.ok(body.codigoVerificacao.startsWith('prumo-'))
})

test('POST /me/dominios: rejeita domínio inválido', async () => {
  const usuarioId = crypto.randomUUID()
  const portfolioId = crypto.randomUUID()
  const { token } = await criarDadosTeste(usuarioId, portfolioId)
  
  const resposta = await app.inject({
    method: 'POST',
    url: '/api/v1/me/dominios',
    headers: { ...auth(token), 'content-type': 'application/json' },
    payload: { portfolioId, nome: 'invalido' },
  })
  
  assert.equal(resposta.statusCode, 400)
})

test('POST /me/dominios: normaliza o domínio', async () => {
  const usuarioId = crypto.randomUUID()
  const portfolioId = crypto.randomUUID()
  const { token } = await criarDadosTeste(usuarioId, portfolioId)

  const resposta = await app.inject({
    method: 'POST',
    url: '/api/v1/me/dominios',
    headers: { ...auth(token), 'content-type': 'application/json' },
    payload: { portfolioId, nome: 'HTTPS://WWW.OUTRAMARCA.COM.BR/' },
  })

  assert.equal(resposta.statusCode, 201, resposta.body)
  assert.equal(resposta.json().nome, 'outramarca.com.br')
})

// --- DELETE /api/v1/me/dominios/:id ---

test('DELETE /me/dominios/:id: remove domínio com sucesso', async () => {
  const usuarioId = crypto.randomUUID()
  const portfolioId = crypto.randomUUID()
  const { token } = await criarDadosTeste(usuarioId, portfolioId)
  
  // Adiciona domínio primeiro
  const postRes = await app.inject({
    method: 'POST',
    url: '/api/v1/me/dominios',
    headers: { ...auth(token), 'content-type': 'application/json' },
    payload: { portfolioId, nome: 'remover.com' },
  })
  const dominioId = postRes.json().id
  
  const resposta = await app.inject({
    method: 'DELETE',
    url: `/api/v1/me/dominios/${dominioId}`,
    headers: auth(token),
  })
  
  assert.equal(resposta.statusCode, 200)
  
  // Confirma que foi removido
  const lista = await app.inject({
    method: 'GET',
    url: '/api/v1/me/dominios',
    headers: auth(token),
  })
  assert.equal(lista.json().length, 0)
})

test('DELETE /me/dominios/:id: rejeita domínio de outro usuário', async () => {
  const usuarioId1 = crypto.randomUUID()
  const portfolioId1 = crypto.randomUUID()
  const conta1 = await criarDadosTeste(usuarioId1, portfolioId1)
  
  const usuarioId2 = crypto.randomUUID()
  const portfolioId2 = crypto.randomUUID()
  const conta2 = await criarDadosTeste(usuarioId2, portfolioId2)
  
  // Conta1 adiciona um domínio
  const postRes = await app.inject({
    method: 'POST',
    url: '/api/v1/me/dominios',
    headers: { ...auth(conta1.token), 'content-type': 'application/json' },
    payload: { portfolioId: conta1.portfolioId, nome: 'nao-remover.com' },
  })
  const dominioId = postRes.json().id
  
  // Conta2 tenta remover
  const resposta = await app.inject({
    method: 'DELETE',
    url: `/api/v1/me/dominios/${dominioId}`,
    headers: auth(conta2.token),
  })
  
  assert.ok(resposta.statusCode === 403 || resposta.statusCode === 404)
})

// --- Isolamento entre contas ---

test('POST /me/dominios: bloqueia domínio já em uso por outra conta', async () => {
  const usuarioId1 = crypto.randomUUID()
  const portfolioId1 = crypto.randomUUID()
  const conta1 = await criarDadosTeste(usuarioId1, portfolioId1)
  
  const usuarioId2 = crypto.randomUUID()
  const portfolioId2 = crypto.randomUUID()
  const conta2 = await criarDadosTeste(usuarioId2, portfolioId2)
  
  // Conta1 adiciona domínio
  const res1 = await app.inject({
    method: 'POST',
    url: '/api/v1/me/dominios',
    headers: { ...auth(conta1.token), 'content-type': 'application/json' },
    payload: { portfolioId: conta1.portfolioId, nome: 'compartilhado.com' },
  })
  assert.equal(res1.statusCode, 201)
  
  // Conta2 tenta adicionar o mesmo domínio
  const res2 = await app.inject({
    method: 'POST',
    url: '/api/v1/me/dominios',
    headers: { ...auth(conta2.token), 'content-type': 'application/json' },
    payload: { portfolioId: conta2.portfolioId, nome: 'compartilhado.com' },
  })
  assert.equal(res2.statusCode, 409)
})
