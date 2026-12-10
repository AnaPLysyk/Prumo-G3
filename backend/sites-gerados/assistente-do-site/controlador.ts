import type { FastifyInstance, FastifyRequest } from 'fastify'
import type {
  AssistantConfig,
  AssistantFlow,
  AssistantIdentity,
  AssistantMessageRequest,
  AssistantTestCase,
} from '../../compartilhado/tipos.js'
import type { DadosSessao } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { ErroPortfolioUsuario, PortfolioUsuarioService } from '../publicacao/servico-usuario.js'
import type { ServicoAssinaturas } from '../../plataforma/assinaturas/servico-assinaturas.js'
import {
  normalizarFluxosAssistente,
  prepararRascunhoAssistente,
  validarFluxosAssistente,
} from './migracao-legada.js'
import { answerFromPortfolio, executarLaboratorio } from './motor-de-respostas.js'
import { adicionarFluxosDoPortfolio } from './fluxos-do-portfolio.js'
import { publicarAssistente } from './servico-assistente.js'
import {
  consultaDoSite,
  err400,
  err401,
  err409Revision,
  privateDoc,
  publicDoc,
  secured,
  siteDaDona,
} from '../../compartilhado/documentos/documentos-openapi.js'

const enderecoDaConsulta = (request: FastifyRequest) => (request.query as { endereco?: string }).endereco

// --- Contratos de resposta do assistente -----------------------------------

// O que o motor de respostas devolve em cada pergunta, no laboratório da dona e no chat público.
const respostaDoAssistente = {
  type: 'object',
  required: ['reply', 'source'],
  additionalProperties: false,
  properties: {
    reply: { type: 'string', description: 'Texto que a pessoa lê.', examples: ['Trabalho com design de interfaces.'] },
    source: { type: 'string', const: 'portfolio', description: 'Toda resposta vem do conteúdo do próprio site.' },
    intent: {
      type: 'string',
      description: 'Assunto reconhecido: o nome do fluxo que respondeu, ou "saudacao", "esclarecimento", "desativada", "desconhecida".',
      examples: ['horario-de-atendimento'],
    },
    contextId: { type: 'string', description: 'Conhecimento usado, quando a resposta veio de um conhecimento.' },
    flowId: { type: 'string', description: 'Fluxo que respondeu, quando respondeu um fluxo.' },
    blockId: { type: 'string', description: 'Bloco do fluxo em que a conversa está.' },
    path: { type: 'array', items: { type: 'string' }, description: 'Blocos percorridos, na ordem; vazio quando nenhum fluxo respondeu.' },
    matchScore: { type: 'number', description: 'Força da correspondência entre a pergunta e o que foi usado.' },
    fallbackReason: {
      type: 'string',
      enum: [
        'ciclo_de_execucao',
        'ligacao_invalida',
        'ramo_nao_definido',
        'mais_de_um_fluxo',
        'mais_de_um_contexto',
        'pergunta_incompleta',
        'correspondencia_insuficiente',
        'assistente_desativado',
        'assistente_nao_publicado',
      ],
      description:
        'Por que a resposta alternativa foi usada (fluxo incompleto, ligação quebrada, mais de uma opção, pergunta curta, assistente desligado ou nunca publicado). Ausente quando um fluxo respondeu por inteiro.',
    },
  },
}

// Rascunho do assistente como o editor recebe: é a parte editável, nunca a cópia publicada.
const rascunhoDoAssistente = {
  type: 'object',
  required: ['identity', 'contexts', 'flows', 'testCases', 'enabled', 'usePortfolioKnowledge'],
  additionalProperties: false,
  properties: {
    identity: { $ref: 'AssistantIdentity#' },
    contexts: { type: 'array', items: { $ref: 'AssistantContext#' } },
    flows: { type: 'array', items: { $ref: 'AssistantFlow#' } },
    testCases: { type: 'array', items: { $ref: 'AssistantTestCase#' } },
    enabled: { type: 'boolean' },
    usePortfolioKnowledge: { type: 'boolean' },
  },
}

