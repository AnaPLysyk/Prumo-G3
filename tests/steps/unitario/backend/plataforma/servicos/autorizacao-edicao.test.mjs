import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

const DIA_MS = 86_400_000
const repositorio = new RepositorioPlataformaEmMemoria()
const contas = {}
const emails = []
let app
let tokenAdmin
let idAdmin
let ip = 0
// Relógio controlado: o vencimento do prazo é medido avançando o tempo do servidor, nunca esperando.
let deslocamentoMs = 0
const relogio = () => new Date(Date.now() + deslocamentoMs)
const auth = (token) => ({ authorization: `Bearer ${token}` })
const enviador = { estaConfigurado: () => true, enviar: async (email) => { emails.push(email); return {} } }
const emDias = (dias) => new Date(relogio().getTime() + dias * DIA_MS).toISOString()

async function criarConta(chave) {
  const email = `${chave}@teste.local`
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: `203.0.113.${++ip}`, payload: { nome: `Conta ${chave}`, email, password: 'senha-segura-123' } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  contas[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id, email }
}

const conceder = (chave, dados) => app.inject({ method: 'POST', url: '/api/v1/me/autorizacoes', headers: auth(contas[chave].token), payload: dados })
const revogar = (chave, id) => app.inject({ method: 'POST', url: `/api/v1/me/autorizacoes/${id}/revogar`, headers: auth(contas[chave].token) })
const minhas = async (chave) => (await app.inject({ method: 'GET', url: '/api/v1/me/autorizacoes', headers: auth(contas[chave].token) })).json()
const lerSite = (endereco, token = tokenAdmin) => app.inject({ method: 'GET', url: `/api/v1/admin/comercial/sites/${endereco}`, headers: auth(token) })
const editarSite = (endereco, dados, token = tokenAdmin) => app.inject({ method: 'PUT', url: `/api/v1/admin/comercial/sites/${endereco}`, headers: auth(token), payload: dados })
const listarAdmin = (token = tokenAdmin) => app.inject({ method: 'GET', url: '/api/v1/admin/comercial/autorizacoes', headers: auth(token) })
const meuSite = async (chave, endereco) => (await app.inject({ method: 'GET', url: `/api/v1/me/sites/rascunho${endereco ? `?endereco=${endereco}` : ''}`, headers: auth(contas[chave].token) })).json()
const historico = async () => (await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/auditoria', headers: auth(tokenAdmin) })).json()
const drenarAvisos = () => new Promise((resolver) => setTimeout(resolver, 25))

let site1
let site2
let grant1
let grant2
let grant3

before(async () => {
  app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: enviador, gerarCodigo: () => '123456' },
    relogio,
  })
  await app.ready()
  for (const chave of ['dona', 'outra']) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })
  tokenAdmin = entrada.json().accessToken
  idAdmin = entrada.json().usuario.id
  site1 = (await meuSite('dona')).endereco
  const segundo = await app.inject({ method: 'POST', url: '/api/v1/me/sites', headers: auth(contas.dona.token) })
  assert.equal(segundo.statusCode, 201, segundo.body)
  site2 = segundo.json().endereco
})

after(async () => app.close())

test('a dona concede autorização por site com prazo futuro; validações, duplicata e papéis', async () => {
  const passado = await conceder('dona', { prazoEm: emDias(-1) })
  assert.equal(passado.statusCode, 400, passado.body)
  assert.equal(passado.json().code, 'PRAZO_INVALIDO')
  const invalida = await conceder('dona', { prazoEm: 'amanhã de manhã' })
  assert.equal(invalida.statusCode, 400, invalida.body)

  const criada = await conceder('dona', { prazoEm: emDias(7) })
  assert.equal(criada.statusCode, 201, criada.body)
  grant1 = criada.json()
  assert.equal(grant1.endereco, site1)
  assert.equal(grant1.usuarioId, contas.dona.id)
  assert.equal(grant1.concedidaPor, contas.dona.id)
  assert.ok(!grant1.revogadaEm)

  const duplicada = await conceder('dona', { prazoEm: emDias(10) })
  assert.equal(duplicada.statusCode, 409, duplicada.body)
  assert.equal(duplicada.json().code, 'AUTORIZACAO_JA_ATIVA')
  const desconhecido = await conceder('dona', { prazoEm: emDias(7), endereco: 'site-que-nao-existe' })
  assert.equal(desconhecido.statusCode, 404, desconhecido.body)
  const adminConcede = await app.inject({ method: 'POST', url: '/api/v1/me/autorizacoes', headers: auth(tokenAdmin), payload: { prazoEm: emDias(7) } })
  assert.equal(adminConcede.statusCode, 400, adminConcede.body)
  assert.equal(adminConcede.json().code, 'CONTA_NAO_PERMITIDA')

  assert.equal((await minhas('dona')).length, 1)
  await drenarAvisos()
  assert.ok(emails.some((email) => email.tipo === 'edicao-autorizada' && email.para === 'admin@teste.local' && email.autorizacao?.site === site1), 'a administração recebe o aviso da concessão')
  assert.ok((await historico()).some((evento) => evento.acao === 'edicao_autorizada' && evento.detalhes?.autorizacaoId === grant1.id), 'a concessão fica na auditoria')
})

