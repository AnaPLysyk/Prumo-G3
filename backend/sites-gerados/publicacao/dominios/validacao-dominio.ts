// Validação e normalização de nomes de domínio personalizados.

/** Caracteres permitidos em cada label de um domínio (ASCII). */
const LABEL_REGEX = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/

/** TLDs comuns para validação básica (não exaustiva — o DNS é a fonte da verdade). */
const TLD_REGEX = /^[a-z]{2,}$/

/**
 * Normaliza o nome do domínio: remove protocolo, trailing slashes, porta, fragmento,
 * converte para minúsculas e remove www. inicial (será tratado como redirecionamento).
 */
export function normalizarDominio(nome: string): string {
  let dominio = nome.trim().toLowerCase()
  // Remove protocolo
  dominio = dominio.replace(/^https?:\/\//, '')
  // Remove path, query string e fragmento
  dominio = dominio.split('/')[0]
  dominio = dominio.split('?')[0]
  dominio = dominio.split('#')[0]
  // Remove porta
  dominio = dominio.split(':')[0]
  // Remove www. inicial (será tratado como redirecionamento separado)
  dominio = dominio.replace(/^www\./, '')
  // Remove trailing dots
  dominio = dominio.replace(/\.+$/, '')
  return dominio
}

/**
 * Valida o formato do domínio. Não verifica se o domínio existe ou está configurado —
 * isso é feito pela verificação DNS.
 */
export function dominioValido(nome: string): { valido: boolean; motivo?: string } {
  const normalizado = normalizarDominio(nome)

  if (!normalizado || normalizado.length === 0) {
    return { valido: false, motivo: 'Informe um domínio.' }
  }

  if (normalizado.length > 253) {
    return { valido: false, motivo: 'Domínio muito longo (máximo 253 caracteres).' }
  }

  const labels = normalizado.split('.')

  if (labels.length < 2) {
    return { valido: false, motivo: 'Domínio inválido. Informe um domínio completo (ex.: marca.com.br).' }
  }

  // Valida cada label
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) {
      return { valido: false, motivo: `Parte do domínio inválida: "${label}".` }
    }
    if (!LABEL_REGEX.test(label)) {
      return { valido: false, motivo: `Parte do domínio com caracteres inválidos: "${label}". Use apenas letras, números e hífens.` }
    }
  }

  // Valida o TLD
  const tld = labels[labels.length - 1]
  if (!TLD_REGEX.test(tld)) {
    return { valido: false, motivo: `Extensão de domínio inválida: ".${tld}".` }
  }

  // Bloqueia domínios reservados ou internos
  const bloqueados = new Set([
    'localhost', 'local', 'internal', 'intranet',
    'example.com', 'example.org', 'example.net',
    'invalid', 'test', 'localdomain',
  ])
  if (bloqueados.has(normalizado) || normalizado.endsWith('.local') || normalizado.endsWith('.invalid') || normalizado.endsWith('.test')) {
    return { valido: false, motivo: 'Este domínio é reservado e não pode ser utilizado.' }
  }

  // Bloqueia subdomínios do próprio Prumo G3 (domínio oficial da plataforma)
  // Isso é verificado no serviço, não aqui, porque depende da configuração.

  return { valido: true }
}

/**
 * Determina se o domínio é apex (raiz) ou subdomínio.
 * Apex: marca.com.br (2 ou 3 labels dependendo do TLD).
 * Subdomínio: www.marca.com.br, loja.marca.com.br.
 *
 * Heurística simples: se tem mais de 2 labels (ou 3 para TLDs compostos como .com.br), é subdomínio.
 * Para TLDs compostos, usamos uma lista curta de sufixos públicos conhecidos.
 */
export function tipoDeDominio(nome: string): 'apex' | 'subdomain' {
  const normalizado = normalizarDominio(nome)
  const labels = normalizado.split('.')

  // Sufixos compostos conhecidos (Brasil e outros)
  const sufixosCompostos = new Set([
    'com.br', 'net.br', 'org.br', 'gov.br', 'edu.br',
    'co.uk', 'org.uk', 'net.uk',
    'com.au', 'net.au', 'org.au',
    'co.jp', 'or.jp', 'ne.jp',
    'com.mx', 'net.mx', 'org.mx',
    'co.nz', 'net.nz', 'org.nz',
  ])

  if (labels.length >= 3) {
    const possivelSufixo = labels.slice(-2).join('.')
    if (sufixosCompostos.has(possivelSufixo)) {
      // Para TLDs compostos: apex tem 3 labels (marca.com.br), subdomínio tem 4+ (www.marca.com.br)
      return labels.length > 3 ? 'subdomain' : 'apex'
    }
  }

  // Para TLDs simples: apex tem 2 labels (marca.com), subdomínio tem 3+ (www.marca.com)
  return labels.length > 2 ? 'subdomain' : 'apex'
}

/** Gera um código aleatório para verificação de propriedade via DNS TXT. */
export function gerarCodigoVerificacao(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const partes: string[] = []
  for (let i = 0; i < 3; i++) {
    let parte = ''
    for (let j = 0; j < 8; j++) {
      parte += chars[Math.floor(Math.random() * chars.length)]
    }
    partes.push(parte)
  }
  return `prumo-${partes.join('-')}`
}
