import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

// Administração de administradoras: marcar e desmarcar, efeito imediato no acesso, assinatura só para quem não é
// administradora, e histórico com o nome de QUEM fez cada ajuste no Comercial.

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

const SENHA = 'senha-segura-123'
const repositorio = new RepositorioPlataformaEmMemoria()
const contas = {}
let app
let tokenAdmin
let idDaPrincipal
let ip = 0
const auth = (token) => ({ authorization: `Bearer ${token}` })
const enviador = { estaConfigurado: () => true, enviar: async () => ({}) }

async function criarConta(chave) {
  const email = `${chave}@teste.local`
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: `203.0.113.${++ip}`, payload: { nome: `Pessoa ${chave}`, email, password: SENHA } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  contas[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id, email }
}
const entrar = async (chave) => {
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: contas[chave].email, password: SENHA } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  contas[chave].token = resposta.json().accessToken
  return resposta.json()
}
const como = (token, metodo, url, payload) => app.inject({ method: metodo, url, headers: auth(token), ...(payload ? { payload } : {}) })
const admin = (metodo, url, payload) => como(tokenAdmin, metodo, url, payload)
const definirPapel = (quem, chave, papel, justificativa = 'Cuida da conferência dos pagamentos.') =>
  como(quem, 'PUT', `/api/v1/admin/usuarios/${contas[chave].id}/papel`, { papel, justificativa })
const listaDeUsuarios = async () => (await admin('GET', '/api/v1/admin/usuarios?porPagina=100')).json().itens.map((item) => item.email)

before(async () => {
  app = await buildApp({ repositorioPlataforma: repositorio, autenticacao: { enviadorEmail: enviador, gerarCodigo: () => '123456' } })
  await app.ready()
  for (const chave of ['gestora', 'cliente', 'bloqueada', 'outra']) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })
  tokenAdmin = entrada.json().accessToken
  idDaPrincipal = entrada.json().usuario.id
  const pix = await admin('PUT', '/api/v1/admin/comercial/pix', { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3 Teste', cidade: 'Sao Paulo' })
  assert.equal(pix.statusCode, 200, pix.body)
})

after(async () => app.close())

test('só administradora marca ou desmarca administradoras; a justificativa é obrigatória', async () => {
  const comum = await definirPapel(contas.cliente.token, 'outra', 'administradora')
  assert.equal(comum.statusCode, 403)
  assert.equal((await como(contas.cliente.token, 'GET', '/api/v1/admin/administradores')).statusCode, 403)
  const semMotivo = await definirPapel(tokenAdmin, 'outra', 'administradora', 'ok')
  assert.equal(semMotivo.statusCode, 400)
  assert.equal((await admin('GET', '/api/v1/admin/usuarios')).statusCode, 200)
  assert.deepEqual((await admin('GET', '/api/v1/admin/administradores')).json().map((item) => item.email), ['admin@teste.local'])
})

test('ao marcar como administradora: aparece em Administradores, sai da lista de clientes e o acesso muda ao entrar de novo', async () => {
  assert.ok((await listaDeUsuarios()).includes(contas.gestora.email))
  assert.equal((await como(contas.gestora.token, 'GET', '/api/v1/admin/usuarios')).statusCode, 403)

  const resposta = await definirPapel(tokenAdmin, 'gestora', 'administradora')
  assert.equal(resposta.statusCode, 204, resposta.body)

  // O papel vai dentro do token: as sessões antigas são encerradas e a pessoa entra de novo já como administradora.
  assert.equal((await como(contas.gestora.token, 'GET', '/api/v1/me/assinatura')).statusCode, 401)
  const nova = await entrar('gestora')
  assert.equal(nova.usuario.papel, 'administradora')
  assert.equal((await como(contas.gestora.token, 'GET', '/api/v1/admin/usuarios')).statusCode, 200)

  const administradoras = (await admin('GET', '/api/v1/admin/administradores')).json()
  assert.deepEqual(administradoras.map((item) => item.email).sort(), ['admin@teste.local', contas.gestora.email].sort())
  assert.equal(administradoras.find((item) => item.email === 'admin@teste.local').principal, true)
  assert.equal(administradoras.find((item) => item.email === contas.gestora.email).principal, false)
  assert.ok(!(await listaDeUsuarios()).includes(contas.gestora.email), 'administradora não é cliente comercial')
})

