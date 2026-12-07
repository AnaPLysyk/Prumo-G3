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

export const revisionHint =
  'Use em `expectedRevision` a `revision` do último GET.'

export const expectedRevisionField = {
  type: 'integer',
  minimum: 1,
  description: 'Use a `revision` retornada pelo último GET.',
  examples: [4],
} as const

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
  'O portfólio foi alterado depois que esta edição começou. Recarregue a revisão atual antes de salvar.',
  { expectedRevision: 3, currentRevision: 4 },
)

export const err409AlreadyExists = (
  resource = 'Recurso',
  id = 'exemplo-1',
) =>
  errorBody(
    'ID duplicado: já existe um item com esse `id`.',
    'RESOURCE_ALREADY_EXISTS',
    `${resource} já existe.`,
    { id },
  )

export const err409Create = (resource: string, id: string) => ({
  description:
    'Os dados mudaram desde o último GET ou já existe um item com esse `id`.',
  oneOf: [
    err409Revision,
    err409AlreadyExists(resource, id),
  ],
})

// --- Respostas de sucesso --------------------------------------------------

/** Resposta padrão de leitura: { revision, updatedAt, data }. */
export const snapshotOf = (description: string, data: object, example?: unknown) => ({
  description,
  type: 'object',
  required: ['revision', 'updatedAt', 'data'],
  properties: {
    revision: {
      type: 'integer',
      description: 'Versão atual dos dados.',
      examples: [4],
    },
    updatedAt: {
      type: 'string',
      format: 'date-time',
      description: 'Data da última alteração.',
      examples: ['2025-01-15T12:00:00.000Z'],
    },
    data: example === undefined ? data : { ...data, examples: [example] },
  },
})

/** Resposta padrão de escrita: o portfólio completo, já com a nova revision. */
export const savedResponse = (
  description =
    'Alteração realizada. A resposta contém o portfólio completo e a nova `revision`.',
) => ({
  description,
  $ref: 'PortfolioSnapshot#',
})

export const idParam = (what: string, example: string) => ({
  type: 'object',
  required: ['id'],
  properties: {
    id: {
      type: 'string',
      minLength: 1,
      description: `Identificador único d${what}.`,
      examples: [example],
    },
  },
})

export const revisionQuery = {
  type: 'object',
  required: ['expectedRevision'],
  additionalProperties: false,
  properties: {
    expectedRevision: {
      ...expectedRevisionField,
      description:
        'Use a `revision` do último GET. Vai na URL, por exemplo: `?expectedRevision=4`.',
    },
  },
} as const

/** Body de escrita: { expectedRevision, data }. */
export const writeBody = (data: object, example: unknown, description?: string) => ({
  type: 'object',
  ...(description ? { description } : {}),
  required: ['expectedRevision', 'data'],
  additionalProperties: false,
  properties: {
    expectedRevision: expectedRevisionField,
    data: {
      description: 'Dados que serão salvos.',
      ...data,
    },
  },
  examples: [{ expectedRevision: 4, data: example }],
})

/** Body de reordenação: { expectedRevision, ids }. */
export const orderBody = (ids: string[]) => ({
  type: 'object',
  description: 'Nova ordem. A lista deve ter exatamente os IDs atuais, sem repetir.',
  required: ['expectedRevision', 'ids'],
  additionalProperties: false,
  properties: {
    expectedRevision: expectedRevisionField,
    ids: {
      type: 'array',
      minItems: 1,
      uniqueItems: true,
      description: 'IDs na ordem em que os itens devem aparecer.',
      items: { type: 'string', minLength: 1 },
      examples: [ids],
    },
  },
  examples: [{ expectedRevision: 4, ids }],
})

/** Enriquecimento exclusivamente documental: conserva o contrato e as rotas registradas. */
import type { OpenAPIV3 } from 'openapi-types'

