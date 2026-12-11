import type { FastifyInstance, FastifyReply } from 'fastify'
import type { DadosSessao, ResumoDeMidia } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { err400, err401, privateDoc, publicDoc, secured } from '../../compartilhado/documentos/documentos-openapi.js'
import { ErroDeMidia, LIMITE_DA_BIBLIOTECA_BYTES, LIMITE_DE_FOTO_BYTES, LIMITE_DE_VIDEO_BYTES, ServicoDeMidia, type CodigoDeErroDeMidia } from './servico-midia.js'

const STATUS_DO_ERRO: Record<CodigoDeErroDeMidia, number> = {
  MIDIA_INVALIDA: 400,
  MIDIA_CATEGORIA_DIFERENTE: 400,
  MIDIA_GRANDE_DEMAIS: 413,
  BIBLIOTECA_CHEIA: 409,
  MIDIA_NAO_ENCONTRADA: 404,
}

const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'application/octet-stream']
const ID = { type: 'string', format: 'uuid' } as const

const resumoDeMidia = {
  type: 'object', additionalProperties: false,
  required: ['id', 'nome', 'formato', 'categoria', 'bytes', 'url', 'descricao', 'procedencia', 'criadaEm', 'atualizadaEm'],
  properties: {
    id: ID,
    nome: { type: 'string', description: 'Nome mostrado no painel de edição.' },
    formato: { type: 'string', description: 'Tipo MIME verificado pelo conteúdo do arquivo.' },
    categoria: { type: 'string', enum: ['foto', 'video'] },
    bytes: { type: 'integer' },
    largura: { type: 'integer' },
    altura: { type: 'integer' },
    duracaoMs: { type: 'integer' },
    url: { type: 'string', description: 'Endereço público que o site usa para exibir a mídia (começa com /api/v1/midias/).' },
    descricao: { type: 'string' },
    procedencia: { type: 'string', enum: ['enviada', 'prototipo'] },
    criadaEm: { type: 'string', format: 'date-time' },
    atualizadaEm: { type: 'string', format: 'date-time' },
  },
} as const

export const enderecoDaMidia = (id: string) => `/api/v1/midias/${id}`

const paraResposta = ({ usuarioId: _usuarioId, sha256: _sha256, ...midia }: ResumoDeMidia) => ({ ...midia, url: enderecoDaMidia(midia.id) })

const inteiro = (valor: unknown) => (typeof valor === 'string' && /^\d{1,9}$/.test(valor) ? Number(valor) : undefined)

// Intervalo pedido pelo navegador (Range). Safari e o iPhone só tocam vídeo se o servidor responder a ele.
function intervalo(cabecalho: string | undefined, tamanho: number): { inicio: number; fim: number } | 'invalido' | undefined {
  if (!cabecalho) return undefined
  const achado = /^bytes=(\d*)-(\d*)$/.exec(cabecalho.trim())
  if (!achado || (achado[1] === '' && achado[2] === '')) return 'invalido'
  let inicio: number
  let fim: number
  if (achado[1] === '') {
    const ultimos = Number(achado[2])
    if (ultimos === 0) return 'invalido'
    inicio = Math.max(0, tamanho - ultimos)
    fim = tamanho - 1
  } else {
    inicio = Number(achado[1])
    fim = achado[2] === '' ? tamanho - 1 : Math.min(Number(achado[2]), tamanho - 1)
  }
  return inicio > fim || inicio >= tamanho ? 'invalido' : { inicio, fim }
}

