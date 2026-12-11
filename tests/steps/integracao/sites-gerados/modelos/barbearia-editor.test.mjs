import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { criarSite, obterSite, MODELOS_DE_SITE } from '../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import { camposDoComponente, SECOES_PRONTAS } from '../../../../../frontend/plataforma/editor/biblioteca/catalogo-de-componentes.ts'

test('barbearia oferece seções editáveis sem reservar horários fictícios', () => {
  assert.ok(MODELOS_DE_SITE.servicos.segmentos.some(s => s.valor === 'barbearia'))
  const site = criarSite('servicos', 'barbearia', 'Minha barbearia')
  assert.equal(site.segmento, 'barbearia')
  const secoes = site.paginas[0].secoes
  const componentes = secoes.flatMap(s => s.componentes)
  for (const tipo of ['catalogo','equipe','galeria','tabela','contato','mapa','faq','botao']) {
    assert.ok(componentes.some(c => c.tipo === tipo), tipo)
  }
  const catalogo = componentes.find(c => c.tipo === 'catalogo')
  assert.ok(catalogo.itens.every(i => i.includes('min')))
  assert.ok(catalogo.exemplo)
  const contato = componentes.find(c => c.tipo === 'contato')
  assert.equal(contato.link, '')
  assert.ok(camposDoComponente('contato', 'servicos').some(c => c.chave === 'link'))
  contato.link = 'https://wa.me/5551999999999'
  catalogo.itens = ['Corte | R$ 60,00 | 40 min']
  const restaurado = obterSite(JSON.parse(JSON.stringify(site)), undefined)
  assert.equal(restaurado.paginas[0].secoes.flatMap(s => s.componentes).find(c => c.id === contato.id).link, contato.link)
  assert.deepEqual(restaurado.paginas[0].secoes.flatMap(s => s.componentes).find(c => c.id === catalogo.id).itens, catalogo.itens)
})

test('modelo tem acesso direto na biblioteca de sites vazios', () => {
  const painel = readFileSync(new URL('../../../../../frontend/plataforma/editor/paineis/PainelDeConteudo.tsx', import.meta.url), 'utf8')
  assert.ok(painel.includes("definirIdeiasDe('barbearia')"))
  const abertura = SECOES_PRONTAS.find((secao) => secao.chave === 'abertura-mosaico')
  assert.ok(abertura, 'a composição visual também fica disponível para sites criados do zero')
  assert.ok(abertura.componentes.some((componente) => componente.tipo === 'galeria' && componente.formato === 'quebra-cabeca'))
})
test('segmento não altera modelo padrão de serviços', () => {
  const site = criarSite('servicos', 'consultoria')
  assert.equal(site.segmento, 'consultoria')
  assert.equal(site.paginas[0].secoes.length, 5)
})

test('API conserva conteúdo e links do modelo de barbearia no rascunho', async () => {
  process.env.API_HOST = '127.0.0.1'
  process.env.ADMIN_EMAIL = 'admin-barber@teste.local'
  process.env.ADMIN_PASSWORD = 'senha-forte-de-teste-barber'
  process.env.JWT_SECRET = 'segredo-de-teste-barber-com-mais-de-trinta-e-dois'
  const { buildApp } = await import('../../../../../backend/compartilhado/aplicacao.ts')
  const { RepositorioPlataformaEmMemoria } = await import('../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
  const app = await buildApp({
    publicacaoSemAssinatura: true,
    repositorioPlataforma: new RepositorioPlataformaEmMemoria(),
    autenticacao: { enviadorEmail: { estaConfigurado: () => true, enviar: async () => ({}) }, gerarCodigo: () => '123456' },
  })
  await app.ready()
  try {
    const email = 'barbearia-editor@teste.local'
    const cadastro = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { nome: 'Conta Barber', email, password: 'senha-segura-barber' } })
    assert.equal(cadastro.statusCode, 202)
    const verificacao = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
    assert.equal(verificacao.statusCode, 200)
    const authorization = 'Bearer ' + verificacao.json().accessToken
    const website = criarSite('servicos','barbearia','Barbearia teste')
    const componentes = website.paginas[0].secoes.flatMap(s => s.componentes)
    const contato = componentes.find(c => c.tipo === 'contato')
    contato.link = 'https://wa.me/5551999999999'
    contato.exemplo = false
    const catalogo = componentes.find(c => c.tipo === 'catalogo')
    catalogo.itens = ['Corte | R$ 60,00 | 40 min']
    catalogo.exemplo = false
    const atual = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: { authorization } })
    const salvo = await app.inject({ method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: { authorization },
      payload: { revisaoEsperada: atual.json().revisao, conteudo: { ...atual.json().conteudo, website }, publicado: false } })
    assert.equal(salvo.statusCode, 200, salvo.body)
    const lido = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: { authorization } })
    assert.equal(lido.statusCode, 200)
    const recuperado = lido.json().conteudo.website
    assert.equal(recuperado.segmento, 'barbearia')
    assert.equal(recuperado.paginas[0].secoes.length, website.paginas[0].secoes.length)
    const elementos = recuperado.paginas[0].secoes.flatMap(s => s.componentes)
    assert.equal(elementos.find(c => c.id === contato.id).link, contato.link)
    assert.deepEqual(elementos.find(c => c.id === catalogo.id).itens, catalogo.itens)
  } finally { await app.close() }
})
