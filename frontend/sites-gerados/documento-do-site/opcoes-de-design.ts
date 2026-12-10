// Catálogo declarativo das opções de design do criador de sites: fontes, pares de fonte, paletas,
// variações de blocos (hero, cabeçalho, cards, botões, divisores, rodapé) e estilos iniciais por tipo.
// São só dados e contas de cor: nada aqui conhece o editor nem o renderizador.
import type { AparenciaDoSite, TipoDeSite } from './modelo-site'

export type PaletaDeCores = readonly [string, string, string, string, string]

// ---------- Variações de blocos ----------
export const VARIANTES_DO_HERO = [
  { valor: 'dividido', rotulo: 'Dividido' },
  { valor: 'centralizado', rotulo: 'Centralizado' },
  { valor: 'fundo-cheio', rotulo: 'Fundo cheio' },
  { valor: 'minimalista', rotulo: 'Minimalista' },
  { valor: 'cartao', rotulo: 'Cartão flutuante' },
  { valor: 'editorial', rotulo: 'Editorial grande' },
] as const
export type VarianteDoHero = (typeof VARIANTES_DO_HERO)[number]['valor']

export const VARIANTES_DO_CABECALHO = [
  { valor: 'solido', rotulo: 'Sólido' },
  { valor: 'transparente', rotulo: 'Sobre o hero' },
  { valor: 'centralizado', rotulo: 'Centralizado' },
  { valor: 'minimo', rotulo: 'Mínimo' },
  { valor: 'lateral', rotulo: 'Lateral' },
] as const
export type VarianteDoCabecalho = (typeof VARIANTES_DO_CABECALHO)[number]['valor']

export const ESTILOS_DE_CARDS = [
  { valor: 'borda', rotulo: 'Com borda' },
  { valor: 'sombra', rotulo: 'Com sombra' },
  { valor: 'vidro', rotulo: 'Vidro' },
  { valor: 'plano', rotulo: 'Plano' },
  { valor: 'contornado', rotulo: 'Contornado' },
] as const
export type EstiloDosCards = (typeof ESTILOS_DE_CARDS)[number]['valor']

export const ESTILOS_DE_BOTOES = [
  { valor: 'cheio', rotulo: 'Cheio' },
  { valor: 'contorno', rotulo: 'Contorno' },
  { valor: 'pilula', rotulo: 'Pílula' },
  { valor: 'quadrado', rotulo: 'Quadrado' },
  { valor: 'sublinhado', rotulo: 'Sublinhado' },
  { valor: 'gradiente', rotulo: 'Gradiente' },
] as const
export type EstiloDosBotoes = (typeof ESTILOS_DE_BOTOES)[number]['valor']

export const DIVISORES_DE_SECAO = [
  { valor: 'reto', rotulo: 'Reto' },
  { valor: 'onda', rotulo: 'Onda' },
  { valor: 'diagonal', rotulo: 'Diagonal' },
  { valor: 'curva', rotulo: 'Curva' },
  { valor: 'degrau', rotulo: 'Degrau' },
  { valor: 'zigue-zague', rotulo: 'Zigue-zague' },
] as const
export type DivisorDeSecao = (typeof DIVISORES_DE_SECAO)[number]['valor']

// Como a página ocupa a tela: "contida" mantém o site numa coluna; "total" estende fundos e cabeçalho até as bordas
// e limita só o conteúdo (largura do conteúdo).
export const LARGURAS_DA_PAGINA = [
  { valor: 'contida', rotulo: 'Contida' },
  { valor: 'total', rotulo: 'Tela cheia' },
] as const
export type LarguraDaPagina = (typeof LARGURAS_DA_PAGINA)[number]['valor']

// Para onde a página rola: para baixo (padrão) ou de lado, uma seção por vez.
export const DIRECOES_DE_ROLAGEM = [
  { valor: 'vertical', rotulo: 'Para baixo' },
  { valor: 'horizontal', rotulo: 'Para o lado' },
] as const
export type DirecaoDeRolagem = (typeof DIRECOES_DE_ROLAGEM)[number]['valor']

// Linhas, bordas e barras de destaque: o quanto aparecem.
export const CONTORNOS_DO_SITE = [
  { valor: 'padrao', rotulo: 'Normais' },
  { valor: 'suaves', rotulo: 'Suaves' },
  { valor: 'nenhum', rotulo: 'Sem linhas' },
] as const
export type ContornosDoSite = (typeof CONTORNOS_DO_SITE)[number]['valor']

