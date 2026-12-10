import type { FastifyInstance, FastifyReply } from 'fastify'
import type { DadosSessao } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { BrevoEmailSender, type EnviadorEmail } from '../../plataforma/autenticacao/servico-email.js'
import { consultaDoSite, err400, err401, privateDoc, publicDoc, secured } from '../../compartilhado/documentos/documentos-openapi.js'
import { ContatoService, ErroContato, LIMITE_MAXIMO_DE_CONTATOS, LIMITE_PADRAO_DE_CONTATOS } from './servico-contato.js'
import type { ServicoAssinaturas } from '../../plataforma/assinaturas/servico-assinaturas.js'

const erroDeContato = (reply: FastifyReply, erro: unknown) => {
  if (!(erro instanceof ErroContato)) throw erro
  if (erro.codigo === 'MUITAS_MENSAGENS') {
    return reply
      .code(429)
      .header('Retry-After', '600')
      .send({ code: erro.codigo, message: 'Muitas mensagens enviadas. Aguarde alguns minutos e tente de novo.' })
  }
  if (erro.codigo === 'DADOS_INVALIDOS') {
    return reply.code(400).send({ code: 'VALIDATION_ERROR', message: 'Informe nome, e-mail e uma mensagem com texto.' })
  }
  if (erro.codigo === 'SITE_SUSPENSO') {
    return reply.code(403).send({ code: 'SITE_SUSPENSO', message: 'Este site está temporariamente indisponível.' })
  }
  const mensagem = erro.codigo === 'CONTATO_NAO_ENCONTRADO' ? 'Mensagem não encontrada nesta conta.' : 'Site não encontrado.'
  return reply.code(404).send({ code: erro.codigo, message: mensagem })
}

const exemploDeMensagem = {
  id: '5b1f4a62-9c1e-4c3a-8d4e-2f6f0a7b9c11',
  nome: 'João Pereira',
  email: 'joao@exemplo.com',
  mensagem: 'Olá! Gostaria de um orçamento para um site.',
  criadaEm: '2026-12-03T14:30:00.000Z',
  lida: false,
  lidaEm: null,
  avisoEnviado: true,
}

const schemaMensagem = {
  type: 'object',
  required: ['id', 'nome', 'email', 'mensagem', 'criadaEm', 'lida', 'lidaEm', 'avisoEnviado'],
  additionalProperties: false,
  properties: {
    id: { type: 'string', format: 'uuid' },
    nome: { type: 'string', examples: ['João Pereira'] },
    email: { type: 'string', description: 'E-mail que o visitante informou, para a dona responder.', examples: ['joao@exemplo.com'] },
    mensagem: { type: 'string', description: 'Texto puro, sem HTML.', examples: ['Olá! Gostaria de um orçamento para um site.'] },
    criadaEm: { type: 'string', format: 'date-time' },
    lida: { type: 'boolean' },
    lidaEm: { type: ['string', 'null'], format: 'date-time' },
    avisoEnviado: { type: 'boolean', description: 'Verdadeiro quando o aviso por e-mail para a dona foi aceito pelo provedor.' },
  },
  examples: [exemploDeMensagem],
}

const erroDoc = (descricao: string, code: string, message: string) => ({
  description: descricao,
  type: 'object',
  required: ['code', 'message'],
  properties: { code: { type: 'string', examples: [code] }, message: { type: 'string', examples: [message] } },
  examples: [{ code, message }],
})

