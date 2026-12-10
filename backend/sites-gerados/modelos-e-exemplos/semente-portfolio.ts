import type { PortfolioDocument } from '../../compartilhado/tipos.js'
import { criarFluxosDoPortfolio } from '../assistente-do-site/fluxos-do-portfolio.js'

export const portfolioSeed: PortfolioDocument = {
  profile: {
    name: 'Ana Paula de Lima Lysyk',
    area: 'Qualidade de Software',
    role: 'QA Analyst',
    level: 'Pleno',
    company: 'Sem empresa atual',
    cep: '',
    address: '',
    location: 'Novo Hamburgo · RS · Brasil',
    email: 'lysykana@gmail.com',
    whatsapp: '+55 (51) 99991-7265',
    github: 'https://github.com/AnaPLysyk',
    linkedin: 'https://www.linkedin.com/in/ana-lysyk/',
  },
  hero: {
    title: 'Quando encontro uma falha, quero entender de onde ela veio.',
    intro:
      'Atuo com testes funcionais, exploratórios, APIs e integrações. Investigo comportamento na interface, nos serviços e nos dados, além de automatizar cenários com Playwright e TypeScript.',
  },
  about: {
    title: 'Eu gosto de entender como as coisas funcionam.',
    body:
      'Antes de marcar um cenário como aprovado, procuro entender o requisito, o comportamento observado e os riscos. Tenho experiência com fluxos críticos, APIs, banco, logs e evidências. Nos meus projetos pessoais, estudo automação e avaliação de ferramentas de QA e IA com cenários controlados.',
  },
  competencies: [
    {
      id: 'produto-testes',
      title: 'Produto de testes',
      description:
        'Requisitos e critérios de aceite · planejamento de cenários · testes funcionais e exploratórios · regressão · evidências.',
      tags: ['requisitos', 'cenários', 'regressão', 'evidências'],
    },
    {
      id: 'automacao',
      title: 'Automação',
      description:
        'Playwright, TypeScript e evolução de fluxos E2E com manutenção orientada a risco.',
      tags: ['Playwright', 'TypeScript', 'E2E'],
    },
    {
      id: 'api-integracoes',
      title: 'API e integrações',
      description:
        'REST/JSON, Postman, payloads, contratos e validação entre serviços.',
      tags: ['REST', 'JSON', 'Postman', 'integrações'],
    },
    {
      id: 'investigacao',
      title: 'Investigação',
      description:
        'Logs, banco, comportamento e rastreamento da origem das falhas.',
      tags: ['logs', 'SQL', 'análise'],
    },
  ],
  projects: [
    {
      id: 'quality-control',
      name: 'Prumo QA',
      description: 'Aplicativo desktop de engenharia de qualidade.',
      stack: [],
      href: 'https://github.com/AnaPLysyk/Prumo-QA-Releases',
      status: 'Em desenvolvimento',
      visibility: 'public',
      linked: true,
    },
    {
      id: 'smart',
      name: 'Portfólio profissional',
      description: 'Site autoral com trajetória, competências e projetos.',
      stack: ['React', 'TypeScript', 'Vite'],
      href: 'https://github.com/AnaPLysyk/ana-portifolio',
      status: 'Em desenvolvimento',
      visibility: 'public',
      linked: true,
    },
    {
      id: 'qa-orchestrator',
      name: 'Prumo QA Lab',
      description: 'Laboratório independente de testes controlados.',
      stack: ['Node.js', 'MCP', 'Testes'],
      href: '',
      status: 'laboratório privado',
      visibility: 'private',
      linked: false,
    },
  ],
  experience: [
    {
      id: 'testing-company',
      period: 'jan 2025 — out 2026',
      company: 'Testing Company',
      role: 'QA Analyst Pleno',
      summary: 'Testes manuais, automação, API, integrações e investigação de falhas.',
      details:
        'Atuação em diferentes projetos e produtos, passando por documentação, validação funcional, regressão, API, banco, integrações, logs e automação com Playwright e TypeScript.',
    },
    {
      id: 'freelance',
      period: 'nov — dez 2024',
      company: 'Utest · remoto',
      role: 'Tester Manual · Freelance',
      summary: 'Exploração, usabilidade e reporte de bugs.',
      details:
        'Execução de testes exploratórios com foco em comportamento, usabilidade e evidências claras para reprodução.',
    },
    {
      id: 'support',
      period: 'ago — dez 2024',
      company: 'A9 Tecnologia',
      role: 'Suporte técnico',
      summary: 'Atendimento, implantação, testes e reporte de problemas.',
      details:
        'Contato direto com usuários e análise de problemas, base importante para a evolução para QA.',
    },
  ],
  education: [
    {
      id: 'ciencia-computacao',
      title: 'Análise e Desenvolvimento de Sistemas',
      institution: 'ETEP EAD',
      status: '1º semestre',
    },
    {
      id: 'inteligencia-artificial',
      title: 'Inteligência Artificial — Extensão',
      institution: 'ETEP EAD',
      status: 'Em andamento',
    },
  ],
  highlights: [
    {
      id: 'arena-tc',
      title: 'Arena TC · comunicação técnica',
      description:
        'Apresentei “Do corpo negro ao computador quântico”, conectando física, tecnologia e computação de forma acessível.',
      label: 'Comunicação',
    },
    {
      id: 'tc-awards-2025',
      title: 'TC Awards 2025 · 1º lugar em equipe',
      description:
        'Testing Courses — plataforma gamificada de formação em QA, projeto vencedor do TC Awards e posteriormente adquirido pela Testing Company.',
      label: 'Reconhecimento',
    },
  ],
  contentBlocks: {},
  appearance: {
    theme: 'dark',
    language: 'pt',
    accent: '#9cff57',
    intensity: 72,
    spacing: 76,
    pageFormat: 'balanced',
    footerText:
      'Ana Paula de Lima Lysyk · QA Analyst · Pleno · portfólio profissional',
  },
  assistant: {
    greeting:
      'Oi, tudo bem? Eu sou a Ana. O que você gostaria de saber sobre meu trabalho?',
    suggestions: ['Quem é a Ana?', 'Trajetória', 'Projetos', 'Contato'],
    contexts: [
      {
        id: 'perfil',
        title: 'Quem é a Ana',
        category: 'perfil',
        keywords: ['ana', 'perfil', 'qa', 'quem é'],
        content:
          'Eu sou QA Analyst Pleno e trabalho com qualidade de software, testes, investigação e automação.',
        enabled: true,
      },
      {
        id: 'automacao',
        title: 'Automação',
        category: 'automação',
        keywords: ['automação', 'playwright', 'typescript', 'e2e'],
        content:
          'Na automação, estou aprofundando Playwright e TypeScript e estudando agentes como apoio à análise e manutenção dos testes.',
        enabled: true,
      },
      {
        id: 'api',
        title: 'API e integrações',
        category: 'API e integrações',
        keywords: ['api', 'postman', 'rest', 'json', 'integração'],
        content:
          'Em API e integrações, trabalho com REST/JSON, payloads, contratos, Postman e validação entre serviços.',
        enabled: true,
      },
      {
        id: 'formacao',
        title: 'Formação e cursos',
        category: 'formação',
        keywords: ['formação', 'curso', 'faculdade', 'udemy'],
        content:
          'Curso Análise e Desenvolvimento de Sistemas (1º semestre) e extensão em Inteligência Artificial pela ETEP.',
        enabled: true,
      },
    ],
  },
  editor: {
    sectionLayouts: {
      sobre: 'flow',
      competencias: 'grid',
      projetos: 'list',
      experiencia: 'timeline',
      contato: 'default',
    },
    sectionIcons: {
      sobre: {
        icon: 'none',
        size: 28,
        position: 'before',
        system: true,
        color: '#6ea8ff',
      },
      competencias: {
        icon: 'check',
        size: 28,
        position: 'before',
        system: true,
        color: '#6ea8ff',
      },
      projetos: {
        icon: 'github',
        size: 34,
        position: 'before',
        system: true,
        color: '#6ea8ff',
      },
      experiencia: {
        icon: 'timeline',
        size: 30,
        position: 'before',
        system: true,
        color: '#6ea8ff',
      },
      contato: {
        icon: 'mail',
        size: 28,
        position: 'before',
        system: true,
        color: '#6ea8ff',
      },
    },
    textStyles: {},
    freeElements: [],
    assistantLayout: {
      robot: { x: 50, y: 41 },
      cta: { x: 78, y: 28 },
    },
  },
}

