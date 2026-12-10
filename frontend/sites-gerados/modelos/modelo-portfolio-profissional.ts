import { aparenciaInicial, criarComponente, idNovo, obterSite, type ComponenteDoSite, type SecaoDoSite, type TipoDeComponente, type WebsiteDocument } from '../documento-do-site/modelo-site'

// Modelo completo do portfólio profissional aprovado. Ele usa somente campos que a pessoa
// consegue alterar nos painéis de Conteúdo e Aparência; não depende do endereço nem do id
// das seções para receber o acabamento visual. A estrutura espelha o site no ar: abertura
// com kicker/saudação/título/introdução/links, sobre editorial, competências numeradas,
// repositórios que abrem e fecham, trajetória com linha do tempo e contato em linhas.
function componente(tipo: TipoDeComponente, dados: Partial<ComponenteDoSite>): ComponenteDoSite {
  return { ...criarComponente(tipo), exemplo: false, ...dados }
}

function secao(titulo: string, componentes: ComponenteDoSite[], estilo: SecaoDoSite['estilo'], opcoes: Partial<SecaoDoSite> = {}): SecaoDoSite {
  return { id: idNovo('secao'), titulo, visivel: true, componentes, estilo, ...opcoes }
}

export function criarSitePortfolioProfissional(): WebsiteDocument {
  const aparencia = {
    ...aparenciaInicial('portfolio', 'tecnologia'),
    tipoDeFundo: 'estrelas' as const,
    corDeFundo: '#eaf2fb',
    inicioDoDegrade: '#dee9f5',
    fimDoDegrade: '#eaf2fa',
    corDoPadrao: '#76aef4',
    escalaDoFundo: 100,
    corDoTexto: '#213550',
    corDosTitulos: '#0f1f37',
    corDeDestaque: '#ffc9dc',
    corDoBotao: '#0f1f37',
    corDoLink: '#173f79',
    corDaBorda: '#223a5c',
    corDoCard: '#f7fafe',
    fonte: 'moderna',
    fonteDosTitulos: 'helvetica',
    composicao: 'minimalista' as const,
    varianteDoHero: 'minimalista' as const,
    varianteDoCabecalho: 'solido' as const,
    varianteDoRodape: 'simples' as const,
    estiloDosCards: 'plano' as const,
    estiloDosBotoes: 'sublinhado' as const,
    divisorDeSecao: 'reto' as const,
    larguraDaPagina: 'total' as const,
    larguraMaxima: 1180,
    espacamento: 36,
    raioDaBorda: 14,
    sombra: 'nenhuma' as const,
    contornos: 'suaves' as const,
    pesoDosTitulos: 700,
    pesoDoTexto: 400,
    espacoEntreLetras: -1,
    alturaDaLinha: 155,
    estruturaDoSite: 'portfolio-profissional' as const,
  }

  return {
    versao: 1,
    nome: 'Seu nome',
    legenda: 'QA Analyst · Pleno',
    tipo: 'portfolio',
    segmento: 'tecnologia',
    rodape: {
      esquerda: 'Seu nome · área profissional · portfólio profissional',
      direita: '',
    },
    paginas: [{
      id: idNovo('pagina'),
      titulo: 'Início',
      slug: '/',
      inicial: true,
      secoes: [
        secao('Apresentação', [
          componente('texto', { texto: 'Analista de Testes · QA Web, API e automação' }),
          componente('texto', { texto: 'Oi, eu sou profissional de qualidade de software.' }),
          componente('titulo', { titulo: 'Quando encontro uma falha, quero entender de onde ela veio.' }),
          componente('texto', { texto: 'Atuo com testes funcionais, exploratórios, APIs e integrações. Investigo o comportamento na interface, nos serviços e nos dados para entender a origem de cada falha.' }),
          componente('texto', { texto: 'Em paralelo, desenvolvo automações com Playwright e TypeScript e mantenho um laboratório próprio para avaliar ferramentas de QA com cenários controlados.' }),
          componente('container', {
            titulo: '',
            filhos: [
              componente('link', { titulo: 'GitHub ↗', link: 'https://github.com/' }),
              componente('link', { titulo: 'LinkedIn ↗', link: 'https://www.linkedin.com/' }),
              componente('link', { titulo: 'Sua cidade · Brasil', link: 'https://maps.google.com/' }),
            ],
          }),
        ], { apresentacao: 'abertura-de-portfolio' }, { rotuloDoMenu: 'Início', noMenu: false }),
        secao('Sobre', [
          componente('titulo', { titulo: 'Eu gosto de entender\ncomo as coisas funcionam.', estilo: { destacarUltimaLinha: true } }),
          componente('texto', { texto: 'Gosto de testar com contexto. Antes de marcar um cenário como aprovado, procuro entender o requisito, o comportamento observado e os riscos que podem ter ficado de fora.' }),
          componente('texto', { texto: 'Trabalhei com fluxos críticos, APIs, integrações, banco de dados, logs, documentação e evidências. Em paralelo, desenvolvo automações e um laboratório próprio de testes.' }),
          componente('container', {
            titulo: 'No meu dia a dia',
            filhos: [
              componente('cartao', { titulo: 'Planejo', texto: 'Escopo, cenários, cobertura e estratégia de teste.' }),
              componente('cartao', { titulo: 'Executo', texto: 'Funcional, exploratório, API, integrações e regressão.' }),
              componente('cartao', { titulo: 'Investigo', texto: 'Comportamento, logs, banco, serviços e origem da falha.' }),
              componente('cartao', { titulo: 'Documento', texto: 'Casos, evidências, bugs, resultados e rastreabilidade.' }),
            ],
          }),
          componente('container', {
            titulo: 'Ferramentas no meu fluxo',
            filhos: [
              componente('cartao', { titulo: 'Uso no dia a dia', texto: 'Postman · Qase · Jira · Git/GitHub · SQL/MySQL · SonarCloud' }),
              componente('cartao', { titulo: 'Automação e desenvolvimento técnico', texto: 'Playwright · TypeScript · Node.js · Docker · autenticação com Keycloak / OAuth2 / JWT' }),
            ],
          }),
          componente('colunas', {
            titulo: '',
            filhos: [
              componente('container', {
                titulo: 'Construindo agora',
                filhos: [
                  componente('cartao', { subtitulo: 'Projeto em desenvolvimento', titulo: 'Projeto autoral', texto: 'Projeto pessoal de engenharia de qualidade, com testes, evidências, contratos e ferramentas. O código e as limitações conhecidas estão documentados no GitHub.' }),
                  componente('cartao', { subtitulo: 'Desenvolvimento técnico', titulo: 'Laboratório de testes', texto: 'Laboratório com requisitos e defeitos controlados para comparar resultados de testes e avaliar onde as ferramentas acertam, falham ou não têm evidências suficientes.' }),
                ],
              }),
              componente('container', {
                titulo: 'Comunicação & inovação',
                filhos: [
                  componente('cartao', { titulo: 'Comunicação técnica', texto: 'Apresentei um tema conectando ciência, tecnologia e computação de forma acessível para o público.' }),
                  componente('link', { titulo: 'Assistir no YouTube ↗', link: 'https://www.youtube.com/' }),
                  componente('cartao', { titulo: 'Reconhecimento em equipe', texto: 'Projeto vencedor de premiação interna de inovação, posteriormente adquirido pela empresa.' }),
                ],
              }),
            ],
          }),
        ], { apresentacao: 'comum' }, { sobretitulo: 'Sobre mim' }),
        secao('Competências', [
          componente('texto', { texto: 'Minha base está na análise e execução de testes, com contato constante com API, banco e investigação. Também trabalho com automação e sigo aprimorando cobertura, estabilidade e manutenção das suítes.' }),
          componente('cartao', { subtitulo: 'Base do dia a dia', titulo: 'Produto e testes', texto: 'Requisitos e critérios de aceite · planejamento de cenários · testes funcionais e exploratórios · regressão · evidências' }),
          componente('cartao', { subtitulo: 'Validação técnica', titulo: 'API, banco e investigação', texto: 'Postman · integrações · autenticação · SQL/MySQL · logs · validação entre interface, API e persistência' }),
          componente('cartao', { subtitulo: 'Organização', titulo: 'Cobertura e rastreabilidade', texto: 'Qase · Jira · defeitos · Git/GitHub · SonarCloud/SonarQube' }),
          componente('cartao', { subtitulo: 'Prática técnica', titulo: 'Automação', texto: 'Playwright · TypeScript · Node.js · BDD · organização de fluxos · manutenção de suítes e evidências' }),
        ], { apresentacao: 'grade-de-competencias' }, { sobretitulo: 'Competências' }),
        secao('Projetos', [
          componente('link', { titulo: 'github.com/seu-usuario ↗', link: 'https://github.com/' }),
          componente('projeto', {
            titulo: 'Projeto principal',
            subtitulo: 'Aplicativo desktop de engenharia de qualidade',
            preco: 'repositório público',
            texto: 'Aplicativo pessoal para organizar o ciclo de QA: requisitos, casos, execução, evidências e revisão. Ainda em desenvolvimento, com código, testes e limitações documentados.\n\nElectron na aplicação desktop, TypeScript e Node.js no núcleo, com integração MCP e testes automatizados organizados por camada.',
            itens: ['Electron', 'TypeScript', 'Node.js', 'MCP'],
            link: 'https://github.com/',
          }),
          componente('projeto', {
            titulo: 'Portfólio profissional',
            subtitulo: 'Site autoral',
            preco: 'repositório público',
            texto: 'Minhas experiências, meus projetos e minha maneira de enxergar a tecnologia.\n\nReact, TypeScript e Vite na interface; Node.js e Fastify na base da API.',
            itens: ['React', 'TypeScript', 'Vite', 'Fastify'],
            link: 'https://github.com/',
          }),
          componente('projeto', {
            titulo: 'Laboratório de testes',
            subtitulo: 'Laboratório de testes controlados',
            preco: 'código privado',
            texto: 'Ambiente de testes com requisitos fictícios, lacunas conhecidas e avaliações repetíveis. Uso critérios definidos antes da execução para distinguir o que foi detectado, o que falhou e o que não foi executado.\n\nNode.js, testes determinísticos, mutantes e relatórios que explicam o alcance e os limites das avaliações.',
            itens: ['Node.js', 'Testes', 'MCP', 'Avaliação de IA'],
          }),
          componente('projeto', {
            titulo: 'Projeto adicional',
            subtitulo: 'Espaço para projeto autoral',
            preco: 'sem repositório vinculado',
          }),
        ], { apresentacao: 'lista-de-projetos' }, { sobretitulo: 'Projetos' }),
        secao('Experiência', [
          componente('texto', { texto: 'Uma linha do tempo mais clara da minha caminhada: o que eu fiz em cada empresa e o que fui desenvolvendo em cada etapa.' }),
          componente('experiencia', {
            preco: 'Jan 2025 — atual',
            subtitulo: 'Empresa atual',
            titulo: 'Testes manuais → QA Analyst Pleno',
            texto: 'Projetos de clientes, produtos internos e automação',
            itens: [
              'Entrei trabalhando mais focada em testes manuais. No dia a dia, passei por projetos diferentes, desde documentação voltada para usuários até validação de produtos internos e sistemas de clientes.',
              'Com o tempo, fui assumindo cenários mais técnicos, envolvendo API, banco, integrações, logs, regressão e investigação de falhas. Foi nesse período que amadureci como QA e comecei a desenvolver minha prática com automação usando Playwright e TypeScript.',
            ],
          }),
          componente('experiencia', {
            preco: 'Nov — dez 2024',
            subtitulo: 'Plataforma de testes · Remoto',
            titulo: 'Tester Manual · Freelance',
            texto: 'Exploração, usabilidade e reporte de bugs',
            itens: [
              'Participei de projetos pontuais de teste manual. Eu explorava os fluxos, observava a experiência de uso e registrava os problemas encontrados com contexto, passos e evidências.',
              'Foi uma experiência importante para treinar meu olhar para detalhe e melhorar a forma de reportar bugs, pensando sempre em deixar a informação clara para quem precisaria entender e reproduzir o problema depois.',
            ],
          }),
          componente('experiencia', {
            preco: 'Ago — dez 2024',
            subtitulo: 'Empresa de tecnologia',
            titulo: 'Suporte técnico',
            texto: 'Atendimento, implantação, testes e reporte de problemas',
            itens: [
              'Dava suporte a um sistema voltado para um setor específico. Atendia clientes, ensinava a usar o sistema, ajudava na instalação e configuração e também resolvia problemas do ambiente quando era necessário.',
              'Quando encontrava algum comportamento errado, eu testava, registrava o problema e repassava as informações para o time responsável. Foi ali que comecei a juntar atendimento, investigação e teste no mesmo trabalho.',
            ],
          }),
          componente('experiencia', {
            preco: 'Experiência anterior',
            subtitulo: 'Varejo',
            titulo: 'Vendedora → Subgerente',
            texto: 'Atendimento, operação e apoio à gestão',
            itens: [
              'Comecei como vendedora e depois fui promovida a subgerente. Além do atendimento e da rotina comercial, passei a apoiar a operação da loja e a parte administrativa no dia a dia.',
              'Assumia bastante da organização local: acompanhava fechamento, preparava e enviava relatórios, apoiava a gestão da equipe e mantinha a comunicação com a gerência. Foi uma fase importante para desenvolver responsabilidade e organização.',
            ],
          }),
          componente('colunas', {
            titulo: '',
            filhos: [
              componente('container', {
                titulo: 'Formação acadêmica',
                filhos: [
                  componente('cartao', { titulo: 'Análise e Desenvolvimento de Sistemas', subtitulo: 'Faculdade · 1º semestre' }),
                  componente('cartao', { titulo: 'Inteligência Artificial', subtitulo: 'Faculdade · Extensão em andamento' }),
                ],
              }),
              componente('container', {
                titulo: 'Aprendizado profissional',
                filhos: [
                  componente('cartao', { titulo: 'Cursos e treinamentos internos', subtitulo: 'Empresa atual' }),
                ],
              }),
            ],
          }),
        ], { apresentacao: 'trajetoria-profissional' }, { sobretitulo: 'Experiência' }),
        secao('Contato', [
          componente('titulo', { titulo: 'Se meu trabalho fizer sentido pra você, vamos conversar.' }),
          componente('texto', { texto: 'Meu portfólio é uma visão resumida. No LinkedIn está minha trajetória profissional e, no GitHub, a parte técnica dos projetos.' }),
          componente('link', { titulo: 'LinkedIn', link: 'https://www.linkedin.com/in/seu-perfil' }),
          componente('link', { titulo: 'GitHub', link: 'https://github.com/seu-usuario' }),
          componente('link', { titulo: 'WhatsApp', link: 'https://wa.me/5551999999999' }),
          componente('link', { titulo: 'E-mail', link: 'mailto:voce@exemplo.com' }),
        ], { apresentacao: 'contato-de-portfolio' }, { sobretitulo: 'Contato' }),
      ],
    }],
    aparencia,
  }
}

