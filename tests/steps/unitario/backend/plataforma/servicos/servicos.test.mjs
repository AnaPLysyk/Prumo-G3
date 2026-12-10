import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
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
// Relógio controlado: vencimentos são medidos pelo tempo do servidor, nunca esperando de verdade.
let deslocamentoMs = 0
const relogio = () => new Date(Date.now() + deslocamentoMs)
const auth = (token) => ({ authorization: `Bearer ${token}` })
const enviador = { estaConfigurado: () => true, enviar: async (email) => { emails.push(email); return {} } }
const DESCRICAO = 'Preciso de um ajuste completo na página inicial do meu site.'

async function criarConta(chave) {
  const email = `${chave}@teste.local`
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: `203.0.113.${++ip}`, payload: { nome: `Conta ${chave}`, email, password: 'senha-segura-123' } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  contas[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id, email }
}

async function contratar(chave, planoId) {
  const solicitada = await app.inject({ method: 'POST', url: '/api/v1/me/assinatura/pagamentos', headers: auth(contas[chave].token), payload: { planoId, aceitouAssinatura: true } })
  assert.equal(solicitada.statusCode, 200, solicitada.body)
  const pagamento = solicitada.json().pagamento
  assert.equal((await app.inject({ method: 'POST', url: `/api/v1/me/assinatura/pagamentos/${pagamento.id}/informar`, headers: auth(contas[chave].token), payload: { nomePagador: `Conta ${chave}` } })).statusCode, 200)
  const confirmado = await app.inject({ method: 'POST', url: `/api/v1/admin/comercial/pagamentos/${pagamento.id}/confirmar`, headers: auth(tokenAdmin), payload: { referenciaBancaria: `REF-${pagamento.id}` } })
  assert.equal(confirmado.statusCode, 200, confirmado.body)
}

const meusServicos = async (chave) => (await app.inject({ method: 'GET', url: '/api/v1/me/servicos', headers: auth(contas[chave].token) })).json()
const pedir = (chave, dados) => app.inject({ method: 'POST', url: '/api/v1/me/servicos', headers: auth(contas[chave].token), payload: dados })
const cancelar = (chave, id) => app.inject({ method: 'POST', url: `/api/v1/me/servicos/${id}/cancelar`, headers: auth(contas[chave].token) })
const responder = (id, dados, token = tokenAdmin) => app.inject({ method: 'PUT', url: `/api/v1/admin/comercial/servicos/${id}`, headers: auth(token), payload: dados })
const listarAdmin = (token = tokenAdmin) => app.inject({ method: 'GET', url: '/api/v1/admin/comercial/servicos', headers: auth(token) })
const meuSite = async (chave) => (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(contas[chave].token) })).json()
const historico = async () => (await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/auditoria', headers: auth(tokenAdmin) })).json()
// Os avisos por e-mail são disparados em segundo plano; a espera curta só drena a fila, não simula tempo.
const drenarAvisos = () => new Promise((resolver) => setTimeout(resolver, 25))

let primeiraDesign
let manutIds = []
let emAndamento

before(async () => {
  app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: enviador, gerarCodigo: () => '123456' },
    relogio,
  })
  await app.ready()
  for (const chave of ['designer', 'completo', 'essencial', 'trial', 'pendente', 'vencida', 'outra']) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })
  tokenAdmin = entrada.json().accessToken
  idAdmin = entrada.json().usuario.id
  const pix = await app.inject({
    method: 'PUT', url: '/api/v1/admin/comercial/pix', headers: auth(tokenAdmin),
    payload: { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3 Teste', cidade: 'Sao Paulo' },
  })
  assert.equal(pix.statusCode, 200, pix.body)
  for (const id of ['designer', 'designer-manutencao']) {
    const plano = await repositorio.buscarPlano(id)
    await repositorio.salvarPlano({ ...plano, disponivel: true })
  }
  await contratar('designer', 'designer')
  await contratar('completo', 'designer-manutencao')
  await contratar('essencial', 'essencial')
  // Assinatura solicitada mas não paga: não dá direito a serviço.
  const pendente = await app.inject({ method: 'POST', url: '/api/v1/me/assinatura/pagamentos', headers: auth(contas.pendente.token), payload: { planoId: 'designer', aceitouAssinatura: true } })
  assert.equal(pendente.statusCode, 200, pendente.body)
  // Assinatura do plano Designer já vencida: os serviços param junto com o acesso.
  const instante = relogio().toISOString()
  await repositorio.salvarAssinatura({
    id: randomUUID(), usuarioId: contas.vencida.id, planoId: 'designer', valorCentavos: 4990,
    periodicidade: 'mensal', limiteSitesPublicados: 1, status: 'ativa',
    proximoVencimento: new Date(relogio().getTime() - DIA_MS).toISOString(), criadaEm: instante, atualizadaEm: instante,
  })
})