const pastaPorTag: Record<string, string> = {
  Auth: 'autenticacao/controlador.ts', Health: 'compartilhado/controlador-saude.ts',
  Users: 'administracao/controlador-usuarios.ts', Sites: 'administracao/controlador-usuarios.ts',
  Portfolio: 'site-publico/controlador-usuario.ts', Desempenho: 'site-publico/controlador-desempenho.ts',
  Assinatura: 'assinaturas/controlador-assinaturas.ts', Comercial: 'assinaturas/controlador-assinaturas.ts',
  Servicos: 'servicos/controlador-servicos.ts', Autorizacao: 'servicos/controlador-autorizacao.ts',
  Contact: 'site-publico/controlador-contato.ts', Profile: 'editor/controlador-perfil.ts',
  Content: 'editor/controlador-conteudo.ts', Projects: 'editor/controlador-projetos.ts',
  Experience: 'editor/controlador-experiencia.ts', Appearance: 'editor/controlador-aparencia.ts',
  Editor: 'editor/controlador-editor.ts', Assistant: 'assistente/controlador.ts',
}
const legado = (path: string) => /^\/api\/v1\/(portfolio|profile|hero|about|competencies|education|highlights|content-blocks|projects|experience|appearance|editor|assistant)(\/|$)/.test(path) && !path.startsWith('/api/v1/editor/geracao-ia')
const arquivoDaRota = (path: string, tag: string) => {
  if (path.startsWith('/p/')) return 'compartilhado/aplicacao.ts'
  if (path === '/api/v1/portfolio') return 'site-publico/controlador-publico.ts'
  if (path.startsWith('/api/v1/editor/geracao-ia')) return 'editor/controlador-geracao-ia.ts'
  if (/^\/api\/v1\/admin\/comercial\/(autorizacoes|sites\/)/.test(path)) return 'servicos/controlador-autorizacao.ts'
  if (path.startsWith('/api/v1/admin/comercial/servicos')) return 'servicos/controlador-servicos.ts'
  if (path.startsWith('/api/v1/agenda-webhook/')) return 'agendamentos/webhook.ts'
  if (path.startsWith('/api/v1/agenda/')) return 'agendamentos/controlador.ts'
  return pastaPorTag[tag]
}
const exemplosDeCorpo: Record<string, object> = {

  'post /api/v1/auth/register': { nome: 'Pessoa de Teste', email: 'usuario@example.com', password: 'SENHA_DA_CONTA_DE_TESTE' },
  'post /api/v1/auth/register/verify': { email: 'usuario@example.com', codigo: '123456' },
  'post /api/v1/auth/login/code': { email: 'usuario@example.com' },
  'post /api/v1/auth/login/code/verify': { email: 'usuario@example.com', codigo: '123456' },
  'post /api/v1/auth/password/forgot': { email: 'usuario@example.com' },
  'post /api/v1/auth/password/reset': { email: 'usuario@example.com', codigo: '123456', senhaNova: 'NOVA_SENHA_DE_TESTE' },
  'put /api/v1/me/exemplo': { mostrar: false },
  'post /api/v1/me/assinatura/pagamentos/{id}/informar': { nomePagador: 'Pessoa de Teste' },
  'post /api/v1/admin/comercial/pagamentos/{id}/confirmar': { referenciaBancaria: 'REFERENCIA_FICTICIA_NAO_CONFIRMAR' },
  'post /api/v1/me/servicos': { tipo: 'manutencao', descricao: 'Atualizar os preços do cardápio.', endereco: 'meu-site' },
  'post /api/v1/me/assistant/lab/message': { message: 'Quais são os horários de atendimento?' },
  'post /api/v1/auth/login': { email: 'usuario@example.com', password: 'SENHA_DA_CONTA_DE_TESTE' },
  'put /api/v1/me/endereco': { novoEndereco: 'minha-loja', confirmacao: true },
  'post /api/v1/editor/geracao-ia': { modo: 'componente', pedido: 'Crie uma seção de produtos com imagem, nome e preço.' },
  'post /api/v1/portfolios/{endereco}/assistant/messages': { message: 'Quais são os serviços disponíveis?' },
  'post /api/v1/me/portfolio/despublicar': { revisaoEsperada: 4 },
}
function resolverSchema(doc: OpenAPIV3.Document, schema: OpenAPIV3.SchemaObject | OpenAPIV3.ReferenceObject | undefined): OpenAPIV3.SchemaObject | undefined {
  if (!schema) return
  if ('$ref' in schema) {
    const nome = schema.$ref.split('/').pop()!
    const alvo = doc.components?.schemas?.[nome]
    return alvo && !('$ref' in alvo) ? alvo : undefined
  }
  return schema
}
const gruposIntuitivos: Record<string, string> = {
  Health: 'Saúde e infraestrutura', Auth: 'Cadastro, login e sessões',
  Users: 'Administração de contas', Sites: 'Administração de sites',
  Portfolio: 'Meus sites — criação, edição e publicação', Desempenho: 'Métricas e desempenho dos sites',
  Assinatura: 'Planos, assinatura e pagamentos', Comercial: 'Administração comercial',
  Servicos: 'Solicitações de design e manutenção', Autorizacao: 'Permissões de edição por site',
  Contact: 'Mensagens de contato dos sites', Editor: 'Geração de sites e componentes por IA',
  Assistant: 'Assistente — configuração, testes e publicação', Legado: 'Legado',
}
export function documentarOperacoes(doc: OpenAPIV3.Document): OpenAPIV3.Document {
  const grupos = new Map<string, string>()
  const descricoes = new Map(doc.tags?.map(t => [t.name, t.description ?? '']) ?? [])
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    if (!item) continue
    for (const metodo of ['get','post','put','patch','delete'] as const) {
      const op = item[metodo]
      if (!op) continue
      const arquivo = arquivoDaRota(path, op.tags?.[0] ?? '')
      const antiga = legado(path)
      const admin = path.startsWith('/api/v1/admin/') || (antiga && (metodo !== 'get' && !(path === '/api/v1/assistant/messages' && metodo === 'post') || path === '/api/v1/assistant/config'))
      const autenticada = Boolean(op.security?.length)
      const escopo = admin ? 'Administração — exige sessão e papel administrativo; autorização específica também é exigida nas rotas de edição delegada. Se a operação pertence ao grupo Legado, ela não edita sites de contas comuns.' : antiga ? 'Legado — portfólio original, não seleciona um site de uma conta comum. Para o G3 multiusuário use /me/portfolios e /me/portfolio.' : path.startsWith('/api/v1/me/') ? 'Conta autenticada — a identidade vem da sessão. Quando existir endereco, informe o site da própria conta; não envie usuarioId para trocar de proprietário.' : autenticada ? 'Conta autenticada — use o mecanismo de sessão indicado pelo contrato.' : 'Acesso sem sessão JWT prévia conforme o contrato; outras validações da operação continuam obrigatórias.'
      const corpo = op.requestBody && !('$ref' in op.requestBody) ? op.requestBody.content['application/json'] : undefined
      const schema = resolverSchema(doc, corpo?.schema)
      const campos = schema?.properties ? Object.entries(schema.properties).map(([nome, campo]) => {
        const s = resolverSchema(doc,campo)
        return '- `'+nome+'` — '+(schema.required?.includes(nome)?'obrigatório':'opcional')+'; '+(s?.type ?? 'estrutura definida no schema')+(s?.description ? '. '+s.description : '')+'.'
      }).join('\n') : ''
      const exemplo = exemplosDeCorpo[metodo+' '+path]
      // Não substituir exemplos específicos já registrados pelo controlador.
      if (corpo && exemplo && corpo.example === undefined && corpo.examples === undefined) corpo.example = exemplo
      const parametros = (op.parameters ?? []).filter((p): p is OpenAPIV3.ParameterObject => !('$ref' in p)).map(p => '- `'+p.name+'` ('+(p.in==='path'?'parte da URL':p.in==='query'?'depois de ? na URL':p.in)+') — '+(p.required?'obrigatório':'opcional')+(p.description?'. '+p.description:'')+'.').join('\n')
      const passoSalvar = path === '/api/v1/me/portfolio' && metodo === 'put' ? '\n\n**Como montar um corpo válido:** primeiro faça GET /api/v1/me/portfolio?endereco=meu-site. Copie o objeto conteudo inteiro da resposta e a revisao atual; altere somente os campos desejados. O exemplo abaixo é JavaScript para montar JSON, não é um JSON literal para colar no Swagger:\n\n```js\nconst body = { revisaoEsperada: resposta.revisao, conteudo: resposta.conteudo, publicado: false };\n```\n\nUse publicado: true somente para publicar. Não envie um conteudo vazio ou incompleto.' : ''
      op.description = [
        op.description ?? op.summary ?? '',
        '### Como usar esta operação',
        '**Escopo:** '+escopo,
        '**Requisição:** `'+metodo.toUpperCase()+' '+path+'`.',
        parametros ? '**Parâmetros:**\n'+parametros : 'Não há parâmetros de URL declarados.',
        corpo ? '**Corpo (body):** JSON enviado no campo Request body. Use Content-Type: application/json. Consulte o schema para tipos, limites e campos internos.'+(campos?'\n'+campos:'') : op.requestBody ? 'O formato do corpo está declarado em Request body.' : 'Não envie corpo JSON; use os parâmetros e cabeçalhos indicados.',
        passoSalvar,
        '**Resposta:** consulte Responses para os status '+Object.keys(op.responses ?? {}).join(', ')+'. O código HTTP informa sucesso ou motivo da recusa; a estrutura da resposta está no schema.',
        arquivo ? '**Arquivo responsável:** `backend/'+arquivo+'`. O controlador recebe a requisição; serviços e repositórios importados tratam negócio e dados.' : '**Arquivo responsável:** consulte o controlador do módulo no índice de código.',
        '**Teste seguro:** use homologação com dados fictícios e banco isolado; exemplos não são credenciais reais. Substitua códigos, IDs e endereços pelos retornados no teste. Nunca confirme um pagamento sem verificar o recebimento.',
      ].filter(Boolean).join('\n\n')
      if (arquivo) {
        op.externalDocs = { description: 'Abrir arquivo responsável no GitHub (dev)', url: 'https://github.com/AnaPLysyk/Prumo-G3/blob/dev/backend/'+arquivo }
      }
      const tagOriginal = op.tags?.[0] ?? 'Outras operações'
      const grupo = antiga ? 'Legado' : tagOriginal === 'Portfolio' && !path.startsWith('/api/v1/me/')
        ? 'Sites públicos — consulta e visita'
        : gruposIntuitivos[tagOriginal] ?? tagOriginal
      op.tags = [grupo]
      grupos.set(grupo, grupo === 'Sites públicos — consulta e visita' ? 'Conteúdo publicado e galeria de exemplos; não retorna rascunhos.' : antiga ? 'Portfólio original; não utilizar para edição de sites de contas comuns.' : descricoes.get(tagOriginal) ?? '')
      if (antiga) {
        if (admin && !op.responses['403']) op.responses['403'] = { description: 'Operação exclusiva da administração.', content: {'application/json': {schema: {type:'object',properties:{code:{type:'string',example:'FORBIDDEN'},message:{type:'string'}}}}} }
      }
    }
  }
  doc.tags = [...grupos].map(([name, description]) => ({name, description}))
  return doc
}
