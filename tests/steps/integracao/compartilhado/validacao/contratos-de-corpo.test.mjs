// Contrato 2xx de corpo: cada operação cuja resposta é um objeto tem a forma medida neste arquivo, e o
// schema declarado no Swagger é conferido contra ela.
//
// Por que isto existe: com Fastify + fast-json-stringify, um campo que o handler devolve e o schema
// não declara simplesmente desaparece na serialização. A T-012 mediu isso na bancada (37 operações
// abertas, 0 campos cortados) e a T-014 fechou essas 37 com `additionalProperties:false`. Desde então
// este arquivo tem dois papéis: continuar conferindo o corpo que sai (falta E sobra) e impedir que o
// contrato reabra — ver as três assersões de cerca depois do `before`.
//
// As formas abaixo não são inventadas: vêm da medida real (preSerialization) da bancada T-012, e cada
// cenário monta os mesmos dados que a suíte já monta (fixtures de tests/unitario/backend).
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { B, D, I, N, O, S, T, U, X, conferir, lista, ou, statusEsperado, um, operacoesAbertas, nosAbertos, objetoDeResposta, respostaDeclarada } from '../../../../utils/contrato-de-corpo.mjs'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '500'
delete process.env.AUTH_MFA_ADMIN_OBRIGATORIA
delete process.env.AUTH_MFA_ADMIN_SEGREDOS
delete process.env.DATABASE_URL

const { buildApp } = await import('../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { criarSite, criarComponente } = await import('../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts')
const { configDoWhatsappPadrao } = await import('../../../../../frontend/sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido.ts')
const { codigoTotp, segredoMfaAdmin } = await import('../../../../../backend/plataforma/autenticacao/mfa-admin.ts')

// ── Espécies compartilhadas ─────────────────────────────────────────────────
const USUARIO = { id: U, nome: S, email: S, papel: um('administradora', 'usuario'), status: um('ativo', 'bloqueado', 'removido') }
const SESSAO = { accessToken: S, tokenType: um('Bearer'), expiresAt: I, usuario: USUARIO }
const AVISO = { message: S }
const PLANO = {
  id: S, nome: S, descricao: T, valorCentavos: N, periodicidade: um('mensal', 'anual'),
  limiteSitesPublicados: N, valorCriacaoCentavos: N, limiteManutencao: N,
  servicosInclusos: lista(S), disponivel: B, atualizadoEm: I,
  dominioProprioDisponivel: B, limiteDominiosPorSite: N, limiteDominiosPorConta: N,
}
const SOLICITACAO = {
  id: U, usuarioId: U, portfolioId: U, endereco: S, tipo: um('design', 'manutencao'), descricao: S,
  status: um('solicitado', 'em_andamento', 'concluido', 'cancelado'), criadaEm: I, atualizadaEm: I,
}
const SOLICITACAO_RESPONDIDA = { ...SOLICITACAO, resposta: S, respondidaEm: I, respondidaPor: U }
const AUTORIZACAO = { id: U, usuarioId: U, portfolioId: U, endereco: S, concedidaPor: U, prazoEm: I, criadaEm: I }
const AUTORIZACAO_REVOGADA = { ...AUTORIZACAO, revogadaEm: I, revogadaPor: U }
const CONTATO = { id: U, nome: S, email: S, mensagem: S, criadaEm: I, lida: B, lidaEm: ou(I, X), avisoEnviado: B }
const METRICAS = { acessos: N, visitantes: N, interacoes: N, pedidos: N, contatosWhatsapp: N, tempoMedioMs: ou(N, X) }
const DESEMPENHO = {
  medicoes: lista({ paginaId: S, componenteId: S, acao: S, quantidade: N, duracaoMs: N }),
  tempoMedioMs: ou(N, X), sessoesComTempo: N, acessos: N, visitantes: N, interacoes: N, pedidos: N, contatosWhatsapp: N,
  contatos: lista({ id: U, criadoEm: I, origem: S, canalId: S, tipo: um('pedido', 'whatsapp') }),
  horas: lista({ hora: N, ...METRICAS }),
  dias: lista({ dia: D, ...METRICAS }),
  origens: lista({ rotulo: S, quantidade: N }),
  acoes: lista({ rotulo: S, quantidade: N }),
  registros: lista({
    id: U, criadoEm: I,
    detalhe: {
      itens: lista({ nome: S, quantidade: N, complementos: lista(S), valorCentavos: N }),
      subtotalCentavos: N, taxaCentavos: N, totalCentavos: N, recebimento: um('entrega', 'retirada'),
    },
  }),
}
const AVISO_DE_CAMPANHA = ou(X, { titulo: S, mensagem: S, cor: S })
const CAMPANHA_BRUTA = ou(X, { ativa: B, titulo: S, mensagem: S, cor: S, inicio: I, fim: I, exibirPlanos: B, exibirConta: B })

// ── As 37 operações abertas, com a forma medida na bancada T-012 ────────────
export const CONTRATOS = {
  'POST /api/v1/auth/register -> 202': AVISO,
  'POST /api/v1/auth/register/verify -> 200': SESSAO,
  'POST /api/v1/auth/login -> 200': SESSAO,
  'POST /api/v1/auth/login/code -> 202': AVISO,
  'POST /api/v1/auth/login/code/verify -> 200': SESSAO,
  'POST /api/v1/auth/password/forgot -> 202': AVISO,
  'POST /api/v1/auth/google/start -> 200': { authorizationUrl: S },
  'POST /api/v1/auth/google/link -> 200': { authorizationUrl: S },
  'POST /api/v1/auth/google/session -> 200': SESSAO,
  'GET /api/v1/health -> 200': { status: um('ok'), service: S, timestamp: I },
  'GET /api/v1/health/ready -> 200': { status: um('pronta'), banco: um('ok') },
  'GET /api/v1/exemplos -> 200': lista({ endereco: S, titulo: S, tipo: S, destaque: B, dono: S, atualizadoEm: I }),
  'GET /api/v1/planos -> 200': lista(PLANO),
  'GET /api/v1/planos/campanha -> 200': { campanha: AVISO_DE_CAMPANHA },
  'GET /api/v1/me/assinatura/campanha -> 200': { campanha: AVISO_DE_CAMPANHA },
  'GET /api/v1/admin/comercial/campanha -> 200': { campanha: CAMPANHA_BRUTA },
  'GET /api/v1/admin/comercial/planos -> 200': lista(PLANO),
  // `vitrine` é declarada no schema mas o handler do combo criado não a preenche: fast-json-stringify
  // omite a chave (undefined nunca vira null). Marcar como opcional é medir o corpo real, não o desejo.
  'POST /api/v1/admin/comercial/planos -> 201': { ...PLANO, ["vitrine?"]: ou(X, O) },
  // Os opcionais abaixo são declarados no schema mas só chegam ao corpo quando o plano os define
  // (medida: a edição de um combo sem vitrine nem extras devolve PLANO + limiteGeracoesIA apenas).
  'PUT /api/v1/admin/comercial/planos/{id} -> 200': {
    ...PLANO, limiteGeracoesIA: ou(X, N),
    ["vitrine?"]: ou(X, O), ["designDisponivel?"]: ou(X, B), ["cardapioDisponivel?"]: ou(X, B),
    ["whatsappDisponivel?"]: ou(X, B), ["gamificacaoDisponivel?"]: ou(X, B), ["cena3dDisponivel?"]: ou(X, B),
    ["efeitosDisponiveis?"]: ou(X, B),
  },
  'GET /api/v1/me/sites -> 200': lista({
    endereco: S, nome: S, publicado: B, alteracoesNaoPublicadas: B, emExemplos: B,
    atualizadoEm: I, suspenso: B,
    // backend/plataforma/administracao/servico-administracao.ts:258 só preenche quando há motivo: sem site
    // suspenso a chave não chega no corpo (schema declara string, não null).
    ["motivoDaSuspensao?"]: S,
  }),
  'PUT /api/v1/me/sites/exemplo -> 200': { mostrar: B },
  'GET /api/v1/me/sites/endereco/disponibilidade -> 200': { endereco: S, disponivel: B, problema: ou(X, S) },
  'GET /api/v1/me/desempenho -> 200': {
    ...DESEMPENHO,
    monitorados: lista({ paginaId: S, paginaNome: S, id: S, nome: S, tipo: S, acoes: lista(S) }),
    publicado: B, tipo: S, temWhatsapp: B, temPedidos: B, temInteracoes: B,
  },
  'GET /api/v1/admin/desempenho -> 200': {
    ...DESEMPENHO,
    sites: lista({ endereco: S, nome: S, tipo: S, publicado: B }),
    totalSites: N, publicados: N,
  },
  'POST /api/v1/me/servicos -> 201': SOLICITACAO,
  'GET /api/v1/me/servicos -> 200': { designDisponivel: B, manutencaoDisponivel: B, limiteManutencao: N, solicitacoes: lista(SOLICITACAO) },
  'PUT /api/v1/admin/comercial/servicos/{id} -> 200': SOLICITACAO_RESPONDIDA,
  'POST /api/v1/me/servicos/{id}/cancelar -> 200': SOLICITACAO_RESPONDIDA,
  'POST /api/v1/me/autorizacoes -> 201': AUTORIZACAO,
  'GET /api/v1/me/autorizacoes -> 200': lista(AUTORIZACAO),
  'POST /api/v1/me/autorizacoes/{id}/revogar -> 200': AUTORIZACAO_REVOGADA,
  'POST /api/v1/sites/{endereco}/contato -> 202': AVISO,
  'GET /api/v1/me/contatos -> 200': { itens: lista(CONTATO), total: N, limite: N, deslocamento: N },
  'PATCH /api/v1/me/contatos/{id} -> 200': CONTATO,
  'GET /api/v1/editor/geracao-ia -> 200': { disponivel: B, limite: N, usadas: N, restantes: N },
  'POST /api/v1/admin/usuarios/{id}/remover -> 200': { exclusaoDefinitivaApos: I },
  'POST /api/v1/auth/mfa/verify -> 200': SESSAO,
}

// ── Montagem ────────────────────────────────────────────────────────────────
const CONTAS = {
  comum: { email: 'comum@contrato.teste', senha: 'senha-segura-123' },
  removivel: { email: 'removivel@contrato.teste', senha: 'senha-segura-123' },
  designer: { email: 'designer@contrato.teste', senha: 'senha-segura-123' },
}
// Isca de tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs: payload já usado pela suíte.
const DESCRICAO_SERVICO = 'Preciso de um ajuste completo na página inicial do meu site.'
// Vetor público RFC 6238, o mesmo de tests/steps/unitario/backend/plataforma/autenticacao/mfa-administrativa.test.mjs.
const SEGREDO_MFA = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
const DIA_MS = 86_400_000

const sessao = {}
const emails = []
let app
let doc
let ip = 0
const proximoIp = () => `203.0.113.${++ip}`
const auth = (token) => ({ authorization: `Bearer ${token}` })
// Msgens de asserção com o corpo inteiro tornam a saída ilegível (o Pix devolve PNG em base64).
const resumo = (resposta) => `${resposta.statusCode} ${(resposta.body ?? '').slice(0, 200)}`
const chamar = (metodo, url, payload, token) =>
  app.inject(token ? { method: metodo, url, payload, headers: auth(token) } : { method: metodo, url, payload })

async function criarConta(chave) {
  const c = CONTAS[chave]
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: proximoIp(), payload: { nome: `Conta ${chave}`, email: c.email, password: c.senha } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email: c.email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resumo(resposta))
  sessao[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id, email: c.email }
}

