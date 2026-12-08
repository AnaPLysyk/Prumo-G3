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
