// Helpers de documentação Swagger. Só descrevem o contrato: não mudam regras.

export const secured = [{ bearerAuth: [] }]

export const publicDoc = (text: string) =>
  `🔓 **Não precisa de login.**\n\n${text}`

export const privateDoc = (text: string) =>
  `🔒 **Precisa de login.**\n\n${text}`

// Quem tem vários sites escolhe qual editar com ?endereco=; sem ele vale o site principal (o mais antigo).
export const consultaDoSite = {
  type: 'object',
  properties: {
    endereco: { type: 'string', minLength: 1, maxLength: 80, description: 'Endereço do site da conta. Opcional: sem ele, o site principal.' },
  },
} as const

// --- Respostas compartilhadas ----------------------------------------------

// O site como a dona dele o recebe: rascunho completo + controle de versão. A versão publicada
// (conteudoPublicado) fica no servidor e nunca sobe nesta resposta — o que o visitante vê é a rota
// pública GET /api/v1/sites/{endereco}. `enderecosAnteriores` só aparece nas rotas que trabalham o
// endereço (GET/PUT /me/sites/rascunho, /me/sites/endereco).
export const siteDaDona = (
  // `aliases` marca as rotas que devolvem também os endereços anteriores; `extras` cobre as rotas que
  // acrescentam algo ao site (o laboratório do assistente devolve o rascunho e a contagem).
  { aliases = false, extras = {} as Record<string, unknown> } = {},
) => ({
  type: 'object',
  required: [
    'id',
    'usuarioId',
    'endereco',
    'conteudo',
    'publicado',
    'emExemplos',
    'revisao',
    'atualizadoEm',
    'alteracoesNaoPublicadas',
    ...(aliases ? ['enderecosAnteriores'] : []),
    ...Object.keys(extras),
  ],
  additionalProperties: false,
  properties: {
    id: { type: 'string', description: 'Identificador interno do site; não muda em troca de endereço.', examples: ['8f2c1a90-4b7d-4e11-9c3a-5d0f1a2b3c4d'] },
    usuarioId: { type: 'string', description: 'Dono do site, sempre a conta autenticada.', examples: ['3a1f9c22-6d44-4b0a-8e51-77bb0c1d2e33'] },
    endereco: { type: 'string', description: 'Endereço público atual (o trecho final de /p/...).', examples: ['maria-3f9a1c2b'] },
    enderecosAnteriores: {
      type: 'array',
      items: { type: 'string' },
      description: 'Endereços já usados por este site, que continuam abrindo ele para a mesma conta.',
      examples: [['padaria-da-maria']],
    },
    conteudo: { $ref: 'PortfolioDocument#' },
    publicado: { type: 'boolean', description: 'true quando existe uma versão no ar para visitantes.' },
    emExemplos: { type: 'boolean', description: 'true quando o site aparece na galeria de exemplos.' },
    revisao: { type: 'integer', minimum: 1, description: 'Versão atual; envie como revisaoEsperada no próximo salvamento.', examples: [5] },
    atualizadoEm: { type: 'string', format: 'date-time', description: 'Data da última alteração.' },
    alteracoesNaoPublicadas: {
      type: 'boolean',
      description: 'true quando o rascunho difere da versão publicada (ou nunca foi publicado).',
    },
    ...extras,
  },
})

// Versão do site que o visitante recebe: a cópia publicada do conteúdo, nunca o rascunho. A rota
// responde com o JSON já montado e guardado em cache (Buffer + ETag) para não remontar o mesmo site
// a cada visita, então este schema descreve o corpo exatamente como ele sai — não o filtra.
export const siteDoVisitante = {
  type: 'object',
  required: ['id', 'usuarioId', 'endereco', 'conteudo', 'publicado', 'emExemplos', 'revisao', 'atualizadoEm'],
  additionalProperties: false,
  properties: {
    id: { type: 'string', description: 'Identificador interno do site. A página pública não usa este campo.', examples: ['8f2c1a90-4b7d-4e11-9c3a-5d0f1a2b3c4d'] },
    usuarioId: { type: 'string', description: 'Identificador interno da conta dona. Identificador, não credencial: a API pública não devolve nome, e-mail nem qualquer dado da conta, e a página pública não usa este campo.', examples: ['3a1f9c22-6d44-4b0a-8e51-77bb0c1d2e33'] },
    endereco: { type: 'string', description: 'Endereço atual do site (aliases antigos devolvem o atual).', examples: ['maria-3f9a1c2b'] },
    conteudo: { $ref: 'PortfolioDocument#' },
    publicado: { type: 'boolean' },
    emExemplos: { type: 'boolean' },
    revisao: { type: 'integer', minimum: 1 },
    atualizadoEm: { type: 'string', format: 'date-time' },
  },
}

// --- Erros -----------------------------------------------------------------

const errorExample = (code: string, message: string, details?: object) => ({
  code,
  message,
  ...(details ? { details } : {}),
})

const errorBody = (
  description: string,
  code: string,
  message: string,
  details?: object,
) => ({
  description,
  type: 'object',
  required: ['code', 'message'],
  properties: {
    code: { type: 'string', description: 'Código do erro.', examples: [code] },
    message: {
      type: 'string',
      description: 'Explicação do erro.',
      examples: [message],
    },
    details: {
      type: 'object',
      additionalProperties: true,
      description: 'Informações extras (opcional).',
      ...(details ? { examples: [details] } : {}),
    },
  },
  examples: [errorExample(code, message, details)],
})

