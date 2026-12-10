// Cenários HTTP das operações que o inventário mediu sem teste nenhum (T-013).
//
// Como a lacuna foi medida (npm run test:inventario): `PUT /api/v1/me/sites/endereco` e
// `POST /api/v1/me/assinatura/cancelar` apareciam como escritas sem teste, e
// `GET /api/v1/auth/google` como leitura sem teste. O primeiro caso era pior do que parecia: a rota
// era chamada em tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs, mas dentro de um template interpolado, e o
// auditor resolve a citação para `/api/v1/me/sites/{endereco}` — ou seja, nenhuma asserção daquele
// arquivo protegia a troca de endereço. Aquele arquivo foi ajustado para citar a rota limpa, e aqui
// entra o que ele não cobria: o corpo 200 fechado da rota, as recusas com código próprio e a
// consulta posterior.
//
// Este arquivo não repete a suíte inteira: cada teste pega um ramo que ninguém exercitava e assere o
// mecanismo dele (chave por chave, com conferir()), não só o status.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { B, I, N, O, S, U, X, conferir, lista, ou, um } from '../../../../../utils/contrato-de-corpo.mjs'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '500'
delete process.env.DATABASE_URL

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

// A rota limpa, sem interpolação: é assim que o auditor consegue enxergar a citação.
const ROTA_ENDERECO = '/api/v1/me/sites/endereco'
const ROTA_RASCUNHO = '/api/v1/me/sites/rascunho'
const ROTA_CANCELAR = '/api/v1/me/assinatura/cancelar'
const ROTA_ASSINATURA = '/api/v1/me/assinatura'
const ROTA_CAMPANHA_DA_CONTA = '/api/v1/me/assinatura/campanha'
const ROTA_GOOGLE = '/api/v1/auth/google'
const ROTA_GOOGLE_CALLBACK = '/api/v1/auth/google/callback'

// ── Formes medidas dos contratos fechados (additionalProperties:false) ──────
// O site como a dona o recebe: documentos-openapi.ts:25 — nove chaves obrigatórias, mais os aliases
// nas rotas que trabalham o endereço. `conteudo` é o documento inteiro do site; conferido em outro lugar.
const SITE_DA_DONA = {
  id: U, usuarioId: U, endereco: S, conteudo: O, publicado: B, emExemplos: B,
  revisao: N, atualizadoEm: I, alteracoesNaoPublicadas: B, enderecosAnteriores: lista(S),
}
const AVISO_COMERCIAL = { evento: um('boas-vindas', 'trial-vencendo', 'assinatura-vencendo', 'assinatura-vencida', 'pagamento-confirmado'), titulo: S, mensagem: S }
// minhaAssinaturaSchema (contratos-comerciais.ts:174): 15 chaves obrigatórias + proximoVencimento opcional.
const MINHA_ASSINATURA = {
  avisosComerciais: lista(AVISO_COMERCIAL), plano: { id: S, nome: S }, valorCentavos: N,
  periodicidade: um('mensal', 'anual'),
  situacao: um('sem_assinatura', 'pendente', 'ativa', 'vencida', 'cancelada'),
  acesso: { origem: um('administradora', 'cortesia', 'assinatura', 'trial', 'nenhuma'), limiteDeSitesPublicados: ou(X, N) },
  sitesPublicados: N, pagamentos: lista(O), oferta: ou(X, O), ofertas: lista(O),
  pix: ou(X, O), brCode: ou(X, { payload: S, copiaECola: S, qrDataUrl: S }),
  contratacaoDisponivel: B, periodoGratuito: ou(X, { iniciadoEm: I, venceEm: I, diasRestantes: N }), suspenso: B,
  ["proximoVencimento?"]: I,
}
const AVISO_DE_CAMPANHA = ou(X, { titulo: S, mensagem: S, cor: S })

const CONTAS = {
  dona: { email: 'dona@cobertura.teste', senha: 'senha-segura-123' },
  vizinha: { email: 'vizinha@cobertura.teste', senha: 'senha-segura-123' },
  designer: { email: 'designer@cobertura.teste', senha: 'senha-segura-123' },
}
const DIA_MS = 86_400_000

const sessao = {}
let app
let semGoogle
let repositorio
let ip = 0
const proximoIp = () => `203.0.113.${++ip}`
const auth = (token) => ({ authorization: `Bearer ${token}` })
const resumo = (resposta) => `${resposta.statusCode} ${(resposta.body ?? '').slice(0, 200)}`

