import type { FastifyInstance } from 'fastify'
import { examples, id, text, list, optionalUri } from './campos-e-exemplos.js'

// Conteúdo do portfólio: perfil, textos, competências, projetos, experiência, formação e destaques.
export const registrarSchemasDoPortfolio = (app: FastifyInstance) => {
  app.addSchema({
    $id: 'Profile',
    type: 'object',
    description: 'Identidade e contatos exibidos no portfólio.',
    required: [
      'name',
      'area',
      'role',
      'level',
      'company',
      'cep',
      'address',
      'location',
      'email',
      'whatsapp',
      'github',
      'linkedin',
    ],
    additionalProperties: false,
    properties: {
      name: text('Nome completo (pode ficar vazio durante a criação).', 'Maria Exemplo', 120, 0),
      area: text('Área de atuação (pode ficar vazia durante a criação).', 'Qualidade de Software', 100, 0),
      role: text('Cargo ou função (pode ficar vazio durante a criação).', 'QA Analyst', 80, 0),
      level: text('Nível de senioridade (pode ficar vazio durante a criação).', 'Pleno', 40, 0),
      company: text('Empresa atual (pode ficar vazio).', 'Empresa Exemplo', 120, 0),
      cep: text('CEP (pode ficar vazio).', '00000-000', 20, 0),
      address: text('Endereço (pode ficar vazio).', 'Rua Exemplo, 123', 240, 0),
      location: text('Cidade e estado (pode ficar vazio durante a criação).', 'São Paulo, SP', 160, 0),
      email: {
        anyOf: [{ type: 'string', format: 'email' }, { type: 'string', const: '' }],
        description: 'E-mail de contato (pode ficar vazio durante a criação).',
        examples: ['maria@exemplo.com'],
      },
      whatsapp: text('WhatsApp com DDD (pode ficar vazio).', '+55 11 90000-0000', 40, 0),
      github: optionalUri('Link completo do GitHub (pode ficar vazio).', 'https://github.com/exemplo'),
      linkedin: optionalUri('Link completo do LinkedIn (pode ficar vazio).', 'https://www.linkedin.com/in/exemplo'),
      photoUrl: {
        type: 'string',
        maxLength: 3000000,
        description:
          'Foto (opcional): URL pública ou data URL de imagem. Faz parte do documento do site e é salva por PUT /api/v1/me/sites/rascunho, na seção de identidade.',
        examples: ['https://exemplo.com/foto.jpg'],
      },
    },
    examples: [examples.profile],
  })

  app.addSchema({
    $id: 'HeroContent',
    type: 'object',
    description: 'Texto principal da Home.',
    required: ['title', 'intro'],
    additionalProperties: false,
    properties: {
      title: text('Título da Home (pode ficar vazio durante a criação).', examples.hero.title, 300, 0),
      intro: text('Texto de apresentação (pode ficar vazio durante a criação).', examples.hero.intro, 3000, 0),
    },
    examples: [examples.hero],
  })

  app.addSchema({
    $id: 'AboutContent',
    type: 'object',
    description: 'Texto da seção Sobre.',
    required: ['title', 'body'],
    additionalProperties: false,
    properties: {
      title: text('Título da seção (pode ficar vazio durante a criação).', examples.about.title, 300, 0),
      body: text('Texto completo da seção (pode ficar vazio durante a criação).', examples.about.body, 5000, 0),
    },
    examples: [examples.about],
  })

  app.addSchema({
    $id: 'CompetencyItem',
    type: 'object',
    description: 'Uma competência (habilidade) do portfólio.',
    required: ['id', 'title', 'description', 'tags'],
    additionalProperties: false,
    properties: {
      id: id('a competência', 'automacao-testes'),
      title: text('Nome da competência.', 'Automação de testes', 160),
      description: text(
        'Explicação curta da competência.',
        examples.competency.description,
        2000,
      ),
      tags: list('Palavras-chave ligadas à competência.', ['Playwright', 'TypeScript']),
    },
    examples: [examples.competency],
  })

  app.addSchema({
    $id: 'Project',
    type: 'object',
    description: 'Um projeto exibido no portfólio.',
    required: [
      'id',
      'name',
      'description',
      'stack',
      'href',
      'status',
      'visibility',
      'linked',
    ],
    additionalProperties: false,
    properties: {
      id: id('o projeto', 'projeto-exemplo'),
      name: text('Nome do projeto.', 'Projeto Exemplo', 160),
      description: text('O que o projeto faz.', examples.project.description, 3000),
      stack: list('Tecnologias usadas.', ['React', 'TypeScript', 'Fastify']),
      href: optionalUri('Link do projeto (pode ficar vazio).', 'https://github.com/exemplo/projeto-exemplo'),
      status: text('Situação do projeto.', 'Em andamento', 80),
      visibility: {
        type: 'string',
        enum: ['public', 'private'],
        description: '`public` aparece para todos; `private` fica restrito.',
        examples: ['public'],
      },
      linked: {
        type: 'boolean',
        description: '`true` se o projeto tem link clicável.',
        examples: [true],
      },
    },
    examples: [examples.project],
  })

  app.addSchema({
    $id: 'ExperienceItem',
    type: 'object',
    description: 'Um item da trajetória profissional.',
    required: ['id', 'period', 'company', 'role', 'summary', 'details'],
    additionalProperties: false,
    properties: {
      id: id('a experiência', 'empresa-exemplo'),
      period: text('Período em texto livre.', '2024 — 2025', 120),
      company: text('Nome da empresa.', 'Empresa Exemplo', 160),
      role: text('Cargo exercido.', 'QA Analyst', 160),
      summary: text('Resumo em uma frase.', examples.experience.summary, 1600),
      details: text('Detalhes do que foi feito.', examples.experience.details, 5000),
    },
    examples: [examples.experience],
  })

  app.addSchema({
    $id: 'EducationItem',
    type: 'object',
    description: 'Um curso ou formação.',
    required: ['id', 'title', 'institution', 'status'],
    additionalProperties: false,
    properties: {
      id: id('a formação', 'curso-exemplo'),
      title: text('Nome do curso ou formação.', examples.education.title, 200),
      institution: text('Instituição de ensino.', 'Instituição Exemplo', 160),
      status: text('Situação.', 'Concluído', 80),
      period: text('Período (opcional).', '2023', 120, 0),
      description: text('Descrição (opcional).', examples.education.description, 3000, 0),
      href: {
        type: 'string',
        format: 'uri',
        pattern: '^https?://',
        description: 'Link do curso ou certificado (opcional). Só http ou https.',
        examples: ['https://exemplo.com/curso'],
      },
    },
    examples: [examples.education],
  })

  app.addSchema({
    $id: 'HighlightItem',
    type: 'object',
    description: 'Um destaque ou conquista.',
    required: ['id', 'title', 'description'],
    additionalProperties: false,
    properties: {
      id: id('o destaque', 'destaque-exemplo'),
      title: text('Título do destaque.', examples.highlight.title, 200),
      description: text('Explicação do destaque.', examples.highlight.description, 3000),
      href: {
        type: 'string',
        format: 'uri',
        pattern: '^https?://',
        description: 'Link relacionado (opcional). Só http ou https.',
        examples: ['https://exemplo.com/case'],
      },
      label: text('Texto do botão do link (opcional).', 'Ver case', 100, 0),
    },
    examples: [examples.highlight],
  })
}
