import type { FastifyInstance } from 'fastify'
import type { DadosSessao } from '../../compartilhado/contratos.js'
import type { PortfolioDocument } from '../../compartilhado/tipos.js'
import { createHash } from 'node:crypto'
import type { MetadadosPortfolioPublicado, RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { ErroPortfolioUsuario, LIMITE_DE_SITES_POR_CONTA, PortfolioUsuarioService } from './servico-usuario.js'
import type { ServicoAssinaturas } from '../../plataforma/assinaturas/servico-assinaturas.js'
import { assistenteParaVisitante } from '../assistente-do-site/servico-assistente.js'
import { consultaDoSite, err400, err401, privateDoc, publicDoc, secured, siteDaDona, siteDoVisitante } from '../../compartilhado/documentos/documentos-openapi.js'

interface SalvarPortfolioBody {
  revisaoEsperada: number
  conteudo: PortfolioDocument
  publicado: boolean
}

type ConsultaDoSite = { endereco?: string }

const LIMITE_RESPOSTAS_PUBLICAS = 200
const LIMITE_BYTES_CACHE_PUBLICO = 32 * 1024 * 1024
const versaoPublica = (p: MetadadosPortfolioPublicado) => JSON.stringify([p.id,p.usuarioId,p.endereco,p.revisao,p.atualizadoEm,p.emExemplos])

export const registerPortfolioUsuarioRoutes = async (
  app: FastifyInstance,
  repositorio: RepositorioPlataforma,
  // Sem ele, publicar não exige assinatura (só ambientes de teste).
  assinaturas?: ServicoAssinaturas,
) => {
  const portfolios = new PortfolioUsuarioService(repositorio, assinaturas)
  const respostasPublicas = new Map<string, { versao: string; etag: string; corpo: Buffer; bytes: number }>()
  let bytesEmCache = 0
  const removerCache = (endereco: string) => {
    const anterior = respostasPublicas.get(endereco)
    if (anterior) bytesEmCache -= anterior.bytes
    respostasPublicas.delete(endereco)
  }

  app.get<{ Params: { endereco: string } }>(
    '/api/v1/sites/:endereco',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Exibe um site publicado',
        description: publicDoc('Visitantes recebem somente sites marcados como publicados. Endereços antigos (aliases de uma troca de endereço) devolvem o mesmo site, com o endereço atual no campo "endereco". Site com período gratuito vencido ou conta suspensa pela administração devolve 403 SITE_SUSPENSO (página neutra, sem dados da conta); o conteúdo e o endereço ficam guardados. A resposta é o JSON já montado e guardado em cache com ETag, com exatamente as chaves descritas aqui: id e usuarioId são internos e a página pública não os usa.'),
        params: {
          type: 'object',
          required: ['endereco'],
          properties: { endereco: { type: 'string', minLength: 1, maxLength: 80 } },
        },
        response: { 200: siteDoVisitante, 403: { $ref: 'ErrorResponse#' }, 404: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      try {
        // A portaria e a versao sao verificadas a cada visita, sem baixar o JSON grande do Neon.
        const meta = await portfolios.buscarMetadadosPublicados(request.params.endereco)
        let guardado = respostasPublicas.get(meta.endereco)
        if (guardado?.versao === versaoPublica(meta)) {
          respostasPublicas.delete(meta.endereco)
          respostasPublicas.set(meta.endereco, guardado)
        } else {
          const portfolio = await portfolios.buscarPublicado(request.params.endereco)
          const versao = versaoPublica(portfolio)
          const publico = portfolio
          publico.conteudo.assistant = assistenteParaVisitante(publico.conteudo)
          if (publico.conteudo.prototypeState) {
            Object.keys(publico.conteudo.prototypeState).forEach((chave) => {
              if (chave.startsWith('ana_portfolio_ai_')) delete publico.conteudo.prototypeState![chave]
            })
          }
          const corpo = Buffer.from(JSON.stringify(publico))
          guardado = { versao, etag: `W/"${createHash('sha256').update(versao).digest('hex')}"`, corpo, bytes: corpo.length }
          removerCache(portfolio.endereco)
          if (guardado.bytes <= LIMITE_BYTES_CACHE_PUBLICO) {
            while (respostasPublicas.size >= LIMITE_RESPOSTAS_PUBLICAS || bytesEmCache + guardado.bytes > LIMITE_BYTES_CACHE_PUBLICO) {
              const primeiro = respostasPublicas.keys().next().value
              if (primeiro === undefined) break
              removerCache(primeiro)
            }
            respostasPublicas.set(portfolio.endereco, guardado)
            bytesEmCache += guardado.bytes
          }
        }
        reply.header('ETag', guardado.etag).header('Cache-Control', 'public, max-age=0, must-revalidate')
        if (request.headers['if-none-match'] === guardado.etag) return reply.code(304).send()
        return reply.type('application/json; charset=utf-8').send(guardado.corpo)
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'SITE_SUSPENSO') {
          // A versão guardada não pode sobreviver à suspensão: a próxima visita liberada recalcula.
          removerCache(request.params.endereco)
          return reply.code(403).send({ code: 'SITE_SUSPENSO', message: 'Este site está temporariamente indisponível.' })
        }
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(404).send({ code: erro.codigo, message: 'Portfólio não encontrado.' })
        }
        throw erro
      }
    },
  )

  app.get(
    '/api/v1/exemplos',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Lista os sites de exemplo',
        description: publicDoc(
          'Mostra todos os sites publicados, exceto os que o dono ocultou desmarcando "Em exemplos". O site da administradora fica primeiro. Cada item traz o endereço, o título, o tipo e um identificador anônimo do "dono": quem tem mais de um site publicado aparece como um carrossel.',
        ),
        response: {
          200: {
            type: 'array',
            items: {
              type: 'object',
              required: ['endereco', 'titulo', 'tipo', 'destaque', 'dono', 'atualizadoEm'],
              additionalProperties: false,
              properties: {
                endereco: { type: 'string', examples: ['ana'] },
                titulo: { type: 'string', examples: ['Café Grão de Ouro'] },
                tipo: {
                  type: ['string', 'null'],
                  enum: ['portfolio', 'produto', 'cardapio', 'loja', 'software', 'apresentacao', 'projeto', 'servicos', 'institucional', 'branco', null],
                },
                destaque: { type: 'boolean', description: 'Verdadeiro para o site da administradora.' },
                dono: { type: 'string', description: 'Identificador anônimo de quem publicou; igual em todos os sites da mesma conta.', examples: ['a1b2c3d4e5f6'] },
                atualizadoEm: { type: 'string', format: 'date-time' },
              },
            },
          },
        },
      },
    },
    async () => portfolios.listarExemplos(),
  )

  app.put<{ Body: { mostrar: boolean }; Querystring: ConsultaDoSite }>(
    '/api/v1/me/sites/exemplo',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Escolhe se o próprio site aparece na página de exemplos',
        description: privateDoc(
          'A opção começa ligada para contas novas e existentes. Sites publicados aparecem automaticamente; desmarque para ocultar o seu. Não altera o conteúdo nem a revisão do site.',
        ),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object',
          required: ['mostrar'],
          additionalProperties: false,
          properties: {
            mostrar: { type: 'boolean', description: 'Verdadeiro para aparecer em exemplos.', examples: [true] },
          },
        },
        response: {
          200: {
            type: 'object',
            required: ['mostrar'],
            additionalProperties: false,
            properties: { mostrar: { type: 'boolean' } },
          },
          400: err400,
          401: err401,
          404: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return await portfolios.definirEmExemplos(sessao.usuarioId, request.body.mostrar, request.query.endereco)
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(404).send({ code: erro.codigo, message: 'Portfólio não encontrado.' })
        }
        throw erro
      }
    },
  )

  app.get(
    '/api/v1/me/sites',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Lista os sites da conta autenticada',
        description: privateDoc('Um resumo por site (sem o conteúdo), do mais antigo para o mais novo. O primeiro é o site principal, usado quando uma rota "me" não recebe ?endereco=. O campo "nome" vem vazio enquanto o site ainda não foi nomeado. `suspenso` indica site publicado que está fora do ar.'),
        security: secured,
        response: {
          200: {
            type: 'array',
            items: {
              type: 'object',
              required: ['endereco', 'nome', 'publicado', 'alteracoesNaoPublicadas', 'emExemplos', 'atualizadoEm', 'suspenso'],
              additionalProperties: false,
              properties: {
                endereco: { type: 'string', examples: ['maria-3f9a1c2b'] },
                nome: { type: 'string', examples: ['Padaria da Maria'] },
                publicado: { type: 'boolean' },
                alteracoesNaoPublicadas: { type: 'boolean' },
                emExemplos: { type: 'boolean' },
                atualizadoEm: { type: 'string', format: 'date-time' },
                suspenso: { type: 'boolean', description: 'Verdadeiro quando o site está publicado mas fora do ar (conta bloqueada ou removida, site ou conta suspensos, assinatura ou período gratuito vencidos).', examples: [false] },
                motivoDaSuspensao: { type: 'string', description: 'Motivo em texto genérico, só quando `suspenso` é verdadeiro.', examples: ['Período gratuito ou assinatura vencidos'] },
              },
            },
          },
          401: err401,
        },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      return portfolios.listarDaConta(sessao.usuarioId)
    },
  )

  app.post<{ Querystring: { modelo?: 'studio' } }>(
    '/api/v1/me/sites',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Cria um novo site na conta',
        querystring: { type: 'object', properties: { modelo: { type: 'string', enum: ['studio'], description: 'Modelo demonstrativo exclusivo da administradora' } }, additionalProperties: false },
        description: privateDoc(`Cria um rascunho novo e devolve o site completo (use o "endereco" retornado em ?endereco= nas demais rotas). Limite de ${LIMITE_DE_SITES_POR_CONTA} sites por conta comum. A conta da administradora cria sites sem limite.`),
        security: secured,
        response: {
          201: siteDaDona(),
          401: err401,
          403: { $ref: 'ErrorResponse#' },
          409: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return reply.code(201).send(await portfolios.criarSite(sessao.usuarioId, request.query.modelo === 'studio'))
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'LIMITE_DE_SITES') {
          return reply.code(409).send({ code: erro.codigo, message: `Cada conta pode ter até ${LIMITE_DE_SITES_POR_CONTA} sites.` })
        }
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(403).send({ code: erro.codigo, message: 'Esta conta não pode criar sites novos.' })
        }
        throw erro
      }
    },
  )

  app.delete<{ Params: { endereco: string } }>(
    '/api/v1/me/sites/:endereco',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Exclui um site da conta',
        description: privateDoc('Apaga o rascunho e a versão publicada do site; o endereço deixa de existir. A conta sempre fica com pelo menos um site: excluir o último devolve 409.'),
        security: secured,
        params: {
          type: 'object',
          required: ['endereco'],
          properties: { endereco: { type: 'string', minLength: 1, maxLength: 80 } },
        },
        response: {
          204: { type: 'null' },
          401: err401,
          404: { $ref: 'ErrorResponse#' },
          409: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        await portfolios.excluirSite(sessao.usuarioId, request.params.endereco)
        return reply.code(204).send()
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'ULTIMO_SITE') {
          return reply.code(409).send({ code: erro.codigo, message: 'A conta precisa ficar com pelo menos um site.' })
        }
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(404).send({ code: erro.codigo, message: 'Site não encontrado nesta conta.' })
        }
        throw erro
      }
    },
  )

  app.get<{ Querystring: ConsultaDoSite }>(
    '/api/v1/me/sites/rascunho',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Retorna o rascunho do site da conta autenticada',
        description: privateDoc('A identidade vem da sessão e `?endereco=` escolhe um site da própria conta; sem endereço, vale o site principal. O visitante nunca recebe este rascunho. O campo "publicado" diz se existe versão no ar e "alteracoesNaoPublicadas" diz se o rascunho já difere dela.'),
        security: secured,
        querystring: consultaDoSite,
        response: { 200: siteDaDona({ aliases: true }), 401: err401, 404: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return await portfolios.buscarProprio(sessao.usuarioId, request.query.endereco)
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(404).send({ code: erro.codigo, message: 'Site não encontrado nesta conta.' })
        }
        throw erro
      }
    },
  )

  app.get<{ Querystring: { desejado: string; endereco?: string } }>(
    '/api/v1/me/sites/endereco/disponibilidade',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Consulta se um endereço público pode ser usado',
        description: privateDoc('Normaliza o texto (maiúsculas, espaços e acentos viram slug), valida tamanho/caracteres/palavras reservadas e confere se o endereço está livre entre sites e aliases de todas as contas. O endereço atual do próprio site e os próprios aliases contam como disponíveis. Não reserva nada: a reserva acontece em PUT /me/sites/endereco.'),
        security: secured,
        querystring: {
          type: 'object',
          required: ['desejado'],
          properties: {
            desejado: { type: 'string', minLength: 1, maxLength: 120, description: 'Texto desejado, ex.: "Meu Portfólio".', examples: ['Meu Portfólio'] },
            endereco: { type: 'string', minLength: 1, maxLength: 80, description: 'Endereço atual do site consultado; sem ele, o site principal.' },
          },
        },
        response: {
          200: {
            type: 'object',
            required: ['endereco', 'disponivel', 'problema'],
            additionalProperties: false,
            properties: {
              endereco: { type: 'string', description: 'Slug normalizado.', examples: ['meu-portfolio'] },
              disponivel: { type: 'boolean' },
              problema: { type: ['string', 'null'], description: 'Motivo da recusa, ou null quando está tudo certo.' },
            },
          },
          400: err400,
          401: err401,
        },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      return portfolios.consultarEndereco(sessao.usuarioId, request.query.desejado, request.query.endereco)
    },
  )

  app.put<{ Body: { novoEndereco: string; confirmacao?: boolean }; Querystring: ConsultaDoSite }>(
    '/api/v1/me/sites/endereco',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Personaliza o endereço público do próprio site',
        description: privateDoc('Troca o trecho final de /p/<endereco>. O identificador interno do site não muda; conteúdo, revisão, publicação e assinatura ficam intactos. Antes da primeira publicação a troca é livre; com o site publicado é preciso enviar "confirmacao": true (o cliente confirma com a pessoa). O endereço antigo vira um alias do mesmo dono: continua abrindo o site (a página HTML redireciona para o endereço atual) e não pode ser apropriado por outra conta. Endereço em uso devolve 409; slug inválido ou reservado devolve 400 com a explicação; site de outra conta é tratado como inexistente (404).'),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object',
          required: ['novoEndereco'],
          additionalProperties: false,
          properties: {
            novoEndereco: { type: 'string', minLength: 1, maxLength: 120, description: 'Texto desejado; o servidor normaliza para slug.', examples: ['meu-portfolio'] },
            confirmacao: { type: 'boolean', description: 'Obrigatório (true) quando o site já está publicado.' },
          },
        },
        response: {
          200: siteDaDona({ aliases: true }),
          400: err400,
          401: err401,
          404: { $ref: 'ErrorResponse#' },
          409: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return await portfolios.alterarEndereco(sessao.usuarioId, request.body.novoEndereco, request.body.confirmacao === true, request.query.endereco)
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'ENDERECO_EM_USO') {
          return reply.code(409).send({ code: erro.codigo, message: erro.message })
        }
        if (erro instanceof ErroPortfolioUsuario && (erro.codigo === 'ENDERECO_INVALIDO' || erro.codigo === 'CONFIRMACAO_NECESSARIA')) {
          return reply.code(400).send({ code: erro.codigo, message: erro.message })
        }
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(404).send({ code: erro.codigo, message: 'Site não encontrado nesta conta.' })
        }
        throw erro
      }
    },
  )

  app.put<{ Body: SalvarPortfolioBody; Querystring: ConsultaDoSite }>(
    '/api/v1/me/sites/rascunho',
    {
      // O site pode levar imagens importadas (já reduzidas pelo editor); só esta rota aceita corpo maior que 1 MB.
      bodyLimit: 8 * 1024 * 1024,
      schema: {
        tags: ['Sites'],
        summary: 'Salva o rascunho e, se pedido, publica o próprio site',
        description: privateDoc('A identidade vem da sessão; o body não aceita usuarioId nem portfolioId. Com "publicado": false só o rascunho é gravado e a versão pública não muda (inclusive em quem já está publicado). Com "publicado": true o rascunho vira a versão pública, mantendo o mesmo endereço. Para tirar o site do ar use POST /me/sites/despublicar. Elementos dentro de elementos ("filhos", só em cartao, container, colunas e grade) valem até 3 níveis, 50 filhos por elemento e 300 elementos por página; passar disso devolve 400 com a explicação. Salvar rascunho nunca exige assinatura. A primeira publicação inaugura o período gratuito de 30 dias (1 site publicado; o prazo nunca reinicia). Publicar exige autorização conferida no servidor (assinatura vigente, cortesia da administração, período gratuito vigente ou conta da administradora): sem ela a resposta é 402 ASSINATURA_NECESSARIA e nada é gravado (o cliente deve salvar o rascunho com "publicado": false). Se a conta já está no limite de sites publicados do plano, a resposta é 409 LIMITE_DE_PUBLICACAO; publicações simultâneas nunca ultrapassam o limite.'),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object',
          required: ['revisaoEsperada', 'conteudo', 'publicado'],
          additionalProperties: false,
          properties: {
            revisaoEsperada: { type: 'integer', minimum: 1 },
            conteudo: { $ref: 'PortfolioDocument#' },
            publicado: {
              type: 'boolean',
              description: 'false: só salva o rascunho. true: salva e publica (a versão pública passa a ser este conteúdo).',
              examples: [false],
            },
          },
        },
        response: {
          200: siteDaDona(),
          400: err400,
          401: err401,
          402: { $ref: 'ErrorResponse#' },
          403: { $ref: 'ErrorResponse#' },
          404: { $ref: 'ErrorResponse#' },
          409: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return await portfolios.salvar(
          sessao.usuarioId,
          request.body.revisaoEsperada,
          request.body.conteudo,
          request.body.publicado,
          request.query.endereco,
        )
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'CONFLITO_REVISAO') {
          return reply.code(409).send({ code: erro.codigo, message: 'O portfólio mudou. Recarregue antes de salvar.' })
        }
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'ELEMENTOS_INVALIDOS') {
          return reply.code(400).send({ code: erro.codigo, message: erro.message })
        }
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'ASSINATURA_NECESSARIA') {
          return reply.code(402).send({ code: erro.codigo, message: 'Para publicar, contrate um plano ou peça a liberação à administração. Você continua podendo editar e salvar rascunhos.' })
        }
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'RECURSO_NAO_INCLUSO') {
          return reply.code(403).send({ code: erro.codigo, message: erro.message })
        }
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'CONTA_SUSPENSA') {
          return reply.code(403).send({ code: erro.codigo, message: 'Sua conta está suspensa pela administração e não pode publicar agora. Você pode continuar editando e salvando rascunhos; fale com a administração para reativar.' })
        }
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'LIMITE_DE_PUBLICACAO') {
          return reply.code(409).send({ code: erro.codigo, message: 'Seu plano já está com o limite de sites publicados. Tire outro site do ar antes de publicar este.' })
        }
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(404).send({ code: erro.codigo, message: 'Site não encontrado nesta conta.' })
        }
        throw erro
      }
    },
  )

  app.post<{ Body: { revisaoEsperada: number }; Querystring: ConsultaDoSite }>(
    '/api/v1/me/sites/despublicar',
    {
      schema: {
        tags: ['Sites'],
        summary: 'Tira o próprio site do ar',
        description: privateDoc('Visitantes passam a receber 404. O rascunho não é apagado e, ao publicar de novo, o endereço é o mesmo.'),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object',
          required: ['revisaoEsperada'],
          additionalProperties: false,
          properties: { revisaoEsperada: { type: 'integer', minimum: 1, examples: [3] } },
        },
        response: {
          200: siteDaDona(),
          400: err400,
          401: err401,
          409: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return await portfolios.despublicar(sessao.usuarioId, request.body.revisaoEsperada, request.query.endereco)
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'CONFLITO_REVISAO') {
          return reply.code(409).send({ code: erro.codigo, message: 'O portfólio mudou. Recarregue antes de continuar.' })
        }
        throw erro
      }
    },
  )
}
