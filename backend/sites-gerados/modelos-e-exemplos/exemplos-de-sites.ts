// Definições dos nove sites de exemplo da galeria. São documentos do motor real do editor
// (WebsiteDocument): a dona de cada conta pode abrir e editar tudo depois. Todo dado é fictício.
import type {
  AparenciaDoSite,
  ComponenteDoSite,
  EstiloDoSite,
  SecaoDoSite,
  TipoDeComponente,
  TipoDeSite,
  WebsiteDocument,
} from '../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import { aparenciaInicial, coresDaPaleta } from '../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import { parDeFonte } from '../../../frontend/sites-gerados/documento-do-site/opcoes-de-design.ts'
import { imagens } from './imagens-de-exemplo.ts'

export interface ExemploDeSite {
  chave: string
  // Nome da conta demonstrativa (vira parte do endereço público).
  conta: string
  documento: () => WebsiteDocument
}

const AVISO = 'Exemplo demonstrativo'

type Campos = Partial<Omit<ComponenteDoSite, 'id' | 'tipo'>>

function criador(chave: string) {
  let contadorSecao = 0
  let contadorComponente = 0
  const c = (tipo: TipoDeComponente, campos: Campos = {}): ComponenteDoSite => {
    contadorComponente += 1
    return {
      id: `ex-${chave}-c${contadorComponente}`,
      tipo,
      titulo: '',
      texto: '',
      link: '',
      midia: '',
      itens: [],
      preco: '',
      ...campos,
    }
  }
  const s = (titulo: string, componentes: ComponenteDoSite[], estilo?: EstiloDoSite): SecaoDoSite => {
    contadorSecao += 1
    return { id: `ex-${chave}-s${contadorSecao}`, titulo, visivel: true, componentes, ...(estilo ? { estilo } : {}) }
  }
  return { c, s }
}

function montar(
  chave: string,
  base: { nome: string; tipo: TipoDeSite; segmento: string; logo?: string; whatsapp?: string },
  aparencia: Partial<AparenciaDoSite>,
  secoes: SecaoDoSite[],
  paleta?: readonly [string, string, string, string, string],
  par?: string,
): WebsiteDocument {
  const fontes = par ? { fonte: parDeFonte(par).texto, fonteDosTitulos: parDeFonte(par).titulos } : {}
  return {
    versao: 1,
    nome: base.nome,
    ...(base.logo ? { logo: base.logo } : {}),
    ...(base.whatsapp ? { whatsapp: base.whatsapp } : {}),
    tipo: base.tipo,
    segmento: base.segmento,
    paginas: [{ id: `ex-${chave}-pagina`, titulo: 'Início', slug: '/', inicial: true, secoes }],
    aparencia: {
      ...aparenciaInicial(base.tipo, base.segmento),
      ...(paleta ? coresDaPaleta(paleta) : {}),
      ...fontes,
      ...aparencia,
    },
  }
}

