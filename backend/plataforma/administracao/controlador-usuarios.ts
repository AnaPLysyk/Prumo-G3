import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { DadosSessao, PapelUsuario, StatusUsuario } from '../../compartilhado/contratos.js'
import { ErroAssinatura, type ServicoAssinaturas } from '../assinaturas/servico-assinaturas.js'
import { err400, err401, privateDoc, secured } from '../../compartilhado/documentos/documentos-openapi.js'
import { assinaturaSchema, clienteComercialSchema, detalheUsuarioSchema, paginaDe, siteAdministrativoSchema, suspensaoDeSiteSchema } from '../../compartilhado/documentos/contratos-comerciais.js'
import { ErroAdministracao, type FiltroDeSites, type FiltroDeUsuarios, type ServicoAdministracao } from './servico-administracao.js'

const err403 = { $ref: 'ErrorResponse#' }
const err404 = { $ref: 'ErrorResponse#' }
const err409 = { $ref: 'ErrorResponse#' }

const mensagens: Record<string, [number, string]> = {
  CONTA_NAO_ENCONTRADA: [404, 'Conta não encontrada.'],
  CONTA_PROTEGIDA: [403, 'A conta da administradora não pode ser bloqueada, removida ou alterada por esta operação.'],
  CONTA_REMOVIDA: [409, 'Esta conta foi removida e não aceita mais alterações.'],
  JUSTIFICATIVA_INVALIDA: [400, 'Informe uma justificativa de 5 a 300 caracteres.'],
  CONFIRMACAO_INVALIDA: [400, 'Para remover a conta, digite exatamente o e-mail dela na confirmação.'],
  SITE_NAO_ENCONTRADO: [404, 'Site não encontrado.'],
  SITE_JA_SUSPENSO: [409, 'Este site já está suspenso.'],
  SITE_NAO_SUSPENSO: [409, 'Este site não está suspenso.'],
  PLANO_NAO_ENCONTRADO: [404, 'Plano não encontrado.'],
  PLANO_JA_CONTRATADO: [409, 'A conta já está neste plano.'],
  SEM_ASSINATURA_CONTRATADA: [409, 'Esta conta não tem assinatura contratada. Para liberar a publicação sem pagamento use a cortesia; para cobrar, a própria pessoa contrata em Minha assinatura.'],
  CONTA_NAO_PERMITIDA: [403, 'Esta operação não vale para a conta da administradora.'],
  CONTA_PROPRIA: [409, 'Você não pode alterar o seu próprio papel de administradora. Peça a outra administradora.'],
  CONTA_INATIVA: [409, 'Só uma conta ativa pode virar administradora. Desbloqueie a conta antes.'],
  ADMINISTRADORA_PRINCIPAL: [403, 'A administradora principal não pode perder o papel por esta tela.'],
  ULTIMA_ADMINISTRADORA: [409, 'A plataforma precisa de pelo menos uma administradora.'],
}

const paramId = { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } } as const
const corpoComJustificativa = (obrigatoria: boolean) => ({
  type: 'object',
  additionalProperties: false,
  ...(obrigatoria ? { required: ['justificativa'] } : {}),
  properties: { justificativa: { type: 'string', minLength: 5, maxLength: 300, description: 'Motivo da operação; fica na auditoria.', examples: ['Pedido da própria pessoa por e-mail.'] } },
}) as const

