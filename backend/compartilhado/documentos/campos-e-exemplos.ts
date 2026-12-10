// Fragmentos metálicos animados (fundo do site ou de uma seção). Ausente = desligado.
export const SCHEMA_FRAGMENTOS = {
  type: 'object',
  description: 'Partículas e fragmentos animados no fundo, com reação ao cursor.',
  properties: {
    forma: { type: 'string', enum: ["metal","circulo","quadrado","triangulo","losango","hexagono","anel","estrela","coracao","brilho","confete","folha","flor","petala","borboleta","neve","gota","bolha","sol","lua","nuvem","onda","pizza","hamburguer","acai","morango","banana","cafe","sorvete","chocolate","sushi","cupcake","codigo","raio","engrenagem","foguete","pixel","orbita","diamante","balao","presente","musica","trofeu","fogo","foguetes","imagem"] },
    formas: { type: 'array', maxItems: 12, uniqueItems: true, items: {type:'string',enum:["metal","circulo","quadrado","triangulo","losango","hexagono","anel","estrela","coracao","brilho","confete","folha","flor","petala","borboleta","neve","gota","bolha","sol","lua","nuvem","onda","pizza","hamburguer","acai","morango","banana","cafe","sorvete","chocolate","sushi","cupcake","codigo","raio","engrenagem","foguete","pixel","orbita","diamante","balao","presente","musica","trofeu","fogo","foguetes","imagem"]} },
    recorteImagem: { type: 'boolean' },
    distribuicao: { type: 'string', enum: ['livre','bordas','centro'] },
    imagem: { type: 'string', maxLength: 650000, pattern: '^data:image/(?:png;base64,(?=iVBORw0KGgoAAAANSUhEUg)|webp;base64,(?=UklGR[A-Za-z0-9+/]{6}XRUJQ))[A-Za-z0-9+/]+={0,2}$', description: "Só para forma 'imagem': PNG ou WebP em base64 com assinatura de imagem. SVG é convertido em PNG antes de salvar." },
    ativo: { type: 'boolean' },
    quantidade: { type: 'integer', minimum: 10, maximum: 200 },
    tamanhoMinimo: { type: 'number', minimum: 2, maximum: 30 },
    tamanhoMaximo: { type: 'number', minimum: 6, maximum: 60 },
    cor: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'Cor do material, #rrggbb.' },
    intensidadeMetalica: { type: 'number', minimum: 0, maximum: 100 },
    velocidade: { type: 'number', minimum: 0, maximum: 100 },
    profundidade: { type: 'number', minimum: 0, maximum: 100 },
    transparencia: { type: 'number', minimum: 0, maximum: 100 },
    rotacao: { type: 'number', minimum: 0, maximum: 100, description: 'O quanto a partícula gira enquanto flutua.' },
    comportamento: { type: 'string', enum: ['repulsao', 'atracao', 'esticar', 'orbitar', 'nenhum'] },
    raio: { type: 'integer', minimum: 40, maximum: 400 },
    forca: { type: 'number', minimum: 0, maximum: 100 },
    protegerConteudo: { type: 'boolean', description: 'Não desenha fragmentos sobre textos, botões e imagens.' },
    orbita: { type: 'integer', minimum: 0, maximum: 100, description: 'Quantos fragmentos giram em volta do centro da área (halo da marca).' },
  },
} as const


