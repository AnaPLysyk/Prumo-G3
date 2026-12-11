import {normalizarCena3D,type ConfigCena3D} from '../../compartilhado/recursos-3d/cena-3d'
import {ITENS_PADRAO_DO_PROTOTIPO,LINK_DO_PROTOTIPO_DO_GUNZEL} from '../componentes/incorporar/configuracao-do-prototipo'
import {
  ESTILOS_INICIAIS,
  FONTES_EXTRAS,
  PALETAS_EXTRAS,
  ehPaletaEscura,
  luminancia,
  misturarCores,
  parDeFonte,
  type AlinhamentoVertical,
  type AlturaDaSecao,
  type ApresentacaoDaSecao,
  type CaixaDeTexto,
  type ContornosDoSite,
  type DirecaoDeRolagem,
  type DisposicaoDaSecao,
  type DivisorDeSecao,
  type EscalaDeTexto,
  type EstiloDosBotoes,
  type EstiloDosCards,
  type EstiloInicial,
  type EstruturaDoSite,
  type LarguraDaPagina,
  type PaletaDeCores,
  type VarianteDoCabecalho,
  type VarianteDoHero,
  type VarianteDoRodape,
} from './opcoes-de-design'
import type { ConfigDeFragmentos } from '../../compartilhado/recursos-3d/fragmentos-metalicos'
import type { ConfigDaMarca } from '../../compartilhado/visual/marca-fragmentavel'
import { configDoFluxoPadrao, type ConfigDoFluxo } from '../componentes/efeitos-visuais/movimento-continuo-do-site'
import { cardapioVazio, type ConfigDoCardapio, type ConfigDoWhatsapp } from '../componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'

export const TIPOS_DE_SITE = [
  'portfolio',
  'produto',
  'cardapio',
  'loja',
  'software',
  'apresentacao',
  'projeto',
  'servicos',
  'institucional',
  'branco',
] as const

export type TipoDeSite = (typeof TIPOS_DE_SITE)[number]

export const TIPOS_DE_COMPONENTE = [
  'titulo',
  'texto',
  'imagem',
  'gif',
  'video',
  'botao',
  'link',
  'icone',
  'forma',
  'cartao',
  'container',
  'colunas',
  'grade',
  'galeria',
  'carrossel',
  'tabela',
  'grafico',
  'lista',
  'divisor',
  'formulario',
  'produto',
  'preco',
  'catalogo',
  'projeto',
  'experiencia',
  'linha-do-tempo',
  'contato',
  'depoimento',
  'equipe',
  'mapa',
  'cta-fixo',
  'planos',
  'faq',
  'indicadores',
  'marca-animada',
  'cardapio',
  'whatsapp',
  'fluxo',
  'missoes',
  'cena-3d',
  'incorporar',
  'qr',
] as const

export type TipoDeComponente = (typeof TIPOS_DE_COMPONENTE)[number]
export type TipoDeFundo =
  | 'solido' | 'degrade' | 'degrade-radial' | 'imagem' | 'gif' | 'video'
  | 'textura' | 'padrao' | 'estrelas' | 'animado'
  | 'malha' | 'pontos' | 'grade' | 'ondas' | 'papel' | 'granulado' | 'aurora' | 'mesh' | 'fluido'
export type IntensidadeDaSombra = 'nenhuma' | 'suave' | 'forte'
export type Composicao = 'editorial' | 'centralizada' | 'dividida' | 'panoramica' | 'minimalista' | 'grade'
export type FormatoDeLista = 'grade' | 'lista' | 'destaque' | 'carrossel' | 'bento' | 'quebra-cabeca' | 'retrato' | 'abas'
export type AnimacaoDeEntrada = 'nenhuma' | 'suave' | 'deslizar' | 'zoom' | 'esquerda' | 'direita' | 'perspectiva'
export type EfeitoAoPassar = 'nenhum' | 'elevar' | 'ampliar' | 'brilho'
export type ChaveDeFonte = 'sans' | 'serif' | 'arredondada' | 'moderna' | 'condensada' | 'mono' | (typeof FONTES_EXTRAS)[number]['chave']
export type { ConfigDeFragmentos }
export type { AlinhamentoVertical, AlturaDaSecao, ApresentacaoDaSecao, EstruturaDoSite, CaixaDeTexto, ContornosDoSite, DirecaoDeRolagem, DisposicaoDaSecao, LarguraDaPagina, DivisorDeSecao, EscalaDeTexto, EstiloDosBotoes, EstiloDosCards, VarianteDoCabecalho, VarianteDoHero, VarianteDoRodape }

