import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

const repositorio = new RepositorioPlataformaEmMemoria()
const contas = {}
let app
let ip = 0
const ROTA_RASCUNHO = '/api/v1/me/sites/rascunho'
const ROTA_ENDERECO = '/api/v1/me/sites/endereco'
const auth = (token) => ({ authorization: `Bearer ${token}` })
const enviador = { estaConfigurado: () => true, enviar: async () => ({}) }

async function criarConta(chave) {
  const email = `${chave}@teste.local`
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: `203.0.113.${++ip}`, payload: { nome: `Conta ${chave}`, email, password: 'senha-segura-123' } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  contas[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id, email }
}

const meuSite = async (chave, endereco) => (await app.inject({ method: 'GET', url: `${ROTA_RASCUNHO}${endereco ? `?endereco=${endereco}` : ''}`, headers: auth(contas[chave].token) })).json()
const salvar = async (chave, publicado, site) => {
  const atual = site ?? await meuSite(chave)
  return app.inject({
    method: 'PUT', url: `${ROTA_RASCUNHO}?endereco=${atual.endereco}`, headers: auth(contas[chave].token),
    payload: { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado },
  })
}
const disponibilidade = async (chave, desejado, enderecoAtual) =>
  (await app.inject({
    method: 'GET',
    url: `/api/v1/me/sites/endereco/disponibilidade?desejado=${encodeURIComponent(desejado)}${enderecoAtual ? `&endereco=${encodeURIComponent(enderecoAtual)}` : ''}`,
    headers: auth(contas[chave].token),
  })).json()
const trocar = (chave, novoEndereco, { confirmacao, endereco } = {}) =>
  app.inject({
    // Os dois caminhos saem como constantes limpas: dentro de um template interpolado o inventário de
    // testes não enxerga a rota e a escrita contava como "sem teste" apesar dos 11 cenários abaixo.
    method: 'PUT', url: `${ROTA_ENDERECO}${endereco ? `?endereco=${encodeURIComponent(endereco)}` : ''}`, headers: auth(contas[chave].token),
    payload: { novoEndereco, ...(confirmacao === undefined ? {} : { confirmacao }) },
  })
const visitar = (endereco) => app.inject({ method: 'GET', url: `/api/v1/sites/${endereco}` })
const paginaHtml = (endereco) => app.inject({ method: 'GET', url: `/p/${endereco}` })

before(async () => {
  app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: enviador, gerarCodigo: () => '123456' },
  })
  await app.ready()
  for (const chave of ['livre', 'publicada', 'outra', 'corrida', 'apagavel']) await criarConta(chave)
})

after(async () => app.close())

test('disponibilidade normaliza o texto e valida tamanho, formato e palavras reservadas', async () => {
  const normalizado = await disponibilidade('livre', 'Meu Portfólio! 2026')
  assert.equal(normalizado.endereco, 'meu-portfolio-2026')
  assert.equal(normalizado.disponivel, true)
  assert.equal(normalizado.problema, null)

  const reservada = await disponibilidade('livre', 'ana')
  assert.equal(reservada.disponivel, false)
  assert.ok(reservada.problema, 'palavra reservada precisa de explicação')

  const curta = await disponibilidade('livre', 'ab')
  assert.equal(curta.disponivel, false)
  assert.ok(curta.problema)

  const longa = await disponibilidade('livre', 'x'.repeat(70))
  assert.ok(longa.endereco.length <= 60, 'normalização corta no limite')

  const atual = await meuSite('livre')
  const proprio = await disponibilidade('livre', atual.endereco, atual.endereco)
  assert.equal(proprio.disponivel, true, 'o endereço atual do próprio site conta como disponível')
})

test('slug inválido ou reservado na troca devolve 400 com explicação', async () => {
  const reservada = await trocar('livre', 'admin')
  assert.equal(reservada.statusCode, 400)
  assert.equal(reservada.json().code, 'ENDERECO_INVALIDO')
  const vazia = await trocar('livre', '!!!')
  assert.equal(vazia.statusCode, 400)
  assert.equal(vazia.json().code, 'ENDERECO_INVALIDO')
})

