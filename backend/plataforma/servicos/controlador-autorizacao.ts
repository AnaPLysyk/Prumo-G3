import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { DadosSessao } from '../../compartilhado/contratos.js'
import type { PortfolioDocument } from '../../compartilhado/tipos.js'
import { err400, err401, privateDoc, secured, siteDaDona } from '../../compartilhado/documentos/documentos-openapi.js'
import { ErroPortfolioUsuario } from '../../sites-gerados/publicacao/servico-usuario.js'
import { ErroAutorizacao, type ServicoAutorizacao } from './servico-autorizacao.js'

const err403 = { $ref: 'ErrorResponse#' }

const autorizacaoSchema = {
  type: 'object',
  required: ['id', 'usuarioId', 'portfolioId', 'endereco', 'concedidaPor', 'prazoEm', 'criadaEm'],
  // `revogadaEm`/`revogadaPor` só existem depois de POST /me/autorizacoes/{id}/revogar; a autorização
  // ativa omite as duas chaves (medido em T-013), por isso ficam fora de `required`.
  additionalProperties: false,
  properties: {
    id: { type: 'string', format: 'uuid' },
    usuarioId: { type: 'string', format: 'uuid', description: 'Dona do site.' },
    portfolioId: { type: 'string', format: 'uuid' },
    endereco: { type: 'string', description: 'Endereço público do site autorizado.', examples: ['padaria-da-maria'] },
    concedidaPor: { type: 'string', format: 'uuid' },
    prazoEm: { type: 'string', format: 'date-time', description: 'Fim do prazo; depois dele a autorização não vale mais.' },
    revogadaEm: { type: 'string', format: 'date-time' },
    revogadaPor: { type: 'string', format: 'uuid' },
    criadaEm: { type: 'string', format: 'date-time' },
  },
} as const

const mensagens: Record<string, [number, string]> = {
  CONTA_NAO_PERMITIDA: [400, 'Esta conta não concede autorização de edição.'],
  PRAZO_INVALIDO: [400, 'Informe uma data futura para o fim da autorização.'],
  PORTFOLIO_NAO_ENCONTRADO: [404, 'Site não encontrado nesta conta.'],
  AUTORIZACAO_JA_ATIVA: [409, 'Já existe uma autorização ativa para este site.'],
  AUTORIZACAO_NAO_ENCONTRADA: [404, 'Autorização não encontrada.'],
  AUTORIZACAO_JA_REVOGADA: [409, 'Esta autorização já foi revogada.'],
  SITE_NAO_ENCONTRADO: [404, 'Site não encontrado.'],
  AUTORIZACAO_NECESSARIA: [403, 'A dona do site não autorizou a edição deste site, ou a autorização venceu/foi revogada.'],
}
const comMensagemDoServico = new Set(['PRAZO_INVALIDO', 'AUTORIZACAO_JA_ATIVA', 'AUTORIZACAO_JA_REVOGADA', 'AUTORIZACAO_NECESSARIA'])