export const ALTURAS_DA_SECAO = [
  { valor: 'auto', rotulo: 'Automática' },
  { valor: 'tela', rotulo: 'Tela cheia' },
] as const
export type AlturaDaSecao = (typeof ALTURAS_DA_SECAO)[number]['valor']

export const ALINHAMENTOS_VERTICAIS = [
  { valor: 'topo', rotulo: 'Topo' },
  { valor: 'centro', rotulo: 'Centro' },
  { valor: 'base', rotulo: 'Base' },
] as const
export type AlinhamentoVertical = (typeof ALINHAMENTOS_VERTICAIS)[number]['valor']

// Como os elementos da seção se organizam: um embaixo do outro, em duas colunas,
// com o título da seção ao lado do conteúdo, ou em vitrine (imagem de um lado, texto do outro).
export const DISPOSICOES_DA_SECAO = [
  { valor: 'empilhado', rotulo: 'Empilhado' },
  { valor: 'duas-colunas', rotulo: 'Duas colunas' },
  { valor: 'rotulo-e-conteudo', rotulo: 'Título ao lado' },
  { valor: 'vitrine', rotulo: 'Vitrine' },
  { valor: 'cinema', rotulo: 'Cinema imersivo' },
  { valor: 'a-direita', rotulo: 'Conteúdo à direita' },
] as const
export type DisposicaoDaSecao = (typeof DISPOSICOES_DA_SECAO)[number]['valor']

// Acabamento de uma seção já pronto no CSS (abertura com marca, vitrine de painéis...). Ausente = seção comum (ou o acabamento do modelo antigo, pelo identificador).
export const APRESENTACOES_DA_SECAO = [
  { valor: 'comum', rotulo: 'Comum', dica: 'Sem acabamento especial.' },
  { valor: 'abertura-de-portfolio', rotulo: 'Abertura de portfólio', dica: 'Tela cheia com apresentação profissional, título grande, resumo e links de contato.' },
  { valor: 'grade-de-competencias', rotulo: 'Grade de competências', dica: 'Organiza cartões de competências em uma grade numerada e responsiva.' },
  { valor: 'lista-de-projetos', rotulo: 'Lista de projetos', dica: 'Exibe projetos em linhas editoriais, com descrição, tecnologias e link.' },
  { valor: 'trajetoria-profissional', rotulo: 'Trajetória profissional', dica: 'Apresenta experiências em uma linha do tempo vertical.' },
  { valor: 'contato-de-portfolio', rotulo: 'Contato de portfólio', dica: 'Fechamento amplo com chamada, formas de contato e redes profissionais.' },
  { valor: 'abertura-com-marca', rotulo: 'Abertura com marca', dica: 'Tela cheia: marca grande ao centro, título e texto embaixo, faixa com o rótulo no pé. Use na primeira seção.' },
  { valor: 'vitrine-de-paineis', rotulo: 'Vitrine de painéis', dica: 'Título e texto lado a lado e, embaixo, painéis de produto alternando imagem e texto (use elementos do tipo Produto).' },
  { valor: 'titulo-e-lista-numerada', rotulo: 'Título e lista numerada', dica: 'Título e texto em duas colunas e uma faixa com os itens da lista numerados (01, 02...).' },
  { valor: 'fechamento-em-faixa', rotulo: 'Fechamento em faixa', dica: 'Título grande e botão em coluna única, com créditos nos cantos do pé da seção. Use na última seção.' },
  { valor: 'abertura-de-loja', rotulo: 'Abertura de loja', dica: 'Tela cheia com título grande à esquerda, frase curta e botão; o movimento do site aparece à direita.' },
] as const
export type ApresentacaoDaSecao = (typeof APRESENTACOES_DA_SECAO)[number]['valor']

// Estrutura do cabeçalho e do rodapé do site inteiro. Ausente = decide pelo que o site já tem (sites antigos continuam iguais).
export const ESTRUTURAS_DO_SITE = [
  { valor: 'padrao', rotulo: 'Padrão', dica: 'Cabeçalho e rodapé comuns, conforme as variantes escolhidas.' },
  { valor: 'portfolio-profissional', rotulo: 'Portfólio profissional', dica: 'Cabeçalho compacto com foto, função e navegação; seções editoriais e rodapé discreto.' },
  { valor: 'institucional-em-colunas', rotulo: 'Institucional em colunas', dica: 'Cabeçalho em colunas com o menu centralizado, o último item como chamada sublinhada e um filete embaixo. O rodapé padrão fica oculto: os créditos vão na seção de fechamento em faixa.' },
  { valor: 'loja-de-cardapio', rotulo: 'Loja de cardápio', dica: 'Marca em duas linhas, "Meu pedido" no menu e rodapé em grade com a marca, os atalhos, o WhatsApp da loja e o botão de pausar o movimento.' },
] as const
export type EstruturaDoSite = (typeof ESTRUTURAS_DO_SITE)[number]['valor']

