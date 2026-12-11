// Rotas HTTP para gerenciamento de domínios personalizados.
//
// Todas as rotas autenticadas exigem que o domínio pertença à conta autenticada.
// A resolução multi-tenant (servir o site pelo domínio customizado) fica em aplicacao.ts.

import type { FastifyInstance } from 'fastify'
import type { RepositorioPlataforma } from '../../../compartilhado/banco/contrato-do-repositorio.js'
import type { DadosSessao } from '../../../compartilhado/contratos.js'
import { ServicoDominios, ErroDominio } from './servico-dominios.js'

export const registerDominioRoutes = async (
  app: FastifyInstance,
  repositorio: RepositorioPlataforma,
) => {
  const servico = new ServicoDominios(repositorio)

  function tratarErroDominio(err: unknown, reply: any) {
    if (err instanceof ErroDominio) {
      const statusMap: Record<string, number> = {
        DOMINIO_INVALIDO: 400,
        DOMINIO_NAO_DISPONIVEL: 403,
        DOMINIO_EM_USO: 409,
        DOMINIO_RESERVADO: 403,
        LIMITE_DE_DOMINIOS_CONTA: 403,
        LIMITE_DE_DOMINIOS_SITE: 403,
        PORTFOLIO_NAO_ENCONTRADO: 404,
        DOMINIO_NAO_ENCONTRADO: 404,
        SEM_PERMISSAO: 403,
        DOMINIO_NAO_VERIFICADO: 400,
      }
      const status = statusMap[err.codigo] ?? 500
      return reply.status(status).send({ code: err.codigo, message: err.message })
    }
    throw err
  }

  // --- Listar domínios do site ---
  app.get<{ Querystring: { portfolioId?: string } }>(
    '/api/v1/me/dominios',
    {
      schema: {
        tags: ['Domínios'],
        summary: 'Lista domínios personalizados',
        description: 'Lista todos os domínios personalizados da conta. Se portfolioId for informado, filtra pelo site.',
        security: [{ bearerAuth: [] }],
        querystring: {
          type: 'object',
          properties: {
            portfolioId: { type: 'string', format: 'uuid' },
          },
        },
        response: {
          200: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['id', 'portfolioId', 'nome', 'tipoDominio', 'statusVerificacao', 'statusCertificado', 'ehPrincipal', 'redirecionaPara', 'ultimaFalha', 'criadoEm', 'atualizadoEm'],
              properties: {
                id: { type: 'string' },
                portfolioId: { type: 'string' },
                nome: { type: 'string' },
                tipoDominio: { type: 'string', enum: ['apex', 'subdomain'] },
                statusVerificacao: { type: 'string', enum: ['pendente', 'verificado', 'falhou'] },
                statusCertificado: { type: 'string', enum: ['pendente', 'em_emissao', 'ativo', 'falhou'] },
                ehPrincipal: { type: 'boolean' },
                redirecionaPara: { type: 'string', nullable: true },
                ultimaFalha: { type: 'string', nullable: true },
                criadoEm: { type: 'string' },
                atualizadoEm: { type: 'string' },
              },
            },
          },
          401: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const { usuarioId } = await request.jwtVerify<DadosSessao>()
      const { portfolioId } = request.query

      try {
        const dominios = portfolioId
          ? await servico.listarDoPortfolio(usuarioId, portfolioId)
          : await servico.listarDoUsuario(usuarioId)

        return reply.send(dominios.map(d => ({
          id: d.id,
          portfolioId: d.portfolioId,
          nome: d.nome,
          tipoDominio: d.tipoDominio,
          statusVerificacao: d.statusVerificacao,
          statusCertificado: d.statusCertificado,
          ehPrincipal: d.ehPrincipal,
          redirecionaPara: d.redirecionaPara ?? null,
          ultimaFalha: d.ultimaFalha ?? null,
          criadoEm: d.criadoEm,
          atualizadoEm: d.atualizadoEm,
        })))
      } catch (err) {
        return tratarErroDominio(err, reply)
      }
    },
  )

  // --- Adicionar domínio ---
  app.post<{ Body: { portfolioId: string; nome: string } }>(
    '/api/v1/me/dominios',
    {
      schema: {
        tags: ['Domínios'],
        summary: 'Conecta um domínio personalizado',
        description: 'Adiciona um domínio personalizado ao site. O domínio deve ser válido e não estar em uso por outra conta. Após adicionar, configure os registros DNS conforme as instruções e verifique a propriedade.',
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          required: ['portfolioId', 'nome'],
          properties: {
            portfolioId: { type: 'string', format: 'uuid' },
            nome: { type: 'string', minLength: 3, maxLength: 253 },
          },
        },
        response: {
          201: {
            type: 'object',
            additionalProperties: false,
            required: ['id', 'portfolioId', 'nome', 'tipoDominio', 'codigoVerificacao', 'statusVerificacao', 'statusCertificado', 'ehPrincipal', 'criadoEm'],
            properties: {
              id: { type: 'string' },
              portfolioId: { type: 'string' },
              nome: { type: 'string' },
              tipoDominio: { type: 'string' },
              codigoVerificacao: { type: 'string' },
              statusVerificacao: { type: 'string' },
              statusCertificado: { type: 'string' },
              ehPrincipal: { type: 'boolean' },
              criadoEm: { type: 'string' },
            },
          },
          400: { $ref: 'ErrorResponse#' },
          401: { $ref: 'ErrorResponse#' },
          403: { $ref: 'ErrorResponse#' },
          409: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const { usuarioId } = await request.jwtVerify<DadosSessao>()
      const { portfolioId, nome } = request.body

      try {
        const dominio = await servico.adicionarDominio(usuarioId, portfolioId, nome)
        return reply.status(201).send({
          id: dominio.id,
          portfolioId: dominio.portfolioId,
          nome: dominio.nome,
          tipoDominio: dominio.tipoDominio,
          codigoVerificacao: dominio.codigoVerificacao,
          statusVerificacao: dominio.statusVerificacao,
          statusCertificado: dominio.statusCertificado,
          ehPrincipal: dominio.ehPrincipal,
          criadoEm: dominio.criadoEm,
        })
      } catch (err) {
        return tratarErroDominio(err, reply)
      }
    },
  )

  // --- Verificar propriedade ---
  app.post<{ Params: { id: string } }>(
    '/api/v1/me/dominios/:id/verificar',
    {
      schema: {
        tags: ['Domínios'],
        summary: 'Verifica propriedade do domínio',
        description: 'Verifica se o registro TXT de propriedade está configurado corretamente no DNS. O código de verificação deve estar em _prumo-verify.<domínio>.',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: {
          200: {
            type: 'object',
            additionalProperties: false,
            required: ['verificado'],
            properties: {
              verificado: { type: 'boolean' },
              motivo: { type: 'string', nullable: true },
            },
          },
          401: { $ref: 'ErrorResponse#' },
          404: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const { usuarioId } = await request.jwtVerify<DadosSessao>()
      const { id } = request.params

      try {
        const resultado = await servico.verificarPropriedade(usuarioId, id)
        return reply.send(resultado)
      } catch (err) {
        return tratarErroDominio(err, reply)
      }
    },
  )

  // --- Diagnóstico completo ---
  app.get<{ Params: { id: string } }>(
    '/api/v1/me/dominios/:id/diagnostico',
    {
      schema: {
        tags: ['Domínios'],
        summary: 'Diagnóstico do domínio',
        description: 'Retorna o diagnóstico completo do domínio: verificação de propriedade, propagação DNS, status do certificado SSL e instruções de configuração.',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: {
          200: {
            type: 'object',
            additionalProperties: false,
            required: ['dominio', 'verificacao', 'dns', 'certificado', 'instrucoesDns'],
            properties: {
              dominio: { type: 'object', additionalProperties: true },
              verificacao: { type: 'object', additionalProperties: true },
              dns: { type: 'object', additionalProperties: true },
              certificado: { type: 'object', additionalProperties: true },
              instrucoesDns: { type: 'array', items: { type: 'object', additionalProperties: true } },
            },
          },
          401: { $ref: 'ErrorResponse#' },
          404: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const { usuarioId } = await request.jwtVerify<DadosSessao>()
      const { id } = request.params

      try {
        const diagnostico = await servico.diagnosticar(usuarioId, id)
        return reply.send(diagnostico)
      } catch (err) {
        return tratarErroDominio(err, reply)
      }
    },
  )

  // --- Instruções de DNS ---
  app.get<{ Params: { id: string } }>(
    '/api/v1/me/dominios/:id/instrucoes',
    {
      schema: {
        tags: ['Domínios'],
        summary: 'Instruções de configuração DNS',
        description: 'Retorna as instruções de DNS para o usuário configurar o domínio no registrador.',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: {
          200: {
            type: 'object',
            additionalProperties: false,
            required: ['dominio', 'tipoDominio', 'registros', 'documentacaoUrl'],
            properties: {
              dominio: { type: 'string' },
              tipoDominio: { type: 'string' },
              registros: { type: 'array', items: { type: 'object', additionalProperties: true } },
              documentacaoUrl: { type: 'string' },
            },
          },
          401: { $ref: 'ErrorResponse#' },
          404: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const { usuarioId } = await request.jwtVerify<DadosSessao>()
      const { id } = request.params

      try {
        const instrucoes = await servico.instrucoesParaDominio(usuarioId, id)
        return reply.send(instrucoes)
      } catch (err) {
        return tratarErroDominio(err, reply)
      }
    },
  )

  // --- Definir como principal ---
  app.put<{ Params: { id: string } }>(
    '/api/v1/me/dominios/:id/principal',
    {
      schema: {
        tags: ['Domínios'],
        summary: 'Define domínio principal',
        description: 'Define o domínio como o principal do site. O domínio deve estar verificado. O domínio principal é usado nos links públicos e canônicos.',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: {
          200: { type: 'object', additionalProperties: false, required: ['ok'], properties: { ok: { type: 'boolean' } } },
          400: { $ref: 'ErrorResponse#' },
          401: { $ref: 'ErrorResponse#' },
          404: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const { usuarioId } = await request.jwtVerify<DadosSessao>()
      const { id } = request.params

      try {
        await servico.definirPrincipal(usuarioId, id)
        return reply.send({ ok: true })
      } catch (err) {
        return tratarErroDominio(err, reply)
      }
    },
  )

  // --- Configurar redirecionamento ---
  app.put<{ Params: { id: string }; Body: { redirecionaPara: string | null } }>(
    '/api/v1/me/dominios/:id/redirecionamento',
    {
      schema: {
        tags: ['Domínios'],
        summary: 'Configura redirecionamento do domínio',
        description: 'Configura o domínio para redirecionar para outro domínio. Use null para remover o redirecionamento.',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        body: {
          type: 'object',
          required: ['redirecionaPara'],
          properties: {
            redirecionaPara: { type: 'string', nullable: true, maxLength: 253 },
          },
        },
        response: {
          200: {
            type: 'object',
            additionalProperties: false,
            required: ['id', 'nome', 'redirecionaPara'],
            properties: {
              id: { type: 'string' },
              nome: { type: 'string' },
              redirecionaPara: { type: 'string', nullable: true },
            },
          },
          400: { $ref: 'ErrorResponse#' },
          401: { $ref: 'ErrorResponse#' },
          404: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const { usuarioId } = await request.jwtVerify<DadosSessao>()
      const { id } = request.params
      const { redirecionaPara } = request.body

      try {
        const dominio = await servico.configurarRedirecionamento(usuarioId, id, redirecionaPara)
        return reply.send({
          id: dominio.id,
          nome: dominio.nome,
          redirecionaPara: dominio.redirecionaPara ?? null,
        })
      } catch (err) {
        return tratarErroDominio(err, reply)
      }
    },
  )

  // --- Remover domínio ---
  app.delete<{ Params: { id: string } }>(
    '/api/v1/me/dominios/:id',
    {
      schema: {
        tags: ['Domínios'],
        summary: 'Remove um domínio personalizado',
        description: 'Remove o domínio personalizado do site. O vínculo é removido do provedor de hospedagem e do repositório local. Se o domínio era o principal, outro domínio é promovido automaticamente.',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        response: {
          200: { type: 'object', additionalProperties: false, required: ['ok'], properties: { ok: { type: 'boolean' } } },
          401: { $ref: 'ErrorResponse#' },
          404: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const { usuarioId } = await request.jwtVerify<DadosSessao>()
      const { id } = request.params

      try {
        await servico.removerDominio(usuarioId, id)
        return reply.send({ ok: true })
      } catch (err) {
        return tratarErroDominio(err, reply)
      }
    },
  )
}
