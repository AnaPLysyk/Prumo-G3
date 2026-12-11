import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '5'

const { buildApp } = await import('../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { AutenticacaoService } = await import('../../../../../backend/plataforma/autenticacao/servico-autenticacao.ts')
const { conferirSenha } = await import('../../../../../backend/plataforma/autenticacao/servico-autenticacao.ts')

const repositorio = new RepositorioPlataformaEmMemoria()
const emailsEnviados = []
let app
let tokenAdmin
let tokenA
let tokenB
let numeroIpCadastro = 0

const login = (email, password) =>
  app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email, password } })

const criarContaConfirmada = async ({ nome, email, password }) => {
  const remoteAddress = `198.51.100.${++numeroIpCadastro}`
  const solicitacao = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    remoteAddress,
    payload: { nome, email, password },
  })
  assert.equal(solicitacao.statusCode, 202)
  const confirmacao = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register/verify',
    payload: { email, codigo: '123456' },
  })
  assert.equal(confirmacao.statusCode, 200, confirmacao.body)
  return confirmacao.json()
}

before(async () => {
  app = await buildApp({
    // Este teste não trata de planos: publicar fica livre.
    publicacaoSemAssinatura: true,
    repositorioPlataforma: repositorio,
    autenticacao: {
      enviadorEmail: {
        estaConfigurado: () => true,
        enviar: async (email) => emailsEnviados.push(email),
      },
      gerarCodigo: () => '123456',
    },
  })
  await app.ready()

  for (const usuario of [
    { nome: 'Usuário A', email: 'a@teste.local', password: 'senha-segura-a' },
    { nome: 'Usuário B', email: 'b@teste.local', password: 'senha-segura-b' },
  ]) {
    await criarContaConfirmada(usuario)
  }

  tokenAdmin = (await login('admin@teste.local', 'senha-forte-da-admin-local')).json().accessToken
  tokenA = (await login('a@teste.local', 'senha-segura-a')).json().accessToken
  tokenB = (await login('b@teste.local', 'senha-segura-b')).json().accessToken
})

after(async () => app.close())

const auth = (token) => ({ authorization: `Bearer ${token}` })

test('visitante acessa o portfólio publicado da administradora sem login', async () => {
  const resposta = await app.inject({ method: 'GET', url: '/api/v1/sites/ana' })
  assert.equal(resposta.statusCode, 200)
  assert.equal(resposta.json().publicado, true)
})

test('conta comum nasce vazia e não herda informações da administradora', async () => {
  const resposta = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })
  assert.equal(resposta.statusCode, 200)
  assert.equal(resposta.json().emExemplos, true)

  const conteudo = resposta.json().conteudo
  assert.deepEqual(conteudo.profile, {
    name: '', area: '', role: '', level: '', company: '', cep: '', address: '',
    location: '', email: '', whatsapp: '', github: '', linkedin: '',
  })
  assert.deepEqual(conteudo.competencies, [])
  assert.deepEqual(conteudo.projects, [])
  assert.deepEqual(conteudo.experience, [])
  assert.deepEqual(conteudo.education, [])
  assert.deepEqual(conteudo.highlights, [])
  assert.equal(conteudo.assistant.enabled, true)
  assert.equal(conteudo.assistant.identity.visible, false)
  assert.equal(conteudo.website.tipo, 'branco')
  assert.deepEqual(conteudo.website.paginas[0].secoes, [])
  assert.equal(conteudo.website.aparencia.tipoDeFundo, 'solido')
  assert.equal(conteudo.prototypeState, undefined)
  assert.doesNotMatch(JSON.stringify(conteudo), /Ana Paula|AnaPLysyk|lysykana|Testing Company/)
})

test('salvar rascunho em endereço que não é da conta devolve 404, não 500', async () => {
  const inicial = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })
  const alheio = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenA) })
  for (const endereco of [alheio.json().endereco, 'endereco-que-nao-existe']) {
    const resposta = await app.inject({
      method: 'PUT',
      url: `/api/v1/me/sites/rascunho?endereco=${endereco}`,
      headers: auth(tokenB),
      payload: { revisaoEsperada: inicial.json().revisao, conteudo: inicial.json().conteudo, publicado: false },
    })
    assert.equal(resposta.statusCode, 404, resposta.body)
    assert.equal(resposta.json().code, 'PORTFOLIO_NAO_ENCONTRADO')
  }
})

test('documento de site genérico é validado, salvo e publicado sem alterar o site legado', async () => {
  const inicial = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })
  const website = structuredClone(inicial.json().conteudo.website)
  website.nome = 'Loja demonstrativa'
  website.tipo = 'loja'
  website.segmento = 'moda'
  website.paginas[0].secoes = [{
    id: 'secao-inicial',
    titulo: 'Coleção',
    visivel: true,
    componentes: [{
      id: 'titulo-loja',
      tipo: 'titulo',
      titulo: 'Nova coleção',
      texto: '',
      link: '',
      midia: '',
      itens: [],
      preco: '',
    }],
  }]

  // Fixture de assinatura de container: verifica contrato e persistencia, nao decodificacao.
  const videoLocal = 'data:video/webm;base64,' + Buffer.from([0x1a,0x45,0xdf,0xa3,1,2,3,4]).toString('base64')
  website.paginas[0].secoes[0].componentes.push({
    id: 'vitrine-video', tipo: 'cena-3d', titulo: '', texto: '', link: '', midia: '', itens: [], preco: '',
    cena3d: {passarela:{movimento:'rolagem',video:{url:videoLocal,inicio:0,fim:5,recorte:'verde',escala:115,x:0,y:0,profundidade:35,fundoTransparente:true}}}
  })

  const salvo = await app.inject({
    method: 'PUT',
    url: '/api/v1/me/sites/rascunho',
    headers: auth(tokenB),
    payload: {
      revisaoEsperada: inicial.json().revisao,
      conteudo: { ...inicial.json().conteudo, website },
      publicado: true,
    },
  })
  assert.equal(salvo.statusCode, 200, salvo.body)
  assert.equal(salvo.json().conteudo.website.tipo, 'loja')

  const publicado = await app.inject({ method: 'GET', url: `/api/v1/sites/${inicial.json().endereco}` })
  assert.equal(publicado.statusCode, 200)
  assert.deepEqual(publicado.json().conteudo.website, website)
  const ana = await app.inject({ method: 'GET', url: '/api/v1/sites/ana' })
  assert.equal(ana.statusCode, 200)
  assert.equal(ana.json().conteudo.website, undefined)

  // O HTML entregue a rastreadores já traz a identidade do site, sem metadados da Ana.
  const html = await app.inject({ method: 'GET', url: `/p/${inicial.json().endereco}` })
  assert.equal(html.statusCode, 200)
  assert.match(html.body, /<title>Loja demonstrativa<\/title>/)
  assert.match(html.body, new RegExp(`<link rel="canonical" href="[^"]+/${inicial.json().endereco}"`))
  assert.doesNotMatch(html.body, /Ana Paula|ana-portifolio-0ie8|portfolio-social/)

  const restaurado = await app.inject({
    method: 'PUT',
    url: '/api/v1/me/sites/rascunho',
    headers: auth(tokenB),
    payload: {
      revisaoEsperada: salvo.json().revisao,
      conteudo: inicial.json().conteudo,
      publicado: inicial.json().publicado,
    },
  })
  assert.equal(restaurado.statusCode, 200, restaurado.body)
  // Salvar só o rascunho não tira o site do ar; para isso existe a ação própria.
  const retirado = await app.inject({
    method: 'POST', url: '/api/v1/me/sites/despublicar', headers: auth(tokenB),
    payload: { revisaoEsperada: restaurado.json().revisao },
  })
  assert.equal(retirado.statusCode, 200, retirado.body)
  assert.equal(retirado.json().publicado, false)
})

test('login inválido não emite token', async () => {
  const resposta = await login('a@teste.local', 'senha-errada')
  assert.equal(resposta.statusCode, 401)
  assert.equal(resposta.json().accessToken, undefined)
})

test('usuários editam e publicam apenas o próprio portfólio', async () => {
  const portfolioA = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenA) })
  const portfolioB = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })
  assert.equal(portfolioA.statusCode, 200)
  assert.equal(portfolioB.statusCode, 200)
  assert.notEqual(portfolioA.json().usuarioId, portfolioB.json().usuarioId)

  const originalB = portfolioB.json()
  const conteudoA = structuredClone(portfolioA.json().conteudo)
  conteudoA.profile.name = 'Nome publicado pelo usuário A'
  const salvamento = await app.inject({
    method: 'PUT',
    url: '/api/v1/me/sites/rascunho',
    headers: auth(tokenA),
    payload: {
      revisaoEsperada: portfolioA.json().revisao,
      conteudo: conteudoA,
      publicado: true,
      usuarioId: originalB.usuarioId,
    },
  })
  assert.equal(salvamento.statusCode, 200)
  assert.equal(salvamento.json().usuarioId, portfolioA.json().usuarioId)

  const publicadoA = await app.inject({
    method: 'GET',
    url: `/api/v1/sites/${portfolioA.json().endereco}`,
  })
  assert.equal(publicadoA.statusCode, 200)
  assert.equal(publicadoA.json().conteudo.profile.name, 'Nome publicado pelo usuário A')

  const depoisB = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })
  assert.deepEqual(depoisB.json(), originalB)
})