test('a administração lê e edita só o site autorizado, com as mesmas regras da dona', async () => {
  const lido = await lerSite(site1)
  assert.equal(lido.statusCode, 200, lido.body)
  const site = lido.json()
  assert.equal(site.endereco, site1)
  assert.ok(site.conteudo && site.revisao >= 1)

  site.conteudo.profile.name = 'Editado pela administração'
  const salvo = await editarSite(site1, { revisaoEsperada: site.revisao, conteudo: site.conteudo, publicado: false })
  assert.equal(salvo.statusCode, 200, salvo.body)
  assert.equal((await meuSite('dona')).conteudo.profile.name, 'Editado pela administração')

  const conflito = await editarSite(site1, { revisaoEsperada: site.revisao, conteudo: site.conteudo, publicado: false })
  assert.equal(conflito.statusCode, 409, conflito.body)
  assert.equal(conflito.json().code, 'CONFLITO_REVISAO')

  await drenarAvisos()
  assert.ok(emails.some((email) => email.tipo === 'edicao-administrativa' && email.para === 'dona@teste.local' && email.autorizacao?.site === site1), 'a dona recebe o aviso da edição')
  const evento = (await historico()).find((item) => item.acao === 'edicao_administrativa' && item.detalhes?.site === site1)
  assert.ok(evento, 'a edição fica na auditoria')
  assert.equal(evento.administradoraId, idAdmin)
  assert.equal(evento.detalhes.autorizacaoId, grant1.id)
  assert.equal(evento.alvo, contas.dona.id)

  // Publicar pela rota administrativa segue as regras da conta da dona: a primeira publicação inaugura o trial.
  const atual = await lerSite(site1)
  const publicada = await editarSite(site1, { revisaoEsperada: atual.json().revisao, conteudo: atual.json().conteudo, publicado: true })
  assert.equal(publicada.statusCode, 200, publicada.body)
  const assinatura = (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas.dona.token) })).json()
  assert.equal(assinatura.acesso.origem, 'trial')
})

test('sem autorização ativa, outro site responde 403 e endereço inexistente 404; rotas admin exigem papel', async () => {
  for (const endereco of [site2, (await meuSite('outra')).endereco]) {
    const leitura = await lerSite(endereco)
    assert.equal(leitura.statusCode, 403, leitura.body)
    assert.equal(leitura.json().code, 'AUTORIZACAO_NECESSARIA')
    const atual = await meuSite('dona', endereco === site2 ? site2 : undefined).catch(() => null)
    const edicao = await editarSite(endereco, { revisaoEsperada: 1, conteudo: atual?.conteudo ?? (await meuSite('outra')).conteudo, publicado: false })
    assert.equal(edicao.statusCode, 403, edicao.body)
    assert.equal(edicao.json().code, 'AUTORIZACAO_NECESSARIA')
  }
  const inexistente = await lerSite('site-que-nao-existe')
  assert.equal(inexistente.statusCode, 404, inexistente.body)
  assert.equal(inexistente.json().code, 'SITE_NAO_ENCONTRADO')

  assert.equal((await listarAdmin(contas.dona.token)).statusCode, 403)
  assert.equal((await lerSite(site1, contas.dona.token)).statusCode, 403)
  const semToken = await app.inject({ method: 'GET', url: '/api/v1/me/autorizacoes' })
  assert.equal(semToken.statusCode, 401, semToken.body)
})

