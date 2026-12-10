import { randomBytes, randomUUID } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { DadosSessao, UsuarioPublico } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { config } from '../../compartilhado/configuracao.js'
import { err400, err401, privateDoc, publicDoc, secured } from '../../compartilhado/documentos/documentos-openapi.js'
import { AutenticacaoService, ErroAutenticacao } from './servico-autenticacao.js'
import { apagarCookie, emitirCookie, solicitaCookie } from './sessao-http.js'
import { mfaAdminObrigatoria, segredoMfaAdmin, passoTotpValido, versaoMfaAdmin, hashRecuperacaoMfa } from './mfa-admin.js'
import { BrevoEmailSender, type EnviadorEmail } from './servico-email.js'
import { criarDesafioPkce, criarSegredoPkce, GoogleOAuthService, hashSha256, type GoogleOAuth } from './servico-google.js'

interface CadastroBody {
  nome: string
  email: string
  password: string
}

interface LoginBody {
  email: string
  password: string
}

interface EmailBody {
  email: string
}

interface CodigoBody extends EmailBody {
  codigo: string
}

interface RedefinirSenhaBody extends CodigoBody {
  senhaNova: string
}

interface AlterarSenhaBody {
  senhaAtual: string
  senhaNova: string
}

interface TicketGoogleBody {
  ticket: string
}

export interface DependenciasRotasAutenticacao {
  enviadorEmail?: EnviadorEmail
  googleOAuth?: GoogleOAuth
  gerarCodigo?: () => string
}

const schemaSenha = {
  type: 'string',
  minLength: 8,
  maxLength: 128,
  description: 'Senha com pelo menos 8 caracteres.',
}

const schemaEmail = { type: 'string', format: 'email', maxLength: 254 }
const schemaCodigo = { type: 'string', pattern: '^\\d{6}$', description: 'Código de seis dígitos recebido por e-mail.' }

// O que a API sabe da conta: nunca senha, hash, código ou token de atualização.
const usuarioPublicoSchema = {
  type: 'object',
  required: ['id', 'nome', 'email', 'papel', 'status'],
  additionalProperties: false,
  properties: {
    id: { type: 'string', description: 'Identificador da conta.' },
    nome: { type: 'string', examples: ['Ana Paula'] },
    email: { type: 'string', format: 'email' },
    papel: { type: 'string', enum: ['administradora', 'usuario'], description: 'Vem do token em cada chamada, nunca do corpo.' },
    status: { type: 'string', enum: ['ativo', 'bloqueado', 'removido'] },
  },
}

// Respostas que só avisam ou só entregam uma URL: fechadas porque o serializador do Fastify já corta
// qualquer chave fora delas (medida com fast-json-stringify), então fechar o schema documenta o que o
// corpo realmente é — sem esconder nada do front e sem mudar um byte da resposta.
const avisoSchema = {
  type: 'object',
  required: ['message'],
  additionalProperties: false,
  properties: { message: { type: 'string' } },
}
const urlDeAutorizacaoSchema = {
  type: 'object',
  required: ['authorizationUrl'],
  additionalProperties: false,
  properties: { authorizationUrl: { type: 'string', format: 'uri' } },
}

// Uma sessão aberta. Com cookie HttpOnly o accessToken não vai no corpo (só o identificador da sessão);
// com Bearer o corpo traz o token e não traz sessionId. Os dois campos são mutuamente exclusivos na prática.
const sessaoSchema = {
  type: 'object',
  required: ['tokenType', 'expiresAt', 'usuario'],
  additionalProperties: false,
  properties: {
    accessToken: { type: 'string', description: 'Presente apenas quando a sessão é devolvida como Bearer.' },
    tokenType: { type: 'string', enum: ['Bearer', 'Cookie'], description: '`Cookie`: a sessão fica só no cookie HttpOnly, o corpo não entrega token.' },
    sessionId: { type: 'string', description: 'Identificador da sessão, devolvido no modo cookie para permitir encerrar uma sessão específica.' },
    expiresAt: { type: 'string', format: 'date-time', description: 'Quando a sessão deixa de valer; depois disso é preciso entrar de novo.' },
    usuario: usuarioPublicoSchema,
  },
}