// ---------------------------------------------------------------- 1. Portfólio profissional
function portfolio(): WebsiteDocument {
  const { c, s } = criador('portfolio')
  return montar('portfolio', { nome: 'Helena Duarte', tipo: 'portfolio', segmento: 'design', logo: imagens.logoPortfolio() }, {
    composicao: 'editorial', varianteDoHero: 'editorial', varianteDoCabecalho: 'minimo', estiloDosCards: 'plano',
    estiloDosBotoes: 'sublinhado', divisorDeSecao: 'reto', varianteDoRodape: 'simples', tipoDeFundo: 'papel',
    larguraMaxima: 1160, raioDaBorda: 4, sombra: 'nenhuma', caixaDosTitulos: 'normal', pesoDosTitulos: 500,
    animacaoDeEntrada: 'suave', efeitoAoPassar: 'nenhum', flutuacao: false, paralaxe: false, duracaoDaAnimacao: 900,
    corDoPadrao: '#c9b9a4',
  }, [
    s('Início', [
      c('titulo', { titulo: 'Helena Duarte' }),
      c('texto', { texto: `Designer de produto · ${AVISO}. Crio interfaces claras para marcas que querem ser lembradas.` }),
      c('botao', { titulo: 'Ver projetos', link: '#' }),
      c('imagem', { midia: imagens.retrato(), titulo: 'Retrato ilustrado (exemplo demonstrativo)' }),
    ]),
    s('Sobre', [
      c('texto', { texto: 'Há dez anos transformo problemas complicados em telas simples. Trabalho perto de quem usa o produto e gosto de pesquisa, protótipo e acabamento. Este é um perfil fictício, criado para demonstrar o criador de sites.' }),
    ]),
    s('Projetos', [
      c('projeto', { titulo: 'Aplicativo de bem-estar', texto: 'Redesenho completo do fluxo de cadastro: abandono caiu pela metade no teste de usabilidade.', midia: imagens.projetoUm(), itens: ['Pesquisa', 'Protótipo', 'Design system'], link: '#' }),
      c('projeto', { titulo: 'Identidade de uma cafeteria', texto: 'Marca, embalagem e cardápio com uma linguagem geométrica e acolhedora.', midia: imagens.projetoDois(), itens: ['Marca', 'Embalagem'], link: '#' }),
      c('projeto', { titulo: 'Site de uma galeria', texto: 'Layout editorial para um acervo de fotografias, pensado para leitura em qualquer tela.', midia: imagens.projetoTres(), itens: ['Web', 'Editorial'], link: '#' }),
    ]),
    s('Trajetória', [
      c('linha-do-tempo', { titulo: 'Percurso', itens: ['2024 — Designer principal em uma startup de saúde (empresa fictícia)', '2021 — Designer de produto em um estúdio (empresa fictícia)', '2018 — Primeiro trabalho em design de interfaces', '2015 — Graduação em Design'] }),
      c('grafico', { titulo: 'Ferramentas', itens: ['Pesquisa | 90', 'Prototipação | 95', 'Design system | 85', 'Front-end | 60'] }),
    ]),
    s('Contato', [
      c('contato', { titulo: 'Vamos conversar', link: 'mailto:exemplo@exemplo.invalid', texto: AVISO }),
    ]),
  ], ['#222222', '#8b8174', '#c9b9a4', '#f4f0e8', '#222222'], 'elegante')
}

// ---------------------------------------------------------------- 2. Loja de açaí
function acai(): WebsiteDocument {
  const { c, s } = criador('acai')
  return montar('acai', { nome: 'Açaí Tropical', tipo: 'cardapio', segmento: 'acai', logo: imagens.logoAcai(), whatsapp: '(11) 90000-0000' }, {
    composicao: 'centralizada', varianteDoHero: 'fundo-cheio', varianteDoCabecalho: 'centralizado', estiloDosCards: 'sombra',
    estiloDosBotoes: 'pilula', divisorDeSecao: 'onda', varianteDoRodape: 'centralizado', tipoDeFundo: 'degrade-radial',
    raioDaBorda: 28, sombra: 'forte', animacaoDeEntrada: 'zoom', efeitoAoPassar: 'ampliar', flutuacao: true,
    paralaxe: false, intensidadeDoMovimento: 55,
  }, [
    s('Início', [
      c('titulo', { titulo: 'Açaí que dá energia' }),
      c('texto', { texto: `Tigelas cremosas, frutas frescas e acompanhamentos à sua escolha. ${AVISO}.` }),
      c('botao', { titulo: 'Pedir pelo WhatsApp', link: 'https://wa.me/5511900000000' }),
      c('imagem', { midia: imagens.acaiTigela(), titulo: 'Tigela de açaí (ilustração de exemplo)' }),
    ]),
    s('Cardápio', [
      c('catalogo', { titulo: 'Tigelas da casa', formato: 'grade', itens: [
        'Tropical 500 ml | R$ 22,00 | Açaí, banana, granola e leite em pó',
        'Fit 500 ml | R$ 24,00 | Açaí, morango, aveia e mel',
        'Crocante 700 ml | R$ 28,00 | Açaí, castanhas, banana e paçoca',
        'Kids 300 ml | R$ 15,00 | Açaí, confete e leite condensado',
      ] }),
    ]),
    s('Tamanhos e adicionais', [
      c('tabela', { titulo: 'Tamanhos', itens: ['300 ml | Pequeno | R$ 15,00', '500 ml | Médio | R$ 22,00', '700 ml | Grande | R$ 28,00'] }),
      c('lista', { titulo: 'Adicionais', itens: ['Frutas frescas · + R$ 3,00', 'Granola · + R$ 2,00', 'Leite em pó · + R$ 2,00', 'Pasta de amendoim · + R$ 4,00'] }),
    ]),
    s('Quem já provou', [
      c('cartao', { titulo: 'Cliente demonstrativo 1', texto: '“A tigela mais cremosa da região.” (depoimento fictício)' }),
      c('cartao', { titulo: 'Cliente demonstrativo 2', texto: '“Chegou geladinho e no horário.” (depoimento fictício)' }),
    ]),
    s('Pedidos e horários', [
      c('contato', { titulo: 'Peça agora', link: 'https://wa.me/5511900000000', texto: 'Entrega e retirada' }),
      c('texto', { texto: 'Todos os dias, das 12h às 22h. Rua Exemplo, 100 — endereço fictício.' }),
    ]),
  ], ['#512476', '#8b44b6', '#9bc34d', '#fff4df', '#302238'], 'amigavel')
}