// Chama e confere: status vem do próprio id do contrato, corpo vem da tabela acima.
const esperar = (id, resposta) => {
  assert.equal(resposta.statusCode, statusEsperado(id), `${id} -> ${resumo(resposta)}`)
  return conferir(resposta.json(), CONTRATOS[id], id)
}

before(async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  app = await buildApp({
    // Mesmo recurso de tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs: este arquivo trata de corpo, não de cobrança.
    publicacaoSemAssinatura: true,
    repositorioPlataforma: repositorio,
    autenticacao: {
      enviadorEmail: { estaConfigurado: () => true, enviar: async (m) => { emails.push(m); return {} } },
      gerarCodigo: () => '123456',
      googleOAuth: {
        estaConfigurado: () => true,
        criarUrlAutorizacao: (state) => 'https://accounts.google.com/autorizacao?state=' + state,
        obterPerfilGoogle: async () => ({ subject: 'contrato-google', nome: 'Conta Comum', email: CONTAS.comum.email }),
      },
    },
  })
  await app.ready()
  doc = app.swagger({ yaml: false })

  for (const chave of Object.keys(CONTAS)) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } })
  assert.equal(entrada.statusCode, 200, resumo(entrada))
  sessao.admin = { token: entrada.json().accessToken, id: entrada.json().usuario.id }

  const pix = await app.inject({
    method: 'PUT', url: '/api/v1/admin/comercial/pix', headers: auth(sessao.admin.token),
    payload: { chave: 'pix@contrato.teste', nomeRecebedor: 'Prumo Contratos', cidade: 'Sao Paulo', qrCode: 'https://exemplo.invalid/qr-code.png' },
  })
  assert.equal(pix.statusCode, 200, resumo(pix))

  // Site publicado com componentes monitoráveis: as rotas de desempenho precisam devolver coleções
  // cheias (mesma isca de tests/steps/integracao/sites-gerados/monitoramento/monitoramento-integracao-catalogo.test.mjs).
  const documento = criarSite('cardapio', '', 'Site dos Contratos')
  documento.paginas[0].secoes = [{
    id: 'contrato-secao', titulo: 'Seção medida', visivel: true,
    // exemplo:false: servico-desempenho descarta componente de exemplo e a telemetria não acharia o id.
    componentes: [
      { ...criarComponente('botao'), id: 'contrato-botao', exemplo: false, decorativa: false, titulo: 'Pedir agora', link: 'https://exemplo.invalid/contrato' },
      { ...criarComponente('cardapio'), id: 'contrato-cardapio', exemplo: false, decorativa: false, cardapio: { categorias: [{ id: 'cat', nome: 'Categoria' }], produtos: [{ id: 'contrato-produto', categoriaId: 'cat', nome: 'Produto medido', descricao: '', tamanho: '', precoCentavos: 1800, imagem: '', disponivel: true, visivel: true, quantidadeMaxima: 5 }], complementos: [{ id: 'contrato-extra', nome: 'Extra medido', precoCentavos: 300, disponivel: true }] } },
      { ...criarComponente('whatsapp'), id: 'contrato-whatsapp', exemplo: false, decorativa: false, whatsapp: { ...configDoWhatsappPadrao('5551999999999'), ativo: true, incluirPedido: true, perguntarEntrega: true } },
    ],
  }]
  const rascunho = (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(sessao.comum.token) })).json()
  sessao.endereco = rascunho.endereco
  const publicado = await app.inject({
    method: 'PUT', url: `/api/v1/me/sites/rascunho?endereco=${rascunho.endereco}`, headers: auth(sessao.comum.token),
    payload: { revisaoEsperada: rascunho.revisao, conteudo: { ...rascunho.conteudo, website: documento }, publicado: true },
  })
  assert.equal(publicado.statusCode, 200, resumo(publicado))
  sessao.pagina = documento.paginas[0].id

  // Telemetria real: os cinco tipos que alimentam as coleções do resumo (`id`/`visita` UUID, `origem`
  // do enum do controlador — origem inválida é descartada em silêncio e as coleções sairiam vazias).
  const visita = randomUUID()
  const eventos = [
    { tipo: 'acesso', origem: 'Busca' },
    { tipo: 'permanencia', origem: 'Busca', duracaoMs: 25000 },
    { tipo: 'interacao', origem: 'Redes sociais', componente: 'contrato-botao', acao: 'clique' },
    // Canal de WhatsApp sem `acao`: com acao a validação exigiria botão wa.me (servico-desempenho).
    { tipo: 'whatsapp', origem: 'WhatsApp', whatsappId: 'contrato-whatsapp' },
    { tipo: 'pedido', origem: 'Busca', componente: 'contrato-cardapio', whatsappId: 'contrato-whatsapp', entrega: 'retirada', itens: [{ produtoId: 'contrato-produto', quantidade: 2, complementoIds: ['contrato-extra'] }] },
  ]
  for (const e of eventos) {
    const r = await app.inject({ method: 'POST', url: `/api/v1/sites/${sessao.endereco}/eventos`, payload: { id: randomUUID(), visita, pagina: sessao.pagina, ...e } })
    assert.equal(r.statusCode, 204, `${e.tipo} -> ${resumo(r)}`)
  }

  // Assinatura ativa para a conta designer (design faz parte do plano) e campanha ligada nos dois
  // lugares, para as três rotas de campanha devolverem objeto em vez de null.
  for (const idPlano of ['designer', 'essencial']) {
    const p = await repositorio.buscarPlano(idPlano)
    if (p) await repositorio.salvarPlano({ ...p, disponivel: true })
  }
  const solicitacao = await app.inject({ method: 'POST', url: '/api/v1/me/assinatura/pagamentos', headers: auth(sessao.designer.token), payload: { planoId: 'designer', aceitouAssinatura: true } })
  // A rota declara 200 (não 201) no schema — conferido em backend/plataforma/assinaturas/controlador-assinaturas.ts.
  assert.equal(solicitacao.statusCode, 200, resumo(solicitacao))
  const pagamento = solicitacao.json().pagamento
  await app.inject({ method: 'POST', url: `/api/v1/me/assinatura/pagamentos/${pagamento.id}/informar`, headers: auth(sessao.designer.token), payload: { nomePagador: 'Conta designer' } })
  const confirmada = await app.inject({ method: 'POST', url: `/api/v1/admin/comercial/pagamentos/${pagamento.id}/confirmar`, headers: auth(sessao.admin.token), payload: { referenciaBancaria: `REF-${pagamento.id}` } })
  assert.equal(confirmada.statusCode, 200, resumo(confirmada))

  const campanha = await app.inject({
    method: 'PUT', url: '/api/v1/admin/comercial/campanha', headers: auth(sessao.admin.token),
    payload: {
      ativa: true, titulo: 'Campanha medida', mensagem: 'Corpo de resposta conferido.', cor: '#1f6feb',
      inicio: new Date(Date.now() - DIA_MS).toISOString(), fim: new Date(Date.now() + DIA_MS).toISOString(),
      exibirPlanos: true, exibirConta: true,
    },
  })
  assert.equal(campanha.statusCode, 200, resumo(campanha))

  // Contato de visitante já existente, para o PATCH ter um id real.
  const contato = await app.inject({
    method: 'POST', url: `/api/v1/sites/${sessao.endereco}/contato`, remoteAddress: proximoIp(),
    payload: { nome: 'Visitante Medido', email: 'visitante@contrato.teste', mensagem: 'Primeira mensagem do cenário de contratos.' },
  })
  assert.equal(contato.statusCode, 202, resumo(contato))
  const listaInicial = (await app.inject({ method: 'GET', url: `/api/v1/me/contatos?endereco=${sessao.endereco}`, headers: auth(sessao.comum.token) })).json()
  sessao.contatoId = listaInicial.itens[0].id
})

