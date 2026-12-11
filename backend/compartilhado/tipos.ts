export type Theme = 'dark' | 'light'
export type Language = 'pt' | 'en' | 'es'
export type PageFormat = 'balanced' | 'editorial' | 'panoramic'
export type SectionIconPosition = 'before' | 'after'
export type ElementType = 'icon' | 'badge' | 'divider' | 'layout'

export interface Profile {
  name: string
  area: string
  role: string
  level: string
  company: string
  cep: string
  address: string
  location: string
  email: string
  whatsapp: string
  github: string
  linkedin: string
  photoUrl?: string
}

export interface HeroContent {
  title: string
  intro: string
}

export interface AboutContent {
  title: string
  body: string
}

export interface CompetencyItem {
  id: string
  title: string
  description: string
  tags: string[]
}

export interface Project {
  id: string
  name: string
  description: string
  stack: string[]
  href: string
  status: string
  visibility: 'public' | 'private'
  linked: boolean
}

export interface ExperienceItem {
  id: string
  period: string
  company: string
  role: string
  summary: string
  details: string
}

export interface EducationItem {
  id: string
  title: string
  institution: string
  status: string
  period?: string
  description?: string
  href?: string
}

export interface HighlightItem {
  id: string
  title: string
  description: string
  href?: string
  label?: string
}

export interface Appearance {
  theme: Theme
  language: Language
  accent: string
  intensity: number
  spacing: number
  pageFormat: PageFormat
  footerText: string
}

export interface SectionIconConfig {
  icon: string
  size: number
  position: SectionIconPosition
  system: boolean
  color: string
}

export interface TextStyle {
  fontFamily?: string
  fontSize?: number
  fontWeight?: number
  color?: string
  textAlign?: 'left' | 'center' | 'right'
  width?: string
  paddingInline?: string
}

export interface FreeElement {
  id: string
  section: string
  type: ElementType
  icon?: string
  text?: string
  x?: number
  y?: number
  size?: number
  color?: string
  useSystemColor?: boolean
  layout?: string
}

export interface AssistantPosition {
  x: number
  y: number
}

export interface AssistantLayout {
  robot: AssistantPosition
  cta: AssistantPosition
}

export interface EditorState {
  sectionLayouts: Record<string, string>
  sectionIcons: Record<string, SectionIconConfig>
  textStyles: Record<string, TextStyle>
  freeElements: FreeElement[]
  assistantLayout: AssistantLayout
}

export type TipoDeSite =
  | 'portfolio'
  | 'produto'
  | 'cardapio'
  | 'loja'
  | 'software'
  | 'apresentacao'
  | 'projeto'
  | 'servicos'
  | 'institucional'
  | 'branco'

export type TipoDeComponente =
  | 'titulo'
  | 'texto'
  | 'imagem'
  | 'gif'
  | 'video'
  | 'botao'
  | 'link'
  | 'icone'
  | 'forma'
  | 'cartao'
  | 'container'
  | 'colunas'
  | 'grade'
  | 'galeria'
  | 'carrossel'
  | 'tabela'
  | 'grafico'
  | 'lista'
  | 'divisor'
  | 'formulario'
  | 'produto'
  | 'preco'
  | 'catalogo'
  | 'projeto'
  | 'experiencia'
  | 'linha-do-tempo'
  | 'contato'
  | 'depoimento'
  | 'equipe'
  | 'mapa'
  | 'cta-fixo'
  | 'planos'
  | 'faq'
  | 'indicadores'
  | 'marca-animada'
  | 'cardapio'
  | 'whatsapp'
  | 'fluxo'
  | 'missoes'
  | 'cena-3d'
  | 'incorporar'
  | 'qr'