test('visitante não acessa portfólio ainda não publicado', async () => {
  const portfolioB = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })
  const resposta = await app.inject({
    method: 'GET',
    url: `/api/v1/sites/${portfolioB.json().endereco}`,
  })
  assert.equal(resposta.statusCode, 404)
})

test('assistente migra conhecimentos, executa fluxos e publica somente o snapshot liberado', async () => {
  const portfolioA = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenA) })
  const conteudo = structuredClone(portfolioA.json().conteudo)
  delete conteudo.assistant.flows
  conteudo.profile.name = 'Usuário A'
  conteudo.profile.email = 'a@teste.local'
  conteudo.prototypeState = {
    ...(conteudo.prototypeState ?? {}),
    ana_portfolio_ai_contexts_v1: JSON.stringify([{
      id: 'contexto-local',
      title: 'Conhecimento local preservado',
      category: 'Migração',
      keywords: ['local'],
      content: 'Este conhecimento precisa virar fluxo sem ser perdido.',
      enabled: true,
    }]),
  }
  const portfolioSalvo = await app.inject({
    method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(tokenA),
    payload: { revisaoEsperada: portfolioA.json().revisao, conteudo, publicado: true },
  })
  assert.equal(portfolioSalvo.statusCode, 200)

  const rascunho = await app.inject({ method: 'GET', url: '/api/v1/me/assistant', headers: auth(tokenA) })
  assert.equal(rascunho.statusCode, 200)
  assert.equal(rascunho.json().rascunho.flows.some((fluxo) => fluxo.id === 'fluxo-contexto-local'), true)
  assert.equal(rascunho.json().rascunho.flows.every((fluxo) =>
    fluxo.blocks.every((bloco) => ['pergunta', 'resposta', 'condicao', 'ligacao'].includes(bloco.type)),
  ), true)

  const conversasGeradas = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/gerar-fluxos', headers: auth(tokenA),
    payload: { revisaoEsperada: portfolioSalvo.json().revisao },
  })
  assert.equal(conversasGeradas.statusCode, 200)
  assert.equal(conversasGeradas.json().adicionados, 2)
  assert.equal(conversasGeradas.json().rascunho.flows.some((fluxo) => fluxo.id === 'fluxo-contexto-local'), true)
  assert.equal(conversasGeradas.json().rascunho.flows.some((fluxo) => fluxo.id === 'fluxo-perfil'), true)
  assert.equal(conversasGeradas.json().rascunho.flows.some((fluxo) => fluxo.id === 'fluxo-contato'), true)

  const configuracao = {
    revisaoEsperada: conversasGeradas.json().revisao,
    enabled: true,
    usePortfolioKnowledge: false,
    identidade: {
      name: 'Assistente A',
      avatarUrl: '',
      welcomeMessage: 'Olá, sou o assistente virtual do usuário A.',
      tone: 'profissional',
      suggestions: ['Qual é o assunto alfa?'],
      unknownMessage: 'Não encontrei esse assunto no portfólio A.',
      visible: true,
    },
    conhecimentos: [{
      id: 'assunto-alfa',
      title: 'Assunto alfa',
      category: 'projeto',
      keywords: ['alfa'],
      questions: ['O que é o assunto alfa?'],
      variations: ['Explique alpha'],
      synonyms: ['alpha'],
      references: ['Projeto Alfa'],
      content: 'Resposta pública exclusiva do portfólio A.',
      enabled: true,
    }],
    fluxos: [
      {
        id: 'fluxo-principal', name: 'Fluxo principal', enabled: true,
        blocks: [
          { id: 'pergunta-alfa', type: 'pergunta', title: 'Assunto alfa', content: '', x: 20, y: 20, questions: ['O que é o assunto alfa?', 'Explique alpha', 'Me fale sobre alfa'], minMatch: 55 },
          { id: 'resposta-alfa', type: 'resposta', title: 'Resposta alfa', content: 'Resposta pública exclusiva do portfólio A.', x: 220, y: 20, questions: [], minMatch: 70 },
          { id: 'ligacao-contato', type: 'ligacao', title: 'Encaminhar contato', content: '', x: 420, y: 20, questions: [], minMatch: 70, targetFlowId: 'fluxo-contato' },
        ],
        connections: [
          { id: 'alfa-resposta', from: 'pergunta-alfa', to: 'resposta-alfa', condition: 'proximo' },
          { id: 'alfa-contato', from: 'resposta-alfa', to: 'ligacao-contato', condition: 'proximo' },
        ],
      },
      {
        id: 'fluxo-contato', name: 'Contato', enabled: true,
        blocks: [
          { id: 'pergunta-contato', type: 'pergunta', title: 'Como entrar em contato', content: '', x: 20, y: 220, questions: ['Qual é o contato?', 'Como falar com você?'], minMatch: 55 },
          { id: 'resposta-contato', type: 'resposta', title: 'E-mail público', content: 'E-mail público do portfólio A.', x: 220, y: 220, questions: [], minMatch: 70 },
        ],
        connections: [{ id: 'contato-resposta', from: 'pergunta-contato', to: 'resposta-contato', condition: 'proximo' }],
      },
      {
        id: 'fluxo-condicao', name: 'Condição', enabled: true,
        blocks: [
          { id: 'pergunta-condicao', type: 'pergunta', title: 'Quer continuar', content: '', x: 20, y: 420, questions: ['Quer continuar?'], minMatch: 70 },
          { id: 'condicao', type: 'condicao', title: 'Confirmação de continuidade', content: 'Quer continuar', x: 220, y: 420, questions: [], minMatch: 80 },
          { id: 'resposta-sim', type: 'resposta', title: 'Continuar', content: 'A continuidade do fluxo foi executada.', x: 420, y: 340, questions: [], minMatch: 70 },
          { id: 'resposta-nao', type: 'resposta', title: 'Encerrar', content: 'O fluxo foi encerrado.', x: 420, y: 500, questions: [], minMatch: 70 },
        ],
        connections: [
          { id: 'pergunta-confirmacao', from: 'pergunta-condicao', to: 'condicao', condition: 'proximo' },
          { id: 'confirmacao-sim', from: 'condicao', to: 'resposta-sim', condition: 'sim' },
          { id: 'confirmacao-nao', from: 'condicao', to: 'resposta-nao', condition: 'nao' },
        ],
      },
    ],
    testes: [{ id: 'teste-alfa', question: 'Pode explicar o assunto alfaa?', expectedContains: 'exclusiva' }],
  }

  const conhecimentoDeExemplo = (n) => ({ id: `c${n}`, title: `Assunto ${n}`, category: 'geral', keywords: ['k'], content: 'x', enabled: true, questions: [], variations: [], synonyms: [], references: [] })
  const excesso = await app.inject({
    method: 'PUT', url: '/api/v1/me/assistant', headers: auth(tokenA),
    payload: { ...configuracao, conhecimentos: Array.from({ length: 101 }, (_, n) => conhecimentoDeExemplo(n)) },
  })
  assert.equal(excesso.statusCode, 400, 'mais conhecimentos do que o site aceita é recusado já no assistente')

  const salvo = await app.inject({
    method: 'PUT', url: '/api/v1/me/assistant', headers: auth(tokenA), payload: configuracao,
  })
  assert.equal(salvo.statusCode, 200)

  const persistido = await app.inject({ method: 'GET', url: '/api/v1/me/assistant', headers: auth(tokenA) })
  assert.equal(persistido.json().rascunho.enabled, true)
  assert.equal(persistido.json().rascunho.usePortfolioKnowledge, false)
  assert.equal(persistido.json().rascunho.flows.length, 3)

  const laboratorio = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/lab/message', headers: auth(tokenA),
    payload: { message: 'Pode explicar o assunto alfaa?' },
  })
  assert.equal(laboratorio.statusCode, 200)
  assert.match(laboratorio.json().reply, /exclusiva/)
  assert.match(laboratorio.json().reply, /E-mail público/)
  assert.equal(laboratorio.json().flowId, 'fluxo-contato')
  assert.equal(laboratorio.json().blockId, 'resposta-contato')
  assert.equal(laboratorio.json().matchScore >= 55 && laboratorio.json().matchScore <= 100, true)
  assert.deepEqual(laboratorio.json().path, ['Assunto alfa', 'Resposta alfa', 'Encaminhar contato', 'Como entrar em contato', 'E-mail público'])

  const condicaoSim = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/lab/message', headers: auth(tokenA),
    payload: { message: 'sim', recentBlockId: 'condicao', flowId: 'fluxo-condicao' },
  })
  assert.equal(condicaoSim.json().reply, 'A continuidade do fluxo foi executada.')
  const condicaoInicial = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/lab/message', headers: auth(tokenA),
    payload: { message: 'Quer continuar?', flowId: 'fluxo-condicao' },
  })
  assert.equal(condicaoInicial.json().reply, 'A continuidade do fluxo foi executada.')
  const condicaoNao = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/lab/message', headers: auth(tokenA),
    payload: { message: 'não', recentBlockId: 'condicao', flowId: 'fluxo-condicao' },
  })
  assert.equal(condicaoNao.json().reply, 'O fluxo foi encerrado.')

  const escopoDoFluxo = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/lab/message', headers: auth(tokenA),
    payload: { message: 'Qual é o contato?', flowId: 'fluxo-principal' },
  })
  assert.equal(escopoDoFluxo.json().fallbackReason, 'correspondencia_insuficiente')

  const portfolioPublicoAntes = await app.inject({
    method: 'GET', url: `/api/v1/sites/${portfolioSalvo.json().endereco}`,
  })
  assert.equal(portfolioPublicoAntes.json().conteudo.assistant.identity, undefined)
  assert.equal(portfolioPublicoAntes.json().conteudo.assistant.testCases, undefined)
  assert.equal(portfolioPublicoAntes.json().conteudo.prototypeState.ana_portfolio_ai_contexts_v1, undefined)

  const antesDaPublicacao = await app.inject({
    method: 'POST', url: `/api/v1/sites/${portfolioSalvo.json().endereco}/assistant/messages`,
    payload: { message: 'Fale do assunto alfa' },
  })
  assert.equal(antesDaPublicacao.statusCode, 200)
  assert.equal(antesDaPublicacao.json().fallbackReason, 'assistente_nao_publicado')

  const testes = await app.inject({ method: 'POST', url: '/api/v1/me/assistant/lab/tests', headers: auth(tokenA) })
  assert.equal(testes.statusCode, 200)
  assert.equal(testes.json().passou, 1)
  assert.equal(testes.json().falhou, 0)

  const publicado = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/publish', headers: auth(tokenA),
    payload: { revisaoEsperada: salvo.json().revisao },
  })
  assert.equal(publicado.statusCode, 200)

  const conversaPublica = await app.inject({
    method: 'POST', url: `/api/v1/sites/${portfolioSalvo.json().endereco}/assistant/messages`,
    payload: { message: 'Fale do assunto alfa' },
  })
  assert.equal(conversaPublica.statusCode, 200)
  assert.match(conversaPublica.json().reply, /exclusiva/)
  assert.match(conversaPublica.json().reply, /E-mail público/)

  const conhecimentoBloqueado = await app.inject({
    method: 'POST', url: `/api/v1/sites/${portfolioSalvo.json().endereco}/assistant/messages`,
    payload: { message: 'Qual é a experiência profissional?' },
  })
  assert.equal(conhecimentoBloqueado.json().fallbackReason, 'correspondencia_insuficiente')
  assert.equal(conhecimentoBloqueado.json().reply, 'Não encontrei esse assunto no portfólio A.')

  const liberarConhecimento = await app.inject({
    method: 'PUT', url: '/api/v1/me/assistant', headers: auth(tokenA),
    payload: { ...configuracao, revisaoEsperada: publicado.json().revisao, usePortfolioKnowledge: true },
  })
  assert.equal(liberarConhecimento.statusCode, 200)
  const republicado = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/publish', headers: auth(tokenA),
    payload: { revisaoEsperada: liberarConhecimento.json().revisao },
  })
  assert.equal(republicado.statusCode, 200)
  const conhecimentoLiberado = await app.inject({
    method: 'POST', url: `/api/v1/sites/${portfolioSalvo.json().endereco}/assistant/messages`,
    payload: { message: 'Qual é a experiência profissional?' },
  })
  assert.equal(conhecimentoLiberado.json().contextId, 'portfolio-experiencia')

  const portfolioComProjetos = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenA) })
  const conteudoComProjetos = structuredClone(portfolioComProjetos.json().conteudo)
  conteudoComProjetos.projects.push(
    {
      id: 'projeto-publico-vinculado', name: 'Projeto Público Vinculado',
      description: 'Descrição pública autorizada.', stack: ['React'], href: 'https://example.com/publico',
      status: 'publicado', visibility: 'public', linked: true,
    },
    {
      id: 'projeto-privado-sigiloso', name: 'Projeto Privado Sigiloso',
      description: 'SEGREDO_PRIVADO_NAO_PODE_VAZAR', stack: ['Node'], href: '',
      status: 'rascunho', visibility: 'private', linked: true,
    },
    {
      id: 'projeto-nao-vinculado', name: 'Projeto Não Vinculado',
      description: 'SEGREDO_NAO_VINCULADO_NAO_PODE_VAZAR', stack: ['Node'], href: '',
      status: 'rascunho', visibility: 'public', linked: false,
    },
  )
  const projetosSalvos = await app.inject({
    method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(tokenA),
    payload: {
      revisaoEsperada: portfolioComProjetos.json().revisao,
      conteudo: conteudoComProjetos,
      publicado: true,
    },
  })
  assert.equal(projetosSalvos.statusCode, 200)
  const respostaProjetos = await app.inject({
    method: 'POST', url: `/api/v1/sites/${portfolioSalvo.json().endereco}/assistant/messages`,
    payload: { message: 'Quais projetos você tem?' },
  })
  assert.equal(respostaProjetos.json().contextId, 'portfolio-projetos')
  assert.match(respostaProjetos.json().reply, /Descrição pública autorizada/)
  assert.doesNotMatch(respostaProjetos.json().reply, /SEGREDO_PRIVADO_NAO_PODE_VAZAR/)
  assert.doesNotMatch(respostaProjetos.json().reply, /SEGREDO_NAO_VINCULADO_NAO_PODE_VAZAR/)

  const desligar = await app.inject({
    method: 'PUT', url: '/api/v1/me/assistant', headers: auth(tokenA),
    payload: { ...configuracao, revisaoEsperada: projetosSalvos.json().revisao, enabled: false, usePortfolioKnowledge: true },
  })
  assert.equal(desligar.statusCode, 200)
  const laboratorioDesligado = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/lab/message', headers: auth(tokenA),
    payload: { message: 'Fale do assunto alfa' },
  })
  assert.match(laboratorioDesligado.json().reply, /exclusiva/)
  assert.equal(laboratorioDesligado.json().fallbackReason, undefined)
  const testesDesligados = await app.inject({ method: 'POST', url: '/api/v1/me/assistant/lab/tests', headers: auth(tokenA) })
  assert.equal(testesDesligados.json().passou, 1)
  const assistenteDesligado = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/publish', headers: auth(tokenA),
    payload: { revisaoEsperada: desligar.json().revisao },
  })
  assert.equal(assistenteDesligado.statusCode, 200)
  const respostaDesligada = await app.inject({
    method: 'POST', url: `/api/v1/sites/${portfolioSalvo.json().endereco}/assistant/messages`,
    payload: { message: 'Fale do assunto alfa' },
  })
  assert.equal(respostaDesligada.json().fallbackReason, 'assistente_desativado')
})