// ---------------------------------------------------------------- 3. Restaurante
function restaurante(): WebsiteDocument {
  const { c, s } = criador('restaurante')
  return montar('restaurante', { nome: 'Casa Alecrim', tipo: 'cardapio', segmento: 'restaurante', logo: imagens.logoRestaurante(), whatsapp: '(11) 90000-0001' }, {
    composicao: 'minimalista', varianteDoHero: 'cartao', varianteDoCabecalho: 'transparente', estiloDosCards: 'vidro',
    estiloDosBotoes: 'cheio', divisorDeSecao: 'curva', varianteDoRodape: 'colunas', tipoDeFundo: 'imagem',
    imagemDeFundo: imagens.prato(), posicaoDoFundo: 'centro', ajusteDoFundo: 'cobrir', corSobreposta: '#2d1018',
    corFinalDaSobreposicao: '#753c2e', sobreposicao: 'degrade', opacidadeSobreposta: 0.78, anguloDoDegrade: 160,
    raioDaBorda: 12, sombra: 'forte', caixaDosTitulos: 'normal', animacaoDeEntrada: 'suave', efeitoAoPassar: 'elevar',
    paralaxe: true, flutuacao: false, corDoTexto: '#fff9ef', corDosTitulos: '#fff9ef', corDoCard: '#2d1018', corDaBorda: '#bc824d',
  }, [
    s('Início', [
      c('titulo', { titulo: 'Casa Alecrim' }),
      c('texto', { texto: `Cozinha de estação, feita devagar, com ingredientes da feira. ${AVISO}.` }),
      c('botao', { titulo: 'Reservar mesa', link: 'https://wa.me/5511900000001' }),
    ]),
    s('Menu', [
      c('catalogo', { titulo: 'Entradas', formato: 'grade', itens: ['Burrata com tomate assado | R$ 38 | Azeite de ervas e pão tostado', 'Carpaccio de abóbora | R$ 34 | Queijo cremoso e castanhas', 'Bolinho de arroz | R$ 28 | Maionese de limão'] }),
      c('catalogo', { titulo: 'Pratos principais', formato: 'grade', itens: ['Risoto de cogumelos | R$ 62 | Parmesão e salsa', 'Peixe do dia | R$ 74 | Legumes grelhados', 'Ragu de cordeiro | R$ 78 | Massa fresca'] }),
      c('catalogo', { titulo: 'Sobremesas', formato: 'grade', itens: ['Pudim de pão | R$ 26 | Calda de caramelo', 'Torta de limão | R$ 24 | Merengue maçaricado'] }),
    ]),
    s('Horários', [
      c('tabela', { titulo: 'Funcionamento', itens: ['Terça a quinta | 12h às 15h · 19h às 23h', 'Sexta e sábado | 12h às 16h · 19h às 00h', 'Domingo | 12h às 17h'] }),
      c('texto', { texto: 'Rua Exemplo, 200 — endereço fictício. Reservas por WhatsApp.' }),
    ]),
  ], ['#753c2e', '#bc824d', '#55634a', '#fff9ef', '#3b2a22'], 'luxo')
}