export interface EstiloDoSite {
  corDeFundo?: string
  corDoTexto?: string
  corDosTitulos?: string
  corDeDestaque?: string
  corDoBotao?: string
  corDoLink?: string
  corDaBorda?: string
  corDoCard?: string
  fonte?: string
  raioDaBorda?: number
  sombra?: 'nenhuma' | 'suave' | 'forte'
  espacamento?: number
  opacidade?: number
  camada?: number
  animacaoDeEntrada?: 'nenhuma' | 'suave' | 'deslizar' | 'zoom' | 'esquerda' | 'direita' | 'perspectiva'
  efeitoAoPassar?: 'nenhum' | 'elevar' | 'ampliar' | 'brilho'
  varianteDoHero?: 'dividido' | 'centralizado' | 'fundo-cheio' | 'minimalista' | 'cartao' | 'editorial'
  estiloDosCards?: 'borda' | 'sombra' | 'vidro' | 'plano' | 'contornado'
  estiloDosBotoes?: 'cheio' | 'contorno' | 'pilula' | 'quadrado' | 'sublinhado' | 'gradiente'
  divisorDeSecao?: 'reto' | 'onda' | 'diagonal' | 'curva' | 'degrau' | 'zigue-zague'
  alturaDaSecao?: 'auto' | 'tela'
  alinhamentoVertical?: 'topo' | 'centro' | 'base'
  disposicao?: 'empilhado' | 'duas-colunas' | 'rotulo-e-conteudo' | 'vitrine' | 'a-direita' | 'cinema'
  barraInferior?: string
  apresentacao?: 'comum' | 'abertura-com-marca' | 'vitrine-de-paineis' | 'titulo-e-lista-numerada' | 'fechamento-em-faixa' | 'abertura-de-loja'
  rotuloNumerado?: string
  rotuloSuperior?: string
  faixaEsquerda?: string
  faixaDireita?: string
  alturaMinima?: number
  alturaMinimaNoCelular?: number
  destacarUltimaLinha?: boolean
  posicaoLivre?: boolean
  deslocamentoX?: number
  deslocamentoY?: number
  gatilhoLocal?: 'elemento' | 'secao' | 'rolagem'
  duracaoLocalMs?: number
  atrasoLocalMs?: number
  intensidadeLocal?: number
  curvaLocal?: 'natural' | 'linear' | 'suave'
  larguraTablet?: number
  larguraCelular?: number
  textoTablet?: number
  textoCelular?: number
  colunasOcupadas?: number
  linhasOcupadas?: number
  larguraPercentual?: number
  altura?: number
  alinhamento?: 'esquerda' | 'centro' | 'direita'
  tamanhoDoTexto?: number
  filtroDaImagem?: 'nenhum' | 'cinza' | 'sepia' | 'desfoque'
  proporcaoDaImagem?: 'auto' | '1/1' | '4/3' | '16/9' | '3/4'
  focoImagemX?: number
  focoImagemY?: number
  zoomImagem?: number
  rotacaoImagem?: number
  ajusteImagem?: 'cover' | 'contain'
  textoEmDegrade?: boolean
  tipoDeFundo?: AparenciaDoSite['tipoDeFundo']
  imagemDeFundo?: string
  inicioDoDegrade?: string
  fimDoDegrade?: string
  corSobreposta?: string
  opacidadeSobreposta?: number
  posicaoDoFundo?: 'centro' | 'topo' | 'base'
  ajusteDoFundo?: 'cobrir' | 'conter'
  fragmentos?: ConfigDeFragmentos
}