test('usuário B não consulta nem altera o conhecimento privado do usuário A', async () => {
  const assistenteB = await app.inject({ method: 'GET', url: '/api/v1/me/assistant', headers: auth(tokenB) })
  assert.equal(assistenteB.statusCode, 200)
  assert.equal(assistenteB.json().rascunho.contexts.some((item) => item.id === 'assunto-alfa'), false)

  const tentativa = await app.inject({
    method: 'PUT', url: '/api/v1/me/assistant', headers: auth(tokenB),
    payload: {
      revisaoEsperada: assistenteB.json().revisao,
      usuarioId: 'id-do-usuario-a',
      identidade: assistenteB.json().rascunho.identity,
      conhecimentos: assistenteB.json().rascunho.contexts,
      fluxos: assistenteB.json().rascunho.flows,
      testes: assistenteB.json().rascunho.testCases,
    },
  })
  assert.equal(tentativa.statusCode, 200)
  const assistenteA = await app.inject({ method: 'GET', url: '/api/v1/me/assistant', headers: auth(tokenA) })
  assert.equal(assistenteA.json().rascunho.contexts.some((item) => item.id === 'assunto-alfa'), true)

  const ligacaoInvalida = await app.inject({
    method: 'PUT', url: '/api/v1/me/assistant', headers: auth(tokenB),
    payload: {
      revisaoEsperada: tentativa.json().revisao,
      identidade: assistenteB.json().rascunho.identity,
      conhecimentos: [], testes: [],
      fluxos: [{
        id: 'ligacao-invalida', name: 'Ligação inválida', enabled: true,
        blocks: [
          { id: 'pergunta', type: 'pergunta', title: 'Pergunta', content: '', x: 0, y: 0, questions: ['Teste'], minMatch: 60 },
          { id: 'ligacao', type: 'ligacao', title: 'Ligação', content: '', x: 100, y: 0, questions: [], minMatch: 60, targetFlowId: 'fluxo-inexistente' },
        ],
        connections: [{ id: 'ida', from: 'pergunta', to: 'ligacao', condition: 'proximo' }],
      }],
    },
  })
  assert.equal(ligacaoInvalida.statusCode, 400)
  assert.equal(ligacaoInvalida.json().code, 'FLUXO_INVALIDO')

  const blocoDuplicado = await app.inject({
    method: 'PUT', url: '/api/v1/me/assistant', headers: auth(tokenB),
    payload: {
      revisaoEsperada: tentativa.json().revisao,
      identidade: assistenteB.json().rascunho.identity,
      conhecimentos: [], testes: [],
      fluxos: [
        {
          id: 'fluxo-um', name: 'Fluxo um', enabled: true,
          blocks: [{ id: 'pergunta-compartilhada', type: 'pergunta', title: 'Pergunta um', content: '', x: 0, y: 0, questions: ['Um'], minMatch: 60 }],
          connections: [],
        },
        {
          id: 'fluxo-dois', name: 'Fluxo dois', enabled: true,
          blocks: [{ id: 'pergunta-compartilhada', type: 'pergunta', title: 'Pergunta dois', content: '', x: 0, y: 0, questions: ['Dois'], minMatch: 60 }],
          connections: [],
        },
      ],
    },
  })
  assert.equal(blocoDuplicado.statusCode, 400)
  assert.equal(blocoDuplicado.json().code, 'FLUXO_INVALIDO')

  const fluxoCiclico = await app.inject({
    method: 'PUT', url: '/api/v1/me/assistant', headers: auth(tokenB),
    payload: {
      revisaoEsperada: tentativa.json().revisao,
      identidade: assistenteB.json().rascunho.identity,
      conhecimentos: [], testes: [],
      fluxos: [{
        id: 'ciclico', name: 'Fluxo cíclico', enabled: true,
        blocks: [
          { id: 'pergunta', type: 'pergunta', title: 'Pergunta', content: '', x: 0, y: 0, questions: ['Teste'], minMatch: 60 },
          { id: 'resposta', type: 'resposta', title: 'Resposta', content: 'Teste', x: 100, y: 0, questions: [], minMatch: 60 },
        ],
        connections: [
          { id: 'ida', from: 'pergunta', to: 'resposta', condition: 'proximo' },
          { id: 'volta', from: 'resposta', to: 'pergunta', condition: 'proximo' },
        ],
      }],
    },
  })
  assert.equal(fluxoCiclico.statusCode, 400)
  assert.equal(fluxoCiclico.json().code, 'FLUXO_INVALIDO')

  const laboratorioB = await app.inject({
    method: 'POST', url: '/api/v1/me/assistant/lab/message', headers: auth(tokenB),
    payload: { message: 'Fale do segredoalpha' },
  })
  assert.equal(laboratorioB.statusCode, 200)
  assert.equal(laboratorioB.json().contextId, undefined)
})