// ---------------------------------------------------------------- 4. Loja de roupas
function lojaDeRoupas(): WebsiteDocument {
  const { c, s } = criador('roupas')
  return montar('roupas', { nome: 'ARCO Atelier', tipo: 'loja', segmento: 'moda', logo: imagens.logoModa() }, {
    composicao: 'panoramica', varianteDoHero: 'dividido', varianteDoCabecalho: 'solido', estiloDosCards: 'plano',
    estiloDosBotoes: 'quadrado', divisorDeSecao: 'diagonal', varianteDoRodape: 'simples', tipoDeFundo: 'solido',
    raioDaBorda: 0, sombra: 'nenhuma', caixaDosTitulos: 'maiusculas', espacoEntreLetras: 6, pesoDosTitulos: 400,
    animacaoDeEntrada: 'deslizar', efeitoAoPassar: 'ampliar', paralaxe: true, flutuacao: false, larguraMaxima: 1240,
  }, [
    s('Coleção', [
      c('titulo', { titulo: 'Coleção Outono' }),
      c('texto', { texto: `Peças atemporais em tons de areia e grafite. ${AVISO}.` }),
      c('botao', { titulo: 'Ver peças', link: '#' }),
      c('imagem', { midia: imagens.modaVitrine(), titulo: 'Vitrine (ilustração de exemplo)' }),
    ]),
    s('Peças em destaque', [
      c('galeria', { titulo: 'Destaques', formato: 'carrossel', itens: [imagens.modaPecaUm(), imagens.modaPecaDois(), imagens.modaPecaTres(), imagens.modaVitrine()] }),
    ]),
    s('Catálogo', [
      c('catalogo', { titulo: 'Peças', formato: 'grade', itens: [
        'Camisa de linho | R$ 289 | Corte reto, cor areia',
        'Calça alfaiataria | R$ 349 | Cintura alta, grafite',
        'Vestido midi | R$ 429 | Tecido fluido, preto',
        'Casaco estruturado | R$ 599 | Lã leve, caramelo',
      ] }),
    ]),
    s('Medidas', [
      c('tabela', { titulo: 'Guia de tamanhos', itens: ['P | Busto 84–88 | Cintura 64–68', 'M | Busto 90–94 | Cintura 70–74', 'G | Busto 96–100 | Cintura 76–80'] }),
      c('texto', { texto: 'Troca grátis em até 30 dias. Frete para todo o país. Informações fictícias de demonstração.' }),
    ]),
    s('Atendimento', [
      c('contato', { titulo: 'Fale com a loja', link: 'mailto:exemplo@exemplo.invalid', texto: AVISO }),
    ]),
  ], ['#181818', '#77736c', '#c3b5a3', '#f1ece5', '#181818'], 'luxo')
}

// ---------------------------------------------------------------- 5. Software SaaS
function saas(): WebsiteDocument {
  const { c, s } = criador('saas')
  return montar('saas', { nome: 'Pulsar', tipo: 'software', segmento: 'saas', logo: imagens.logoSaas() }, {
    composicao: 'dividida', varianteDoHero: 'dividido', varianteDoCabecalho: 'transparente', estiloDosCards: 'vidro',
    estiloDosBotoes: 'gradiente', divisorDeSecao: 'reto', varianteDoRodape: 'colunas', tipoDeFundo: 'mesh',
    raioDaBorda: 18, sombra: 'forte', animacaoDeEntrada: 'deslizar', efeitoAoPassar: 'elevar', paralaxe: true,
    flutuacao: false, duracaoDaAnimacao: 500, caixaDosTitulos: 'normal', pesoDosTitulos: 700,
  }, [
    s('Produto', [
      c('titulo', { titulo: 'Decisões mais rápidas com os seus dados' }),
      c('texto', { texto: `Pulsar reúne métricas de vendas e suporte em um painel só. ${AVISO}.` }),
      c('botao', { titulo: 'Começar grátis', link: '#' }),
      c('imagem', { midia: imagens.painelSaas(), titulo: 'Painel do aplicativo (ilustração de exemplo)' }),
    ]),
    s('Funcionalidades', [
      c('grade', { titulo: 'O que você faz com o Pulsar', itens: ['Painéis em tempo real', 'Alertas por e-mail e chat', 'Relatórios automáticos', 'Permissões por equipe'] }),
      c('grafico', { titulo: 'Tempo economizado por semana', itens: ['Relatórios | 85', 'Reuniões | 60', 'Planilhas | 92'] }),
    ]),
    s('Planos', [
      c('preco', { titulo: 'Básico', preco: 'R$ 0/mês', texto: 'Para começar' }),
      c('preco', { titulo: 'Equipe', preco: 'R$ 89/mês', texto: 'Até 10 pessoas' }),
      c('preco', { titulo: 'Empresa', preco: 'Sob consulta', texto: 'Suporte dedicado' }),
    ]),
    s('Integrações', [
      c('lista', { titulo: 'Conecta com', itens: ['Planilhas online', 'Ferramentas de chat', 'Calendários', 'API aberta'] }),
      c('tabela', { titulo: 'Compatibilidade', itens: ['Navegadores | Chrome, Edge, Firefox, Safari', 'Aplicativo | Android e iOS'] }),
    ]),
    s('Suporte', [
      c('contato', { titulo: 'Falar com o suporte', link: 'mailto:exemplo@exemplo.invalid', texto: AVISO }),
    ]),
  ], ['#8cb7ff', '#3868ec', '#f2b134', '#0b1220', '#e7eefc'], 'moderno')
}