// Segundo fator administrativo: nenhum token é emitido ainda, a pessoa confirma o desafio na rota própria.
const mfaPendenteSchema = {
  type: 'object',
  required: ['mfaPendente', 'desafio', 'email', 'expiresAt'],
  additionalProperties: false,
  properties: {
    mfaPendente: { type: 'boolean', const: true },
    desafio: { type: 'string', minLength: 43, maxLength: 43, description: 'Desafio de uso único a devolver em POST /api/v1/auth/mfa/verify.' },
    email: { type: 'string', format: 'email', description: 'Conta que precisa do segundo fator.' },
    expiresAt: { type: 'string', format: 'date-time', description: 'O desafio expira em cinco minutos.' },
  },
}

// Escritas que não devolvem a sessão: só o resultado, com o aviso de que a notificação pode ter falhado.
const notificacaoSchema = {
  type: 'object',
  required: ['message', 'notificationSent'],
  additionalProperties: false,
  properties: {
    message: { type: 'string' },
    notificationSent: { type: 'boolean', description: '`false` quando a senha mudou mas o e-mail de aviso não saiu: a troca vale do mesmo jeito.' },
  },
}
const respostaCodigoSolicitado = {
  message: 'Se a solicitação puder ser atendida, enviaremos um código para o e-mail informado.',
}

const erroAutenticacao = (erro: unknown) => {
  if (!(erro instanceof ErroAutenticacao)) throw erro
  const status = erro.codigo === 'MUITAS_TENTATIVAS'
    ? 429
    : erro.codigo === 'EMAIL_NAO_CONFIGURADO' || erro.codigo === 'EMAIL_INDISPONIVEL' || erro.codigo === 'GOOGLE_NAO_CONFIGURADO'
      ? 503
      : erro.codigo === 'EMAIL_GOOGLE_DIFERENTE'
        ? 400
        : erro.codigo === 'USUARIO_BLOQUEADO' || erro.codigo === 'ADMIN_NAO_PODE_SER_EXCLUIDA'
          ? 403
          : erro.codigo === 'CONFIRMACAO_INVALIDA' || erro.codigo === 'NOME_INVALIDO'
            ? 400
            : 401
  const mensagens: Record<string, string> = {
    MUITAS_TENTATIVAS: 'Muitas tentativas. Aguarde antes de tentar novamente.',
    CREDENCIAIS_INVALIDAS: 'E-mail, senha ou código inválidos.',
    SENHA_ATUAL_INCORRETA: 'Senha atual incorreta. Se a conta veio do Google e ainda não tem senha, crie a sua pelo código de e-mail.',
    CODIGO_INVALIDO: 'E-mail ou código inválidos, expirados ou já utilizados.',
    USUARIO_BLOQUEADO: 'Esta conta não pode iniciar uma sessão no momento. Fale com a administração para entender o que aconteceu.',
    EMAIL_INDISPONIVEL: 'Não foi possível enviar o código agora. Tente novamente em alguns minutos.',
    EMAIL_NAO_CONFIGURADO: 'O envio de e-mails não está configurado neste ambiente.',
    GOOGLE_NAO_CONFIGURADO: 'O login Google não está configurado neste ambiente.',
    EMAIL_GOOGLE_DIFERENTE: 'A conta Google precisa usar o mesmo e-mail da conta Prumo.',
    CONFIRMACAO_INVALIDA: 'Digite o e-mail da conta exatamente como ele aparece para confirmar a exclusão.',
    NOME_INVALIDO: 'Informe um nome com pelo menos 2 caracteres.',
    ADMIN_NAO_PODE_SER_EXCLUIDA: 'A conta da administradora não pode ser excluída por aqui.',
  }
  return { status, body: { code: erro.codigo, message: mensagens[erro.codigo] ?? 'Acesso negado.' } }
}