export const VARIANTES_DO_RODAPE = [
  { valor: 'simples', rotulo: 'Simples' },
  { valor: 'colunas', rotulo: 'Colunas' },
  { valor: 'centralizado', rotulo: 'Centralizado' },
  { valor: 'navegacao', rotulo: 'Só navegação' },
] as const
export type VarianteDoRodape = (typeof VARIANTES_DO_RODAPE)[number]['valor']

// ---------- Tipografia ----------
export type EscalaDeTexto = 'pequena' | 'media' | 'grande'
export type CaixaDeTexto = 'normal' | 'maiusculas'
export const ESCALAS_DE_TEXTO: ReadonlyArray<{ valor: EscalaDeTexto; rotulo: string; fator: number }> = [
  { valor: 'pequena', rotulo: 'Pequena', fator: 0.9 },
  { valor: 'media', rotulo: 'Média', fator: 1 },
  { valor: 'grande', rotulo: 'Grande', fator: 1.14 },
]

// Fontes que já vêm instaladas nos aparelhos (sem licença nem download). A exceção é a Gótica: Pirata One, livre (OFL), vai junto com o site. As seis primeiras ficam em modelo-site.ts.
export const FONTES_EXTRAS = [
  { chave: 'palatino', rotulo: 'Palatino', css: '"Palatino Linotype", "Book Antiqua", Palatino, serif' },
  { chave: 'garamond', rotulo: 'Garamond', css: 'Garamond, "Baskerville", "Times New Roman", serif' },
  { chave: 'didot', rotulo: 'Didot (luxo)', css: 'Didot, "Bodoni MT", "Playfair Display", Georgia, serif' },
  { chave: 'helvetica', rotulo: 'Helvetica', css: '"Helvetica Neue", Helvetica, Arial, sans-serif' },
  { chave: 'humanista', rotulo: 'Humanista', css: 'Optima, Candara, "Segoe UI", sans-serif' },
  { chave: 'geometrica', rotulo: 'Geométrica', css: '"Century Gothic", Futura, "Avenir Next", Avenir, "Trebuchet MS", sans-serif' },
  { chave: 'impacto', rotulo: 'Impacto', css: 'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif' },
  { chave: 'slab', rotulo: 'Serifa grossa', css: 'Rockwell, "Roboto Slab", "Rockwell Nova", Georgia, serif' },
  { chave: 'verdana', rotulo: 'Verdana', css: 'Verdana, Geneva, Tahoma, sans-serif' },
  { chave: 'gotica', rotulo: 'Gótica (Pirata One)', css: '"Pirata One", Impact, "Arial Narrow Bold", sans-serif' },
  { chave: 'manuscrita', rotulo: 'Manuscrita', css: '"Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive' },
] as const
export type ChaveDeFonteExtra = (typeof FONTES_EXTRAS)[number]['chave']

