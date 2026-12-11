import { caminhoPublico } from './endereco-publico.js'
import type { ComponenteDoSite, PortfolioDocument } from '../../compartilhado/tipos.js'

// Metadados Open Graph e SEO de cada site publicado.
// Rastreadores (LinkedIn, WhatsApp, Facebook, Slack, buscadores) não executam JavaScript;
// o HTML precisa sair do servidor já com title, description, og:image e canonical corretos.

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

// Coleta todos os textos reais do site, na ordem de aparição.
function todosOsTextos(componentes: ComponenteDoSite[]): string[] {
  const resultados: string[] = []
  for (const componente of componentes) {
    if (componente.exemplo) continue
    if (componente.texto?.trim()) resultados.push(componente.texto.trim())
    resultados.push(...todosOsTextos(componente.filhos ?? []))
  }
  return resultados
}

// Descrição natural do site: campo configurado > textos reais do site > fallback mínimo.
// Sem preenchimento artificial — o que o site diz é o que aparece.
function descricaoDoSite(conteudo: PortfolioDocument, nome: string, descricaoConfigurada?: string): string {
  if (descricaoConfigurada?.trim()) return resumir(descricaoConfigurada.trim(), 160)
  const textos: string[] = []
  for (const pagina of conteudo.website?.paginas ?? []) {
    for (const secao of pagina.secoes) {
      textos.push(...todosOsTextos(secao.componentes))
    }
  }
  if (textos.length === 0) return `Site ${nome} publicado no Prumo G3.`
  // Combina os primeiros textos reais até 160 caracteres, sem forçar mínimo.
  let combinado = ''
  for (const texto of textos) {
    const candidato = combinado ? `${combinado} ${texto}` : texto
    if (candidato.length > 160) {
      combinado = resumir(candidato, 160)
      break
    }
    combinado = candidato
    if (combinado.length >= 80) break  // ponto de corte natural: já tem substância
  }
  return resumir(combinado, 160)
}

// Imagem de compartilhamento padrão para qualquer site sem capa configurada.
// 1200×630 PNG servido como arquivo estático na raiz do domínio.
function imagemPadrao(origem: string): string {
  return `${origem}/compartilhamento-padrao.png`
}

// Imagens específicas para endereços conhecidos que têm identidade própria.
function imagemEspecificaDoEndereco(endereco: string, origem: string): string | undefined {
  const imagens: Record<string, string> = {
    'ana': `${origem}/compartilhamento-ana.png`,
    'prumo-qa': `${origem}/compartilhamento-prumo-qa.png`,
  }
  return imagens[endereco]
}

// Resolve a imagem de compartilhamento:
// 1. Imagem configurada pelo editor (URL pública ou caminho absoluto).
// 2. Imagem específica do endereço (ana, prumo-qa).
// 3. Imagem padrão genérica do Prumo G3 (sempre presente, nunca vazio).
function imagemDoSite(
  conteudo: PortfolioDocument | undefined,
  endereco: string,
  origem: string,
): { url: string; alt: string; dimensoesReais: boolean } {
  const site = conteudo?.website
  const config = site?.compartilhamento
  const altPadrao = site?.nome || conteudo?.profile?.name || 'Site'
  // 1. Imagem configurada pelo editor.
  if (config?.imagem) {
    const url = /^https?:\/\//.test(config.imagem) ? config.imagem : `${origem}${config.imagem}`
    return { url, alt: config.imagemAlt || altPadrao, dimensoesReais: false }
  }
  // 2. Imagem específica do endereço.
  const especifica = imagemEspecificaDoEndereco(endereco, origem)
  if (especifica) return { url: especifica, alt: altPadrao, dimensoesReais: true }
  // 3. Imagem padrão genérica — todo site publicado tem pelo menos esta.
  return { url: imagemPadrao(origem), alt: altPadrao, dimensoesReais: true }
}