export const registerUsuarioRoutes = async (
  app: FastifyInstance,
  administracao: ServicoAdministracao,
  assinaturas: ServicoAssinaturas,
) => {
  // O papel vem do token, conferido a cada chamada; nunca do corpo nem da interface.
  const exigirAdministradora = async (request: FastifyRequest, reply: FastifyReply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    if (sessao.papel !== 'administradora') {
      reply.code(403).send({ code: 'FORBIDDEN', message: 'Acesso exclusivo da administradora.' })
      return undefined
    }
    return sessao
  }

  const responderErro = (erro: unknown, reply: FastifyReply) => {
    if ((erro instanceof ErroAdministracao || erro instanceof ErroAssinatura) && mensagens[erro.codigo]) {
      const [status, mensagem] = mensagens[erro.codigo]
      return reply.code(status).send({ code: erro.codigo, message: erro instanceof ErroAssinatura && erro.codigo === 'PLANO_INVALIDO' ? erro.message : mensagem })
    }
    if (erro instanceof ErroAssinatura && erro.codigo === 'PLANO_INVALIDO') return reply.code(400).send({ code: erro.codigo, message: erro.message })
    throw erro
  }

  const respostas = { 400: err400, 401: err401, 403: err403, 404: err404, 409: err409 }

  app.put<{ Params: { id: string }; Body: { status: StatusUsuario; justificativa?: string } }>(
    '/api/v1/admin/usuarios/:id/status',
    {
      schema: {
        tags: ['Users'],
        summary: 'Bloqueia ou desbloqueia uma conta',
        description: privateDoc('A administradora pode alterar apenas contas comuns. **Bloquear** encerra todas as sessões na hora, impede entrar, editar e publicar e tira do ar os sites da conta (o conteúdo é preservado). **Desbloquear** devolve o login, mas não libera assinatura vencida: o acesso continua sendo calculado pela data. A administradora principal e contas removidas devolvem erro. Toda alteração fica na auditoria; a justificativa é opcional aqui.'),
        security: secured,
        params: paramId,
        body: {
          type: 'object',
          required: ['status'],
          additionalProperties: false,
          properties: {
            status: { type: 'string', enum: ['ativo', 'bloqueado'], examples: ['bloqueado'] },
            justificativa: { type: 'string', minLength: 5, maxLength: 300, examples: ['Uso indevido do site.'] },
          },
        },
        response: { 204: { type: 'null' }, ...respostas },
      },
    },
    async (request, reply) => {
      const sessao = await exigirAdministradora(request, reply)
      if (!sessao) return
      try {
        const { status, justificativa } = request.body
        const quem = { id: sessao.usuarioId }
        if (status === 'bloqueado') await administracao.bloquearConta(quem, request.params.id, justificativa)
        else await administracao.desbloquearConta(quem, request.params.id, justificativa)
        return reply.code(204).send()
      } catch (erro) {
        return responderErro(erro, reply)
      }
    },
  )

  app.get<{ Querystring: FiltroDeUsuarios }>(
    '/api/v1/admin/usuarios',
    {
      schema: {
        tags: ['Users'],
        summary: 'Lista as contas com busca, filtros e paginação',
        description: privateDoc('Somente administradora. Cada item traz nome, e-mail, cadastro, último acesso, plano, valor contratado, status da conta, situação da assinatura, vencimentos, sites, pagamentos pendentes e cortesias. `contagemPorPlano` conta as contas ativas ou bloqueadas por plano, sem considerar os filtros. Contas removidas só aparecem com `statusDaConta=removido`. Contas com papel de administradora ficam de fora desta lista (a equipe de gestão tem rota própria). Nunca devolve senha, hash ou token.'),
        security: secured,
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: {
            busca: { type: 'string', maxLength: 120, description: 'Parte do nome ou do e-mail.' },
            plano: { type: 'string', description: 'Id do plano (gratuito, essencial, designer, designer-manutencao).' },
            statusDaConta: { type: 'string', enum: ['ativo', 'bloqueado', 'removido'] },
            situacao: { type: 'string', enum: ['sem_assinatura', 'pendente', 'ativa', 'vencida', 'cancelada'], description: 'Situação financeira da assinatura.' },
            vencimento: { type: 'string', enum: ['vencidos', 'vencem_em_7_dias'] },
            pagina: { type: 'integer', minimum: 1, default: 1 },
            porPagina: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        },
        response: {
          200: paginaDe(clienteComercialSchema, {
            contagemPorPlano: { type: 'object', additionalProperties: true, description: 'Mapa `planoId` → quantidade de contas (não aplica os filtros).' },
          }),
          400: err400, 401: err401, 403: err403,
        },
      },
    },
    async (request, reply) => {
      if (!(await exigirAdministradora(request, reply))) return
      return administracao.listarUsuarios(request.query)
    },
  )

  app.get<{ Params: { id: string } }>(
    '/api/v1/admin/usuarios/:id',
    {
      schema: {
        tags: ['Users'],
        summary: 'Detalha uma conta',
        description: privateDoc('Somente administradora. Reúne plano, pagamentos, cortesias, período gratuito, todos os sites da conta (com disponibilidade e motivo de suspensão), quantidade de sessões ativas e o histórico de ações administrativas. Sem senha, hash ou token.'),
        security: secured,
        params: paramId,
        response: { 200: detalheUsuarioSchema, ...respostas },
      },
    },
    async (request, reply) => {
      if (!(await exigirAdministradora(request, reply))) return
      try {
        return await administracao.detalharUsuario(request.params.id)
      } catch (erro) {
        return responderErro(erro, reply)
      }
    },
  )

  app.get(
    '/api/v1/admin/administradores',
    {
      schema: {
        tags: ['Users'],
        summary: 'Lista quem administra a plataforma',
        description: privateDoc('Somente administradora. Devolve as contas com papel de administradora (nome, e-mail, situação da conta e desde quando existem). A **principal** (a conta de gestão original) vem com `principal: true` e não pode ser rebaixada. As contas comuns ficam em `GET /api/v1/admin/usuarios`.'),
        security: secured,
        response: {
          200: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                id: { type: 'string', format: 'uuid' },
                nome: { type: 'string', examples: ['Ana Paula de Lima Lysyk'] },
                email: { type: 'string', examples: ['ana@exemplo.com'] },
                status: { type: 'string', enum: ['ativo', 'bloqueado', 'removido'] },
                criadoEm: { type: 'string', format: 'date-time' },
                principal: { type: 'boolean', description: 'Conta de gestão original: nunca perde o papel por esta tela.' },
              },
            },
          },
          401: err401,
          403: err403,
        },
      },
    },
    async (request, reply) => {
      if (!(await exigirAdministradora(request, reply))) return
      return administracao.listarAdministradores()
    },
  )

  app.put<{ Params: { id: string }; Body: { papel: PapelUsuario; justificativa: string } }>(
    '/api/v1/admin/usuarios/:id/papel',
    {
      schema: {
        tags: ['Users'],
        summary: 'Marca ou desmarca uma conta como administradora',
        description: privateDoc('Somente administradora. **papel: administradora** dá acesso à área Comercial e tira a conta dos fluxos de assinatura e pagamento; **papel: usuario** devolve a conta ao papel comum, que volta a ver assinatura, planos e pagamento. As sessões da conta são encerradas na hora (o papel vai dentro do token): ao entrar de novo ela já tem o papel novo. Exige justificativa e fica no histórico com o nome de quem fez. Regras: não vale para a própria conta (409), só contas ativas podem ser promovidas (409), a administradora principal não pode ser rebaixada (403) e a plataforma precisa de ao menos uma administradora (409).'),
        security: secured,
        params: paramId,
        body: {
          type: 'object',
          required: ['papel', 'justificativa'],
          additionalProperties: false,
          properties: {
            papel: { type: 'string', enum: ['administradora', 'usuario'], examples: ['administradora'] },
            justificativa: { type: 'string', minLength: 5, maxLength: 300, description: 'Motivo da mudança; aparece no histórico.', examples: ['Vai cuidar da conferência dos pagamentos.'] },
          },
        },
        response: { 204: { type: 'null' }, ...respostas },
      },
    },
    async (request, reply) => {
      const sessao = await exigirAdministradora(request, reply)
      if (!sessao) return
      try {
        await administracao.definirPapel({ id: sessao.usuarioId }, request.params.id, request.body.papel, request.body.justificativa)
        return reply.code(204).send()
      } catch (erro) {
        return responderErro(erro, reply)
      }
    },
  )

  app.post<{ Params: { id: string }; Body: { justificativa?: string } }>(
    '/api/v1/admin/usuarios/:id/revogar-sessoes',
    {
      schema: {
        tags: ['Users'],
        summary: 'Encerra todas as sessões da conta',
        description: privateDoc('Somente administradora. A pessoa precisa entrar de novo; nada é bloqueado. Fica na auditoria.'),
        security: secured,
        params: paramId,
        body: corpoComJustificativa(false),
        response: { 204: { type: 'null' }, ...respostas },
      },
    },
    async (request, reply) => {
      const sessao = await exigirAdministradora(request, reply)
      if (!sessao) return
      try {
        await administracao.revogarSessoes({ id: sessao.usuarioId }, request.params.id, request.body?.justificativa)
        return reply.code(204).send()
      } catch (erro) {
        return responderErro(erro, reply)
      }
    },
  )

  app.post<{ Params: { id: string }; Body: { justificativa: string; confirmacaoDoEmail: string } }>(
    '/api/v1/admin/usuarios/:id/remover',
    {
      schema: {
        tags: ['Users'],
        summary: 'Remove a conta (exclusão lógica)',
        description: privateDoc('Somente administradora. Exige justificativa e a confirmação digitando o e-mail da conta. A conta é marcada como `removido`: não entra mais, as sessões são encerradas e os sites saem do ar. **Nada é apagado**: pagamentos, sites e auditoria ficam guardados por 90 dias, e a exclusão definitiva depois disso é decisão manual da administradora (`exclusaoDefinitivaApos`). A administradora principal não pode ser removida.'),
        security: secured,
        params: paramId,
        body: {
          type: 'object',
          required: ['justificativa', 'confirmacaoDoEmail'],
          additionalProperties: false,
          properties: {
            justificativa: { type: 'string', minLength: 5, maxLength: 300, examples: ['Pedido de encerramento da conta.'] },
            confirmacaoDoEmail: { type: 'string', maxLength: 254, description: 'E-mail da conta, digitado para confirmar.', examples: ['pessoa@exemplo.com'] },
          },
        },
        response: { 200: { type: 'object', required: ['exclusaoDefinitivaApos'], additionalProperties: false, properties: { exclusaoDefinitivaApos: { type: 'string', format: 'date-time' } } }, ...respostas },
      },
    },
    async (request, reply) => {
      const sessao = await exigirAdministradora(request, reply)
      if (!sessao) return
      try {
        return await administracao.removerConta({ id: sessao.usuarioId }, request.params.id, request.body.justificativa, request.body.confirmacaoDoEmail)
      } catch (erro) {
        return responderErro(erro, reply)
      }
    },
  )

  app.post<{ Params: { id: string }; Body: { planoId: string; justificativa: string } }>(
    '/api/v1/admin/usuarios/:id/plano',
    {
      schema: {
        tags: ['Users'],
        summary: 'Troca o plano de uma conta com assinatura contratada',
        description: privateDoc('Somente administradora. Muda o plano e o valor mensal daqui para frente e mantém o vencimento. **Não cria pagamento** e não altera os pagamentos já registrados (eles guardam o valor da época). Só vale para quem já contratou; para liberar a publicação sem pagamento use a cortesia.'),
        security: secured,
        params: paramId,
        body: {
          type: 'object',
          required: ['planoId', 'justificativa'],
          additionalProperties: false,
          properties: {
            planoId: { type: 'string', examples: ['designer'] },
            justificativa: { type: 'string', minLength: 5, maxLength: 300, examples: ['Cliente contratou o serviço de design por e-mail.'] },
          },
        },
        response: { 200: assinaturaSchema, ...respostas },
      },
    },
    async (request, reply) => {
      const sessao = await exigirAdministradora(request, reply)
      if (!sessao) return
      try {
        return await assinaturas.alterarPlanoDaConta({ id: sessao.usuarioId }, request.params.id, request.body.planoId, request.body.justificativa)
      } catch (erro) {
        return responderErro(erro, reply)
      }
    },
  )

  // ---- Sites da plataforma ----

  app.get<{ Querystring: FiltroDeSites }>(
    '/api/v1/admin/sites',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Lista todos os sites da plataforma',
        description: privateDoc('Somente administradora. Cada site traz nome, proprietário, plano, endereço público (`/p/:endereco`), tipo, publicação, criação, última atualização, `disponibilidade` (`no_ar` ou `fora_do_ar`) e o `motivoDaSuspensao` quando existir. Não devolve o conteúdo do site.'),
        security: secured,
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: {
            busca: { type: 'string', maxLength: 120, description: 'Parte do nome, do endereço, do nome ou do e-mail do proprietário.' },
            publicacao: { type: 'string', enum: ['publicado', 'rascunho'] },
            pagina: { type: 'integer', minimum: 1, default: 1 },
            porPagina: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        },
        response: { 200: paginaDe(siteAdministrativoSchema), 400: err400, 401: err401, 403: err403 },
      },
    },
    async (request, reply) => {
      if (!(await exigirAdministradora(request, reply))) return
      return administracao.listarSites(request.query)
    },
  )

  app.post<{ Params: { id: string }; Body: { justificativa: string } }>(
    '/api/v1/admin/sites/:id/suspender',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Suspende um site',
        description: privateDoc('Somente administradora. Tira do ar só este site (página, API, assistente, contato e galeria); o conteúdo e o endereço ficam guardados e o editor da pessoa continua funcionando. Sites da administradora não podem ser suspensos.'),
        security: secured,
        params: paramId,
        body: corpoComJustificativa(true),
        response: { 200: suspensaoDeSiteSchema, ...respostas },
      },
    },
    async (request, reply) => {
      const sessao = await exigirAdministradora(request, reply)
      if (!sessao) return
      try {
        return await administracao.suspenderSite({ id: sessao.usuarioId }, request.params.id, request.body.justificativa)
      } catch (erro) {
        return responderErro(erro, reply)
      }
    },
  )

  app.post<{ Params: { id: string }; Body: { justificativa: string } }>(
    '/api/v1/admin/sites/:id/reativar',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Reativa um site suspenso',
        description: privateDoc('Somente administradora. Remove só a suspensão do site; conta bloqueada, conta suspensa ou assinatura vencida continuam tirando o site do ar.'),
        security: secured,
        params: paramId,
        body: corpoComJustificativa(true),
        response: { 200: suspensaoDeSiteSchema, ...respostas },
      },
    },
    async (request, reply) => {
      const sessao = await exigirAdministradora(request, reply)
      if (!sessao) return
      try {
        return await administracao.reativarSite({ id: sessao.usuarioId }, request.params.id, request.body.justificativa)
      } catch (erro) {
        return responderErro(erro, reply)
      }
    },
  )
}