const montarApp = (googleConfigurado, rep) => buildApp({
  // Este arquivo é de contrato e de ramificação de serviço, não de cobrança: publicar sem assinatura
  // é o mesmo recurso que tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs usa.
  publicacaoSemAssinatura: true,
  repositorioPlataforma: rep,
  autenticacao: {
    enviadorEmail: { estaConfigurado: () => true, enviar: async () => ({}) },
    gerarCodigo: () => '123456',
    googleOAuth: {
      estaConfigurado: () => googleConfigurado,
      criarUrlAutorizacao: (state, desafio) => `https://accounts.google.com/o/oauth2/v2/auth?state=${state}&code_challenge=${desafio}&code_challenge_method=S256`,
      obterPerfilGoogle: async () => ({ subject: 'cobertura-google', nome: 'Conta Dona', email: CONTAS.dona.email }),
    },
  },
})

async function criarConta(chave) {
  const c = CONTAS[chave]
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: proximoIp(), payload: { nome: `Conta ${chave}`, email: c.email, password: c.senha } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email: c.email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resumo(resposta))
  sessao[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id, email: c.email }
}

const rascunho = async (chave, endereco) =>
  (await app.inject({ method: 'GET', url: ROTA_RASCUNHO + (endereco ? `?endereco=${encodeURIComponent(endereco)}` : ''), headers: auth(sessao[chave].token) })).json()

const trocarEndereco = (chave, novoEndereco, { confirmacao, endereco } = {}) =>
  app.inject({
    method: 'PUT', url: ROTA_ENDERECO + (endereco ? `?endereco=${encodeURIComponent(endereco)}` : ''),
    headers: auth(sessao[chave].token),
    payload: { novoEndereco, ...(confirmacao === undefined ? {} : { confirmacao }) },
  })

const publicar = async (chave, nome) => {
  const atual = await rascunho(chave)
  const conteudo = { ...atual.conteudo, website: { ...atual.conteudo.website, nome } }
  const resposta = await app.inject({
    method: 'PUT', url: `${ROTA_RASCUNHO}?endereco=${atual.endereco}`, headers: auth(sessao[chave].token),
    payload: { revisaoEsperada: atual.revisao, conteudo, publicado: true },
  })
  assert.equal(resposta.statusCode, 200, resumo(resposta))
  return resposta.json()
}

before(async () => {
  repositorio = new RepositorioPlataformaEmMemoria()
  app = await montarApp(true, repositorio)
  await app.ready()
  // instância própria para o caso de Google desligado: a checagem é por app, não global.
  semGoogle = await montarApp(false, new RepositorioPlataformaEmMemoria())
  await semGoogle.ready()

  for (const chave of Object.keys(CONTAS)) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } })
  assert.equal(entrada.statusCode, 200, resumo(entrada))
  sessao.admin = { token: entrada.json().accessToken, id: entrada.json().usuario.id }
})

after(async () => {
  await app?.close()
  await semGoogle?.close()
})

test('trocar o endereço devolve o site da dona com o alias e a leitura confirma a troca', async () => {
  const antes = await rascunho('dona')
  const resposta = await trocarEndereco('dona', 'Padaria Da Dona!')
  assert.equal(resposta.statusCode, 200, resumo(resposta))
  const corpo = conferir(resposta.json(), SITE_DA_DONA, 'PUT /api/v1/me/sites/endereco -> 200')

  assert.equal(corpo.endereco, 'padaria-da-dona', 'o servidor normaliza o texto em slug')
  assert.equal(corpo.id, antes.id, 'o identificador interno do site não muda')
  assert.equal(corpo.revisao, antes.revisao, 'trocar endereço não é edição de conteúdo: a revisão fica')
  assert.deepEqual(corpo.conteudo, antes.conteudo, 'o conteúdo continua o mesmo')
  assert.equal(corpo.publicado, false)
  assert.ok(corpo.enderecosAnteriores.includes(antes.endereco), 'o endereço gerado virou alias')

  // Consulta posterior pelas três leituras que a tela usa: rascunho, lista da conta e a URL pública.
  const relido = await rascunho('dona')
  assert.equal(relido.endereco, 'padaria-da-dona')
  assert.deepEqual(relido.enderecosAnteriores, corpo.enderecosAnteriores, 'a leitura devolve os mesmos aliases')
  const sites = (await app.inject({ method: 'GET', url: '/api/v1/me/sites', headers: auth(sessao.dona.token) })).json()
  assert.ok(sites.some((s) => s.endereco === 'padaria-da-dona'), 'a lista da conta mostra o endereço novo')
  assert.ok(!sites.some((s) => s.endereco === antes.endereco), 'a lista não duplica o site pelo alias')
})