// Só fontes já instaladas nos aparelhos: nada de licença nem de download externo.
export const FONTES_DO_SITE: ReadonlyArray<{ chave: ChaveDeFonte; rotulo: string; css: string }> = [
  { chave: 'sans', rotulo: 'Sem serifa', css: 'Inter, "Segoe UI", Arial, sans-serif' },
  { chave: 'serif', rotulo: 'Serifada elegante', css: 'Georgia, "Times New Roman", serif' },
  { chave: 'arredondada', rotulo: 'Arredondada', css: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif' },
  { chave: 'moderna', rotulo: 'Moderna', css: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { chave: 'condensada', rotulo: 'Condensada', css: '"Arial Narrow", "Roboto Condensed", Arial, sans-serif' },
  { chave: 'mono', rotulo: 'Monoespaçada', css: 'ui-monospace, "Cascadia Code", Consolas, monospace' },
  ...FONTES_EXTRAS,
]

// Valores antigos ('Inter, Arial, sans-serif', 'serif') continuam válidos.
export function chaveDeFonte(valor: unknown): ChaveDeFonte {
  if (typeof valor !== 'string') return 'sans'
  const achada = FONTES_DO_SITE.find((fonte) => fonte.chave === valor)
  if (achada) return achada.chave
  return 'sans'
}

export function familiaDaFonte(valor: unknown) {
  const chave = chaveDeFonte(valor)
  return FONTES_DO_SITE.find((fonte) => fonte.chave === chave)!.css
}

// Cinco cores: principal, secundária, destaque, fundo claro e texto escuro.
export type Paleta = PaletaDeCores

export const PALETAS_SUGERIDAS: ReadonlyArray<{ chave: string; rotulo: string; clima: string; cores: Paleta }> = [
  { chave: 'acai', rotulo: 'Açaí e sorvetes', clima: 'Tropical e vibrante', cores: ['#512476', '#8b44b6', '#9bc34d', '#fff4df', '#302238'] },
  { chave: 'portfolio', rotulo: 'Portfólio profissional', clima: 'Editorial e elegante', cores: ['#222222', '#8b8174', '#c9b9a4', '#f4f0e8', '#222222'] },
  { chave: 'software', rotulo: 'Software', clima: 'Moderno e tecnológico', cores: ['#15264b', '#3868ec', '#8cb7ff', '#edf3ff', '#15264b'] },
  { chave: 'restaurante', rotulo: 'Restaurante', clima: 'Gastronômico e acolhedor', cores: ['#753c2e', '#bc824d', '#55634a', '#fff9ef', '#3b2a22'] },
  { chave: 'moda', rotulo: 'Moda', clima: 'Minimalista e sofisticado', cores: ['#181818', '#77736c', '#c3b5a3', '#f1ece5', '#181818'] },
  { chave: 'beleza', rotulo: 'Beleza', clima: 'Suave e contemporâneo', cores: ['#835566', '#cf97a3', '#e8c8c5', '#fff4ef', '#4a2f3a'] },
  { chave: 'institucional', rotulo: 'Institucional', clima: 'Sóbrio e confiável', cores: ['#1f4e5f', '#3e7180', '#c89b3c', '#f4f7f7', '#1d2b30'] },
  { chave: 'natureza', rotulo: 'Natureza e projetos', clima: 'Calmo e orgânico', cores: ['#2f5d46', '#4f7c63', '#d9a441', '#f3f7f1', '#233328'] },
  ...PALETAS_EXTRAS,
]

export const ESCALAS_DE_TEXTO_FATOR: Record<EscalaDeTexto, number> = { pequena: 0.9, media: 1, grande: 1.14 }

export type CampoDeAparencia = keyof AparenciaDoSite

export interface AparenciaDoSite {
  tipoDeFundo: TipoDeFundo
  corDeFundo: string
  imagemDeFundo: string
  posicaoDoFundo: 'centro' | 'topo' | 'base'
  ajusteDoFundo: 'cobrir' | 'conter'
  corSobreposta: string
  opacidadeSobreposta: number
  corDoTexto: string
  corDosTitulos: string
  corDeDestaque: string
  corDoBotao: string
  corDoLink: string
  corDaBorda: string
  corDoCard: string
  sombra: IntensidadeDaSombra
  inicioDoDegrade: string
  fimDoDegrade: string
  anguloDoDegrade: number
  // 'degrade' pinta a camada colorida em degradê, indo de corSobreposta até corFinalDaSobreposicao.
  sobreposicao: 'uniforme' | 'degrade'
  corFinalDaSobreposicao: string
  composicao: Composicao
  fonte: string
  fonteDosTitulos: string
  larguraMaxima: number
  espacamento: number
  colunasCelular: number
  colunasTablet: number
  colunasComputador: number
  raioDaBorda: number
  cursorDoSite?: 'padrao'|'mira'|'precisao'|'circular'|'diamante'
  efeitoDoCursor?: 'nenhum'|'rastro'|'elastico'
  movimento: 'nenhum' | 'suave'
  // Dinamismo (todos opcionais; ausente = padrão de dinamismoPadrao()).
  animacaoDeEntrada?: AnimacaoDeEntrada
  efeitoAoPassar?: EfeitoAoPassar
  flutuacao?: boolean
  paralaxe?: boolean
  duracaoDaAnimacao?: number // 200 a 1500 ms
  intensidadeDoMovimento?: number // 0 a 100
  // Fundos em padrão (malha, pontos, grade...): cor do desenho e escala em %.
  corDoPadrao?: string
  escalaDoFundo?: number // 40 a 300
  // Tipografia (todos opcionais; ausente = aparência de antes).
  escalaDeTexto?: EscalaDeTexto
  pesoDosTitulos?: number // 300 a 900
  pesoDoTexto?: number // 300 a 700
  espacoEntreLetras?: number // -5 a 15 (centésimos de em), só nos títulos
  alturaDaLinha?: number // 110 a 220 (centésimos)
  caixaDosTitulos?: CaixaDeTexto
  caixaDoTexto?: CaixaDeTexto
  // Títulos em itálico (ausente = normais).
  titulosEmItalico?: boolean
  // Variações de blocos (ausente = aparência de antes).
  varianteDoHero?: VarianteDoHero
  varianteDoCabecalho?: VarianteDoCabecalho
  estiloDosCards?: EstiloDosCards
  estiloDosBotoes?: EstiloDosBotoes
  divisorDeSecao?: DivisorDeSecao
  varianteDoRodape?: VarianteDoRodape
  // Fragmentos metálicos animados no fundo do site inteiro (ausente = desligado).
  fragmentos?: Partial<ConfigDeFragmentos>
  // Como a página ocupa a tela, para onde rola e o quanto aparecem linhas e bordas (ausente = como antes).
  larguraDaPagina?: LarguraDaPagina
  direcaoDeRolagem?: DirecaoDeRolagem
  contornos?: ContornosDoSite
  // Fundo único: sem a faixa levemente diferente que alterna entre as seções.
  fundoUniforme?: boolean
  // Tipografia editorial: títulos grandes e justos, rótulos em caixa-alta espaçada, cabeçalho e rodapé em linhas finas.
  estiloEditorial?: boolean
  // Cabeçalho e rodapé do site inteiro (ausente = pelo que o site já tem: sites antigos do G3 e do Açaí seguem iguais).
  estruturaDoSite?: EstruturaDoSite
}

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
  sombra?: IntensidadeDaSombra
  espacamento?: number
  opacidade?: number
  camada?: number
  animacaoDeEntrada?: AnimacaoDeEntrada
  efeitoAoPassar?: EfeitoAoPassar
  // Variações que a seção pode sobrescrever.
  varianteDoHero?: VarianteDoHero
  estiloDosCards?: EstiloDosCards
  estiloDosBotoes?: EstiloDosBotoes
  divisorDeSecao?: DivisorDeSecao
  // Posição e tamanho livres do elemento (ignorados no celular, onde tudo empilha).
  posicaoLivre?: boolean
  deslocamentoX?: number // -800 a 800 px
  deslocamentoY?: number // -800 a 800 px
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
  larguraPercentual?: number // 10 a 100 (% da linha)
  altura?: number // 0 a 900 px; 0 = automática
  // Opções por elemento.
  alinhamento?: 'esquerda' | 'centro' | 'direita'
  tamanhoDoTexto?: number // 50 a 250 (% do tamanho normal)
  filtroDaImagem?: 'nenhum' | 'cinza' | 'sepia' | 'desfoque'
  proporcaoDaImagem?: 'auto' | '1/1' | '4/3' | '16/9' | '3/4'
  focoImagemX?: number
  focoImagemY?: number
  zoomImagem?: number
  rotacaoImagem?: number
  ajusteImagem?: 'cover' | 'contain'
  textoEmDegrade?: boolean
  // Fundo próprio da seção (mesmos tipos do site; ausente = herda o fundo do site).
  tipoDeFundo?: TipoDeFundo
  imagemDeFundo?: string
  inicioDoDegrade?: string
  fimDoDegrade?: string
  corSobreposta?: string
  opacidadeSobreposta?: number
  posicaoDoFundo?: 'centro' | 'topo' | 'base'
  ajusteDoFundo?: 'cobrir' | 'conter'
  // Fragmentos metálicos só nesta seção.
  fragmentos?: Partial<ConfigDeFragmentos>
  // Altura e organização da seção (ausente = automática e empilhada).
  alturaDaSecao?: AlturaDaSecao
  alinhamentoVertical?: AlinhamentoVertical
  disposicao?: DisposicaoDaSecao
  // Faixa fina no pé da seção de tela cheia, com este texto à esquerda (e os controles da marca à direita).
  barraInferior?: string
  // Acabamento pronto da seção (ausente = comum). Os rótulos e alturas abaixo alimentam esses acabamentos.
  apresentacao?: ApresentacaoDaSecao
  // Rótulo numerado no lugar do título da seção, ex.: "01 / A EMPRESA" (o título continua alimentando o menu).
  rotuloNumerado?: string
  // Rótulo pequeno acima do título da abertura com marca.
  rotuloSuperior?: string
  // Textos nos dois cantos do pé do fechamento em faixa.
  faixaEsquerda?: string
  faixaDireita?: string
  // Altura mínima da seção em pixels, no computador e no celular (ausente ou 0 = automática).
  alturaMinima?: number
  alturaMinimaNoCelular?: number
  // Só em título: a última linha ganha a cor de destaque, as anteriores ficam cada uma na sua linha.
  destacarUltimaLinha?: boolean
}

export interface ComponenteDoSite {
  vinculo?: string
  grupoEdicao?: string
  bloqueadoEdicao?: boolean
  colecaoId?: string
  cena3d?: Partial<ConfigCena3D>
  id: string
  tipo: TipoDeComponente
  titulo: string
  texto: string
  link: string
  midia: string
  itens: string[]
  preco: string
  // Cargo, função, endereço ou horários, conforme o tipo (depoimento, equipe, mapa).
  agendamento?: import('../componentes/agendamento/agendamento').ConfigAgendamento
  subtitulo?: string
  // Nota de 1 a 5 (depoimento).
  nota?: number
  // Texto alternativo da imagem; "decorativa" diz ao leitor de tela para ignorá-la.
  alt?: string
  decorativa?: boolean
  // Texto de modelo ainda não editado: o editor avisa antes de publicar e o site público não o mostra.
  exemplo?: boolean
  formato?: FormatoDeLista
  estilo?: EstiloDoSite
  // Só para 'marca-animada': como o logotipo se fragmenta e reage ao cursor.
  marca?: Partial<ConfigDaMarca>
  // Só para 'cardapio': categorias, produtos e complementos que o visitante escolhe para montar o pedido.
  cardapio?: ConfigDoCardapio
  // Só para 'whatsapp': destinatário e o que entra na mensagem. O número só pode ser mudado no editor.
  whatsapp?: ConfigDoWhatsapp
  // Só para 'fluxo': cascata contínua ou mídia animada que atravessa o site inteiro.
  fluxo?: Partial<ConfigDoFluxo>
  // Só para 'tabela' com formato 'abas': dados das abas (título e itens de cada aba).
  abas?: Array<{ titulo: string; itens: string[] }>
  // Só para cartao, container, colunas e grade: elementos desenhados DENTRO deste. Ausente = sem filhos.
  filhos?: ComponenteDoSite[]
}

// ---------- Elementos dentro de elementos ----------
// Mesmos limites do servidor (backend/sites-gerados/publicacao/servico-usuario.ts): mudar um exige mudar o outro.
export const TIPOS_QUE_ACEITAM_FILHOS: ReadonlySet<TipoDeComponente> = new Set(['cartao', 'container', 'colunas', 'grade'])
export const LIMITE_DE_NIVEIS_DE_ELEMENTOS = 3
export const LIMITE_DE_FILHOS_POR_ELEMENTO = 50
export const LIMITE_DE_ELEMENTOS_POR_PAGINA = 300

// Todos os elementos na ordem em que aparecem na página: cada um vem antes dos seus filhos.
// Sem incluirExemplos, elemento de exemplo some junto com o que há dentro dele (como no site publicado).
export function todosOsComponentes(lista: ComponenteDoSite[], incluirExemplos = true): ComponenteDoSite[] {
  return lista.flatMap((componente) => incluirExemplos || !componente.exemplo
    ? [componente, ...todosOsComponentes(componente.filhos ?? [], incluirExemplos)]
    : [])
}

// Procura o elemento pelo id em qualquer nível.
export function buscarComponente(lista: ComponenteDoSite[], id: string): ComponenteDoSite | undefined {
  for (const componente of lista) {
    if (componente.id === id) return componente
    const dentro = buscarComponente(componente.filhos ?? [], id)
    if (dentro) return dentro
  }
  return undefined
}

// Caminho do elemento da seção até o procurado (o último é ele mesmo); vazio se o id não existe.
export function caminhoDoComponente(lista: ComponenteDoSite[], id: string): ComponenteDoSite[] {
  for (const componente of lista) {
    if (componente.id === id) return [componente]
    const dentro = caminhoDoComponente(componente.filhos ?? [], id)
    if (dentro.length) return [componente, ...dentro]
  }
  return []
}

// Quantos níveis de elementos existem a partir deste (1 = não tem filhos).
export function niveisDoComponente(componente: ComponenteDoSite): number {
  return 1 + Math.max(0, ...(componente.filhos ?? []).map(niveisDoComponente))
}

// Troca o elemento de id dado (em qualquer nível) pelo resultado de `alterar`; o resto continua o mesmo objeto.
export function alterarComponenteNaArvore(lista: ComponenteDoSite[], id: string, alterar: (atual: ComponenteDoSite) => ComponenteDoSite): ComponenteDoSite[] {
  return lista.map((componente) => {
    if (componente.id === id) return alterar(componente)
    if (!componente.filhos?.length) return componente
    const filhos = alterarComponenteNaArvore(componente.filhos, id, alterar)
    return filhos.some((filho, posicao) => filho !== componente.filhos![posicao]) ? { ...componente, filhos } : componente
  })
}

// Tira o elemento (e tudo o que há dentro dele) da árvore. Um pai que fica sem filhos volta a não ter o campo.
export function removerComponenteDaArvore(lista: ComponenteDoSite[], id: string): ComponenteDoSite[] {
  return lista
    .filter((componente) => componente.id !== id)
    .map((componente) => {
      if (!componente.filhos?.length) return componente
      const filhos = removerComponenteDaArvore(componente.filhos, id)
      if (filhos.length === componente.filhos.length && filhos.every((filho, posicao) => filho === componente.filhos![posicao])) return componente
      const { filhos: _antigos, ...semFilhos } = componente
      return filhos.length ? { ...componente, filhos } : semFilhos
    })
}

// Onde o elemento está: a lista de irmãos, a posição nela e o id do pai (null = direto na seção).
export function localizarComponente(lista: ComponenteDoSite[], id: string, paiId: string | null = null): { paiId: string | null; irmaos: ComponenteDoSite[]; indice: number } | undefined {
  const indice = lista.findIndex((componente) => componente.id === id)
  if (indice >= 0) return { paiId, irmaos: lista, indice }
  for (const componente of lista) {
    const dentro = localizarComponente(componente.filhos ?? [], id, componente.id)
    if (dentro) return dentro
  }
  return undefined
}

// Pode colocar o elemento dentro do pai? Só em recipientes, nunca dentro de si mesmo e respeitando os limites.
export function podeColocarDentro(lista: ComponenteDoSite[], id: string, paiId: string): boolean {
  const elemento = buscarComponente(lista, id)
  const caminhoDoPai = caminhoDoComponente(lista, paiId)
  const pai = caminhoDoPai[caminhoDoPai.length - 1]
  if (!elemento || !pai || !TIPOS_QUE_ACEITAM_FILHOS.has(pai.tipo)) return false
  if (caminhoDoPai.some((componente) => componente.id === id)) return false
  if (caminhoDoPai.length + niveisDoComponente(elemento) > LIMITE_DE_NIVEIS_DE_ELEMENTOS) return false
  const jaEstaLa = pai.filhos?.some((filho) => filho.id === id) ? 1 : 0
  return (pai.filhos?.length ?? 0) - jaEstaLa < LIMITE_DE_FILHOS_POR_ELEMENTO
}

// Coloca o elemento na posição `indice` da lista do pai (paiId) ou, sem paiId, da própria seção.
// Um pai que ainda era exemplo deixa de ser: seus textos de modelo saem e ele passa a aparecer no site publicado.
export function inserirComponenteNaArvore(lista: ComponenteDoSite[], paiId: string | null, indice: number, novo: ComponenteDoSite): ComponenteDoSite[] {
  const colocar = (irmaos: ComponenteDoSite[]) => [...irmaos.slice(0, indice), novo, ...irmaos.slice(indice)]
  if (!paiId) return colocar(lista)
  return alterarComponenteNaArvore(lista, paiId, (pai) => {
    const real = pai.exemplo ? atualizarConteudoDoComponente(pai, {}) : pai
    return { ...real, filhos: colocar(real.filhos ?? []) }
  })
}

// Tira o elemento de onde está e o coloca na posição `indice` (contada sem ele) do pai, ou da seção se paiId for null.
// Movimento que não cabe (ver podeColocarDentro) deixa tudo como estava.
export function moverComponenteNaArvore(lista: ComponenteDoSite[], id: string, paiId: string | null, indice: number): ComponenteDoSite[] {
  const elemento = buscarComponente(lista, id)
  if (!elemento || (paiId && !podeColocarDentro(lista, id, paiId))) return lista
  return inserirComponenteNaArvore(removerComponenteDaArvore(lista, id), paiId, indice, elemento)
}

// Cópia com ids novos em toda a árvore (o elemento e todos os filhos), para duplicar sem repetir ids.
export function copiaDoComponenteComIdsNovos(original: ComponenteDoSite): ComponenteDoSite {
  const copia: ComponenteDoSite = { ...structuredClone(original), id: idNovo('componente') }
  delete copia.vinculo
  delete copia.grupoEdicao
  delete copia.bloqueadoEdicao
  delete copia.colecaoId
  if (original.filhos?.length) copia.filhos = original.filhos.map(copiaDoComponenteComIdsNovos)
  return copia
}

type CamposDeConteudoDoComponente = Pick<
  ComponenteDoSite,
  'titulo' | 'texto' | 'link' | 'midia' | 'itens' | 'preco' | 'subtitulo' | 'nota' | 'abas'
>

function itensEditados(originais: string[], novos: string[]) {
  return novos.map((novo, indice) => {
    if (originais.includes(novo)) return ''
    const original = originais[indice]
    if (!original) return novo

    const partesOriginais = original.split('|').map((parte) => parte.trim())
    const partesNovas = novo.split('|').map((parte) => parte.trim())
    if (partesOriginais.length !== partesNovas.length) return novo

    const partesAlteradas = partesNovas.map((parte, posicao) =>
      parte === partesOriginais[posicao] ? '' : parte,
    )
    return partesAlteradas.join(' | ').replace(/(?:\s*\|\s*)+\s*$/, '').trim()
  })
}

// Ao transformar um exemplo, conserva só o conteúdo alterado; os outros campos eram demonstração.
export function atualizarConteudoDoComponente(
  componente: ComponenteDoSite,
  alteracao: Partial<CamposDeConteudoDoComponente>,
): ComponenteDoSite {
  if (!componente.exemplo) return { ...componente, ...alteracao }

  const conteudoAtualizado: ComponenteDoSite = {
    ...componente,
    titulo: '',
    texto: '',
    link: '',
    midia: '',
    itens: [],
    preco: '',
    subtitulo: undefined,
    nota: undefined,
    exemplo: false,
    ...alteracao,
  }

  if (alteracao.itens) conteudoAtualizado.itens = itensEditados(componente.itens, alteracao.itens)
  return conteudoAtualizado
}

export interface SecaoDoSite {
  id: string
  titulo: string
  visivel: boolean
  // false tira a seção do menu do cabeçalho (ela continua na página).
  noMenu?: boolean
  // Nome curto no menu do cabeçalho (ausente = o título da seção).
  rotuloDoMenu?: string
  // false tira a seção só do menu do rodapé (no cabeçalho ela continua, conforme noMenu).
  noRodape?: boolean
  // Linha pequena acima dos elementos da seção (ex.: nome da loja sobre o título de abertura).
  sobretitulo?: string
  // Link de rolagem no pé da seção (ex.: "Deslize para escolher ↓" apontando para o cardápio).
  chamadaDeRolagem?: { texto: string; link: string }
  componentes: ComponenteDoSite[]
  estilo?: EstiloDoSite
}

export interface PaginaDoSite {
  id: string
  titulo: string
  slug: string
  visivel?: boolean
  inicial?: boolean
  noMenu?: boolean
  secoes: SecaoDoSite[]
}

// Anúncio de entrada do site nativo: abre por cima da página só para quem visita o site publicado,
// nunca durante a edição. A configuração fica no documento (Conteúdo/Desempenho) e vale para qualquer site.
export interface AnuncioDeEntrada {
  ativo: boolean
  // Imagem ou vídeo (URL ou referência da biblioteca /api/v1/midias/<id>).
  midia: string
  titulo: string
  texto: string
  botao?: { rotulo: string; link: string }
  // Duração da exibição automática, em segundos (5 a 60).
  duracaoSegundos: number
  // automatico: fecha sozinho ao fim da duração; manual: só pelo botão; ambos: as duas formas.
  fechamento: 'automatico' | 'manual' | 'ambos'
  // sempre: a cada abertura; sessao: uma vez por visita (aba); dia: uma vez por dia.
  frequencia: 'sempre' | 'sessao' | 'dia'
  // Momento de exibição; por enquanto só na entrada do site.
  momento: 'entrada'
}

export const ANUNCIO_PADRAO: AnuncioDeEntrada = {
  ativo: false,
  midia: '',
  titulo: '',
  texto: '',
  duracaoSegundos: 8,
  fechamento: 'ambos',
  frequencia: 'sessao',
  momento: 'entrada',
}

export interface WebsiteDocument {
  colecoes?: {id:string;nome:string;itens:string[]}[]
  versao: 1
  nome: string
  // Logotipo (https ou imagem importada) e número do WhatsApp: aparecem no topo e como botão flutuante.
  logo?: string
  // Ícone da aba do navegador; se ausente, a aba usa o logo.
  icone?: string
  whatsapp?: string
  // Texto pequeno ao lado do logotipo, no cabeçalho.
  legenda?: string
  // Chamada à direita do cabeçalho.
  chamada?: { texto: string; link: string }
  // Texto do rodapé "Só navegação" em barra: esquerda e direita.
  // Na estrutura "loja de cardápio": lema, complemento do © e aviso final (ausente = o que o modelo antigo mostrava).
  rodape?: { esquerda: string; direita: string; lema?: string; complemento?: string; aviso?: string }
  tipo: TipoDeSite
  segmento: string
  paginas: PaginaDoSite[]
  aparencia: AparenciaDoSite
  // Anúncio de entrada (opcional): configurado no Desempenho, exibido só no site publicado.
  anuncio?: AnuncioDeEntrada
  legacyBackup?: string
}

export interface SegmentoDeSite {
  valor: string
  rotulo: string
}

export interface ModeloDeSite {
  rotulo: string
  segmentos: SegmentoDeSite[]
  corDeDestaque: string
  corDeFundo: string
  corDoTexto: string
  corDosTitulos: string
  paleta?: Paleta
  composicao: Composicao
  fonte: ChaveDeFonte
  fonteDosTitulos: ChaveDeFonte
  tipoDeFundo: TipoDeFundo
  secoes: Array<{
    titulo: string
    componentes: Array<{
      tipo: TipoDeComponente
      titulo: string
      texto?: string
      itens?: string[]
    }>
  }>
}

type AjusteDeSegmento = Partial<Pick<
  ModeloDeSite,
  'corDeDestaque' | 'corDeFundo' | 'corDoTexto' | 'corDosTitulos' | 'secoes'
  | 'paleta' | 'composicao' | 'fonte' | 'fonteDosTitulos' | 'tipoDeFundo'
>>

export const MODELOS_DE_SITE: Record<TipoDeSite, ModeloDeSite> = {
  portfolio: {
    rotulo: 'Portfólio',
    segmentos: [
      { valor: 'tecnologia', rotulo: 'Tecnologia' },
      { valor: 'design', rotulo: 'Design' },
      { valor: 'fotografia', rotulo: 'Fotografia' },
      { valor: 'arquitetura', rotulo: 'Arquitetura' },
      { valor: 'educacao', rotulo: 'Educação' },
      { valor: 'marketing', rotulo: 'Marketing' },
      { valor: 'freelancer', rotulo: 'Profissional autônomo' },
      { valor: 'outro', rotulo: 'Outro' },
    ],
    corDeDestaque: '#5667a8',
    corDeFundo: '#f7f7f5',
    corDoTexto: '#34363d',
    corDosTitulos: '#20232a',
    composicao: 'editorial',
    fonte: 'sans',
    fonteDosTitulos: 'serif',
    tipoDeFundo: 'solido',
    paleta: ['#222222', '#8b8174', '#c9b9a4', '#f4f0e8', '#222222'],
    secoes: [
      { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Seu nome' }, { tipo: 'texto', titulo: 'Uma apresentação curta' }, { tipo: 'botao', titulo: 'Entrar em contato' }] },
      { titulo: 'Sobre', componentes: [{ tipo: 'texto', titulo: 'Sua trajetória' }] },
      { titulo: 'Projetos', componentes: [{ tipo: 'projeto', titulo: 'Projetos em destaque' }] },
      { titulo: 'Experiência', componentes: [{ tipo: 'experiencia', titulo: 'Experiência e formação' }] },
      { titulo: 'Contato', componentes: [{ tipo: 'contato', titulo: 'Como falar com você' }] },
    ],
  },
  produto: {
    rotulo: 'Produto',
    segmentos: [
      { valor: 'fisico', rotulo: 'Produto físico' },
      { valor: 'digital', rotulo: 'Produto digital' },
      { valor: 'alimentacao', rotulo: 'Alimentação' },
      { valor: 'beleza', rotulo: 'Beleza e cuidados pessoais' },
      { valor: 'tecnologia', rotulo: 'Tecnologia' },
      { valor: 'outro', rotulo: 'Outro produto' },
    ],
    corDeDestaque: '#a34d3d',
    corDeFundo: '#fffaf5',
    corDoTexto: '#493b36',
    corDosTitulos: '#382620',
    composicao: 'centralizada',
    fonte: 'moderna',
    fonteDosTitulos: 'moderna',
    tipoDeFundo: 'solido',
    secoes: [
      { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome do produto' }, { tipo: 'texto', titulo: 'Apresentação do produto' }, { tipo: 'imagem', titulo: 'Foto principal' }, { tipo: 'botao', titulo: 'Comprar' }] },
      { titulo: 'Benefícios', componentes: [{ tipo: 'lista', titulo: 'O que torna este produto especial', itens: ['Benefício principal', 'Outro benefício'] }] },
      { titulo: 'Detalhes', componentes: [{ tipo: 'produto', titulo: 'Características do produto' }, { tipo: 'preco', titulo: 'Preço e condições' }] },
      { titulo: 'Demonstração', componentes: [{ tipo: 'galeria', titulo: 'Fotos e demonstrações' }] },
    ],
  },
  cardapio: {
    rotulo: 'Cardápio',
    segmentos: [
      { valor: 'acai', rotulo: 'Açaí e sorvetes' },
      { valor: 'sorveteria', rotulo: 'Sorveteria' },
      { valor: 'pizzaria', rotulo: 'Pizzaria' },
      { valor: 'hamburgueria', rotulo: 'Hamburgueria' },
      { valor: 'cafeteria', rotulo: 'Cafeteria' },
      { valor: 'restaurante', rotulo: 'Restaurante' },
      { valor: 'padaria', rotulo: 'Padaria' },
      { valor: 'outro', rotulo: 'Outro estabelecimento' },
    ],
    corDeDestaque: '#7044a5',
    corDeFundo: '#fffaf3',
    corDoTexto: '#38333c',
    corDosTitulos: '#492f5b',
    composicao: 'centralizada',
    fonte: 'arredondada',
    fonteDosTitulos: 'arredondada',
    tipoDeFundo: 'solido',
    paleta: ['#753c2e', '#bc824d', '#55634a', '#fff9ef', '#3b2a22'],
    secoes: [
      { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome do estabelecimento' }, { tipo: 'texto', titulo: 'O que você serve' }, { tipo: 'botao', titulo: 'Fazer pedido' }, { tipo: 'imagem', titulo: 'Foto do estabelecimento' }] },
      { titulo: 'Categorias', componentes: [{ tipo: 'lista', titulo: 'Categorias do cardápio', itens: ['Categoria principal', 'Outra categoria'] }] },
      { titulo: 'Cardápio', componentes: [{ tipo: 'catalogo', titulo: 'Produtos e preços' }, { tipo: 'produto', titulo: 'Produto em destaque' }] },
      { titulo: 'Tamanhos e adicionais', componentes: [{ tipo: 'tabela', titulo: 'Tamanhos, adicionais e valores' }] },
      { titulo: 'Pedidos e horários', componentes: [{ tipo: 'contato', titulo: 'Como pedir' }, { tipo: 'texto', titulo: 'Horários de atendimento' }] },
    ],
  },
  loja: {
    rotulo: 'Loja',
    segmentos: [
      { valor: 'moda', rotulo: 'Moda e roupas' },
      { valor: 'acessorios', rotulo: 'Acessórios' },
      { valor: 'cosmeticos', rotulo: 'Cosméticos' },
      { valor: 'eletronicos', rotulo: 'Eletrônicos' },
      { valor: 'artesanato', rotulo: 'Artesanato' },
      { valor: 'decoracao', rotulo: 'Decoração' },
      { valor: 'outro', rotulo: 'Outra loja' },
    ],
    corDeDestaque: '#9b5b54',
    corDeFundo: '#fbf7f3',
    corDoTexto: '#423b39',
    corDosTitulos: '#302725',
    composicao: 'panoramica',
    fonte: 'sans',
    fonteDosTitulos: 'serif',
    tipoDeFundo: 'solido',
    paleta: ['#181818', '#77736c', '#c3b5a3', '#f1ece5', '#181818'],
    secoes: [
      { titulo: 'Marca', componentes: [{ tipo: 'titulo', titulo: 'Nome da marca' }, { tipo: 'texto', titulo: 'Apresentação da loja' }, { tipo: 'botao', titulo: 'Ver coleção' }] },
      { titulo: 'Coleções', componentes: [{ tipo: 'grade', titulo: 'Coleções em destaque' }] },
      { titulo: 'Catálogo', componentes: [{ tipo: 'catalogo', titulo: 'Produtos' }, { tipo: 'galeria', titulo: 'Fotos dos produtos' }] },
      { titulo: 'Informações comerciais', componentes: [{ tipo: 'texto', titulo: 'Entrega, trocas e disponibilidade' }] },
      { titulo: 'Compras', componentes: [{ tipo: 'contato', titulo: 'Como comprar' }] },
    ],
  },
  software: {
    rotulo: 'Software',
    segmentos: [
      { valor: 'saas', rotulo: 'SaaS' },
      { valor: 'aplicativo', rotulo: 'Aplicativo' },
      { valor: 'plataforma-web', rotulo: 'Plataforma web' },
      { valor: 'desktop', rotulo: 'Aplicação desktop' },
      { valor: 'api', rotulo: 'API' },
      { valor: 'ferramenta', rotulo: 'Ferramenta tecnológica' },
      { valor: 'outro', rotulo: 'Outro software' },
    ],
    corDeDestaque: '#416d8a',
    corDeFundo: '#f4f8fa',
    corDoTexto: '#34434b',
    corDosTitulos: '#1e303b',
    composicao: 'dividida',
    fonte: 'moderna',
    fonteDosTitulos: 'moderna',
    tipoDeFundo: 'degrade-radial',
    paleta: ['#15264b', '#3868ec', '#8cb7ff', '#edf3ff', '#15264b'],
    secoes: [
      { titulo: 'Solução', componentes: [{ tipo: 'titulo', titulo: 'Nome do software' }, { tipo: 'texto', titulo: 'Problema que resolve' }, { tipo: 'botao', titulo: 'Acessar' }] },
      { titulo: 'Funcionalidades', componentes: [{ tipo: 'lista', titulo: 'Funcionalidades' }] },
      { titulo: 'Demonstração', componentes: [{ tipo: 'video', titulo: 'Demonstração do produto' }, { tipo: 'galeria', titulo: 'Capturas de tela' }] },
      { titulo: 'Planos', componentes: [{ tipo: 'preco', titulo: 'Planos e preços' }] },
      { titulo: 'Integrações e suporte', componentes: [{ tipo: 'lista', titulo: 'Integrações e documentação' }, { tipo: 'contato', titulo: 'Suporte' }] },
    ],
  },
  apresentacao: {
    rotulo: 'Apresentação',
    segmentos: [
      { valor: 'comercial', rotulo: 'Comercial' },
      { valor: 'evento', rotulo: 'Evento' },
      { valor: 'educacao', rotulo: 'Educacional' },
      { valor: 'proposta', rotulo: 'Proposta' },
      { valor: 'pessoal', rotulo: 'Pessoal' },
      { valor: 'outro', rotulo: 'Outra apresentação' },
    ],
    corDeDestaque: '#7852a5',
    corDeFundo: '#faf8fc',
    corDoTexto: '#413b49',
    corDosTitulos: '#30243d',
    composicao: 'panoramica',
    fonte: 'moderna',
    fonteDosTitulos: 'condensada',
    tipoDeFundo: 'degrade',
    secoes: [
      { titulo: 'Abertura', componentes: [{ tipo: 'titulo', titulo: 'Título da apresentação' }, { tipo: 'texto', titulo: 'Autor e contexto' }, { tipo: 'botao', titulo: 'Começar' }] },
      { titulo: 'Conteúdo', componentes: [{ tipo: 'texto', titulo: 'Resumo' }, { tipo: 'imagem', titulo: 'Imagem ou gráfico' }] },
      { titulo: 'Demonstração', componentes: [{ tipo: 'video', titulo: 'Vídeo ou demonstração' }] },
      { titulo: 'Conclusão', componentes: [{ tipo: 'texto', titulo: 'Conclusão e próximos passos' }] },
    ],
  },
  projeto: {
    rotulo: 'Projeto',
    segmentos: [
      { valor: 'open-source', rotulo: 'Open-source' },
      { valor: 'pessoal', rotulo: 'Pessoal' },
      { valor: 'academico', rotulo: 'Acadêmico' },
      { valor: 'pesquisa', rotulo: 'Pesquisa' },
      { valor: 'social', rotulo: 'Impacto social' },
      { valor: 'outro', rotulo: 'Outro projeto' },
    ],
    corDeDestaque: '#4f7c63',
    corDeFundo: '#f6f9f5',
    corDoTexto: '#354238',
    corDosTitulos: '#26372b',
    composicao: 'minimalista',
    fonte: 'sans',
    fonteDosTitulos: 'mono',
    tipoDeFundo: 'solido',
    paleta: ['#2f5d46', '#4f7c63', '#d9a441', '#f3f7f1', '#233328'],
    secoes: [
      { titulo: 'Visão geral', componentes: [{ tipo: 'titulo', titulo: 'Nome do projeto' }, { tipo: 'texto', titulo: 'Objetivo e descrição' }, { tipo: 'botao', titulo: 'Entrar em contato' }] },
      { titulo: 'Tecnologias', componentes: [{ tipo: 'lista', titulo: 'Tecnologias e ferramentas' }] },
      { titulo: 'Resultados', componentes: [{ tipo: 'grafico', titulo: 'Resultados e evidências' }] },
      { titulo: 'Documentação', componentes: [{ tipo: 'link', titulo: 'Documentação e repositório' }] },
      { titulo: 'Versões', componentes: [{ tipo: 'linha-do-tempo', titulo: 'Versões e evolução' }] },
    ],
  },
  servicos: {
    rotulo: 'Serviços',
    segmentos: [
      { valor: 'consultoria', rotulo: 'Consultoria' },
      { valor: 'beleza', rotulo: 'Beleza e bem-estar' },
      { valor: 'barbearia', rotulo: 'Barbearia' },
      { valor: 'manutencao', rotulo: 'Manutenção' },
      { valor: 'educacao', rotulo: 'Educação' },
      { valor: 'eventos', rotulo: 'Eventos' },
      { valor: 'outro', rotulo: 'Outro serviço' },
    ],
    corDeDestaque: '#46796e',
    corDeFundo: '#f5f9f7',
    corDoTexto: '#35433f',
    corDosTitulos: '#253a34',
    composicao: 'dividida',
    fonte: 'sans',
    fonteDosTitulos: 'sans',
    tipoDeFundo: 'solido',
    secoes: [
      { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome do negócio' }, { tipo: 'texto', titulo: 'Especialidade e área de atendimento' }, { tipo: 'botao', titulo: 'Agendar horário' }] },
      { titulo: 'Serviços', componentes: [{ tipo: 'catalogo', titulo: 'Serviços oferecidos' }, { tipo: 'preco', titulo: 'Valores opcionais' }] },
      { titulo: 'Equipe', componentes: [{ tipo: 'cartao', titulo: 'Equipe e atendimento' }] },
      { titulo: 'Horários', componentes: [{ tipo: 'tabela', titulo: 'Horários de atendimento' }] },
      { titulo: 'Contato', componentes: [{ tipo: 'contato', titulo: 'Agendamentos e contato' }] },
    ],
  },
  institucional: {
    rotulo: 'Institucional',
    segmentos: [
      { valor: 'empresa', rotulo: 'Empresa' },
      { valor: 'organizacao', rotulo: 'Organização' },
      { valor: 'associacao', rotulo: 'Associação' },
      { valor: 'escola', rotulo: 'Escola' },
      { valor: 'projeto-social', rotulo: 'Projeto social' },
      { valor: 'outro', rotulo: 'Outra instituição' },
    ],
    corDeDestaque: '#3e7180',
    corDeFundo: '#f6f8f8',
    corDoTexto: '#374348',
    corDosTitulos: '#26363b',
    composicao: 'minimalista',
    fonte: 'sans',
    fonteDosTitulos: 'serif',
    tipoDeFundo: 'solido',
    paleta: ['#1f4e5f', '#3e7180', '#c89b3c', '#f4f7f7', '#1d2b30'],
    secoes: [
      { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome da organização' }, { tipo: 'texto', titulo: 'Atuação e apresentação' }, { tipo: 'botao', titulo: 'Fale conosco' }] },
      { titulo: 'Quem somos', componentes: [{ tipo: 'texto', titulo: 'História e missão' }] },
      { titulo: 'Serviços e atuação', componentes: [{ tipo: 'lista', titulo: 'Serviços e áreas de atuação' }] },
      { titulo: 'Equipe', componentes: [{ tipo: 'cartao', titulo: 'Equipe' }] },
      { titulo: 'Contato', componentes: [{ tipo: 'contato', titulo: 'Fale com a organização' }] },
    ],
  },
  branco: {
    rotulo: 'Site em branco',
    segmentos: [],
    corDeDestaque: '#555b62',
    corDeFundo: '#ffffff',
    corDoTexto: '#3c4147',
    corDosTitulos: '#24282c',
    composicao: 'minimalista',
    fonte: 'sans',
    fonteDosTitulos: 'sans',
    tipoDeFundo: 'solido',
    secoes: [],
  },
}

const SUGESTOES_POR_SEGMENTO: Partial<Record<TipoDeSite, Record<string, AjusteDeSegmento>>> = {
  portfolio: {
    fotografia: { paleta: ['#111111', '#6b6b6b', '#d9d9d9', '#f6f6f4', '#111111'], composicao: 'panoramica', fonteDosTitulos: 'condensada' },
    design: { paleta: ['#3a2a6b', '#7b5cd6', '#f2a65a', '#faf7ff', '#241a45'], composicao: 'grade', fonteDosTitulos: 'moderna' },
    arquitetura: { paleta: ['#2b2b2b', '#8c8577', '#c7b9a0', '#f2efe9', '#2b2b2b'], composicao: 'minimalista', fonteDosTitulos: 'serif' },
  },
  servicos: {
    barbearia: {
      paleta: ['#f5e8d3', '#c9a467', '#ae8050', '#151412', '#e9e4dc'],
      composicao: 'panoramica', fonteDosTitulos: 'condensada', fonte: 'sans',
      secoes: [
        { titulo: 'Apresentação', componentes: [
          { tipo: 'titulo', titulo: 'Sua barbearia' },
          { tipo: 'texto', titulo: 'Estilo e cuidado em cada detalhe' },
          { tipo: 'imagem', titulo: 'Foto da barbearia' },
          { tipo: 'botao', titulo: 'Solicitar horário' },
        ] },
        { titulo: 'Serviços e valores', componentes: [
          { tipo: 'catalogo', titulo: 'Escolha seu serviço', itens: [
            'Corte | R$ 45,00 | 30 min · valor ilustrativo',
            'Barba | R$ 35,00 | 25 min · valor ilustrativo',
            'Corte e barba | R$ 70,00 | 55 min · valor ilustrativo',
          ] },
        ] },
        { titulo: 'Profissionais', componentes: [{ tipo: 'equipe', titulo: 'Conheça a equipe', itens: [] }] },
        { titulo: 'Galeria', componentes: [{ tipo: 'galeria', titulo: 'Inspire-se nos cortes', itens: [] }] },
        { titulo: 'Horários de atendimento', componentes: [{ tipo: 'tabela', titulo: 'Funcionamento', itens: [
          'Segunda a sexta | 09:00–19:00', 'Sábado | 09:00–17:00', 'Domingo | Fechado',
        ] }] },
        { titulo: 'Agendamento', componentes: [
          { tipo: 'contato', titulo: 'Solicitar horário pelo WhatsApp', texto: 'Combine o serviço, profissional, dia e horário. O atendimento depende da confirmação da barbearia.' },
          { tipo: 'link', titulo: 'Consultar agenda online' },
          { tipo: 'faq', titulo: 'Dúvidas sobre agendamento', itens: [
            'Como confirmar meu horário? | Aguarde a confirmação da barbearia.',
            'Posso remarcar? | Entre em contato com a equipe.',
          ] },
        ] },
        { titulo: 'Localização e contato', componentes: [
          { tipo: 'mapa', titulo: 'Como chegar' },
          { tipo: 'contato', titulo: 'Fale com a barbearia' },
        ] },
      ],
    },
    beleza: { paleta: ['#835566', '#cf97a3', '#e8c8c5', '#fff4ef', '#4a2f3a'], composicao: 'centralizada', fonteDosTitulos: 'serif' },
  },
  cardapio: {
    restaurante: { paleta: ['#753c2e', '#bc824d', '#55634a', '#fff9ef', '#3b2a22'], composicao: 'editorial', fonteDosTitulos: 'serif' },
    cafeteria: { paleta: ['#4a2e22', '#8a5a3c', '#d9b98a', '#fbf4ea', '#2e1c14'], composicao: 'minimalista', fonteDosTitulos: 'serif' },
    hamburgueria: { paleta: ['#2b1d14', '#d9541e', '#f2b134', '#fff3dc', '#2b1d14'], composicao: 'panoramica', fonteDosTitulos: 'condensada' },
    sorveteria: { paleta: ['#d9467a', '#4bb3c9', '#f7c948', '#fff6fa', '#43243a'], composicao: 'centralizada', fonteDosTitulos: 'arredondada' },
    acai: {
      corDeDestaque: '#7044a5',
      corDeFundo: '#fffaf3',
      corDoTexto: '#38333c',
      corDosTitulos: '#492f5b',
      paleta: ['#512476', '#8b44b6', '#9bc34d', '#fff4df', '#302238'],
      composicao: 'centralizada',
      tipoDeFundo: 'degrade-radial',
      secoes: [
        { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome do estabelecimento' }, { tipo: 'texto', titulo: 'Açaí, frutas e combinações' }, { tipo: 'botao', titulo: 'Pedir meu açaí' }, { tipo: 'imagem', titulo: 'Foto do açaí' }] },
        { titulo: 'Combinações populares', componentes: [{ tipo: 'catalogo', titulo: 'Monte seu açaí' }] },
        { titulo: 'Tamanhos e adicionais', componentes: [{ tipo: 'tabela', titulo: 'Tamanhos, frutas e acompanhamentos' }] },
        { titulo: 'Pedidos e horários', componentes: [{ tipo: 'contato', titulo: 'Peça pelo WhatsApp' }, { tipo: 'texto', titulo: 'Horários de atendimento' }] },
      ],
    },
    pizzaria: {
      paleta: ['#9c2f25', '#bd4638', '#e0a43a', '#fff5e8', '#3b231e'],
      composicao: 'editorial',
      fonteDosTitulos: 'serif',
      corDeDestaque: '#bd4638',
      corDeFundo: '#fff8f1',
      corDoTexto: '#46342d',
      corDosTitulos: '#38241e',
      secoes: [
        { titulo: 'Apresentação', componentes: [{ tipo: 'titulo', titulo: 'Nome da pizzaria' }, { tipo: 'texto', titulo: 'Pizzas artesanais e forno a lenha' }, { tipo: 'imagem', titulo: 'Foto da pizza' }] },
        { titulo: 'Pizzas', componentes: [{ tipo: 'catalogo', titulo: 'Sabores e tamanhos' }, { tipo: 'preco', titulo: 'A partir de' }] },
        { titulo: 'Bebidas e adicionais', componentes: [{ tipo: 'lista', titulo: 'Bebidas e acompanhamentos' }] },
        { titulo: 'Pedidos e horários', componentes: [{ tipo: 'contato', titulo: 'Peça sua pizza' }, { tipo: 'texto', titulo: 'Horários de atendimento' }] },
      ],
    },
  },
  loja: {
    moda: {
      paleta: ['#181818', '#77736c', '#c3b5a3', '#f1ece5', '#181818'],
      composicao: 'panoramica',
      fonteDosTitulos: 'serif',
      corDeDestaque: '#ad4d76',
      corDeFundo: '#fff7fa',
      corDoTexto: '#4a303c',
      corDosTitulos: '#38232c',
      secoes: [
        { titulo: 'Marca', componentes: [{ tipo: 'titulo', titulo: 'Nome da marca' }, { tipo: 'texto', titulo: 'Moda para o seu dia a dia' }, { tipo: 'botao', titulo: 'Comprar pelo WhatsApp' }] },
        { titulo: 'Coleções', componentes: [{ tipo: 'galeria', titulo: 'Coleções da temporada' }] },
        { titulo: 'Catálogo', componentes: [{ tipo: 'catalogo', titulo: 'Peças disponíveis' }] },
        { titulo: 'Guia de medidas', componentes: [{ tipo: 'tabela', titulo: 'Tamanhos e medidas' }] },
        { titulo: 'Entrega e trocas', componentes: [{ tipo: 'texto', titulo: 'Informações de compra' }, { tipo: 'contato', titulo: 'Fale com a loja' }] },
      ],
    },
  },
  software: {
    saas: {
      paleta: ['#15264b', '#3868ec', '#8cb7ff', '#edf3ff', '#15264b'],
      composicao: 'dividida',
      tipoDeFundo: 'degrade-radial',
      corDeDestaque: '#3477a6',
      corDeFundo: '#f5faff',
      corDoTexto: '#30424f',
      corDosTitulos: '#1e2f3d',
      secoes: [
        { titulo: 'Solução', componentes: [{ tipo: 'titulo', titulo: 'Nome do software' }, { tipo: 'texto', titulo: 'O que sua plataforma resolve' }, { tipo: 'botao', titulo: 'Começar agora' }] },
        { titulo: 'Funcionalidades', componentes: [{ tipo: 'grade', titulo: 'O que você pode fazer' }] },
        { titulo: 'Demonstração', componentes: [{ tipo: 'video', titulo: 'Veja como funciona' }] },
        { titulo: 'Planos', componentes: [{ tipo: 'catalogo', titulo: 'Planos e preços' }] },
        { titulo: 'Integrações e suporte', componentes: [{ tipo: 'lista', titulo: 'Integrações' }, { tipo: 'contato', titulo: 'Fale com o suporte' }] },
      ],
    },
  },
}

export const idNovo = (prefixo: string) => `${prefixo}-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`

function modeloDoSegmento(tipo: TipoDeSite, segmento: string): ModeloDeSite {
  const modelo = MODELOS_DE_SITE[tipo]
  return { ...modelo, ...SUGESTOES_POR_SEGMENTO[tipo]?.[segmento] }
}

const misturar = misturarCores

// Uma paleta de cinco cores vira o conjunto completo de cores do site; a pessoa ainda ajusta cada uma.
export function coresDaPaleta(paleta: Paleta): Pick<AparenciaDoSite,
  'corDeFundo' | 'corDoTexto' | 'corDosTitulos' | 'corDeDestaque' | 'corDoBotao' | 'corDoLink'
  | 'corDaBorda' | 'corDoCard' | 'inicioDoDegrade' | 'fimDoDegrade'> {
  const [principal, secundaria, , fundo, escuro] = paleta
  const escura = ehPaletaEscura(paleta)
  return {
    corDeFundo: fundo,
    corDoTexto: escuro,
    corDosTitulos: principal,
    corDeDestaque: secundaria,
    corDoBotao: escura ? secundaria : principal,
    corDoLink: principal,
    corDaBorda: misturar(fundo, escuro, escura ? 0.18 : 0.14),
    corDoCard: escura ? misturar(fundo, '#ffffff', 0.07) : misturar(fundo, '#ffffff', 0.7),
    inicioDoDegrade: fundo,
    fimDoDegrade: misturar(fundo, secundaria, escura ? 0.35 : 0.3),
  }
}

export function paletaDoSegmento(tipo: TipoDeSite, segmento: string): Paleta | undefined {
  return modeloDoSegmento(tipo, segmento).paleta
}

type Dinamismo = Required<Pick<AparenciaDoSite,
  'animacaoDeEntrada' | 'efeitoAoPassar' | 'flutuacao' | 'paralaxe' | 'duracaoDaAnimacao' | 'intensidadeDoMovimento'>>

// Padrão de sites já salvos antes do dinamismo existir: nada novo se move; o hover continua o de sempre.
export const DINAMISMO_NEUTRO: Dinamismo = {
  animacaoDeEntrada: 'nenhuma', efeitoAoPassar: 'elevar', flutuacao: false, paralaxe: false,
  duracaoDaAnimacao: 600, intensidadeDoMovimento: 50,
}

// Sugestão de dinamismo por tipo/segmento (a pessoa pode trocar tudo).
export function dinamismoSugerido(tipo: TipoDeSite, segmento: string): Dinamismo {
  const base = { ...DINAMISMO_NEUTRO, animacaoDeEntrada: 'suave' as AnimacaoDeEntrada }
  if (tipo === 'branco') return { ...DINAMISMO_NEUTRO, animacaoDeEntrada: 'nenhuma', efeitoAoPassar: 'nenhum' }
  if (tipo === 'cardapio') {
    if (segmento === 'acai') return { ...base, animacaoDeEntrada: 'zoom', efeitoAoPassar: 'ampliar', flutuacao: true, intensidadeDoMovimento: 45 }
    if (segmento === 'sorveteria') return { ...base, animacaoDeEntrada: 'zoom', efeitoAoPassar: 'ampliar', flutuacao: true }
    return { ...base, efeitoAoPassar: 'ampliar' }
  }
  if (tipo === 'software') return { ...base, animacaoDeEntrada: 'deslizar', efeitoAoPassar: 'elevar', paralaxe: true, duracaoDaAnimacao: 500 }
  if (tipo === 'apresentacao') return { ...base, animacaoDeEntrada: 'deslizar', paralaxe: true, duracaoDaAnimacao: 800 }
  if (tipo === 'loja') return { ...base, efeitoAoPassar: 'ampliar', paralaxe: segmento === 'moda' }
  if (tipo === 'portfolio') return { ...base, efeitoAoPassar: 'nenhum', duracaoDaAnimacao: 900, intensidadeDoMovimento: 35 }
  if (tipo === 'produto') return { ...base, animacaoDeEntrada: 'zoom', efeitoAoPassar: 'brilho', flutuacao: true }
  return base
}

export function aparenciaInicial(tipo: TipoDeSite = 'branco', segmento = ''): AparenciaDoSite {
  const modeloTipo = MODELOS_DE_SITE[tipo]
  const segmentoInicial = segmento || modeloTipo.segmentos[0]?.valor || ''
  const modelo = modeloDoSegmento(tipo, segmentoInicial)
  const cores = modelo.paleta ? coresDaPaleta(modelo.paleta) : {
    corDeFundo: modelo.corDeFundo,
    corDoTexto: modelo.corDoTexto,
    corDosTitulos: modelo.corDosTitulos,
    corDeDestaque: modelo.corDeDestaque,
    corDoBotao: modelo.corDeDestaque,
    corDoLink: modelo.corDeDestaque,
    corDaBorda: '#d8dfe2',
    corDoCard: '#ffffff',
    inicioDoDegrade: modelo.corDeFundo,
    fimDoDegrade: '#e9edf0',
  }
  return {
    tipoDeFundo: modelo.tipoDeFundo,
    imagemDeFundo: '',
    posicaoDoFundo: 'centro',
    ajusteDoFundo: 'cobrir',
    corSobreposta: '#000000',
    opacidadeSobreposta: 0,
    sobreposicao: 'uniforme',
    corFinalDaSobreposicao: '#000000',
    anguloDoDegrade: 135,
    sombra: 'suave',
    composicao: modelo.composicao,
    fonte: modelo.fonte,
    fonteDosTitulos: modelo.fonteDosTitulos,
    larguraMaxima: 1120,
    espacamento: 32,
    colunasCelular: 1,
    colunasTablet: 2,
    colunasComputador: 3,
    raioDaBorda: 16,
    movimento: 'suave',
    ...dinamismoSugerido(tipo, segmentoInicial),
    ...cores,
  }
}

export function criarComponente(tipo: TipoDeComponente): ComponenteDoSite {
  const rotulos: Record<TipoDeComponente, string> = {
    titulo: 'Título',
    texto: 'Texto',
    imagem: 'Imagem',
    gif: 'GIF',
    video: 'Vídeo',
    botao: 'Botão',
    link: 'Link',
    icone: 'Ícone',
    forma: 'Forma',
    cartao: 'Cartão',
    container: 'Container',
    colunas: 'Colunas',
    grade: 'Grade',
    galeria: 'Galeria',
    carrossel: 'Carrossel',
    tabela: 'Tabela',
    grafico: 'Gráfico',
    lista: 'Lista',
    divisor: 'Divisor',
    formulario: 'Formulário',
    produto: 'Produto',
    preco: 'Preço',
    catalogo: 'Catálogo',
    projeto: 'Projeto',
    experiencia: 'Experiência',
    'linha-do-tempo': 'Linha do tempo',
    contato: 'Contato',
    depoimento: 'Depoimento',
    equipe: 'Equipe',
    mapa: 'Local',
    'cta-fixo': 'Fale com a gente',
    planos: 'Planos',
    faq: 'Perguntas frequentes',
    indicadores: 'Indicadores',
    'marca-animada': 'Marca animada',
    cardapio: 'Cardápio',
    whatsapp: 'WhatsApp',
    fluxo: 'Movimento contínuo',
    missoes: 'Missões e conquistas',
    'cena-3d': 'Cena 3D',
    incorporar: 'Protótipo incorporado',
    qr: 'QR Code',
  }
  // Todo elemento novo nasce como exemplo: o editor avisa e o site publicado não o mostra até ser editado.
  const novo: ComponenteDoSite = { id: idNovo('componente'), tipo, titulo: rotulos[tipo], texto: '', link: '', midia: '', itens: [], preco: '', exemplo: true }
  // Divisor é estrutural: não possui texto de exemplo para substituir antes da publicação.
  if (tipo === 'divisor') novo.exemplo = false
  if (tipo === 'incorporar') { novo.exemplo = false; novo.titulo = 'Protótipo Gunzel Barber'; novo.link = LINK_DO_PROTOTIPO_DO_GUNZEL; novo.itens = [...ITENS_PADRAO_DO_PROTOTIPO] }
  if (tipo === 'cena-3d') {novo.cena3d=normalizarCena3D(undefined);novo.exemplo=false;novo.titulo='Cena 3D'}
  if (tipo === 'cardapio') { novo.titulo = 'Cardápio.'; novo.cardapio = cardapioVazio() }
  // WhatsApp não nasce aqui: o editor só o cria depois de um número válido (ver PainelDeRecursos).
  if (tipo === 'missoes') { novo.exemplo = false; novo.texto = 'Complete as missões para desbloquear uma conquista simbólica.'; novo.itens = ['Explore o site | 100', 'Conheça os recursos | 150', 'Conclua a jornada | 250'] }
  if (tipo === 'fluxo') { novo.fluxo = configDoFluxoPadrao('midia'); novo.titulo = '' }
  return novo
}

// Itens de exemplo para o site já nascer com cara de pronto; a pessoa só troca pelos dados dela.
const ITENS_DE_EXEMPLO: Partial<Record<TipoDeComponente, string[]>> = {
  catalogo: ['Item de exemplo | R$ 20,00 | Descrição curta do item', 'Outro item | R$ 28,00 | Troque pelos seus produtos', 'Item especial | R$ 35,00 | Destaque da casa'],
  lista: ['Primeiro item de exemplo', 'Segundo item de exemplo', 'Terceiro item de exemplo'],
  tabela: ['Pequeno | 300 ml | R$ 14,00', 'Médio | 500 ml | R$ 20,00', 'Grande | 700 ml | R$ 26,00'],
  grade: ['Destaque um', 'Destaque dois', 'Destaque três'],
  'linha-do-tempo': ['2023 — Começo', '2024 — Crescimento', '2025 — Novidades'],
}

function criarSecao(titulo: string, componentes: ModeloDeSite['secoes'][number]['componentes']): SecaoDoSite {
  return {
    id: idNovo('secao'),
    titulo,
    visivel: true,
    componentes: componentes.map((item) => ({
      ...criarComponente(item.tipo),
      titulo: item.titulo,
      texto: item.texto ?? (item.tipo === 'texto' ? item.titulo : ''),
      itens: item.itens ?? ITENS_DE_EXEMPLO[item.tipo] ?? [],
    })),
  }
}

export function paletaPorChave(chave: string): Paleta | undefined {
  return PALETAS_SUGERIDAS.find((item) => item.chave === chave)?.cores
}

type VariacoesDeBloco = Pick<AparenciaDoSite,
  'varianteDoHero' | 'varianteDoCabecalho' | 'estiloDosCards' | 'estiloDosBotoes' | 'divisorDeSecao' | 'varianteDoRodape'>

function variacoesDoEstilo(estilo: EstiloInicial): VariacoesDeBloco {
  return {
    varianteDoHero: estilo.varianteDoHero,
    varianteDoCabecalho: estilo.varianteDoCabecalho,
    estiloDosCards: estilo.estiloDosCards,
    estiloDosBotoes: estilo.estiloDosBotoes,
    divisorDeSecao: estilo.divisorDeSecao,
    varianteDoRodape: estilo.varianteDoRodape,
  }
}

export function estilosDoTipo(tipo: TipoDeSite): ReadonlyArray<EstiloInicial> {
  return tipo === 'branco' ? [] : ESTILOS_INICIAIS[tipo]
}

// Aplica um estilo inicial por cima da aparência. Sem `completo`, só as variações de bloco entram
// (cores, fontes e fundo continuam os do segmento); com `completo`, o estilo escolhido manda em tudo.
export function aplicarEstiloInicial(aparencia: AparenciaDoSite, estilo: EstiloInicial, completo: boolean): AparenciaDoSite {
  const base = { ...aparencia, ...variacoesDoEstilo(estilo) }
  if (!completo) return base
  const paleta = paletaPorChave(estilo.paleta)
  const par = parDeFonte(estilo.par)
  return {
    ...base,
    ...(paleta ? coresDaPaleta(paleta) : {}),
    fonte: par.texto,
    fonteDosTitulos: par.titulos,
    composicao: estilo.composicao ?? base.composicao,
    tipoDeFundo: estilo.tipoDeFundo ?? 'solido',
  }
}

// "Surpreenda-me": escolhe um estilo coerente entre os 27 e, às vezes, troca só a paleta por outra.
export function surpreender(aleatorio: () => number = Math.random): Partial<AparenciaDoSite> {
  const tipos = (Object.keys(ESTILOS_INICIAIS) as Array<Exclude<TipoDeSite, 'branco'>>)
  const estilos = tipos.flatMap((tipo) => ESTILOS_INICIAIS[tipo])
  const estilo = estilos[Math.floor(aleatorio() * estilos.length)]
  const par = parDeFonte(estilo.par)
  let paleta = paletaPorChave(estilo.paleta)
  if (aleatorio() < 0.5) paleta = PALETAS_SUGERIDAS[Math.floor(aleatorio() * PALETAS_SUGERIDAS.length)].cores
  return {
    ...variacoesDoEstilo(estilo),
    ...(paleta ? coresDaPaleta(paleta) : {}),
    fonte: par.texto,
    fonteDosTitulos: par.titulos,
    composicao: estilo.composicao,
    tipoDeFundo: estilo.tipoDeFundo ?? 'solido',
  }
}

export function criarSite(tipo: TipoDeSite = 'branco', segmento = '', nome = '', estiloInicial = ''): WebsiteDocument {
  const modelo = MODELOS_DE_SITE[tipo]
  const segmentoValido = modelo.segmentos.some((item) => item.valor === segmento)
    ? segmento
    : modelo.segmentos[0]?.valor ?? ''
  const sugestao = modeloDoSegmento(tipo, segmentoValido)
  const estilos = estilosDoTipo(tipo)
  const escolhido = estilos.find((item) => item.chave === estiloInicial)
  const estilo = escolhido ?? estilos[0]
  const aparenciaBase = aparenciaInicial(tipo, segmentoValido)
  return {
    versao: 1,
    nome,
    tipo,
    segmento: segmentoValido,
    paginas: [{
      id: idNovo('pagina'),
      titulo: 'Início',
      slug: '/',
      secoes: sugestao.secoes.map((secao) => criarSecao(secao.titulo, secao.componentes)),
    }],
    aparencia: estilo ? aplicarEstiloInicial(aparenciaBase, estilo, Boolean(escolhido)) : aparenciaBase,
  }
}

function ehTipoDeSite(valor: unknown): valor is TipoDeSite {
  return typeof valor === 'string' && (TIPOS_DE_SITE as readonly string[]).includes(valor)
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor)
}

function ehWebsiteDocument(valor: unknown): valor is WebsiteDocument {
  if (!ehRegistro(valor)) return false
  const site = valor
  if (site.versao !== 1 || typeof site.nome !== 'string' || !ehTipoDeSite(site.tipo)) return false
  if (typeof site.segmento !== 'string' || !Array.isArray(site.paginas) || !site.aparencia) return false
  const paginasValidas = site.paginas.every((paginaValor: unknown) => {
    if (!ehRegistro(paginaValor) || typeof paginaValor.id !== 'string'
      || typeof paginaValor.titulo !== 'string' || typeof paginaValor.slug !== 'string'
      || !Array.isArray(paginaValor.secoes)) return false
    return paginaValor.secoes.every((secaoValor: unknown) => {
      if (!ehRegistro(secaoValor) || typeof secaoValor.id !== 'string'
        || typeof secaoValor.titulo !== 'string' || typeof secaoValor.visivel !== 'boolean'
        || !Array.isArray(secaoValor.componentes)) return false
      return secaoValor.componentes.every((componenteValor: unknown) => {
        if (!ehRegistro(componenteValor) || typeof componenteValor.id !== 'string'
          || typeof componenteValor.tipo !== 'string'
          || !(TIPOS_DE_COMPONENTE as readonly string[]).includes(componenteValor.tipo)
          || typeof componenteValor.titulo !== 'string' || typeof componenteValor.texto !== 'string'
          || typeof componenteValor.link !== 'string' || typeof componenteValor.midia !== 'string'
          || typeof componenteValor.preco !== 'string' || !Array.isArray(componenteValor.itens)) return false
        return componenteValor.itens.every((item: unknown) => typeof item === 'string')
      })
    })
  })
  if (!ehRegistro(site.aparencia)) return false
  const aparencia = site.aparencia
  return paginasValidas
    && typeof aparencia.corDeFundo === 'string'
    && typeof aparencia.corDoTexto === 'string'
    && typeof aparencia.corDosTitulos === 'string'
    && typeof aparencia.corDeDestaque === 'string'
    && typeof aparencia.larguraMaxima === 'number'
    && typeof aparencia.espacamento === 'number'
}

function textoLegado(valor: unknown) {
  return typeof valor === 'string'
    ? valor.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 2000)
    : ''
}

export function obterSite(
  website: unknown,
  prototypeState: Record<string, string> | undefined,
  nomeDoPerfil = '',
): WebsiteDocument {
  if (ehWebsiteDocument(website)) {
    return {
      ...website,
      aparencia: {
        ...aparenciaInicial(website.tipo, website.segmento),
        ...DINAMISMO_NEUTRO,
        ...website.aparencia,
        posicaoDoFundo: website.aparencia.posicaoDoFundo ?? 'centro',
        ajusteDoFundo: website.aparencia.ajusteDoFundo ?? 'cobrir',
      },
    }
  }

  let legado: Record<string, any> = {}
  try {
    const bruto = prototypeState?.ana_portfolio_editor_v106
    const interpretado: unknown = bruto ? JSON.parse(bruto) : {}
    if (interpretado && typeof interpretado === 'object') legado = interpretado as Record<string, any>
  } catch {
    legado = {}
  }

  const tipo = ehTipoDeSite(legado.tipo) ? legado.tipo : 'branco'
  const site = criarSite(tipo, typeof legado.segmento === 'string' ? legado.segmento : '', String(legado.identity?.name || nomeDoPerfil))
  const secoesPersonalizadas = Array.isArray(legado.customSections)
    ? legado.customSections.filter((secao: any) => secao && typeof secao === 'object')
    : []

  if (secoesPersonalizadas.length) {
    const pagina = site.paginas[0]
    pagina.secoes.push(...secoesPersonalizadas.map((secao: any) => ({
      id: typeof secao.id === 'string' ? secao.id : idNovo('secao'),
      titulo: textoLegado(secao.title) || 'Seção',
      visivel: true,
      componentes: [{
        ...criarComponente('texto'),
        exemplo: false,
        titulo: textoLegado(secao.title) || 'Texto',
        texto: textoLegado(secao.body),
      }],
    })))
  }

  if (Object.keys(legado).length) site.legacyBackup = JSON.stringify(legado)
  return site
}

// ---------- Contraste (WCAG): avisa e corrige texto ilegível sobre o fundo ----------

export function razaoDeContraste(corA: string, corB: string) {
  const [la, lb] = [luminancia(corA), luminancia(corB)]
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

type CamposDeFundo = Pick<AparenciaDoSite, 'tipoDeFundo' | 'corDeFundo' | 'imagemDeFundo' | 'inicioDoDegrade' | 'fimDoDegrade' | 'corSobreposta' | 'opacidadeSobreposta'>

const COR_ESCURA = '#111827'
const COR_CLARA = '#f9fafb'

// Cores que o fundo pode ter atrás do texto, no pior caso. Foto: não dá para medir, então
// supomos tons médios; a sobreposição colorida é misturada por cima.
export function coresDoFundo(fundo: CamposDeFundo): string[] {
  const tipo = fundo.tipoDeFundo
  let base: string[]
  if (tipo === 'degrade' || tipo === 'degrade-radial' || tipo === 'animado') base = [fundo.inicioDoDegrade, fundo.fimDoDegrade]
  else if (tipo === 'estrelas') base = [fundo.corDeFundo, fundo.inicioDoDegrade, fundo.fimDoDegrade]
  else if ((tipo === 'imagem' || tipo === 'gif' || tipo === 'video') && fundo.imagemDeFundo) base = ['#6b6b6b', '#9a9a9a']
  else base = [fundo.corDeFundo]
  const opacidade = Math.max(0, Math.min(1, fundo.opacidadeSobreposta || 0))
  return opacidade > 0 ? base.map((cor) => misturarCores(cor, fundo.corSobreposta || '#000000', opacidade)) : base
}

function piorContraste(texto: string, fundos: string[]) {
  return Math.min(...fundos.map((fundo) => razaoDeContraste(texto, fundo)))
}

export interface AvisoDeContraste {
  // 'site' ou o id da seção afetada.
  alvo: string
  onde: string
  razao: number
  minimo: number
  oQue: 'texto' | 'titulos'
}

function fundoDaSecaoParaContraste(site: WebsiteDocument, estilo: EstiloDoSite | undefined): string[] {
  const a = site.aparencia
  if (estilo?.tipoDeFundo) {
    return coresDoFundo({
      tipoDeFundo: estilo.tipoDeFundo,
      corDeFundo: estilo.corDeFundo ?? a.corDeFundo,
      imagemDeFundo: estilo.imagemDeFundo ?? '',
      inicioDoDegrade: estilo.inicioDoDegrade ?? a.inicioDoDegrade,
      fimDoDegrade: estilo.fimDoDegrade ?? a.fimDoDegrade,
      corSobreposta: estilo.corSobreposta ?? '#000000',
      opacidadeSobreposta: estilo.opacidadeSobreposta ?? 0,
    })
  }
  if (estilo?.corDeFundo) return [estilo.corDeFundo]
  return coresDoFundo(a)
}

export function avisosDeContraste(site: WebsiteDocument): AvisoDeContraste[] {
  const a = site.aparencia
  const avisos: AvisoDeContraste[] = []
  const conferir = (alvo: string, onde: string, fundos: string[], texto: string, titulos: string) => {
    const razaoTexto = piorContraste(texto, fundos)
    if (razaoTexto < 4.5) avisos.push({ alvo, onde, razao: razaoTexto, minimo: 4.5, oQue: 'texto' })
    const razaoTitulos = piorContraste(titulos, fundos)
    if (razaoTitulos < 3) avisos.push({ alvo, onde, razao: razaoTitulos, minimo: 3, oQue: 'titulos' })
  }
  conferir('site', 'Site inteiro', coresDoFundo(a), a.corDoTexto, a.corDosTitulos)
  for (const pagina of site.paginas) {
    for (const secao of pagina.secoes) {
      const e = secao.estilo
      if (!e || !(e.tipoDeFundo || e.corDeFundo || e.corDoTexto || e.corDosTitulos)) continue
      conferir(secao.id, `Seção “${secao.titulo || 'sem nome'}”`, fundoDaSecaoParaContraste(site, e), e.corDoTexto ?? a.corDoTexto, e.corDosTitulos ?? a.corDosTitulos)
    }
  }
  return avisos
}

// Escolhe a cor de texto que mais contrasta com o fundo; se ainda faltar (foto), escurece/clareia a sobreposição.
function textoLegivel(fundo: CamposDeFundo, titulos: string, ajustarSobreposicao = true) {
  const fundos = coresDoFundo(fundo)
  const escuro = piorContraste(COR_ESCURA, fundos)
  const claro = piorContraste(COR_CLARA, fundos)
  const usarClaro = claro > escuro
  let sobreposta = fundo
  const ehFoto = ['imagem', 'gif', 'video'].includes(fundo.tipoDeFundo) && Boolean(fundo.imagemDeFundo)
  if (ajustarSobreposicao && ehFoto && Math.max(escuro, claro) < 4.5) {
    for (const opacidade of [0.4, 0.5, 0.6, 0.7]) {
      sobreposta = { ...fundo, corSobreposta: usarClaro ? '#000000' : '#ffffff', opacidadeSobreposta: Math.max(opacidade, fundo.opacidadeSobreposta) }
      if (piorContraste(usarClaro ? COR_CLARA : COR_ESCURA, coresDoFundo(sobreposta)) >= 4.5) break
    }
  }
  const texto = usarClaro ? COR_CLARA : COR_ESCURA
  // Mantém a cor dos títulos da identidade quando ela já é legível; senão usa a mesma do texto.
  const titulosLegiveis = piorContraste(titulos, coresDoFundo(sobreposta)) >= 3
  return { texto, titulos: titulosLegiveis ? titulos : (usarClaro ? '#ffffff' : '#000000'), sobreposta }
}

// "Corrigir automaticamente": ajusta cor do texto e, em foto de fundo, a sobreposição. Só toca no que está ilegível.
export function corrigirContraste(site: WebsiteDocument, ajustarSobreposicao = true): WebsiteDocument {
  const avisos = avisosDeContraste(site)
  if (!avisos.length) return site
  const a = site.aparencia
  let proximo = site
  if (avisos.some((aviso) => aviso.alvo === 'site')) {
    const certo = textoLegivel(a, a.corDosTitulos, ajustarSobreposicao)
    proximo = {
      ...proximo,
      aparencia: {
        ...a,
        corDoTexto: certo.texto,
        corDosTitulos: certo.titulos,
        corSobreposta: certo.sobreposta.corSobreposta,
        opacidadeSobreposta: certo.sobreposta.opacidadeSobreposta,
      },
    }
  }
  const secoesComAviso = new Set(avisos.filter((aviso) => aviso.alvo !== 'site').map((aviso) => aviso.alvo))
  if (secoesComAviso.size) {
    proximo = {
      ...proximo,
      paginas: proximo.paginas.map((pagina) => ({
        ...pagina,
        secoes: pagina.secoes.map((secao) => {
          if (!secoesComAviso.has(secao.id) || !secao.estilo) return secao
          const e = secao.estilo
          const fundos = fundoDaSecaoParaContraste(proximo, e)
          const [primeiro] = fundos
          const certo = textoLegivel({
            tipoDeFundo: e.tipoDeFundo ?? 'solido',
            corDeFundo: e.corDeFundo ?? primeiro,
            imagemDeFundo: e.imagemDeFundo ?? '',
            inicioDoDegrade: e.inicioDoDegrade ?? proximo.aparencia.inicioDoDegrade,
            fimDoDegrade: e.fimDoDegrade ?? proximo.aparencia.fimDoDegrade,
            corSobreposta: e.corSobreposta ?? '#000000',
            opacidadeSobreposta: e.opacidadeSobreposta ?? 0,
          }, e.corDosTitulos ?? proximo.aparencia.corDosTitulos, ajustarSobreposicao)
          return {
            ...secao,
            estilo: {
              ...e,
              corDoTexto: certo.texto,
              corDosTitulos: certo.titulos,
              ...(e.tipoDeFundo ? { corSobreposta: certo.sobreposta.corSobreposta, opacidadeSobreposta: certo.sobreposta.opacidadeSobreposta } : {}),
            },
          }
        }),
      })),
    }
  }
  return proximo
}

// Quando a pessoa troca fundo ou paleta e o texto fica claramente ilegível (< 3:1), o texto acompanha sozinho.
export function acompanharFundo(site: WebsiteDocument): WebsiteDocument {
  const graves = avisosDeContraste(site).filter((aviso) => aviso.razao < 3)
  // Só o texto acompanha; a sobreposição da foto muda apenas quando a pessoa pede "Corrigir automaticamente".
  return graves.length ? corrigirContraste(site, false) : site
}

// ---------- Textos de exemplo ----------

export function contarExemplos(site: WebsiteDocument) {
  return site.paginas.flatMap((pagina) => pagina.secoes.flatMap((secao) => todosOsComponentes(secao.componentes))).filter((componente) => componente.exemplo).length
}

// Lista, para o aviso antes de publicar, onde ainda há texto de modelo.
export function listarExemplos(site: WebsiteDocument) {
  return site.paginas.flatMap((pagina) => pagina.secoes.flatMap((secao) =>
    todosOsComponentes(secao.componentes).filter((componente) => componente.exemplo).map((componente) => ({
      secao: secao.titulo || 'Seção sem nome',
      elemento: componente.titulo || componente.tipo,
    }))))
}

// Troca só os textos que a pessoa ainda não editou pelos do novo segmento (mesmo tipo de elemento, na ordem).
export function atualizarExemplosDoSegmento(site: WebsiteDocument, segmento: string): WebsiteDocument {
  const novo = criarSite(site.tipo, segmento, site.nome)
  const antigo = criarSite(site.tipo, site.segmento, site.nome)
  const disponiveis = novo.paginas[0].secoes.flatMap((secao) => secao.componentes)
  const titulosAntigos = antigo.paginas[0].secoes.map((secao) => secao.titulo)
  const titulosNovos = novo.paginas[0].secoes.map((secao) => secao.titulo)
  return {
    ...site,
    paginas: site.paginas.map((pagina, indicePagina) => ({
      ...pagina,
      secoes: pagina.secoes.map((secao) => {
        const posicao = titulosAntigos.indexOf(secao.titulo)
        const tituloDaSecao = indicePagina === 0 && posicao >= 0 && secao.componentes.some((componente) => componente.exemplo)
          && titulosNovos[posicao] ? titulosNovos[posicao] : secao.titulo
        return {
          ...secao,
          titulo: tituloDaSecao,
          componentes: secao.componentes.map((componente) => {
            if (!componente.exemplo) return componente
            const indice = disponiveis.findIndex((candidato) => candidato.tipo === componente.tipo)
            if (indice < 0) return componente
            const [modelo] = disponiveis.splice(indice, 1)
            return { ...componente, titulo: modelo.titulo, texto: modelo.texto, itens: modelo.itens, subtitulo: modelo.subtitulo, nota: modelo.nota, preco: modelo.preco, exemplo: true }
          }),
        }
      }),
    })),
  }
}

// ---------- Sites antigos do G3 Institucional e do Açaí da Thaís ----------
// Esses sites foram salvos antes de existirem os campos de acabamento. Por identificador da seção, estes padrões entregam
// exatamente o visual de antes; o que a pessoa preencher nos painéis (mesmo vazio ou 0) sempre vence.
const ACABAMENTO_DAS_SECOES_ANTIGAS: Record<string, Partial<EstiloDoSite>> = {
  'g3-abertura': { apresentacao: 'abertura-com-marca', rotuloSuperior: 'G3 / Engenharia de software', barraInferior: 'G3 / Desenvolvimento de software' },
  'g3-empresa': { rotuloNumerado: '01 / A EMPRESA', alturaMinima: 502, alturaMinimaNoCelular: 398 },
  'g3-produtos': { apresentacao: 'vitrine-de-paineis', rotuloNumerado: '02 / PRODUTOS', alturaMinima: 1577, alturaMinimaNoCelular: 2050 },
  'g3-tecnologia': { apresentacao: 'titulo-e-lista-numerada', rotuloNumerado: '03 / TECNOLOGIA', alturaMinima: 564, alturaMinimaNoCelular: 555 },
  'g3-fechamento': { apresentacao: 'fechamento-em-faixa', rotuloNumerado: '04 / G3', alturaMinima: 423, alturaMinimaNoCelular: 406, faixaEsquerda: 'G3 © 2026', faixaDireita: 'Estudo de identidade digital' },
  'acai-da-thais-inicio': { apresentacao: 'abertura-de-loja' },
}

export function estiloDaSecaoComAcabamento(secao: Pick<SecaoDoSite, 'id' | 'estilo'>): EstiloDoSite | undefined {
  const antigo = ACABAMENTO_DAS_SECOES_ANTIGAS[secao.id]
  return antigo ? { ...antigo, ...secao.estilo } : secao.estilo
}

// Sem o campo, a estrutura vem do acabamento das seções: abertura de loja = loja de cardápio; qualquer outro acabamento = institucional.
export function estruturaDoSite(aparencia: Pick<AparenciaDoSite, 'estruturaDoSite'>, secoes: Array<Pick<SecaoDoSite, 'id' | 'estilo'>>): EstruturaDoSite {
  if (aparencia.estruturaDoSite) return aparencia.estruturaDoSite
  const apresentacoes = secoes.map((secao) => estiloDaSecaoComAcabamento(secao)?.apresentacao)
  if (apresentacoes.includes('abertura-de-loja')) return 'loja-de-cardapio'
  if (apresentacoes.some((apresentacao) => apresentacao && apresentacao !== 'comum')) return 'institucional-em-colunas'
  return 'padrao'
}

// Título de abertura do Açaí antigo: sem o campo, a última linha da frase do modelo continua em destaque.
export function destacaUltimaLinha(componente: Pick<ComponenteDoSite, 'id' | 'titulo' | 'estilo'>): boolean {
  return componente.estilo?.destacarUltimaLinha ?? (componente.id === 'acai-da-thais-titulo' && componente.titulo === 'Chuva de sabor\nem cada copo.')
}

// Rodapé da loja de cardápio: o site antigo "Açaí da Thaís" sem os campos continua mostrando a marca de demonstração.
export function complementoEAvisoDoRodape(site: Pick<WebsiteDocument, 'nome' | 'rodape'>): { complemento: string; aviso: string } {
  const demonstracaoAntiga = site.nome === 'Açaí da Thaís'
  return {
    complemento: site.rodape?.complemento ?? (demonstracaoAntiga ? ' · Demonstração' : ''),
    aviso: site.rodape?.aviso ?? (demonstracaoAntiga ? 'Valores ilustrativos.' : ''),
  }
}
