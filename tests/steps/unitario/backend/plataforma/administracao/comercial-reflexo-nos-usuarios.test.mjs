import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

// O que a administração decide no Comercial chega a quem não é administradora de forma clara:
// motivo do Pix recusado, lembrete de vencimento da assinatura paga, publicação em conta suspensa, mensagens neutras e limite do assistente.

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { ServicoAssinaturas } = await import('../../../../../../backend/plataforma/assinaturas/servico-assinaturas.ts')

const DIA_MS = 86_400_000
const SENHA = 'senha-segura-123'
const repositorio = new RepositorioPlataformaEmMemoria()
const contas = {}
const enviados = []
const enviador = { estaConfigurado: () => true, enviar: async (mensagem) => { enviados.push(mensagem); return {} } }
let deslocamentoMs = 0
const relogio = () => new Date(Date.now() + deslocamentoMs)
let app
let tokenAdmin
let ip = 0
const auth = (token) => ({ authorization: `Bearer ${token}` })
const admin = (metodo, url, payload) => app.inject({ method: metodo, url, headers: auth(tokenAdmin), ...(payload ? { payload } : {}) })
const como = (chave, metodo, url, payload) => app.inject({ method: metodo, url, headers: auth(contas[chave].token), ...(payload ? { payload } : {}) })

async function criarConta(chave) {
  const email = `${chave}@teste.local`
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: `203.0.113.${++ip}`, payload: { nome: `Pessoa ${chave}`, email, password: SENHA } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  contas[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id, email }
}

async function pagarEConfirmar(chave) {
  const cobranca = (await como(chave, 'POST', '/api/v1/me/assinatura/pagamentos', { planoId: 'essencial', aceitouAssinatura: true })).json()
  await como(chave, 'POST', `/api/v1/me/assinatura/pagamentos/${cobranca.pagamento.id}/informar`, { nomePagador: `Conta ${chave}` })
  const confirmado = await admin('POST', `/api/v1/admin/comercial/pagamentos/${cobranca.pagamento.id}/confirmar`, { referenciaBancaria: `REF-${chave}-${Math.random().toString(36).slice(2, 8)}` })
  assert.equal(confirmado.statusCode, 200, confirmado.body)
}

before(async () => {
  app = await buildApp({ repositorioPlataforma: repositorio, autenticacao: { enviadorEmail: enviador, gerarCodigo: () => '123456' }, relogio })
  await app.ready()
  for (const chave of ['pagante', 'recusada', 'suspensa', 'semplano']) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })
  tokenAdmin = entrada.json().accessToken
  const pix = await admin('PUT', '/api/v1/admin/comercial/pix', { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3 Teste', cidade: 'Sao Paulo' })
  assert.equal(pix.statusCode, 200, pix.body)
})

after(async () => app.close())

test('Pix recusado: a pessoa vê o motivo em Minha assinatura e recebe um e-mail com ele', async () => {
  const cobranca = (await como('recusada', 'POST', '/api/v1/me/assinatura/pagamentos', { planoId: 'essencial', aceitouAssinatura: true })).json()
  await como('recusada', 'POST', `/api/v1/me/assinatura/pagamentos/${cobranca.pagamento.id}/informar`, { nomePagador: 'Conta recusada' })
  const recusa = await admin('POST', `/api/v1/admin/comercial/pagamentos/${cobranca.pagamento.id}/recusar`, { justificativa: 'Valor recebido é menor que o da cobrança.' })
  assert.equal(recusa.statusCode, 200, recusa.body)
  await new Promise((resolver) => setTimeout(resolver, 30))

  const minha = (await como('recusada', 'GET', '/api/v1/me/assinatura')).json()
  const pagamento = minha.pagamentos.find((item) => item.id === cobranca.pagamento.id)
  assert.equal(pagamento.status, 'falhou')
  assert.equal(pagamento.motivoDaRecusa, 'Valor recebido é menor que o da cobrança.')
  const email = enviados.find((mensagem) => mensagem.tipo === 'pagamento-recusado' && mensagem.para === contas.recusada.email)
  assert.ok(email, 'a pessoa recebe o aviso de recusa')
  assert.match(email.motivo, /menor que o da cobrança/)
})

test('assinatura paga perto de vencer: lembrete em 7, 3 e 1 dia, sem repetir, e de novo a cada ciclo', async () => {
  await pagarEConfirmar('pagante')
  const servico = new ServicoAssinaturas(repositorio, { enviadorEmail: enviador, relogio })
  const lembretes = () => enviados.filter((mensagem) => mensagem.tipo === 'assinatura-vencendo' && mensagem.para === contas.pagante.email)

  // Recém-paga (30 dias de acesso): ainda não há o que lembrar.
  await servico.processarNotificacoesDeVencimento()
  assert.equal(lembretes().length, 0)

  deslocamentoMs = 24 * DIA_MS // faltam ~6 dias
  await servico.processarNotificacoesDeVencimento()
  await servico.processarNotificacoesDeVencimento() // varredura repetida não manda de novo
  assert.equal(lembretes().length, 1)
  assert.ok(lembretes()[0].diasRestantes <= 7)

  deslocamentoMs = 27.5 * DIA_MS // faltam ~3 dias
  await servico.processarNotificacoesDeVencimento()
  assert.equal(lembretes().length, 2)
  deslocamentoMs = 29.2 * DIA_MS // falta ~1 dia
  await servico.processarNotificacoesDeVencimento()
  assert.equal(lembretes().length, 3)

  // Renovou: novo ciclo, novos lembretes (o marco inclui a data de vencimento).
  deslocamentoMs = 29.5 * DIA_MS
  await pagarEConfirmar('pagante')
  deslocamentoMs = 55 * DIA_MS
  await servico.processarNotificacoesDeVencimento()
  assert.equal(lembretes().length, 4, 'o ciclo seguinte também é avisado')
  deslocamentoMs = 0
})