test('endereço publicado exige confirmação e o alias continua abrindo o mesmo site', async () => {
  const publicado = await publicar('dona', 'Site Publicado da Dona')
  const semConfirmar = await trocarEndereco('dona', 'endereco-novo')
  assert.equal(semConfirmar.statusCode, 400, resumo(semConfirmar))
  assert.equal(semConfirmar.json().code, 'CONFIRMACAO_NECESSARIA')
  assert.equal((await rascunho('dona')).endereco, publicado.endereco, 'a recusa não trocou nada')

  const comConfirmacao = await trocarEndereco('dona', 'endereco-novo', { confirmacao: true })
  assert.equal(comConfirmacao.statusCode, 200, resumo(comConfirmacao))
  const corpo = conferir(comConfirmacao.json(), SITE_DA_DONA, 'PUT /api/v1/me/sites/endereco -> 200 (publicado)')
  assert.equal(corpo.endereco, 'endereco-novo')
  assert.equal(corpo.publicado, true, 'continua publicado depois da troca')
  assert.ok(corpo.enderecosAnteriores.includes(publicado.endereco), 'o endereço publicado ficou como alias')

  const peloAlias = await app.inject({ method: 'GET', url: `/api/v1/sites/${publicado.endereco}` })
  assert.equal(peloAlias.statusCode, 200, resumo(peloAlias))
  assert.equal(peloAlias.json().endereco, 'endereco-novo', 'a API devolve o endereço canônico')
})

test('a troca de endereço recusa com código próprio: 401, 400, 409 e 404', async () => {
  // Sem sessão.
  const anonima = await app.inject({ method: 'PUT', url: ROTA_ENDERECO, payload: { novoEndereco: 'qualquer-coisa' } })
  assert.equal(anonima.statusCode, 401, resumo(anonima))
  assert.equal(anonima.json().code, 'UNAUTHORIZED')

  // Palavra reservada.
  const reservada = await trocarEndereco('vizinha', 'admin')
  assert.equal(reservada.statusCode, 400, resumo(reservada))
  assert.equal(reservada.json().code, 'ENDERECO_INVALIDO')

  // Corpo com chave fora do contrato: a rota declara additionalProperties:false e o ajv do Fastify
  // descarta o excedente (removeAdditional) em vez de recusar. A consequência de segurança é a que
  // importa — o campo a mais não consegue trocar a dona da escrita.
  const reescrito = await app.inject({
    method: 'PUT', url: ROTA_ENDERECO, headers: auth(sessao.vizinha.token),
    payload: { novoEndereco: 'Troca Com Campo Estranho', usuarioId: sessao.dona.id },
  })
  assert.equal(reescrito.statusCode, 200, resumo(reescrito))
  assert.equal(reescrito.json().usuarioId, sessao.vizinha.id, 'a identidade vem da sessão, nunca do corpo')
  assert.notEqual((await rascunho('dona')).endereco, 'troca-com-campo-estranho', 'o site da dona não foi tocado')

  // Endereço já em uso por outra conta: 409 com código próprio, não 200 silencioso. O site da vizinha
  // está livre (nunca publicado), então a recusa só pode vir do conflito.
  const duplicado = await trocarEndereco('vizinha', 'endereco-novo')
  assert.equal(duplicado.statusCode, 409, resumo(duplicado))
  assert.equal(duplicado.json().code, 'ENDERECO_EM_USO')
  assert.equal((await rascunho('vizinha')).endereco, 'troca-com-campo-estranho', 'a escrita recusada não mexeu no site da vizinha')

  // Site de outra conta é inexistente para mim: 404 e nada muda na conta dona do site.
  const daDona = (await rascunho('dona')).endereco
  const estrangeiro = await trocarEndereco('vizinha', 'qualquer-novo', { endereco: daDona })
  assert.equal(estrangeiro.statusCode, 404, resumo(estrangeiro))
  assert.ok(estrangeiro.json().code, 'o 404 também tem código no corpo')
  assert.equal((await rascunho('dona')).endereco, daDona, 'a tentativa não mexeu no site da dona')
})