test('usuário comum não acessa a administração', async () => {
  // 403 e não 404: a rota existe e é a portaria que barra, não a ausência dela.
  const bloqueio = await app.inject({
    method: 'PUT',
    url: '/api/v1/admin/usuarios/00000000-0000-4000-8000-000000000000/status',
    headers: auth(tokenA),
    payload: { status: 'bloqueado', justificativa: 'Tentativa de acesso administrativo.' },
  })
  assert.equal(bloqueio.statusCode, 403, bloqueio.body)

  const lista = await app.inject({ method: 'GET', url: '/api/v1/admin/usuarios', headers: auth(tokenA) })
  assert.equal(lista.statusCode, 403, lista.body)

  const detalhe = await app.inject({ method: 'GET', url: '/api/v1/admin/usuarios/00000000-0000-4000-8000-000000000000', headers: auth(tokenA) })
  assert.equal(detalhe.statusCode, 403, detalhe.body)
})

test('usuário comum não escreve nem apaga o site de outra conta', async () => {
  const enderecoDeB = (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })).json().endereco
  assert.ok(enderecoDeB, 'a conta B precisa ter um site para este teste')

  const apagamento = await app.inject({ method: 'DELETE', url: `/api/v1/me/sites/${enderecoDeB}`, headers: auth(tokenA) })
  assert.notEqual(apagamento.statusCode, 204, `site de outra conta nunca é apagado (${apagamento.statusCode} ${apagamento.body})`)

  const escrita = await app.inject({
    method: 'PUT', url: `/api/v1/me/sites/rascunho?endereco=${enderecoDeB}`, headers: auth(tokenA),
    payload: { revisaoEsperada: 0, conteudo: { website: { nome: 'Invasão' } } },
  })
  assert.notEqual(escrita.statusCode, 200, `a conta A não salva no site da conta B (${escrita.statusCode} ${escrita.body})`)

  const aindaExiste = await app.inject({ method: 'GET', url: '/api/v1/me/sites', headers: auth(tokenB) })
  assert.equal(aindaExiste.statusCode, 200, aindaExiste.body)
  assert.ok(aindaExiste.json().some((site) => site.endereco === enderecoDeB), 'o site da conta B continua intacto')
})

test('usuário comum não escreve na administração pela URL codificada nem com query string', async () => {
  // /%61pi é lido pelo roteador como /api; a proteção precisa enxergar o mesmo caminho decodificado.
  const alvo = '/v1/admin/usuarios/00000000-0000-4000-8000-000000000000/status'
  for (const url of [`/%61pi${alvo}`, `/api${alvo}?x=1`, `/%61%70%69${alvo}`]) {
    const resposta = await app.inject({
      method: 'PUT',
      url,
      headers: auth(tokenA),
      payload: { status: 'bloqueado', justificativa: 'Tentativa de acesso administrativo.' },
    })
    assert.equal(resposta.statusCode, 403, `PUT ${url} deveria ser bloqueado`)
  }
})

test('links aceitam só http e https; javascript: e data: são recusados', async () => {
  const atual = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })
  const projeto = (href) => ({
    id: 'projeto-link', name: 'Projeto', description: 'Descrição', stack: ['Node'], href,
    status: 'publicado', visibility: 'public', linked: true,
  })
  for (const href of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,<script>1</script>', 'vbscript:x']) {
    const resposta = await app.inject({
      method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB),
      payload: {
        revisaoEsperada: atual.json().revisao,
        conteudo: { ...atual.json().conteudo, projects: [projeto(href)] },
        publicado: false,
      },
    })
    assert.equal(resposta.statusCode, 400, `href ${href} deveria ser recusado`)
  }
})

test('HTML malicioso gravado no estado visual é limpo ao salvar e ao ler, inclusive para o visitante', async () => {
  const atual = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })
  const estadoMalicioso = {
    ana_portfolio_editor_v106: JSON.stringify({
      fields: [{ key: 'sobre:h2:1', html: 'Oi <img src=x onerror=alert(1)><b>você</b>', style: 'color: red; position: fixed' }],
      links: { github: 'javascript:alert(1)' },
    }),
  }
  const salvo = await app.inject({
    method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB),
    payload: {
      revisaoEsperada: atual.json().revisao,
      conteudo: { ...atual.json().conteudo, prototypeState: estadoMalicioso },
      publicado: true,
    },
  })
  assert.equal(salvo.statusCode, 200)

  const lerEditor = (resposta) => JSON.parse(resposta.json().conteudo.prototypeState.ana_portfolio_editor_v106)
  for (const resposta of [
    salvo,
    await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) }),
    await app.inject({ method: 'GET', url: `/api/v1/sites/${atual.json().endereco}` }),
  ]) {
    assert.equal(resposta.statusCode, 200)
    const editor = lerEditor(resposta)
    assert.equal(editor.fields[0].html, 'Oi <b>você</b>')
    assert.equal(editor.fields[0].style, 'color: red')
    assert.equal(editor.links.github, '')
  }
})