export function metadadosDoSite(
  conteudo: PortfolioDocument | undefined,
  endereco: string,
  origem: string,
) {
  const site = conteudo?.website
  const config = site?.compartilhamento
  const url = config?.urlCanonica || `${origem}${caminhoPublico(endereco)}`
  const nome = resumir(config?.titulo || site?.nome || conteudo?.profile?.name || 'Site', 70)
  const descricao = conteudo
    ? descricaoDoSite(conteudo, nome, config?.descricao)
    : `Site publicado no Prumo G3.`
  const imagem = imagemDoSite(conteudo, endereco, origem)
  // O ícone da aba: http(s) do site > favicon da plataforma.
  const icone = site?.icone && /^https?:\/\//.test(site?.icone) ? site.icone : (site?.logo && /^https?:\/\//.test(site.logo) ? site.logo : undefined)

  const linhas = [
    `<title>${escapar(nome)}</title>`,
    `<meta name="description" content="${escapar(descricao)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:site_name" content="Prumo G3" />`,
    `<meta property="og:title" content="${escapar(nome)}" />`,
    `<meta property="og:description" content="${escapar(descricao)}" />`,
    `<meta property="og:url" content="${escapar(url)}" />`,
    `<link rel="canonical" href="${escapar(url)}" />`,
    `<meta property="og:image" content="${escapar(imagem.url)}" />`,
    `<meta property="og:image:alt" content="${escapar(imagem.alt)}" />`,
  ]
  // Dimensões reais só para as imagens padrão (1200×630). Imagens do usuário
  // podem ter qualquer tamanho; declarar 1200×630 seria mentira.
  if (imagem.dimensoesReais) {
    linhas.push(
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
    )
  }
  linhas.push(`<meta name="twitter:card" content="summary_large_image" />`)
  linhas.push(`<link rel="icon" href="${escapar(icone ?? '/favicon.svg')}" />`)
  // Controle de indexação: respeita a configuração do editor; rascunho nunca publicado pede noindex.
  const indexacao = config?.indexacao ?? (conteudo ? 'index' : 'noindex')
  if (indexacao === 'noindex') linhas.push(`<meta name="robots" content="noindex" />`)
  return linhas.join('\n    ')
}

// Metadados da raiz institucional da plataforma (https://prumog3.onrender.com/).
// Não depende de nenhum site publicado; identifica o Prumo G3 como produto.
export function metadadosDaPlataforma(origem: string) {
  const url = `${origem}/`
  const nome = 'Prumo G3 | Criação de sites profissionais'
  const descricao = 'Crie sites profissionais sem código. Portfólios, lojas, cardápios e sites institucionais com assistente de IA, agendamento e domínio personalizado.'
  const imagem = `${origem}/compartilhamento-prumo-g3.png`
  return [
    `<title>${escapar(nome)}</title>`,
    `<meta name="description" content="${escapar(descricao)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:site_name" content="Prumo G3" />`,
    `<meta property="og:title" content="${escapar(nome)}" />`,
    `<meta property="og:description" content="${escapar(descricao)}" />`,
    `<meta property="og:url" content="${escapar(url)}" />`,
    `<meta property="og:image" content="${escapar(imagem)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="Prumo G3 — plataforma de criação de sites profissionais" />`,
    `<link rel="canonical" href="${escapar(url)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<link rel="icon" href="/favicon.svg" />`,
  ].join('\n    ')
}

// Remove os metadados fixos do HTML base e coloca os do site no lugar.
export function aplicarMetadadosNoHtml(html: string, metadados: string) {
  const semMetadadosFixos = html
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name="description"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:[^"]*"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="twitter:[^"]*"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
    // O ícone do Prumo é só da plataforma: o site de cada pessoa usa o ícone dele (ou nenhum).
    .replace(/<link\s+rel="icon"[^>]*>\s*/gi, '')
  return semMetadadosFixos.replace('</head>', `    ${metadados}\n  </head>`)
}