// ---------------------------------------------------------------- 6. Apresentação comercial
function apresentacao(): WebsiteDocument {
  const { c, s } = criador('apresentacao')
  return montar('apresentacao', { nome: 'Proposta Sol Nascente', tipo: 'apresentacao', segmento: 'comercial', logo: imagens.logoApresentacao() }, {
    composicao: 'grade', varianteDoHero: 'editorial', varianteDoCabecalho: 'lateral', estiloDosCards: 'contornado',
    estiloDosBotoes: 'cheio', divisorDeSecao: 'reto', varianteDoRodape: 'centralizado', tipoDeFundo: 'degrade',
    anguloDoDegrade: 160, raioDaBorda: 10, sombra: 'nenhuma', caixaDosTitulos: 'maiusculas', pesoDosTitulos: 900,
    animacaoDeEntrada: 'deslizar', efeitoAoPassar: 'elevar', paralaxe: false, duracaoDaAnimacao: 800, larguraMaxima: 1280,
  }, [
    s('Capa', [
      c('titulo', { titulo: 'Proposta comercial 2026' }),
      c('texto', { texto: `Sol Nascente Energia · ${AVISO}. Apresentado por equipe fictícia.` }),
      c('imagem', { midia: imagens.geometria(), titulo: 'Arte da capa (ilustração de exemplo)' }),
    ]),
    s('O cenário', [
      c('texto', { texto: 'O consumo de energia das empresas cresce 8% ao ano. Quem se prepara agora paga menos e planeja melhor.' }),
      c('imagem', { midia: imagens.graficoApresentacao(), titulo: 'Gráfico ilustrativo' }),
    ]),
    s('Números', [
      c('grafico', { titulo: 'Economia estimada', itens: ['Ano 1 | 35', 'Ano 2 | 55', 'Ano 3 | 75', 'Ano 4 | 90'] }),
      c('tabela', { titulo: 'Investimento', itens: ['Projeto | R$ 120 mil', 'Instalação | R$ 40 mil', 'Retorno | 3 anos'] }),
    ]),
    s('Cronograma', [
      c('linha-do-tempo', { titulo: 'Etapas', itens: ['Mês 1 — Visita técnica', 'Mês 2 — Projeto e aprovação', 'Mês 4 — Instalação', 'Mês 5 — Entrega e treinamento'] }),
    ]),
    s('Próximo passo', [
      c('contato', { titulo: 'Agendar conversa', link: 'mailto:exemplo@exemplo.invalid', texto: AVISO }),
    ]),
  ], ['#e8590c', '#1c7ed6', '#ffd43b', '#fff4e6', '#3d1a05'], 'impacto')
}