// Cada par escolhe a fonte dos títulos e a dos textos de uma vez.
export const PARES_DE_FONTE: ReadonlyArray<{ chave: string; rotulo: string; titulos: string; texto: string }> = [
  { chave: 'luxo', rotulo: 'Luxo', titulos: 'didot', texto: 'garamond' },
  { chave: 'revista', rotulo: 'Revista', titulos: 'serif', texto: 'humanista' },
  { chave: 'livro', rotulo: 'Livro', titulos: 'palatino', texto: 'sans' },
  { chave: 'moderno', rotulo: 'Moderno', titulos: 'moderna', texto: 'moderna' },
  { chave: 'geometrico', rotulo: 'Geométrico', titulos: 'geometrica', texto: 'sans' },
  { chave: 'impacto', rotulo: 'Impacto', titulos: 'impacto', texto: 'helvetica' },
  { chave: 'amigavel', rotulo: 'Amigável', titulos: 'arredondada', texto: 'verdana' },
  { chave: 'tecnico', rotulo: 'Técnico', titulos: 'mono', texto: 'moderna' },
  { chave: 'elegante', rotulo: 'Elegante', titulos: 'garamond', texto: 'humanista' },
  { chave: 'artesanal', rotulo: 'Artesanal', titulos: 'slab', texto: 'palatino' },
  { chave: 'manuscrito', rotulo: 'Manuscrito', titulos: 'manuscrita', texto: 'sans' },
  { chave: 'corporativo', rotulo: 'Corporativo', titulos: 'helvetica', texto: 'helvetica' },
  { chave: 'compacto', rotulo: 'Compacto', titulos: 'condensada', texto: 'sans' },
  { chave: 'acolhedor', rotulo: 'Acolhedor', titulos: 'humanista', texto: 'serif' },
  { chave: 'classico', rotulo: 'Clássico', titulos: 'serif', texto: 'serif' },
  { chave: 'jornal', rotulo: 'Jornal', titulos: 'palatino', texto: 'garamond' },
  { chave: 'boutique', rotulo: 'Boutique', titulos: 'didot', texto: 'humanista' },
  { chave: 'startup', rotulo: 'Startup', titulos: 'geometrica', texto: 'moderna' },
  { chave: 'esportivo', rotulo: 'Esportivo', titulos: 'impacto', texto: 'condensada' },
  { chave: 'minimalista', rotulo: 'Minimalista', titulos: 'moderna', texto: 'sans' },
  { chave: 'divertido', rotulo: 'Divertido', titulos: 'arredondada', texto: 'arredondada' },
  { chave: 'artistico', rotulo: 'Artístico', titulos: 'manuscrita', texto: 'garamond' },
  { chave: 'industrial', rotulo: 'Industrial', titulos: 'condensada', texto: 'mono' },
  { chave: 'sofisticado', rotulo: 'Sofisticado', titulos: 'garamond', texto: 'geometrica' },
  { chave: 'natural', rotulo: 'Natural', titulos: 'humanista', texto: 'palatino' },
  { chave: 'tecnologia', rotulo: 'Tecnologia', titulos: 'geometrica', texto: 'mono' },
  { chave: 'gastronomia', rotulo: 'Gastronomia', titulos: 'slab', texto: 'humanista' },
  { chave: 'jovem', rotulo: 'Jovem', titulos: 'impacto', texto: 'arredondada' },
  { chave: 'sereno', rotulo: 'Sereno', titulos: 'garamond', texto: 'sans' },
  { chave: 'institucional', rotulo: 'Institucional', titulos: 'palatino', texto: 'helvetica' },
]

export function parDeFonte(chave: string) {
  return PARES_DE_FONTE.find((par) => par.chave === chave) ?? PARES_DE_FONTE[3]
}

// ---------- Cores ----------
export const PALETAS_EXTRAS: ReadonlyArray<{ chave: string; rotulo: string; clima: string; cores: PaletaDeCores }> = [
  { chave: 'oceano', rotulo: 'Oceano', clima: 'Fresco e sereno', cores: ['#0b4f6c', '#1a8fb4', '#f2b134', '#eef8fb', '#0a2c3a'] },
  { chave: 'por-do-sol', rotulo: 'Pôr do sol', clima: 'Quente e energético', cores: ['#b23a48', '#f26b3a', '#f9c74f', '#fff6ea', '#3a1c1f'] },
  { chave: 'lavanda', rotulo: 'Lavanda', clima: 'Suave e criativo', cores: ['#5b4b8a', '#9b86d1', '#f0a8c8', '#f7f4ff', '#2b2442'] },
  { chave: 'mono', rotulo: 'Monocromático', clima: 'Minimalista e direto', cores: ['#111111', '#555555', '#bdbdbd', '#fafafa', '#111111'] },
  { chave: 'cafe', rotulo: 'Café', clima: 'Aconchegante', cores: ['#4a2e22', '#8a5a3c', '#d9b98a', '#fbf4ea', '#2e1c14'] },
  { chave: 'pastel', rotulo: 'Pastel', clima: 'Doce e leve', cores: ['#7a6ff0', '#f48fb1', '#ffd166', '#fff8fb', '#3b3552'] },
  { chave: 'floresta', rotulo: 'Floresta', clima: 'Natural e sóbrio', cores: ['#1f4d3a', '#3f7d5c', '#c9a227', '#f1f6ef', '#14281f'] },
  { chave: 'vinho', rotulo: 'Vinho', clima: 'Elegante e intenso', cores: ['#6d1f3a', '#a63d5f', '#d4a373', '#fbf3f1', '#2d1018'] },
  { chave: 'areia', rotulo: 'Areia', clima: 'Terroso e quente', cores: ['#8c6a43', '#c9a36a', '#6b8f71', '#f8f1e6', '#3a2d1d'] },
  { chave: 'quartzo', rotulo: 'Quartzo', clima: 'Romântico', cores: ['#c2536b', '#e8a0b0', '#9fc5c9', '#fff3f5', '#47232d'] },
  { chave: 'azul-royal', rotulo: 'Azul royal', clima: 'Confiável e vibrante', cores: ['#1d3a8a', '#3b6fd8', '#fbbf24', '#f3f6ff', '#10204f'] },
  { chave: 'laranja', rotulo: 'Laranja', clima: 'Alegre e comercial', cores: ['#e8590c', '#ff922b', '#1c7ed6', '#fff4e6', '#3d1a05'] },
  { chave: 'menta', rotulo: 'Menta', clima: 'Fresco e saudável', cores: ['#117a65', '#48c9b0', '#f5b041', '#effaf6', '#0b3d33'] },
  { chave: 'grafite-amarelo', rotulo: 'Grafite e amarelo', clima: 'Industrial e direto', cores: ['#23272f', '#4b5563', '#facc15', '#f7f7f2', '#14161a'] },
  { chave: 'terracota', rotulo: 'Terracota', clima: 'Artesanal e acolhedor', cores: ['#b4532a', '#d98a5f', '#5f7a61', '#fbf1ea', '#3b1f12'] },
  { chave: 'noturno', rotulo: 'Noturno', clima: 'Escuro e tecnológico', cores: ['#8cb7ff', '#3868ec', '#f2b134', '#0b1220', '#e7eefc'] },
  { chave: 'neon', rotulo: 'Neon', clima: 'Escuro e vibrante', cores: ['#b388ff', '#00d4ff', '#ff2fb3', '#0e0b1f', '#f3eeff'] },
  { chave: 'carvao', rotulo: 'Carvão', clima: 'Escuro e sofisticado', cores: ['#e8c07d', '#b08d57', '#7a9e9f', '#161513', '#f1ece4'] },
]