test('administradora não recebe fluxo de pagamento e assinatura; quem não é administradora recebe', async () => {
  // Conta comum: vê a assinatura, o plano gratuito e a oferta, e pode contratar.
  const cliente = await como(contas.cliente.token, 'GET', '/api/v1/me/assinatura')
  assert.equal(cliente.statusCode, 200)
  assert.notEqual(cliente.json().acesso.origem, 'administradora')
  assert.ok(cliente.json().ofertas.length > 0)
  assert.equal((await como(contas.cliente.token, 'POST', '/api/v1/me/assinatura/pagamentos', { aceitouAssinatura: true })).statusCode, 200)

  // Administradora: acesso sem limite por ser administradora, e não pode contratar nem gerar cobrança.
  const gestora = await como(contas.gestora.token, 'GET', '/api/v1/me/assinatura')
  assert.equal(gestora.json().acesso.origem, 'administradora')
  assert.equal(gestora.json().acesso.limiteDeSitesPublicados, null)
  const tentativa = await como(contas.gestora.token, 'POST', '/api/v1/me/assinatura/pagamentos', { aceitouAssinatura: true })
  assert.equal(tentativa.statusCode, 400)
  assert.equal(tentativa.json().code, 'CONTA_NAO_PERMITIDA')
})

test('ao desmarcar: perde a área administrativa na hora, volta a ser cliente e a ver assinatura', async () => {
  const resposta = await definirPapel(tokenAdmin, 'gestora', 'usuario', 'Saiu da equipe de pagamentos.')
  assert.equal(resposta.statusCode, 204, resposta.body)

  // O token de administradora que ela tinha deixa de valer imediatamente.
  assert.equal((await como(contas.gestora.token, 'GET', '/api/v1/admin/usuarios')).statusCode, 401)
  const nova = await entrar('gestora')
  assert.equal(nova.usuario.papel, 'usuario')
  assert.equal((await como(contas.gestora.token, 'GET', '/api/v1/admin/usuarios')).statusCode, 403)
  assert.equal((await como(contas.gestora.token, 'PUT', `/api/v1/admin/usuarios/${contas.outra.id}/papel`, { papel: 'administradora', justificativa: 'tentativa indevida' })).statusCode, 403)

  const assinatura = await como(contas.gestora.token, 'GET', '/api/v1/me/assinatura')
  assert.notEqual(assinatura.json().acesso.origem, 'administradora')
  assert.equal((await como(contas.gestora.token, 'POST', '/api/v1/me/assinatura/pagamentos', { aceitouAssinatura: true })).statusCode, 200)
  assert.ok((await listaDeUsuarios()).includes(contas.gestora.email), 'volta para a lista de clientes')
  assert.deepEqual((await admin('GET', '/api/v1/admin/administradores')).json().map((item) => item.email), ['admin@teste.local'])
})

test('regras de proteção: a principal não perde o papel, ninguém altera o próprio, só conta ativa é promovida', async () => {
  await definirPapel(tokenAdmin, 'gestora', 'administradora')
  await entrar('gestora')
  // Uma administradora comum não rebaixa a principal.
  const rebaixar = await como(contas.gestora.token, 'PUT', `/api/v1/admin/usuarios/${idDaPrincipal}/papel`, { papel: 'usuario', justificativa: 'tentativa indevida' })
  assert.equal(rebaixar.statusCode, 403)
  assert.equal(rebaixar.json().code, 'ADMINISTRADORA_PRINCIPAL')
  // Ninguém altera o próprio papel (nem a principal).
  const propria = await como(contas.gestora.token, 'PUT', `/api/v1/admin/usuarios/${contas.gestora.id}/papel`, { papel: 'usuario', justificativa: 'tentativa de sair' })
  assert.equal(propria.statusCode, 409)
  assert.equal(propria.json().code, 'CONTA_PROPRIA')
  const principalPropria = await admin('PUT', `/api/v1/admin/usuarios/${idDaPrincipal}/papel`, { papel: 'usuario', justificativa: 'tentativa de sair' })
  assert.equal(principalPropria.statusCode, 409)
  // Conta bloqueada não vira administradora.
  assert.equal((await admin('PUT', `/api/v1/admin/usuarios/${contas.bloqueada.id}/status`, { status: 'bloqueado' })).statusCode, 204)
  const bloqueada = await definirPapel(tokenAdmin, 'bloqueada', 'administradora')
  assert.equal(bloqueada.statusCode, 409)
  assert.equal(bloqueada.json().code, 'CONTA_INATIVA')
  // Marcar quem já é administradora (ou desmarcar quem já é comum) não muda nada e não polui o histórico.
  assert.equal((await definirPapel(tokenAdmin, 'gestora', 'administradora')).statusCode, 204)
})