after(async () => app.close())

test('permissao explicita de design prevalece sobre texto e preco, sem mudar o contrato', async () => {
  const original = await repositorio.buscarPlano('designer')
  try {
    const bloquear = await app.inject({ method: 'PUT', url: '/api/v1/admin/comercial/planos/designer', headers: auth(tokenAdmin), payload: { designDisponivel: false } })
    assert.equal(bloquear.statusCode, 200, bloquear.body)
    assert.equal(bloquear.json().designDisponivel, false)
    assert.equal((await meusServicos('designer')).designDisponivel, false)
    assert.equal((await pedir('designer', { tipo: 'design', descricao: DESCRICAO })).statusCode, 403)
    const liberar = await app.inject({ method: 'PUT', url: '/api/v1/admin/comercial/planos/designer', headers: auth(tokenAdmin), payload: { designDisponivel: true, servicosInclusos: [] } })
    assert.equal(liberar.statusCode, 200, liberar.body)
    assert.equal((await meusServicos('designer')).designDisponivel, true)
    assert.equal((await meusServicos('pendente')).designDisponivel, false)
    assert.equal((await meusServicos('vencida')).designDisponivel, false)
    assert.equal((await repositorio.buscarAssinatura(contas.designer.id)).valorCentavos, original.valorCentavos)
  } finally {
    await repositorio.salvarPlano(original)
  }
})

test('historico financeiro independente da lista de clientes, com autorizacao administrativa', async () => {
  const rota = '/api/v1/admin/comercial/pagamentos'
  const listar = () => app.inject({ method: 'GET', url: rota, headers: auth(tokenAdmin) })
  assert.equal((await app.inject({ method: 'GET', url: rota, headers: auth(contas.designer.token) })).statusCode, 403)
  assert.equal((await app.inject({ method: 'GET', url: rota })).statusCode, 401)
  const antes = await listar()
  assert.equal(antes.statusCode, 200, antes.body)
  const paga = antes.json().find(p => p.usuarioId === contas.designer.id)
  const aberta = antes.json().find(p => p.usuarioId === contas.pendente.id)
  assert.equal(paga.status, 'pago')
  assert.equal(aberta.status, 'pendente')
  assert.equal(aberta.cliente.email, contas.pendente.email)
  await repositorio.atualizarPapelUsuario(contas.pendente.id, 'administradora')
  try {
    const depois = await listar()
    assert.equal(depois.statusCode, 200, depois.body)
    const preservada = depois.json().find(p => p.id === aberta.id)
    assert.equal(preservada.cliente.papel, 'administradora')
    assert.equal(preservada.status, 'pendente')
  } finally {
    await repositorio.atualizarPapelUsuario(contas.pendente.id, 'usuario')
  }
})

