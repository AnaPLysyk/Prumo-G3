import type { FastifyInstance } from 'fastify'
import { examples, id, text, list } from './campos-e-exemplos.js'

// Assistente do site: identidade, fluxos, cenários de teste e configuração publicada.
export const registrarSchemasDoAssistente = (app: FastifyInstance) => {
  app.addSchema({
    $id: 'AssistantContext',
    type: 'object',
    description: 'Um assunto que o assistente sabe responder.',
    required: ['id', 'title', 'category', 'keywords', 'content', 'enabled'],
    additionalProperties: false,
    properties: {
      id: id('o contexto', 'contato'),
      title: text('Título do assunto.', 'Como entrar em contato', 160),
      category: text('Categoria.', 'Contato', 100),
      keywords: list('Palavras que ativam este assunto.', ['contato', 'email']),
      questions: list('Perguntas conhecidas para este assunto.', ['Como entrar em contato?']),
      variations: list('Variações das perguntas.', ['Onde encontro o contato?']),
      synonyms: list('Sinônimos usados na identificação.', ['falar', 'conversar']),
      references: list('Referências públicas relacionadas.', ['Seção Contato']),
      content: text('Texto usado na resposta.', examples.assistantContext.content, 5000),
      enabled: {
        type: 'boolean',
        description: '`true` = o assistente usa este assunto.',
        examples: [true],
      },
    },
    examples: [examples.assistantContext],
  })

  app.addSchema({
    $id: 'AssistantIdentity',
    type: 'object',
    description: 'Identidade e mensagens do assistente publicado.',
    required: ['name', 'avatarUrl', 'welcomeMessage', 'tone', 'suggestions', 'unknownMessage', 'visible'],
    additionalProperties: false,
    properties: {
      name: text('Nome exibido no chat (pode ficar vazio enquanto estiver desativado).', 'Assistente do portfólio', 120, 0),
      avatarUrl: text('URL, data URL de imagem/GIF/vídeo curto, prumo-3d:N ou prumo-orbita.', '', 3000000, 0),
      welcomeMessage: text('Mensagem de boas-vindas (pode ficar vazia enquanto estiver desativado).', 'Olá! Como posso ajudar?', 1200, 0),
      tone: { type: 'string', enum: ['profissional', 'acolhedor', 'direto', 'informal'] },
      suggestions: {
        type: 'array',
        maxItems: 20,
        items: { type: 'string', minLength: 1, maxLength: 120 },
      },
      unknownMessage: text('Resposta quando nenhum fluxo corresponde (pode ficar vazia enquanto estiver desativado).', 'Não encontrei essa informação.', 1200, 0),
      visible: { type: 'boolean', description: 'Exibe o acesso ao chat no portfólio.' },
      position: { type: 'string', enum: ['inferior-direita', 'inferior-esquerda', 'superior-direita', 'superior-esquerda'], description: 'Canto do site onde o ícone do assistente aparece (padrão: inferior-direita).' },
      positionX: { type: 'number', minimum: 4, maximum: 96, description: 'Posição horizontal livre do ícone, em porcentagem da tela.' },
      positionY: { type: 'number', minimum: 4, maximum: 96, description: 'Posição vertical livre do ícone, em porcentagem da tela.' },
    },
    examples: [examples.assistantIdentity],
  })

  app.addSchema({
    $id: 'AssistantFlowBlock',
    type: 'object',
    description: 'Bloco visual de pergunta, resposta, condição ou ligação.',
    required: ['id', 'type', 'title', 'content', 'x', 'y', 'questions', 'minMatch'],
    additionalProperties: false,
    properties: {
      id: id('o bloco', 'pergunta-contato'),
      type: { type: 'string', enum: ['pergunta', 'resposta', 'condicao', 'ligacao'] },
      title: text('Título do bloco.', 'Como entrar em contato', 160),
      content: text('Expressão da condição ou resposta registrada.', '', 5000, 0),
      x: { type: 'number', description: 'Posição horizontal no editor.' },
      y: { type: 'number', description: 'Posição vertical no editor.' },
      questions: {
        type: 'array',
        maxItems: 50,
        description: 'Perguntas ou expressões equivalentes usadas na correspondência.',
        items: { type: 'string', minLength: 1, maxLength: 300 },
      },
      minMatch: {
        type: 'integer',
        minimum: 0,
        maximum: 100,
        description: 'Percentual mínimo da pontuação determinística de correspondência.',
        examples: [60],
      },
      targetFlowId: id('o fluxo destino', 'fluxo-contato'),
    },
    examples: [examples.assistantFlow.blocks[0]],
  })

  app.addSchema({
    $id: 'AssistantFlowConnection',
    type: 'object',
    description: 'Conexão entre blocos do mesmo fluxo.',
    required: ['id', 'from', 'to'],
    additionalProperties: false,
    properties: {
      id: id('a conexão', 'contato-resposta'),
      from: id('o bloco de origem', 'pergunta-contato'),
      to: id('o bloco de destino', 'resposta-contato'),
      condition: {
        type: 'string',
        enum: ['proximo', 'sim', 'nao'],
        default: 'proximo',
        description: 'Condições usadas somente em blocos de condição.',
      },
    },
    examples: [examples.assistantFlow.connections[0]],
  })

  app.addSchema({
    $id: 'AssistantFlow',
    type: 'object',
    description: 'Fluxo visual do assistente.',
    required: ['id', 'name', 'enabled', 'blocks', 'connections'],
    additionalProperties: false,
    properties: {
      id: id('o fluxo', 'fluxo-contato'),
      name: text('Nome do fluxo.', 'Contato', 160),
      enabled: { type: 'boolean', description: 'Somente fluxos ativos participam das respostas.' },
      blocks: { type: 'array', maxItems: 200, items: { $ref: 'AssistantFlowBlock#' } },
      connections: { type: 'array', maxItems: 500, items: { $ref: 'AssistantFlowConnection#' } },
    },
    examples: [examples.assistantFlow],
  })

  app.addSchema({
    $id: 'AssistantTestCase',
    type: 'object',
    description: 'Cenário privado executado no editor do assistente.',
    required: ['id', 'question', 'expectedContains'],
    additionalProperties: false,
    properties: {
      id: id('o cenário', 'teste-contato'),
      question: text('Pergunta enviada ao teste.', 'Qual é o e-mail?', 1000),
      expectedContains: text('Trecho esperado na resposta.', 'e-mail', 300),
    },
    examples: [examples.assistantTestCase],
  })

  app.addSchema({
    $id: 'PublishedAssistantConfig',
    type: 'object',
    description: 'Cópia imutável do assistente usada pelo chat público.',
    required: ['identity', 'contexts', 'flows', 'enabled', 'usePortfolioKnowledge', 'publishedAt'],
    additionalProperties: false,
    properties: {
      identity: { $ref: 'AssistantIdentity#' },
      contexts: { type: 'array', items: { $ref: 'AssistantContext#' } },
      flows: { type: 'array', items: { $ref: 'AssistantFlow#' } },
      enabled: { type: 'boolean' },
      usePortfolioKnowledge: { type: 'boolean' },
      publishedAt: { type: 'string', format: 'date-time' },
    },
  })

  app.addSchema({
    $id: 'AssistantConfig',
    type: 'object',
    description: 'Configuração do assistente do portfólio.',
    required: ['greeting', 'suggestions', 'contexts'],
    additionalProperties: false,
    properties: {
      greeting: text('Mensagem de boas-vindas (pode ficar vazia enquanto o assistente estiver desativado).', examples.assistant.greeting, 1200, 0),
      suggestions: {
        type: 'array',
        maxItems: 20,
        description: 'Perguntas sugeridas ao visitante.',
        items: { type: 'string', minLength: 1, maxLength: 120 },
        examples: [examples.assistant.suggestions],
      },
      contexts: {
        type: 'array',
        maxItems: 100,
        description: 'Conhecimentos preservados para migração; a execução pública usa fluxos.',
        items: { $ref: 'AssistantContext#' },
      },
      identity: { $ref: 'AssistantIdentity#' },
      flows: {
        type: 'array',
        description: 'Fluxos visuais do assistente.',
        items: { $ref: 'AssistantFlow#' },
      },
      testCases: {
        type: 'array',
        description: 'Cenários privados executados dentro do editor.',
        items: { $ref: 'AssistantTestCase#' },
      },
      enabled: {
        type: 'boolean',
        default: true,
        description: 'Liga ou desliga o assistente.',
      },
      usePortfolioKnowledge: {
        type: 'boolean',
        default: true,
        description: 'Permite responder com conteúdo público do portfólio além dos fluxos.',
      },
      published: { $ref: 'PublishedAssistantConfig#' },
    },
    examples: [examples.assistant],
  })
}