// Um cenário executado: o caso como foi salvo + o que o motor respondeu.
const resultadoDoCenario = {
  type: 'object',
  required: ['id', 'question', 'expectedContains', 'passou', 'resultado'],
  additionalProperties: false,
  properties: {
    id: { type: 'string', examples: ['teste-contato'] },
    question: { type: 'string', examples: ['Qual é o e-mail?'] },
    expectedContains: { type: 'string', examples: ['e-mail'] },
    passou: { type: 'boolean', description: 'true quando a resposta contém o trecho esperado (ignorando maiúsculas e espaços).' },
    resultado: respostaDoAssistente,
  },
}

interface RascunhoAssistenteBody {
  revisaoEsperada: number
  identidade: AssistantIdentity
  conhecimentos: AssistantConfig['contexts']
  fluxos: AssistantFlow[]
  testes: AssistantTestCase[]
  enabled?: boolean
  usePortfolioKnowledge?: boolean
}

// Limite simples por visitante: no máximo N perguntas por minuto para cada par (IP, site). Fica só em memória e não exige
// dependência nova; protege o motor de respostas de abuso sem atrapalhar uma conversa normal.
const JANELA_DO_LIMITE_MS = 60_000
const limiteDePerguntasPorMinuto = () => Number(process.env.ASSISTENTE_LIMITE_POR_MINUTO) || 30
const contagemDePerguntas = new Map<string, { inicio: number; total: number }>()

export const excedeuLimiteDePerguntas = (chave: string, agora = Date.now()) => {
  if (contagemDePerguntas.size > 5000) {
    for (const [antiga, janela] of contagemDePerguntas) if (agora - janela.inicio > JANELA_DO_LIMITE_MS) contagemDePerguntas.delete(antiga)
  }
  const atual = contagemDePerguntas.get(chave)
  if (!atual || agora - atual.inicio > JANELA_DO_LIMITE_MS) {
    contagemDePerguntas.set(chave, { inicio: agora, total: 1 })
    return false
  }
  atual.total += 1
  return atual.total > limiteDePerguntasPorMinuto()
}

const RESPOSTA_DE_LIMITE = { code: 'MUITAS_PERGUNTAS', message: 'Muitas perguntas em pouco tempo. Aguarde um minuto e tente de novo.' }