interface PerfilDaAna {
  name?: string
  location?: string
  email?: string
  whatsapp?: string
  github?: string
  linkedin?: string
  photoUrl?: string
}

const SITE_DA_ANA = {
  linkedin: 'https://www.linkedin.com/in/ana-lysyk/',
  github: 'https://github.com/AnaPLysyk',
  repositorioDoPortfolio: 'https://github.com/AnaPLysyk/ana-portifolio',
  publicacoesDoPrumo: 'https://github.com/AnaPLysyk/Prumo-QA-Releases',
  youtube: 'https://www.youtube.com/watch?v=h5PbhC7EE7s',
}

// O portfólio da Ana usa o mesmo editor e o mesmo renderizador dos demais sites. Enquanto ela não
// salvar um site próprio, ele nasce do modelo profissional com o texto que já estava no ar e com
// os contatos do perfil dela. Cada ajuste é achado por "tipo:título" do modelo.
export function criarSiteDaAna(perfil: PerfilDaAna = {}): WebsiteDocument {
  const nome = perfil.name || 'Ana Paula de Lima Lysyk'
  const github = perfil.github || SITE_DA_ANA.github
  const linkedin = perfil.linkedin || SITE_DA_ANA.linkedin
  const whatsapp = (perfil.whatsapp || '+55 (51) 99991-7265').replace(/\D/g, '')
  const email = perfil.email || 'lysykana@gmail.com'
  const cidade = 'Rio Grande do Sul · Brasil'

  const ajustes: Record<string, Partial<ComponenteDoSite>> = {
    'texto:Analista de Testes · QA Web, API e automação': { texto: 'Analista de Testes Pleno · QA Web, API e Automação' },
    'texto:Oi, eu sou profissional de qualidade de software.': { texto: 'Oi, eu sou Ana.' },
    'texto:Atuo com testes funcionais, exploratórios, APIs e integrações. Investigo o comportamento na interface, nos serviços e nos dados para entender a origem de cada falha.': {
      texto: 'Atuo com testes funcionais, exploratórios, APIs, integrações e regressão. Investigo o que acontece na interface, nos serviços e nos dados.',
    },
    'texto:Em paralelo, desenvolvo automações com Playwright e TypeScript e mantenho um laboratório próprio para avaliar ferramentas de QA com cenários controlados.': {
      texto: 'Uso Playwright e TypeScript para automatizar cenários e desenvolvo projetos pessoais para testar ideias. Aqui estão minha trajetória, meus projetos públicos e as decisões por trás deles.',
    },
    'link:GitHub ↗': { link: github },
    'link:LinkedIn ↗': { link: linkedin },
    'link:Sua cidade · Brasil': { titulo: perfil.location || cidade },
    'texto:Trabalhei com fluxos críticos, APIs, integrações, banco de dados, logs, documentação e evidências. Em paralelo, desenvolvo automações e um laboratório próprio de testes.': {
      texto: 'Trabalhei com fluxos críticos, APIs, integrações, banco de dados, logs, documentação e evidências. Em paralelo, desenvolvo automações e um laboratório próprio para avaliar ferramentas de QA e agentes de IA com cenários controlados.',
    },
    'cartao:Projeto autoral': { titulo: 'Prumo QA', texto: 'Projeto pessoal de engenharia de qualidade, com testes, evidências, contratos e ferramentas MCP. O código e as limitações conhecidas estão documentados no GitHub.' },
    'cartao:Laboratório de testes': { titulo: 'Prumo QA Lab' },
    'cartao:Comunicação técnica': { titulo: 'Arena TC · comunicação técnica', texto: 'Apresentei “Do corpo negro ao computador quântico”, conectando física, tecnologia e computação de forma acessível.' },
    'link:Assistir no YouTube ↗': { link: SITE_DA_ANA.youtube },
    'cartao:Reconhecimento em equipe': { titulo: 'TC Awards 2025 · 1º lugar em equipe', texto: 'Testing Courses — plataforma gamificada de formação em QA, projeto vencedor do TC Awards e posteriormente adquirido pela Testing Company.' },
    'texto:Minha base está na análise e execução de testes, com contato constante com API, banco e investigação. Também trabalho com automação e sigo aprimorando cobertura, estabilidade e manutenção das suítes.': {
      texto: 'Minha base está na análise e execução de testes, com contato constante com API, banco e investigação. Também trabalho com Playwright e TypeScript e sigo aprimorando cobertura, estabilidade e manutenção das suítes.',
    },
    'link:github.com/seu-usuario ↗': { titulo: `${github.replace(/^https?:\/\//, '')} ↗`, link: github },
    'projeto:Projeto principal': { titulo: 'Prumo QA', link: SITE_DA_ANA.publicacoesDoPrumo },
    'projeto:Portfólio profissional': { link: SITE_DA_ANA.repositorioDoPortfolio },
    'projeto:Laboratório de testes': { titulo: 'Prumo QA Lab', texto: 'Ambiente de testes com requisitos fictícios, lacunas conhecidas e avaliações repetíveis. Uso critérios definidos antes da execução para distinguir o que foi detectado, o que falhou e o que não foi executado.\n\nNode.js, testes determinísticos, mutantes e relatórios que explicam o alcance e os limites das avaliações com e sem agentes de IA.' },
    'experiencia:Testes manuais → QA Analyst Pleno': {
      preco: 'Jan 2025 — 05 out 2026',
      subtitulo: 'Testing Company',
      itens: [
        'Entrei na Testing Company trabalhando mais focada em testes manuais. No dia a dia, passei por projetos diferentes, desde documentação voltada para usuários até validação de produtos internos e sistemas de clientes.',
        'Com o tempo, fui assumindo cenários mais técnicos, envolvendo API, banco, integrações, logs, regressão e investigação de falhas. Um dos projetos que mais marcou meu crescimento foi o de emissão de identidade, com vários sistemas e integrações trabalhando juntos para atender fluxos de estados como Santa Catarina, Bahia e Tocantins. Foi nesse período que amadureci bastante como QA e comecei a desenvolver minha prática com automação usando Playwright e TypeScript.',
      ],
    },
    'experiencia:Tester Manual · Freelance': {
      subtitulo: 'uTest · Remoto',
      itens: [
        'Na uTest, participei de projetos pontuais de teste manual. Eu explorava os fluxos, observava a experiência de uso e registrava os problemas encontrados com contexto, passos e evidências.',
        'Foi uma experiência importante para treinar meu olhar para detalhe e melhorar a forma de reportar bugs, pensando sempre em deixar a informação clara para quem precisaria entender e reproduzir o problema depois.',
      ],
    },
    'experiencia:Suporte técnico': {
      subtitulo: 'A9 Tecnologia',
      itens: [
        'Na A9 Tecnologia, eu dava suporte a um sistema voltado para o setor de gastronomia. Atendia clientes, ensinava a usar o sistema, ajudava na instalação e configuração nas máquinas e também resolvia problemas de impressoras e do ambiente quando era necessário.',
        'Quando encontrava algum comportamento errado, eu testava, registrava o problema e repassava as informações para o time responsável. Foi ali que comecei a juntar atendimento, investigação e teste no mesmo trabalho — uma base que depois fez bastante sentido na minha transição para QA.',
      ],
    },
    'experiencia:Vendedora → Subgerente': {
      subtitulo: 'Sunglass Hut',
      itens: [
        'Na Sunglass Hut, comecei como vendedora e depois fui promovida a subgerente. Além do atendimento e da rotina comercial, passei a apoiar a operação da loja e a parte administrativa no dia a dia.',
        'Como o gerente ficava em outra cidade, eu assumia bastante da organização local: acompanhava fechamento, preparava e enviava relatórios, apoiava a gestão da equipe e mantinha a comunicação com a gerência. Foi uma fase importante para desenvolver responsabilidade, organização e segurança para lidar com pessoas e prioridades.',
      ],
    },
    'cartao:Análise e Desenvolvimento de Sistemas': { subtitulo: 'ETEP EAD · 1º semestre' },
    'cartao:Inteligência Artificial': { subtitulo: 'ETEP EAD · Extensão em andamento' },
    'cartao:Cursos e treinamentos internos': { subtitulo: 'Testing Company' },
    'link:LinkedIn': { link: linkedin },
    'link:GitHub': { link: github },
    'link:WhatsApp': { link: `https://wa.me/${whatsapp}` },
    'link:E-mail': { link: `mailto:${email}` },
  }

  function ajustar(componentes: ComponenteDoSite[]): ComponenteDoSite[] {
    return componentes.map((item) => ({
      ...item,
      ...ajustes[`${item.tipo}:${item.titulo}`] ?? ajustes[`${item.tipo}:${item.texto}`],
      ...(item.filhos ? { filhos: ajustar(item.filhos) } : {}),
    }))
  }

  const modelo = criarSitePortfolioProfissional()
  return {
    ...modelo,
    nome,
    logo: perfil.photoUrl || undefined,
    // Visual escuro que o portfólio da Ana já tinha; a Aparência do editor continua podendo mudar tudo.
    aparencia: {
      ...modelo.aparencia,
      corDeFundo: '#060b16',
      inicioDoDegrade: '#060b16',
      fimDoDegrade: '#0b1426',
      corDoPadrao: '#5b8def',
      corDoTexto: '#b4c1d9',
      corDosTitulos: '#eef3ff',
      corDeDestaque: '#ffc9dc',
      corDoBotao: '#5b8def',
      corDoLink: '#7fb0ff',
      corDaBorda: '#2a3a5a',
      corDoCard: '#0d172b',
    },
    rodape: { esquerda: `${nome} · QA Analyst · portfólio profissional`, direita: '' },
    paginas: modelo.paginas.map((pagina) => ({
      ...pagina,
      secoes: pagina.secoes.map((secao) => ({ ...secao, componentes: ajustar(secao.componentes) })),
    })),
  }
}

// Único ponto que decide qual site mostrar: o salvo no portfólio ou, no caso da Ana ainda sem
// site salvo, o convertido do portfólio antigo.
export function obterSiteDoPortfolio(
  endereco: string,
  conteudo: { website?: unknown; prototypeState?: Record<string, string>; profile?: PerfilDaAna },
): WebsiteDocument {
  if (endereco === 'ana' && !conteudo.website) return obterSite(criarSiteDaAna(conteudo.profile), undefined, conteudo.profile?.name)
  return obterSite(conteudo.website, conteudo.prototypeState, conteudo.profile?.name ?? '')
}
