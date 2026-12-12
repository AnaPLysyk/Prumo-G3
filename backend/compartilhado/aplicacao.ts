import 'dotenv/config'
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify, { type FastifyRequest, type FastifyReply } from 'fastify'
import { enderecoNaRaiz, caminhoPublico } from '../sites-gerados/publicacao/endereco-publico.js'
import cors from '@fastify/cors'
import jwt from '@fastify/jwt'
import fastifyStatic from '@fastify/static'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { adminEmail, config, editorPassword, isLocalDevelopment, origemPublica, plataformaAuthConfigurada } from './configuracao.js'
import type { DadosSessao } from './contratos.js'
import { criarRepositorioPlataforma, RepositorioPlataformaPostgres, type RepositorioPlataforma } from './banco/repositorio-plataforma.js'
import { registerOpenApiSchemas } from './documentos/schemas.js'
import { arquivoDoControlador, documentarOperacoes } from './documentos/documentos-openapi.js'
import { registerAssistantRoutes } from '../sites-gerados/assistente-do-site/controlador.js'
import { registerAuthRoutes } from '../plataforma/autenticacao/controlador.js'
import { origemDoCookieValida, solicitaCookie, tokenDoCookie } from '../plataforma/autenticacao/sessao-http.js'
import { mfaAdminObrigatoria, versaoMfaAdmin } from '../plataforma/autenticacao/mfa-admin.js'
import { registerGeracaoIARoutes } from '../plataforma/editor/controlador-geracao-ia.js'
import { registerHealthRoutes } from './controlador-saude.js'
import { Monitoramento } from './monitoramento.js'
import { registerPortfolioUsuarioRoutes } from '../sites-gerados/publicacao/controlador-usuario.js'
import { registerDominioRoutes } from '../sites-gerados/publicacao/dominios/controlador-dominios.js'
import { registrarRotasSeo } from '../sites-gerados/publicacao/rotas-seo.js'
import { ServicoDominios } from '../sites-gerados/publicacao/dominios/servico-dominios.js'
import { registerDesempenhoRoutes } from '../sites-gerados/monitoramento/controlador-desempenho.js'
import { registerMidiaRoutes } from '../sites-gerados/midia/controlador-midia.js'
import { registrarAgenda } from '../sites-gerados/agendamento/controlador.js'
import { ServicoAgenda, atualizarEncaixes } from '../sites-gerados/agendamento/servico.js'
import { RecebimentosAgenda } from '../sites-gerados/agendamento/recebimentos.js'
import { AgendaMemoria, AgendaPostgres } from '../sites-gerados/agendamento/repositorio.js'
import { GestaoAgenda, preferenciasAgenda } from '../sites-gerados/agendamento/gestao.js'
import { AgendadorAgenda } from '../sites-gerados/agendamento/agendador.js'
import { registrarWebhookAgenda } from '../sites-gerados/agendamento/webhook.js'
import { ProcessadorAgenda, type ConfigProcessador } from '../sites-gerados/agendamento/processador.js'
import { registerContatoRoutes } from '../sites-gerados/contato/controlador-contato.js'
import { registerUsuarioRoutes } from '../plataforma/administracao/controlador-usuarios.js'
import { ServicoAdministracao } from '../plataforma/administracao/servico-administracao.js'
import { registerAssinaturasRoutes } from '../plataforma/assinaturas/controlador-assinaturas.js'
import { ServicoAssinaturas } from '../plataforma/assinaturas/servico-assinaturas.js'
import { registerServicosRoutes } from '../plataforma/servicos/controlador-servicos.js'
import { ServicoServicos } from '../plataforma/servicos/servico-servicos.js'
import { registerAutorizacaoRoutes } from '../plataforma/servicos/controlador-autorizacao.js'
import { ServicoAutorizacao } from '../plataforma/servicos/servico-autorizacao.js'
import { AutenticacaoService } from '../plataforma/autenticacao/servico-autenticacao.js'
import { BrevoEmailSender } from '../plataforma/autenticacao/servico-email.js'
import type { DependenciasRotasAutenticacao } from '../plataforma/autenticacao/controlador.js'
import { ErroPortfolioUsuario, PortfolioUsuarioService } from '../sites-gerados/publicacao/servico-usuario.js'
import { aplicarMetadadosNoHtml, metadadosDoSite, metadadosDaPlataforma } from '../sites-gerados/publicacao/metadados-da-pagina.js'