function lerHex(cor: string) {
  const bruto = /^#[0-9a-f]{6}$/i.test(cor) ? cor : '#000000'
  return [1, 3, 5].map((i) => parseInt(bruto.slice(i, i + 2), 16))
}

export function misturarCores(corA: string, corB: string, parteDeB: number) {
  const [a, b] = [lerHex(corA), lerHex(corB)]
  return `#${a.map((v, i) => Math.round(v * (1 - parteDeB) + b[i] * parteDeB).toString(16).padStart(2, '0')).join('')}`
}

// 0 (preto) a 1 (branco), pela luminância relativa.
export function luminancia(cor: string) {
  const [r, g, b] = lerHex(cor).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function hexParaHsl(cor: string): [number, number, number] {
  const [r, g, b] = lerHex(cor).map((v) => v / 255)
  const maior = Math.max(r, g, b)
  const menor = Math.min(r, g, b)
  const l = (maior + menor) / 2
  const d = maior - menor
  if (d === 0) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  let h = maior === r ? ((g - b) / d) % 6 : maior === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  return [h, s, l]
}

function hslParaHex(h: number, s: number, l: number) {
  const hh = ((h % 360) + 360) % 360
  const ss = Math.max(0, Math.min(1, s))
  const ll = Math.max(0, Math.min(1, l))
  const c = (1 - Math.abs(2 * ll - 1)) * ss
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1))
  const m = ll - c / 2
  const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x]
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`
}

export type HarmoniaDeCores = 'analogas' | 'complementar' | 'triade' | 'monocromatica'
export const HARMONIAS: ReadonlyArray<{ valor: HarmoniaDeCores; rotulo: string }> = [
  { valor: 'analogas', rotulo: 'Análogas' },
  { valor: 'complementar', rotulo: 'Complementar' },
  { valor: 'triade', rotulo: 'Tríade' },
  { valor: 'monocromatica', rotulo: 'Monocromática' },
]

// Gera uma paleta de cinco cores a partir de uma cor escolhida pela pessoa.
export function paletaDeCor(base: string, harmonia: HarmoniaDeCores): PaletaDeCores {
  const [h, s0, l0] = hexParaHsl(base)
  const s = Math.max(0.35, s0)
  const l = Math.min(0.5, Math.max(0.22, l0))
  const principal = hslParaHex(h, s, l)
  const [secundaria, destaque] = harmonia === 'analogas'
    ? [hslParaHex(h + 30, s, l + 0.08), hslParaHex(h - 30, s, l + 0.14)]
    : harmonia === 'complementar'
      ? [hslParaHex(h, s, l + 0.14), hslParaHex(h + 180, Math.max(s, 0.55), 0.5)]
      : harmonia === 'triade'
        ? [hslParaHex(h + 120, s, l + 0.05), hslParaHex(h + 240, s, l + 0.1)]
        : [hslParaHex(h, s * 0.8, l + 0.16), hslParaHex(h, s * 0.6, l + 0.34)]
  return [principal, secundaria, destaque, hslParaHex(h, s * 0.45, 0.96), hslParaHex(h, s * 0.55, 0.13)]
}

export function ehPaletaEscura(paleta: PaletaDeCores) {
  return luminancia(paleta[3]) < 0.2
}

// ---------- Estilos iniciais: 3 pontos de partida por tipo ----------
type ReceitaDeEstilo = Partial<Pick<AparenciaDoSite,
  'composicao' | 'tipoDeFundo' | 'varianteDoHero' | 'varianteDoCabecalho' | 'estiloDosCards'
  | 'estiloDosBotoes' | 'divisorDeSecao' | 'varianteDoRodape'>> & {
  par: string
  // Chave de uma paleta (PALETAS_SUGERIDAS + PALETAS_EXTRAS).
  paleta: string
}

export interface EstiloInicial extends ReceitaDeEstilo {
  chave: string
  rotulo: string
  descricao: string
}

export const ESTILOS_INICIAIS: Record<Exclude<TipoDeSite, 'branco'>, ReadonlyArray<EstiloInicial>> = {
  portfolio: [
    { chave: 'editorial', rotulo: 'Editorial', descricao: 'Tipografia grande e muito respiro', par: 'luxo', paleta: 'portfolio', composicao: 'editorial', varianteDoHero: 'editorial', varianteDoCabecalho: 'solido', estiloDosCards: 'plano', estiloDosBotoes: 'sublinhado', divisorDeSecao: 'reto', varianteDoRodape: 'simples' },
    { chave: 'vitrine', rotulo: 'Vitrine criativa', descricao: 'Projetos em grade, cores vivas', par: 'geometrico', paleta: 'lavanda', composicao: 'grade', tipoDeFundo: 'mesh', varianteDoHero: 'centralizado', varianteDoCabecalho: 'centralizado', estiloDosCards: 'sombra', estiloDosBotoes: 'pilula', divisorDeSecao: 'onda', varianteDoRodape: 'centralizado' },
    { chave: 'escuro', rotulo: 'Escuro profissional', descricao: 'Tema escuro, direto ao ponto', par: 'tecnico', paleta: 'noturno', composicao: 'minimalista', tipoDeFundo: 'grade', varianteDoHero: 'minimalista', varianteDoCabecalho: 'minimo', estiloDosCards: 'contornado', estiloDosBotoes: 'gradiente', divisorDeSecao: 'reto', varianteDoRodape: 'simples' },
  ],
  produto: [
    { chave: 'lancamento', rotulo: 'Lançamento', descricao: 'Hero de tela cheia e botão em destaque', par: 'moderno', paleta: 'quartzo', composicao: 'centralizada', varianteDoHero: 'fundo-cheio', varianteDoCabecalho: 'transparente', estiloDosCards: 'sombra', estiloDosBotoes: 'pilula', divisorDeSecao: 'curva', varianteDoRodape: 'centralizado' },
    { chave: 'clean', rotulo: 'Clean', descricao: 'Branco, linhas finas, produto em foco', par: 'geometrico', paleta: 'mono', composicao: 'minimalista', varianteDoHero: 'cartao', varianteDoCabecalho: 'solido', estiloDosCards: 'borda', estiloDosBotoes: 'cheio', divisorDeSecao: 'reto', varianteDoRodape: 'simples' },
    { chave: 'vibrante', rotulo: 'Vibrante', descricao: 'Cores doces e fundo aurora', par: 'amigavel', paleta: 'pastel', composicao: 'panoramica', tipoDeFundo: 'aurora', varianteDoHero: 'dividido', varianteDoCabecalho: 'solido', estiloDosCards: 'plano', estiloDosBotoes: 'gradiente', divisorDeSecao: 'onda', varianteDoRodape: 'colunas' },
  ],
  cardapio: [
    { chave: 'tropical', rotulo: 'Tropical', descricao: 'Fundo radial, botões em pílula', par: 'amigavel', paleta: 'acai', composicao: 'centralizada', varianteDoHero: 'centralizado', varianteDoCabecalho: 'centralizado', estiloDosCards: 'sombra', estiloDosBotoes: 'pilula', divisorDeSecao: 'onda', varianteDoRodape: 'centralizado' },
    { chave: 'rustico', rotulo: 'Rústico acolhedor', descricao: 'Papel, serifas e tons de terra', par: 'artesanal', paleta: 'restaurante', composicao: 'editorial', tipoDeFundo: 'papel', varianteDoHero: 'editorial', varianteDoCabecalho: 'solido', estiloDosCards: 'borda', estiloDosBotoes: 'quadrado', divisorDeSecao: 'curva', varianteDoRodape: 'simples' },
    { chave: 'urbano', rotulo: 'Urbano moderno', descricao: 'Impacto, granulado e contraste', par: 'impacto', paleta: 'grafite-amarelo', composicao: 'panoramica', tipoDeFundo: 'granulado', varianteDoHero: 'fundo-cheio', varianteDoCabecalho: 'transparente', estiloDosCards: 'contornado', estiloDosBotoes: 'cheio', divisorDeSecao: 'diagonal', varianteDoRodape: 'colunas' },
  ],
  loja: [
    { chave: 'boutique', rotulo: 'Boutique', descricao: 'Fotos grandes, luxo discreto', par: 'luxo', paleta: 'moda', composicao: 'panoramica', varianteDoHero: 'fundo-cheio', varianteDoCabecalho: 'transparente', estiloDosCards: 'plano', estiloDosBotoes: 'contorno', divisorDeSecao: 'reto', varianteDoRodape: 'colunas' },
    { chave: 'colorida', rotulo: 'Colorida', descricao: 'Vitrine animada e pontos de cor', par: 'amigavel', paleta: 'laranja', composicao: 'grade', tipoDeFundo: 'pontos', varianteDoHero: 'centralizado', varianteDoCabecalho: 'centralizado', estiloDosCards: 'sombra', estiloDosBotoes: 'pilula', divisorDeSecao: 'onda', varianteDoRodape: 'centralizado' },
    { chave: 'minimal', rotulo: 'Minimal', descricao: 'Poucas cores, catálogo limpo', par: 'corporativo', paleta: 'mono', composicao: 'minimalista', varianteDoHero: 'minimalista', varianteDoCabecalho: 'minimo', estiloDosCards: 'borda', estiloDosBotoes: 'sublinhado', divisorDeSecao: 'reto', varianteDoRodape: 'simples' },
  ],
  software: [
    { chave: 'saas', rotulo: 'SaaS', descricao: 'Hero dividido, vidro e gradiente', par: 'moderno', paleta: 'software', composicao: 'dividida', tipoDeFundo: 'degrade-radial', varianteDoHero: 'dividido', varianteDoCabecalho: 'solido', estiloDosCards: 'vidro', estiloDosBotoes: 'gradiente', divisorDeSecao: 'diagonal', varianteDoRodape: 'colunas' },
    { chave: 'dark', rotulo: 'Dark aurora', descricao: 'Tema escuro com aurora', par: 'tecnico', paleta: 'neon', composicao: 'centralizada', tipoDeFundo: 'aurora', varianteDoHero: 'centralizado', varianteDoCabecalho: 'transparente', estiloDosCards: 'vidro', estiloDosBotoes: 'gradiente', divisorDeSecao: 'curva', varianteDoRodape: 'simples' },
    { chave: 'documentacao', rotulo: 'Documentação', descricao: 'Menu lateral e grade técnica', par: 'corporativo', paleta: 'azul-royal', composicao: 'dividida', tipoDeFundo: 'grade', varianteDoHero: 'minimalista', varianteDoCabecalho: 'lateral', estiloDosCards: 'borda', estiloDosBotoes: 'quadrado', divisorDeSecao: 'reto', varianteDoRodape: 'simples' },
  ],
  apresentacao: [
    { chave: 'palco', rotulo: 'Palco', descricao: 'Faixas de tela cheia e diagonais', par: 'impacto', paleta: 'por-do-sol', composicao: 'panoramica', varianteDoHero: 'fundo-cheio', varianteDoCabecalho: 'minimo', estiloDosCards: 'sombra', estiloDosBotoes: 'pilula', divisorDeSecao: 'diagonal', varianteDoRodape: 'simples' },
    { chave: 'editorial', rotulo: 'Editorial', descricao: 'Narrativa em texto grande', par: 'revista', paleta: 'portfolio', composicao: 'editorial', varianteDoHero: 'editorial', varianteDoCabecalho: 'solido', estiloDosCards: 'plano', estiloDosBotoes: 'sublinhado', divisorDeSecao: 'reto', varianteDoRodape: 'centralizado' },
    { chave: 'criativa', rotulo: 'Criativa', descricao: 'Malha de cores e cartão flutuante', par: 'manuscrito', paleta: 'lavanda', composicao: 'grade', tipoDeFundo: 'mesh', varianteDoHero: 'cartao', varianteDoCabecalho: 'centralizado', estiloDosCards: 'vidro', estiloDosBotoes: 'gradiente', divisorDeSecao: 'onda', varianteDoRodape: 'centralizado' },
  ],
  projeto: [
    { chave: 'tecnico', rotulo: 'Técnico', descricao: 'Mono, contornos e rodapé em colunas', par: 'tecnico', paleta: 'natureza', composicao: 'minimalista', varianteDoHero: 'minimalista', varianteDoCabecalho: 'solido', estiloDosCards: 'contornado', estiloDosBotoes: 'quadrado', divisorDeSecao: 'reto', varianteDoRodape: 'colunas' },
    { chave: 'open-source', rotulo: 'Open source', descricao: 'Menu lateral, pontos e floresta', par: 'moderno', paleta: 'floresta', composicao: 'dividida', tipoDeFundo: 'pontos', varianteDoHero: 'dividido', varianteDoCabecalho: 'lateral', estiloDosCards: 'borda', estiloDosBotoes: 'cheio', divisorDeSecao: 'reto', varianteDoRodape: 'simples' },
    { chave: 'pesquisa', rotulo: 'Pesquisa', descricao: 'Papel, serifas e texto longo', par: 'livro', paleta: 'oceano', composicao: 'editorial', tipoDeFundo: 'papel', varianteDoHero: 'editorial', varianteDoCabecalho: 'solido', estiloDosCards: 'plano', estiloDosBotoes: 'sublinhado', divisorDeSecao: 'reto', varianteDoRodape: 'simples' },
  ],
  servicos: [
    { chave: 'confianca', rotulo: 'Confiança', descricao: 'Sólido, curvas e tom fresco', par: 'corporativo', paleta: 'menta', composicao: 'dividida', varianteDoHero: 'dividido', varianteDoCabecalho: 'solido', estiloDosCards: 'sombra', estiloDosBotoes: 'cheio', divisorDeSecao: 'curva', varianteDoRodape: 'colunas' },
    { chave: 'bem-estar', rotulo: 'Bem-estar', descricao: 'Aurora suave e serifa elegante', par: 'elegante', paleta: 'beleza', composicao: 'centralizada', tipoDeFundo: 'aurora', varianteDoHero: 'centralizado', varianteDoCabecalho: 'centralizado', estiloDosCards: 'vidro', estiloDosBotoes: 'pilula', divisorDeSecao: 'onda', varianteDoRodape: 'centralizado' },
    { chave: 'tecnico', rotulo: 'Técnico', descricao: 'Faixas de tela cheia e diagonais', par: 'impacto', paleta: 'azul-royal', composicao: 'panoramica', varianteDoHero: 'fundo-cheio', varianteDoCabecalho: 'transparente', estiloDosCards: 'borda', estiloDosBotoes: 'quadrado', divisorDeSecao: 'diagonal', varianteDoRodape: 'colunas' },
  ],
  institucional: [
    { chave: 'corporativo', rotulo: 'Corporativo', descricao: 'Sóbrio, cartão flutuante e colunas', par: 'corporativo', paleta: 'institucional', composicao: 'minimalista', varianteDoHero: 'cartao', varianteDoCabecalho: 'solido', estiloDosCards: 'borda', estiloDosBotoes: 'cheio', divisorDeSecao: 'reto', varianteDoRodape: 'colunas' },
    { chave: 'moderno', rotulo: 'Moderno', descricao: 'Malha de cor e botões em pílula', par: 'moderno', paleta: 'oceano', composicao: 'dividida', tipoDeFundo: 'mesh', varianteDoHero: 'dividido', varianteDoCabecalho: 'solido', estiloDosCards: 'sombra', estiloDosBotoes: 'pilula', divisorDeSecao: 'onda', varianteDoRodape: 'colunas' },
    { chave: 'tradicional', rotulo: 'Tradicional', descricao: 'Serifas, tons de terra, cabeçalho centrado', par: 'classico', paleta: 'areia', composicao: 'editorial', varianteDoHero: 'editorial', varianteDoCabecalho: 'centralizado', estiloDosCards: 'plano', estiloDosBotoes: 'cheio', divisorDeSecao: 'reto', varianteDoRodape: 'centralizado' },
  ],
}