export interface ConfigDeFragmentos {
  forma?: 'metal' | 'circulo' | 'quadrado' | 'triangulo' | 'losango' | 'hexagono' | 'anel' | 'estrela' | 'coracao' | 'brilho' | 'confete' | 'folha' | 'flor' | 'petala' | 'borboleta' | 'neve' | 'gota' | 'bolha' | 'sol' | 'lua' | 'nuvem' | 'onda' | 'pizza' | 'hamburguer' | 'acai' | 'morango' | 'banana' | 'cafe' | 'sorvete' | 'chocolate' | 'sushi' | 'cupcake' | 'codigo' | 'raio' | 'engrenagem' | 'foguete' | 'pixel' | 'orbita' | 'diamante' | 'balao' | 'presente' | 'musica' | 'trofeu' | 'fogo' | 'foguetes' | 'imagem'
  formas?: Array<'metal' | 'circulo' | 'quadrado' | 'triangulo' | 'losango' | 'hexagono' | 'anel' | 'estrela' | 'coracao' | 'brilho' | 'confete' | 'folha' | 'flor' | 'petala' | 'borboleta' | 'neve' | 'gota' | 'bolha' | 'sol' | 'lua' | 'nuvem' | 'onda' | 'pizza' | 'hamburguer' | 'acai' | 'morango' | 'banana' | 'cafe' | 'sorvete' | 'chocolate' | 'sushi' | 'cupcake' | 'codigo' | 'raio' | 'engrenagem' | 'foguete' | 'pixel' | 'orbita' | 'diamante' | 'balao' | 'presente' | 'musica' | 'trofeu' | 'fogo' | 'foguetes' | 'imagem'>
  recorteImagem?: boolean
  distribuicao?: 'livre' | 'bordas' | 'centro'
  // Só para forma 'imagem': data URL (png/webp/svg) importada pelo editor.
  imagem?: string
  ativo?: boolean
  quantidade?: number
  tamanhoMinimo?: number
  tamanhoMaximo?: number
  cor?: string
  intensidadeMetalica?: number
  velocidade?: number
  profundidade?: number
  transparencia?: number
  // Velocidade de giro das partículas (0 a 100).
  rotacao?: number
  comportamento?: 'repulsao' | 'atracao' | 'esticar' | 'orbitar' | 'nenhum'
  raio?: number
  forca?: number
  protegerConteudo?: boolean
  orbita?: number
}

export interface ComponenteDoSite {
  vinculo?: string
  grupoEdicao?: string
  bloqueadoEdicao?: boolean
  colecaoId?: string
  cena3d?: {passarela?:{video?:{url?:string;inicio?:number;fim?:number;recorte?:'nenhum'|'verde'|'azul'|'ia';escala?:number;x?:number;y?:number;intensidade?:number;suavidade?:number;fundoTransparente?:boolean;profundidade?:number;textoCamada?:'fora'|'frente'|'atras';sombra?:number;pontos?:{titulo:string;link:string;x:number;y:number}[];qualidade?:'economica'|'equilibrada'|'alta';ajuste?:'contain'|'cover';reproduzirUmaVez?:boolean;revelarMarcaNoFim?:boolean;composicaoCinematografica?:boolean};videoSecundario?:{url?:string;inicio?:number;fim?:number;recorte?:'nenhum'|'verde'|'azul'|'ia';escala?:number;x?:number;y?:number;intensidade?:number;suavidade?:number;fundoTransparente?:boolean;profundidade?:number;textoCamada?:'fora'|'frente'|'atras';sombra?:number;pontos?:{titulo:string;link:string;x:number;y:number}[];qualidade?:'economica'|'equilibrada'|'alta';ajuste?:'contain'|'cover';reproduzirUmaVez?:boolean;revelarMarcaNoFim?:boolean;composicaoCinematografica?:boolean};telaCheia?:boolean;modelos?:string[];movimento?:'automatico'|'rolagem';velocidade?:number;altura?:number;fundo?:string;luz?:string};objetos?: {forma?:'cubo'|'esfera'|'anel'|'octaedro'|'cone'|'cilindro'|'dodecaedro';cor?:string;metal?:number;rugosidade?:number;x?:number;y?:number;z?:number;escala?:number;giro?:number}[];forma?:'cubo'|'esfera'|'anel'|'octaedro'|'cone'|'cilindro'|'dodecaedro';cor?:string;quantidade?:number;metal?:number;rugosidade?:number;velocidade?:number;inclinacao?:number;giro?:number;luz?:number;distancia?:number;interativo?:boolean}
  id: string
  tipo: TipoDeComponente
  titulo: string
  texto: string
  link: string
  midia: string
  itens: string[]
  preco: string
  agendamento?: { demonstrativo: boolean; abertura: string; fechamento: string; dias: number[]; intervalo: number; whatsapp?: string; servicos: {id:string;nome:string;precoCentavos:number;duracao:number}[]; profissionais: {id:string;nome:string}[] }
  subtitulo?: string
  nota?: number
  alt?: string
  decorativa?: boolean
  exemplo?: boolean
  formato?: 'grade' | 'lista' | 'destaque' | 'carrossel' | 'bento' | 'quebra-cabeca' | 'retrato' | 'abas'
  estilo?: EstiloDoSite
  marca?: { efeitoVisual?: 'fragmentacao' | 'flutuacao' | 'pulsacao' | 'revelacao'; abertura?: boolean; repulsao?: boolean; forca?: number; raio?: number; ruptura?: boolean; rupturaNaRolagem?: boolean; controlesFora?: boolean; malha?: number[]; malhaLargura?: number }
  cardapio?: ConfigDoCardapio
  whatsapp?: ConfigDoWhatsapp
  fluxo?: ConfigDoFluxo
  // Só em cartao, container, colunas e grade: elementos desenhados dentro deste (até 3 níveis).
  filhos?: ComponenteDoSite[]
}