// HTTP e mensagem de cada código de erro das regras de site, iguais aos dos controladores.
// Fica fora dos controladores para que uma rota nova sem tratamento próprio não responda 500
// nem invente um código diferente do que a API já promete.
const RESPOSTA_DO_ERRO_DE_SITE: Record<string, { status: number; mensagem: string }> = {
  PORTFOLIO_NAO_ENCONTRADO: { status: 404, mensagem: 'Site não encontrado nesta conta.' },
  ULTIMO_SITE: { status: 409, mensagem: 'A conta precisa ficar com pelo menos um site.' },
  SITE_NAO_PERMITIDO: { status: 403, mensagem: 'Esta conta não pode criar sites novos.' },
  LIMITE_DE_SITES: { status: 409, mensagem: 'Limite de sites da conta atingido.' },
  LIMITE_DE_PUBLICACAO: { status: 409, mensagem: 'Seu plano já está com o limite de sites publicados. Tire outro site do ar antes de publicar este.' },
  CONFLITO_REVISAO: { status: 409, mensagem: 'O portfólio mudou. Recarregue antes de salvar.' },
  ENDERECO_INVALIDO: { status: 400, mensagem: 'O endereço público não é válido.' },
  ENDERECO_EM_USO: { status: 409, mensagem: 'Este endereço já está em uso. Escolha outro.' },
  CONFIRMACAO_NECESSARIA: { status: 400, mensagem: 'Confirme a troca de endereço para continuar.' },
  ELEMENTOS_INVALIDOS: { status: 400, mensagem: 'A estrutura de elementos do site não é válida.' },
  ASSINATURA_NECESSARIA: { status: 402, mensagem: 'Para publicar, contrate um plano ou peça a liberação à administração. Você continua podendo editar e salvar rascunhos.' },
  RECURSO_NAO_INCLUSO: { status: 403, mensagem: 'Seu plano não inclui este recurso.' },
  CONTA_SUSPENSA: { status: 403, mensagem: 'Sua conta está suspensa pela administração e não pode publicar agora.' },
  SITE_SUSPENSO: { status: 403, mensagem: 'Este site está temporariamente indisponível.' },
}

function caminhoDecodificado(url: string) {
  const semQuery = url.split('?')[0]
  try {
    return decodeURIComponent(semQuery)
  } catch {
    return semQuery
  }
}