test('os serviços seguem o plano contratado: designer, designer+manutenção, essencial, trial, pendente e vencida', async () => {
  assert.deepEqual(await meusServicos('designer').then(({ designDisponivel, manutencaoDisponivel, limiteManutencao }) => ({ designDisponivel, manutencaoDisponivel, limiteManutencao })), { designDisponivel: true, manutencaoDisponivel: false, limiteManutencao: 0 })
  assert.deepEqual(await meusServicos('completo').then(({ designDisponivel, manutencaoDisponivel, limiteManutencao }) => ({ designDisponivel, manutencaoDisponivel, limiteManutencao })), { designDisponivel: true, manutencaoDisponivel: true, limiteManutencao: 4 })
  for (const chave of ['essencial', 'trial', 'pendente', 'vencida']) {
    const meus = await meusServicos(chave)
    assert.equal(meus.designDisponivel, false, chave)
    assert.equal(meus.manutencaoDisponivel, false, chave)
    assert.deepEqual(meus.solicitacoes, [], chave)
  }
  const semManutencao = await pedir('designer', { tipo: 'manutencao', descricao: DESCRICAO })
  assert.equal(semManutencao.statusCode, 403, semManutencao.body)
  assert.equal(semManutencao.json().code, 'SERVICO_NAO_INCLUSO')
  const semDesign = await pedir('essencial', { tipo: 'design', descricao: DESCRICAO })
  assert.equal(semDesign.statusCode, 403, semDesign.body)
  assert.equal(semDesign.json().code, 'SERVICO_NAO_INCLUSO')
  const trialSemDesign = await pedir('trial', { tipo: 'design', descricao: DESCRICAO })
  assert.equal(trialSemDesign.statusCode, 403, trialSemDesign.body)
})

test('solicitação de design cria o registro, avisa a administração e aparece na lista comercial', async () => {
  const criada = await pedir('designer', { tipo: 'design', descricao: DESCRICAO })
  assert.equal(criada.statusCode, 201, criada.body)
  primeiraDesign = criada.json()
  assert.equal(primeiraDesign.status, 'solicitado')
  assert.equal(primeiraDesign.tipo, 'design')
  assert.equal(primeiraDesign.usuarioId, contas.designer.id)
  assert.equal(primeiraDesign.endereco, (await meuSite('designer')).endereco)
  const meus = await meusServicos('designer')
  assert.equal(meus.solicitacoes.length, 1)
  assert.equal(meus.solicitacoes[0].id, primeiraDesign.id)

  const lista = await listarAdmin()
  assert.equal(lista.statusCode, 200, lista.body)
  const item = lista.json().find((solicitacao) => solicitacao.id === primeiraDesign.id)
  assert.ok(item, 'a solicitação aparece para a administração')
  assert.equal(item.cliente.email, 'designer@teste.local')
  assert.equal(item.cliente.nome, 'Conta designer')

  // Contrato fechado: nenhum campo do serviço pode ser calado pelo serializador e nenhum campo
  // fora do Swagger pode aparecer na lista administrativa.
  const esquema = app.swagger().paths['/api/v1/admin/comercial/servicos'].get.responses['200'].content['application/json'].schema.items
  const declarados = new Set(Object.keys(esquema.properties))
  for (const solicitacao of lista.json()) {
    for (const campo of Object.keys(solicitacao)) assert.ok(declarados.has(campo), `${campo} não está no contrato fechado`)
    for (const campo of esquema.required) assert.ok(solicitacao[campo] !== undefined, `${campo} é obrigatório e veio preenchido`)
  }

  await drenarAvisos()
  const aviso = emails.find((email) => email.tipo === 'servico-solicitado' && email.servico?.site === primeiraDesign.endereco)
  assert.ok(aviso, 'a administração recebe o aviso da nova solicitação')
  assert.equal(aviso.para, 'admin@teste.local')
})