// ---------------------------------------------------------------- 7. Projeto open-source
function openSource(): WebsiteDocument {
  const { c, s } = criador('projeto')
  return montar('projeto', { nome: 'nodo-cli', tipo: 'projeto', segmento: 'open-source', logo: imagens.logoProjeto() }, {
    composicao: 'minimalista', varianteDoHero: 'minimalista', varianteDoCabecalho: 'lateral', estiloDosCards: 'contornado',
    estiloDosBotoes: 'contorno', divisorDeSecao: 'reto', varianteDoRodape: 'colunas', tipoDeFundo: 'grade',
    raioDaBorda: 6, sombra: 'nenhuma', caixaDosTitulos: 'normal', animacaoDeEntrada: 'nenhuma', efeitoAoPassar: 'brilho',
    paralaxe: false, flutuacao: false, larguraMaxima: 1080, corDoPadrao: '#21262d',
  }, [
    s('Visão geral', [
      c('titulo', { titulo: 'nodo-cli' }),
      c('texto', { texto: `Uma ferramenta de linha de comando para criar e publicar projetos em segundos. ${AVISO} (projeto fictício).` }),
      c('botao', { titulo: 'Ver no repositório', link: '#' }),
      c('imagem', { midia: imagens.terminal(), titulo: 'Terminal (ilustração de exemplo)' }),
    ]),
    s('Recursos', [
      c('lista', { titulo: 'O que faz', itens: ['Cria a estrutura do projeto', 'Roda testes e linter', 'Publica com um comando', 'Plugins da comunidade'] }),
      c('projeto', { titulo: 'Plugins', texto: 'Mais de 40 plugins mantidos pela comunidade (número fictício).', midia: imagens.rede(), itens: ['TypeScript', 'Docs', 'CI'] }),
    ]),
    s('Instalação', [
      c('tabela', { titulo: 'Comandos', itens: ['Instalar | npm install -g nodo-cli', 'Criar | nodo novo meu-projeto', 'Publicar | nodo publicar'] }),
    ]),
    s('Versões', [
      c('linha-do-tempo', { titulo: 'Histórico', itens: ['v1.0 — Primeira versão estável', 'v1.2 — Sistema de plugins', 'v2.0 — Novo comando de publicação'] }),
      c('grafico', { titulo: 'Cobertura de testes', itens: ['Núcleo | 96', 'Plugins | 81', 'Documentação | 70'] }),
    ]),
    s('Contribuir', [
      c('texto', { texto: 'Licença MIT. Aceitamos contribuições: leia o guia, escolha uma issue e abra um pull request.' }),
      c('link', { titulo: 'Guia de contribuição', link: '#' }),
    ]),
  ], ['#3fb950', '#58a6ff', '#d29922', '#0d1117', '#e6edf3'], 'tecnico')
}

// ---------------------------------------------------------------- 8. Serviços profissionais
function servicos(): WebsiteDocument {
  const { c, s } = criador('servicos')
  return montar('servicos', { nome: 'Equilíbrio Fisioterapia', tipo: 'servicos', segmento: 'beleza', logo: imagens.logoServicos(), whatsapp: '(11) 90000-0002' }, {
    composicao: 'dividida', varianteDoHero: 'centralizado', varianteDoCabecalho: 'solido', estiloDosCards: 'borda',
    estiloDosBotoes: 'pilula', divisorDeSecao: 'curva', varianteDoRodape: 'colunas', tipoDeFundo: 'ondas',
    raioDaBorda: 20, sombra: 'suave', animacaoDeEntrada: 'suave', efeitoAoPassar: 'elevar', paralaxe: false,
    flutuacao: false, escalaDeTexto: 'grande',
  }, [
    s('Início', [
      c('titulo', { titulo: 'Cuidado que devolve o movimento' }),
      c('texto', { texto: `Fisioterapia para dores, pós-operatório e bem-estar. ${AVISO} (clínica fictícia).` }),
      c('botao', { titulo: 'Agendar avaliação', link: 'https://wa.me/5511900000002' }),
      c('imagem', { midia: imagens.bemEstar(), titulo: 'Ilustração de exemplo' }),
    ]),
    s('Serviços', [
      c('catalogo', { titulo: 'Atendimentos', formato: 'grade', itens: [
        'Fisioterapia ortopédica | R$ 160 | Dores musculares e articulares',
        'Pilates clínico | R$ 120 | Aulas em grupos pequenos',
        'Pós-operatório | R$ 180 | Plano individual de reabilitação',
      ] }),
    ]),
    s('Equipe', [
      c('imagem', { midia: imagens.equipe(), titulo: 'Equipe (ilustração de exemplo)' }),
      c('cartao', { titulo: 'Dra. Marina Exemplo', texto: 'Fisioterapeuta, especialista em ortopedia (perfil fictício).' }),
      c('cartao', { titulo: 'Dr. Paulo Exemplo', texto: 'Instrutor de pilates clínico (perfil fictício).' }),
    ]),
    s('Horários', [
      c('tabela', { titulo: 'Atendimento', itens: ['Segunda a sexta | 7h às 20h', 'Sábado | 8h às 12h'] }),
      c('texto', { texto: 'Atendemos a região central. Aceitamos os principais convênios (informação fictícia).' }),
    ]),
    s('Contato', [
      c('contato', { titulo: 'Falar pelo WhatsApp', link: 'https://wa.me/5511900000002', texto: AVISO }),
    ]),
  ], ['#117a65', '#48c9b0', '#f5b041', '#effaf6', '#0b3d33'], 'acolhedor')
}