test('antes da primeira publicação a troca é livre e não mexe no conteúdo nem no id interno', async () => {
  const antes = await meuSite('livre')
  const resposta = await trocar('livre', 'Site da Livre!')
  assert.equal(resposta.statusCode, 200, resposta.body)
  const depois = resposta.json()
  assert.equal(depois.endereco, 'site-da-livre')
  assert.equal(depois.id, antes.id, 'identificador interno é imutável')
  assert.equal(depois.revisao, antes.revisao, 'troca de endereço não é revisão de conteúdo')
  assert.deepEqual(depois.conteudo, antes.conteudo)
  assert.equal(depois.publicado, false)
  assert.ok(depois.enderecosAnteriores.includes(antes.endereco), 'endereço antigo fica registrado como alias')
  assert.equal((await meuSite('livre')).endereco, 'site-da-livre')
})

test('site publicado exige confirmação explícita para trocar o endereço', async () => {
  const publicada = await salvar('publicada', true)
  assert.equal(publicada.statusCode, 200, publicada.body)
  const semConfirmar = await trocar('publicada', 'vitrine-publicada')
  assert.equal(semConfirmar.statusCode, 400)
  assert.equal(semConfirmar.json().code, 'CONFIRMACAO_NECESSARIA')
  assert.equal((await meuSite('publicada')).endereco, publicada.json().endereco, 'recusa não altera nada')
  const confirmada = await trocar('publicada', 'vitrine-publicada', { confirmacao: true })
  assert.equal(confirmada.statusCode, 200, confirmada.body)
  assert.equal(confirmada.json().endereco, 'vitrine-publicada')
  assert.equal(confirmada.json().publicado, true)
})

test('endereço antigo continua abrindo o site: API, página HTML, contato, assistente e galeria', async () => {
  const atual = await meuSite('publicada')
  const antigo = atual.enderecosAnteriores[0]
  assert.ok(antigo)

  const viaAlias = await visitar(antigo)
  assert.equal(viaAlias.statusCode, 200)
  assert.equal(viaAlias.json().endereco, atual.endereco, 'a API devolve o endereço canônico')
  assert.deepEqual(viaAlias.json().conteudo, (await visitar(atual.endereco)).json().conteudo)

  const html = await paginaHtml(antigo)
  assert.equal(html.statusCode, 301)
  assert.equal(html.headers.location, `/p/${atual.endereco}`)
  assert.equal((await paginaHtml(atual.endereco)).statusCode, 200)

  const contato = await app.inject({ method: 'POST', url: `/api/v1/sites/${antigo}/contato`, payload: { nome: 'Visitante', email: 'v@exemplo.com', mensagem: 'Oi pelo link antigo' } })
  assert.equal(contato.statusCode, 202, contato.body)

  // O assistente responde igual pelo alias e pelo endereço atual (mesmo site, mesma configuração).
  const mensagem = { message: 'Olá' }
  const peloAlias = await app.inject({ method: 'POST', url: `/api/v1/sites/${antigo}/assistant/messages`, payload: mensagem })
  const peloAtual = await app.inject({ method: 'POST', url: `/api/v1/sites/${atual.endereco}/assistant/messages`, payload: mensagem })
  assert.equal(peloAlias.statusCode, peloAtual.statusCode)
  assert.notEqual(peloAlias.statusCode, 404, 'alias não pode parecer site inexistente')

  const galeria = (await app.inject({ method: 'GET', url: '/api/v1/exemplos' })).json()
  assert.ok(galeria.some((item) => item.endereco === atual.endereco), 'galeria usa o endereço atual')
  assert.ok(!galeria.some((item) => item.endereco === antigo), 'galeria não duplica o site pelo alias')
})

