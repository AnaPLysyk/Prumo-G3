import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

const enviador = { estaConfigurado: () => true, enviar: async () => ({}) }
const opcoesDoApp = (repositorio) => ({ repositorioPlataforma: repositorio, autenticacao: { enviadorEmail: enviador, gerarCodigo: () => '123456' } })
const repositorio = new RepositorioPlataformaEmMemoria()
const auth = (token) => ({ authorization: `Bearer ${token}` })
let app
let token

before(async () => {
  app = await buildApp(opcoesDoApp(repositorio))
  await app.ready()
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: '203.0.113.90', payload: { nome: 'Conta atômica', email: 'atomica@teste.local', password: 'senha-segura-123' } })
  token = (await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email: 'atomica@teste.local', codigo: '123456' } })).json().accessToken
})

after(async () => app.close())

const meuSite = async () => (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(token) })).json()
const gravar = (site, conteudo, publicado) => app.inject({
  method: 'PUT', url: `/api/v1/me/sites/rascunho?endereco=${site.endereco}`, headers: auth(token),
  payload: { revisaoEsperada: site.revisao, conteudo, publicado },
})
const nomePublicado = async (endereco) => (await app.inject({ method: 'GET', url: `/api/v1/sites/${endereco}` })).json().conteudo?.profile?.name

test('uma publicação que falha preserva a última versão válida no ar', async () => {
  const site = await meuSite()
  site.conteudo.profile.name = 'Versão 1 publicada'
  const primeira = await gravar(site, site.conteudo, true)
  assert.equal(primeira.statusCode, 200, primeira.body)
  assert.equal(await nomePublicado(site.endereco), 'Versão 1 publicada')

  // Falha 1: revisão velha (outra aba salvou antes). Nada muda no ar.
  const atual = await meuSite()
  const novo = structuredClone(atual.conteudo)
  novo.profile.name = 'Versão 2 que não pode ir ao ar'
  const conflito = await gravar({ ...atual, revisao: atual.revisao - 1 }, novo, true)
  assert.equal(conflito.statusCode, 409)
  assert.equal(await nomePublicado(site.endereco), 'Versão 1 publicada')
  assert.equal((await meuSite()).conteudo.profile.name, 'Versão 1 publicada', 'o rascunho também não foi tocado pela gravação recusada')

  // Falha 2: conteúdo fora do contrato. A validação recusa antes de gravar qualquer coisa.
  const invalido = await gravar(atual, { profile: 'isto não é um perfil' }, true)
  assert.equal(invalido.statusCode, 400)
  assert.equal(await nomePublicado(site.endereco), 'Versão 1 publicada')

  // Falha 3: o repositório falha no meio da gravação. A versão publicada continua a anterior.
  const original = repositorio.salvarPortfolio.bind(repositorio)
  repositorio.salvarPortfolio = async () => { throw new Error('queda do banco no meio da gravação') }
  try {
    const caiu = await gravar(atual, novo, true)
    assert.equal(caiu.statusCode, 500)
  } finally {
    repositorio.salvarPortfolio = original
  }
  assert.equal(await nomePublicado(site.endereco), 'Versão 1 publicada')

  // Com tudo normal de novo, a mesma publicação funciona e só então a versão 2 vai ao ar.
  const certa = await gravar(atual, novo, true)
  assert.equal(certa.statusCode, 200, certa.body)
  assert.equal(await nomePublicado(site.endereco), 'Versão 2 que não pode ir ao ar')
})

test('repetir a mesma gravação não duplica nem corrompe: a segunda recebe conflito e o conteúdo é o mesmo', async () => {
  const site = await meuSite()
  const conteudo = structuredClone(site.conteudo)
  conteudo.profile.name = 'Gravação repetida'
  const [a, b] = await Promise.all([gravar(site, conteudo, false), gravar(site, conteudo, false)])
  assert.deepEqual([a.statusCode, b.statusCode].sort(), [200, 409], 'uma passa, a outra vê a revisão mudada')
  const depois = await meuSite()
  assert.equal(depois.revisao, site.revisao + 1, 'a revisão subiu uma única vez')
  assert.equal(depois.conteudo.profile.name, 'Gravação repetida')
})

test('reiniciar a API não perde sessão, rascunho nem publicação (outro processo, mesmo banco)', async () => {
  const site = await meuSite()
  const endereco = site.endereco
  const publicadoAntes = await nomePublicado(endereco)
  assert.ok(publicadoAntes)

  // Segundo processo sobre o mesmo repositório: é o que o Render faz num deploy ou reinício.
  const reiniciada = await buildApp(opcoesDoApp(repositorio))
  await reiniciada.ready()
  try {
    const comTokenAntigo = await reiniciada.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(token) })
    assert.equal(comTokenAntigo.statusCode, 200, 'a sessão está no banco, então sobrevive ao reinício')
    assert.equal(comTokenAntigo.json().conteudo.profile.name, site.conteudo.profile.name, 'o rascunho está intacto')
    assert.equal((await reiniciada.inject({ method: 'GET', url: `/api/v1/sites/${endereco}` })).json().conteudo.profile.name, publicadoAntes, 'o site continua publicado')
  } finally {
    await reiniciada.close()
  }
})