// ---------------------------------------------------------------- 9. Site institucional
function institucional(): WebsiteDocument {
  const { c, s } = criador('institucional')
  return montar('institucional', { nome: 'Instituto Horizonte', tipo: 'institucional', segmento: 'organizacao', logo: imagens.logoInstitucional() }, {
    composicao: 'panoramica', varianteDoHero: 'fundo-cheio', varianteDoCabecalho: 'solido', estiloDosCards: 'borda',
    estiloDosBotoes: 'cheio', divisorDeSecao: 'reto', varianteDoRodape: 'colunas', tipoDeFundo: 'solido',
    raioDaBorda: 8, sombra: 'suave', animacaoDeEntrada: 'suave', efeitoAoPassar: 'elevar', paralaxe: false,
    flutuacao: false, larguraMaxima: 1200,
  }, [
    s('Início', [
      c('titulo', { titulo: 'Educação que aproxima pessoas' }),
      c('texto', { texto: `O Instituto Horizonte apoia escolas públicas com formação de professores e tecnologia. ${AVISO} (organização fictícia).` }),
      c('botao', { titulo: 'Conheça o instituto', link: '#' }),
      c('imagem', { midia: imagens.fachada(), titulo: 'Sede (ilustração de exemplo)' }),
    ]),
    s('Quem somos', [
      c('texto', { texto: 'Fundado em 2012, trabalhamos com 120 escolas e mais de 3 mil educadores. Nossa missão é ampliar o acesso a uma educação de qualidade. Dados fictícios.' }),
      c('lista', { titulo: 'Missão, visão e valores', itens: ['Missão: apoiar quem ensina', 'Visão: escolas conectadas e acolhedoras', 'Valores: transparência, escuta e cuidado'] }),
    ]),
    s('Atuação', [
      c('cartao', { titulo: 'Formação de professores', texto: 'Cursos presenciais e a distância, com acompanhamento em sala.' }),
      c('cartao', { titulo: 'Tecnologia na escola', texto: 'Laboratórios, conectividade e apoio técnico.' }),
      c('cartao', { titulo: 'Leitura', texto: 'Bibliotecas comunitárias e clubes de leitura.' }),
    ]),
    s('Números', [
      c('grafico', { titulo: 'Impacto em 2025', itens: ['Escolas atendidas | 80', 'Professores formados | 65', 'Bibliotecas criadas | 45'] }),
    ]),
    s('Contato', [
      c('contato', { titulo: 'Fale com o instituto', link: 'mailto:exemplo@exemplo.invalid', texto: AVISO }),
    ]),
  ], ['#1f4e5f', '#3e7180', '#c89b3c', '#f4f7f7', '#1d2b30'], 'corporativo')
}

export const EXEMPLOS_DE_SITES: ExemploDeSite[] = [
  { chave: 'portfolio', conta: 'Exemplo Portfólio Helena Duarte', documento: portfolio },
  { chave: 'acai', conta: 'Exemplo Açaí Tropical', documento: acai },
  { chave: 'restaurante', conta: 'Exemplo Restaurante Casa Alecrim', documento: restaurante },
  { chave: 'roupas', conta: 'Exemplo Loja ARCO Atelier', documento: lojaDeRoupas },
  { chave: 'saas', conta: 'Exemplo Software Pulsar', documento: saas },
  { chave: 'apresentacao', conta: 'Exemplo Apresentação Sol Nascente', documento: apresentacao },
  { chave: 'projeto', conta: 'Exemplo Projeto nodo-cli', documento: openSource },
  { chave: 'servicos', conta: 'Exemplo Serviços Equilíbrio', documento: servicos },
  { chave: 'institucional', conta: 'Exemplo Instituto Horizonte', documento: institucional },
]