export interface ConfigDoCardapio {
  compraDemonstrativa?: boolean
  cupomDemonstrativo?: { codigo: string; descontoPercentual: number; terminaEm?: string }
  vitrineLoja?: boolean
  categorias: Array<{ id: string; nome: string }>
  produtos: Array<{
    id: string
    categoriaId: string
    nome: string
    descricao: string
    tamanho: string
    precoCentavos: number
    imagem: string
    disponivel: boolean
    visivel: boolean
    quantidadeMaxima: number
    precoOriginalCentavos?: number
    estoque?: number
    promocao?: { etiqueta: string; descontoPercentual: number; terminaEm?: string; cor?: string }
    modeloId?: string
    complementosInclusos?: number
    semComplementos?: boolean
    coposDoCombo?: string[]
    aparencia?: { fundo?:string; texto?:string; destaque?:string; borda?:string; raio?:number; altura?:number; tamanhoTitulo?:number; fonte?:'herdada'|'serifada'|'sem-serifa'; foto?:'lateral'|'topo'|'fundo'; enquadramento?:'cover'|'contain'; efeito?:'nenhum'|'brilho'|'sombra' }
  }>
  complementos: Array<{ id: string; nome: string; precoCentavos: number; disponivel: boolean; grupo?: string }>
}

export interface ConfigDoWhatsapp {
  numero: string
  textoDoBotao: string
  mensagemInicial: string
  posicao: 'resumo' | 'secao'
  incluirPedido: boolean
  incluirQuantidades: boolean
  incluirComplementos: boolean
  incluirObservacoes: boolean
  incluirSubtotais: boolean
  incluirTotal: boolean
  solicitarEndereco?: boolean
  perguntarEntrega?: boolean
  taxaEntregaCentavos?: number
  bairrosEntrega?: { id: string; nome: string; taxaCentavos: number }[]
  entregaGratisAPartirCentavos?: number
  ativo: boolean
}

export interface ConfigDoFluxo {
  ativo: boolean
  modo: 'cascata' | 'midia'
  velocidade: number
  imagemEstatica: string
  texturaLiquido: string
  imagemMao?: string
  corte: number
  limitesInicio: number
  limites: number[]
  gotas: boolean
  movimentoInterno: boolean
  movimentoDesdeColuna: number
  movimentoDesdeLinha: number
  posicaoHorizontal: number
  largura: number
  opacidade: number
  camada: 'fundo' | 'frente'
  comportamento: 'fixa' | 'acompanha'
  movimentoPorRolagem: number
  movimentoPorCursor: number
}

export interface SecaoDoSite {
  id: string
  titulo: string
  visivel: boolean
  noMenu?: boolean
  rotuloDoMenu?: string
  noRodape?: boolean
  sobretitulo?: string
  chamadaDeRolagem?: { texto: string; link: string }
  componentes: ComponenteDoSite[]
  estilo?: EstiloDoSite
}

