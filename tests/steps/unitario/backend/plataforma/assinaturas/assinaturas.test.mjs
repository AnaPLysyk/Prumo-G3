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
let tokenAdmin
let ip = 0
// Relógio controlável: os testes de vencimento avançam o tempo do servidor sem esperar de verdade.
let deslocamentoMs = 0
const auth = (token) => ({ authorization: `Bearer ${token}` })

async function criarConta(chave) {
  const email = `${chave}@teste.local`
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: `203.0.113.${++ip}`, payload: { nome: `Conta ${chave}`, email, password: 'senha-segura-123' } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  contas[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id }
}

const meuSite = async (chave) => (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(contas[chave].token) })).json()
const salvar = async (chave, publicado, site) => {
  const atual = site ?? await meuSite(chave)
  return app.inject({
    method: 'PUT', url: `/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, headers: auth(contas[chave].token),
    payload: { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado },
  })
}
const solicitar = (chave, planoId) => app.inject({ method: 'POST', url: '/api/v1/me/assinatura/pagamentos', headers: auth(contas[chave].token), payload: { ...(planoId ? { planoId } : {}), aceitouAssinatura: true } })
const informar = (chave, id, nomePagador = `Conta ${chave}`) => app.inject({ method: 'POST', url: `/api/v1/me/assinatura/pagamentos/${id}/informar`, headers: auth(contas[chave].token), payload: { nomePagador } })
const confirmar = (id, token = tokenAdmin) => app.inject({ method: 'POST', url: `/api/v1/admin/comercial/pagamentos/${id}/confirmar`, headers: auth(token), payload: { referenciaBancaria: `REF-${id}` } })

before(async () => {
  app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: { estaConfigurado: () => true, enviar: async () => ({}) }, gerarCodigo: () => '123456' },
    relogio: () => new Date(Date.now() + deslocamentoMs),
  })
  await app.ready()
  for (const chave of ['livre', 'pagante', 'anual', 'outra', 'concorrente', 'cortesia']) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })
  tokenAdmin = entrada.json().accessToken
  const pix = await app.inject({
    method: 'PUT', url: '/api/v1/admin/comercial/pix', headers: auth(tokenAdmin),
    payload: { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3 Teste', cidade: 'Sao Paulo', qrCode: 'https://exemplo.local/qr-code.png' },
  })
  assert.equal(pix.statusCode, 200, pix.body)
})

after(async () => app.close())

test('primeira publicação inaugura o trial de 30 dias; vencido, publicar recebe 402 sem perder conteúdo', async () => {
  const site = await meuSite('livre')
  site.conteudo.profile.name = 'Rascunho preservado'
  const rascunho = await salvar('livre', false, site)
  assert.equal(rascunho.statusCode, 200)
  // Contrato novo (período gratuito): a primeira publicação de uma conta sem acesso pago começa o trial.
  const primeira = await salvar('livre', true, rascunho.json())
  assert.equal(primeira.statusCode, 200, primeira.body)
  const minha = (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas.livre.token) })).json()
  assert.equal(minha.acesso.origem, 'trial')
  assert.equal(minha.acesso.limiteDeSitesPublicados, 1)
  assert.equal(minha.periodoGratuito.diasRestantes, 30)
  deslocamentoMs = 31 * 86_400_000
  try {
    const tentativa = await salvar('livre', true)
    assert.equal(tentativa.statusCode, 402)
    assert.equal(tentativa.json().code, 'ASSINATURA_NECESSARIA')
    const depois = await meuSite('livre')
    assert.equal(depois.conteudo.profile.name, 'Rascunho preservado')
    assert.equal(depois.publicado, true, 'a versão publicada é preservada, só o acesso público cai')
  } finally {
    deslocamentoMs = 0
  }
})

test('usuário não configura Pix, não confirma pagamentos e não acessa outra conta', async () => {
  const pix = await app.inject({ method: 'PUT', url: '/api/v1/admin/comercial/pix', headers: auth(contas.livre.token), payload: { chave: 'x@y.z', nomeRecebedor: 'Outro', cidade: 'Recife', qrCode: 'https://x.test/qr.png' } })
  assert.equal(pix.statusCode, 403)
  const pedido = (await solicitar('pagante')).json().pagamento
  assert.equal((await confirmar(pedido.id, contas.pagante.token)).statusCode, 403)
  assert.equal((await informar('outra', pedido.id)).statusCode, 404, 'ID de outra conta não é revelado')
})

test('Pix manual só ativa após aviso e confirmação administrativa, por 30 dias', async () => {
  const semAceite = await app.inject({ method: 'POST', url: '/api/v1/me/assinatura/pagamentos', headers: auth(contas.pagante.token), payload: {} })
  assert.equal(semAceite.statusCode, 400)
  assert.equal(semAceite.json().code, 'VALIDATION_ERROR')
  const primeira = await solicitar('pagante')
  assert.equal(primeira.statusCode, 200, primeira.body)
  assert.equal(primeira.json().pix.chave, 'pix@teste.local')
  const pagamento = primeira.json().pagamento
  assert.equal(pagamento.status, 'pendente')
  assert.ok(pagamento.aceiteAssinaturaEm)
  assert.equal((await solicitar('pagante')).json().pagamento.id, pagamento.id, 'reutiliza solicitação aberta')
  // Solicitar pagamento não concede acesso de assinatura (o trial é outro caminho, conferido em periodo-gratuito).
  const antesDoAviso = (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas.pagante.token) })).json()
  assert.equal(antesDoAviso.situacao, 'pendente')
  assert.notEqual(antesDoAviso.acesso.origem, 'assinatura')
  assert.equal((await confirmar(pagamento.id)).statusCode, 409, 'administradora não confirma antes do aviso')
  const semNome = await app.inject({ method: 'POST', url: `/api/v1/me/assinatura/pagamentos/${pagamento.id}/informar`, headers: auth(contas.pagante.token), payload: {} })
  assert.equal(semNome.statusCode, 400)
  assert.equal(semNome.json().code, 'VALIDATION_ERROR')
  const nomeEmBranco = await informar('pagante', pagamento.id, '   ')
  assert.equal(nomeEmBranco.statusCode, 400)
  assert.equal(nomeEmBranco.json().code, 'NOME_PAGADOR_INVALIDO')
  assert.equal(pagamento.valorCentavos, 1990)
  assert.equal(pagamento.planoId, 'essencial')
  const informado = await informar('pagante', pagamento.id, 'Maria da Silva')
  assert.equal(informado.json().status, 'informado')
  assert.equal(informado.json().nomePagador, 'Maria da Silva')
  const depoisDoAviso = (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas.pagante.token) })).json()
  assert.notEqual(depoisDoAviso.acesso.origem, 'assinatura', 'o próprio aviso não aprova')

  const confirmado = await confirmar(pagamento.id)
  assert.equal(confirmado.statusCode, 200, confirmado.body)
  assert.equal((await confirmar(pagamento.id)).statusCode, 409, 'segunda aprovação é recusada')
  const minha = (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas.pagante.token) })).json()
  assert.equal(minha.situacao, 'ativa')
  assert.equal(minha.acesso.origem, 'assinatura')
  const dias = (new Date(minha.proximoVencimento) - Date.now()) / 86_400_000
  assert.ok(dias > 29.9 && dias < 30.1, `acesso por 30 dias (${dias})`)
  const publicada = await salvar('pagante', true)
  assert.equal(publicada.statusCode, 200, publicada.body)
})

test('renovação mensal soma 30 dias sem retirar dias já pagos', async () => {
  const antes = (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas.pagante.token) })).json().proximoVencimento
  const pagamento = (await solicitar('pagante')).json().pagamento
  await informar('pagante', pagamento.id)
  assert.equal((await confirmar(pagamento.id)).statusCode, 200)
  const depois = (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas.pagante.token) })).json().proximoVencimento
  assert.equal((new Date(depois) - new Date(antes)) / 86_400_000, 30)
})

test('plano anual libera 365 dias após a confirmação manual', async () => {
  const modelo = await repositorio.buscarPlano('essencial')
  await repositorio.salvarPlano({ ...modelo, id: 'anual-teste', nome: 'Anual de teste', valorCentavos: 29900, periodicidade: 'anual' })
  const pagamento = (await solicitar('anual', 'anual-teste')).json().pagamento
  await informar('anual', pagamento.id)
  assert.equal((await confirmar(pagamento.id)).statusCode, 200)
  const minha = (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas.anual.token) })).json()
  const dias = (new Date(minha.proximoVencimento) - Date.now()) / 86_400_000
  assert.ok(dias > 364.9 && dias < 365.1, `acesso anual por 365 dias (${dias})`)
})

test('duas confirmações simultâneas produzem uma única ativação', async () => {
  const pagamento = (await solicitar('concorrente')).json().pagamento
  await informar('concorrente', pagamento.id)
  const respostas = await Promise.all([confirmar(pagamento.id), confirmar(pagamento.id)])
  assert.deepEqual(respostas.map((resposta) => resposta.statusCode).sort(), [200, 409])
  const minha = (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas.concorrente.token) })).json()
  const dias = (new Date(minha.proximoVencimento) - Date.now()) / 86_400_000
  assert.ok(dias > 29.9 && dias < 30.1, 'não somou 60 dias')
})

test('recusa fica no histórico e permite uma nova solicitação', async () => {
  const pagamento = (await solicitar('livre')).json().pagamento
  await informar('livre', pagamento.id)
  const recusado = await app.inject({
    method: 'POST', url: `/api/v1/admin/comercial/pagamentos/${pagamento.id}/recusar`, headers: auth(tokenAdmin),
    payload: { justificativa: 'Valor não localizado no extrato' },
  })
  assert.equal(recusado.statusCode, 200)
  assert.equal(recusado.json().status, 'falhou')
  assert.notEqual((await solicitar('livre')).json().pagamento.id, pagamento.id)
})

test('cortesia libera publicação e sua revogação preserva o site já publicado', async () => {
  const url = `/api/v1/admin/comercial/clientes/${contas.cortesia.id}/cortesia`
  assert.equal((await app.inject({ method: 'POST', url, headers: auth(tokenAdmin), payload: { justificativa: 'Parceria de lançamento' } })).statusCode, 201)
  const publicado = await salvar('cortesia', true)
  assert.equal(publicado.statusCode, 200)
  assert.equal((await app.inject({ method: 'POST', url: `${url}/revogar`, headers: auth(tokenAdmin), payload: { justificativa: 'Fim da parceria' } })).statusCode, 200)
  assert.equal((await app.inject({ method: 'GET', url: `/api/v1/sites/${publicado.json().endereco}` })).statusCode, 200)
  assert.equal((await salvar('cortesia', true, publicado.json())).statusCode, 402)
})

test('histórico registra as mutações administrativas comerciais', async () => {
  const resposta = await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/auditoria', headers: auth(tokenAdmin) })
  assert.equal(resposta.statusCode, 200)
  const acoes = resposta.json().map((evento) => evento.acao)
  for (const esperada of ['pix_alterado', 'pagamento_confirmado', 'pagamento_recusado', 'cortesia_concedida', 'cortesia_revogada']) {
    assert.ok(acoes.includes(esperada), `registra ${esperada}`)
  }
})


test('promoção com cobrança aberta: administração não contrata, publica sem assinatura e pode encerrar o teste sem simular pagamento', async () => {
  const chave = 'promocao-com-pix'
  await criarConta(chave)
  const pedido = await solicitar(chave)
  assert.equal(pedido.statusCode, 200, pedido.body)
  const pagamento = pedido.json().pagamento
  const antigaSessao = contas[chave].token
  const promovida = await app.inject({ method: 'PUT', url: '/api/v1/admin/usuarios/' + contas[chave].id + '/papel', headers: auth(tokenAdmin), payload: { papel: 'administradora', justificativa: 'Administração de testes.' } })
  assert.equal(promovida.statusCode, 204, promovida.body)
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(antigaSessao) })).statusCode, 401)
  const login = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: chave+'@teste.local', password: 'senha-segura-123' } })
  assert.equal(login.statusCode, 200, login.body)
  contas[chave].token = login.json().accessToken
  const consulta = async () => (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas[chave].token) })).json()
  let dados = await consulta()
  assert.equal(dados.acesso.origem, 'administradora')
  assert.equal(dados.acesso.limiteDeSitesPublicados, null)
  assert.equal(dados.valorCentavos, 0)
  assert.equal(dados.contratacaoDisponivel, false)
  assert.equal(dados.pix, null)
  assert.equal(dados.brCode, null)
  assert.deepEqual(dados.ofertas, [])
  assert.equal(dados.pagamentos.find(p => p.id===pagamento.id).status, 'pendente')
  const proibido = await solicitar(chave)
  assert.equal(proibido.statusCode, 400)
  assert.equal(proibido.json().code, 'CONTA_NAO_PERMITIDA')
  const site = await meuSite(chave)
  const publicou = await salvar(chave, true, site)
  assert.equal(publicou.statusCode, 200, publicou.body)
  assert.equal((await app.inject({ method:'GET', url:'/api/v1/sites/'+site.endereco })).statusCode, 200)
  assert.equal((await confirmar(pagamento.id)).statusCode, 409)
  const recusou = await app.inject({method:'POST',url:'/api/v1/admin/comercial/pagamentos/'+pagamento.id+'/recusar',headers:auth(tokenAdmin),payload:{justificativa:'Cobrança de teste não paga.'}})
  assert.equal(recusou.statusCode,200,recusou.body)
  assert.equal(recusou.json().status,'falhou')
  assert.equal((await repositorio.buscarAssinatura(contas[chave].id)).status,'cancelada')
  dados = await consulta()
  assert.equal(dados.acesso.origem,'administradora')
  assert.equal(dados.pagamentos.find(p=>p.id===pagamento.id).pagoEm,undefined)
  assert.equal((await app.inject({ method:'GET', url:'/api/v1/sites/'+site.endereco })).statusCode,200)
})