after(async () => {
  delete process.env.AUTH_MFA_ADMIN_OBRIGATORIA
  delete process.env.AUTH_MFA_ADMIN_SEGREDOS
  await app?.close()
})

// ── A cerca da T-014 ────────────────────────────────────────────────────────
// As três assersões abaixo são permanentes e cada uma pega um jeito diferente de o contrato mentir:
//   1) schema reaberto (a regra do fiscal de rotas, agora com de-ve-zero);
//   2) objeto aninhado aberto — o fiscal olha só a raiz e o `items`, mas o serializador corta chave de
//      qualquer objeto, então `.usuario` aberto é a mesma promessa falsa;
//   3) tabela de corpos x schema declarado — nenhuma das duas listas pode divergir sozinha.
// Os cenários embaixo continuam chamando as rotas de verdade, então o que a tabela diz é medido no
// corpo real, não no que o schema gostaria.

test('nenhuma resposta 2xx de objeto fica aberta no Swagger', () => {
  assert.deepEqual(operacoesAbertas(doc), [],
    'schema de resposta reaberto: declare as chaves e feche com additionalProperties:false')
})

test('todo corpo medido tem schema declarado e fechado nó a nó', () => {
  const problemas = []
  for (const id of Object.keys(CONTRATOS)) {
    const schema = respostaDeclarada(doc, id)
    if (!schema) {
      problemas.push(`${id}: a tabela aponta uma operação que não existe mais no Swagger`)
      continue
    }
    if (!objetoDeResposta(doc, id)) problemas.push(`${id}: nem a raiz nem 'items' declaram um objeto`)
    for (const caminho of nosAbertos(schema, doc)) {
      problemas.push(`${id}${caminho || ' (raiz)'}: objeto sem additionalProperties:false`)
    }
  }
  assert.deepEqual(problemas, [], `contrato de resposta aberto:\n    ${problemas.join('\n    ')}`)
})

