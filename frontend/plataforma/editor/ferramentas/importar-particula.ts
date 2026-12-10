// Importa a imagem que vira partícula decorativa: PNG, WebP ou SVG.
// O SVG é o único formato que pode carregar código, então ele passa por um portão de texto
// (rejeita o que não é desenho), é limpo no DOM e é convertido em PNG: o site nunca guarda SVG.
// Só data: sai daqui: o site continua um documento só, e o canvas do hit-test do editor não fica tainted.

export const TIPOS_DE_PARTICULA = ['image/png', 'image/webp', 'image/svg+xml', 'image/jpeg'] as const
const LADO_MAXIMO = 256
const LIMITE_DE_CARACTERES = 650_000
const LIMITE_DO_SVG = 180_000
// O tamanho do arquivo é limitado antes de qualquer decodificação: decodificar gigante custa memória.
const LIMITE_DO_ARQUIVO = 3_000_000

export const MENSAGENS_DE_PARTICULA = {
  formato: 'Use uma imagem PNG, WebP, JPEG ou SVG.',
  svgPerigoso: 'Este SVG tem código ou referência externa, não só desenho. Salve como PNG e tente de novo.',
  svgInvalido: 'Este SVG não é um desenho válido.',
  grande: 'Esta imagem é grande demais para virar partícula. Use uma menor ou mais simples.',
  ilegivel: 'Não foi possível ler esta imagem. Ela pode estar corrompida.',
} as const