export interface AparenciaDoSite {
  tipoDeFundo:
    | 'solido' | 'degrade' | 'degrade-radial' | 'imagem' | 'gif' | 'video'
    | 'textura' | 'padrao' | 'estrelas' | 'animado'
    | 'malha' | 'pontos' | 'grade' | 'ondas' | 'papel' | 'granulado' | 'aurora' | 'mesh' | 'fluido'
  corDeFundo: string
  imagemDeFundo: string
  posicaoDoFundo?: 'centro' | 'topo' | 'base'
  ajusteDoFundo?: 'cobrir' | 'conter'
  corSobreposta: string
  opacidadeSobreposta: number
  sobreposicao?: 'uniforme' | 'degrade'
  corFinalDaSobreposicao?: string
  anguloDoDegrade?: number
  composicao?: 'editorial' | 'centralizada' | 'dividida' | 'panoramica' | 'minimalista' | 'grade'
  corDoTexto: string
  corDosTitulos: string
  corDeDestaque: string
  corDoBotao?: string
  corDoLink?: string
  corDaBorda?: string
  corDoCard?: string
  sombra?: 'nenhuma' | 'suave' | 'forte'
  inicioDoDegrade: string
  fimDoDegrade: string
  fonte: string
  fonteDosTitulos?: string
  larguraMaxima: number
  espacamento: number
  colunasCelular: number
  colunasTablet: number
  colunasComputador: number
  raioDaBorda: number
  cursorDoSite?: 'padrao'|'mira'|'precisao'|'circular'|'diamante'
  efeitoDoCursor?: 'nenhum'|'rastro'|'elastico'
  movimento: 'nenhum' | 'suave'
  animacaoDeEntrada?: 'nenhuma' | 'suave' | 'deslizar' | 'zoom' | 'esquerda' | 'direita' | 'perspectiva'
  efeitoAoPassar?: 'nenhum' | 'elevar' | 'ampliar' | 'brilho'
  varianteDoHero?: 'dividido' | 'centralizado' | 'fundo-cheio' | 'minimalista' | 'cartao' | 'editorial'
  estiloDosCards?: 'borda' | 'sombra' | 'vidro' | 'plano' | 'contornado'
  estiloDosBotoes?: 'cheio' | 'contorno' | 'pilula' | 'quadrado' | 'sublinhado' | 'gradiente'
  divisorDeSecao?: 'reto' | 'onda' | 'diagonal' | 'curva' | 'degrau' | 'zigue-zague'
  varianteDoCabecalho?: 'solido' | 'transparente' | 'centralizado' | 'minimo' | 'lateral'
  varianteDoRodape?: 'simples' | 'colunas' | 'centralizado' | 'navegacao'
  corDoPadrao?: string
  escalaDoFundo?: number
  escalaDeTexto?: 'pequena' | 'media' | 'grande'
  pesoDosTitulos?: number
  pesoDoTexto?: number
  espacoEntreLetras?: number
  alturaDaLinha?: number
  caixaDosTitulos?: 'normal' | 'maiusculas'
  caixaDoTexto?: 'normal' | 'maiusculas'
  titulosEmItalico?: boolean
  flutuacao?: boolean
  paralaxe?: boolean
  duracaoDaAnimacao?: number
  intensidadeDoMovimento?: number
  fragmentos?: ConfigDeFragmentos
  larguraDaPagina?: 'contida' | 'total'
  direcaoDeRolagem?: 'vertical' | 'horizontal'
  contornos?: 'padrao' | 'suaves' | 'nenhum'
  fundoUniforme?: boolean
  estiloEditorial?: boolean
  estruturaDoSite?: 'padrao' | 'institucional-em-colunas' | 'loja-de-cardapio'
}

// Anúncio de entrada do site publicado: configurado na aba Anúncio do Desempenho, abre por cima da
// página conforme a frequência e nunca roda durante a edição. Espelha o contrato do schema do documento.
export interface AnuncioDeEntrada {
  ativo: boolean
  midia: string
  titulo: string
  texto: string
  botao?: { rotulo: string; link: string }
  duracaoSegundos: number
  fechamento: 'automatico' | 'manual' | 'ambos'
  frequencia: 'sempre' | 'sessao' | 'dia'
  momento: 'entrada'
}