test('o histórico mostra QUEM fez cada ajuste: promoção, plano e Pix', async () => {
  // A segunda administradora ajusta um plano e o Pix; o histórico precisa dizer que foi ela, e não a principal.
  const plano = await como(contas.gestora.token, 'PUT', '/api/v1/admin/comercial/planos/essencial', { valorCentavos: 3490, descricao: 'Essencial com valor novo.' })
  assert.equal(plano.statusCode, 200, plano.body)
  const pix = await como(contas.gestora.token, 'PUT', '/api/v1/admin/comercial/pix', { chave: 'novo-pix@teste.local', nomeRecebedor: 'Prumo G3 Teste', cidade: 'Sao Paulo' })
  assert.equal(pix.statusCode, 200, pix.body)

  const eventos = (await admin('GET', '/api/v1/admin/comercial/auditoria')).json()
  const doEvento = (acao) => eventos.find((evento) => evento.acao === acao && (acao !== 'administrador_promovido' || evento.alvo === contas.gestora.id))
  assert.equal(doEvento('plano_alterado').administradora.email, contas.gestora.email)
  assert.equal(doEvento('plano_alterado').administradora.nome, 'Pessoa gestora')
  assert.equal(doEvento('pix_alterado').administradora.email, contas.gestora.email)
  const promocao = doEvento('administrador_promovido')
  assert.equal(promocao.administradora.email, 'admin@teste.local')
  assert.equal(promocao.alvoEmail, contas.gestora.email)
  assert.match(promocao.detalhes.justificativa, /pagamentos/)
  assert.ok(eventos.some((evento) => evento.acao === 'administrador_removido' && evento.alvo === contas.gestora.id), 'a remoção do papel também fica registrada')

  // O detalhe da conta também mostra quem fez cada ação sobre ela.
  const detalhe = (await admin('GET', `/api/v1/admin/usuarios/${contas.gestora.id}`)).statusCode
  assert.equal(detalhe, 403, 'administradora não tem ficha comercial')
  const cliente = (await admin('GET', `/api/v1/admin/usuarios/${contas.outra.id}`))
  assert.equal(cliente.statusCode, 200)
})

test('tudo o que a administração configura no Comercial chega a quem não é administradora', async () => {
  const antes = (await como(contas.cliente.token, 'GET', '/api/v1/me/assinatura')).json()
  const essencialAntes = antes.ofertas.find((oferta) => oferta.id === 'essencial')
  assert.equal(essencialAntes.valorCentavos, 3490, 'o valor novo já chega à cliente')
  assert.equal(essencialAntes.descricao, 'Essencial com valor novo.')
  assert.equal(antes.pix.chave, 'novo-pix@teste.local', 'o Pix novo já chega à cliente')

  // A administradora ajusta de novo (valor, serviços inclusos e disponibilidade): a cliente vê na hora.
  const ajuste = await como(contas.gestora.token, 'PUT', '/api/v1/admin/comercial/planos/essencial', { valorCentavos: 3990, servicosInclusos: ['Editor completo', 'Assistente virtual'] })
  assert.equal(ajuste.statusCode, 200, ajuste.body)
  const indisponivel = await como(contas.gestora.token, 'PUT', '/api/v1/admin/comercial/planos/designer', { disponivel: false })
  assert.equal(indisponivel.statusCode, 200, indisponivel.body)
  const depois = (await como(contas.cliente.token, 'GET', '/api/v1/me/assinatura')).json()
  const essencial = depois.ofertas.find((oferta) => oferta.id === 'essencial')
  assert.equal(essencial.valorCentavos, 3990)
  assert.deepEqual(essencial.servicosInclusos, ['Editor completo', 'Assistente virtual'])
  assert.ok(!depois.ofertas.some((oferta) => oferta.id === 'designer'), 'plano indisponível some da vitrine da cliente')

  // A cobrança nova de uma cliente sem cobrança aberta usa o valor configurado agora
  // (cobrança já aberta é reaproveitada com o valor de quando foi criada).
  const cobranca = await como(contas.outra.token, 'POST', '/api/v1/me/assinatura/pagamentos', { planoId: 'essencial', aceitouAssinatura: true })
  assert.equal(cobranca.statusCode, 200, cobranca.body)
  assert.equal(cobranca.json().pagamento.valorCentavos, 3990)
})

test('a administradora recebe o aviso de Pix informado, e todas as ativas recebem', async () => {
  const enviados = []
  const original = enviador.enviar
  enviador.enviar = async (mensagem) => { enviados.push(mensagem); return {} }
  const cobranca = (await como(contas.cliente.token, 'POST', '/api/v1/me/assinatura/pagamentos', { planoId: 'essencial', aceitouAssinatura: true })).json()
  const informado = await como(contas.cliente.token, 'POST', `/api/v1/me/assinatura/pagamentos/${cobranca.pagamento.id}/informar`, { nomePagador: 'Conta cliente' })
  assert.equal(informado.statusCode, 200, informado.body)
  await new Promise((resolver) => setTimeout(resolver, 50))
  enviador.enviar = original
  const destinatarios = enviados.filter((mensagem) => mensagem.tipo === 'pagamento-informado').map((mensagem) => mensagem.para).sort()
  assert.deepEqual(destinatarios, ['admin@teste.local', contas.gestora.email].sort())
})