// ---------- Portão de texto (testável sem navegador) ----------
const PROIBIDO: Array<{ re: RegExp; motivo: keyof typeof MENSAGENS_DE_PARTICULA }> = [
  { re: /<!doctype/i, motivo: 'svgPerigoso' },
  { re: /<!entity/i, motivo: 'svgPerigoso' },
  { re: /<\s*script/i, motivo: 'svgPerigoso' },
  { re: /<\s*(iframe|embed|object|handler|listener|foreignobject)\b/i, motivo: 'svgPerigoso' },
  { re: /<\s*image\b/i, motivo: 'svgPerigoso' },
  { re: /\son[a-z]+\s*=/i, motivo: 'svgPerigoso' },
  { re: /javascript\s*:/i, motivo: 'svgPerigoso' },
  { re: /@import/i, motivo: 'svgPerigoso' },
  // Qualquer referência a algo fora do próprio arquivo (href/xlink:href/url) é bloqueada.
  { re: /(href|xlink:href)\s*=\s*["'](?!#)/i, motivo: 'svgPerigoso' },
  { re: /url\s*\(\s*["']?(?!#)(?:[a-z]+:|\/\/|\.\/|\/)/i, motivo: 'svgPerigoso' },
]

// Devolve a mensagem do primeiro problema encontrado, ou null quando o texto é só desenho.
export function bloqueioDoSvg(texto: string): string | null {
  const bruto = String(texto ?? '')
  if (!/<\s*svg[\s>/]/i.test(bruto)) return MENSAGENS_DE_PARTICULA.svgInvalido
  for (const { re, motivo } of PROIBIDO) if (re.test(bruto)) return MENSAGENS_DE_PARTICULA[motivo]
  return null
}

// ---------- Limpeza no DOM (segunda barreira) ----------
export function sanitizarSvg(texto: string): string {
  const bruto = String(texto ?? '')
  const impedimento = bloqueioDoSvg(bruto)
  if (impedimento) throw new Error(impedimento)
  if (bruto.length > LIMITE_DO_SVG) throw new Error(MENSAGENS_DE_PARTICULA.grande)
  if (typeof DOMParser === 'undefined') throw new Error(MENSAGENS_DE_PARTICULA.ilegivel)
  const doc = new DOMParser().parseFromString(bruto, 'image/svg+xml')
  if (doc.querySelector('parsererror')) throw new Error(MENSAGENS_DE_PARTICULA.svgInvalido)
  const raiz = doc.documentElement
  if (raiz.tagName.toLowerCase() !== 'svg') throw new Error(MENSAGENS_DE_PARTICULA.svgInvalido)
  // Sem tamanho próprio o navegador não dá largura à imagem e a partícula não aparece.
  if (!raiz.getAttribute('width') || !raiz.getAttribute('height')) {
    const partes = String(raiz.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number)
    const lado = (n: number) => (Number.isFinite(n) && n > 0 ? Math.min(1024, n) : 64)
    if (!raiz.getAttribute('width')) raiz.setAttribute('width', String(lado(partes[2])))
    if (!raiz.getAttribute('height')) raiz.setAttribute('height', String(lado(partes[3])))
  }
  for (const no of Array.from(doc.querySelectorAll('script,foreignObject,iframe,embed,object,image,handler,listener'))) no.remove()
  for (const el of Array.from(doc.querySelectorAll('*'))) {
    for (const attr of Array.from(el.attributes)) {
      const nome = attr.name.toLowerCase()
      const valor = attr.value.trim()
      // Sobra o desenho: nada de evento, nada de estilo embutido, nada de endereço externo.
      if (nome.startsWith('on') || nome === 'style') { el.removeAttribute(attr.name); continue }
      if ((nome === 'href' || nome === 'xlink:href' || nome === 'src') && !valor.startsWith('#')) el.removeAttribute(attr.name)
    }
  }
  const limpo = new XMLSerializer().serializeToString(raiz)
  if (limpo.length > LIMITE_DE_CARACTERES) throw new Error(MENSAGENS_DE_PARTICULA.grande)
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(limpo)
}

// ---------- Entrada do arquivo ----------
function lerComoTexto(arquivo: Blob) {
  return new Promise<string>((resolver, falhar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver(String(leitor.result))
    leitor.onerror = () => falhar(new Error(MENSAGENS_DE_PARTICULA.ilegivel))
    leitor.readAsText(arquivo)
  })
}

function lerComoDataUrl(arquivo: Blob) {
  return new Promise<string>((resolver, falhar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver(String(leitor.result))
    leitor.onerror = () => falhar(new Error(MENSAGENS_DE_PARTICULA.ilegivel))
    leitor.readAsDataURL(arquivo)
  })
}

// Carrega uma data: como imagem, com falha tratada (nunca fica pendurado).
function carregarImagem(endereco: string) {
  return new Promise<HTMLImageElement>((resolver, falhar) => {
    const imagem = new Image()
    imagem.onload = () => { imagem.onload = null; imagem.onerror = null; resolver(imagem) }
    imagem.onerror = () => { imagem.onload = null; imagem.onerror = null; falhar(new Error(MENSAGENS_DE_PARTICULA.ilegivel)) }
    imagem.src = endereco
  })
}

// Desenha em canvas no tamanho que a partícula usa, sempre PNG para manter a transparência.
async function paraPng(fonte: HTMLImageElement | ImageBitmap, tipo: string): Promise<string> {
  const larguraOriginal = 'naturalWidth' in fonte ? fonte.naturalWidth : fonte.width
  const alturaOriginal = 'naturalHeight' in fonte ? fonte.naturalHeight : fonte.height
  if (!larguraOriginal || !alturaOriginal) throw new Error(MENSAGENS_DE_PARTICULA.ilegivel)
  const escala = Math.min(1, LADO_MAXIMO / Math.max(larguraOriginal, alturaOriginal))
  const tela = document.createElement('canvas')
  tela.width = Math.max(1, Math.round(larguraOriginal * escala))
  tela.height = Math.max(1, Math.round(alturaOriginal * escala))
  tela.getContext('2d')!.drawImage(fonte as CanvasImageSource, 0, 0, tela.width, tela.height)
  const endereco = tela.toDataURL(tipo === 'image/webp' ? 'image/webp' : 'image/png')
  if (endereco.length > LIMITE_DE_CARACTERES) throw new Error(MENSAGENS_DE_PARTICULA.grande)
  return endereco
}

// PNG e WebP entram direto quando já são pequenos; acima disso são reduzidos no próprio formato.
async function reduzirRaster(arquivo: File, tipo: string): Promise<string> {
  const bitmap = await createImageBitmap(arquivo).catch(() => { throw new Error(MENSAGENS_DE_PARTICULA.ilegivel) })
  try {
    if (tipo !== 'image/jpeg' && bitmap.width <= LADO_MAXIMO && bitmap.height <= LADO_MAXIMO && arquivo.size <= Math.floor((LIMITE_DE_CARACTERES-50)*.75)) {
      return await lerComoDataUrl(arquivo)
    }
    return await paraPng(bitmap, tipo)
  } finally {
    bitmap.close()
  }
}

// SVG nunca é persistido como SVG: ele é limpo e virado PNG logo na importação.
// Assim o documento do site não guarda nada que o navegador possa executar, e o desenho deixa
// de depender do que cada navegador faz com um SVG sem tamanho próprio.
async function rasterizarSvg(texto: string): Promise<string> {
  const endereco = sanitizarSvg(texto)
  const imagem = await carregarImagem(endereco)
  try {
    return await paraPng(imagem, 'image/png')
  } finally {
    imagem.src = ''
  }
}

// Devolve o endereço data: que entra em `fragmentos.imagem`.
export async function importarParticula(arquivo: File): Promise<string> {
  const tipo = (arquivo.type || '').toLowerCase()
  if (!TIPOS_DE_PARTICULA.includes(tipo as typeof TIPOS_DE_PARTICULA[number])) {
    throw new Error(MENSAGENS_DE_PARTICULA.formato)
  }
  if (arquivo.size > LIMITE_DO_ARQUIVO) throw new Error(MENSAGENS_DE_PARTICULA.grande)
  if (tipo === 'image/svg+xml') return await rasterizarSvg(await lerComoTexto(arquivo))
  return await reduzirRaster(arquivo, tipo)
}
