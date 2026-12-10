import type { FastifyInstance } from 'fastify'
import { readFile } from 'node:fs/promises'
import type { DadosSessao } from './contratos.js'
import type { RepositorioPlataforma } from './banco/repositorio-plataforma.js'
import type { EnviadorEmail } from '../plataforma/autenticacao/servico-email.js'
import type { Monitoramento } from './monitoramento.js'
import { err401, privateDoc, publicDoc, secured } from './documentos/documentos-openapi.js'
import { configuracaoInfraestruturaSchema, documentacaoDeTestesSchema, indiceDeCodigoSchema, infraestruturaSchema } from './documentos/contratos-comerciais.js'
import { ErroInfraestrutura, ServicoInfraestrutura } from './servico-infraestrutura.js'

// Tudo que não puder ser consultado de verdade volta como 'nao_verificado': a tela mostra "Não verificado"
// em vez de inventar um estado saudável.
type Estado = 'ok' | 'falha' | 'nao_verificado'

export const registerHealthRoutes = async (
  app: FastifyInstance,
  repositorio: RepositorioPlataforma,
  monitoramento: Monitoramento,
  enviadorEmail: EnviadorEmail,
) => {
  const infraestrutura = new ServicoInfraestrutura(repositorio)
  // Liveness: o processo está de pé. Não consulta nada externo, para o Render não reiniciar o serviço
  // só porque o banco está lento.
  app.get(
    '/api/v1/health',
    {
      schema: {
        tags: ['Health'],
        summary: 'Liveness: verifica se o processo da API está no ar',
        description: publicDoc(
          'Teste rápido: se responder `status: "ok"`, o processo está funcionando. **Não** consulta o banco; para saber se a API está apta a atender use `GET /api/v1/health/ready`.',
        ),
        response: {
          200: {
            description: 'Processo disponível.',
            type: 'object',
            required: ['status', 'service', 'timestamp'],
            additionalProperties: false,
            properties: {
              status: { type: 'string', const: 'ok', description: 'Sempre "ok" quando o processo está no ar.', examples: ['ok'] },
              service: { type: 'string', description: 'Nome do serviço.', examples: ['ana-portfolio-api'] },
              timestamp: { type: 'string', format: 'date-time', description: 'Hora atual do servidor.', examples: ['2025-01-15T12:00:00.000Z'] },
            },
          },
        },
      },
    },
    async () => ({ status: 'ok', service: 'ana-portfolio-api', timestamp: new Date().toISOString() }),
  )

  // Readiness: o processo está de pé E consegue falar com a persistência. Sem banco, devolve 503 e nunca
  // finge estar pronto.
  app.get(
    '/api/v1/health/ready',
    {
      schema: {
        tags: ['Health'],
        summary: 'Readiness: verifica se a API está apta a receber requisições',
        description: publicDoc(
          'Confere a dependência crítica (banco de dados) com limite de 3 segundos. `200` quando o banco responde; `503` quando não responde. Não expõe credenciais nem detalhes internos.',
        ),
        response: {
          200: {
            description: 'Apta a receber requisições.',
            type: 'object',
            required: ['status', 'banco'],
            additionalProperties: false,
            properties: { status: { type: 'string', const: 'pronta' }, banco: { type: 'string', examples: ['ok'] } },
          },
          503: {
            description: 'Dependência crítica indisponível.',
            type: 'object',
            required: ['status', 'banco'],
            properties: { status: { type: 'string', const: 'indisponivel' }, banco: { type: 'string', examples: ['falha'] } },
          },
        },
      },
    },
    async (_request, reply) => {
      const banco = await repositorio.verificarSaude()
      if (!banco.ok) {
        monitoramento.registrarIncidente('banco_indisponivel', 'O banco de dados não respondeu à verificação de prontidão.')
        return reply.code(503).send({ status: 'indisponivel', banco: 'falha' })
      }
      return { status: 'pronta', banco: 'ok' }
    },
  )

  // Diagnóstico administrativo: o que dá para medir de verdade, e "não verificado" no resto.
  app.get(
    '/api/v1/admin/infraestrutura',
    {
      schema: {
        tags: ['Health'],
        summary: 'Diagnóstico de infraestrutura (administradora)',
        description: privateDoc(
          'Somente administradora. Estado da aplicação, do banco (com latência medida agora), do serviço de e-mails (configurado ou não), da leitura pública, latência e taxa de erros das últimas requisições (guardadas na memória do processo: reiniciar zera), versão e commit implantados e incidentes desde a última inicialização. O que não pode ser consultado pela aplicação (último deploy, backups, entrega real de e-mails) vem como `nao_verificado`. Não expõe credenciais.',
        ),
        security: secured,
        response: { 200: infraestruturaSchema, 401: err401, 403: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      if (sessao.papel !== 'administradora') {
        return reply.code(403).send({ code: 'FORBIDDEN', message: 'Acesso exclusivo da administradora.' })
      }
      const banco = await repositorio.verificarSaude()
      // A leitura pública é a mesma consulta que atende o visitante em /p/:endereco, medida agora.
      const inicioDaLeitura = Date.now()
      let leituraPublica: { estado: Estado; latenciaMs: number }
      try {
        await repositorio.buscarPortfolioPublicado('verificacao-de-infraestrutura')
        leituraPublica = { estado: 'ok', latenciaMs: Date.now() - inicioDaLeitura }
      } catch {
        leituraPublica = { estado: 'falha', latenciaMs: Date.now() - inicioDaLeitura }
      }
      if (!banco.ok) monitoramento.registrarIncidente('banco_indisponivel', 'O banco de dados não respondeu ao diagnóstico.')
      const emailConfigurado = enviadorEmail.estaConfigurado()
      const naoVerificado = { estado: 'nao_verificado' as Estado }
      return {
        verificadoEm: new Date().toISOString(),
        aplicacao: {
          liveness: 'ok' as Estado,
          readiness: (banco.ok ? 'ok' : 'falha') as Estado,
          iniciadoEm: monitoramento.iniciadoEm.toISOString(),
          uptimeSegundos: Math.round(process.uptime()),
          ambiente: process.env.RENDER === 'true' ? 'render' : process.env.NODE_ENV ?? 'desenvolvimento',
          versao: process.env.npm_package_version ?? null,
          // O Render informa o commit do deploy nesta variável; fora dele não há como saber.
          commit: process.env.RENDER_GIT_COMMIT ?? null,
          ultimoDeploy: naoVerificado,
        },
        banco: { estado: (banco.ok ? 'ok' : 'falha') as Estado, tipo: banco.tipo, latenciaMs: banco.latenciaMs, erro: banco.erro },
        email: {
          estado: (emailConfigurado ? 'nao_verificado' : 'falha') as Estado,
          detalhe: emailConfigurado ? 'Provedor configurado; comunicação e entrega ainda não verificadas.' : 'Provedor de e-mails não configurado neste ambiente.',
          entregaReal: naoVerificado,
        },
        leituraPublica,
        requisicoes: monitoramento.resumoDasRequisicoes(),
        incidentes: monitoramento.incidentes(),
        backups: { ...naoVerificado, detalhe: 'Os backups do Neon são gerenciados pelo provedor e não são consultáveis pela aplicação.' },
        configuracao: await infraestrutura.buscar(),
      }
    },
  )

  // Índice técnico estático gerado no build. Não entrega o código-fonte nem lê segredos.
  app.get('/api/v1/admin/documentacao-codigo', {
    schema: {
      tags: ['Health'],
      summary: 'Índice de arquivos e declarações do código',
      description: privateDoc('Somente administradora. Metadados do código desta compilação: caminhos, linhas, declarações, dependências, referências HTTP e migrations. Não inclui conteúdo de arquivos, valores de configuração ou dados de contas.'),
      security: secured,
      response: { 200: indiceDeCodigoSchema, 401: err401, 403: { $ref: 'ErrorResponse#' }, 503: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    if (sessao.papel !== 'administradora') return reply.code(403).send({ code: 'FORBIDDEN', message: 'Acesso exclusivo da administradora.' })
    try {
      const dados = JSON.parse(await readFile(new URL('./documentos/documentacao-inventario.json', import.meta.url), 'utf8'))
      return reply.header('Cache-Control', 'no-store').send(dados)
    } catch {
      return reply.code(503).send({ code: 'DOCUMENTACAO_INDISPONIVEL', message: 'O índice de código ainda não foi gerado neste ambiente.' })
    }
  })

  // Qualidade dos testes: features, código de teste, cobertura e último resultado, gerados por `npm run docs:testes`.
  // Diferente do índice acima, entrega o código-fonte dos testes (não há segredos neles); por isso só a administradora lê.
  app.get('/api/v1/admin/documentacao-testes', {
    schema: {
      tags: ['Health'],
      summary: 'Documentação dos testes: features, código, cobertura e último resultado',
      description: privateDoc('Somente administradora. Documentação gerada a partir de tests/ (features, cenários, código-fonte dos testes, asserções, rotas citadas, cobertura por módulo, rastreabilidade requisito > cenário > código > resultado) e dos resultados em test-results/. Status "nao-executado" significa que não há resultado; nunca é aprovado por omissão. Não inclui dados de contas.'),
      security: secured,
      response: { 200: documentacaoDeTestesSchema, 401: err401, 403: { $ref: 'ErrorResponse#' }, 503: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    if (sessao.papel !== 'administradora') return reply.code(403).send({ code: 'FORBIDDEN', message: 'Acesso exclusivo da administradora.' })
    try {
      const dados = JSON.parse(await readFile(new URL('./documentos/documentacao-testes.json', import.meta.url), 'utf8'))
      return reply.header('Cache-Control', 'no-store').send(dados)
    } catch {
      return reply.code(503).send({ code: 'DOCUMENTACAO_INDISPONIVEL', message: 'A documentação dos testes ainda não foi gerada neste ambiente. Rode npm run docs:testes.' })
    }
  })

  app.put<{ Body: { itens?: unknown; observacoes?: unknown } }>(
    '/api/v1/admin/infraestrutura/configuracao',
    {
      schema: {
        tags: ['Health'],
        summary: 'Atualiza o inventário da infraestrutura',
        description: privateDoc('Somente administradora. Atualiza a descrição dos componentes que sustentam o sistema. Não aceita nem deve receber credenciais, chaves, tokens ou endereços privados. A alteração fica registrada na auditoria comercial.'),
        security: secured,
        body: {
          type: 'object', required: ['itens'], additionalProperties: false,
          properties: {
            itens: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', required: ['id', 'categoria', 'nome', 'provedor', 'descricao'], additionalProperties: false, properties: {
              id: { type: 'string', minLength: 2, maxLength: 80 }, categoria: { type: 'string', minLength: 2, maxLength: 60 },
              nome: { type: 'string', minLength: 2, maxLength: 100 }, provedor: { type: 'string', minLength: 2, maxLength: 120 }, descricao: { type: 'string', minLength: 2, maxLength: 300 },
            } } },
            observacoes: { type: 'string', maxLength: 1000 },
          },
        },
        response: { 200: configuracaoInfraestruturaSchema, 400: { $ref: 'ErrorResponse#' }, 401: err401, 403: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      if (sessao.papel !== 'administradora') return reply.code(403).send({ code: 'FORBIDDEN', message: 'Acesso exclusivo da administradora.' })
      try {
        return await infraestrutura.salvar(sessao.usuarioId, request.body)
      } catch (erro) {
        if (erro instanceof ErroInfraestrutura) return reply.code(400).send({ code: erro.codigo, message: erro.message })
        throw erro
      }
    },
  )
}