test('corpo grande demais devolve 413 com mensagem clara e cabeçalhos de segurança saem em toda resposta', async () => {
  const grande = await app.inject({
    method: 'POST', url: '/api/v1/auth/login',
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify({ email: 'a@teste.local', password: 'x'.repeat(1_300_000) }),
  })
  assert.equal(grande.statusCode, 413)
  assert.equal(grande.json().code, 'PAYLOAD_TOO_LARGE')

  const saude = await app.inject({ method: 'GET', url: '/api/v1/health' })
  assert.equal(saude.headers['x-content-type-options'], 'nosniff')
  assert.equal(saude.headers['x-frame-options'], 'SAMEORIGIN')
  assert.equal(saude.headers['referrer-policy'], 'strict-origin-when-cross-origin')
  for (const url of ['/api/v1/auth/me', '/api/v1/me/sites/rascunho', '/api/v1/admin/documentacao-codigo']) {
    const privada = await app.inject({ method: 'GET', url })
    assert.equal(privada.statusCode, 401)
    assert.equal(privada.headers['cache-control'], 'no-store')
  }
  const propria = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })
  assert.equal(propria.statusCode, 200)
  assert.equal(propria.headers['cache-control'], 'no-store')
})

test('exemplos de sites: publicados aparecem por padrão e cada dona pode ocultar o próprio site', async () => {
  // Candidatos à galeria, antes da curadoria: valem as regras de publicação, bloqueio e "Em exemplos".
  const listar = async () => (await repositorio.listarExemplos()).map((linha) => ({ endereco: linha.endereco, destaque: linha.ehAdministradora }))
  const listarPublica = async () => (await app.inject({ method: 'GET', url: '/api/v1/exemplos' })).json()
  const proprio = (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })).json()
  const aparece = (lista) => lista.some((item) => item.endereco === proprio.endereco)
  const apareceAna = (lista) => lista.some((item) => item.endereco === 'ana')
  const mostrar = (valor) =>
    app.inject({ method: 'PUT', url: '/api/v1/me/sites/exemplo', headers: auth(tokenB), payload: { mostrar: valor } })
  const mostrarAna = (valor) =>
    app.inject({ method: 'PUT', url: '/api/v1/me/sites/exemplo', headers: auth(tokenAdmin), payload: { mostrar: valor } })

  // Sites publicados aparecem por padrão, e a administradora continua no topo enquanto optar por aparecer.
  assert.equal(proprio.publicado, true)
  assert.equal(proprio.emExemplos, true)
  let lista = await listar()
  assert.equal(aparece(lista), true)
  assert.equal(apareceAna(lista), true)
  assert.equal(lista[0].destaque, true, 'a administradora aparece primeiro quando opta por aparecer')
  assert.equal(lista[0].endereco, 'ana')
  assert.equal((await listarPublica()).find((item) => item.endereco === 'ana')?.tipo, 'portfolio', 'o portfólio da Ana é identificado como Portfólio, não como site sem tipo')

  // A conta comum e a administradora podem ocultar os próprios sites.
  assert.equal((await mostrar(false)).statusCode, 200)
  assert.equal(aparece(await listar()), false)
  assert.equal((await mostrar(true)).statusCode, 200)
  assert.equal((await mostrarAna(false)).statusCode, 200)
  assert.equal(apareceAna(await listar()), false)
  assert.equal((await mostrarAna(true)).statusCode, 200)
  lista = await listar()
  // A galeria pública mostra todo site publicado (a administradora primeiro), sem expor o id da conta.
  const galeria = await listarPublica()
  assert.equal(galeria[0].endereco, 'ana')
  assert.equal(galeria[0].destaque, true)
  assert.equal(galeria.some((exemplo) => exemplo.endereco === proprio.endereco), true)
  assert.deepEqual(Object.keys(galeria[0]).sort(), ['atualizadoEm', 'destaque', 'dono', 'endereco', 'tipo', 'titulo'])
  assert.equal(JSON.stringify(galeria).includes(proprio.usuarioId), false)

  // A escolha não é desfeita ao salvar o site pelo editor, nem muda a revisão.
  const antes = (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB) })).json()
  assert.equal(antes.emExemplos, true)
  const salvo = await app.inject({
    method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB),
    payload: { revisaoEsperada: antes.revisao, conteudo: antes.conteudo, publicado: true },
  })
  assert.equal(salvo.statusCode, 200)
  assert.equal(salvo.json().emExemplos, true)
  assert.equal(aparece(await listar()), true)

  // Salvar só o rascunho de um site publicado não o tira da galeria; despublicar tira (e rascunho nunca aparece).
  const rascunho = await app.inject({
    method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB),
    payload: { revisaoEsperada: salvo.json().revisao, conteudo: salvo.json().conteudo, publicado: false },
  })
  assert.equal(rascunho.statusCode, 200)
  assert.equal(aparece(await listar()), true)
  const retirado = await app.inject({
    method: 'POST', url: '/api/v1/me/sites/despublicar', headers: auth(tokenB),
    payload: { revisaoEsperada: rascunho.json().revisao },
  })
  assert.equal(retirado.statusCode, 200)
  assert.equal(aparece(await listar()), false)
  const republicado = await app.inject({
    method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(tokenB),
    payload: { revisaoEsperada: retirado.json().revisao, conteudo: retirado.json().conteudo, publicado: true },
  })
  assert.equal(aparece(await listar()), true)
  assert.equal(republicado.statusCode, 200)

  // Conta bloqueada some da lista na hora; ao desbloquear, volta.
  const alterarStatus = (status) =>
    app.inject({
      method: 'PUT', url: `/api/v1/admin/usuarios/${proprio.usuarioId}/status`,
      headers: auth(tokenAdmin), payload: { status },
    })
  assert.equal((await alterarStatus('bloqueado')).statusCode, 204)
  assert.equal(aparece(await listar()), false)
  assert.equal((await alterarStatus('ativo')).statusCode, 204)
  assert.equal(aparece(await listar()), true)
  tokenB = (await login('b@teste.local', 'senha-segura-b')).json().accessToken // o bloqueio encerrou as sessões

  // Quando desliga, sai da lista. Sem login, não dá para mexer na escolha.
  assert.equal((await mostrar(false)).statusCode, 200)
  assert.equal(aparece(await listar()), false)
  const semLogin = await app.inject({ method: 'PUT', url: '/api/v1/me/sites/exemplo', payload: { mostrar: true } })
  assert.equal(semLogin.statusCode, 401)
  const invalido = await mostrar('sim')
  assert.equal(invalido.statusCode, 400)
})

test('administradora lista usuários com busca e paginação', async () => {
  const resposta = await app.inject({ method: 'GET', url: '/api/v1/admin/usuarios', headers: auth(tokenAdmin) })
  assert.equal(resposta.statusCode, 200, resposta.body)
  const corpo = resposta.json()
  // Quem tem papel de administradora não é cliente: fica de fora desta lista e tem rota própria.
  assert.deepEqual(corpo.itens.map((item) => item.email).sort(), ['a@teste.local', 'b@teste.local'])
  assert.equal(corpo.total, 2)
  assert.equal(corpo.pagina, 1)
  assert.equal(corpo.porPagina, 20)
  assert.equal(corpo.totalDePaginas, 1)
  assert.ok(corpo.contagemPorPlano, 'a contagem por plano acompanha a lista')
  assert.ok(Object.keys(corpo.contagemPorPlano).length, 'a contagem por plano não vem vazia enquanto há contas')
  // A lista administrativa nunca pode virar fonte de credencial.
  const bruto = resposta.body
  for (const chave of ['senhaHash', 'tokenHash', 'codigoHash', 'senhaAtual', 'accessToken', 'refreshToken']) {
    assert.ok(!bruto.includes(chave), `a lista não pode expor ${chave}`)
  }

  const umaPorPagina = await app.inject({
    method: 'GET', url: '/api/v1/admin/usuarios?porPagina=1&pagina=2', headers: auth(tokenAdmin),
  })
  assert.equal(umaPorPagina.statusCode, 200, umaPorPagina.body)
  assert.equal(umaPorPagina.json().itens.length, 1, 'a paginação corta de verdade')
  assert.equal(umaPorPagina.json().totalDePaginas, 2)
  assert.notEqual(umaPorPagina.json().itens[0].email, corpo.itens[0].email, 'a segunda página traz outra conta')

  const busca = await app.inject({ method: 'GET', url: '/api/v1/admin/usuarios?busca=b@teste', headers: auth(tokenAdmin) })
  assert.equal(busca.statusCode, 200, busca.body)
  assert.equal(busca.json().total, 1)
  assert.equal(busca.json().itens[0].email, 'b@teste.local')

  const filtroInvalido = await app.inject({
    method: 'GET', url: '/api/v1/admin/usuarios?statusDaConta=desligado', headers: auth(tokenAdmin),
  })
  assert.equal(filtroInvalido.statusCode, 400, filtroInvalido.body)

  const comum = await app.inject({ method: 'GET', url: '/api/v1/admin/usuarios', headers: auth(tokenA) })
  assert.equal(comum.statusCode, 403)
})