test('cancelar a assinatura devolve a assinatura atualizada e não derruba o site', async () => {
  // Ramo sem nada para cancelar: 404 com código próprio, antes de qualquer escrita.
  const semNada = await app.inject({ method: 'POST', url: ROTA_CANCELAR, headers: auth(sessao.dona.token) })
  assert.equal(semNada.statusCode, 404, resumo(semNada))
  assert.equal(semNada.json().code, 'SEM_ASSINATURA_PARA_CANCELAR')

  // Sem sessão.
  const anonima = await app.inject({ method: 'POST', url: ROTA_CANCELAR })
  assert.equal(anonima.statusCode, 401, resumo(anonima))
  assert.equal(anonima.json().code, 'UNAUTHORIZED')

  const publicado = await publicar('designer', 'Site do Designer')
  await app.inject({
    method: 'PUT', url: '/api/v1/admin/comercial/pix', headers: auth(sessao.admin.token),
    payload: { chave: 'pix@cobertura.teste', nomeRecebedor: 'Prumo Cobertura', cidade: 'Sao Paulo', qrCode: 'https://exemplo.invalid/qr.png' },
  })
  const plano = await repositorio.buscarPlano('designer')
  await repositorio.salvarPlano({ ...plano, disponivel: true })
  const solicitada = await app.inject({ method: 'POST', url: '/api/v1/me/assinatura/pagamentos', headers: auth(sessao.designer.token), payload: { planoId: 'designer', aceitouAssinatura: true } })
  assert.equal(solicitada.statusCode, 200, resumo(solicitada))
  const pagamento = solicitada.json().pagamento
  await app.inject({ method: 'POST', url: `/api/v1/me/assinatura/pagamentos/${pagamento.id}/informar`, headers: auth(sessao.designer.token), payload: { nomePagador: 'Conta designer' } })
  const confirmada = await app.inject({ method: 'POST', url: `/api/v1/admin/comercial/pagamentos/${pagamento.id}/confirmar`, headers: auth(sessao.admin.token), payload: { referenciaBancaria: `REF-${pagamento.id}` } })
  assert.equal(confirmada.statusCode, 200, resumo(confirmada))
  const ativa = await app.inject({ method: 'GET', url: ROTA_ASSINATURA, headers: auth(sessao.designer.token) })
  assert.equal(ativa.statusCode, 200, resumo(ativa))
  assert.equal(ativa.json().situacao, 'ativa', 'a cobrança confirmou a assinatura antes do cancelamento')

  // A escrita em si: corpo é a assinatura atualizada, no mesmo formato da leitura.
  const resposta = await app.inject({ method: 'POST', url: ROTA_CANCELAR, headers: auth(sessao.designer.token) })
  assert.equal(resposta.statusCode, 200, resumo(resposta))
  const cancelada = conferir(resposta.json(), MINHA_ASSINATURA, 'POST /api/v1/me/assinatura/cancelar -> 200')
  assert.equal(cancelada.situacao, 'cancelada')
  assert.equal(cancelada.plano.id, 'designer', 'o plano cancelado continua identificado')

  // Consultas posteriores: a leitura e o acesso real da conta.
  const relida = (await app.inject({ method: 'GET', url: ROTA_ASSINATURA, headers: auth(sessao.designer.token) })).json()
  assert.equal(relida.situacao, 'cancelada', 'o cancelamento ficou guardado')
  assert.ok(relida.acesso.origem, 'a origem do acesso continua explícita depois de cancelar')
  const site = await app.inject({ method: 'GET', url: `/api/v1/sites/${publicado.endereco}` })
  assert.equal(site.statusCode, 200, 'site publicado não sai do ar ao cancelar')

  // Cancelar de novo não reabre nada: 404 SEM_ASSINATURA_PARA_CANCELAR.
  const repetido = await app.inject({ method: 'POST', url: ROTA_CANCELAR, headers: auth(sessao.designer.token) })
  assert.equal(repetido.statusCode, 404, resumo(repetido))
  assert.equal(repetido.json().code, 'SEM_ASSINATURA_PARA_CANCELAR')
})

test('GET da rota Google redireciona com state de uso único e o state leva à sessão', async () => {
  const primeira = await app.inject({ method: 'GET', url: ROTA_GOOGLE })
  assert.equal(primeira.statusCode, 302, resumo(primeira))
  assert.ok(String(primeira.headers.location).startsWith('https://accounts.google.com/o/oauth2/v2/auth?state='), 'redireciona para o provedor')
  const state = new URL(primeira.headers.location).searchParams.get('state')
  assert.ok(state && state.length >= 32, 'o state é um segredo, não um contador')
  assert.ok(new URL(primeira.headers.location).searchParams.get('code_challenge'), 'o desafio PKCE vai na URL do provedor')

  const segunda = await app.inject({ method: 'GET', url: ROTA_GOOGLE })
  assert.notEqual(segunda.headers.location, primeira.headers.location, 'cada início cria um state novo')

  // O state criado pelo redirect funciona de verdade: callback → ticket → sessão.
  const callback = await app.inject({ method: 'GET', url: `${ROTA_GOOGLE_CALLBACK}?code=ficticio&state=${state}` })
  assert.equal(callback.statusCode, 302, resumo(callback))
  const ticket = new URL(callback.headers.location).searchParams.get('google_ticket')
  assert.ok(ticket, 'o callback entrega o ticket de uso único')
  const sessaoGoogle = await app.inject({ method: 'POST', url: '/api/v1/auth/google/session', payload: { ticket } })
  assert.equal(sessaoGoogle.statusCode, 200, resumo(sessaoGoogle))
  assert.equal(sessaoGoogle.json().usuario.email, CONTAS.dona.email, 'o perfil fictício resolve na conta dona')

  // State é de uso único: reaproveitar o mesmo não entrega outro ticket.
  const repetido = await app.inject({ method: 'GET', url: `${ROTA_GOOGLE_CALLBACK}?code=ficticio&state=${state}` })
  assert.ok(!String(repetido.headers.location ?? '').includes('google_ticket'), `state usado não pode gerar sessão: ${repetido.statusCode} ${repetido.headers.location}`)
})

