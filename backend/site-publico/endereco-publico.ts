// Endereço público do site (/p/<endereco>): normalização, validação e palavras reservadas.
// O identificador interno do site (UUID) nunca muda; só o endereço público pode ser personalizado.

export const TAMANHO_MINIMO_DO_ENDERECO = 3
export const TAMANHO_MAXIMO_DO_ENDERECO = 60

// Rotas da plataforma, áreas administrativas e termos que não podem virar endereço de um site.
// 'ana' é o site da administradora; os demais evitam colisão com páginas e APIs existentes.
const PALAVRAS_RESERVADAS = new Set([
  'ana', 'admin', 'administracao', 'administradora', 'api', 'app', 'assets', 'auth', 'ajuda',
  'cadastro', 'comercial', 'conta', 'contato', 'docs', 'editor', 'exemplos', 'login', 'logout',
  'documentacao', 'me', 'oficial', 'p', 'painel', 'pix', 'planos', 'privacidade', 'prototipo', 'prumo', 'root',
  'senha', 'seguranca', 'sistema', 'site-generico', 'sitemap', 'assinatura', 'suporte', 'termos', 'www',
])

/** Maiúsculas, espaços e acentos viram um slug: "Meu Portfólio!" → "meu-portfolio". */
export function normalizarEndereco(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, TAMANHO_MAXIMO_DO_ENDERECO)
    .replace(/-+$/g, '')
}

/** Devolve a mensagem do problema, ou null quando o slug pode ser usado (a disponibilidade é conferida à parte). */
export function problemaDoEndereco(endereco: string): string | null {
  if (!endereco) return 'Escolha um endereço com letras ou números.'
  if (endereco.length < TAMANHO_MINIMO_DO_ENDERECO) return `O endereço precisa ter pelo menos ${TAMANHO_MINIMO_DO_ENDERECO} caracteres.`
  if (endereco.length > TAMANHO_MAXIMO_DO_ENDERECO) return `O endereço pode ter no máximo ${TAMANHO_MAXIMO_DO_ENDERECO} caracteres.`
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(endereco)) return 'Use apenas letras minúsculas, números e hífens (sem hífen no início ou no fim).'
  if (PALAVRAS_RESERVADAS.has(endereco)) return 'Este endereço é reservado pela plataforma. Escolha outro.'
  return null
}

// Rotas do produto nunca podem ser interpretadas como sites de clientes.
const ROTAS_DA_PLATAFORMA = new Set(['exemplos','documentacao','planos','termos','privacidade','api','assets','docs','auth','admin','administracao','app','editor','login','logout','conta','me','p','prototipo','site-generico','sitemap'])
// Formato que todo endereço de site guardado respeita: minúsculas, números e hífens entre palavras.
export function enderecoComFormatoValido(endereco: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(endereco) && endereco.length <= 80
}
export function enderecoNaRaiz(endereco: string): boolean {
  return enderecoComFormatoValido(endereco) && !ROTAS_DA_PLATAFORMA.has(endereco)
}
export function caminhoPublico(endereco: string): string {
  return (enderecoNaRaiz(endereco) ? '/' : '/p/') + encodeURIComponent(endereco)
}