// Exemplos fictícios, reutilizados nos schemas e nas rotas.
export const examples = {
  profile: {
    name: 'Maria Exemplo',
    area: 'Qualidade de Software',
    role: 'QA Analyst',
    level: 'Pleno',
    company: 'Empresa Exemplo',
    cep: '00000-000',
    address: 'Rua Exemplo, 123',
    location: 'São Paulo, SP',
    email: 'maria@exemplo.com',
    whatsapp: '+55 11 90000-0000',
    github: 'https://github.com/exemplo',
    linkedin: 'https://www.linkedin.com/in/exemplo',
  },
  hero: {
    title: 'Qualidade de software com método e curiosidade',
    intro: 'Sou QA e ajudo times a entregar produtos confiáveis.',
  },
  about: {
    title: 'Sobre mim',
    body: 'Trabalho com testes funcionais, automação e análise de falhas.',
  },
  competency: {
    id: 'automacao-testes',
    title: 'Automação de testes',
    description: 'Criação de testes automatizados para web e API.',
    tags: ['Playwright', 'TypeScript'],
  },
  project: {
    id: 'projeto-exemplo',
    name: 'Projeto Exemplo',
    description: 'Aplicação de demonstração com testes automatizados.',
    stack: ['React', 'TypeScript', 'Fastify'],
    href: 'https://github.com/exemplo/projeto-exemplo',
    status: 'Em andamento',
    visibility: 'public',
    linked: true,
  },
  experience: {
    id: 'empresa-exemplo',
    period: '2024 — 2025',
    company: 'Empresa Exemplo',
    role: 'QA Analyst',
    summary: 'Atuação com testes funcionais e automação.',
    details:
      'Execução de testes, análise de falhas e automação com Playwright.',
  },
  education: {
    id: 'curso-exemplo',
    title: 'Curso de Teste de Software',
    institution: 'Instituição Exemplo',
    status: 'Concluído',
    period: '2023',
    description: 'Fundamentos de testes, técnicas e boas práticas.',
    href: 'https://exemplo.com/curso',
  },
  highlight: {
    id: 'destaque-exemplo',
    title: 'Redução de falhas em produção',
    description: 'Testes automatizados reduziram erros após cada entrega.',
    href: 'https://exemplo.com/case',
    label: 'Ver case',
  },
  appearance: {
    theme: 'dark',
    language: 'pt',
    accent: '#7C3AED',
    intensity: 60,
    spacing: 50,
    pageFormat: 'balanced',
    footerText: '© 2025 Maria Exemplo',
  },
  sectionIcon: {
    icon: 'briefcase',
    size: 24,
    position: 'before',
    system: true,
    color: '#7C3AED',
  },
  textStyle: {
    fontSize: 18,
    fontWeight: 600,
    color: '#FFFFFF',
    textAlign: 'left',
  },
  freeElement: {
    id: 'badge-1',
    section: 'hero',
    type: 'badge',
    text: 'Disponível',
    x: 10,
    y: 20,
    size: 16,
    useSystemColor: true,
  },
  assistantContext: {
    id: 'contato',
    title: 'Como entrar em contato',
    category: 'Contato',
    keywords: ['contato', 'email'],
    content: 'O contato pode ser feito pelo e-mail ou LinkedIn do portfólio.',
    enabled: true,
  },
  assistant: {
    greeting: 'Olá! Pergunte sobre projetos, experiência ou contato.',
    suggestions: ['Quais são os projetos?', 'Como entrar em contato?'],
    contexts: [
      {
        id: 'contato',
        title: 'Como entrar em contato',
        category: 'Contato',
        keywords: ['contato', 'email'],
        content: 'O contato pode ser feito pelo e-mail ou LinkedIn do portfólio.',
        enabled: true,
      },
    ],
  },
  assistantIdentity: {
    name: 'Assistente do portfólio',
    avatarUrl: '',
    welcomeMessage: 'Olá! Pergunte sobre projetos, experiência ou contato.',
    tone: 'profissional',
    suggestions: ['Quais são os projetos?'],
    unknownMessage: 'Não encontrei essa informação nos fluxos publicados.',
    visible: true,
  },
  assistantFlow: {
    id: 'fluxo-contato',
    name: 'Contato',
    enabled: true,
    blocks: [
      {
        id: 'pergunta-contato',
        type: 'pergunta',
        title: 'Como entrar em contato',
        content: '',
        x: 80,
        y: 80,
        questions: ['Qual é o e-mail?', 'Como falar com você?'],
        minMatch: 60,
      },
      {
        id: 'resposta-contato',
        type: 'resposta',
        title: 'E-mail e LinkedIn',
        content: 'Use o e-mail e o LinkedIn exibidos na seção Contato.',
        x: 80,
        y: 230,
        questions: [],
        minMatch: 70,
      },
    ],
    connections: [
      { id: 'contato-resposta', from: 'pergunta-contato', to: 'resposta-contato', condition: 'proximo' },
    ],
  },
  assistantTestCase: {
    id: 'teste-contato',
    question: 'Qual é o e-mail?',
    expectedContains: 'e-mail',
  },
  assistantLayout: { robot: { x: 85, y: 80 }, cta: { x: 70, y: 85 } },
  sectionLayouts: { hero: 'balanced', about: 'editorial' },
  contentBlocks: { 'hero.cta': 'Fale comigo', 'footer.note': 'Obrigada pela visita!' },
}

export const id = (what: string, example: string) => ({
  type: 'string',
  minLength: 1,
  maxLength: 100,
  description: `Identificador único d${what}, em texto simples (ex.: "${example}"). Não pode repetir.`,
  examples: [example],
})

export const text = (description: string, example: string, max: number, min = 1) => ({
  type: 'string',
  ...(min ? { minLength: min } : {}),
  maxLength: max,
  description,
  examples: [example],
})

export const list = (description: string, example: string[], maxItems = 50) => ({
  type: 'array',
  maxItems,
  description,
  items: { type: 'string', minLength: 1, maxLength: 80 },
  examples: [example],
})

export const optionalUri = (description: string, example: string) => ({
  // Só http e https: format 'uri' sozinho aceitaria "javascript:..." como link.
  anyOf: [{ type: 'string', format: 'uri', pattern: '^https?://' }, { type: 'string', const: '' }],
  description,
  examples: [example],
})
