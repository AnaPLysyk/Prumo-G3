// O editor guarda o estado visual do site (prototypeState) como texto, e o navegador de quem
// visita o site o reaplica com innerHTML. Sem filtro, uma conta poderia gravar
// <img onerror=...> e executar script no navegador de todo visitante.
//
// Estratégia: nunca confiar no HTML recebido. Ele é lido como uma sequência de tags e o texto
// de saída é reconstruído só com tags, atributos e propriedades de estilo conhecidos.
// Tudo o que não está na lista é descartado ou escapado.

const TAGS_PERMITIDAS = new Set([
  'a', 'article', 'b', 'blockquote', 'br', 'div', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'i', 'li', 'ol', 'p', 'section', 'small', 'span', 'strong', 'sub', 'sup', 'u', 'ul',
])

// Tags cujo conteúdo não é texto de verdade: some junto com a tag.
const TAGS_COM_CONTEUDO_DESCARTADO = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'textarea',
  'title', 'xmp', 'svg', 'math',
])

const PROPRIEDADES_DE_ESTILO = new Set([
  'width', 'max-width', 'min-width', 'height', 'max-height', 'flex-basis',
  'left', 'top', 'right', 'bottom', 'transform',
  'padding', 'padding-inline', 'padding-block', 'margin', 'margin-inline', 'margin-block',
  'font-size', 'font-family', 'font-weight', 'font-style', 'line-height', 'letter-spacing',
  'text-align', 'text-decoration', 'text-transform',
  'color', 'background-color', '-webkit-text-fill-color',
])

