import type { FastifyInstance } from 'fastify'
import { examples, id, text } from './campos-e-exemplos.js'

// Aparência geral, ícones de seção, estilos de texto e elementos livres.
export const registrarSchemasDeAparencia = (app: FastifyInstance) => {
  app.addSchema({
    $id: 'Appearance',
    type: 'object',
    description: 'Aparência geral do portfólio.',
    required: [
      'theme',
      'language',
      'accent',
      'intensity',
      'spacing',
      'pageFormat',
      'footerText',
    ],
    additionalProperties: false,
    properties: {
      theme: {
        type: 'string',
        enum: ['dark', 'light'],
        description: 'Tema: `dark` (escuro) ou `light` (claro).',
        examples: ['dark'],
      },
      language: {
        type: 'string',
        enum: ['pt', 'en', 'es'],
        description: 'Idioma: `pt`, `en` ou `es`.',
        examples: ['pt'],
      },
      accent: {
        type: 'string',
        pattern: '^#[0-9A-Fa-f]{6}$',
        description: 'Cor de destaque em hexadecimal, com 6 dígitos.',
        examples: ['#7C3AED'],
      },
      intensity: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Intensidade dos efeitos visuais (0 a 100).',
        examples: [60],
      },
      spacing: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Espaçamento entre elementos (0 a 100).',
        examples: [50],
      },
      pageFormat: {
        type: 'string',
        enum: ['balanced', 'editorial', 'panoramic'],
        description: 'Formato da página: `balanced`, `editorial` ou `panoramic`.',
        examples: ['balanced'],
      },
      footerText: text('Texto do rodapé (pode ficar vazio).', '© 2025 Maria Exemplo', 500, 0),
    },
    examples: [examples.appearance],
  })

  app.addSchema({
    $id: 'SectionIconConfig',
    type: 'object',
    description: 'Ícone de uma seção.',
    required: ['icon', 'size', 'position', 'system', 'color'],
    additionalProperties: false,
    properties: {
      icon: text('Nome do ícone.', 'briefcase', 100),
      size: {
        type: 'number',
        minimum: 8,
        maximum: 256,
        description: 'Tamanho em pixels (8 a 256).',
        examples: [24],
      },
      position: {
        type: 'string',
        enum: ['before', 'after'],
        description: 'Posição em relação ao título: `before` (antes) ou `after` (depois).',
        examples: ['before'],
      },
      system: {
        type: 'boolean',
        description: '`true` usa a cor do sistema; `false` usa a cor do campo `color`.',
        examples: [true],
      },
      color: text('Cor do ícone (ex.: "#7C3AED").', '#7C3AED', 40, 0),
    },
    examples: [examples.sectionIcon],
  })

  app.addSchema({
    $id: 'TextStyle',
    type: 'object',
    description: 'Estilo de um texto. Todos os campos são opcionais.',
    additionalProperties: false,
    properties: {
      fontFamily: text('Fonte.', 'Inter, sans-serif', 200, 0),
      fontSize: {
        type: 'number',
        minimum: 8,
        maximum: 160,
        description: 'Tamanho da fonte em pixels (8 a 160).',
        examples: [18],
      },
      fontWeight: {
        type: 'number',
        minimum: 100,
        maximum: 900,
        description: 'Peso da fonte (100 a 900). 400 = normal, 700 = negrito.',
        examples: [600],
      },
      color: text('Cor do texto.', '#FFFFFF', 40, 0),
      textAlign: {
        type: 'string',
        enum: ['left', 'center', 'right'],
        description: 'Alinhamento: `left`, `center` ou `right`.',
        examples: ['left'],
      },
      width: text('Largura (ex.: "80%").', '80%', 30, 0),
      paddingInline: text('Margem interna lateral (ex.: "16px").', '16px', 30, 0),
    },
    examples: [examples.textStyle],
  })

  app.addSchema({
    $id: 'FreeElement',
    type: 'object',
    description: 'Elemento livre posicionado na página.',
    required: ['id', 'section', 'type'],
    additionalProperties: false,
    properties: {
      id: id('o elemento', 'badge-1'),
      section: text('Seção onde o elemento aparece.', 'hero', 100),
      type: {
        type: 'string',
        enum: ['icon', 'badge', 'divider', 'layout'],
        description: 'Tipo: `icon`, `badge`, `divider` ou `layout`.',
        examples: ['badge'],
      },
      icon: text('Nome do ícone (para `icon`).', 'star', 100, 0),
      text: text('Texto exibido (para `badge`).', 'Disponível', 500, 0),
      x: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Posição horizontal em % (0 a 100).',
        examples: [10],
      },
      y: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Posição vertical em % (0 a 100).',
        examples: [20],
      },
      size: {
        type: 'number',
        minimum: 8,
        maximum: 256,
        description: 'Tamanho em pixels (8 a 256).',
        examples: [16],
      },
      color: text('Cor do elemento.', '#7C3AED', 40, 0),
      useSystemColor: {
        type: 'boolean',
        description: '`true` usa a cor de destaque do portfólio.',
        examples: [true],
      },
      layout: text('Nome do layout (para `layout`).', 'balanced', 100, 0),
    },
    examples: [examples.freeElement],
  })
}