test('o schema declarado e o corpo medido descrevem as mesmas chaves', () => {
  const problemas = []
  for (const [id, bruta] of Object.entries(CONTRATOS)) {
    // Raiz array: as chaves medidas são as do item; raiz enum/ou: não há chaves para amarrar.
    const espec = bruta?.__ === 'lista' ? bruta.item : bruta
    if (!espec || typeof espec !== 'object' || espec.__) continue
    const node = objetoDeResposta(doc, id)
    if (!node) continue
    const declaradas = Object.keys(node.properties ?? {})
    const obrigatorias = node.required ?? []
    for (const nome of obrigatorias) {
      if (!declaradas.includes(nome)) problemas.push(`${id}: required "${nome}" não está em properties`)
      if (!(nome in espec) && !(`${nome}?` in espec)) problemas.push(`${id}: o schema exige "${nome}" e nenhum corpo mediu a chave`)
    }
    for (const [chave, sub] of Object.entries(espec)) {
      const opcional = chave.endsWith('?')
      const nome = opcional ? chave.slice(0, -1) : chave
      if (!declaradas.includes(nome)) problemas.push(`${id}: o corpo traz "${nome}" e o schema não declara (a tela lê o que o Swagger esconde)`)
      if (opcional && obrigatorias.includes(nome)) problemas.push(`${id}: "${nome}" é opcional no corpo medido, mas o schema exige (serialização incondicional)`)
      void sub
      // A espécie do valor não é comparada aqui de propósito: a tabela foi montada sobre o corpo já
      // serializado, então conferir `type` do schema contra ela seria um eco. Quem garante a espécie é
      // o `conferir` de cada cenário, que lê o corpo real saída após saída.
    }
  }
  assert.deepEqual(problemas, [], `schema e corpo divergem:\n    ${problemas.join('\n    ')}`)
})

test('cadastro e entrada devolvem sessão com o usuário público; o modo cookie troca accessToken por sessionId', async () => {
  const cadastro = esperar('POST /api/v1/auth/register -> 202', await app.inject({
    method: 'POST', url: '/api/v1/auth/register', remoteAddress: proximoIp(),
    payload: { nome: 'Novo Cadastro', email: 'verificar@contrato.teste', password: 'senha-segura-123' },
  }))
  assert.ok(cadastro.message.length > 10, 'o aviso de cadastro tem que orientar a pessoa')

  const verificado = esperar('POST /api/v1/auth/register/verify -> 200', await app.inject({
    method: 'POST', url: '/api/v1/auth/register/verify', payload: { email: 'verificar@contrato.teste', codigo: '123456' },
  }))
  const entrada = esperar('POST /api/v1/auth/login -> 200', await app.inject({
    method: 'POST', url: '/api/v1/auth/login', remoteAddress: proximoIp(),
    payload: { email: CONTAS.comum.email, password: CONTAS.comum.senha },
  }))
  assert.equal(entrada.usuario.id, sessao.comum.id, 'a sessão devolve a conta que entrou')
  assert.equal(entrada.usuario.email, CONTAS.comum.email)
  assert.ok(entrada.accessToken.length > 40, 'o modo Bearer entrega o token no corpo')
  assert.equal(entrada.sessionId, undefined, 'no modo Bearer o corpo não entrega identificador de sessão')

  // Consulta posterior: a sessão nova abre a rota autenticada e o corpo é o usuário público medido.
  const me = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: auth(verificado.accessToken) })
  assert.equal(me.statusCode, 200, resumo(me))
  assert.equal(me.json().email, 'verificar@contrato.teste')

  // Modo cookie: o token vai no HttpOnly e o corpo entrega o identificador da sessão no lugar.
  const emCookie = await app.inject({
    method: 'POST', url: '/api/v1/auth/login', remoteAddress: proximoIp(), headers: { 'x-prumo-session': 'cookie' },
    payload: { email: CONTAS.comum.email, password: CONTAS.comum.senha },
  })
  assert.equal(emCookie.statusCode, 200, resumo(emCookie))
  const corpoCookie = conferir(emCookie.json(), { tokenType: um('Cookie'), sessionId: S, expiresAt: I, usuario: USUARIO }, 'POST /api/v1/auth/login -> 200 (cookie)')
  assert.equal(corpoCookie.accessToken, undefined, 'no modo cookie o corpo não entrega token')
  assert.ok(emCookie.headers['set-cookie'], 'a sessão cookie vem no Set-Cookie')
})