const mensagemFalhaNotificacao = {
  message: 'A senha foi alterada, mas não foi possível enviar o e-mail de notificação.',
  notificationSent: false,
}

export const registerAuthRoutes = async (
  app: FastifyInstance,
  repositorio: RepositorioPlataforma,
  dependencias: DependenciasRotasAutenticacao = {},
) => {
  const autenticacao = new AutenticacaoService(
    repositorio,
    dependencias.enviadorEmail ?? new BrevoEmailSender(),
    dependencias.gerarCodigo,
    app.log,
  )
  const googleOAuth = dependencias.googleOAuth ?? new GoogleOAuthService()

  const criarSessao = async (reply: FastifyReply, usuario: UsuarioPublico, mfaConfirmada = false) => {
    if (usuario.papel === 'administradora' && mfaAdminObrigatoria() && !mfaConfirmada) {
      if (!segredoMfaAdmin(usuario.id)) return reply.code(503).send({ code: 'MFA_NAO_CONFIGURADO', message: 'A autenticação administrativa precisa ser configurada pelo responsável.' })
      const desafio = randomBytes(32).toString('base64url')
      const expiraEm = new Date(Date.now() + 5 * 60 * 1000).toISOString()
      if (!await repositorio.criarDesafioMfa(usuario.id, hashSha256(desafio), expiraEm)) {
        return reply.code(429).send({ code: 'MFA_AGUARDAR', message: 'Há uma verificação administrativa em andamento. Conclua-a ou tente novamente após cinco minutos.' })
      }
      return reply.code(202).send({ mfaPendente: true, desafio, email: usuario.email, expiresAt: expiraEm })
    }
    const sessaoId = randomUUID()
    const expiraEm = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
    const accessToken = await reply.jwtSign(
      { usuarioId: usuario.id, papel: usuario.papel, sessaoId, email: usuario.email, ...(mfaConfirmada ? { mfaConfirmada: true, mfaVersao: versaoMfaAdmin(usuario.id) } : {}) },
      { sign: { sub: usuario.id, jti: sessaoId, expiresIn: '2h' } },
    )
    await autenticacao.registrarSessaoAssinada(sessaoId, usuario.id, accessToken, expiraEm)
    if (solicitaCookie(reply.request)) {
      emitirCookie(reply, accessToken)
      return { tokenType: 'Cookie', sessionId: sessaoId, expiresAt: expiraEm, usuario }
    }
    return { accessToken, tokenType: 'Bearer', expiresAt: expiraEm, usuario }
  }

  const executarSolicitacaoDeCodigo = async (
    request: FastifyRequest,
    reply: FastifyReply,
    operacao: string,
    acao: () => Promise<void>,
  ) => {
    try {
      await acao()
      return reply.code(202).send(respostaCodigoSolicitado)
    } catch (erro) {
      if (erro instanceof ErroAutenticacao && erro.codigo === 'EMAIL_ENVIO_FALHOU') {
        // O detalhe do provedor já foi registrado pelo serviço com esta mesma correlação.
        request.log.warn(
          { correlacao: request.id, operacao, situacao: 'solicitacao-aceita-sem-envio', statusPublico: 202 },
          'Solicitação aceita publicamente, mas o envio do e-mail falhou.',
        )
        return reply.code(202).send(respostaCodigoSolicitado)
      }
      const resposta = erroAutenticacao(erro)
      return reply.code(resposta.status).send(resposta.body)
    }
  }

  const criarUrlGoogle = async (modo: 'login' | 'vincular', usuarioId?: string) => {
    if (!googleOAuth.estaConfigurado()) throw new ErroAutenticacao('GOOGLE_NAO_CONFIGURADO')
    const estado = randomBytes(32).toString('base64url')
    const verificadorPkce = criarSegredoPkce()
    await repositorio.criarEstadoOAuthGoogle({
      hashEstado: hashSha256(estado),
      modo,
      usuarioId,
      verificadorPkce,
      expiraEm: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    })
    return googleOAuth.criarUrlAutorizacao(estado, criarDesafioPkce(verificadorPkce))
  }

  app.post<{ Body: CadastroBody }>(
    '/api/v1/auth/register',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Solicita a criação de uma conta',
        description: publicDoc('Envia um código de confirmação. A conta e o portfólio só são criados após a validação do código; a resposta não revela se o e-mail já está cadastrado. Repetir a solicitação após o intervalo mínimo reenvia o código.'),
        body: {
          type: 'object',
          required: ['nome', 'email', 'password'],
          additionalProperties: false,
          properties: {
            nome: { type: 'string', minLength: 2, maxLength: 120, pattern: '\\S', examples: ['Maria da Silva'] },
            email: { ...schemaEmail, examples: ['maria@exemplo.com'] },
            password: schemaSenha,
          },
        },
        response: {
          202: avisoSchema,
          400: err400,
          429: { $ref: 'ErrorResponse#' },
          503: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => executarSolicitacaoDeCodigo(request, reply, 'cadastro', () =>
      autenticacao.solicitarCadastro(request.body.nome, request.body.email, request.body.password, request.ip, request.id)),
  )

  app.post<{ Body: CodigoBody }>(
    '/api/v1/auth/register/verify',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Confirma o cadastro e inicia uma sessão',
        description: publicDoc('Valida o código temporário, cria a conta comum e seu portfólio vazio e devolve uma sessão revogável. O código expira em 10 minutos, permite até cinco tentativas e só pode ser usado uma vez.'),
        body: {
          type: 'object',
          required: ['email', 'codigo'],
          additionalProperties: false,
          properties: { email: schemaEmail, codigo: schemaCodigo },
        },
        response: { 200: sessaoSchema, 400: err400, 401: err401 },
      },
    },
    async (request, reply) => {
      try {
        const usuario = await autenticacao.confirmarCadastro(request.body.email, request.body.codigo)
        return criarSessao(reply, usuario)
      } catch (erro) {
        const resposta = erroAutenticacao(erro)
        return reply.code(resposta.status).send(resposta.body)
      }
    },
  )

  app.post<{ Body: LoginBody }>(
    '/api/v1/auth/login',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Autentica uma conta com senha',
        description: publicDoc('Valida e-mail e senha no backend e cria uma sessão revogável.'),
        body: {
          type: 'object',
          required: ['email', 'password'],
          additionalProperties: false,
          properties: {
            email: schemaEmail,
            password: { type: 'string', minLength: 1, maxLength: 128 },
          },
        },
        response: { 200: sessaoSchema, 202: mfaPendenteSchema, 400: err400, 401: err401, 429: { $ref: 'ErrorResponse#' }, 503: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      try {
        const usuario = await autenticacao.autenticar(request.body.email, request.body.password, request.ip)
        return criarSessao(reply, usuario)
      } catch (erro) {
        const resposta = erroAutenticacao(erro)
        return reply.code(resposta.status).send(resposta.body)
      }
    },
  )

  app.post<{ Body: EmailBody }>(
    '/api/v1/auth/login/code',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Solicita um código para entrar',
        description: publicDoc('Envia um código de uso único ao e-mail de uma conta ativa. A resposta é igual para e-mails existentes e inexistentes. Repetir após o intervalo mínimo solicita um novo código.'),
        body: { type: 'object', required: ['email'], additionalProperties: false, properties: { email: schemaEmail } },
        response: { 202: avisoSchema, 400: err400, 429: { $ref: 'ErrorResponse#' }, 503: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => executarSolicitacaoDeCodigo(request, reply, 'codigo-login', () =>
      autenticacao.solicitarCodigoLogin(request.body.email, request.ip, request.id)),
  )

  app.post<{ Body: CodigoBody }>(
    '/api/v1/auth/login/code/verify',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Valida o código de acesso',
        description: publicDoc('Valida e consome o código de acesso por e-mail e cria uma sessão revogável.'),
        body: { type: 'object', required: ['email', 'codigo'], additionalProperties: false, properties: { email: schemaEmail, codigo: schemaCodigo } },
        response: { 200: sessaoSchema, 202: mfaPendenteSchema, 400: err400, 401: err401, 429: { $ref: 'ErrorResponse#' }, 503: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      try {
        const usuario = await autenticacao.autenticarComCodigo(request.body.email, request.body.codigo, request.ip)
        return criarSessao(reply, usuario)
      } catch (erro) {
        const resposta = erroAutenticacao(erro)
        return reply.code(resposta.status).send(resposta.body)
      }
    },
  )

  app.post<{ Body: EmailBody }>(
    '/api/v1/auth/password/forgot',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Solicita a recuperação de senha',
        description: publicDoc('Envia um código temporário para redefinir a senha. A resposta não revela se o e-mail está cadastrado. Repetir após o intervalo mínimo solicita um novo código.'),
        body: { type: 'object', required: ['email'], additionalProperties: false, properties: { email: schemaEmail } },
        response: { 202: avisoSchema, 400: err400, 429: { $ref: 'ErrorResponse#' }, 503: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => executarSolicitacaoDeCodigo(request, reply, 'redefinir-senha', () =>
      autenticacao.solicitarRedefinicaoSenha(request.body.email, request.ip, request.id)),
  )

  app.post<{ Body: RedefinirSenhaBody }>(
    '/api/v1/auth/password/reset',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Redefine a senha com um código de e-mail',
        description: publicDoc('Consome o código, atualiza a senha, encerra todas as sessões existentes e envia uma notificação de segurança.'),
        body: {
          type: 'object',
          required: ['email', 'codigo', 'senhaNova'],
          additionalProperties: false,
          properties: { email: schemaEmail, codigo: schemaCodigo, senhaNova: schemaSenha },
        },
        response: { 200: notificacaoSchema, 400: err400, 401: err401, 429: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      try {
        const notificationSent = await autenticacao.redefinirSenha(
          request.body.email,
          request.body.codigo,
          request.body.senhaNova,
          request.ip,
          request.id,
        )
        return reply.code(200).send(notificationSent
          ? { message: 'Senha redefinida. Enviamos uma notificação para seu e-mail.', notificationSent: true }
          : mensagemFalhaNotificacao)
      } catch (erro) {
        const resposta = erroAutenticacao(erro)
        return reply.code(resposta.status).send(resposta.body)
      }
    },
  )

  app.get(
    '/api/v1/auth/google',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Inicia o login com Google',
        description: publicDoc('Redireciona ao Google usando OAuth no servidor, state de uso único e PKCE. Exige GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET.'),
        response: { 302: { description: 'Redireciona para a página de autorização do Google.' }, 503: { $ref: 'ErrorResponse#' } },
      },
    },
    async (_request, reply) => {
      if (!googleOAuth.estaConfigurado()) {
        return reply.code(503).send({ code: 'GOOGLE_NAO_CONFIGURADO', message: 'O login Google não está configurado neste ambiente.' })
      }
      return reply.redirect(await criarUrlGoogle('login'))
    },
  )

  app.post(
    '/api/v1/auth/google/start',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Prepara o login com Google',
        description: publicDoc('Cria um state de uso único e um desafio PKCE; devolve a URL para abrir a autorização do Google.'),
        response: { 200: urlDeAutorizacaoSchema, 503: { $ref: 'ErrorResponse#' } },
      },
    },
    async (_request, reply) => {
      if (!googleOAuth.estaConfigurado()) {
        return reply.code(503).send({ code: 'GOOGLE_NAO_CONFIGURADO', message: 'O login Google não está configurado neste ambiente.' })
      }
      return { authorizationUrl: await criarUrlGoogle('login') }
    },
  )

  app.post(
    '/api/v1/auth/google/link',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Inicia a vinculação da conta Google autenticada',
        description: privateDoc('Exige uma sessão ativa e que o Google use o mesmo e-mail verificado da conta Prumo.'),
        security: secured,
        response: { 200: urlDeAutorizacaoSchema, 401: err401, 503: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      if (!googleOAuth.estaConfigurado()) {
        return reply.code(503).send({ code: 'GOOGLE_NAO_CONFIGURADO', message: 'O login Google não está configurado neste ambiente.' })
      }
      const sessao = await request.jwtVerify<DadosSessao>()
      return {
        authorizationUrl: await criarUrlGoogle('vincular', sessao.usuarioId),
      }
    },
  )

  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>(
    '/api/v1/auth/google/callback',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Recebe a resposta do Google OAuth',
        description: publicDoc('Valida state e PKCE, confirma o e-mail Google e conclui login ou vinculação. Em uma conta nova, orienta a pessoa a definir uma senha própria do Prumo com código enviado ao e-mail. A sessão de login é trocada por um ticket curto de uso único; o JWT não aparece na URL.'),
        querystring: {
          type: 'object',
          properties: {
            code: { type: 'string' },
            state: { type: 'string' },
            error: { type: 'string' },
          },
        },
        response: { 302: { description: 'Retorna à aplicação após o fluxo Google.' } },
      },
    },
    async (request, reply) => {
      const base = process.env.RENDER_EXTERNAL_URL ?? config.frontendOrigin
      const destino = (chave: string, valor: string) => {
        const url = new URL('/', base)
        url.searchParams.set(chave, valor)
        return reply.redirect(url.toString())
      }
      if (request.query.error || !request.query.code || !request.query.state) return destino('google_error', 'cancelado')
      const estado = await repositorio.consumirEstadoOAuthGoogle(hashSha256(request.query.state))
      if (!estado) return destino('google_error', 'solicitacao_invalida')

      try {
        const perfil = await googleOAuth.obterPerfilGoogle(request.query.code, estado.verificadorPkce)
        if (estado.modo === 'vincular') {
          if (!estado.usuarioId) throw new ErroAutenticacao('SOLICITACAO_INVALIDA')
          await autenticacao.vincularContaGoogle(estado.usuarioId, perfil)
          return destino('google', 'vinculado')
        }

        const resultado = await autenticacao.autenticarGoogle(perfil)
        const ticket = randomBytes(32).toString('base64url')
        await repositorio.criarTicketLoginGoogle({
          hashTicket: hashSha256(ticket),
          usuarioId: resultado.usuario.id,
          expiraEm: new Date(Date.now() + 60_000).toISOString(),
        })
        const url = new URL('/', base)
        url.searchParams.set('google_ticket', ticket)
        if (resultado.senhaLocalPendente) url.searchParams.set('google_password', 'setup')
        return reply.redirect(url.toString())
      } catch (erro) {
        request.log.error({ err: erro }, 'Falha ao concluir autenticação Google.')
        return destino('google_error', 'falha')
      }
    },
  )

  app.post<{ Body: TicketGoogleBody }>(
    '/api/v1/auth/google/session',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Troca um ticket Google por uma sessão',
        description: publicDoc('Consome um ticket de curta duração e uso único, criado no callback OAuth, e devolve um JWT revogável.'),
        body: {
          type: 'object',
          required: ['ticket'],
          additionalProperties: false,
          properties: { ticket: { type: 'string', minLength: 32, maxLength: 128 } },
        },
        response: { 200: sessaoSchema, 202: mfaPendenteSchema, 400: err400, 401: err401, 429: { $ref: 'ErrorResponse#' }, 503: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      const usuarioId = await repositorio.consumirTicketLoginGoogle(hashSha256(request.body.ticket))
      const usuario = usuarioId ? await repositorio.buscarUsuarioPorId(usuarioId) : undefined
      if (!usuario || usuario.status !== 'ativo') {
        return reply.code(401).send({ code: 'TICKET_INVALIDO', message: 'A autorização expirou ou já foi utilizada. Tente novamente.' })
      }
      return criarSessao(reply, {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        papel: usuario.papel,
        status: usuario.status,
      })
    },
  )

  app.post<{ Body: { desafio: string; codigo: string; recuperacao?: boolean } }>(
    '/api/v1/auth/mfa/verify',
    {
      schema: {
        tags: ['Auth'], summary: 'Confirma o segundo fator administrativo',
        description: publicDoc('Exige desafio de autenticação primária ainda válido e código do aplicativo autenticador. Máximo cinco tentativas; códigos e desafios não podem ser reutilizados.'),
        body: { type: 'object', required: ['desafio', 'codigo'], additionalProperties: false, properties: {
          desafio: { type: 'string', minLength: 43, maxLength: 43, pattern: '^[A-Za-z0-9_-]+$' }, codigo: { type: 'string', minLength: 6, maxLength: 39 }, recuperacao: { type: 'boolean' },
        } },
        response: { 200: sessaoSchema, 400: err400, 401: err401 },
      },
    },
    async (request, reply) => {
      const invalido = () => reply.code(401).send({ code: 'MFA_INVALIDO', message: 'Código inválido, usado ou expirado. Confira o autenticador.' })
      if (!mfaAdminObrigatoria()) return invalido()
      const hash = hashSha256(request.body.desafio)
      const id = await repositorio.buscarDesafioMfa(hash)
      const usuario = id ? await repositorio.buscarUsuarioPorId(id) : undefined
      if (!usuario || usuario.papel !== 'administradora' || usuario.status !== 'ativo' || usuario.emailVerificado === false) return invalido()
      const segredo = segredoMfaAdmin(usuario.id)
      const passo = segredo ? passoTotpValido(segredo, request.body.codigo) : null
      const confirmado = request.body.recuperacao
        ? await repositorio.consumirRecuperacaoMfa(hash, segredo ? hashRecuperacaoMfa(usuario.id, request.body.codigo) : null)
        : await repositorio.verificarDesafioMfa(hash, passo)
      if (!confirmado) return invalido()
      return criarSessao(reply, { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel, status: usuario.status }, true)
    },
  )

  app.get(
    '/api/v1/auth/me',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Retorna a conta autenticada',
        description: privateDoc('Confirma a sessão e retorna somente dados públicos da conta. Se a conta deixou de existir enquanto o token ainda valia, responde 200 com corpo `null`: o cliente trata como sessão encerrada.'),
        security: secured,
        response: { 200: { anyOf: [usuarioPublicoSchema, { type: 'null', description: 'Conta não existe mais.' }] }, 401: err401 },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const usuario = await repositorio.buscarUsuarioPorId(sessao.usuarioId)
      return usuario
        ? { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel, status: usuario.status }
        : null
    },
  )

  app.get(
    '/api/v1/auth/sessions',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Lista as sessões ativas da conta',
        description: privateDoc('Retorna somente identificador, data de criação, expiração e indicação da sessão atual. Tokens e hashes nunca são expostos.'),
        security: secured,
        response: { 200: { type: 'array', items: {
          type: 'object',
          required: ['id', 'criadoEm', 'expiraEm', 'atual'],
          additionalProperties: false,
          properties: {
            id: { type: 'string', description: 'Identificador da sessão, usado para revogá-la.' },
            criadoEm: { type: 'string', format: 'date-time' },
            expiraEm: { type: 'string', format: 'date-time' },
            atual: { type: 'boolean', description: '`true` na sessão que fez esta chamada.' },
          },
        } }, 401: err401 },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      return (await repositorio.listarSessoes(sessao.usuarioId)).map((item) => ({
        id: item.id,
        criadoEm: item.criadoEm,
        expiraEm: item.expiraEm,
        atual: item.id === sessao.sessaoId,
      }))
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/api/v1/auth/sessions/:id',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Revoga uma sessão da conta',
        description: privateDoc('Só pode revogar uma sessão pertencente à conta autenticada.'),
        security: secured,
        params: { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } },
        response: { 204: { type: 'null' }, 400: err400, 401: err401 },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      await repositorio.encerrarSessao(request.params.id, sessao.usuarioId)
      return reply.code(204).send()
    },
  )

  app.post(
    '/api/v1/auth/logout',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Encerra a sessão atual',
        description: privateDoc('Revoga a sessão no servidor; o mesmo token deixa de ser aceito.'),
        security: secured,
        response: { 204: { type: 'null' }, 401: err401 },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      await repositorio.encerrarSessao(sessao.sessaoId, sessao.usuarioId)
      if (solicitaCookie(request)) apagarCookie(reply)
      return reply.code(204).send()
    },
  )

  app.put<{ Body: AlterarSenhaBody }>(
    '/api/v1/auth/password',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Altera a senha da conta autenticada',
        description: privateDoc('Exige a senha atual e revoga todas as sessões. Envia uma notificação de segurança por e-mail.'),
        security: secured,
        body: {
          type: 'object',
          required: ['senhaAtual', 'senhaNova'],
          additionalProperties: false,
          properties: {
            senhaAtual: { type: 'string', minLength: 1, maxLength: 128 },
            senhaNova: schemaSenha,
          },
        },
        response: { 200: notificacaoSchema, 400: err400, 401: err401 },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        const notificationSent = await autenticacao.alterarSenha(
          sessao.usuarioId,
          request.body.senhaAtual,
          request.body.senhaNova,
          request.ip,
          request.id,
        )
        return reply.code(200).send(notificationSent
          ? { message: 'Senha alterada. Enviamos uma notificação para seu e-mail.', notificationSent: true }
          : mensagemFalhaNotificacao)
      } catch (erro) {
        const resposta = erroAutenticacao(erro)
        return reply.code(resposta.status).send(resposta.body)
      }
    },
  )

  app.patch<{ Body: { nome: string } }>(
    '/api/v1/auth/account',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Atualiza os dados da conta autenticada',
        description: privateDoc('Hoje só o nome pode ser alterado. A troca de e-mail exige verificação e não está disponível.'),
        security: secured,
        body: {
          type: 'object',
          required: ['nome'],
          additionalProperties: false,
          properties: { nome: { type: 'string', minLength: 2, maxLength: 120, examples: ['Ana Paula'] } },
        },
        response: { 200: usuarioPublicoSchema, 400: err400, 401: err401 },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return reply.code(200).send(await autenticacao.atualizarNome(sessao.usuarioId, request.body.nome))
      } catch (erro) {
        const resposta = erroAutenticacao(erro)
        return reply.code(resposta.status).send(resposta.body)
      }
    },
  )

  app.delete<{ Body: { confirmacaoEmail: string } }>(
    '/api/v1/auth/account',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Exclui definitivamente a conta autenticada',
        description: privateDoc('Apaga a conta, o site (rascunho e publicado), as sessões e o vínculo Google. Não há como desfazer. Exige o e-mail da conta digitado em `confirmacaoEmail`. A conta da administradora não pode ser excluída.'),
        security: secured,
        body: {
          type: 'object',
          required: ['confirmacaoEmail'],
          additionalProperties: false,
          properties: { confirmacaoEmail: { type: 'string', minLength: 3, maxLength: 254, examples: ['pessoa@exemplo.com'] } },
        },
        response: { 204: { type: 'null', description: 'Conta excluída.' }, 400: err400, 401: err401, 403: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        await autenticacao.excluirConta(sessao.usuarioId, request.body.confirmacaoEmail)
        return reply.code(204).send()
      } catch (erro) {
        const resposta = erroAutenticacao(erro)
        return reply.code(resposta.status).send(resposta.body)
      }
    },
  )
}