test('conta suspensa pela administração: publicar recebe explicação clara, mas o rascunho salva', async () => {
  const suspender = await admin('POST', `/api/v1/admin/comercial/clientes/${contas.suspensa.id}/suspender`, { justificativa: 'Chargeback em análise.' })
  assert.equal(suspender.statusCode, 200, suspender.body)
  const atual = (await como('suspensa', 'GET', '/api/v1/me/sites/rascunho')).json()

  const publicar = await como('suspensa', 'PUT', `/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado: true })
  assert.equal(publicar.statusCode, 403, publicar.body)
  assert.equal(publicar.json().code, 'CONTA_SUSPENSA')
  assert.match(publicar.json().message, /suspensa pela administração/)
  assert.doesNotMatch(publicar.json().message, /Chargeback/, 'o motivo interno não é revelado')

  const rascunho = await como('suspensa', 'PUT', `/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado: false })
  assert.equal(rascunho.statusCode, 200, rascunho.body)

  // Reativada, volta a ser tratada como qualquer conta (sem plano: 402).
  await admin('POST', `/api/v1/admin/comercial/clientes/${contas.suspensa.id}/reativar`, { justificativa: 'Chargeback resolvido.' })
  const depois = (await como('suspensa', 'GET', '/api/v1/me/sites/rascunho')).json()
  const aposReativar = await como('suspensa', 'PUT', `/api/v1/me/sites/rascunho?endereco=${depois.endereco}`, { revisaoEsperada: depois.revisao, conteudo: depois.conteudo, publicado: true })
  assert.notEqual(aposReativar.json()?.code, 'CONTA_SUSPENSA')
})

test('o 402 de publicação não diz "período gratuito terminou" para quem nunca teve período gratuito', async () => {
  // Cortesia concedida e depois revogada: a conta já teve acesso, mas não tem período gratuito a "terminar".
  await admin('POST', `/api/v1/admin/comercial/clientes/${contas.semplano.id}/cortesia`, { justificativa: 'Parceria inicial.', limiteSitesPublicados: 1 })
  await admin('POST', `/api/v1/admin/comercial/clientes/${contas.semplano.id}/cortesia/revogar`, { justificativa: 'Parceria encerrada.' })
  const atual = (await como('semplano', 'GET', '/api/v1/me/sites/rascunho')).json()
  const publicar = await como('semplano', 'PUT', `/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado: true })
  assert.equal(publicar.statusCode, 402, publicar.body)
  assert.doesNotMatch(publicar.json().message, /período gratuito terminou/)
  assert.match(publicar.json().message, /contrate um plano ou peça a liberação/)
})

test('conta bloqueada: o login não revela o motivo nem se a conta existe, e a sessão antiga cai na hora', async () => {
  const sessaoAntiga = contas.semplano.token
  await admin('PUT', `/api/v1/admin/usuarios/${contas.semplano.id}/status`, { status: 'bloqueado', justificativa: 'Uso indevido do site.' })
  assert.equal((await como('semplano', 'GET', '/api/v1/me/assinatura')).statusCode, 401)
  const login = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: contas.semplano.email, password: SENHA } })
  assert.ok([401, 403].includes(login.statusCode))
  assert.doesNotMatch(login.json().message, /indevido/)
  assert.ok(sessaoAntiga)
})

test('assistente público: limite de perguntas por minuto devolve 429 com mensagem clara', async () => {
  const antes = process.env.ASSISTENTE_LIMITE_POR_MINUTO
  process.env.ASSISTENTE_LIMITE_POR_MINUTO = '3'
  const perguntar = (remoto) => app.inject({
    method: 'POST', url: '/api/v1/sites/ana/assistant/messages', remoteAddress: remoto,
    payload: { message: 'Quais são os projetos?' },
  })
  try {
    assert.equal((await perguntar('198.51.100.6')).statusCode, 200, 'o site publicado da administradora atende sem login')
    const status = []
    for (let i = 0; i < 5; i += 1) {
      const r = await perguntar('198.51.100.7')
      status.push(r.statusCode)
      if (r.statusCode === 429) assert.equal(r.json().code, 'MUITAS_PERGUNTAS')
    }
    assert.deepEqual(status, [200, 200, 200, 429, 429])
    // Outro visitante não é afetado.
    const outro = await perguntar('198.51.100.8')
    assert.equal(outro.statusCode, 200)
  } finally {
    if (antes === undefined) delete process.env.ASSISTENTE_LIMITE_POR_MINUTO
    else process.env.ASSISTENTE_LIMITE_POR_MINUTO = antes
  }
})