const VALOR_DE_ESTILO_PERIGOSO = /url\s*\(|expression|javascript|@import|behavior|[<>{}\\]|\/\*/i
const VALOR_DE_LINK_PERMITIDO = /^(https?:\/\/|mailto:|tel:|#)[^\s]*$/i
const VALOR_DE_IMAGEM_PERMITIDO = /^(https?:\/\/[^\s]+|data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+)$/i
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/y
const ATRIBUTO = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g

function escaparAtributo(valor: string) {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function sanitizarEstilo(estilo: string): string {
  const aceitos: string[] = []
  for (const declaracao of String(estilo).split(';')) {
    const separador = declaracao.indexOf(':')
    if (separador < 0) continue
    const nome = declaracao.slice(0, separador).trim().toLowerCase()
    const valor = declaracao.slice(separador + 1).trim()
    if (!valor || valor.length > 200 || VALOR_DE_ESTILO_PERIGOSO.test(valor)) continue

    const ehVariavelDoEditor = /^--[a-z0-9-]{1,60}$/.test(nome)
    const posicaoSegura = nome === 'position' && /^(relative|static)$/i.test(valor)
    const displaySeguro =
      nome === 'display' && /^(none|block|inline|inline-block|flex|grid)(\s*!important)?$/i.test(valor)
    if (PROPRIEDADES_DE_ESTILO.has(nome) || ehVariavelDoEditor || posicaoSegura || displaySeguro) {
      aceitos.push(`${nome}: ${valor}`)
    }
  }
  return aceitos.join('; ')
}

function atributoPermitido(tag: string, nome: string, valor: string): string | null {
  if (nome === 'class') return /^[\w\s:-]{0,200}$/.test(valor) ? valor : null
  // O editor localiza os campos de contato por id (ex.: portfolioWhatsappTextV90). Qualquer outro
  // id é descartado, senão uma conta poderia reaproveitar o id de um elemento da própria página.
  if (nome === 'id') return /^portfolio[A-Z][A-Za-z]*V\d{2,3}$/.test(valor) ? valor : null
  if (nome === 'style') {
    const limpo = sanitizarEstilo(valor)
    return limpo || null
  }
  if (nome === 'href' && tag === 'a') return VALOR_DE_LINK_PERMITIDO.test(valor.trim()) ? valor.trim() : null
  if (nome === 'target' && tag === 'a') return valor === '_blank' ? valor : null
  if (nome === 'contenteditable') return valor === 'true' || valor === 'false' ? valor : null
  if (nome === 'title' || nome === 'aria-label' || nome === 'lang') return valor.slice(0, 200)
  if (/^data-[a-z0-9-]{1,60}$/.test(nome)) return /^[\w\s.:/#%-]{0,200}$/.test(valor) ? valor : null
  return null
}

function montarTagDeAbertura(tag: string, atributosBrutos: string) {
  const atributos: string[] = []
  let abreEmNovaAba = false
  for (const encontrado of atributosBrutos.matchAll(ATRIBUTO)) {
    const nome = encontrado[1].toLowerCase()
    const valor = encontrado[2] ?? encontrado[3] ?? encontrado[4] ?? ''
    const aceito = atributoPermitido(tag, nome, valor)
    if (aceito === null) continue
    if (nome === 'target') abreEmNovaAba = true
    atributos.push(`${nome}="${escaparAtributo(aceito)}"`)
  }
  if (abreEmNovaAba) atributos.push('rel="noopener noreferrer"')
  return atributos.length ? `<${tag} ${atributos.join(' ')}>` : `<${tag}>`
}

export function sanitizarHtml(entrada: string): string {
  let saida = ''
  let posicao = 0

  while (posicao < entrada.length) {
    const inicioDaTag = entrada.indexOf('<', posicao)
    if (inicioDaTag < 0) {
      saida += entrada.slice(posicao).replace(/>/g, '&gt;')
      break
    }
    saida += entrada.slice(posicao, inicioDaTag).replace(/>/g, '&gt;')

    TAG.lastIndex = inicioDaTag
    const tag = TAG.exec(entrada)
    if (!tag) {
      // "<" solto, comentário ou tag mal formada: vira texto.
      saida += '&lt;'
      posicao = inicioDaTag + 1
      continue
    }

    const fechando = tag[1] === '/'
    const nome = tag[2].toLowerCase()
    posicao = inicioDaTag + tag[0].length

    if (TAGS_COM_CONTEUDO_DESCARTADO.has(nome) && !fechando) {
      const fim = entrada.toLowerCase().indexOf(`</${nome}`, posicao)
      if (fim < 0) {
        posicao = entrada.length
      } else {
        const fimDaTagDeFechamento = entrada.indexOf('>', fim)
        posicao = fimDaTagDeFechamento < 0 ? entrada.length : fimDaTagDeFechamento + 1
      }
      continue
    }

    if (!TAGS_PERMITIDAS.has(nome)) continue
    saida += fechando ? `</${nome}>` : montarTagDeAbertura(nome, tag[3])
  }

  return saida
}

function sanitizarUrlDeLink(valor: unknown) {
  if (typeof valor !== 'string' || !/^https?:\/\/\S+$/i.test(valor.trim())) return ''
  // Versões antigas do editor salvavam o endereço da própria página quando o link estava vazio.
  if (/\/prototipo\.html\/?$/i.test(valor.trim().split(/[?#]/)[0])) return ''
  return valor.trim()
}

function sanitizarEstadoDoEditor(bruto: string) {
  let estado: any
  try {
    estado = JSON.parse(bruto)
  } catch {
    return bruto
  }
  if (!estado || typeof estado !== 'object') return bruto

  if (Array.isArray(estado.fields)) {
    estado.fields = estado.fields
      .filter((campo: any) => campo && typeof campo === 'object')
      .map((campo: any) => ({
        key: typeof campo.key === 'string' ? campo.key.slice(0, 200) : '',
        html: sanitizarHtml(typeof campo.html === 'string' ? campo.html : ''),
        style: sanitizarEstilo(typeof campo.style === 'string' ? campo.style : ''),
      }))
  }

  if (estado.links && typeof estado.links === 'object') {
    for (const chave of Object.keys(estado.links)) {
      estado.links[chave] = sanitizarUrlDeLink(estado.links[chave])
    }
  }

  const foto = estado.identity?.photo
  if (typeof foto === 'string' && foto && !VALOR_DE_IMAGEM_PERMITIDO.test(foto)) {
    estado.identity.photo = ''
  }

  return JSON.stringify(estado)
}

/** Devolve uma cópia do estado visual com todo HTML, estilo e link reescritos de forma segura. */
export function sanitizarEstadoVisual(estado?: Record<string, string>) {
  if (!estado) return estado

  const limpo: Record<string, string> = {}
  for (const [chave, valor] of Object.entries(estado)) {
    if (typeof valor !== 'string') continue
    if (chave === 'ana_portfolio_editor_v106') limpo[chave] = sanitizarEstadoDoEditor(valor)
    else if (chave === 'ana_portfolio_custom_builder_v156') limpo[chave] = sanitizarHtml(valor)
    else limpo[chave] = valor
  }
  return limpo
}
