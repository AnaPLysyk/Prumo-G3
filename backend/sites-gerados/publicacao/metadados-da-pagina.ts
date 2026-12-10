import { caminhoPublico } from './endereco-publico.js'
import type { ComponenteDoSite, PortfolioDocument } from '../../compartilhado/tipos.js'

// O HTML de /p/:endereco nasce com a identidade do portfólio da Ana (título, Open Graph,
// canonical). Rastreadores e prévias de compartilhamento não executam JavaScript, então
// a troca precisa acontecer aqui, antes de a página sair do servidor.

function escapar(texto: string) {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function resumir(texto: string, limite: number) {
  const limpo = texto.replace(/\s+/g, ' ').trim()
  return limpo.length <= limite ? limpo : `${limpo.slice(0, limite - 1).trimEnd()}…`
}

// Primeiro texto real entre os elementos, na ordem da página; olha também o que está dentro de cartões, colunas etc.
function primeiroTexto(componentes: ComponenteDoSite[]): string | null {
  for (const componente of componentes) {
    if (componente.exemplo) continue
    if (componente.texto?.trim()) return componente.texto
    const dentro = primeiroTexto(componente.filhos ?? [])
    if (dentro) return dentro
  }
  return null
}

// A descrição vem do primeiro texto real do site; textos de exemplo ficam de fora.
function descricaoDoSite(conteudo: PortfolioDocument, nome: string) {
  for (const pagina of conteudo.website?.paginas ?? []) {
    for (const secao of pagina.secoes) {
      const texto = primeiroTexto(secao.componentes)
      if (texto) return resumir(texto, 160)
    }
  }
  return `Site ${nome}.`
}

export function metadadosDoSite(
  conteudo: PortfolioDocument | undefined,
  endereco: string,
  origem: string,
) {
  const url = `${origem}${caminhoPublico(endereco)}`
  const site = conteudo?.website
  const nome = resumir(site?.nome || conteudo?.profile?.name || 'Site', 70)
  const descricao = conteudo ? descricaoDoSite(conteudo, nome) : `Site ${nome}.`
  // Imagem embutida (data:) não serve para compartilhamento; só logo com endereço http(s).
  const imagem = site?.logo && /^https?:\/\//.test(site.logo) ? site.logo : undefined
  // O ícone da aba, quando tem endereço http(s), vale mais que o logotipo; importado (data:) só entra via JavaScript.
  const icone = site?.icone && /^https?:\/\//.test(site.icone) ? site.icone : imagem

  const linhas = [
    `<title>${escapar(nome)}</title>`,
    `<meta name="description" content="${escapar(descricao)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:site_name" content="${escapar(nome)}" />`,
    `<meta property="og:title" content="${escapar(nome)}" />`,
    `<meta property="og:description" content="${escapar(descricao)}" />`,
    `<meta property="og:url" content="${escapar(url)}" />`,
    `<link rel="canonical" href="${escapar(url)}" />`,
  ]
  if (imagem) {
    linhas.push(
      `<meta property="og:image" content="${escapar(imagem)}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
    )
  } else {
    linhas.push(`<meta name="twitter:card" content="summary" />`)
  }
  linhas.push(`<link rel="icon" href="${escapar(icone ?? 'data:,')}" />`)
  // Rascunho nunca publicado não deve ser indexado.
  if (!conteudo) linhas.push(`<meta name="robots" content="noindex" />`)
  return linhas.join('\n    ')
}

// Remove os metadados fixos do portfólio da Ana e coloca os do site no lugar.
export function aplicarMetadadosNoHtml(html: string, metadados: string) {
  const semMetadadosFixos = html
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name="description"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:[^"]*"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
    // O ícone do Prumo é só da plataforma: o site de cada pessoa usa o ícone dele (ou nenhum).
    .replace(/<link\s+rel="icon"[^>]*>\s*/gi, '')
  return semMetadadosFixos.replace('</head>', `    ${metadados}\n  </head>`)
}