test('código de acesso e recuperação de senha avisam sem entregar dado sensível', async () => {
  const antes = emails.length
  const enviado = esperar('POST /api/v1/auth/login/code -> 202', await app.inject({ method: 'POST', url: '/api/v1/auth/login/code', payload: { email: CONTAS.comum.email } }))
  assert.ok(enviado.message, 'a resposta precisa dizer o que aconteceu')
  const verificado = esperar('POST /api/v1/auth/login/code/verify -> 200', await app.inject({ method: 'POST', url: '/api/v1/auth/login/code/verify', payload: { email: CONTAS.comum.email, codigo: '123456' } }))
  assert.equal(verificado.usuario.email, CONTAS.comum.email)
  const esqueci = esperar('POST /api/v1/auth/password/forgot -> 202', await app.inject({ method: 'POST', url: '/api/v1/auth/password/forgot', payload: { email: CONTAS.comum.email } }))
  assert.ok(!JSON.stringify(esqueci).includes('123456'), 'nenhum código pode vazar no corpo')
  assert.ok(emails.length > antes, 'os e-mails de verdade saíram pelo enviador injetado')
})

test('Google: início, vínculo e sessão por ticket', async () => {
  const inicio = esperar('POST /api/v1/auth/google/start -> 200', await app.inject({ method: 'POST', url: '/api/v1/auth/google/start', payload: {} }))
  assert.ok(inicio.authorizationUrl.startsWith('https://accounts.google.com/autorizacao?state='), 'a URL precisa apontar para o provedor com state')
  const vinculo = esperar('POST /api/v1/auth/google/link -> 200', await app.inject({ method: 'POST', url: '/api/v1/auth/google/link', payload: {}, headers: auth(sessao.comum.token) }))
  assert.notEqual(vinculo.authorizationUrl, inicio.authorizationUrl, 'state é de uso único')

  const state = new URL(inicio.authorizationUrl).searchParams.get('state')
  const callback = await app.inject({ method: 'GET', url: `/api/v1/auth/google/callback?code=ficticio&state=${state}` })
  const ticket = new URL(callback.headers.location).searchParams.get('google_ticket')
  assert.ok(ticket, `callback sem ticket: ${callback.statusCode} ${JSON.stringify(callback.headers.location)}`)
  const sessão = esperar('POST /api/v1/auth/google/session -> 200', await app.inject({ method: 'POST', url: '/api/v1/auth/google/session', payload: { ticket } }))
  assert.equal(sessão.usuario.email, CONTAS.comum.email, 'o perfil fictício está vinculado à conta comum')
  const me = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: auth(sessão.accessToken) })
  assert.equal(me.statusCode, 200, resumo(me))
})

test('saúde e prontidão respondem com os campos que o balanceador lê', async () => {
  const vivo = esperar('GET /api/v1/health -> 200', await chamar('GET', '/api/v1/health'))
  assert.equal(vivo.service, 'ana-portfolio-api')
  const pronta = esperar('GET /api/v1/health/ready -> 200', await chamar('GET', '/api/v1/health/ready'))
  assert.equal(pronta.banco, 'ok')
})

test('vitrine pública: exemplos, planos e campanha; administradora é 403 na rota de conta', async () => {
  const galeria = esperar('GET /api/v1/exemplos -> 200', await chamar('GET', '/api/v1/exemplos'))
  assert.ok(galeria.length >= 1, 'a galeria precisa ter ao menos o site publicado do cenário')
  assert.ok(galeria.some((e) => e.endereco === sessao.endereco), 'o site publicado da conta aparece em exemplos')
  const vitrine = esperar('GET /api/v1/planos -> 200', await chamar('GET', '/api/v1/planos'))
  assert.ok(vitrine.every((p) => p.disponivel), 'a vitrine pública só mostra plano disponível')
  const banner = esperar('GET /api/v1/planos/campanha -> 200', await chamar('GET', '/api/v1/planos/campanha'))
  assert.equal(banner.campanha.titulo, 'Campanha medida')
  const respostaDaConta = await chamar('GET', '/api/v1/me/assinatura/campanha', undefined, sessao.comum.token)
  const daConta = esperar('GET /api/v1/me/assinatura/campanha -> 200', respostaDaConta)
  assert.deepEqual(daConta.campanha, { titulo: 'Campanha medida', mensagem: 'Corpo de resposta conferido.', cor: '#1f6feb' })
  assert.equal(respostaDaConta.headers['cache-control'], 'no-store', 'o aviso da conta não pode ser cacheado')
  const bruta = esperar('GET /api/v1/admin/comercial/campanha -> 200', await chamar('GET', '/api/v1/admin/comercial/campanha', undefined, sessao.admin.token))
  assert.equal(bruta.campanha.ativa, true, 'a rota administrativa devolve o estado bruto, com datas')
  assert.equal(bruta.campanha.exibirConta, true)

  // Negativos aplicáveis: sem sessão é 401 do error handler; sessão errada é 403 FORBIDDEN.
  const semSessao = await chamar('GET', '/api/v1/planos/campanha')
  assert.equal(semSessao.statusCode, 200, 'a rota pública de campanha continua aberta')
  const anonima = await app.inject({ method: 'GET', url: '/api/v1/me/contatos' })
  assert.equal(anonima.statusCode, 401)
  assert.equal(anonima.json().code, 'UNAUTHORIZED')
  const naoAdmin = await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/campanha', headers: auth(sessao.comum.token) })
  assert.equal(naoAdmin.statusCode, 403)
  assert.equal(naoAdmin.json().code, 'FORBIDDEN')
})