export const registerContatoRoutes = async (
  app: FastifyInstance,
  repositorio: RepositorioPlataforma,
  enviadorEmail: EnviadorEmail = new BrevoEmailSender(),
  // Sem ele, não há controle de suspensão (ambientes de teste).
  assinaturas?: ServicoAssinaturas,
) => {
  const contatos = new ContatoService(repositorio, enviadorEmail, app.log, assinaturas)

  app.post<{ Params: { endereco: string }; Body: { nome: string; email: string; mensagem: string; empresa?: string } }>(
    '/api/v1/sites/:endereco/contato',
    {
      schema: {
        tags: ['Contact'],
        summary: 'Envia uma mensagem pelo formulário de contato de um site publicado',
        description: publicDoc(
          [
            'O visitante escreve para a dona do site. A mensagem é guardada e a dona recebe um aviso por e-mail (com o e-mail do visitante em "responder para").',
            '',
            'Proteções: o texto vira texto puro (sem HTML); há limite por IP e por site (**429** ao passar, com `Retry-After`); e o campo `empresa` é uma armadilha para robôs — **deixe sempre vazio**. Se vier preenchido, a API responde **202** igual, mas não grava nem envia nada. Não há captcha.',
            '',
            'O aviso por e-mail é feito em segundo plano: se falhar (ou se o e-mail não estiver configurado), a mensagem continua salva e a resposta continua **202**.',
          ].join('\n'),
        ),
        params: {
          type: 'object',
          required: ['endereco'],
          properties: { endereco: { type: 'string', minLength: 1, maxLength: 80, description: 'Endereço público do site, por exemplo `ana`.' } },
        },
        body: {
          type: 'object',
          required: ['nome', 'email', 'mensagem'],
          additionalProperties: false,
          properties: {
            nome: { type: 'string', minLength: 1, maxLength: 80, examples: ['João Pereira'] },
            email: { type: 'string', format: 'email', maxLength: 254, description: 'E-mail para a dona responder.', examples: ['joao@exemplo.com'] },
            mensagem: { type: 'string', minLength: 1, maxLength: 2000, examples: ['Olá! Gostaria de um orçamento para um site.'] },
            empresa: { type: 'string', description: 'Campo-armadilha contra robôs. Deve ficar vazio.', examples: [''] },
          },
          examples: [{ nome: 'João Pereira', email: 'joao@exemplo.com', mensagem: 'Olá! Gostaria de um orçamento para um site.', empresa: '' }],
        },
        response: {
          202: {
            description: 'Mensagem recebida.',
            type: 'object',
            required: ['message'],
            additionalProperties: false,
            properties: { message: { type: 'string', examples: ['Mensagem enviada. Obrigado pelo contato!'] } },
          },
          400: err400,
          403: erroDoc('Site temporariamente indisponível.', 'SITE_SUSPENSO', 'Este site está temporariamente indisponível.'),
          404: erroDoc('Site inexistente ou não publicado.', 'SITE_NAO_ENCONTRADO', 'Site não encontrado.'),
          429: erroDoc('Muitas mensagens deste IP ou para este site. Tente de novo em alguns minutos.', 'MUITAS_MENSAGENS', 'Muitas mensagens enviadas. Aguarde alguns minutos e tente de novo.'),
        },
      },
    },
    async (request, reply) => {
      try {
        await contatos.receber({ ...request.body, endereco: request.params.endereco, ip: request.ip, correlacao: request.id })
        return reply.code(202).send({ message: 'Mensagem enviada. Obrigado pelo contato!' })
      } catch (erro) {
        return erroDeContato(reply, erro)
      }
    },
  )

  app.get<{ Querystring: { endereco?: string; limite?: number; deslocamento?: number } }>(
    '/api/v1/me/contatos',
    {
      schema: {
        tags: ['Contact'],
        summary: 'Lista as mensagens de contato recebidas pelo site',
        description: privateDoc(
          `Só a dona do site vê as mensagens dele. Sem \`endereco\`, vale o site principal da conta. Mais recentes primeiro; use \`limite\` (até ${LIMITE_MAXIMO_DE_CONTATOS}) e \`deslocamento\` para paginar e compare com \`total\`.`,
        ),
        security: secured,
        querystring: {
          type: 'object',
          properties: {
            ...consultaDoSite.properties,
            limite: { type: 'integer', minimum: 1, maximum: LIMITE_MAXIMO_DE_CONTATOS, default: LIMITE_PADRAO_DE_CONTATOS, description: 'Quantas mensagens devolver.' },
            deslocamento: { type: 'integer', minimum: 0, default: 0, description: 'Quantas mensagens pular (a partir das mais recentes).' },
          },
        },
        response: {
          200: {
            description: 'Página de mensagens.',
            type: 'object',
            required: ['itens', 'total', 'limite', 'deslocamento'],
            additionalProperties: false,
            properties: {
              itens: { type: 'array', items: schemaMensagem },
              total: { type: 'integer', description: 'Total de mensagens do site, ignorando a paginação.', examples: [1] },
              limite: { type: 'integer', examples: [20] },
              deslocamento: { type: 'integer', examples: [0] },
            },
            examples: [{ itens: [exemploDeMensagem], total: 1, limite: 20, deslocamento: 0 }],
          },
          400: err400,
          401: err401,
          404: erroDoc('O site não existe nesta conta.', 'SITE_NAO_ENCONTRADO', 'Site não encontrado.'),
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        const { endereco, limite = LIMITE_PADRAO_DE_CONTATOS, deslocamento = 0 } = request.query
        return await contatos.listarDaDona(sessao.usuarioId, endereco, limite, deslocamento)
      } catch (erro) {
        return erroDeContato(reply, erro)
      }
    },
  )

  app.patch<{ Params: { id: string }; Body: { lida: boolean } }>(
    '/api/v1/me/contatos/:id',
    {
      schema: {
        tags: ['Contact'],
        summary: 'Marca uma mensagem de contato como lida ou não lida',
        description: privateDoc('Só a dona do site pode alterar. Mensagem de outra conta responde 404, como se não existisse.'),
        security: secured,
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid', description: 'Identificador da mensagem, vindo de `GET /me/contatos`.' } },
        },
        body: {
          type: 'object',
          required: ['lida'],
          additionalProperties: false,
          properties: { lida: { type: 'boolean', description: 'true marca como lida; false volta para não lida.', examples: [true] } },
          examples: [{ lida: true }],
        },
        response: {
          200: { description: 'Mensagem atualizada.', ...schemaMensagem },
          400: err400,
          401: err401,
          404: erroDoc('A mensagem não existe nesta conta.', 'CONTATO_NAO_ENCONTRADO', 'Mensagem não encontrada nesta conta.'),
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return await contatos.marcarLida(sessao.usuarioId, request.params.id, request.body.lida)
      } catch (erro) {
        return erroDeContato(reply, erro)
      }
    },
  )
}