test('Google desligado no ambiente: 503 com código, sem redirecionar', async () => {
  const resposta = await semGoogle.inject({ method: 'GET', url: ROTA_GOOGLE })
  assert.equal(resposta.statusCode, 503, resumo(resposta))
  assert.equal(resposta.json().code, 'GOOGLE_NAO_CONFIGURADO')
  assert.ok(resposta.json().message, 'a resposta diz o que falta')
  assert.equal(resposta.headers.location, undefined, 'sem provedor não pode haver redirecionamento')
})

test('aviso da conta: null para administradora e null quando o local está desligado', async () => {
  // Campanha ligada só no banner de planos: a conta não pode ver o aviso.
  const soBanner = await app.inject({
    method: 'PUT', url: '/api/v1/admin/comercial/campanha', headers: auth(sessao.admin.token),
    payload: {
      ativa: true, titulo: 'Só no banner', mensagem: 'Não aparece na conta.', cor: '#22c55e',
      inicio: new Date(Date.now() - DIA_MS).toISOString(), fim: new Date(Date.now() + DIA_MS).toISOString(),
      exibirPlanos: true, exibirConta: false,
    },
  })
  assert.equal(soBanner.statusCode, 200, resumo(soBanner))
  const desligada = await app.inject({ method: 'GET', url: ROTA_CAMPANHA_DA_CONTA, headers: auth(sessao.vizinha.token) })
  assert.equal(desligada.statusCode, 200, resumo(desligada))
  conferir(desligada.json(), { campanha: AVISO_DE_CAMPANHA }, 'GET /api/v1/me/assinatura/campanha -> 200 (desligada)')
  assert.equal(desligada.json().campanha, null, 'exibirConta desligado esconde o aviso da conta')
  assert.equal(desligada.headers['cache-control'], 'no-store')
  const banner = (await app.inject({ method: 'GET', url: '/api/v1/planos/campanha' })).json()
  assert.equal(banner.campanha?.titulo, 'Só no banner', 'o mesmo período continua valendo no banner')

  // Administradora nunca recebe o aviso: ela configura a campanha pela rota administrativa.
  const ligada = await app.inject({
    method: 'PUT', url: '/api/v1/admin/comercial/campanha', headers: auth(sessao.admin.token),
    payload: {
      ativa: true, titulo: 'Agora na conta', mensagem: 'Aviso interno conferido.', cor: '#1f6feb',
      inicio: new Date(Date.now() - DIA_MS).toISOString(), fim: new Date(Date.now() + DIA_MS).toISOString(),
      exibirPlanos: true, exibirConta: true,
    },
  })
  assert.equal(ligada.statusCode, 200, resumo(ligada))
  const daAdmin = await app.inject({ method: 'GET', url: ROTA_CAMPANHA_DA_CONTA, headers: auth(sessao.admin.token) })
  assert.equal(daAdmin.statusCode, 200, resumo(daAdmin))
  assert.equal(daAdmin.json().campanha, null, 'sessão de administradora nunca recebe o aviso')
  const daComum = await app.inject({ method: 'GET', url: ROTA_CAMPANHA_DA_CONTA, headers: auth(sessao.vizinha.token) })
  assert.deepEqual(daComum.json().campanha, { titulo: 'Agora na conta', mensagem: 'Aviso interno conferido.', cor: '#1f6feb' }, 'a conta recebe título, mensagem e cor')
  assert.equal(daComum.json().campanha.ativa, undefined, 'a rota da conta não entrega o estado bruto')
  const semSessao = await app.inject({ method: 'GET', url: ROTA_CAMPANHA_DA_CONTA })
  assert.equal(semSessao.statusCode, 401, resumo(semSessao))
  assert.equal(semSessao.json().code, 'UNAUTHORIZED')
})