export const registerMidiaRoutes = async (app: FastifyInstance, repositorio: RepositorioPlataforma) => {
  const midias = new ServicoDeMidia(repositorio)

  const responderErro = (reply: FastifyReply, erro: unknown) => {
    if (erro instanceof ErroDeMidia) return reply.code(STATUS_DO_ERRO[erro.codigo]).send({ code: erro.codigo, message: erro.message })
    throw erro
  }

  // O endereço público não passa pela sessão: o site publicado é visto por qualquer visitante.
  app.get<{ Params: { id: string } }>(
    '/api/v1/midias/:id',
    {
      schema: {
        tags: ['Mídia'],
        summary: 'Exibe uma foto ou vídeo da biblioteca',
        description: publicDoc('É o endereço que os sites usam para mostrar fotos e vídeos guardados no banco. Aceita o cabeçalho `Range`, necessário para tocar vídeo no iPhone e para avançar o vídeo. O `id` é um UUID aleatório: quem não o conhece não encontra a mídia. Responde com `ETag`; a troca do arquivo na biblioteca mantém o mesmo endereço.'),
        params: { type: 'object', required: ['id'], properties: { id: ID } },
        response: { 404: { $ref: 'ErrorResponse#' }, 416: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      const midia = await midias.buscarParaExibir(request.params.id)
      if (!midia) return reply.code(404).send({ code: 'MIDIA_NAO_ENCONTRADA', message: 'Mídia não encontrada.' })
      const etag = `"${midia.sha256}"`
      reply
        .header('ETag', etag)
        .header('Cache-Control', 'public, max-age=60, stale-while-revalidate=600')
        .header('Accept-Ranges', 'bytes')
        .header('Content-Type', midia.formato)
        .header('X-Content-Type-Options', 'nosniff')
        .header('Cross-Origin-Resource-Policy', 'cross-origin')
        .header('Content-Security-Policy', "default-src 'none'; sandbox")
      if (request.headers['if-none-match'] === etag) return reply.code(304).send()
      const pedido = intervalo(request.headers.range, midia.bytes)
      if (pedido === 'invalido') return reply.code(416).type('application/json; charset=utf-8').header('Content-Range', `bytes */${midia.bytes}`).send({ code: 'INTERVALO_INVALIDO', message: 'Intervalo de bytes fora do arquivo.' })
      if (pedido) {
        return reply
          .code(206)
          .header('Content-Range', `bytes ${pedido.inicio}-${pedido.fim}/${midia.bytes}`)
          .header('Content-Length', pedido.fim - pedido.inicio + 1)
          .send(midia.conteudo.subarray(pedido.inicio, pedido.fim + 1))
      }
      return reply.header('Content-Length', midia.bytes).send(midia.conteudo)
    },
  )

  app.get(
    '/api/v1/me/midias',
    {
      schema: {
        tags: ['Mídia'],
        summary: 'Lista a biblioteca de mídia da conta',
        description: privateDoc('Fotos e vídeos guardados no banco, da mais recente para a mais antiga, sem o conteúdo dos arquivos. `usadoBytes` e `limiteBytes` mostram quanto da biblioteca já foi ocupado.'),
        security: secured,
        response: {
          200: {
            type: 'object', additionalProperties: false,
            required: ['itens', 'usadoBytes', 'limiteBytes'],
            properties: { itens: { type: 'array', items: resumoDeMidia }, usadoBytes: { type: 'integer' }, limiteBytes: { type: 'integer' } },
          },
          401: err401,
        },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const itens = await midias.listar(sessao.usuarioId)
      return { itens: itens.map(paraResposta), usadoBytes: itens.reduce((soma, item) => soma + item.bytes, 0), limiteBytes: LIMITE_DA_BIBLIOTECA_BYTES }
    },
  )

  // Escopo próprio: só aqui o corpo pode ser o arquivo inteiro (até 60 MB); o resto da API segue com o limite padrão.
  // Sem `await`: o plugin carrega junto com os demais, depois do tratamento de erros da aplicação (senão herdaria o padrão do Fastify).
  app.register(async (escopo) => {
    escopo.addContentTypeParser(TIPOS_ACEITOS, { parseAs: 'buffer', bodyLimit: LIMITE_DE_VIDEO_BYTES + 1024 }, (_requisicao, corpo, pronto) => pronto(null, corpo))

    escopo.post<{ Body: Buffer; Querystring: { nome?: string; descricao?: string; largura?: string; altura?: string; duracaoMs?: string } }>(
      '/api/v1/me/midias',
      {
        bodyLimit: LIMITE_DE_VIDEO_BYTES + 1024,
        schema: {
          tags: ['Mídia'],
          summary: 'Envia uma foto ou vídeo para a biblioteca',
          description: privateDoc(`O corpo é o arquivo (JPG, PNG, WebP ou GIF até ${LIMITE_DE_FOTO_BYTES / 1024 / 1024} MB; MP4 ou WebM até ${LIMITE_DE_VIDEO_BYTES / 1024 / 1024} MB), com o \`Content-Type\` do arquivo. O servidor confere o conteúdo e ignora o tipo declarado. Se a conta já tem o mesmo arquivo, devolve a mídia existente com \`repetida: true\` (status 200) em vez de duplicar; um arquivo novo devolve 201.`),
          security: secured,
          querystring: {
            type: 'object',
            properties: {
              nome: { type: 'string', maxLength: 160, description: 'Nome mostrado no painel; sem ele vale "Foto" ou "Vídeo".' },
              descricao: { type: 'string', maxLength: 300 },
              largura: { type: 'string', pattern: '^\\d{1,5}$', description: 'Medida informada pelo navegador, usada só quando o arquivo não permite medir.' },
              altura: { type: 'string', pattern: '^\\d{1,5}$' },
              duracaoMs: { type: 'string', pattern: '^\\d{1,8}$' },
            },
          },
          response: {
            200: { type: 'object', additionalProperties: false, required: ['midia', 'repetida'], properties: { midia: resumoDeMidia, repetida: { type: 'boolean' } } },
            201: { type: 'object', additionalProperties: false, required: ['midia', 'repetida'], properties: { midia: resumoDeMidia, repetida: { type: 'boolean' } } },
            400: err400,
            401: err401,
            409: { $ref: 'ErrorResponse#' },
            413: { $ref: 'ErrorResponse#' },
          },
        },
      },
      async (request, reply) => {
        const sessao = await request.jwtVerify<DadosSessao>()
        if (!Buffer.isBuffer(request.body) || request.body.length === 0) return reply.code(400).send({ code: 'MIDIA_INVALIDA', message: 'Envie o arquivo no corpo da requisição.' })
        try {
          const { nome, descricao, largura, altura, duracaoMs } = request.query
          const resultado = await midias.enviar(sessao.usuarioId, request.body, { nome: nome ?? '', descricao, largura: inteiro(largura), altura: inteiro(altura), duracaoMs: inteiro(duracaoMs) })
          return reply.code(resultado.repetida ? 200 : 201).send({ midia: paraResposta(resultado.midia), repetida: resultado.repetida })
        } catch (erro) {
          return responderErro(reply, erro)
        }
      },
    )

    escopo.put<{ Params: { id: string }; Body: Buffer }>(
      '/api/v1/me/midias/:id/arquivo',
      {
        bodyLimit: LIMITE_DE_VIDEO_BYTES + 1024,
        schema: {
          tags: ['Mídia'],
          summary: 'Troca o arquivo de uma mídia mantendo o endereço',
          description: privateDoc('Substitui a foto ou o vídeo por outro arquivo da mesma categoria. O `id` e o endereço continuam os mesmos, então todo lugar do site que usa esta mídia passa a mostrar o novo arquivo. Se o site já está publicado, a troca aparece no ar na hora, sem republicar.'),
          security: secured,
          params: { type: 'object', required: ['id'], properties: { id: ID } },
          response: { 200: resumoDeMidia, 400: err400, 401: err401, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' }, 413: { $ref: 'ErrorResponse#' } },
        },
      },
      async (request, reply) => {
        const sessao = await request.jwtVerify<DadosSessao>()
        if (!Buffer.isBuffer(request.body) || request.body.length === 0) return reply.code(400).send({ code: 'MIDIA_INVALIDA', message: 'Envie o arquivo no corpo da requisição.' })
        try {
          return paraResposta(await midias.substituir(sessao.usuarioId, request.params.id, request.body))
        } catch (erro) {
          return responderErro(reply, erro)
        }
      },
    )
  })

  app.patch<{ Params: { id: string }; Body: { nome?: string; descricao?: string } }>(
    '/api/v1/me/midias/:id',
    {
      schema: {
        tags: ['Mídia'],
        summary: 'Edita o nome e a descrição de uma mídia',
        description: privateDoc('A descrição serve de texto alternativo (leitores de tela) e de legenda quando o site a mostra.'),
        security: secured,
        params: { type: 'object', required: ['id'], properties: { id: ID } },
        body: { type: 'object', additionalProperties: false, minProperties: 1, properties: { nome: { type: 'string', maxLength: 160 }, descricao: { type: 'string', maxLength: 300 } } },
        response: { 200: resumoDeMidia, 400: err400, 401: err401, 404: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return paraResposta(await midias.atualizar(sessao.usuarioId, request.params.id, request.body))
      } catch (erro) {
        return responderErro(reply, erro)
      }
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/api/v1/me/midias/:id',
    {
      schema: {
        tags: ['Mídia'],
        summary: 'Exclui uma mídia da biblioteca',
        description: privateDoc('Apaga o arquivo do banco. Sites que ainda usam esta mídia passam a mostrar o espaço vazio; troque o arquivo em vez de excluir quando a mídia estiver em uso.'),
        security: secured,
        params: { type: 'object', required: ['id'], properties: { id: ID } },
        response: { 204: { description: 'Mídia excluída.', type: 'null' }, 401: err401, 404: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        await midias.excluir(sessao.usuarioId, request.params.id)
        return reply.code(204).send()
      } catch (erro) {
        return responderErro(reply, erro)
      }
    },
  )
}
