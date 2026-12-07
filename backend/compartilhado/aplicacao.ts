import 'dotenv/config'
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify, { type FastifyRequest, type FastifyReply } from 'fastify'
import { enderecoNaRaiz, caminhoPublico } from '../site-publico/endereco-publico.js'
import cors from '@fastify/cors'
import jwt from '@fastify/jwt'
import fastifyStatic from '@fastify/static'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { adminEmail, config, editorPassword, isLocalDevelopment, origemPublica, plataformaAuthConfigurada } from './configuracao.js'
import type { DadosSessao } from './contratos.js'
import { criarRepositorioPlataforma, type RepositorioPlataforma } from './banco/repositorio-plataforma.js'
import { registerOpenApiSchemas } from './documentos/schemas.js'
import { documentarOperacoes } from './documentos/documentos-openapi.js'
import type { OpenAPIV3 } from 'openapi-types'
import { RevisionConflictError } from '../site-publico/banco/repositorio-portfolio.js'
import { registerAppearanceRoutes } from '../editor/controlador-aparencia.js'
import { registerAssistantRoutes } from '../assistente/controlador.js'
import { registerAuthRoutes } from '../autenticacao/controlador.js'
import { origemDoCookieValida, solicitaCookie, tokenDoCookie } from '../autenticacao/sessao-http.js'
import { mfaAdminObrigatoria, versaoMfaAdmin } from '../autenticacao/mfa-admin.js'
import { registerContentRoutes } from '../editor/controlador-conteudo.js'
import { registerEditorRoutes } from '../editor/controlador-editor.js'
import { registerGeracaoIARoutes } from '../editor/controlador-geracao-ia.js'
import { registerExperienceRoutes } from '../editor/controlador-experiencia.js'
import { registerHealthRoutes } from './controlador-saude.js'
import { Monitoramento } from './monitoramento.js'
import { registerPortfolioRoutes } from '../site-publico/controlador-publico.js'
import { registerPortfolioUsuarioRoutes } from '../site-publico/controlador-usuario.js'
import { registerDesempenhoRoutes } from '../site-publico/controlador-desempenho.js'
import { registrarAgenda } from '../agendamentos/controlador.js'
import { ServicoAgenda } from '../agendamentos/servico.js'
import { AgendaMemoria } from '../agendamentos/repositorio.js'
import { GestaoAgenda, preferenciasAgenda } from '../agendamentos/gestao.js'
import { AgendadorAgenda } from '../agendamentos/agendador.js'
import { registrarWebhookAgenda } from '../agendamentos/webhook.js'
import { ProcessadorAgenda, type ConfigProcessador } from '../agendamentos/processador.js'
import { registerContatoRoutes } from '../site-publico/controlador-contato.js'
import { registerProfileRoutes } from '../editor/controlador-perfil.js'
import { registerProjectRoutes } from '../editor/controlador-projetos.js'
import { registerUsuarioRoutes } from '../administracao/controlador-usuarios.js'
import { ServicoAdministracao } from '../administracao/servico-administracao.js'
import { registerAssinaturasRoutes } from '../assinaturas/controlador-assinaturas.js'
import { ServicoAssinaturas } from '../assinaturas/servico-assinaturas.js'
import { registerServicosRoutes } from '../servicos/controlador-servicos.js'
import { ServicoServicos } from '../servicos/servico-servicos.js'
import { registerAutorizacaoRoutes } from '../servicos/controlador-autorizacao.js'
import { ServicoAutorizacao } from '../servicos/servico-autorizacao.js'
import { AutenticacaoService } from '../autenticacao/servico-autenticacao.js'
import { BrevoEmailSender } from '../autenticacao/servico-email.js'
import type { DependenciasRotasAutenticacao } from '../autenticacao/controlador.js'
import { ErroPortfolioUsuario, PortfolioUsuarioService } from '../site-publico/servico-usuario.js'
import { aplicarMetadadosNoHtml, metadadosDoSite } from '../site-publico/metadados-da-pagina.js'
import {
  InvalidOrderError,
  InvalidResourceIdError,
  ResourceAlreadyExistsError,
  ResourceNotFoundError,
} from '../site-publico/servico-portfolio.js'