// Diz, em português, o primeiro campo que o contrato recusou. Sem isso a pessoa só lê "não atende ao contrato"
// e não sabe o que corrigir. O detalhe técnico completo continua em `details.validation`.
function mensagemDeValidacao(erros: any[] | undefined) {
  const base = 'A requisição não atende ao contrato da API.'
  const primeiro = erros?.[0]
  if (!primeiro) return base
  const campo = String(primeiro.keyword === 'required' ? primeiro.params?.missingProperty : (primeiro.instancePath ?? '').replace(/^\//, '').replace(/\//g, ' › ')) || 'corpo'
  const limite = primeiro.params?.limit
  const motivos: Record<string, string> = {
    minLength: `precisa ter pelo menos ${limite} caracteres`,
    maxLength: `aceita no máximo ${limite} caracteres`,
    required: 'é obrigatório',
    pattern: 'está em um formato que não é aceito',
    enum: 'não é uma das opções aceitas',
    minimum: `precisa ser no mínimo ${limite}`,
    maximum: `precisa ser no máximo ${limite}`,
    type: `precisa ser do tipo ${primeiro.params?.type}`,
    additionalProperties: 'não faz parte do contrato',
  }
  return `${base} O campo "${campo}" ${motivos[primeiro.keyword] ?? primeiro.message ?? 'está inválido'}.`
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
  // Fora do piloto, nunca permitir uma agenda financeira efêmera.
  const agendaPersistente = config.agendaIntegradaAtiva && !options.agendaPiloto
  if (agendaPersistente && !(repositorioPlataforma instanceof RepositorioPlataformaPostgres)) throw new Error('Agenda integrada exige PostgreSQL persistente.')
  const agendaRepo = options.agendaPiloto ? new AgendaMemoria() : agendaPersistente && repositorioPlataforma instanceof RepositorioPlataformaPostgres ? repositorioPlataforma.agendaAtendimentos : undefined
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
      if (caminho === '/sites-gerados/demonstracoes/prumo-qa' || caminho.startsWith('/sites-gerados/demonstracoes/prumo-qa/')) {
        // O aplicativo demonstrativo contém somente dados fictícios e nunca pode acessar a sessão do G3.
        reply.header('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self' data:; img-src 'self' data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'; sandbox allow-scripts allow-forms")
      } else if (caminho.startsWith('/prototipos/')) {
        // Protótipos do cliente: um único arquivo com scripts e estilos embutidos. Rodam isolados (sem a origem do G3, logo sem
        // acesso à sessão nem à API) e sem chamadas de rede: só dados simulados que já estão dentro do arquivo. As únicas fontes de fora são
        // a biblioteca de animação (GSAP, versão fixa) e as fontes tipográficas, que o próprio protótipo já carregava.
        reply.header('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; img-src data: blob:; media-src data: blob:; connect-src data: blob:; worker-src blob:; frame-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'; sandbox allow-scripts allow-forms allow-popups allow-modals")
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

  // Guarda qual controlador registrou cada rota, para o Swagger dizer o "arquivo responsável" sem lista manual.
  const arquivosPorRota = new Map<string, string>()
  app.addHook('onRoute', (rota) => {
    const arquivo = arquivoDoControlador(new Error().stack)
    if (!arquivo) return
    for (const metodo of [rota.method].flat()) arquivosPorRota.set(`${metodo.toLowerCase()} ${rota.url.replace(/:(\w+)/g, '{$1}')}`, arquivo)
  })

  await app.register(swagger, {
    transformObject: (documento) => ('openapiObject' in documento ? documentarOperacoes(documento.openapiObject as never, arquivosPorRota) as never : documento.swaggerObject),
    openapi: {
      info: {
        title: 'Prumo G3 | API da plataforma',
        description: [
          '### O que é esta API?',
          'Esta API é a forma de consultar e alterar os dados dos sites da plataforma: cada conta tem um ou mais sites, cada site tem um rascunho (o que a dona edita) e uma versão publicada (o que o visitante vê). Pelo Swagger você pode testar essas operações manualmente, sem precisar usar o frontend.',
          '',
          '### Como testar um endpoint?',
          '1. Abra o endpoint.',
          '2. Clique em **Try it out**.',
          '3. Preencha os campos mostrados.',
          '4. Clique em **Execute**.',
          '5. Confira o código e a resposta retornada.',
          '',
          '### GET, POST, PUT e DELETE',
          '- **GET** = consultar dados.',
          '- **POST** = criar algo novo.',
          '- **PUT** = alterar dados existentes.',
          '- **DELETE** = remover.',
          '',
          '### Login e token',
          'Operações públicas ficam marcadas com 🔓 e as demais exigem login. Depois do login, a API devolve um `accessToken`. Esse token funciona como uma identificação temporária para permitir alterações. Copie o valor e informe no botão **Authorize**.',
          '',
          '### revisao e revisaoEsperada',
          '`revisao` é o número da versão atual do site.',
          '',
          'Antes de alterar alguma informação, faça o GET correspondente e veja o valor de `revisao`.',
          '',
          'Ao salvar, envie esse mesmo número em `revisaoEsperada`.',
          '',
          'Isso evita que uma alteração sobrescreva outra feita depois.',
          '',
          'Exemplo curto:',
          '',
          'GET retornou: `revisao: 4`',
          '',
          'Então no PUT ou POST, envie: `revisaoEsperada: 4`',
          '',
          'Se retornar **409 CONFLITO_REVISAO**, faça um novo GET porque os dados mudaram.',
          '',
          '### Escolher qual site editar',
          'Quem tem mais de um site escolhe o site com `?endereco=` nas rotas `/api/v1/me/sites/...`. Sem o parâmetro, vale o site principal da conta (o mais antigo). A lista completa está em `GET /api/v1/me/sites`.',
          '',
          '### Códigos de resposta',
          '- **200** = operação realizada.',
          '- **201** = item criado.',
          '- **204** = operação realizada sem conteúdo na resposta.',
          '- **400** = algum dado enviado está incorreto ou faltando.',
          '- **401** = precisa fazer login ou o token não é mais válido.',
          '- **402** = o plano atual não permite publicar (é preciso assinatura ou liberação).',
          '- **403** = sem permissão para esta operação, ou recurso fora do plano.',
          '- **404** = o site ou o item procurado não existe.',
          '- **409** = os dados mudaram desde o último GET, ou a operação violaria um limite.',
          '- **429** = muitas tentativas seguidas; aguarde antes de tentar de novo.',
          '- **503** = autenticação ainda não foi configurada no ambiente.',
        ].join('\n'),
        version: '1.0.0',
      },
      servers: [
        {
          // Relativo: o "Try it out" chama o mesmo servidor que abriu o Swagger (local, homologação ou produção).
          url: '/',
          description: 'Este servidor',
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
        { name: 'Auth', description: 'Cadastro, login e sessão. O token vai no botão Authorize' },
        { name: 'Sites', description: '🔓 Site publicado e galeria de exemplos; 🔒 rascunho, criação, exclusão, endereço e publicação dos sites da própria conta' },
        { name: 'Domínios', description: '🔒 Configuração e gerenciamento de domínios personalizados para os sites' },
        { name: 'SEO', description: '🔒 Metadados, sitemap e configurações de otimização para mecanismos de busca' },
        { name: 'Mídia', description: '🔒 Upload, gerenciamento e manipulação de imagens e arquivos de mídia' },
        { name: 'Contact', description: 'Formulário de contato dos sites e mensagens recebidas' },
        { name: 'Desempenho', description: '🔓 Eventos de visita de um site; 🔒 métricas agregadas da própria conta e da plataforma' },
        { name: 'Assistant', description: 'Configuração, contextos, fluxos e chat do assistente de cada site' },
        { name: 'Editor', description: 'Geração de conteúdo por IA com cota do plano' },
        { name: 'Users', description: 'Contas e administração da plataforma' },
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
      defaultModelRendering: 'model',
      defaultModelsExpandDepth: -1,
      // Com 106 operações ninguém procura rolando a página. O Swagger UI esconde a caixa de
      // busca quando `filter` fica no padrão (false); ligado, a barra filtra por rota, resumo e tag.
      filter: true,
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
      caminho === '/api/v1/editor/geracao-ia' ||
      (agendaRepo && (caminho.startsWith('/api/v1/agenda/')||(options.agendaWebhookPiloto&&caminho==='/api/v1/agenda-webhook/whatsapp'))) ||
      /^\/api\/v1\/sites\/[^/]+\/(assistant\/messages|contato|eventos)$/.test(caminho)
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
  await registerUsuarioRoutes(app, administracao, assinaturas)
  await registerPortfolioUsuarioRoutes(app, repositorioPlataforma, controleDePublicacao)
  await registerDominioRoutes(app, repositorioPlataforma)
  registrarRotasSeo(app, repositorioPlataforma)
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
  await registerMidiaRoutes(app, repositorioPlataforma)
  if(agendaRepo) {
   const configurarAgenda=async(p: import('./contratos.js').PortfolioUsuario|undefined)=>{
      if(!p)return undefined
      const agendas=p.conteudo.website?.paginas.flatMap(p=>p.secoes).filter(s=>s.visivel!==false).flatMap(s=>s.componentes).filter(c=>c.tipo==='formulario'&&c.agendamento?.demonstrativo===false)??[]
      if(agendas.length!==1)return undefined
      const c=agendas[0].agendamento!
      const privada=preferenciasAgenda(await agendaRepo.ler(p.id))
      return {id:p.id,config:{...c,profissionais:c.profissionais.map(x=>({id:x.id,aceitaWhatsApp:privada.profissionais.some(y=>y.id===x.id&&y.aceitaWhatsApp)})),lembretes:privada.lembretes,distribuicao:privada.distribuicao}}
    }
   const sitePublicado=async(endereco:string)=>{
    const p=await repositorioPlataforma.buscarPortfolioPublicado(endereco)
    if(!p || (controleDePublicacao && await controleDePublicacao.siteDoPortfolioSuspenso(p)))return undefined
    return configurarAgenda(p)
   }
   await registrarAgenda(app,{
    siteGerenciavelRecebimentos:async(req,endereco)=>{
     try{
      const sessao=await req.jwtVerify<DadosSessao>()
      const u=await repositorioPlataforma.buscarUsuarioPorId(sessao.usuarioId)
      if(!u||u.status!=='ativo'||!u.emailVerificado)return undefined
      const p=await repositorioPlataforma.buscarPortfolioPorUsuario(sessao.usuarioId,endereco)
      if(!p||p.endereco!==endereco)return undefined
      return configurarAgenda(p)
     }catch{return undefined}
    },
    inicioHistorico:async usuarioId=>{
     const pagos=(await repositorioPlataforma.listarPagamentos(usuarioId)).filter(p=>p.pagoEm&&(p.status==='pago'||p.status==='estornado')).map(p=>Date.parse(p.pagoEm!)).filter(Number.isFinite)
     if(pagos.length)return {em:Math.min(...pagos),origem:'compra'}
     const u=await repositorioPlataforma.buscarUsuarioPorId(usuarioId)
     const em=Date.parse(u?.criadoEm??'')
     return Number.isFinite(em)?{em,origem:'cadastro'}:undefined
    },
    servico:new ServicoAgenda(agendaRepo,options.agendaRelogioPiloto),
    gestao:new GestaoAgenda(agendaRepo,options.agendaRelogioPiloto),
    recebimentos:new RecebimentosAgenda(agendaRepo,options.agendaRelogioPiloto),
    nomeAutorRecebimento:async usuarioId=>(await repositorioPlataforma.buscarUsuarioPorId(usuarioId))?.nome,
    sitePublicado,
    equipe:async(req,siteId)=>{
      try{
        const sessao=await req.jwtVerify<DadosSessao>()
        const u=await repositorioPlataforma.buscarUsuarioPorId(sessao.usuarioId)
        if(!u||u.status!=='ativo'||!u.emailVerificado)return undefined
        const sites=await repositorioPlataforma.listarPortfoliosDoUsuario(sessao.usuarioId)
        const p=preferenciasAgenda(await agendaRepo.ler(siteId)).profissionais.find(p=>p.emailConta===u.email.toLowerCase())
        if(sites.some(p=>p.id===siteId))return {papel:'gestor',usuarioId:sessao.usuarioId,profissionalId:p?.id}
        return p?{papel:'profissional',profissionalId:p.id,usuarioId:sessao.usuarioId}:undefined
      }catch{return undefined}
    }
  })
   // O prazo da fila não depende de um navegador aberto. Reutiliza o agendador,
   // com mutação transacional por site, sem ativar transporte externo.
   if(agendaRepo instanceof AgendaPostgres){
    const persistente=agendaRepo
    const agendador=new AgendadorAgenda(async()=>{
     const agora=Date.now()
     for(const endereco of await persistente.enderecosComPrazoVencido(agora)){
      try{const site=await sitePublicado(endereco);if(site)await persistente.alterar(site.id,a=>atualizarEncaixes(a,site.config,agora))}
      catch{app.log.warn('Falha no ciclo de prazos da agenda integrada')}
     }
    },15000,()=>app.log.warn('Falha na consulta dos prazos da agenda integrada'))
    app.addHook('onReady',async()=>{agendador.iniciar()})
    app.addHook('onClose',async()=>{await agendador.parar()})
   }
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
        message: mensagemDeValidacao(error.validation),
        details: {
          validation: error.validation,
        },
      })
    }

    // Rede de segurança: os controladores de site já tratam cada código explicitamente.
    // A tabela abaixo mantém o mesmo HTTP de cada controlador quando um caminho novo esquece o tratamento.
    if (error instanceof ErroPortfolioUsuario) {
      const resposta = RESPOSTA_DO_ERRO_DE_SITE[error.codigo] ?? { status: 409, mensagem: error.message }
      const mensagem = error.message && error.message !== error.codigo ? error.message : resposta.mensagem
      return reply.code(resposta.status).send({ code: error.codigo, message: mensagem })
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

    // Erro do cliente que o Fastify detecta antes da rota (corpo vazio, JSON malformado, tipo de conteúdo): não é falha do servidor.
    if (error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({
        code: 'REQUISICAO_INVALIDA',
        message: 'Não foi possível ler a requisição: corpo vazio, JSON inválido, tipo de conteúdo não aceito ou endereço longo demais.',
      })
    }

    request.log.error(error)

    return reply.code(error.statusCode ?? 500).send({
      code: 'INTERNAL_ERROR',
      message: 'Não foi possível concluir a operação.',
    })
  })

  if (options.distParaTeste && process.env.NODE_ENV !== 'test') throw new Error('distParaTeste exige NODE_ENV=test')
  const distPath = options.distParaTeste ?? (process.env.NODE_ENV === 'test' ? process.env.G3_DIST_TESTE || undefined : undefined) ?? join(process.cwd(), 'build', 'frontend')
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
    // Rastreadores (LinkedIn, WhatsApp, Facebook) não executam JavaScript, então os
    // metadados precisam estar prontos no HTML de resposta — inclusive para o /ana.
    const htmlBase = readFileSync(join(distPath, 'index.html'), 'utf-8')
    // HTML da raiz da plataforma com metadados institucionais do Prumo G3 (fallback quando
    // a requisição não corresponde a nenhum site publicado).
    const htmlRaizInstitucional = aplicarMetadadosNoHtml(htmlBase, metadadosDaPlataforma(origemPublica('https://prumog3.onrender.com')))

    // --- Resolução multi-tenant por domínio personalizado ---
    // Quando a requisição chega com um Host que é um domínio personalizado verificado,
    // o site correspondente é servido diretamente, sem iframe e sem redirecionamento.
    // Rotas administrativas (/api/v1/me/*, /admin, etc.) são bloqueadas em domínios de terceiros.
    const servicoDominiosResolucao = new ServicoDominios(repositorioPlataforma)
    const dominiosDaPlataforma = new Set<string>([
      'localhost',
      '127.0.0.1',
      '0.0.0.0',
      config.dominioOficial?.toLowerCase(),
      'prumog3.onrender.com',
      'g3-api-hml.onrender.com',
    ].filter(Boolean) as string[])

    function ehDominioDaPlataforma(hostname: string): boolean {
      const h = hostname.toLowerCase().split(':')[0] // remove porta
      if (dominiosDaPlataforma.has(h)) return true
      // Subdomínios do domínio oficial
      if (config.dominioOficial && h.endsWith(`.${config.dominioOficial.toLowerCase()}`)) return true
      return false
    }

    // Rotas que NÃO podem ser acessadas por domínio personalizado (só pela plataforma).
    const rotasAdministrativas = /^\/(api\/v1\/me\/|admin|docs|auth|login|cadastro)/

    app.addHook('onRequest', async (request, reply) => {
      const hostname = request.hostname.toLowerCase().split(':')[0]

      // Pula resolução para domínios da plataforma
      if (ehDominioDaPlataforma(hostname)) return

      // Pula requisições para assets estáticos (CSS, JS, imagens)
      if (request.url.startsWith('/assets/')) return

      // Bloqueia rotas administrativas em domínios de terceiros
      if (rotasAdministrativas.test(request.url)) {
        return reply.code(404).send({ code: 'NOT_FOUND', message: 'Not found.' })
      }

      // Tenta resolver o domínio personalizado
      try {
        const portfolio = await servicoDominiosResolucao.resolverPorDominio(hostname)
        if (portfolio && portfolio.publicado && portfolio.conteudoPublicado) {
          // Armazena no contexto da requisição para o handler de HTML usar
          ;(request as any).dominioPersonalizado = {
            portfolioId: portfolio.id,
            endereco: portfolio.endereco,
            hostname,
          }
        }
      } catch {
        // Falha na resolução: continua com o fluxo normal
      }
    })

    // Handler para a raiz em domínio personalizado (via setNotFoundHandler abaixo)
    // A resolução multi-tenant é feita pelo onRequest hook, e o not-found handler
    // verifica se é um domínio personalizado para servir o site correto.
    // Cache apenas do HTML publico; nunca guarda decisoes de acesso.
    const htmlPublico = new Map<string, { versao: string; html: string }>()
    const versaoHtml = (p: { id: string; usuarioId: string; endereco: string; revisao: number; atualizadoEm: string }, origem: string) => JSON.stringify([p.id,p.usuarioId,p.endereco,p.revisao,p.atualizadoEm,origem])
    async function servirSitePublicado(request: FastifyRequest<{ Params: { endereco: string } }>, reply: FastifyReply) {
      const endereco = request.params.endereco
      const caminhoComP = request.url.startsWith('/p/')
      if (!caminhoComP && !enderecoNaRaiz(endereco)) return reply.type('text/html; charset=utf-8').send(htmlRaizInstitucional)
      // O /ana passa pelo mesmo pipeline de metadados que qualquer outro site publicado.
      const meta = await repositorioPlataforma.buscarMetadadosPortfolioPublicado(endereco)
      const origem = origemPublica(`${request.protocol}://${request.hostname}`)
      const neutro = () => reply.code(404).type('text/html; charset=utf-8').send(aplicarMetadadosNoHtml(htmlBase, metadadosDoSite(undefined, endereco, origem)))
      const neutroSuspenso = () => reply.type('text/html; charset=utf-8').send(aplicarMetadadosNoHtml(htmlBase, metadadosDoSite(undefined, endereco, origem)))
      if (!meta) { htmlPublico.delete(endereco); return neutro() }
      if (meta.endereco !== endereco) return reply.redirect(caminhoComP ? '/p/' + encodeURIComponent(meta.endereco) : caminhoPublico(meta.endereco), 301)
      if (controleDePublicacao && await controleDePublicacao.siteDoPortfolioSuspenso(meta)) {
        htmlPublico.delete(endereco)
        return neutroSuspenso()
      }
      const guardado = htmlPublico.get(endereco)
      if (guardado?.versao === versaoHtml(meta, origem)) {
        htmlPublico.delete(endereco)
        htmlPublico.set(endereco, guardado)
        return reply.type('text/html; charset=utf-8').send(guardado.html)
      }
      const portfolio = await repositorioPlataforma.buscarPortfolioPublicado(endereco)
      if (!portfolio) { htmlPublico.delete(endereco); return neutro() }
      if (portfolio.endereco !== endereco) return reply.redirect(caminhoComP ? '/p/' + encodeURIComponent(portfolio.endereco) : caminhoPublico(portfolio.endereco), 301)
      if (controleDePublicacao && await controleDePublicacao.siteDoPortfolioSuspenso(portfolio)) {
        htmlPublico.delete(endereco)
        return neutroSuspenso()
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
        tags: ['Sites'],
        summary: 'Página HTML de um site publicado',
        description:
          '🔓 Não exige login. Devolve a página do site com título, descrição, Open Graph e URL canônica do próprio site, para buscadores e prévias de compartilhamento. Endereço antigo (alias de uma troca de endereço) redireciona com 301 para o endereço atual. Endereço inexistente ou não publicado recebe metadados neutros com `noindex`. O conteúdo do site é carregado depois por `GET /api/v1/sites/{endereco}`.',
        params: {
          type: 'object',
          required: ['endereco'],
          properties: { endereco: { type: 'string', minLength: 1, maxLength: 80, description: 'Endereço público do site, por exemplo `ana`.' } },
        },
        response: { 200: { description: 'Página HTML.', type: 'string' }, 301: { description: 'Alias: redireciona para o endereço atual do site.', type: 'null' } },
      },
    }, servirSitePublicado)
    app.get<{ Params: { endereco: string } }>('/:endereco', { schema: { hide: true } }, servirSitePublicado)
    app.setNotFoundHandler(async (request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.code(404).send({ code: 'NOT_FOUND', message: 'Endpoint não encontrado.' })
      }
      // Domínio personalizado na raiz: serve o site com o endereço injetado
      const dominioCustom = (request as any).dominioPersonalizado
      if (dominioCustom && (request.url === '/' || request.url === '')) {
        const origem = `${request.protocol}://${request.hostname}`
        const portfolio = await repositorioPlataforma.buscarPortfolioPublicado(dominioCustom.endereco)
        if (portfolio) {
          const htmlComEndereco = htmlBase.replace(
            '</head>',
            `<script>window.__PRUMO_SITE_ENDERECO__=${JSON.stringify(portfolio.endereco)};window.__PRUMO_DOMINIO_PERSONALIZADO__=true;</script></head>`,
          )
          const html = aplicarMetadadosNoHtml(htmlComEndereco, metadadosDoSite(portfolio.conteudo, dominioCustom.endereco, origem))
          return reply.type('text/html; charset=utf-8').send(html)
        }
      }
      return reply.type('text/html; charset=utf-8').send(htmlRaizInstitucional)
    })
  }

  app.addHook('onClose', async () => {
    if (agendadorVencimentos) clearInterval(agendadorVencimentos)
    await repositorioPlataforma.fechar()
  })

  return app
}