test('logout revoga a sessão no servidor', async () => {
  const logout = await app.inject({ method: 'POST', url: '/api/v1/auth/logout', headers: auth(tokenB) })
  assert.equal(logout.statusCode, 204)
  const depois = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: auth(tokenB) })
  assert.equal(depois.statusCode, 401)
})

test('alteração de senha revoga sessões, exige a nova senha e notifica por e-mail', async () => {
  const alteracao = await app.inject({
    method: 'PUT',
    url: '/api/v1/auth/password',
    headers: auth(tokenA),
    payload: { senhaAtual: 'senha-segura-a', senhaNova: 'nova-senha-segura-a' },
  })
  assert.equal(alteracao.statusCode, 200)
  assert.equal(alteracao.json().notificationSent, true)
  assert.equal(emailsEnviados.at(-1).tipo, 'senha-alterada')

  const sessaoAntiga = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: auth(tokenA) })
  assert.equal(sessaoAntiga.statusCode, 401)
  assert.equal((await login('a@teste.local', 'senha-segura-a')).statusCode, 401)
  assert.equal((await login('a@teste.local', 'nova-senha-segura-a')).statusCode, 200)
})

test('o boot preserva a senha alterada da administradora para permitir recuperação segura', async () => {
  const repositorioAdmin = new RepositorioPlataformaEmMemoria()
  const autenticacaoAdmin = new AutenticacaoService(repositorioAdmin, {
    estaConfigurado: () => true,
    enviar: async () => {},
  })
  await autenticacaoAdmin.garantirAdministradora('Administradora', 'admin-isolado@teste.local', 'senha-inicial-admin')
  const administradora = await repositorioAdmin.buscarUsuarioPorEmail('admin-isolado@teste.local')
  await autenticacaoAdmin.alterarSenha(administradora.id, 'senha-inicial-admin', 'senha-recuperada-admin')
  await autenticacaoAdmin.garantirAdministradora('Administradora', 'admin-isolado@teste.local', 'senha-inicial-admin')
  const persistida = await repositorioAdmin.buscarUsuarioPorEmail('admin-isolado@teste.local')
  assert.equal(await conferirSenha('senha-recuperada-admin', persistida.senhaHash), true)
  assert.equal(await conferirSenha('senha-inicial-admin', persistida.senhaHash), false)
})

test('ADMIN_SINCRONIZAR_SENHA aplica ADMIN_PASSWORD à administradora; sem a opção, ou com senha curta, nada muda', async () => {
  const repositorioAdmin = new RepositorioPlataformaEmMemoria()
  const avisos = []
  const autenticacaoAdmin = new AutenticacaoService(repositorioAdmin, { estaConfigurado: () => true, enviar: async () => {} }, undefined, {
    info: () => {}, warn: (_objeto, mensagem) => avisos.push(mensagem), error: () => {},
  })
  const email = 'admin-sincronizada@teste.local'
  await autenticacaoAdmin.garantirAdministradora('Administradora', email, 'senha-inicial-admin')
  const hashDaCriacao = (await repositorioAdmin.buscarUsuarioPorEmail(email)).senhaHash

  // Sem a opção (uso normal), a senha do ambiente não mexe numa conta que já existe.
  await autenticacaoAdmin.garantirAdministradora('Administradora', email, 'outra-senha-do-ambiente')
  assert.equal((await repositorioAdmin.buscarUsuarioPorEmail(email)).senhaHash, hashDaCriacao)

  // Senha curta demais é recusada com aviso, mesmo com a opção ligada.
  await autenticacaoAdmin.garantirAdministradora('Administradora', email, 'curta123', { sincronizarSenha: true })
  assert.equal((await repositorioAdmin.buscarUsuarioPorEmail(email)).senhaHash, hashDaCriacao)
  assert.equal(avisos.length, 1)

  // Com a opção e uma senha de 12+ caracteres, o login direto passa a valer com a senha do ambiente.
  await autenticacaoAdmin.garantirAdministradora('Administradora', email, 'senha-do-ambiente-fixa', { sincronizarSenha: true })
  const depois = await repositorioAdmin.buscarUsuarioPorEmail(email)
  assert.equal(await conferirSenha('senha-do-ambiente-fixa', depois.senhaHash), true)
  assert.equal(await conferirSenha('senha-inicial-admin', depois.senhaHash), false)
  const entrada = await autenticacaoAdmin.autenticar(email, 'senha-do-ambiente-fixa', '203.0.113.77')
  assert.equal(entrada.papel, 'administradora', 'entra direto com e-mail e senha, sem código por e-mail')
})

test('tentativas excessivas de login são limitadas', async () => {
  for (let tentativa = 0; tentativa < 5; tentativa += 1) {
    assert.equal((await login('limite@teste.local', 'senha-incorreta')).statusCode, 401)
  }
  assert.equal((await login('limite@teste.local', 'senha-incorreta')).statusCode, 429)
})

test('criação abusiva de contas pelo mesmo IP é limitada', async () => {
  for (let numero = 1; numero <= 5; numero += 1) {
    const resposta = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      remoteAddress: '198.51.100.200',
      payload: {
        nome: `Conta limite ${numero}`,
        email: `cadastro-limite-${numero}@teste.local`,
        password: 'senha-segura-limite',
      },
    })
    assert.equal(resposta.statusCode, 202)
  }

  const bloqueada = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    remoteAddress: '198.51.100.200',
    payload: {
      nome: 'Conta bloqueada',
      email: 'cadastro-bloqueado@teste.local',
      password: 'senha-segura-limite',
    },
  })
  assert.equal(bloqueada.statusCode, 429)
})

test('rascunho é independente da versão publicada: salvar não muda o site, publicar atualiza na mesma URL', async () => {
  const [email, senha] = [`rascunho-${Date.now()}@teste.local`, 'senha-segura-r']
  await criarContaConfirmada({ nome: 'Rascunho', email, password: senha })
  const token = (await login(email, senha)).json().accessToken
  const proprio = async () => (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(token) })).json()
  const publico = (endereco) => app.inject({ method: 'GET', url: `/api/v1/sites/${endereco}` })
  const salvar = (atual, nome, publicado) => app.inject({
    method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(token),
    payload: {
      revisaoEsperada: atual.revisao,
      conteudo: { ...atual.conteudo, website: { ...(atual.conteudo.website ?? siteMinimo()), nome } },
      publicado,
    },
  })
  const siteMinimo = () => ({
    versao: 1, nome: '', tipo: 'branco', segmento: '', paginas: [{ id: 'p', titulo: 'Início', slug: '/', secoes: [] }],
    aparencia: {
      tipoDeFundo: 'solido', corDeFundo: '#ffffff', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
      corDoTexto: '#333333', corDosTitulos: '#111111', corDeDestaque: '#555555', inicioDoDegrade: '#ffffff', fimDoDegrade: '#eeeeee',
      fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3,
      raioDaBorda: 16, movimento: 'suave',
    },
  })

  // Só rascunho: o dono vê, o visitante não.
  const inicial = await proprio()
  const r1 = await salvar(inicial, 'Versão 1 (rascunho)', false)
  assert.equal(r1.statusCode, 200, r1.body)
  assert.equal(r1.json().publicado, false)
  assert.equal(r1.json().alteracoesNaoPublicadas, true)
  assert.equal((await publico(inicial.endereco)).statusCode, 404)

  // Publicar: o visitante passa a ver exatamente a versão 1, e o dono não tem pendências.
  const p1 = await salvar(r1.json(), 'Versão 1 (rascunho)', true)
  assert.equal(p1.json().publicado, true)
  assert.equal(p1.json().alteracoesNaoPublicadas, false)
  assert.equal((await publico(inicial.endereco)).json().conteudo.website.nome, 'Versão 1 (rascunho)')
  assert.equal('conteudoPublicado' in (await publico(inicial.endereco)).json(), false)

  // Editar de novo e salvar rascunho: o visitante continua vendo a versão 1.
  const r2 = await salvar(p1.json(), 'Versão 2 (rascunho)', false)
  assert.equal(r2.json().conteudo.website.nome, 'Versão 2 (rascunho)')
  assert.equal(r2.json().publicado, true)
  assert.equal(r2.json().alteracoesNaoPublicadas, true)
  assert.equal((await proprio()).conteudo.website.nome, 'Versão 2 (rascunho)')
  assert.equal((await publico(inicial.endereco)).json().conteudo.website.nome, 'Versão 1 (rascunho)')

  // Republicar mantém o mesmo endereço e atualiza o que o visitante vê.
  const p2 = await salvar(r2.json(), 'Versão 2 (rascunho)', true)
  assert.equal(p2.json().endereco, inicial.endereco)
  assert.equal(p2.json().alteracoesNaoPublicadas, false)
  assert.equal((await publico(inicial.endereco)).json().conteudo.website.nome, 'Versão 2 (rascunho)')

  // Conflito de revisão continua valendo para qualquer destino.
  const velho = await salvar({ ...p2.json(), revisao: 1 }, 'x', false)
  assert.equal(velho.statusCode, 409)

  // Outra conta só age sobre o próprio site: a identidade vem da sessão, não de um id enviado.
  const emailOutro = `outra-${Date.now()}@teste.local`
  await criarContaConfirmada({ nome: 'Outra', email: emailOutro, password: senha })
  const tokenOutro = (await login(emailOutro, senha)).json().accessToken
  const dela = (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenOutro) })).json()
  assert.notEqual(dela.endereco, inicial.endereco)
  assert.equal(dela.conteudo.website?.nome === 'Versão 2 (rascunho)', false)
  const outro = await app.inject({
    method: 'POST', url: '/api/v1/me/sites/despublicar', headers: auth(tokenOutro),
    payload: { revisaoEsperada: dela.revisao },
  })
  assert.equal(outro.statusCode, 200)
  assert.equal((await publico(inicial.endereco)).statusCode, 200)
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/me/sites/despublicar', payload: { revisaoEsperada: 1 } })).statusCode, 401)
})