export interface WebsiteDocument {
  colecoes?: {id:string;nome:string;itens:string[]}[]
  versao: 1
  nome: string
  logo?: string
  // Ícone da aba do navegador; se ausente, a aba usa o logo.
  icone?: string
  whatsapp?: string
  tipo: TipoDeSite
  segmento: string
  paginas: Array<{
    id: string
    titulo: string
    slug: string
    visivel?: boolean
    inicial?: boolean
    noMenu?: boolean
    secoes: SecaoDoSite[]
  }>
  aparencia: AparenciaDoSite
  anuncio?: AnuncioDeEntrada
  legacyBackup?: string
  // Configurações de compartilhamento social e SEO (Open Graph, Twitter Card, buscadores).
  // Quando ausentes, os metadados são gerados automaticamente a partir do nome, do segmento
  // e do primeiro texto do site.
  compartilhamento?: {
    titulo?: string          // título de compartilhamento (og:title); até 70 caracteres
    descricao?: string       // descrição (og:description); entre 100 e 160 caracteres
    imagem?: string          // URL pública da imagem de compartilhamento (1200×630 recomendado)
    imagemAlt?: string       // texto alternativo da imagem (acessibilidade)
    urlCanonica?: string     // URL canônica personalizada; se ausente, usa a URL pública do site
    indexacao?: 'index' | 'noindex'  // controle de indexação (robots); padrão: 'index' quando publicado
  }
}

export interface AssistantContext {
  id: string
  title: string
  category: string
  keywords: string[]
  content: string
  enabled: boolean
  questions?: string[]
  variations?: string[]
  synonyms?: string[]
  references?: string[]
}

export type AssistantTone = 'profissional' | 'acolhedor' | 'direto' | 'informal'
export type CantoDoAssistente = 'inferior-direita' | 'inferior-esquerda' | 'superior-direita' | 'superior-esquerda'
export type AssistantBlockType = 'pergunta' | 'resposta' | 'condicao' | 'ligacao'
export type AssistantConnectionCondition = 'proximo' | 'sim' | 'nao'

export interface AssistantIdentity {
  name: string
  avatarUrl: string
  welcomeMessage: string
  tone: AssistantTone
  suggestions: string[]
  unknownMessage: string
  visible: boolean
  // Canto do site onde o ícone do assistente aparece. Ausente = inferior-direita.
  position?: CantoDoAssistente
  // Posição livre escolhida arrastando o ícone na prévia do editor, em porcentagem da tela.
  positionX?: number
  positionY?: number
}

export interface AssistantFlowBlock {
  id: string
  type: AssistantBlockType
  title: string
  content: string
  x: number
  y: number
  questions: string[]
  minMatch: number
  targetFlowId?: string
}

export interface AssistantFlowConnection {
  id: string
  from: string
  to: string
  condition?: AssistantConnectionCondition
}

export interface AssistantFlow {
  id: string
  name: string
  enabled: boolean
  blocks: AssistantFlowBlock[]
  connections: AssistantFlowConnection[]
}

export interface AssistantTestCase {
  id: string
  question: string
  expectedContains: string
}

export interface PublishedAssistantConfig {
  identity: AssistantIdentity
  contexts: AssistantContext[]
  flows: AssistantFlow[]
  enabled: boolean
  usePortfolioKnowledge: boolean
  publishedAt: string
}

export interface AssistantConfig {
  greeting: string
  suggestions: string[]
  contexts: AssistantContext[]
  identity?: AssistantIdentity
  flows?: AssistantFlow[]
  testCases?: AssistantTestCase[]
  enabled?: boolean
  usePortfolioKnowledge?: boolean
  published?: PublishedAssistantConfig
}

export interface PortfolioDocument {
  profile: Profile
  hero: HeroContent
  about: AboutContent
  competencies: CompetencyItem[]
  projects: Project[]
  experience: ExperienceItem[]
  education: EducationItem[]
  highlights: HighlightItem[]
  contentBlocks: Record<string, string>
  appearance: Appearance
  assistant: AssistantConfig
  editor: EditorState
  prototypeState?: Record<string, string>
  website?: WebsiteDocument
}

export interface PortfolioSnapshot {
  revision: number
  updatedAt: string
  data: PortfolioDocument
}

export interface SavePortfolioRequest {
  expectedRevision: number
  data: PortfolioDocument
}

export interface RevisionWrite<T> {
  expectedRevision: number
  data: T
}

export interface AssistantMessageRequest {
  message: string
  recentContextId?: string
  recentBlockId?: string
  flowId?: string
}

export interface AssistantMessageResponse {
  reply: string
  source: 'portfolio'
  intent?: string
  contextId?: string
  path?: string[]
  fallbackReason?: string
  flowId?: string
  blockId?: string
  matchScore?: number
}
