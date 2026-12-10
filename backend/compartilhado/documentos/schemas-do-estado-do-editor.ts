import type { FastifyInstance } from 'fastify'
import { examples } from './campos-e-exemplos.js'

// Posição e estado visual do editor.
export const registrarSchemasDoEstadoDoEditor = (app: FastifyInstance) => {
  app.addSchema({
    $id: 'Position',
    type: 'object',
    description: 'Posição na tela, em porcentagem.',
    required: ['x', 'y'],
    additionalProperties: false,
    properties: {
      x: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Horizontal (0 a 100).',
        examples: [85],
      },
      y: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Vertical (0 a 100).',
        examples: [80],
      },
    },
  })

  app.addSchema({
    $id: 'EditorState',
    type: 'object',
    description: 'Estado visual do editor (layouts, ícones, estilos e elementos).',
    required: [
      'sectionLayouts',
      'sectionIcons',
      'textStyles',
      'freeElements',
      'assistantLayout',
    ],
    additionalProperties: false,
    properties: {
      sectionLayouts: {
        type: 'object',
        description: 'Layout de cada seção. Chave = nome da seção.',
        additionalProperties: { type: 'string', maxLength: 100 },
        examples: [examples.sectionLayouts],
      },
      sectionIcons: {
        type: 'object',
        description: 'Ícone de cada seção. Chave = nome da seção.',
        additionalProperties: { $ref: 'SectionIconConfig#' },
      },
      textStyles: {
        type: 'object',
        description: 'Estilo de cada texto editável. Chave = nome do texto.',
        additionalProperties: { $ref: 'TextStyle#' },
      },
      freeElements: {
        type: 'array',
        maxItems: 500,
        description: 'Elementos livres da página.',
        items: { $ref: 'FreeElement#' },
      },
      assistantLayout: {
        type: 'object',
        description: 'Posição do robô e do botão de chamada (CTA).',
        required: ['robot', 'cta'],
        additionalProperties: false,
        properties: {
          robot: { $ref: 'Position#' },
          cta: { $ref: 'Position#' },
        },
      },
    },
    examples: [
      {
        sectionLayouts: examples.sectionLayouts,
        sectionIcons: { experience: examples.sectionIcon },
        textStyles: { 'hero.title': examples.textStyle },
        freeElements: [examples.freeElement],
        assistantLayout: examples.assistantLayout,
      },
    ],
  })

  // Elemento do site. Recursivo: filhos usa o próprio schema; a profundidade e a quantidade são conferidas pelo serviço (400 com mensagem clara).
}