test('uma conta tem vários sites: cada um com rascunho e publicação próprios, isolados de outras contas', async () => {
  const [email, senha] = [`varios-${Date.now()}@teste.local`, 'senha-segura-v']
  await criarContaConfirmada({ nome: 'Varios Sites', email, password: senha })
  const token = (await login(email, senha)).json().accessToken
  const chamar = (method, url, payload, t = token) => app.inject({ method, url: `/api/v1${url}`, headers: auth(t), payload })

  const [principal] = (await chamar('GET', '/me/sites')).json()
  const segundo = (await chamar('POST', '/me/sites')).json()
  assert.notEqual(segundo.endereco, principal.endereco)
  assert.equal(segundo.publicado, false)
  assert.equal((await chamar('GET', '/me/sites')).json().length, 2)

  // Sem ?endereco= vale o site principal; com ele, o escolhido.
  assert.equal((await chamar('GET', '/me/sites/rascunho')).json().endereco, principal.endereco)
  assert.equal((await chamar('GET', `/me/sites/rascunho?endereco=${segundo.endereco}`)).json().endereco, segundo.endereco)

  // Publicar o segundo não publica o principal.
  const publicado = await chamar('PUT', `/me/sites/rascunho?endereco=${segundo.endereco}`, {
    revisaoEsperada: segundo.revisao, conteudo: segundo.conteudo, publicado: true,
  })
  assert.equal(publicado.statusCode, 200, publicado.body)
  assert.equal((await app.inject({ method: 'GET', url: `/api/v1/sites/${segundo.endereco}` })).statusCode, 200)
  assert.equal((await app.inject({ method: 'GET', url: `/api/v1/sites/${principal.endereco}` })).statusCode, 404)
  const lista = (await chamar('GET', '/me/sites')).json()
  assert.deepEqual(lista.map((site) => site.publicado), [false, true])

  // Outra conta não enxerga nem edita estes sites.
  const tokenOutra = await (async () => {
    const [emailOutra, senhaOutra] = [`outra-${Date.now()}@teste.local`, 'senha-segura-o']
    await criarContaConfirmada({ nome: 'Outra Conta', email: emailOutra, password: senhaOutra })
    return (await login(emailOutra, senhaOutra)).json().accessToken
  })()
  assert.equal((await chamar('GET', `/me/sites/rascunho?endereco=${segundo.endereco}`, undefined, tokenOutra)).statusCode, 404)
  assert.equal((await chamar('DELETE', `/me/sites/${segundo.endereco}`, undefined, tokenOutra)).statusCode, 404)

  // Limite de 5 sites por conta.
  for (let i = 0; i < 3; i += 1) assert.equal((await chamar('POST', '/me/sites')).statusCode, 201)
  assert.equal((await chamar('POST', '/me/sites')).statusCode, 409)

  // Excluir tira o site do ar; o último nunca pode ser excluído.
  assert.equal((await chamar('DELETE', `/me/sites/${segundo.endereco}`)).statusCode, 204)
  assert.equal((await app.inject({ method: 'GET', url: `/api/v1/sites/${segundo.endereco}` })).statusCode, 404)
  const restantes = (await chamar('GET', '/me/sites')).json()
  for (const site of restantes.slice(1)) assert.equal((await chamar('DELETE', `/me/sites/${site.endereco}`)).statusCode, 204)
  assert.equal((await chamar('DELETE', `/me/sites/${principal.endereco}`)).statusCode, 409)

  // O Studio é um rascunho independente e apenas a administradora pode criá-lo.
  assert.equal((await chamar('POST', '/me/sites?modelo=studio')).statusCode, 403)
  const studioResp = await chamar('POST', '/me/sites?modelo=studio', undefined, tokenAdmin)
  assert.equal(studioResp.statusCode, 201, studioResp.body)
  const studio = studioResp.json()
  assert.equal(studio.publicado, false)
  assert.equal(studio.conteudo.website.nome, 'Prumo G3 | Studio')
  assert.equal(studio.conteudo.assistant.published.flows.length, 15)
  assert.equal((await chamar('GET', '/me/sites/rascunho?endereco='+studio.endereco)).statusCode, 404)
  const publicacaoStudio = await chamar('PUT', '/me/sites/rascunho?endereco='+studio.endereco, {revisaoEsperada: studio.revisao, conteudo:studio.conteudo, publicado:true}, tokenAdmin)
  assert.equal(publicacaoStudio.statusCode, 200, publicacaoStudio.body)
  assert.equal((await app.inject({method:'GET',url:'/api/v1/sites/'+studio.endereco})).statusCode,200)
  // A administradora cria sites livremente, sem o limite das contas comuns.
  const sitesDaAdmin = (await chamar('GET', '/me/sites', undefined, tokenAdmin)).json().length
  for (let i = 0; i < 6; i += 1) assert.equal((await chamar('POST', '/me/sites', undefined, tokenAdmin)).statusCode, 201)
  assert.equal((await chamar('GET', '/me/sites', undefined, tokenAdmin)).json().length, sitesDaAdmin + 6)
})

test('exemplos: os sites publicados da mesma conta compartilham o dono e sites de contas diferentes não', async () => {
  const [email, senha] = [`carrossel-${Date.now()}@teste.local`, 'senha-segura-c']
  await criarContaConfirmada({ nome: 'Carrossel', email, password: senha })
  const token = (await login(email, senha)).json().accessToken
  const chamar = (method, url, payload) => app.inject({ method, url: `/api/v1${url}`, headers: auth(token), payload })
  const segundo = (await chamar('POST', '/me/sites')).json()
  const [primeiro] = (await chamar('GET', '/me/sites')).json()
  for (const site of [primeiro, { endereco: segundo.endereco }]) {
    const atual = (await chamar('GET', `/me/sites/rascunho?endereco=${site.endereco}`)).json()
    await chamar('PUT', `/me/sites/rascunho?endereco=${site.endereco}`, { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado: true })
  }
  const galeria = (await app.inject({ method: 'GET', url: '/api/v1/exemplos' })).json()
  const doGrupo = galeria.filter((item) => [primeiro.endereco, segundo.endereco].includes(item.endereco))
  assert.equal(doGrupo.length, 2)
  assert.equal(doGrupo[0].dono, doGrupo[1].dono)
  assert.notEqual(doGrupo[0].dono, galeria.find((item) => item.endereco === 'ana').dono)

  // Desmarcar "Em exemplos" tira só o site escolhido.
  await chamar('PUT', `/me/sites/exemplo?endereco=${segundo.endereco}`, { mostrar: false })
  const depois = (await app.inject({ method: 'GET', url: '/api/v1/exemplos' })).json().map((item) => item.endereco)
  assert.equal(depois.includes(primeiro.endereco), true)
  assert.equal(depois.includes(segundo.endereco), false)
})

test('semeadura no modo banco publica o site G3 já verificado, sem e-mail, e é idempotente', async () => {
  const { semearExemplosNoRepositorio } = await import('../../../../../backend/sites-gerados/modelos-e-exemplos/semear-exemplos.ts')
  const senha = 'senha-demonstrativa-123'
  const primeira = await semearExemplosNoRepositorio(repositorio, { senha, chaves: ['g3'] })
  const segunda = await semearExemplosNoRepositorio(repositorio, { senha, chaves: ['g3'] })
  assert.equal(primeira.length, 1)
  assert.equal(segunda[0].endereco, primeira[0].endereco, 'reexecutar atualiza a mesma conta')

  const publico = await app.inject({ method: 'GET', url: `/api/v1/sites/${primeira[0].endereco}` })
  assert.equal(publico.statusCode, 200)
  assert.equal(publico.json().conteudo.website.tipo, 'institucional')
  const galeria = (await app.inject({ method: 'GET', url: '/api/v1/exemplos' })).json()
  assert.equal(galeria.filter((item) => item.endereco === primeira[0].endereco).length, 1)

  // A conta já nasce verificada: dá para entrar com a senha, sem código por e-mail.
  assert.equal((await login(primeira[0].email, senha)).statusCode, 200)
  await assert.rejects(() => semearExemplosNoRepositorio(repositorio, { senha, chaves: ['nao-existe'] }), /desconhecido/)
})