test('alias não pode ser apropriado por outra conta', async () => {
  const antigo = (await meuSite('publicada')).enderecosAnteriores[0]
  const consulta = await disponibilidade('outra', antigo)
  assert.equal(consulta.disponivel, false)
  const tentativa = await trocar('outra', antigo)
  assert.equal(tentativa.statusCode, 409)
  assert.equal(tentativa.json().code, 'ENDERECO_EM_USO')
})

test('o próprio alias é reutilizável: voltar ao endereço antigo absorve o alias', async () => {
  const antes = await meuSite('publicada')
  const antigo = antes.enderecosAnteriores[0]
  const volta = await trocar('publicada', antigo, { confirmacao: true })
  assert.equal(volta.statusCode, 200, volta.body)
  const depois = volta.json()
  assert.equal(depois.endereco, antigo)
  assert.ok(!depois.enderecosAnteriores.includes(antigo), 'alias próprio foi absorvido, não duplicado')
  assert.ok(depois.enderecosAnteriores.includes('vitrine-publicada'), 'o endereço deixado agora é o alias')
  const html = await paginaHtml('vitrine-publicada')
  assert.equal(html.statusCode, 301)
  assert.equal(html.headers.location, `/p/${antigo}`)
})

test('trocas simultâneas para o mesmo endereço: uma vence, a outra recebe 409', async () => {
  const [a, b] = await Promise.all([trocar('outra', 'endereco-disputado'), trocar('corrida', 'endereco-disputado')])
  assert.deepEqual([a.statusCode, b.statusCode].sort(), [200, 409])
  const perdedora = a.statusCode === 409 ? a : b
  assert.equal(perdedora.json().code, 'ENDERECO_EM_USO')
})

test('site de outra conta é tratado como inexistente na troca de endereço', async () => {
  const daOutra = (await meuSite('publicada')).endereco
  const resposta = await trocar('outra', 'qualquer-coisa', { endereco: daOutra })
  assert.equal(resposta.statusCode, 404)
  assert.equal((await meuSite('publicada')).endereco, daOutra, 'o site da outra conta ficou intacto')
})

test('excluir o site libera o endereço atual e os aliases para outras contas', async () => {
  const novo = await app.inject({ method: 'POST', url: '/api/v1/me/sites', headers: auth(contas.apagavel.token) })
  assert.equal(novo.statusCode, 201, novo.body)
  const enderecoGerado = novo.json().endereco
  const renomeado = await trocar('apagavel', 'temporario-apagavel', { endereco: enderecoGerado })
  assert.equal(renomeado.statusCode, 200, renomeado.body)
  const excluido = await app.inject({ method: 'DELETE', url: '/api/v1/me/sites/temporario-apagavel', headers: auth(contas.apagavel.token) })
  assert.equal(excluido.statusCode, 204, excluido.body)
  assert.equal((await disponibilidade('outra', 'temporario-apagavel')).disponivel, true, 'endereço atual liberado')
  assert.equal((await disponibilidade('outra', enderecoGerado)).disponivel, true, 'alias liberado junto')
})
test('link curto e legado servem o mesmo site, com canonical curto e rotas protegidas', async () => {
  const atual = await meuSite('publicada')
  const novo = await app.inject({ method: 'GET', url: '/' + atual.endereco })
  const legado = await paginaHtml(atual.endereco)
  assert.equal(novo.statusCode, 200)
  assert.equal(legado.statusCode, 200)
  assert.equal(novo.body, legado.body)
  assert.ok(novo.body.includes('/' + atual.endereco + '"'))
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho' })).statusCode, 401)
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/rota-nao-existe' })).statusCode, 404)
  const ausente = await app.inject({ method: 'GET', url: '/nao-existe-qa-xyz' })
  assert.ok(ausente.body.includes('noindex'))
  const alias = atual.enderecosAnteriores[0]
  const redirecionado = await app.inject({ method: 'GET', url: '/' + alias })
  assert.equal(redirecionado.statusCode, 301)
  assert.equal(redirecionado.headers.location, '/' + atual.endereco)
})