export const registerAutorizacaoRoutes = async (
  app: FastifyInstance,
  autorizacao: ServicoAutorizacao,
) => {
  const responderErro = (erro: unknown, reply: FastifyReply) => {
    if (erro instanceof ErroAutorizacao && mensagens[erro.codigo]) {
      const [status, mensagem] = mensagens[erro.codigo]
      return reply.code(status).send({ code: erro.codigo, message: comMensagemDoServico.has(erro.codigo) ? erro.message : mensagem })
    }
    // As regras de salvamento da dona valem igual na edição administrativa.
    if (erro instanceof ErroPortfolioUsuario) {
      if (erro.codigo === 'CONFLITO_REVISAO') return reply.code(409).send({ code: erro.codigo, message: 'O portfólio mudou. Recarregue antes de salvar.' })
      if (erro.codigo === 'ELEMENTOS_INVALIDOS') return reply.code(400).send({ code: erro.codigo, message: erro.message })
      if (erro.codigo === 'ASSINATURA_NECESSARIA') return reply.code(402).send({ code: erro.codigo, message: 'Esta conta não está autorizada a publicar. A dona precisa contratar um plano ou receber a liberação da administração.' })
      if (erro.codigo === 'CONTA_SUSPENSA') return reply.code(403).send({ code: erro.codigo, message: 'Esta conta está suspensa e não pode publicar. Reative a conta antes.' })
      if (erro.codigo === 'LIMITE_DE_PUBLICACAO') return reply.code(409).send({ code: erro.codigo, message: 'A conta já está no limite de sites publicados do plano.' })
      return reply.code(404).send({ code: erro.codigo, message: 'Site não encontrado.' })
    }
    throw erro
  }

  const exigirAdministradora = async (request: FastifyRequest, reply: FastifyReply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    if (sessao.papel !== 'administradora') {
      reply.code(403).send({ code: 'FORBIDDEN', message: 'Acesso exclusivo da administradora.' })
      return undefined
    }
    return sessao
  }

  // ---- Conta autenticada (a dona do site) ----

  app.get('/api/v1/me/autorizacoes', {
    schema: {
      tags: ['Autorizacao'],
      summary: 'Lista as autorizações de edição concedidas pela própria conta',
      description: privateDoc('Alimenta "Autorização de edição" em Minha conta. Da mais recente para a mais antiga; `revogadaEm` preenchida é histórico. Uma autorização vale enquanto não revogada e dentro do prazo (`prazoEm`).'),
      security: secured,
      response: { 200: { type: 'array', items: autorizacaoSchema }, 401: err401 },
    },
  }, async (request) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    return autorizacao.minhasAutorizacoes(sessao.usuarioId)
  })

  app.post<{ Body: { endereco?: string; prazoEm: string } }>('/api/v1/me/autorizacoes', {
    schema: {
      tags: ['Autorizacao'],
      summary: 'Concede à administração autorização para editar UM site, com prazo',
      description: privateDoc('Autorização explícita, limitada ao site informado (sem `endereco`, o site principal) e ao prazo (`prazoEm`, data futura). Não há compartilhamento de senhas: a administração usa rota própria que confere esta autorização a cada acesso. No máximo 1 autorização ativa por site (409 AUTORIZACAO_JA_ATIVA); conceder sobre uma autorização já vencida a encerra e cria a nova. A concessão fica na auditoria comercial e a administração recebe aviso por e-mail.'),
      security: secured,
      body: {
        type: 'object',
        required: ['prazoEm'],
        additionalProperties: false,
        properties: {
          endereco: { type: 'string', minLength: 1, maxLength: 80, description: 'Endereço do site da conta; sem ele, o site principal.' },
          prazoEm: { type: 'string', format: 'date-time', description: 'Fim do prazo da autorização (data futura).', examples: ['2026-12-31T23:59:59.000Z'] },
        },
      },
      response: {
        201: autorizacaoSchema,
        400: err400, 401: err401, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' },
      },
    },
  }, async (request, reply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    try {
      return reply.code(201).send(await autorizacao.conceder(sessao.usuarioId, request.body))
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  app.post<{ Params: { id: string } }>('/api/v1/me/autorizacoes/:id/revogar', {
    schema: {
      tags: ['Autorizacao'],
      summary: 'Revoga uma autorização de edição concedida pela conta',
      description: privateDoc('Só a dona revoga as próprias autorizações; autorização de outra conta é tratada como inexistente (404). Revogar encerra o acesso administrativo imediatamente (409 se já revogada). A revogação fica na auditoria comercial e a administração recebe aviso por e-mail.'),
      security: secured,
      params: { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } },
      response: { 200: autorizacaoSchema, 401: err401, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    try {
      return await autorizacao.revogar(sessao.usuarioId, request.params.id)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  // ---- Administração: ver e usar a autorização ----

  app.get('/api/v1/admin/comercial/autorizacoes', {
    schema: {
      tags: ['Comercial'],
      summary: 'Lista as autorizações de edição de todas as contas',
      description: privateDoc('Somente administradora. Cada item traz `cliente` (nome e e-mail) e `situacao` (ativa, vencida ou revogada). Só autorizações ativas permitem ler/editar o site pelas rotas dedicadas.'),
      security: secured,
      response: {
        200: {
          type: 'array',
          items: {
            type: 'object',
            // Contrato fechado: só os campos de AutorizacaoEdicao + `situacao` + `cliente`,
            // exatamente o que `listarParaAdministracao` monta.
            additionalProperties: false,
            required: [...autorizacaoSchema.required, 'situacao', 'cliente'],
            properties: {
              ...autorizacaoSchema.properties,
              situacao: { type: 'string', enum: ['ativa', 'vencida', 'revogada'] },
              cliente: {
                type: 'object',
                additionalProperties: false,
                required: ['nome', 'email'],
                properties: { nome: { type: 'string' }, email: { type: 'string' } },
              },
            },
          },
        },
        401: err401, 403: err403,
      },
    },
  }, async (request, reply) => {
    if (!(await exigirAdministradora(request, reply))) return
    return autorizacao.listarParaAdministracao()
  })

  app.get<{ Params: { endereco: string } }>('/api/v1/admin/comercial/sites/:endereco', {
    schema: {
      tags: ['Comercial'],
      summary: 'Lê o rascunho de um site com autorização de edição ativa',
      description: privateDoc('Somente administradora, e só com autorização ativa da dona para ESTE site (não revogada, prazo vigente): sem ela a resposta é 403 AUTORIZACAO_NECESSARIA e nada é devolvido. Endereço inexistente responde 404. Não há acesso irrestrito às contas.'),
      security: secured,
      params: { type: 'object', required: ['endereco'], properties: { endereco: { type: 'string', minLength: 1, maxLength: 80 } } },
      response: {
        200: siteDaDona({ aliases: true }),
        401: err401, 403: err403, 404: { $ref: 'ErrorResponse#' },
      },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try {
      return await autorizacao.lerSite(sessao.usuarioId, request.params.endereco)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  app.put<{ Params: { endereco: string }; Body: { revisaoEsperada: number; conteudo: PortfolioDocument; publicado: boolean } }>('/api/v1/admin/comercial/sites/:endereco', {
    // O site pode levar imagens importadas; o mesmo teto da rota da dona.
    bodyLimit: 8 * 1024 * 1024,
    schema: {
      tags: ['Comercial'],
      summary: 'Edita um site com autorização de edição ativa da dona',
      description: privateDoc('Somente administradora, e só com autorização ativa da dona para ESTE site (403 AUTORIZACAO_NECESSARIA sem grant vigente). O corpo é o mesmo de PUT /api/v1/me/sites/rascunho: `revisaoEsperada`, `conteudo` e `publicado`. As regras da dona continuam valendo (conflito de revisão 409, limite de publicação 409, assinatura necessária para publicar 402). Cada edição fica na auditoria comercial e a dona recebe aviso por e-mail. Sem compartilhamento de senhas ou acesso irrestrito.'),
      security: secured,
      params: { type: 'object', required: ['endereco'], properties: { endereco: { type: 'string', minLength: 1, maxLength: 80 } } },
      body: {
        type: 'object',
        required: ['revisaoEsperada', 'conteudo', 'publicado'],
        additionalProperties: false,
        properties: {
          revisaoEsperada: { type: 'integer', minimum: 1 },
          conteudo: { $ref: 'PortfolioDocument#' },
          publicado: { type: 'boolean', description: 'false: só salva o rascunho. true: salva e publica, sujeito às regras da conta da dona.' },
        },
      },
      response: {
        200: siteDaDona(),
        400: err400, 401: err401, 402: { $ref: 'ErrorResponse#' }, 403: err403,
        404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' },
      },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try {
      return await autorizacao.editarSite(sessao.usuarioId, request.params.endereco, request.body)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })
}