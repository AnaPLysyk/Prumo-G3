import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { DadosSessao } from '../../compartilhado/contratos.js'
import { err400, err401, privateDoc, secured } from '../../compartilhado/documentos/documentos-openapi.js'
import { ErroServico, type ServicoServicos } from './servico-servicos.js'

const err403 = { $ref: 'ErrorResponse#' }

const solicitacaoSchema = {
  type: 'object',
  required: ['id', 'usuarioId', 'portfolioId', 'endereco', 'tipo', 'descricao', 'status', 'criadaEm', 'atualizadaEm'],
  // `resposta`, `respondidaEm` e `respondidaPor` ficam fora de `required`: a solicitação nasce sem
  // resposta e a chave é omitida do corpo até a administração responder (medido em T-013).
  additionalProperties: false,
  properties: {
    id: { type: 'string', format: 'uuid' },
    usuarioId: { type: 'string', format: 'uuid' },
    portfolioId: { type: 'string', format: 'uuid' },
    endereco: { type: 'string', description: 'Endereço público do site no momento da solicitação.', examples: ['padaria-da-maria'] },
    tipo: { type: 'string', enum: ['design', 'manutencao'] },
    descricao: { type: 'string', description: 'O que a dona do site pediu, em texto livre (10 a 1000 caracteres).' },
    status: { type: 'string', enum: ['solicitado', 'em_andamento', 'concluido', 'cancelado'] },
    resposta: { type: 'string', description: 'Resposta da administração; ausente enquanto ninguém respondeu.' },
    criadaEm: { type: 'string', format: 'date-time' },
    atualizadaEm: { type: 'string', format: 'date-time' },
    respondidaEm: { type: 'string', format: 'date-time' },
    respondidaPor: { type: 'string', format: 'uuid' },
  },
} as const

const mensagens: Record<string, [number, string]> = {
  CONTA_NAO_PERMITIDA: [400, 'Esta conta não pode solicitar serviços.'],
  TIPO_INVALIDO: [400, 'Escolha o tipo de serviço: design ou manutenção.'],
  DESCRICAO_INVALIDA: [400, 'Descreva o serviço em 10 a 1000 caracteres.'],
  PORTFOLIO_NAO_ENCONTRADO: [404, 'Site não encontrado nesta conta.'],
  SERVICO_NAO_INCLUSO: [403, 'Este serviço não está incluído no seu plano.'],
  SOLICITACAO_ABERTA: [409, 'Já existe uma solicitação de design em aberto para este site.'],
  LIMITE_DE_SOLICITACOES: [409, 'O limite de solicitações de manutenção em aberto do plano foi atingido.'],
  SOLICITACAO_NAO_ENCONTRADA: [404, 'Solicitação de serviço não encontrada.'],
  SOLICITACAO_NAO_CANCELAVEL: [409, 'Só é possível cancelar uma solicitação ainda não atendida.'],
  DADOS_INVALIDOS: [400, 'Informe um novo status, uma resposta ou os dois.'],
  STATUS_INVALIDO: [400, 'Status inválido para a resposta da administração.'],
  TRANSICAO_INVALIDA: [409, 'Esta mudança de status não é permitida.'],
  RESPOSTA_INVALIDA: [400, 'A resposta deve ter de 2 a 1000 caracteres.'],
}
// Códigos cuja mensagem explicativa vem do serviço (limite com o número do plano, transição, etc.).
const comMensagemDoServico = new Set(['DESCRICAO_INVALIDA', 'SERVICO_NAO_INCLUSO', 'SOLICITACAO_ABERTA', 'LIMITE_DE_SOLICITACOES', 'SOLICITACAO_NAO_CANCELAVEL', 'DADOS_INVALIDOS', 'TRANSICAO_INVALIDA', 'RESPOSTA_INVALIDA'])