test('design tem no máximo 1 aberta por site; concluir libera e a dona cancela enquanto solicitado', async () => {
  const duplicada = await pedir('designer', { tipo: 'design', descricao: 'Outra criação para o mesmo endereço.' })
  assert.equal(duplicada.statusCode, 409, duplicada.body)
  assert.equal(duplicada.json().code, 'SOLICITACAO_ABERTA')

  const concluida = await responder(primeiraDesign.id, { status: 'concluido', resposta: 'Site criado e publicado.' })
  assert.equal(concluida.statusCode, 200, concluida.body)
  assert.equal(concluida.json().status, 'concluido')

  const segunda = await pedir('designer', { tipo: 'design', descricao: 'Reforma visual depois da primeira entrega.' })
  assert.equal(segunda.statusCode, 201, segunda.body)
  const cancelada = await cancelar('designer', segunda.json().id)
  assert.equal(cancelada.statusCode, 200, cancelada.body)
  assert.equal(cancelada.json().status, 'cancelado')
  // Depois de cancelada, nem a dona cancela de novo.
  const repetida = await cancelar('designer', segunda.json().id)
  assert.equal(repetida.statusCode, 409, repetida.body)
  assert.equal(repetida.json().code, 'SOLICITACAO_NAO_CANCELAVEL')
})

test('manutenção respeita o limite de abertas do plano; cancelar libera a vaga', async () => {
  manutIds = []
  for (let indice = 0; indice < 4; indice++) {
    const criada = await pedir('completo', { tipo: 'manutencao', descricao: `Ajuste de manutenção número ${indice + 1} na página. ` })
    assert.equal(criada.statusCode, 201, criada.body)
    manutIds.push(criada.json().id)
  }
  const excesso = await pedir('completo', { tipo: 'manutencao', descricao: 'Quinta solicitação acima do limite.' })
  assert.equal(excesso.statusCode, 409, excesso.body)
  assert.equal(excesso.json().code, 'LIMITE_DE_SOLICITACOES')

  assert.equal((await cancelar('completo', manutIds[0])).statusCode, 200)
  const substituta = await pedir('completo', { tipo: 'manutencao', descricao: 'Solicitação que ocupa a vaga liberada.' })
  assert.equal(substituta.statusCode, 201, substituta.body)
  manutIds[0] = substituta.json().id
})

test('a dona só cancela enquanto solicitado; solicitação alheia não existe para ela', async () => {
  emAndamento = manutIds[1]
  const atendida = await responder(emAndamento, { status: 'em_andamento' })
  assert.equal(atendida.statusCode, 200, atendida.body)
  const tarde = await cancelar('completo', emAndamento)
  assert.equal(tarde.statusCode, 409, tarde.body)
  assert.equal(tarde.json().code, 'SOLICITACAO_NAO_CANCELAVEL')
  const alheia = await cancelar('outra', emAndamento)
  assert.equal(alheia.statusCode, 404, alheia.body)
  assert.equal(alheia.json().code, 'SOLICITACAO_NAO_ENCONTRADA')
  const inexistente = await responder(randomUUID(), { status: 'concluido' })
  assert.equal(inexistente.statusCode, 404, inexistente.body)
})

test('transições da administração, estados finais, auditoria antes/depois e aviso à cliente', async () => {
  const volta = await responder(emAndamento, { status: 'solicitado' })
  assert.equal(volta.statusCode, 400, volta.body) // o contrato nem aceita "solicitado" como destino
  const concluida = await responder(emAndamento, { status: 'concluido', resposta: 'Manutenção aplicada no site.' })
  assert.equal(concluida.statusCode, 200, concluida.body)
  const reaberta = await responder(emAndamento, { status: 'em_andamento' })
  assert.equal(reaberta.statusCode, 409, reaberta.body)
  assert.equal(reaberta.json().code, 'TRANSICAO_INVALIDA')
  const vazia = await responder(emAndamento, {})
  assert.equal(vazia.statusCode, 400, vazia.body)
  assert.equal(vazia.json().code, 'DADOS_INVALIDOS')
  const curta = await responder(emAndamento, { resposta: ' a ' })
  assert.equal(curta.statusCode, 400, curta.body)
  assert.equal(curta.json().code, 'RESPOSTA_INVALIDA')
  // Repetir o status atual é permitido para só acrescentar uma resposta.
  const complemento = await responder(emAndamento, { status: 'concluido', resposta: 'Ajuste final aplicado.' })
  assert.equal(complemento.statusCode, 200, complemento.body)
  assert.equal(complemento.json().resposta, 'Ajuste final aplicado.')
  assert.equal(complemento.json().respondidaPor, idAdmin)

  const eventos = (await historico()).filter((evento) => evento.acao === 'servico_atualizado' && evento.detalhes?.solicitacaoId === emAndamento)
  assert.ok(eventos.length >= 2, 'cada resposta fica registrada na auditoria')
  const primeira = eventos.find((evento) => evento.detalhes.depois.status === 'em_andamento')
  assert.ok(primeira, 'a auditoria guarda o antes e o depois')
  assert.equal(primeira.detalhes.antes.status, 'solicitado')
  assert.equal(primeira.alvo, contas.completo.id)

  await drenarAvisos()
  const aviso = emails.find((email) => email.tipo === 'servico-atualizado' && email.para === 'completo@teste.local' && email.servico?.site === concluida.json().endereco)
  assert.ok(aviso, 'a cliente recebe o aviso da atualização')

  // Concluir também libera vaga de manutenção.
  const liberada = await pedir('completo', { tipo: 'manutencao', descricao: 'Nova manutenção depois da conclusão.' })
  assert.equal(liberada.statusCode, 201, liberada.body)
})