test('revogação encerra o acesso na hora; isolamento, histórico e nova concessão', async () => {
  const alheia = await revogar('outra', grant1.id)
  assert.equal(alheia.statusCode, 404, alheia.body)
  assert.equal(alheia.json().code, 'AUTORIZACAO_NAO_ENCONTRADA')

  const revogada = await revogar('dona', grant1.id)
  assert.equal(revogada.statusCode, 200, revogada.body)
  assert.ok(revogada.json().revogadaEm)
  assert.equal(revogada.json().revogadaPor, contas.dona.id)
  assert.equal((await lerSite(site1)).statusCode, 403)
  const atual = await meuSite('dona')
  assert.equal((await editarSite(site1, { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado: false })).statusCode, 403)

  const repetida = await revogar('dona', grant1.id)
  assert.equal(repetida.statusCode, 409, repetida.body)
  assert.equal(repetida.json().code, 'AUTORIZACAO_JA_REVOGADA')
  assert.ok((await historico()).some((evento) => evento.acao === 'edicao_revogada' && evento.detalhes?.autorizacaoId === grant1.id))
  await drenarAvisos()
  assert.ok(emails.some((email) => email.tipo === 'edicao-revogada' && email.para === 'admin@teste.local'))

  // Revogada a anterior, a dona pode conceder de novo para o mesmo site.
  const nova = await conceder('dona', { prazoEm: emDias(7) })
  assert.equal(nova.statusCode, 201, nova.body)
  grant2 = nova.json()
  assert.equal((await lerSite(site1)).statusCode, 200)
})

test('prazo vencido encerra o acesso; nova concessão encerra a vencida e reabre o site', async () => {
  deslocamentoMs = 8 * DIA_MS
  try {
    assert.equal((await lerSite(site1)).statusCode, 403, 'o prazo vencido encerra a leitura')
    const atual = await meuSite('dona')
    assert.equal((await editarSite(site1, { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado: false })).statusCode, 403, 'e a edição')

    const nova = await conceder('dona', { prazoEm: emDias(7) })
    assert.equal(nova.statusCode, 201, nova.body)
    grant3 = nova.json()
    const anteriores = await minhas('dona')
    const vencida = anteriores.find((item) => item.id === grant2.id)
    assert.ok(vencida.revogadaEm, 'a concessão nova encerra a autorização vencida')
    assert.equal((await lerSite(site1)).statusCode, 200)
  } finally {
    deslocamentoMs = 0
  }
})

test('listas e auditoria: dona vê só as suas; administração vê cliente e situação', async () => {
  const daDona = await minhas('dona')
  assert.ok(daDona.length >= 3)
  assert.ok(daDona.every((item) => item.usuarioId === contas.dona.id))
  assert.deepEqual(await minhas('outra'), [])

  const lista = await listarAdmin()
  assert.equal(lista.statusCode, 200, lista.body)
  const itens = lista.json()
  const item1 = itens.find((item) => item.id === grant1.id)
  assert.equal(item1.cliente.email, 'dona@teste.local')
  assert.equal(item1.situacao, 'revogada')
  const item3 = itens.find((item) => item.id === grant3.id)
  assert.equal(item3.situacao, 'ativa')

  // O contrato é fechado: se um campo do serviço não estiver declarado no schema, o Fastify o cala
  // e a tela perde a informação sem nenhum erro. Conferir contra o Swagger registrado pega os dois
  // lados — campo declarado que o serviço não devolve e campo devolvido que o contrato não conhece.
  const itensDe = (caminho) => app.swagger().paths[caminho].get.responses['200'].content['application/json'].schema.items
  const declarados = new Set(Object.keys(itensDe('/api/v1/admin/comercial/autorizacoes').properties))
  const exigidos = itensDe('/api/v1/admin/comercial/autorizacoes').required
  for (const item of itens) {
    // Campos opcionais (revogadaEm/revogadaPor) só aparecem quando existem; nenhum pode aparecer
    // fora do contrato, e nenhum obrigatório pode ter sido calado pelo serializador.
    for (const campo of Object.keys(item)) assert.ok(declarados.has(campo), `${campo} não está no contrato fechado`)
    for (const campo of exigidos) assert.ok(item[campo] !== undefined, `${campo} é obrigatório e veio preenchido`)
  }

  const acoes = new Set((await historico()).map((evento) => evento.acao))
  for (const acao of ['edicao_autorizada', 'edicao_revogada', 'edicao_administrativa']) assert.ok(acoes.has(acao), acao)
})