// Os fluxos do assistente da Ana nascem dos dados do próprio portfólio (perfil, experiência, projetos, contato...).
portfolioSeed.assistant.flows = criarFluxosDoPortfolio(portfolioSeed)

export const criarPortfolioInicialEmBranco = (): PortfolioDocument => ({
  profile: {
    name: '',
    area: '',
    role: '',
    level: '',
    company: '',
    cep: '',
    address: '',
    location: '',
    email: '',
    whatsapp: '',
    github: '',
    linkedin: '',
  },
  hero: { title: '', intro: '' },
  about: { title: '', body: '' },
  competencies: [],
  projects: [],
  experience: [],
  education: [],
  highlights: [],
  contentBlocks: {},
  appearance: {
    theme: 'light',
    language: 'pt',
    accent: '#555b62',
    intensity: 0,
    spacing: 32,
    pageFormat: 'balanced',
    footerText: '',
  },
  assistant: {
    greeting: 'Olá! Como posso ajudar?',
    suggestions: [],
    contexts: [],
    identity: {
      name: 'Assistente virtual',
      avatarUrl: '',
      welcomeMessage: 'Olá! Como posso ajudar?',
      tone: 'profissional',
      suggestions: [],
      unknownMessage: 'Ainda não tenho essa informação.',
      visible: false,
    },
    flows: [],
    testCases: [],
    enabled: true,
    usePortfolioKnowledge: true,
  },
  editor: {
    sectionLayouts: {},
    sectionIcons: {},
    textStyles: {},
    freeElements: [],
    assistantLayout: {
      robot: { x: 50, y: 50 },
      cta: { x: 50, y: 80 },
    },
  },
  website: {
    versao: 1,
    nome: '',
    tipo: 'branco',
    segmento: '',
    paginas: [{ id: 'pagina-inicial', titulo: 'Início', slug: '/', secoes: [] }],
    aparencia: {
      tipoDeFundo: 'solido',
      corDeFundo: '#ffffff',
      imagemDeFundo: '',
      corSobreposta: '#000000',
      opacidadeSobreposta: 0,
      corDoTexto: '#3c4147',
      corDosTitulos: '#24282c',
      corDeDestaque: '#555b62',
      inicioDoDegrade: '#ffffff',
      fimDoDegrade: '#e9edf0',
      fonte: 'Inter, Arial, sans-serif',
      larguraMaxima: 1120,
      espacamento: 32,
      colunasCelular: 1,
      colunasTablet: 2,
      colunasComputador: 3,
      raioDaBorda: 16,
      movimento: 'suave',
    },
  },
})