export const registerAssistantRoutes = async (
  app: FastifyInstance,
  repositorioPlataforma: RepositorioPlataforma,
  // Com ele, o assistente público respeita a suspensão do site (trial vencido ou suspensão manual).
  assinaturas?: ServicoAssinaturas,
) => {
  const portfolios = new PortfolioUsuarioService(repositorioPlataforma, assinaturas)

  app.get(
    '/api/v1/me/assistant',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Retorna o rascunho do assistente da conta',
        description: privateDoc('A identidade vem da sessão. Testes e rascunhos nunca são expostos ao visitante.'),
        security: secured,
        querystring: consultaDoSite,
        response: {
          200: {
            type: 'object',
            required: ['revisao', 'rascunho', 'publicadoEm'],
            additionalProperties: false,
            properties: {
              revisao: { type: 'integer', minimum: 1, description: 'Revisão atual do site; é o revisaoEsperada do próximo salvamento.' },
              rascunho: rascunhoDoAssistente,
              publicadoEm: { type: ['string', 'null'], format: 'date-time', description: 'Data da última publicação do assistente, ou null se nunca foi publicado.' },
            },
          },
          401: err401,
        },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      return {
        revisao: portfolio.revisao,
        rascunho: prepararRascunhoAssistente(portfolio.conteudo),
        publicadoEm: portfolio.conteudo.assistant.published?.publishedAt ?? null,
      }
    },
  )

  app.put<{ Body: RascunhoAssistenteBody }>(
    '/api/v1/me/assistant',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Salva o rascunho do assistente',
        description: privateDoc('Salva identidade, conhecimentos, fluxos e testes sem alterar a versão pública.'),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object',
          required: ['revisaoEsperada', 'identidade', 'conhecimentos', 'fluxos', 'testes'],
          additionalProperties: false,
          properties: {
            revisaoEsperada: { type: 'integer', minimum: 1 },
            identidade: { $ref: 'AssistantIdentity#' },
            conhecimentos: { type: 'array', maxItems: 100, items: { $ref: 'AssistantContext#' } },
            fluxos: { type: 'array', items: { $ref: 'AssistantFlow#' } },
            testes: { type: 'array', items: { $ref: 'AssistantTestCase#' } },
            enabled: { type: 'boolean', description: 'Liga ou desliga o assistente.' },
            usePortfolioKnowledge: { type: 'boolean', description: 'Permite usar o conteúdo público do portfólio além dos fluxos.' },
          },
        },
        response: { 200: siteDaDona(), 400: err400, 401: err401, 409: err409Revision },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      const fluxos = normalizarFluxosAssistente(request.body.fluxos, request.body.conhecimentos)
      const erros = validarFluxosAssistente(fluxos, request.body.conhecimentos)
      if (erros.length) return reply.code(400).send({ code: 'FLUXO_INVALIDO', message: erros.join(' ') })
      const conteudo = structuredClone(portfolio.conteudo)
      conteudo.assistant = {
        ...conteudo.assistant,
        greeting: request.body.identidade.welcomeMessage,
        suggestions: request.body.identidade.suggestions,
        contexts: request.body.conhecimentos,
        identity: request.body.identidade,
        flows: fluxos,
        testCases: request.body.testes,
        enabled: request.body.enabled ?? portfolio.conteudo.assistant.enabled ?? true,
        usePortfolioKnowledge:
          request.body.usePortfolioKnowledge ?? portfolio.conteudo.assistant.usePortfolioKnowledge ?? true,
      }
      // Rascunho do assistente: nunca muda a versão pública do site.
      return portfolios.salvar(sessao.usuarioId, request.body.revisaoEsperada, conteudo, false, enderecoDaConsulta(request))
    },
  )

  app.post<{ Body: { revisaoEsperada: number } }>(
    '/api/v1/me/assistant/gerar-fluxos',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Adiciona conversas a partir do portfólio',
        description: privateDoc(
          'Cria somente os fluxos que ainda faltam usando perfil, experiência, competências, projetos, formação, destaques e contato. Fluxos existentes e editados são preservados.',
        ),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object', required: ['revisaoEsperada'], additionalProperties: false,
          properties: { revisaoEsperada: { type: 'integer', minimum: 1 } },
        },
        response: {
          200: siteDaDona({
            extras: {
              rascunho: rascunhoDoAssistente,
              adicionados: { type: 'integer', minimum: 0, description: 'Quantos fluxos novos o portfólio rendeu; zero quando já estavam todos lá.' },
            },
          }),
          401: err401,
          409: err409Revision,
        },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      const rascunhoAtual = prepararRascunhoAssistente(portfolio.conteudo)
      const resultado = adicionarFluxosDoPortfolio(portfolio.conteudo, rascunhoAtual.flows)
      if (!resultado.adicionados) {
        // Nada mudou: devolve o site como ele está, para a resposta ter sempre o mesmo contrato.
        return { ...portfolio, rascunho: rascunhoAtual, adicionados: 0 }
      }
      const conteudo = structuredClone(portfolio.conteudo)
      conteudo.assistant.flows = resultado.fluxos
      const salvo = await portfolios.salvar(
        sessao.usuarioId,
        request.body.revisaoEsperada,
        conteudo,
        false,
        enderecoDaConsulta(request),
      )
      return {
        ...salvo,
        rascunho: prepararRascunhoAssistente(salvo.conteudo),
        adicionados: resultado.adicionados,
      }
    },
  )

  app.post<{ Body: { revisaoEsperada: number } }>(
    '/api/v1/me/assistant/publish',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Publica o rascunho do assistente',
        description: privateDoc('Valida os fluxos e cria uma cópia pública. O rascunho continua editável.'),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object', required: ['revisaoEsperada'], additionalProperties: false,
          properties: { revisaoEsperada: { type: 'integer', minimum: 1 } },
        },
        response: { 200: siteDaDona(), 400: err400, 401: err401, 409: err409Revision },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      try {
        const conteudo = structuredClone(portfolio.conteudo)
        conteudo.assistant.published = publicarAssistente(conteudo)
        return portfolios.salvarAssistentePublicado(sessao.usuarioId, request.body.revisaoEsperada, conteudo, enderecoDaConsulta(request))
      } catch (erro: any) {
        if (erro.message?.startsWith('FLUXO_INVALIDO:')) {
          return reply.code(400).send({ code: 'FLUXO_INVALIDO', message: erro.message.slice(15).replaceAll('|', ' ') })
        }
        throw erro
      }
    },
  )

  app.post<{ Body: AssistantMessageRequest }>(
    '/api/v1/me/assistant/lab/message',
    {
      schema: {
        tags: ['Assistant'], summary: 'Testa uma mensagem no rascunho',
        description: privateDoc('Retorna intenção, contexto, caminho e motivo da resposta alternativa.'),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object', required: ['message'], additionalProperties: false,
          properties: {
            message: { type: 'string', minLength: 1, maxLength: 1000 },
            recentContextId: { type: 'string', maxLength: 120 },
            recentBlockId: { type: 'string', maxLength: 120 },
            flowId: { type: 'string', maxLength: 120 },
          },
        },
        response: { 200: respostaDoAssistente, 400: err400, 401: err401 },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      return answerFromPortfolio(request.body.message, portfolio.conteudo, {
        useDraft: true,
        ignorarAtivacao: true,
        recentContextId: request.body.recentContextId,
        recentBlockId: request.body.recentBlockId,
        flowId: request.body.flowId,
      })
    },
  )

  app.post(
    '/api/v1/me/assistant/lab/tests',
    {
      schema: {
        tags: ['Assistant'], summary: 'Executa os cenários do laboratório',
        description: privateDoc('Compara respostas normalizadas e informa PASS ou FAIL para cada cenário.'),
        security: secured,
        querystring: consultaDoSite,
        response: {
          200: {
            type: 'object',
            required: ['total', 'passou', 'falhou', 'resultados'],
            additionalProperties: false,
            properties: {
              total: { type: 'integer', minimum: 0, description: 'Quantidade de cenários salvos no rascunho.' },
              passou: { type: 'integer', minimum: 0, description: 'Cenários cuja resposta contém o trecho esperado.' },
              falhou: { type: 'integer', minimum: 0, description: 'Cenários que não contêm o trecho esperado.' },
              resultados: { type: 'array', items: resultadoDoCenario, description: 'Um item por cenário, na ordem em que estão salvos.' },
            },
          },
          401: err401,
        },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      const resultados = executarLaboratorio(portfolio.conteudo)
      return {
        total: resultados.length,
        passou: resultados.filter((item) => item.passou).length,
        falhou: resultados.filter((item) => !item.passou).length,
        resultados,
      }
    },
  )

  app.post<{ Params: { endereco: string }; Body: AssistantMessageRequest }>(
    '/api/v1/sites/:endereco/assistant/messages',
    {
      schema: {
        tags: ['Assistant'], summary: 'Conversa com o assistente publicado de um portfólio',
        description: publicDoc('Usa somente a versão publicada e os dados públicos do portfólio indicado.'),
        params: {
          type: 'object', required: ['endereco'],
          properties: { endereco: { type: 'string', minLength: 1, maxLength: 80 } },
        },
        body: {
          type: 'object', required: ['message'], additionalProperties: false,
          properties: {
            message: { type: 'string', minLength: 1, maxLength: 1000 },
            recentContextId: { type: 'string', maxLength: 120 },
            recentBlockId: { type: 'string', maxLength: 120 },
            flowId: { type: 'string', maxLength: 120 },
          },
        },
        response: { 200: respostaDoAssistente, 400: err400, 403: { $ref: 'ErrorResponse#' }, 404: { $ref: 'ErrorResponse#' }, 429: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      if (excedeuLimiteDePerguntas(`${request.ip}|${request.params.endereco}`)) return reply.code(429).send(RESPOSTA_DE_LIMITE)
      try {
        const portfolio = await portfolios.buscarPublicado(request.params.endereco)
        return answerFromPortfolio(request.body.message, portfolio.conteudo, {
          recentContextId: request.body.recentContextId,
          recentBlockId: request.body.recentBlockId,
          flowId: request.body.flowId,
        })
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'SITE_SUSPENSO') {
          return reply.code(403).send({ code: 'SITE_SUSPENSO', message: 'Este site está temporariamente indisponível.' })
        }
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(404).send({ code: erro.codigo, message: 'Portfólio não encontrado.' })
        }
        throw erro
      }
    },
  )
}
