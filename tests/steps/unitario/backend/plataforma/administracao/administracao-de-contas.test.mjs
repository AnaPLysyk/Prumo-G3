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
const SENHA = 'senha-segura-123'
const repositorio = new RepositorioPlataformaEmMemoria()
const contas = {}
let app
let tokenAdmin
let idDaAdmin
let ip = 0
let deslocamentoMs = 0
const relogio = () => new Date(Date.now() + deslocamentoMs)
const auth = (token) => ({ authorization: `Bearer ${token}` })
const enviador = { estaConfigurado: () => true, enviar: async () => ({}) }

async function criarConta(chave) {
  const email = `${chave}@teste.local`
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: `203.0.113.${++ip}`, payload: { nome: `Conta ${chave}`, email, password: SENHA } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  contas[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id, email }
}

const entrar = (chave) => app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: contas[chave].email, password: SENHA } })
const meuSite = async (chave) => (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(contas[chave].token) })).json()
async function publicar(chave, nome) {
  const atual = await meuSite(chave)
  atual.conteudo.profile.name = nome
  const resposta = await app.inject({
    method: 'PUT', url: `/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, headers: auth(contas[chave].token),
    payload: { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado: true },
  })
  assert.equal(resposta.statusCode, 200, resposta.body)
  return resposta.json()
}
const visitar = (endereco) => app.inject({ method: 'GET', url: `/api/v1/sites/${endereco}` })
const admin = (metodo, url, payload) => app.inject({ method: metodo, url, headers: auth(tokenAdmin), ...(payload ? { payload } : {}) })
const detalhe = async (chave) => (await admin('GET', `/api/v1/admin/usuarios/${contas[chave].id}`)).json()

async function contratarEPagar(chave) {
  const pagamento = (await app.inject({ method: 'POST', url: '/api/v1/me/assinatura/pagamentos', headers: auth(contas[chave].token), payload: { aceitouAssinatura: true } })).json().pagamento
  await app.inject({ method: 'POST', url: `/api/v1/me/assinatura/pagamentos/${pagamento.id}/informar`, headers: auth(contas[chave].token), payload: { nomePagador: `Conta ${chave}` } })
  const confirmado = await admin('POST', `/api/v1/admin/comercial/pagamentos/${pagamento.id}/confirmar`, { referenciaBancaria: `REF-${pagamento.id}` })
  assert.equal(confirmado.statusCode, 200, confirmado.body)
}

before(async () => {
  app = await buildApp({ repositorioPlataforma: repositorio, autenticacao: { enviadorEmail: enviador, gerarCodigo: () => '123456' }, relogio })
  await app.ready()
  for (const chave of ['bloqueio', 'remocao', 'sessoes', 'plano', 'sitesup', 'vencida', 'comum']) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })
  tokenAdmin = entrada.json().accessToken
  idDaAdmin = entrada.json().usuario.id
  const pix = await admin('PUT', '/api/v1/admin/comercial/pix', { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3 Teste', cidade: 'Sao Paulo', qrCode: 'https://exemplo.local/qr-code.png' })
  assert.equal(pix.statusCode, 200, pix.body)
})

after(async () => app.close())

test('dado um usuário comum, quando chama a administração, então não passa (interface ou API direta)', async () => {
  const { token, id } = contas.comum
  const chamadas = [
    ['GET', '/api/v1/admin/usuarios'],
    ['GET', `/api/v1/admin/usuarios/${contas.bloqueio.id}`],
    ['POST', `/api/v1/admin/usuarios/${contas.bloqueio.id}/remover`, { justificativa: 'tentativa indevida', confirmacaoDoEmail: contas.bloqueio.email }],
    ['POST', `/api/v1/admin/usuarios/${contas.bloqueio.id}/revogar-sessoes`, {}],
    ['POST', `/api/v1/admin/usuarios/${contas.bloqueio.id}/plano`, { planoId: 'designer', justificativa: 'tentativa indevida' }],
    ['PUT', `/api/v1/admin/usuarios/${contas.bloqueio.id}/status`, { status: 'bloqueado' }],
    ['GET', '/api/v1/admin/sites'],
    ['POST', `/api/v1/admin/sites/${id}/suspender`, { justificativa: 'tentativa indevida' }],
  ]
  for (const [metodo, url, payload] of chamadas) {
    const comToken = await app.inject({ method: metodo, url, headers: auth(token), ...(payload ? { payload } : {}) })
    assert.equal(comToken.statusCode, 403, `${metodo} ${url} deveria negar a conta comum`)
    const semToken = await app.inject({ method: metodo, url, ...(payload ? { payload } : {}) })
    assert.equal(semToken.statusCode, 401, `${metodo} ${url} deveria exigir login`)
  }
  assert.equal((await entrar('bloqueio')).statusCode, 200, 'nenhuma tentativa indevida pode ter bloqueado a conta')
})

test('bloqueio: sessão cai na hora, login e edição param, site sai do ar e o conteúdo fica', async () => {
  const site = await publicar('bloqueio', 'Site do bloqueio')
  assert.equal((await visitar(site.endereco)).statusCode, 200)

  const bloqueada = await admin('PUT', `/api/v1/admin/usuarios/${contas.bloqueio.id}/status`, { status: 'bloqueado', justificativa: 'Uso indevido do site.' })
  assert.equal(bloqueada.statusCode, 204, bloqueada.body)

  const comTokenAntigo = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(contas.bloqueio.token) })
  assert.equal(comTokenAntigo.statusCode, 401, 'o token que já existia deixa de valer')
  const gravando = await app.inject({ method: 'PUT', url: `/api/v1/me/sites/rascunho?endereco=${site.endereco}`, headers: auth(contas.bloqueio.token), payload: { revisaoEsperada: site.revisao, conteudo: site.conteudo, publicado: true } })
  assert.equal(gravando.statusCode, 401, 'conta bloqueada não grava nem publica')
  assert.notEqual((await entrar('bloqueio')).statusCode, 200, 'conta bloqueada não entra')
  // O site continua guardado no banco, só não é servido.
  const publico = await visitar(site.endereco)
  assert.equal(publico.statusCode, 403)
  assert.equal(publico.json().code, 'SITE_SUSPENSO')
  assert.ok((await repositorio.buscarPortfolioPorEndereco(site.endereco)).conteudoPublicado, 'conteúdo preservado')

  const detalheBloqueada = await detalhe('bloqueio')
  assert.equal(detalheBloqueada.statusDaConta, 'bloqueado')
  assert.equal(detalheBloqueada.sites[0].disponibilidade, 'fora_do_ar')
  assert.equal(detalheBloqueada.sites[0].motivoDaSuspensao, 'Conta bloqueada pela administração')
  assert.ok(detalheBloqueada.acoes.some((evento) => evento.acao === 'conta_bloqueada' && evento.detalhes.justificativa === 'Uso indevido do site.' && evento.administradoraId === idDaAdmin), 'bloqueio fica na auditoria')

  assert.equal((await admin('PUT', `/api/v1/admin/usuarios/${contas.bloqueio.id}/status`, { status: 'ativo' })).statusCode, 204)
  const novaEntrada = await entrar('bloqueio')
  assert.equal(novaEntrada.statusCode, 200)
  contas.bloqueio.token = novaEntrada.json().accessToken
  assert.equal((await visitar(site.endereco)).statusCode, 200, 'trial ainda vigente: o desbloqueio devolve o site')
})

test('a administradora principal não pode ser bloqueada nem removida', async () => {
  const bloqueio = await admin('PUT', `/api/v1/admin/usuarios/${idDaAdmin}/status`, { status: 'bloqueado' })
  assert.equal(bloqueio.statusCode, 403)
  assert.equal(bloqueio.json().code, 'CONTA_PROTEGIDA')
  const remocao = await admin('POST', `/api/v1/admin/usuarios/${idDaAdmin}/remover`, { justificativa: 'tentativa de remover', confirmacaoDoEmail: 'admin@teste.local' })
  assert.equal(remocao.statusCode, 403)
  assert.equal((await admin('GET', '/api/v1/admin/usuarios')).statusCode, 200, 'a administradora continua com acesso')
})

test('remoção lógica exige confirmação e justificativa, preserva histórico e tira a conta do ar', async () => {
  const site = await publicar('remocao', 'Site da remoção')
  await contratarEPagar('remocao')
  const url = `/api/v1/admin/usuarios/${contas.remocao.id}/remover`

  assert.equal((await admin('POST', url, { justificativa: 'ok', confirmacaoDoEmail: contas.remocao.email })).statusCode, 400, 'justificativa curta')
  const semConfirmar = await admin('POST', url, { justificativa: 'Pedido de encerramento da conta.', confirmacaoDoEmail: 'outra@teste.local' })
  assert.equal(semConfirmar.statusCode, 400)
  assert.equal(semConfirmar.json().code, 'CONFIRMACAO_INVALIDA')
  assert.equal((await visitar(site.endereco)).statusCode, 200, 'nada mudou sem confirmação')

  const removida = await admin('POST', url, { justificativa: 'Pedido de encerramento da conta.', confirmacaoDoEmail: contas.remocao.email.toUpperCase() })
  assert.equal(removida.statusCode, 200, removida.body)
  const dias = (Date.parse(removida.json().exclusaoDefinitivaApos) - Date.now()) / DIA_MS
  assert.ok(dias > 89 && dias < 91, 'retenção de 90 dias')

  assert.notEqual((await entrar('remocao')).statusCode, 200)
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(contas.remocao.token) })).statusCode, 401)
  assert.equal((await visitar(site.endereco)).statusCode, 403)
  assert.equal((await admin('POST', url, { justificativa: 'Pedido de encerramento da conta.', confirmacaoDoEmail: contas.remocao.email })).statusCode, 409, 'remover duas vezes')
  assert.equal((await admin('PUT', `/api/v1/admin/usuarios/${contas.remocao.id}/status`, { status: 'ativo' })).statusCode, 409, 'conta removida não volta por desbloqueio')

  const usuarios = (await admin('GET', '/api/v1/admin/usuarios?porPagina=100')).json()
  assert.ok(!usuarios.itens.some((item) => item.id === contas.remocao.id), 'removida some da lista padrão')
  const removidas = (await admin('GET', '/api/v1/admin/usuarios?statusDaConta=removido')).json()
  const registro = removidas.itens.find((item) => item.id === contas.remocao.id)
  assert.ok(registro, 'removida aparece pelo filtro')
  assert.equal(registro.pagamentos.length, 1, 'o registro financeiro foi preservado')
  assert.equal(registro.pagamentos[0].status, 'pago')
  assert.ok((await detalhe('remocao')).acoes.some((evento) => evento.acao === 'conta_removida' && evento.detalhes.justificativa), 'remoção auditada')
})

test('revogar sessões derruba o token sem bloquear a conta', async () => {
  const antes = await detalhe('sessoes')
  assert.ok(antes.sessoesAtivas >= 1)
  assert.equal((await admin('POST', `/api/v1/admin/usuarios/${contas.sessoes.id}/revogar-sessoes`, { justificativa: 'Suspeita de acesso indevido.' })).statusCode, 204)
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(contas.sessoes.token) })).statusCode, 401)
  assert.equal((await entrar('sessoes')).statusCode, 200, 'a conta continua podendo entrar')
  assert.ok((await detalhe('sessoes')).acoes.some((evento) => evento.acao === 'sessoes_revogadas'))
})

test('lista de usuários: busca, filtros, paginação, contagem por plano e nada de segredo', async () => {
  const todos = await admin('GET', '/api/v1/admin/usuarios?porPagina=2')
  const corpo = todos.json()
  assert.equal(corpo.porPagina, 2)
  assert.equal(corpo.itens.length, 2)
  assert.ok(corpo.totalDePaginas >= 3)
  assert.equal((await admin('GET', '/api/v1/admin/usuarios?porPagina=2&pagina=2')).json().pagina, 2)

  const porNome = (await admin('GET', '/api/v1/admin/usuarios?busca=CONTA%20PLANO')).json()
  assert.deepEqual(porNome.itens.map((item) => item.email), ['plano@teste.local'])
  assert.equal((await admin('GET', '/api/v1/admin/usuarios?busca=sitesup@teste')).json().total, 1)

  assert.ok(corpo.contagemPorPlano.gratuito >= 1)
  const gratuitos = (await admin('GET', '/api/v1/admin/usuarios?plano=gratuito&porPagina=100')).json()
  assert.equal(gratuitos.total, corpo.contagemPorPlano.gratuito, 'quem está no plano é quem o filtro devolve')
  const bloqueados = (await admin('GET', '/api/v1/admin/usuarios?statusDaConta=bloqueado')).json()
  assert.equal(bloqueados.total, 0)
  assert.equal((await admin('GET', '/api/v1/admin/usuarios?situacao=ativa')).json().total, 0, 'a conta removida paga não entra na lista padrão')

  const bruto = (await admin('GET', `/api/v1/admin/usuarios/${contas.plano.id}`)).body
  assert.ok(!/senha|hash|token/i.test(bruto), 'detalhe não expõe senha, hash ou token')
  const item = corpo.itens[0]
  for (const campo of ['nome', 'email', 'criadoEm', 'ultimoAcessoEm', 'plano', 'valorCentavos', 'statusDaConta', 'situacao', 'sitesTotal', 'sitesPublicados', 'pagamentosPendentes', 'cortesiasConcedidas']) {
    assert.ok(campo in item, `campo ${campo} ausente na lista`)
  }
})

test('troca de plano: só com assinatura, sem pagamento novo e sem mexer no valor já pago', async () => {
  const url = `/api/v1/admin/usuarios/${contas.plano.id}/plano`
  const semAssinatura = await admin('POST', url, { planoId: 'designer', justificativa: 'Cliente contratou o design.' })
  assert.equal(semAssinatura.statusCode, 409)
  assert.equal(semAssinatura.json().code, 'SEM_ASSINATURA_CONTRATADA')

  await contratarEPagar('plano')
  const antes = await detalhe('plano')
  assert.equal(antes.plano.id, 'essencial')
  const valorPago = antes.pagamentos[0].valorCentavos

  assert.equal((await admin('POST', url, { planoId: 'essencial', justificativa: 'Cliente contratou o design.' })).statusCode, 409)
  assert.equal((await admin('POST', url, { planoId: 'gratuito', justificativa: 'Cliente contratou o design.' })).statusCode, 400)
  assert.equal((await admin('POST', url, { planoId: 'nao-existe', justificativa: 'Cliente contratou o design.' })).statusCode, 404)
  assert.equal((await admin('POST', url, { planoId: 'designer', justificativa: 'ok' })).statusCode, 400)
  const trocado = await admin('POST', url, { planoId: 'designer', justificativa: 'Cliente contratou o design.' })
  assert.equal(trocado.statusCode, 200, trocado.body)

  const depois = await detalhe('plano')
  assert.equal(depois.plano.id, 'designer')
  assert.equal(depois.valorCentavos, 4990)
  assert.equal(depois.proximoVencimento, antes.proximoVencimento, 'o vencimento não muda')
  assert.equal(depois.pagamentos.length, antes.pagamentos.length, 'trocar plano não cria pagamento fictício')
  assert.equal(depois.pagamentos[0].valorCentavos, valorPago, 'o valor pago na época não é reescrito')
  assert.ok(depois.acoes.some((evento) => evento.acao === 'plano_da_conta_alterado' && evento.detalhes.de === 'essencial' && evento.detalhes.para === 'designer'))
})

test('sites: lista com dono e plano, suspende um site só, e reativar respeita o resto', async () => {
  const site = await publicar('sitesup', 'Site para suspender')
  const lista = (await admin('GET', '/api/v1/admin/sites?busca=sitesup@teste&porPagina=100')).json()
  const linha = lista.itens.find((item) => item.endereco === site.endereco)
  assert.ok(linha)
  assert.equal(linha.proprietario.email, 'sitesup@teste.local')
  assert.equal(linha.planoId, 'gratuito')
  assert.equal(linha.disponibilidade, 'no_ar')
  for (const campo of ['nome', 'tipo', 'publicado', 'criadoEm', 'atualizadoEm', 'endereco']) assert.ok(campo in linha, `campo ${campo}`)
  assert.ok(!('conteudo' in linha), 'a lista não carrega o conteúdo dos sites')

  const suspender = (justificativa) => admin('POST', `/api/v1/admin/sites/${linha.id}/suspender`, { justificativa })
  assert.equal((await suspender('x')).statusCode, 400)
  assert.equal((await suspender('Conteúdo em análise por denúncia.')).statusCode, 200)
  assert.equal((await suspender('Conteúdo em análise por denúncia.')).statusCode, 409)
  const fora = await visitar(site.endereco)
  assert.equal(fora.statusCode, 403)
  assert.equal(fora.json().code, 'SITE_SUSPENSO')
  const galeria = (await app.inject({ method: 'GET', url: '/api/v1/exemplos' })).body
  assert.ok(!galeria.includes(site.endereco), 'site suspenso sai da galeria')
  const marcado = (await admin('GET', '/api/v1/admin/sites?busca=sitesup@teste')).json().itens[0]
  assert.equal(marcado.disponibilidade, 'fora_do_ar')
  assert.equal(marcado.motivoDaSuspensao, 'Conteúdo em análise por denúncia.')
  assert.equal(marcado.suspensoPelaAdministracao, true)
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(contas.sitesup.token) })).statusCode, 200, 'o editor da pessoa segue funcionando')
  // A dona vê o site como fora do ar, com motivo genérico: a justificativa da administradora é anotação interna.
  const dosSites = async () => (await app.inject({ method: 'GET', url: '/api/v1/me/sites', headers: auth(contas.sitesup.token) })).json()
  const paraADona = (await dosSites()).find((item) => item.endereco === site.endereco)
  assert.equal(paraADona.suspenso, true)
  assert.equal(paraADona.motivoDaSuspensao, 'Suspenso pela administração')
  assert.ok(!JSON.stringify(paraADona).includes('Conteúdo em análise'), 'a justificativa interna não vaza para a dona')

  assert.equal((await admin('POST', `/api/v1/admin/sites/${linha.id}/reativar`, { justificativa: 'Análise concluída, sem problema.' })).statusCode, 200)
  assert.equal((await admin('POST', `/api/v1/admin/sites/${linha.id}/reativar`, { justificativa: 'Análise concluída, sem problema.' })).statusCode, 409)
  assert.equal((await visitar(site.endereco)).statusCode, 200)
  assert.equal((await dosSites()).find((item) => item.endereco === site.endereco).suspenso, false, 'reativado, volta a aparecer no ar')
  const eventos = (await detalhe('sitesup')).acoes.map((evento) => evento.acao)
  assert.ok(eventos.includes('site_suspenso') && eventos.includes('site_reativado'))

  const doAdmin = (await admin('GET', '/api/v1/admin/sites?busca=admin@teste&porPagina=100')).json().itens[0]
  assert.equal((await admin('POST', `/api/v1/admin/sites/${doAdmin.id}/suspender`, { justificativa: 'tentativa de suspender' })).statusCode, 403, 'site da administradora é protegido')
})

test('desbloquear não libera assinatura vencida: com o período gratuito expirado o site continua fora do ar', async () => {
  const site = await publicar('vencida', 'Site da conta vencida')
  assert.equal((await visitar(site.endereco)).statusCode, 200)
  assert.equal((await admin('PUT', `/api/v1/admin/usuarios/${contas.vencida.id}/status`, { status: 'bloqueado', justificativa: 'Teste de bloqueio.' })).statusCode, 204)
  deslocamentoMs = 31 * DIA_MS // o relógio do servidor avança; nada de esperar de verdade
  assert.equal((await admin('PUT', `/api/v1/admin/usuarios/${contas.vencida.id}/status`, { status: 'ativo' })).statusCode, 204)
  assert.equal((await entrar('vencida')).statusCode, 200, 'o login volta')
  const publico = await visitar(site.endereco)
  assert.equal(publico.statusCode, 403, 'mas o período já venceu')
  const marcado = (await admin('GET', '/api/v1/admin/sites?busca=vencida@teste')).json().itens[0]
  assert.equal(marcado.motivoDaSuspensao, 'Período gratuito ou assinatura vencidos')
  deslocamentoMs = 0
})