export const err400 = errorBody(
  'Algum dado enviado está incorreto ou faltando.',
  'VALIDATION_ERROR',
  'A requisição não atende ao contrato da API.',
)

export const err401 = errorBody(
  'Precisa fazer login ou o token não é mais válido.',
  'UNAUTHORIZED',
  'Autenticação obrigatória ou token inválido.',
)

export const err404 = (
  code = 'RESOURCE_NOT_FOUND',
  message = 'Item não encontrado.',
  id = 'exemplo-1',
) =>
  errorBody('O `id` informado não existe.', code, message, {
    id,
  })

export const err409Revision = errorBody(
  'Os dados mudaram desde o último GET. Faça um novo GET e tente de novo.',
  'REVISION_CONFLICT',
  'O site mudou depois que esta edição começou. Recarregue a revisão atual antes de salvar.',
  { expectedRevision: 3, currentRevision: 4 },
)

// --- Explicação de cada operação no Swagger ---------------------------------------------------
// Acrescenta ao fim da descrição de cada operação: quem pode chamar, a requisição, os parâmetros, os
// campos do corpo e o ARQUIVO RESPONSÁVEL. O arquivo não vem de uma lista escrita à mão: é o arquivo do
// controlador que registrou a rota, capturado na hora do registro (ver `arquivoDoControlador`).

// A pilha de chamadas de `app.get(...)` aponta o controlador. Aceita o .ts (dev) e o .js (dist-server).
export function arquivoDoControlador(pilha: string | undefined): string | undefined {
  for (const linha of (pilha ?? '').split('\n')) {
    const achado = /(?:backend|dist-server)[\\/]([^:()\s]*(?:controlador|aplicacao)[^:()\s]*?)\.(?:ts|js)/.exec(linha)
    if (achado) return `backend/${achado[1].replace(/\\/g, '/')}.ts`
  }
  return undefined
}

type Operacao = {
  description?: string
  summary?: string
  security?: unknown[]
  parameters?: { name: string; in: string; required?: boolean; description?: string }[]
  requestBody?: { content?: Record<string, { schema?: { properties?: Record<string, { type?: string; description?: string }>; required?: string[] } }> }
  responses?: Record<string, unknown>
  externalDocs?: { description: string; url: string }
}
type DocumentoOpenApi = { paths?: Record<string, Record<string, unknown>> }

const ONDE_FICA_O_PARAMETRO: Record<string, string> = { path: 'parte da URL', query: 'depois do ?', header: 'cabeçalho', cookie: 'cookie' }

export function documentarOperacoes(documento: DocumentoOpenApi, arquivosPorRota: Map<string, string>, repositorio = 'https://github.com/AnaPLysyk/G3/blob/dev/') {
  for (const [caminho, itens] of Object.entries(documento.paths ?? {})) {
    for (const metodo of ['get', 'post', 'put', 'patch', 'delete']) {
      const operacao = itens[metodo] as Operacao | undefined
      if (!operacao) continue

      const exigeLogin = Boolean(operacao.security?.length)
      const escopo = caminho.startsWith('/api/v1/admin/')
        ? 'Administração: exige sessão e papel de administradora.'
        : exigeLogin ? 'Exige sessão: a identidade vem do token, nunca do corpo.' : 'Pública: não exige login.'

      const parametros = (operacao.parameters ?? []).map((p) => {
        const onde = ONDE_FICA_O_PARAMETRO[p.in] ?? p.in
        return `- \`${p.name}\` (${onde}${p.required ? ', obrigatório' : ''})${p.description ? `: ${p.description}` : ''}`
      })
      const corpo = operacao.requestBody?.content?.['application/json']?.schema
      const campos = Object.entries(corpo?.properties ?? {}).map(([nome, campo]) => {
        const obrigatorio = corpo?.required?.includes(nome) ? 'obrigatório' : 'opcional'
        return `- \`${nome}\` (${obrigatorio}${campo.type ? `, ${campo.type}` : ''})${campo.description ? `: ${campo.description}` : ''}`
      })

      const arquivo = arquivosPorRota.get(`${metodo} ${caminho}`)
      operacao.description = [
        operacao.description ?? operacao.summary ?? '',
        '### Como usar esta operação',
        `**Quem pode chamar:** ${escopo}`,
        `**Requisição:** \`${metodo.toUpperCase()} ${caminho}\``,
        parametros.length ? `**Parâmetros:**\n${parametros.join('\n')}` : 'Não há parâmetros de URL.',
        operacao.requestBody ? `**Corpo (body):** JSON com \`Content-Type: application/json\`.${campos.length ? `\n${campos.join('\n')}` : ''}` : 'Não envia corpo.',
        `**Respostas possíveis:** ${Object.keys(operacao.responses ?? {}).join(', ')}.`,
        arquivo ? `**Arquivo responsável:** \`${arquivo}\`` : '',
      ].filter(Boolean).join('\n\n')
      if (arquivo) operacao.externalDocs = { description: 'Abrir o arquivo responsável no GitHub (dev)', url: repositorio + arquivo }
    }
  }
  return documento
}