export const registerServicosRoutes = async (
  app: FastifyInstance,
  servicos: ServicoServicos,
) => {
  const responderErro = (erro: unknown, reply: FastifyReply) => {
    if (erro instanceof ErroServico && mensagens[erro.codigo]) {
      const [status, mensagem] = mensagens[erro.codigo]
      return reply.code(status).send({ code: erro.codigo, message: comMensagemDoServico.has(erro.codigo) ? erro.message : mensagem })
    }
    throw erro
  }

  // A administradora é conferida no servidor a cada chamada: o papel vem do token, nunca do corpo.
  const exigirAdministradora = async (request: FastifyRequest, reply: FastifyReply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    if (sessao.papel !== 'administradora') {
      reply.code(403).send({ code: 'FORBIDDEN', message: 'Acesso exclusivo da administradora.' })
      return undefined
    }
    return sessao
  }

  // ---- Conta autenticada ----

  app.get('/api/v1/me/servicos', {
    schema: {
      tags: ['Servicos'],
      summary: 'Mostra os serviços previstos no plano e as solicitações da própria conta',
      description: privateDoc('Alimenta "Solicitações de serviço" em Minha conta. `designDisponivel` e `manutencaoDisponivel` vêm do plano contratado (cortesia e período gratuito não incluem serviços; assinatura vencida ou pendente também não). `limiteManutencao` é o teto de solicitações de manutenção em aberto. `solicitacoes` traz o histórico da conta, da mais recente para a mais antiga, com a resposta da administração.'),
      security: secured,
      response: {
        200: {
          type: 'object',
          required: ['designDisponivel', 'manutencaoDisponivel', 'limiteManutencao', 'solicitacoes'],
          additionalProperties: false,
          properties: {
            designDisponivel: { type: 'boolean' },
            manutencaoDisponivel: { type: 'boolean' },
            limiteManutencao: { type: 'integer' },
            solicitacoes: { type: 'array', items: solicitacaoSchema },
          },
        },
        401: err401,
      },
    },
  }, async (request) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    return servicos.minhasSolicitacoes(sessao.usuarioId)
  })

  app.post<{ Body: { tipo: 'design' | 'manutencao'; descricao: string; endereco?: string } }>('/api/v1/me/servicos', {
    schema: {
      tags: ['Servicos'],
      summary: 'Solicita um serviço de design ou manutenção para um site da conta',
      description: privateDoc('Cria a solicitação com status "solicitado" e avisa a administração por e-mail. O serviço precisa estar previsto no plano contratado (403 SERVICO_NAO_INCLUSO). Design: no máximo 1 solicitação aberta por site (409 SOLICITACAO_ABERTA). Manutenção: o limite de abertas do plano é conferido na criação (409 LIMITE_DE_SOLICITACOES); concluir ou cancelar libera vaga. Sem `endereco`, vale o site principal da conta. A solicitação não altera o site: a edição depende de autorização explícita da dona.'),
      security: secured,
      body: {
        type: 'object',
        required: ['tipo', 'descricao'],
        additionalProperties: false,
        properties: {
          tipo: { type: 'string', enum: ['design', 'manutencao'], examples: ['manutencao'] },
          descricao: { type: 'string', minLength: 10, maxLength: 1000, description: 'O que precisa ser feito, em texto livre.', examples: ['Atualizar os preços do cardápio e trocar a foto da capa.'] },
          endereco: { type: 'string', minLength: 1, maxLength: 80, description: 'Endereço do site da conta; sem ele, o site principal.' },
        },
      },
      response: {
        201: solicitacaoSchema,
        400: err400, 401: err401, 403: err403, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' },
      },
    },
  }, async (request, reply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    try {
      return reply.code(201).send(await servicos.solicitar(sessao.usuarioId, request.body))
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  app.post<{ Params: { id: string } }>('/api/v1/me/servicos/:id/cancelar', {
    schema: {
      tags: ['Servicos'],
      summary: 'Cancela uma solicitação de serviço ainda não atendida',
      description: privateDoc('Só a dona cancela, e só enquanto o status é "solicitado" (409 depois disso). Solicitação de outra conta é tratada como inexistente (404). Cancelar libera a vaga de manutenção e o site para um novo pedido de design.'),
      security: secured,
      params: { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } },
      response: { 200: solicitacaoSchema, 401: err401, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    try {
      return await servicos.cancelar(sessao.usuarioId, request.params.id)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  // ---- Administração comercial ----

  app.get('/api/v1/admin/comercial/servicos', {
    schema: {
      tags: ['Comercial'],
      summary: 'Lista as solicitações de serviço de todas as contas',
      description: privateDoc('Somente administradora. Da mais recente para a mais antiga, com `cliente` (nome e e-mail) para responder sem abrir outra tela. Alimenta a aba Serviços da área Comercial.'),
      security: secured,
      response: {
        200: {
          type: 'array',
          items: {
            type: 'object',
            // O contrato é fechado: o `cliente` é montado aqui, campo a campo, e nada além do
            // SolicitacaoServico + cliente chega à tela Comercial.
            additionalProperties: false,
            required: [...solicitacaoSchema.required, 'cliente'],
            properties: {
              ...solicitacaoSchema.properties,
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
    return servicos.listarParaAdministracao()
  })

  app.put<{ Params: { id: string }; Body: { status?: 'em_andamento' | 'concluido' | 'cancelado'; resposta?: string } }>('/api/v1/admin/comercial/servicos/:id', {
    schema: {
      tags: ['Comercial'],
      summary: 'Responde ou muda o status de uma solicitação de serviço',
      description: privateDoc('Somente administradora. Informe `status`, `resposta` ou os dois. Transições: solicitado → em andamento/concluído/cancelado; em andamento → concluído/cancelado; concluído e cancelado são finais (409 TRANSICAO_INVALIDA). Repetir o status atual é permitido para só acrescentar resposta. A mudança fica na auditoria comercial (antes/depois) e a dona recebe aviso por e-mail. Responder não edita o site: a edição continua dependendo de autorização explícita.'),
      security: secured,
      params: { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } },
      body: {
        type: 'object',
        additionalProperties: false,
        properties: {
          status: { type: 'string', enum: ['em_andamento', 'concluido', 'cancelado'], examples: ['em_andamento'] },
          resposta: { type: 'string', minLength: 2, maxLength: 1000, description: 'Resposta da administração à dona do site.', examples: ['Começamos hoje; entregamos até sexta.'] },
        },
      },
      response: { 200: solicitacaoSchema, 400: err400, 401: err401, 403: err403, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try {
      return await servicos.responder({ id: sessao.usuarioId }, request.params.id, request.body ?? {})
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })
}