function caminhoDecodificado(url: string) {
  const semQuery = url.split('?')[0]
  try {
    return decodeURIComponent(semQuery)
  } catch {
    return semQuery
  }
}

export const buildApp = async (options: {
  repositorioPlataforma?: RepositorioPlataforma
  autenticacao?: DependenciasRotasAutenticacao
  // Só para testes que não tratam de planos: publicar passa a não exigir assinatura. Nunca ligue em produção.
  publicacaoSemAssinatura?: boolean
  // Relógio controlável para testes de vencimento; em produção é a hora real.
  relogio?: () => Date
  // Snapshot isolado do build para testes de carga, sem interferencia de rebuilds.
  distParaTeste?: string
  agendaPiloto?: boolean
  agendaRelogioPiloto?: ()=>number
  agendaWebhookPiloto?: {siteId:string;telefoneId:string;segredo:string;verificacao:string}
  agendaNotificacoesPiloto?: {enderecos:string[];config:ConfigProcessador;transporte:typeof fetch;intervaloMs?:number}
} = {}) => {
  if((options.agendaNotificacoesPiloto||options.agendaWebhookPiloto||options.agendaRelogioPiloto)&&!options.agendaPiloto)throw new Error('Notificações piloto exigem agenda piloto.')
  if(options.agendaPiloto && (process.env.NODE_ENV !== 'test' || process.env.DATABASE_URL || !options.repositorioPlataforma)) throw new Error('Agenda piloto exige ambiente de teste isolado.')
  const repositorioPlataforma = options.repositorioPlataforma ?? criarRepositorioPlataforma()
  const monitoramento = new Monitoramento()
  const app = Fastify({
    // Identificador de correlação: vem do cabeçalho x-request-id (se for simples) ou nasce aqui. Aparece em
    // todo log da requisição e volta na resposta, para ligar o que a pessoa viu ao que o servidor registrou.
    genReqId: (requisicao) => {
      const enviado = requisicao.headers['x-request-id']
      return typeof enviado === 'string' && /^[\w.-]{1,64}$/.test(enviado) ? enviado : `req-${randomUUID()}`
    },
    // Limites de tempo: conexão parada e requisição que nunca termina não podem prender o servidor.
    // keepAliveTimeout maior que o do balanceador do Render evita 502 esporádico em conexão reaproveitada.
    keepAliveTimeout: 65_000,
    requestTimeout: 60_000,
    // O token nunca deve aparecer em log, mesmo que um dia os cabeçalhos passem a ser registrados.
    // O IP do visitante também fica fora: os limites de envio guardam apenas o hash dele.
    logger: { redact: ['req.headers.authorization', 'req.headers.cookie', 'req.headers.x-agendamento-token', 'req.headers.x-agenda-profissional', 'req.remoteAddress'] },
    trustProxy: process.env.RENDER === 'true',
  })

  // O transporte por cookie exige opt-in e origem compatível; não autentica
  // automaticamente navegações, formulários externos ou clientes Bearer.
  app.addHook('onRequest', async (request, reply) => {
    if (!caminhoDecodificado(request.url).startsWith('/api/v1/') || !solicitaCookie(request)) return
    if (!origemDoCookieValida(request) || request.headers.authorization) {
      return reply.code(403).send({ code: 'FORBIDDEN', message: 'Transporte de sessão não autorizado.' })
    }
    const token = tokenDoCookie(request)
    if (token) request.headers.authorization = 'Bearer ' + token
  })

  // CSP bloqueante em todos os documentos HTML, inclusive Swagger.
  app.addHook('onSend', async (request, reply) => {
    reply.header('X-Request-Id', request.id)
    // Respostas privadas, inclusive erros e emissão de sessão, nunca devem ficar em caches.
    const caminho = caminhoDecodificado(request.url)
    if (caminho.startsWith('/api/v1/') && (request.headers.authorization || /^\/api\/v1\/(auth|me|admin)(\/|$)/.test(caminho))) {
      reply.header('Cache-Control', 'no-store')
    }
    if (String(reply.getHeader('content-type') ?? '').includes('text/html')) {
      const politicaBase = "object-src 'none'; base-uri 'self'; frame-ancestors 'self'"
      // React, protótipo e Swagger carregam scripts externos da mesma origem.
      if (caminho === '/telas/site-publico/prumo-qa-demo' || caminho.startsWith('/telas/site-publico/prumo-qa-demo/')) {
        // O aplicativo demonstrativo contém somente dados fictícios e nunca pode acessar a sessão do G3.
        reply.header('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self' data:; img-src 'self' data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'; sandbox allow-scripts allow-forms")
      } else reply.header('Content-Security-Policy', politicaBase + "; script-src 'self'" + (/^\/(?:site-generico\.html|index\.html)?$/.test(caminho) ? " 'wasm-unsafe-eval'" : '') + "; script-src-attr 'none'")
    }
    reply.header('X-Content-Type-Options', 'nosniff')
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin')
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    // O site publicado é carregado em iframe da mesma origem, então SAMEORIGIN e não DENY.
    reply.header('X-Frame-Options', 'SAMEORIGIN')
    if (!isLocalDevelopment) reply.header('Strict-Transport-Security', 'max-age=15552000')
  })

  await app.register(cors, {
    origin: config.frontendOrigin,
    credentials: true,
  })

  await app.register(jwt, {
    secret:
      config.jwtSecret ??
      (isLocalDevelopment
        ? 'local-development-jwt-secret-only'
        : randomBytes(32).toString('hex')),
    trusted: async (request, token) => {
      const usuarioId = token.usuarioId as string | undefined
      const sessaoId = token.sessaoId as string | undefined
      return Boolean(
        usuarioId &&
          sessaoId &&
          (token.papel === 'usuario' || token.papel === 'administradora') &&
          (!mfaAdminObrigatoria() || token.papel !== 'administradora' || (token.mfaConfirmada === true && typeof token.mfaVersao === 'string' && token.mfaVersao === versaoMfaAdmin(usuarioId))) &&
          (!solicitaCookie(request) || request.headers['x-prumo-session-id'] === sessaoId) &&
          (await repositorioPlataforma.sessaoAtiva(sessaoId, usuarioId, token.papel)),
      )
    },
  })

  await app.register(swagger, {
    transformObject: (documento) => 'openapiObject' in documento ? documentarOperacoes(documento.openapiObject as OpenAPIV3.Document) : documento.swaggerObject,
    openapi: {
      info: {
        title: 'Prumo G3 | API da plataforma',
        description: [

          '### Entenda a plataforma',
          'Prumo G3 é uma plataforma multiusuário e multissite. O navegador usa a API REST; o backend valida a sessão e as permissões, executa as regras de negócio e consulta o PostgreSQL. A API nunca recebe uma conexão SQL do cliente.',
          '',
          '### Comece por aqui (em homologação isolada)',
          '1. POST /api/v1/auth/login — entre com uma conta de teste; se houver MFA, conclua a verificação.',
          '2. GET /api/v1/me/portfolios — liste os sites da própria conta. POST na mesma rota cria um rascunho.',
          '3. GET /api/v1/me/portfolio?endereco=meu-site — leia o rascunho autorizado. Copie revisao e conteudo.',
          '4. PUT /api/v1/me/portfolio?endereco=meu-site — envie revisaoEsperada, conteudo completo e publicado=false para salvar; true para publicar, sujeito às regras comerciais.',
          '5. GET /api/v1/portfolios/{endereco} — consulta a versão publicada, sem login.',
          '',
          '### Como ler e executar',
          'GET consulta; POST cria ou executa uma ação; PUT substitui ou atualiza conforme o contrato; PATCH altera campos específicos; DELETE remove ou revoga. Path é parte da URL, query vem após ?, header é informação de controle, body é o JSON enviado e response é a resposta.',
          'Abra uma operação, leia descrição, Parameters, Request body e Responses. Try it out habilita os campos; Execute envia uma requisição real. O servidor padrão é o ambiente onde este Swagger foi aberto. Nunca execute escrita em produção por curiosidade.',
          '',
          '### Identidade e segurança',
          'Rotas /me usam a identidade da sessão; não aceite IDs de outras contas. Rotas /admin exigem papel administrativo. Rotas públicas de sites mostram conteúdo publicado. Nas sessões Bearer use accessToken no botão Authorize; fluxos HttpOnly usam cookie e cabeçalhos definidos pelo backend, não cole credenciais em exemplos.',
          'O grupo Legado pertence ao portfólio original: não é o contrato de edição multissite. As escritas legadas são reservadas à administração. Não utilize essas operações para editar sites comuns.',
          '',
          '### Revisão e respostas',
          'No G3 multiusuário o GET retorna revisao e o PUT recebe revisaoEsperada. Nos endpoints legados, os campos são revision e expectedRevision. Não misture os contratos. Em conflito de revisão (409), faça novo GET e reconcilie a mudança; outros 409 podem indicar limites ou duplicidade.',
          '200 sucesso; 201 criado; 204 sem corpo; 400 dados inválidos; 401 sessão ausente/inválida; 402 assinatura necessária; 403 sem permissão; 404 recurso não encontrado no escopo; 409 conflito; 429 limite de tentativas; 503 serviço indisponível. Consulte os status específicos de cada operação.',
        ].join('\n'),
        version: '1.0.0',
      },
      servers: [
        {
          url: '/',
          description: 'Ambiente atual (use homologacao isolada para escrita)',
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
      tags: [
        { name: 'Health', description: '🔓 Teste se a API está no ar' },
        { name: 'Auth', description: 'Login e sessão. O token vai no botão Authorize' },
        { name: 'Users', description: 'Contas e administração da plataforma' },
        { name: 'Portfolio', description: 'Sites publicados e rascunhos por conta (multissite)' },
        { name: 'Legado', description: 'Portfólio original; não utilizar para edição de sites de contas comuns' },
        { name: 'Profile', description: 'Identidade, contato e foto' },
        { name: 'Content', description: 'Home, Sobre, competências, formação e textos' },
        { name: 'Projects', description: 'Projetos e ordenação' },
        { name: 'Experience', description: 'Trajetória profissional e ordenação' },
        { name: 'Appearance', description: 'Tema, cor, espaçamento e formato' },
        { name: 'Editor', description: 'Layouts, ícones, estilos e elementos livres' },
        { name: 'Assistant', description: 'Configuração, contextos e chat' },
        { name: 'Contact', description: 'Formulário de contato dos sites e mensagens recebidas' },
        { name: 'Assinatura', description: 'Plano, Pix manual, assinatura e pagamentos da própria conta' },
        { name: 'Servicos', description: 'Solicitações de design e manutenção previstas no plano' },
        { name: 'Autorizacao', description: 'Autorização explícita de edição por site, com prazo e revogação' },
        { name: 'Comercial', description: 'Área da administradora: indicadores, clientes, cortesias e planos' },
      ],
    },
  })

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
      filter: true,
      defaultModelRendering: 'model',
      defaultModelsExpandDepth: -1,
    },
  })

  registerOpenApiSchemas(app)

  app.addHook('onResponse', async (request, reply) => {
    // As verificações de saúde não entram na conta, senão um monitor frequente esconderia o tráfego real.
    if (!request.url.startsWith('/api/v1/health')) monitoramento.registrarRequisicao(reply.elapsedTime, reply.statusCode)
  })

  const emailAdministradora = adminEmail()
  const senhaAdministradora = editorPassword()
  if (emailAdministradora && senhaAdministradora) {
    await new AutenticacaoService(repositorioPlataforma).garantirAdministradora(
      config.adminName,
      emailAdministradora,
      senhaAdministradora,
      { sincronizarSenha: config.adminSincronizarSenha },
    )
  }

  app.addHook('onRequest', async (request, reply) => {
    // O roteador decodifica a URL (ex.: /%61pi/v1 vira /api/v1), então a checagem precisa
    // olhar o mesmo caminho decodificado e sem query string, senão a rota passa sem proteção.
    const caminho = caminhoDecodificado(request.url)

    if (!plataformaAuthConfigurada() && caminho.startsWith('/api/v1/auth/')) {
      return reply.code(503).send({
        code: 'AUTH_NOT_CONFIGURED',
        message: 'A autenticação ainda não foi configurada neste ambiente.',
      })
    }

    const escrita = ['POST', 'PUT', 'DELETE'].includes(request.method)
    const rotaNova =
      caminho.startsWith('/api/v1/auth/') ||
      caminho.startsWith('/api/v1/me/') ||
      caminho.startsWith('/api/v1/admin/') ||
      caminho === '/api/v1/assistant/messages' ||
      caminho === '/api/v1/editor/geracao-ia' ||
      (options.agendaPiloto && (caminho.startsWith('/api/v1/agenda/')||(options.agendaWebhookPiloto&&caminho==='/api/v1/agenda-webhook/whatsapp'))) ||
      /^\/api\/v1\/portfolios\/[^/]+\/(assistant\/messages|contato|eventos)$/.test(caminho)
    if (!escrita || rotaNova || !caminho.startsWith('/api/v1/')) return

    const sessao = await request.jwtVerify<DadosSessao>()
    if (sessao.papel !== 'administradora') {
      return reply.code(403).send({
        code: 'FORBIDDEN',
        message: 'Esta operação é exclusiva da administradora.',
      })
    }
  })

  await registerAuthRoutes(app, repositorioPlataforma, options.autenticacao)
  const enviadorEmail = options.autenticacao?.enviadorEmail ?? new BrevoEmailSender()
  await registerHealthRoutes(app, repositorioPlataforma, monitoramento, enviadorEmail)
  const assinaturas = new ServicoAssinaturas(repositorioPlataforma, { enviadorEmail, relogio: options.relogio })
  const controleDePublicacao = options.publicacaoSemAssinatura ? undefined : assinaturas
  const administracao = new ServicoAdministracao(repositorioPlataforma, assinaturas, { relogio: options.relogio, emailDaAdministradoraPrincipal: adminEmail() })
  await registerUsuarioRoutes(app, repositorioPlataforma, administracao, assinaturas)
  await registerPortfolioUsuarioRoutes(app, repositorioPlataforma, controleDePublicacao)
  await registerDesempenhoRoutes(app, repositorioPlataforma, controleDePublicacao)
  await registerAssinaturasRoutes(app, assinaturas)
  const servicos = new ServicoServicos(repositorioPlataforma, { enviadorEmail, relogio: options.relogio })
  await registerServicosRoutes(app, servicos)
  // A edição administrativa usa o mesmo serviço de salvamento da dona: mesmas regras, grant por site.
  const autorizacao = new ServicoAutorizacao(
    repositorioPlataforma,
    new PortfolioUsuarioService(repositorioPlataforma, controleDePublicacao),
    { enviadorEmail, relogio: options.relogio },
  )
  await registerAutorizacaoRoutes(app, autorizacao)
  await registerContatoRoutes(app, repositorioPlataforma, enviadorEmail, controleDePublicacao)
  if(options.agendaPiloto) {
   const agendaRepo=new AgendaMemoria()
   const sitePublicado=async(endereco:string)=>{
      const p=await repositorioPlataforma.buscarPortfolioPublicado(endereco)
      if(!p || (controleDePublicacao && await controleDePublicacao.siteDoPortfolioSuspenso(p)))return undefined
      const agendas=p.conteudo.website?.paginas.flatMap(p=>p.secoes).filter(s=>s.visivel!==false).flatMap(s=>s.componentes).filter(c=>c.tipo==='formulario'&&c.agendamento?.demonstrativo===false)??[]
      if(agendas.length!==1)return undefined
      const c=agendas[0].agendamento!
      const privada=preferenciasAgenda(await agendaRepo.ler(p.id))
      return {id:p.id,config:{...c,profissionais:c.profissionais.map(x=>({id:x.id,aceitaWhatsApp:privada.profissionais.some(y=>y.id===x.id&&y.aceitaWhatsApp)})),lembretes:privada.lembretes}}
    }
   await registrarAgenda(app,{
    servico:new ServicoAgenda(agendaRepo,options.agendaRelogioPiloto),
    gestao:new GestaoAgenda(agendaRepo,options.agendaRelogioPiloto),
    sitePublicado,
    equipe:async(req,siteId)=>{
      try{
        const sessao=await req.jwtVerify<DadosSessao>()
        const sites=await repositorioPlataforma.listarPortfoliosDoUsuario(sessao.usuarioId)
        if(sites.some(p=>p.id===siteId))return {papel:'gestor'}
        const u=await repositorioPlataforma.buscarUsuarioPorId(sessao.usuarioId)
        if(!u||u.status!=='ativo'||!u.emailVerificado)return undefined
        const p=preferenciasAgenda(await agendaRepo.ler(siteId)).profissionais.find(p=>p.emailConta===u.email.toLowerCase())
        return p?{papel:'profissional',profissionalId:p.id}:undefined
      }catch{return undefined}
    }
  })
   if(options.agendaWebhookPiloto)await registrarWebhookAgenda(app,agendaRepo,options.agendaWebhookPiloto)
   if(options.agendaNotificacoesPiloto){
    const piloto=options.agendaNotificacoesPiloto
    const worker=new ProcessadorAgenda(agendaRepo,piloto.config,piloto.transporte,options.agendaRelogioPiloto)
    const agendador=new AgendadorAgenda(async()=>{
      for(const endereco of piloto.enderecos){
       const site=await sitePublicado(endereco)
       if(site)await worker.processar(site.id,20,site.config)
      }
    },Math.max(100,piloto.intervaloMs??15000),()=>app.log.warn('Falha no ciclo piloto de avisos'))
    app.addHook('onReady',async()=>{agendador.iniciar()})
    app.addHook('onClose',async()=>{await agendador.parar()})
   }
  }
  await registerPortfolioRoutes(app)
  await registerProfileRoutes(app)
  await registerContentRoutes(app)
  await registerProjectRoutes(app)
  await registerExperienceRoutes(app)
  await registerAppearanceRoutes(app)
  await registerEditorRoutes(app)
  await registerGeracaoIARoutes(app, repositorioPlataforma)
  await registerAssistantRoutes(app, repositorioPlataforma, controleDePublicacao)

  // Avisos de vencimento do trial (7/3/1 dias): varredura periódica; o envio é deduplicado no banco,
  // então reiniciar o serviço ou rodar duas varreduras não manda o mesmo aviso duas vezes.
  let agendadorVencimentos: ReturnType<typeof setInterval> | undefined
  if (controleDePublicacao && enviadorEmail.estaConfigurado()) {
    const varrer = () => {
      void assinaturas.processarNotificacoesDeVencimento().catch((erro) => {
        app.log.error({ erro }, 'Falha na varredura de avisos de vencimento do período gratuito.')
      })
    }
    agendadorVencimentos = setInterval(varrer, 6 * 60 * 60 * 1000)
    agendadorVencimentos.unref()
    varrer()
  }

  app.setErrorHandler((error: any, request, reply) => {
    if (error.validation) {
      return reply.code(400).send({
        code: 'VALIDATION_ERROR',
        message: 'A requisição não atende ao contrato da API.',
        details: {
          validation: error.validation,
        },
      })
    }

    if (error instanceof RevisionConflictError) {
      return reply.code(409).send({
        code: 'REVISION_CONFLICT',
        message:
          'O portfólio foi alterado depois que esta edição começou. Recarregue a revisão atual antes de salvar.',
        details: {
          expectedRevision: error.expectedRevision,
          currentRevision: error.currentRevision,
        },
      })
    }

    if (error instanceof ResourceNotFoundError) {
      return reply.code(404).send({
        code: 'RESOURCE_NOT_FOUND',
        message: `${error.resource} não encontrado.`,
        details: { id: error.id },
      })
    }

    if (error instanceof ResourceAlreadyExistsError) {
      return reply.code(409).send({
        code: 'RESOURCE_ALREADY_EXISTS',
        message: `${error.resource} já existe.`,
        details: { id: error.id },
      })
    }

    if (error instanceof InvalidOrderError) {
      return reply.code(400).send({
        code: 'INVALID_ORDER',
        message:
          'A ordenação precisa conter exatamente os IDs atuais, sem duplicidade.',
        details: { resource: error.resource },
      })
    }

    if (error instanceof InvalidResourceIdError) {
      return reply.code(400).send({
        code: 'RESOURCE_ID_MISMATCH',
        message: 'O ID da URL deve ser o mesmo ID enviado no corpo.',
        details: {
          resource: error.resource,
          pathId: error.pathId,
          bodyId: error.bodyId,
        },
      })
    }

    if (error instanceof ErroPortfolioUsuario) {
      const conflito = error.codigo === 'CONFLITO_REVISAO'
      return reply.code(conflito ? 409 : 404).send({
        code: error.codigo,
        message: conflito
          ? 'O portfólio mudou. Recarregue antes de salvar.'
          : 'Portfólio não encontrado.',
      })
    }

    if (error.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      return reply.code(413).send({
        code: 'PAYLOAD_TOO_LARGE',
        message: 'O conteúdo enviado é grande demais. Use uma imagem menor e tente de novo.',
      })
    }

    if (error.statusCode === 401) {
      return reply.code(401).send({
        code: 'UNAUTHORIZED',
        message: 'Autenticação obrigatória ou token inválido.',
      })
    }

    request.log.error(error)

    return reply.code(error.statusCode ?? 500).send({
      code: 'INTERNAL_ERROR',
      message: 'Não foi possível concluir a operação.',
    })
  })

  if (options.distParaTeste && process.env.NODE_ENV !== 'test') throw new Error('distParaTeste exige NODE_ENV=test')
  const distPath = options.distParaTeste ?? (process.env.NODE_ENV === 'test' ? process.env.G3_DIST_TESTE || undefined : undefined) ?? fileURLToPath(new URL('../../dist', import.meta.url))
  if (existsSync(join(distPath, 'index.html'))) {
    await app.register(fastifyStatic, {
      root: distPath,
      wildcard: false,
      // Arquivos de /assets têm o conteúdo no nome (hash do Vite): o navegador pode guardar por um ano.
      // O resto (HTML e protótipo) sempre revalida, para uma publicação nova aparecer na hora.
      cacheControl: false,
      setHeaders: (resposta, caminho) => {
        const ehAssetComHash = /[\\/]assets[\\/].+-[A-Za-z0-9_-]{8}\.(js|css|woff2?|png|webp|svg)$/.test(caminho)
        resposta.header('Cache-Control', ehAssetComHash ? 'public, max-age=31536000, immutable' : 'no-cache')
      },
    })

    // Cada site publicado sai com o próprio título, descrição e Open Graph no HTML.
    // O portfólio da Ana ('ana') mantém o HTML original.
    const htmlBase = readFileSync(join(distPath, 'index.html'), 'utf-8')
    // Cache apenas do HTML publico; nunca guarda decisoes de acesso.
    const htmlPublico = new Map<string, { versao: string; html: string }>()
    const versaoHtml = (p: { id: string; usuarioId: string; endereco: string; revisao: number; atualizadoEm: string }, origem: string) => JSON.stringify([p.id,p.usuarioId,p.endereco,p.revisao,p.atualizadoEm,origem])
    async function servirSitePublicado(request: FastifyRequest<{ Params: { endereco: string } }>, reply: FastifyReply) {
      const endereco = request.params.endereco
      const legado = request.url.startsWith('/p/')
      if (!legado && !enderecoNaRaiz(endereco)) return reply.sendFile('index.html')
      if (endereco === 'ana') return reply.type('text/html; charset=utf-8').send(htmlBase)
      const meta = await repositorioPlataforma.buscarMetadadosPortfolioPublicado(endereco)
      const origem = origemPublica(`${request.protocol}://${request.hostname}`)
      const neutro = () => reply.type('text/html; charset=utf-8').send(aplicarMetadadosNoHtml(htmlBase, metadadosDoSite(undefined, endereco, origem)))
      if (!meta) { htmlPublico.delete(endereco); return neutro() }
      if (meta.endereco !== endereco) return reply.redirect(legado ? '/p/' + encodeURIComponent(meta.endereco) : caminhoPublico(meta.endereco), 301)
      if (controleDePublicacao && await controleDePublicacao.siteDoPortfolioSuspenso(meta)) {
        htmlPublico.delete(endereco)
        return neutro()
      }
      const guardado = htmlPublico.get(endereco)
      if (guardado?.versao === versaoHtml(meta, origem)) {
        htmlPublico.delete(endereco)
        htmlPublico.set(endereco, guardado)
        return reply.type('text/html; charset=utf-8').send(guardado.html)
      }
      const portfolio = await repositorioPlataforma.buscarPortfolioPublicado(endereco)
      if (!portfolio) { htmlPublico.delete(endereco); return neutro() }
      if (portfolio.endereco !== endereco) return reply.redirect(legado ? '/p/' + encodeURIComponent(portfolio.endereco) : caminhoPublico(portfolio.endereco), 301)
      if (controleDePublicacao && await controleDePublicacao.siteDoPortfolioSuspenso(portfolio)) {
        htmlPublico.delete(endereco)
        return neutro()
      }
      const html = aplicarMetadadosNoHtml(htmlBase, metadadosDoSite(portfolio.conteudo, endereco, origem))
      htmlPublico.delete(endereco)
      if (Buffer.byteLength(html) <= 32768) {
        if (htmlPublico.size >= 200) htmlPublico.delete(htmlPublico.keys().next().value!)
        htmlPublico.set(endereco, { versao: versaoHtml(portfolio, origem), html })
      }
      return reply.type('text/html; charset=utf-8').send(html)
    }
    app.get<{ Params: { endereco: string } }>('/p/:endereco', {
      schema: {
        tags: ['Portfolio'],
        summary: 'Página HTML de um site publicado',
        description:
          '🔓 Não exige login. Devolve a página do site com título, descrição, Open Graph e URL canônica do próprio site, para buscadores e prévias de compartilhamento. Endereço antigo (alias de uma troca de endereço) redireciona com 301 para o endereço atual. Endereço inexistente ou não publicado recebe metadados neutros com `noindex`. O conteúdo do site é carregado depois por `GET /api/v1/portfolios/{endereco}`.',
        params: {
          type: 'object',
          required: ['endereco'],
          properties: { endereco: { type: 'string', minLength: 1, maxLength: 80, description: 'Endereço público do site, por exemplo `ana`.' } },
        },
        response: { 200: { description: 'Página HTML.', type: 'string' }, 301: { description: 'Alias: redireciona para o endereço atual do site.', type: 'null' } },
      },
    }, servirSitePublicado)
    app.get<{ Params: { endereco: string } }>('/:endereco', { schema: { hide: true } }, servirSitePublicado)
    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.code(404).send({ code: 'NOT_FOUND', message: 'Endpoint não encontrado.' })
      }
      return reply.sendFile('index.html')
    })
  }

  app.addHook('onClose', async () => {
    if (agendadorVencimentos) clearInterval(agendadorVencimentos)
    await repositorioPlataforma.fechar()
  })

  return app
}
