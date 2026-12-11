// Testes das rotas de SEO: sitemap.xml e robots.txt.
// Verificam persistência, publicação, indexação e isolamento entre usuários.

import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '500'
delete process.env.AUTH_MFA_ADMIN_OBRIGATORIA
delete process.env.AUTH_MFA_ADMIN_SEGREDOS
delete process.env.DATABASE_URL

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

const usuarioA = 'a1000000-0000-4000-8000-000000000001'
const usuarioB = 'b1000000-0000-4000-8000-000000000001'
const siteA = 'c1000000-0000-4000-8000-000000000001'
const siteB = 'c2000000-0000-4000-8000-000000000001'

async function repositorioComSitesPublicados() {
  const repo = new RepositorioPlataformaEmMemoria()
  const conteudoA = { website: { compartilhamento: { indexacao: 'index' } } }
  const conteudoB = { website: { compartilhamento: { indexacao: 'noindex' } } }
  await repo.criarUsuarioComPortfolio(
    { id: usuarioA, nome: 'TesteA', email: 'testea@teste.local', papel: 'usuario', status: 'ativo', emailVerificado: true },
    { id: siteA, usuarioId: usuarioA, endereco: 'site-index', conteudo: conteudoA, revisao: 1, publicado: false },
  )
  await repo.criarUsuarioComPortfolio(
    { id: usuarioB, nome: 'TesteB', email: 'testeb@teste.local', papel: 'usuario', status: 'ativo', emailVerificado: true },
    { id: siteB, usuarioId: usuarioB, endereco: 'site-noindex', conteudo: conteudoB, revisao: 1, publicado: false },
  )
  await repo.salvarPortfolio(usuarioA, 1, conteudoA, 'publicar', 'site-index')
  await repo.salvarPortfolio(usuarioB, 1, conteudoB, 'publicar', 'site-noindex')
  return repo
}

test('GET /:endereco/sitemap.xml: retorna 404 com XML vazio para endereço inexistente', async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  const app = await buildApp({ repositorioPlataforma: repositorio })

  const response = await app.inject({ method: 'GET', url: '/inexistente/sitemap.xml' })

  assert.equal(response.statusCode, 404)
  assert.equal(response.headers['content-type'], 'application/xml; charset=utf-8')
  assert.ok(response.payload.includes('<?xml version="1.0"'))
  assert.ok(response.payload.includes('<urlset'))

  await app.close()
})

test('GET /:endereco/robots.txt: retorna 404 com Disallow para endereço inexistente', async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  const app = await buildApp({ repositorioPlataforma: repositorio })

  const response = await app.inject({ method: 'GET', url: '/inexistente/robots.txt' })

  assert.equal(response.statusCode, 404)
  assert.equal(response.headers['content-type'], 'text/plain; charset=utf-8')
  assert.ok(response.payload.includes('User-agent: *'))
  assert.ok(response.payload.includes('Disallow: /'))

  await app.close()
})

test('GET /:endereco/sitemap.xml: site indexável retorna URL pública do site', async () => {
  const repositorio = await repositorioComSitesPublicados()
  const app = await buildApp({ repositorioPlataforma: repositorio })

  const response = await app.inject({ method: 'GET', url: '/site-index/sitemap.xml' })

  assert.equal(response.statusCode, 200)
  assert.equal(response.headers['content-type'], 'application/xml; charset=utf-8')
  assert.ok(response.payload.includes('<loc>'))
  assert.ok(response.payload.includes('/site-index'))
  assert.ok(response.payload.includes('<priority>1.0</priority>'))

  await app.close()
})

test('GET /:endereco/sitemap.xml: site noindex retorna sitemap vazio', async () => {
  const repositorio = await repositorioComSitesPublicados()
  const app = await buildApp({ repositorioPlataforma: repositorio })

  const response = await app.inject({ method: 'GET', url: '/site-noindex/sitemap.xml' })

  assert.equal(response.statusCode, 200)
  assert.ok(response.payload.includes('<urlset'))
  assert.ok(!response.payload.includes('<loc>'), 'Site noindex não deve listar URLs no sitemap')

  await app.close()
})

test('GET /:endereco/robots.txt: site indexável permite crawlers e cita sitemap', async () => {
  const repositorio = await repositorioComSitesPublicados()
  const app = await buildApp({ repositorioPlataforma: repositorio })

  const response = await app.inject({ method: 'GET', url: '/site-index/robots.txt' })

  assert.equal(response.statusCode, 200)
  assert.equal(response.headers['content-type'], 'text/plain; charset=utf-8')
  assert.ok(response.payload.includes('Allow: /'))
  assert.ok(response.payload.includes('Sitemap:'))
  assert.ok(response.payload.includes('/site-index/sitemap.xml'))

  await app.close()
})

test('GET /:endereco/robots.txt: site noindex bloqueia crawlers e cita sitemap', async () => {
  const repositorio = await repositorioComSitesPublicados()
  const app = await buildApp({ repositorioPlataforma: repositorio })

  const response = await app.inject({ method: 'GET', url: '/site-noindex/robots.txt' })

  assert.equal(response.statusCode, 200)
  assert.ok(response.payload.includes('Disallow: /'))
  assert.ok(response.payload.includes('Sitemap:'))
  assert.ok(response.payload.includes('/site-noindex/sitemap.xml'))

  await app.close()
})

test('Isolamento entre usuários: sitemap de A não contém URLs de B', async () => {
  const repositorio = await repositorioComSitesPublicados()
  const app = await buildApp({ repositorioPlataforma: repositorio })

  const respostaA = await app.inject({ method: 'GET', url: '/site-index/sitemap.xml' })
  const respostaB = await app.inject({ method: 'GET', url: '/site-noindex/sitemap.xml' })

  assert.ok(!respostaA.payload.includes('/site-noindex'), 'Sitemap de A não deve conter URL de B')
  assert.ok(!respostaB.payload.includes('/site-index'), 'Sitemap de B não deve conter URL de A')

  await app.close()
})