test('comercial administra planos: criação, edição e a lista refletindo as duas escritas', async () => {
  const antes = esperar('GET /api/v1/admin/comercial/planos -> 200', await chamar('GET', '/api/v1/admin/comercial/planos', undefined, sessao.admin.token))
  assert.ok(antes.some((p) => p.id === 'designer'), 'os planos semeados aparecem na administração')

  const criado = esperar('POST /api/v1/admin/comercial/planos -> 201', await app.inject({
    method: 'POST', url: '/api/v1/admin/comercial/planos', headers: auth(sessao.admin.token),
    payload: { origemId: 'essencial', nome: 'Combo Medido' },
  }))
  assert.ok(criado.valorCentavos > 0, 'o combo herdou o valor do plano de origem')
  assert.deepEqual(criado.servicosInclusos, antes.find((p) => p.id === 'essencial').servicosInclusos, 'a cópia traz os serviços da origem')
  const editado = esperar('PUT /api/v1/admin/comercial/planos/{id} -> 200', await app.inject({
    method: 'PUT', url: `/api/v1/admin/comercial/planos/${criado.id}`, headers: auth(sessao.admin.token),
    payload: { nome: 'Combo Editado', servicosInclusos: ['Identidade visual', 'Ajuste de página'] },
  }))
  assert.deepEqual(editado.servicosInclusos, ['Identidade visual', 'Ajuste de página'])

  // Consulta posterior: a lista administrativa mostra as duas escritas, com os campos medidos.
  const depois = (await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/planos', headers: auth(sessao.admin.token) })).json()
  const relido = depois.find((p) => p.id === criado.id)
  assert.ok(relido, 'plano criado aparece na lista')
  assert.equal(relido.nome, 'Combo Editado', 'a edição ficou guardada')
  assert.deepEqual(relido.servicosInclusos, ['Identidade visual', 'Ajuste de página'], 'a lista reflete a edição')
  // Medida: nenhum corpo de plano administrativo traz `vitrine` quando o plano não tem vitrine — a
  // chave é omitida, não null. Se a T-014 normalizar para null, esta assersão avisa os dois lados.
  assert.ok(!('vitrine' in criado) && !('vitrine' in relido), 'criação e leitura omitem a chave vitrine igual')

  // Negativo: validação de entrada tem código próprio, não só o 400.
  const invalido = await app.inject({ method: 'POST', url: '/api/v1/admin/comercial/planos', headers: auth(sessao.admin.token), payload: { nome: 'Sem origem' } })
  assert.equal(invalido.statusCode, 400)
  assert.equal(invalido.json().code, 'VALIDATION_ERROR')
})

test('sites da conta: resumo, galeria de exemplos e disponibilidade de endereço', async () => {
  const sites = esperar('GET /api/v1/me/sites -> 200', await chamar('GET', '/api/v1/me/sites', undefined, sessao.comum.token))
  assert.equal(sites[0].endereco, sessao.endereco, 'o site principal é o mais antigo da conta')
  assert.equal(sites[0].publicado, true)
  assert.equal(sites[0].emExemplos, true, 'conta nova começa aparecendo em exemplos')
  assert.equal(sites[0].nome, 'Site dos Contratos')
  assert.equal(sites[0].suspenso, false)

  const ocultar = esperar('PUT /api/v1/me/sites/exemplo -> 200', await app.inject({ method: 'PUT', url: '/api/v1/me/sites/exemplo', headers: auth(sessao.comum.token), payload: { mostrar: false } }))
  assert.equal(ocultar.mostrar, false)
  const depoisDeOcultar = (await app.inject({ method: 'GET', url: '/api/v1/me/sites', headers: auth(sessao.comum.token) })).json()
  assert.equal(depoisDeOcultar[0].emExemplos, false, 'a escolha ficou guardada')
  const galeria = (await app.inject({ method: 'GET', url: '/api/v1/exemplos' })).json()
  assert.ok(!galeria.some((e) => e.endereco === sessao.endereco), 'a galeria refletiu a ocultação')

  const mostrar = await app.inject({ method: 'PUT', url: '/api/v1/me/sites/exemplo', headers: auth(sessao.comum.token), payload: { mostrar: true } })
  assert.equal(mostrar.statusCode, 200, resumo(mostrar))
  assert.ok((await app.inject({ method: 'GET', url: '/api/v1/exemplos' })).json().some((e) => e.endereco === sessao.endereco), 'voltar a aparecer funciona')

  const disponivel = esperar('GET /api/v1/me/sites/endereco/disponibilidade -> 200', await app.inject({
    method: 'GET', url: `/api/v1/me/sites/endereco/disponibilidade?desejado=${encodeURIComponent('endereco-medido')}`, headers: auth(sessao.comum.token),
  }))
  assert.equal(disponivel.endereco, 'endereco-medido')
  assert.equal(disponivel.disponivel, true)
  assert.equal(disponivel.problema, null)
  const reservado = await app.inject({ method: 'GET', url: '/api/v1/me/sites/endereco/disponibilidade?desejado=admin', headers: auth(sessao.comum.token) })
  assert.equal(reservado.statusCode, 200)
  assert.equal(reservado.json().disponivel, false)
  assert.ok(reservado.json().problema, 'palavra reservada precisa de explicação')

  // Negativo: corpo fora do contrato é VALIDATION_ERROR com details.
  const semCampo = await app.inject({ method: 'PUT', url: '/api/v1/me/sites/exemplo', headers: auth(sessao.comum.token), payload: {} })
  assert.equal(semCampo.statusCode, 400)
  assert.equal(semCampo.json().code, 'VALIDATION_ERROR')
})

test('desempenho: o resumo da conta vem com coleções medidas e o agregado administrativo tem sites', async () => {
  const meu = esperar('GET /api/v1/me/desempenho -> 200', await app.inject({
    method: 'GET', url: `/api/v1/me/desempenho?endereco=${sessao.endereco}&dias=7`, headers: auth(sessao.comum.token),
  }))
  assert.equal(meu.acessos, 1)
  assert.equal(meu.visitantes, 1)
  assert.equal(meu.pedidos, 1)
  assert.equal(meu.contatosWhatsapp, 2)
  assert.equal(meu.tempoMedioMs, 25000, 'a permanência medida entra na média')
  assert.equal(meu.registros[0].detalhe.totalCentavos, 4200, 'o pedido guarda o total encaminhado')
  assert.equal(meu.publicado, true)
  assert.equal(meu.temPedidos, true)
  assert.ok(meu.monitorados.some((c) => c.id === 'contrato-botao'), 'o catálogo de componentes monitoráveis aparece')
  assert.deepEqual(meu.origens.map((o) => o.rotulo), ['Busca'])

  const agregado = esperar('GET /api/v1/admin/desempenho -> 200', await app.inject({
    method: 'GET', url: '/api/v1/admin/desempenho?dias=7', headers: auth(sessao.admin.token),
  }))
  assert.equal(agregado.totalSites, agregado.sites.length)
  assert.ok(agregado.publicados >= 1)
  assert.ok(!('monitorados' in agregado), 'o agregado não lista componentes: é leitura da plataforma inteira')

  // Negativo: desempenho é do site da própria conta.
  const estrangeiro = await app.inject({ method: 'GET', url: '/api/v1/me/desempenho?endereco=ana&dias=7', headers: auth(sessao.comum.token) })
  assert.ok([403, 404].includes(estrangeiro.statusCode), `site de outra conta não pode ser lido: ${estrangeiro.statusCode}`)
  assert.ok(estrangeiro.json().code)
})

test('serviços: criação, duplicata, plano sem o serviço, resposta da administração e cancelamento', async () => {
  const criada = esperar('POST /api/v1/me/servicos -> 201', await app.inject({
    method: 'POST', url: '/api/v1/me/servicos', headers: auth(sessao.designer.token), payload: { tipo: 'design', descricao: DESCRICAO_SERVICO },
  }))
  sessao.servicoId = criada.id
  assert.equal(criada.status, 'solicitado')
  assert.equal(criada.endereco, (await app.inject({ method: 'GET', url: '/api/v1/me/sites', headers: auth(sessao.designer.token) })).json()[0].endereco)

  const duplicata = await app.inject({ method: 'POST', url: '/api/v1/me/servicos', headers: auth(sessao.designer.token), payload: { tipo: 'design', descricao: DESCRICAO_SERVICO } })
  assert.equal(duplicata.statusCode, 409)
  assert.equal(duplicata.json().code, 'SOLICITACAO_ABERTA')

  const semPlano = await app.inject({ method: 'POST', url: '/api/v1/me/servicos', headers: auth(sessao.comum.token), payload: { tipo: 'design', descricao: DESCRICAO_SERVICO } })
  assert.equal(semPlano.statusCode, 403)
  assert.equal(semPlano.json().code, 'SERVICO_NAO_INCLUSO')

  const painel = esperar('GET /api/v1/me/servicos -> 200', await chamar('GET', '/api/v1/me/servicos', undefined, sessao.designer.token))
  assert.equal(painel.designDisponivel, true, 'o plano designer inclui design')
  assert.equal(painel.manutencaoDisponivel, false)
  assert.ok(painel.solicitacoes.some((s) => s.id === criada.id), 'a solicitação criada aparece na leitura da conta')

  const respondida = esperar('PUT /api/v1/admin/comercial/servicos/{id} -> 200', await app.inject({
    method: 'PUT', url: `/api/v1/admin/comercial/servicos/${criada.id}`, headers: auth(sessao.admin.token), payload: { resposta: 'Recebido, começamos hoje.' },
  }))
  assert.equal(respondida.respondidaPor, sessao.admin.id, 'a resposta é atribuída a quem respondeu')

  const cancelada = esperar('POST /api/v1/me/servicos/{id}/cancelar -> 200', await app.inject({ method: 'POST', url: `/api/v1/me/servicos/${criada.id}/cancelar`, headers: auth(sessao.designer.token) }))
  assert.equal(cancelada.status, 'cancelado')
  assert.equal(cancelada.resposta, 'Recebido, começamos hoje.', 'cancelar não apaga a resposta dada')

  // Consulta posterior: a lista reflete o cancelamento.
  const relida = (await app.inject({ method: 'GET', url: '/api/v1/me/servicos', headers: auth(sessao.designer.token) })).json()
  assert.equal(relida.solicitacoes.find((s) => s.id === criada.id).status, 'cancelado')

  const inexistente = await app.inject({ method: 'PUT', url: `/api/v1/admin/comercial/servicos/${randomUUID()}`, headers: auth(sessao.admin.token), payload: { resposta: 'Nada a ver.' } })
  assert.equal(inexistente.statusCode, 404)
  assert.equal(inexistente.json().code, 'SOLICITACAO_NAO_ENCONTRADA')
})

test('autorizações: conceder, duplicata ativa, listar e revogar ficam na leitura', async () => {
  const concedida = esperar('POST /api/v1/me/autorizacoes -> 201', await app.inject({
    method: 'POST', url: '/api/v1/me/autorizacoes', headers: auth(sessao.comum.token), payload: { prazoEm: new Date(Date.now() + 14 * DIA_MS).toISOString() },
  }))
  assert.equal(concedida.concedidaPor, sessao.comum.id)
  assert.equal(concedida.endereco, sessao.endereco)

  const duplicata = await app.inject({ method: 'POST', url: '/api/v1/me/autorizacoes', headers: auth(sessao.comum.token), payload: { prazoEm: new Date(Date.now() + 3 * DIA_MS).toISOString() } })
  assert.equal(duplicata.statusCode, 409)
  assert.equal(duplicata.json().code, 'AUTORIZACAO_JA_ATIVA')

  const passado = await app.inject({ method: 'POST', url: '/api/v1/me/autorizacoes', headers: auth(sessao.comum.token), payload: { prazoEm: new Date(Date.now() - DIA_MS).toISOString() } })
  assert.equal(passado.statusCode, 400)
  assert.equal(passado.json().code, 'PRAZO_INVALIDO')

  const minhas = esperar('GET /api/v1/me/autorizacoes -> 200', await chamar('GET', '/api/v1/me/autorizacoes', undefined, sessao.comum.token))
  assert.ok(minhas.some((a) => a.id === concedida.id))

  const revogada = esperar('POST /api/v1/me/autorizacoes/{id}/revogar -> 200', await app.inject({ method: 'POST', url: `/api/v1/me/autorizacoes/${concedida.id}/revogar`, headers: auth(sessao.comum.token) }))
  assert.equal(revogada.revogadaPor, sessao.comum.id)

  // Consulta posterior: a revogação fica registrada como histórico na mesma leitura.
  const historico = await app.inject({ method: 'GET', url: '/api/v1/me/autorizacoes', headers: auth(sessao.comum.token) })
  assert.equal(historico.statusCode, 200)
  const relida = conferir(historico.json(), lista(ou(AUTORIZACAO, AUTORIZACAO_REVOGADA)), 'GET /api/v1/me/autorizacoes (depois de revogar)')
  assert.ok(relida.find((a) => a.id === concedida.id).revogadaEm, 'a autorização revogada continua visível com revogadaEm')
})

test('contatos do site: o visitante escreve, a dona lê, marca como lida e a leitura confirma', async () => {
  const enviado = esperar('POST /api/v1/sites/{endereco}/contato -> 202', await app.inject({
    method: 'POST', url: `/api/v1/sites/${sessao.endereco}/contato`, remoteAddress: proximoIp(),
    payload: { nome: 'Visitante Dois', email: 'visitante2@contrato.teste', mensagem: 'Segunda mensagem do cenário de contratos.' },
  }))
  assert.ok(enviado.message.includes('contato'), 'o aviso confirma o envio para quem escreveu')

  const paginados = esperar('GET /api/v1/me/contatos -> 200', await app.inject({ method: 'GET', url: `/api/v1/me/contatos?endereco=${sessao.endereco}`, headers: auth(sessao.comum.token) }))
  assert.equal(paginados.total, 2)
  assert.equal(paginados.limite, 20)
  assert.equal(paginados.deslocamento, 0)
  assert.ok(paginados.itens.some((c) => c.email === 'visitante2@contrato.teste'), 'a mensagem nova está na lista')

  const lida = esperar('PATCH /api/v1/me/contatos/{id} -> 200', await app.inject({ method: 'PATCH', url: `/api/v1/me/contatos/${sessao.contatoId}`, headers: auth(sessao.comum.token), payload: { lida: true } }))
  assert.equal(lida.lida, true)
  assert.ok(lida.lidaEm, 'marcar como lida registra a data')

  const relidos = (await app.inject({ method: 'GET', url: `/api/v1/me/contatos?endereco=${sessao.endereco}`, headers: auth(sessao.comum.token) })).json()
  assert.equal(relidos.itens.find((c) => c.id === sessao.contatoId).lida, true, 'a marcação ficou guardada')

  const inexistente = await app.inject({ method: 'PATCH', url: `/api/v1/me/contatos/${randomUUID()}`, headers: auth(sessao.comum.token), payload: { lida: true } })
  assert.equal(inexistente.statusCode, 404)
  assert.equal(inexistente.json().code, 'CONTATO_NAO_ENCONTRADO')
})

test('assistente: a cota do editor é lida pela conta e exige sessão', async () => {
  const cota = esperar('GET /api/v1/editor/geracao-ia -> 200', await chamar('GET', '/api/v1/editor/geracao-ia', undefined, sessao.comum.token))
  assert.equal(cota.disponivel, false, 'plano gratuito não tem geração de IA')
  assert.equal(cota.restantes, 0)
  const anonima = await app.inject({ method: 'GET', url: '/api/v1/editor/geracao-ia' })
  assert.equal(anonima.statusCode, 401)
  assert.equal(anonima.json().code, 'UNAUTHORIZED')
})

test('salvar conteúdo com revisão antiga devolve 409 CONFLITO_REVISAO', async () => {
  const atual = (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(sessao.comum.token) })).json()
  const conteudo = { ...atual.conteudo, website: { ...atual.conteudo.website, nome: 'Renomeado no Contrato' } }
  const salvar = (revisao) => app.inject({
    method: 'PUT', url: `/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, headers: auth(sessao.comum.token),
    payload: { revisaoEsperada: revisao, conteudo, publicado: false },
  })
  const salvo = await salvar(atual.revisao)
  assert.equal(salvo.statusCode, 200, resumo(salvo))
  assert.equal(salvo.json().revisao, atual.revisao + 1, 'salvar com a revisão certa incrementa a revisão')

  // A mesma escrita, agora com a revisão que já foi superada: é o conflito que o editor trata.
  const conflito = await salvar(atual.revisao)
  assert.equal(conflito.statusCode, 409, resumo(conflito))
  assert.equal(conflito.json().code, 'CONFLITO_REVISAO')
  const relido = (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(sessao.comum.token) })).json()
  assert.equal(relido.revisao, atual.revisao + 1, 'a escrita recusada não mudou nada')
  assert.equal(relido.conteudo.website.nome, 'Renomeado no Contrato', 'ficou o que a escrita aceita gravou')
})

test('remover conta devolve a data da exclusão definitiva e a conta sai da lista padrão', async () => {
  const removida = esperar('POST /api/v1/admin/usuarios/{id}/remover -> 200', await app.inject({
    method: 'POST', url: `/api/v1/admin/usuarios/${sessao.removivel.id}/remover`, headers: auth(sessao.admin.token),
    payload: { justificativa: 'Pedido de encerramento da conta.', confirmacaoDoEmail: CONTAS.removivel.email },
  }))
  const prazo = new Date(removida.exclusaoDefinitivaApos)
  assert.ok(prazo.getTime() > Date.now() + 80 * DIA_MS, 'a exclusão definitiva fica a ~90 dias')

  // Consulta posterior: removida só aparece com o filtro próprio, e a conta some da lista padrão.
  const filtro = await app.inject({ method: 'GET', url: '/api/v1/admin/usuarios?statusDaConta=removido', headers: auth(sessao.admin.token) })
  assert.equal(filtro.statusCode, 200, resumo(filtro))
  assert.ok(filtro.json().itens.some((u) => u.email === CONTAS.removivel.email), 'a conta removida está no filtro removido')
  const padrao = await app.inject({ method: 'GET', url: '/api/v1/admin/usuarios', headers: auth(sessao.admin.token) })
  assert.ok(!padrao.json().itens.some((u) => u.email === CONTAS.removivel.email), 'lista padrão não mostra conta removida')
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', remoteAddress: proximoIp(), payload: { email: CONTAS.removivel.email, password: CONTAS.removivel.senha } })
  assert.notEqual(entrada.statusCode, 200, 'conta removida não entra mais')
  assert.equal(entrada.json().code, 'CREDENCIAIS_INVALIDAS')

  // Negativo: remover sem confirmar o e-mail certo é recusado com código próprio.
  const semConfirmar = await app.inject({ method: 'POST', url: `/api/v1/admin/usuarios/${sessao.comum.id}/remover`, headers: auth(sessao.admin.token), payload: { justificativa: 'Teste de recusa.', confirmacaoDoEmail: 'errado@contrato.teste' } })
  assert.equal(semConfirmar.statusCode, 400)
  assert.equal(semConfirmar.json().code, 'CONFIRMACAO_INVALIDA')
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(sessao.comum.token) })).statusCode, 200, 'nada mudou na conta alvo')
})

test('MFA administrativo: sem o segundo fator não há sessão, com ele a sessão volta a funcionar', async () => {
  // Por último: ligar o MFA encerra as sessões administrativas abertas no cenário.
  process.env.AUTH_MFA_ADMIN_SEGREDOS = JSON.stringify({ [sessao.admin.id]: SEGREDO_MFA })
  process.env.AUTH_MFA_ADMIN_OBRIGATORIA = 'true'

  const desafio = await app.inject({ method: 'POST', url: '/api/v1/auth/login', remoteAddress: proximoIp(), payload: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } })
  assert.equal(desafio.statusCode, 202, resumo(desafio))
  const { desafio: codigo } = conferir(desafio.json(), { mfaPendente: um(true), desafio: S, email: S, expiresAt: I }, 'POST /api/v1/auth/login -> 202 (MFA pendente)')
  assert.equal(desafio.json().accessToken, undefined, 'o desafio não entrega sessão antes do segundo fator')

  const passo = Math.floor(Date.now() / 30000)
  const confirmada = await app.inject({
    method: 'POST', url: '/api/v1/auth/mfa/verify',
    payload: { desafio: codigo, codigo: codigoTotp(segredoMfaAdmin(sessao.admin.id), passo) },
  })
  const sessaoMfa = esperar('POST /api/v1/auth/mfa/verify -> 200', confirmada)
  assert.equal(sessaoMfa.usuario.papel, 'administradora')
  const me = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: auth(sessaoMfa.accessToken) })
  assert.equal(me.statusCode, 200, resumo(me))
  assert.equal(me.json().papel, 'administradora')
})