test('aplicar o G3 numa conta existente publica só em site vazio e exige --substituir para trocar conteúdo', async () => {
  const { aplicarG3NaConta } = await import('../../../../../backend/sites-gerados/modelos-e-exemplos/semear-exemplos.ts')
  const [email, senha] = [`prumo-${Date.now()}@teste.local`, 'senha-segura-p']
  await criarContaConfirmada({ nome: 'Dona Do G3', email, password: senha })

  const endereco = await aplicarG3NaConta(repositorio, email)
  const publico = (await app.inject({ method: 'GET', url: `/api/v1/sites/${endereco}` })).json()
  assert.equal(publico.conteudo.website.tipo, 'institucional')
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/exemplos' })).json().some((item) => item.endereco === endereco), true)

  // Agora o site tem conteúdo: sem --substituir, nada é sobrescrito.
  await assert.rejects(() => aplicarG3NaConta(repositorio, email), /--substituir/)
  assert.equal(await aplicarG3NaConta(repositorio, email, { substituir: true }), endereco)
  await assert.rejects(() => aplicarG3NaConta(repositorio, 'nao-existe@teste.local'), /Não existe conta/)
})

test('largura da página, rolagem lateral e contornos: a API salva o modelo G3 completo e recusa valores inventados', async () => {
  const { criarSiteG3Institucional } = await import('../../../../../frontend/sites-gerados/modelos/modelo-g3-institucional.ts')
  const [email, senha] = [`g3-${Date.now()}@teste.local`, 'senha-segura-g']
  await criarContaConfirmada({ nome: 'Conta G3', email, password: senha })
  const token = (await login(email, senha)).json().accessToken
  const atual = (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(token) })).json()
  const salvar = (website) => app.inject({
    method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(token),
    payload: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true },
  })

  // O modelo usa tela cheia, contornos "nenhum", seção em tela cheia, disposição e menu por seção.
  const g3 = criarSiteG3Institucional()
  g3.aparencia.direcaoDeRolagem = 'horizontal'
  // Sobretítulo, link de rolagem e saída do menu do rodapé são campos da seção, não ids fixos do código.
  Object.assign(g3.paginas[0].secoes[0], { sobretitulo: 'Minha loja', noRodape: false, chamadaDeRolagem: { texto: 'Deslize', link: '#empresa' } })
  const ok = await salvar(g3)
  assert.equal(ok.statusCode, 200, ok.body)
  const publico = (await app.inject({ method: 'GET', url: `/api/v1/sites/${atual.endereco}` })).json().conteudo.website
  assert.equal(publico.aparencia.larguraDaPagina, 'total')
  assert.equal(publico.aparencia.direcaoDeRolagem, 'horizontal')
  assert.equal(publico.aparencia.contornos, 'nenhum')
  assert.equal(publico.paginas[0].secoes[0].estilo.alturaDaSecao, 'tela')
  assert.equal(publico.paginas[0].secoes[0].noMenu, false)
  assert.equal(publico.paginas[0].secoes[0].componentes[0].marca.controlesFora, true)

  assert.equal(publico.paginas[0].secoes[0].sobretitulo, 'Minha loja')
  assert.equal(publico.paginas[0].secoes[0].noRodape, false)
  assert.deepEqual(publico.paginas[0].secoes[0].chamadaDeRolagem, { texto: 'Deslize', link: '#empresa' })
  assert.deepEqual(publico.paginas[0].secoes.slice(1).map((secao) => secao.titulo), ['Empresa', 'Produtos', 'Tecnologia', 'Conheça a G3 ↗'])
  assert.equal(publico.paginas[0].secoes[2].componentes.find((componente) => componente.titulo === 'Prumo QA').preco, '01 / QUALIDADE DE SOFTWARE')
  assert.match(publico.paginas[0].secoes[4].componentes.find((componente) => componente.tipo === 'texto').texto, /proposta de identidade digital/)

  // Valores fora da lista são recusados com 400, e nada é gravado.
  for (const [onde, campo, valor] of [['aparencia', 'larguraDaPagina', 'gigante'], ['aparencia', 'direcaoDeRolagem', 'diagonal'], ['aparencia', 'contornos', 'grossos'], ['estilo', 'alturaDaSecao', 'infinita'], ['estilo', 'disposicao', 'caotica']]) {
    const ruim = criarSiteG3Institucional()
    if (onde === 'aparencia') ruim.aparencia[campo] = valor
    else ruim.paginas[0].secoes[0].estilo[campo] = valor
    assert.equal((await salvar(ruim)).statusCode, 400, `${campo}=${valor} deveria ser recusado`)
  }
})

test('metadados do site: o ícone da aba com endereço http(s) vale mais que o logotipo; importado (data:) fica de fora do HTML', async () => {
  const { metadadosDoSite } = await import('../../../../../backend/sites-gerados/publicacao/metadados-da-pagina.ts')
  const conteudo = (website) => ({ website: { nome: 'Loja', paginas: [], ...website } })
  const comIcone = metadadosDoSite(conteudo({ logo: 'https://exemplo.com/logo.png', icone: 'https://exemplo.com/icone.png' }), 'loja', 'https://x.test')
  assert.match(comIcone, /<link rel="icon" href="https:\/\/exemplo\.com\/icone\.png" \/>/)
  const soLogo = metadadosDoSite(conteudo({ logo: 'https://exemplo.com/logo.png' }), 'loja', 'https://x.test')
  assert.match(soLogo, /<link rel="icon" href="https:\/\/exemplo\.com\/logo\.png" \/>/)
  // Ícone data: não é http(s), logo cai para o fallback da plataforma (/favicon.svg).
  const importado = metadadosDoSite(conteudo({ icone: 'data:image/webp;base64,AAAA' }), 'loja', 'https://x.test')
  assert.match(importado, /<link rel="icon" href="\/favicon\.svg" \/>/)
})

test('o ícone do Prumo é só da plataforma: a página de um site publicado não herda o ícone do HTML base', async () => {
  const { aplicarMetadadosNoHtml, metadadosDoSite } = await import('../../../../../backend/sites-gerados/publicacao/metadados-da-pagina.ts')
  const htmlBase = '<html><head><title>Prumo | G3</title>\n    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />\n  </head><body></body></html>'
  // Site sem ícone próprio usa o favicon.svg da plataforma como fallback aceitável.
  const semIcone = aplicarMetadadosNoHtml(htmlBase, metadadosDoSite({ website: { nome: 'Loja', paginas: [] } }, 'loja', 'https://x.test'))
  assert.equal((semIcone.match(/rel="icon"/g) ?? []).length, 1, 'só um link rel="icon" no HTML final')
  const comIcone = aplicarMetadadosNoHtml(htmlBase, metadadosDoSite({ website: { nome: 'Loja', icone: 'https://exemplo.com/i.png', paginas: [] } }, 'loja', 'https://x.test'))
  assert.match(comIcone, /href="https:\/\/exemplo\.com\/i\.png"/)
  assert.ok(!comIcone.includes('/favicon.svg'))
})

test('cache publico revalida metadados e evita reler documento quando versao nao mudou', async () => {
  const original = repositorio.buscarPortfolioPublicado.bind(repositorio)
  let leituras = 0
  repositorio.buscarPortfolioPublicado = async endereco => { leituras++; return original(endereco) }
  try {
    const primeira = await app.inject({method:'GET',url:'/api/v1/sites/ana'})
    assert.equal(primeira.statusCode,200)
    assert.ok(primeira.headers.etag)
    const depoisDaPrimeira = leituras
    const segunda = await app.inject({method:'GET',url:'/api/v1/sites/ana'})
    assert.equal(segunda.statusCode,200)
    assert.equal(segunda.body,primeira.body)
    assert.equal(leituras,depoisDaPrimeira)
    const validacao = await app.inject({method:'GET',url:'/api/v1/sites/ana',headers:{'if-none-match':primeira.headers.etag}})
    assert.equal(validacao.statusCode,304)
    assert.equal(validacao.body,'')
    assert.equal(leituras,depoisDaPrimeira)
  } finally { repositorio.buscarPortfolioPublicado = original }
})
