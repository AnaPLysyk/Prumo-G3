// Realce de sintaxe leve para o visualizador de código: poucas regras, sem biblioteca.
// Cobre Gherkin (português) e TypeScript/JavaScript. Devolve, para cada linha, uma lista de trechos com classe.

export type Trecho = { texto: string; classe: '' | 'comentario' | 'texto' | 'palavra' | 'numero' | 'etiqueta' | 'passo' | 'titulo' }

const PALAVRAS_DE_CODIGO = new Set([
  'import', 'from', 'export', 'default', 'const', 'let', 'var', 'function', 'async', 'await', 'return', 'if', 'else', 'for', 'while', 'of', 'in',
  'new', 'class', 'extends', 'type', 'interface', 'try', 'catch', 'finally', 'throw', 'typeof', 'void', 'null', 'undefined', 'true', 'false', 'readonly', 'as',
])

// Ordem importa: a primeira regra que casa no início do restante da linha vence.
const REGRAS_DE_CODIGO: [Trecho['classe'], RegExp][] = [
  ['comentario', /^\/\/.*/],
  ['texto', /^(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)/],
  ['numero', /^\b\d[\d_.]*\b/],
  ['palavra', /^[A-Za-z_$][\w$]*/],
]

const PASSOS_GHERKIN = /^(\s*)(Dado|Quando|Então|Entao|E|Mas|Como|Quero|Para)(?=\s)/
const TITULOS_GHERKIN = /^(\s*)(Funcionalidade|Contexto|Esquema do Cenário|Cenário|Exemplos):/

// Textos entre aspas dentro do passo viram valores destacados.
const comValores = (texto: string): Trecho[] =>
  texto.split(/("[^"]*")/).filter(Boolean).map((parte) => ({ texto: parte, classe: /^".*"$/.test(parte) ? 'texto' : '' }))

function realcarGherkin(linha: string): Trecho[] {
  if (/^\s*#/.test(linha)) return [{ texto: linha, classe: 'comentario' }]
  if (/^\s*@/.test(linha)) return [{ texto: linha, classe: 'etiqueta' }]
  const titulo = linha.match(TITULOS_GHERKIN)
  if (titulo) return [{ texto: titulo[1], classe: '' }, { texto: titulo[2] + ':', classe: 'titulo' }, ...comValores(linha.slice(titulo[0].length))]
  const passo = linha.match(PASSOS_GHERKIN)
  if (passo) return [{ texto: passo[1], classe: '' }, { texto: passo[2], classe: 'passo' }, ...comValores(linha.slice(passo[0].length))]
  return comValores(linha)
}

function realcarLinhaDeCodigo(linha: string, dentroDeBloco: { aberto: boolean }): Trecho[] {
  const trechos: Trecho[] = []
  let resto = linha
  const juntar = (texto: string, classe: Trecho['classe']) => {
    const ultimo = trechos[trechos.length - 1]
    if (ultimo && ultimo.classe === classe) ultimo.texto += texto
    else trechos.push({ texto, classe })
  }
  while (resto.length) {
    if (dentroDeBloco.aberto) {
      const fim = resto.indexOf('*/')
      if (fim < 0) { juntar(resto, 'comentario'); break }
      juntar(resto.slice(0, fim + 2), 'comentario')
      resto = resto.slice(fim + 2)
      dentroDeBloco.aberto = false
      continue
    }
    if (resto.startsWith('/*')) { dentroDeBloco.aberto = true; juntar('/*', 'comentario'); resto = resto.slice(2); continue }
    let casou = false
    for (const [classe, regra] of REGRAS_DE_CODIGO) {
      const m = resto.match(regra)
      if (!m) continue
      juntar(m[0], classe === 'palavra' && !PALAVRAS_DE_CODIGO.has(m[0]) ? '' : classe)
      resto = resto.slice(m[0].length)
      casou = true
      break
    }
    if (!casou) { juntar(resto[0], ''); resto = resto.slice(1) }
  }
  return trechos
}

export function realcarLinhas(fonte: string, linguagem: string): Trecho[][] {
  const linhas = fonte.split('\n')
  if (linguagem === 'gherkin') return linhas.map(realcarGherkin)
  const bloco = { aberto: false }
  return linhas.map((linha) => realcarLinhaDeCodigo(linha, bloco))
}