test('endereco explícito mira o segundo site; endereco desconhecido ou de outra conta responde 404', async () => {
  const segundo = await app.inject({ method: 'POST', url: '/api/v1/me/sites', headers: auth(contas.designer.token) })
  assert.equal(segundo.statusCode, 201, segundo.body)
  const noSegundo = await pedir('designer', { tipo: 'design', descricao: 'Criação para o segundo site da conta.', endereco: segundo.json().endereco })
  assert.equal(noSegundo.statusCode, 201, noSegundo.body)
  assert.equal(noSegundo.json().endereco, segundo.json().endereco)
  assert.equal(noSegundo.json().portfolioId, segundo.json().id)

  const desconhecido = await pedir('designer', { tipo: 'design', descricao: DESCRICAO, endereco: 'site-que-nao-existe' })
  assert.equal(desconhecido.statusCode, 404, desconhecido.body)
  assert.equal(desconhecido.json().code, 'PORTFOLIO_NAO_ENCONTRADO')
  const alheio = await pedir('designer', { tipo: 'design', descricao: DESCRICAO, endereco: (await meuSite('completo')).endereco })
  assert.equal(alheio.statusCode, 404, alheio.body)
  assert.equal(alheio.json().code, 'PORTFOLIO_NAO_ENCONTRADO')
})

test('validação de entrada e papéis: descricao, tipo, administradora e não administradora', async () => {
  const curta = await pedir('designer', { tipo: 'manutencao', descricao: 'curta' })
  assert.equal(curta.statusCode, 400, curta.body)
  const soEspacos = await pedir('designer', { tipo: 'manutencao', descricao: ' 123456789 ' })
  assert.equal(soEspacos.statusCode, 400, soEspacos.body)
  assert.equal(soEspacos.json().code, 'DESCRICAO_INVALIDA')
  const tipoInvalido = await pedir('designer', { tipo: 'faxina', descricao: DESCRICAO })
  assert.equal(tipoInvalido.statusCode, 400, tipoInvalido.body)

  const adminPede = await app.inject({ method: 'POST', url: '/api/v1/me/servicos', headers: auth(tokenAdmin), payload: { tipo: 'design', descricao: DESCRICAO } })
  assert.equal(adminPede.statusCode, 400, adminPede.body)
  assert.equal(adminPede.json().code, 'CONTA_NAO_PERMITIDA')

  const semToken = await app.inject({ method: 'GET', url: '/api/v1/me/servicos' })
  assert.equal(semToken.statusCode, 401, semToken.body)
  assert.equal((await listarAdmin(contas.designer.token)).statusCode, 403)
  assert.equal((await responder(emAndamento, { status: 'concluido' }, contas.designer.token)).statusCode, 403)
})
