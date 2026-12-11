// Comparação entre o inventário estático (npm run db:inventario) e o catálogo real do PostgreSQL.
// Funções puras, separadas do cenário que exige banco, para que a sensibilidade seja provada em
// tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs sem depender de um servidor disponível.

// `CREATE UNIQUE INDEX nome ON public.t USING btree (a, b DESC) WHERE c IS NOT NULL`
export function interpretarIndice(indexdef) {
  const unico = /\bUNIQUE\b/i.test(indexdef)
  const onde = indexdef.toLowerCase().lastIndexOf(' where ')
  const parcial = onde !== -1
  const corpo = parcial ? indexdef.slice(0, onde) : indexdef
  const inicio = corpo.toLowerCase().search(/using\s+\w+\s*\(/)
  const aberto = corpo.indexOf('(', inicio)
  let profundidade = 0
  let fim = -1
  for (let i = aberto; i < corpo.length; i++) {
    if (corpo[i] === '(') profundidade++
    else if (corpo[i] === ')') { profundidade--; if (profundidade === 0) { fim = i; break } }
  }
  const colunas = corpo
    .slice(aberto + 1, fim === -1 ? undefined : fim)
    .split(',')
    .map((c) => c.replace(/\s+(ASC|DESC)\b/gi, '').replace(/\s+(varchar_pattern_ops|text_ops|jsonb_path_ops)\b/gi, '').trim())
    .filter(Boolean)
  return {
    nome: indexdef.match(/INDEX(?:\s+IF NOT EXISTS)?\s+([A-Za-z_][A-Za-z0-9_]*)/i)?.[1] ?? '',
    tabela: indexdef.match(/\bON\s+(?:[a-z_]+\.)?"?([A-Za-z_][A-Za-z0-9_]*)"?\s+USING/i)?.[1] ?? '',
    colunas,
    unico,
    parcial,
    predicate: parcial ? indexdef.slice(onde + 6).trim() : '',
  }
}

// Catálogos e funções do servidor que aparecem no SQL de leitura do cenário sem serem tabelas do schema.
const NAO_SAO_TABELA = new Set([
  'pg_constraint', 'pg_class', 'pg_namespace', 'pg_attribute', 'pg_indexes', 'information_schema',
  'unnest', 'select', 'lateral', 'values', 'string_agg', 'generate_series', 'ordinality', 'to_regclass',
])

// Auditoria estática do SQL que o cenário de CI escreve, contra o schema medido pelas migrations.
// Existe porque um INSERT com coluna inexistente ou sem uma NOT NULL obrigatória não testa a
// constraint pretendida: o servidor recusa com 23502/42703 antes, e o cenário de CI morria num
// erro que não é o do produto. Roda aqui, sem banco.
export function auditarCenarioSql(inventario, fonte) {
  const problemas = []
  const colunas = new Map(inventario.detalhes.tabelas.map((t) => [t.nome, new Set(t.colunas)]))
  const obrigatorias = new Map(inventario.detalhes.tabelas.map((t) => [t.nome, t.obrigatorias ?? []]))

  const inserts = [...fonte.matchAll(/INSERT\s+INTO\s+([a-z_][a-z0-9_]*)\s*\(([^)]*)\)/gi)]
  if (inserts.length < 10) problemas.push(`só ${inserts.length} INSERTs no cenário: o auditor ficou sem material`)
  for (const [, tabela, lista] of inserts) {
    if (!colunas.has(tabela)) {
      problemas.push(`INSERT em ${tabela}: tabela que as migrations não criam`)
      continue
    }
    const cols = lista.split(',').map((c) => c.trim()).filter(Boolean)
    for (const c of cols) if (!colunas.get(tabela).has(c)) problemas.push(`${tabela}.${c}: coluna que as migrations não criam`)
    const faltando = (obrigatorias.get(tabela) ?? []).filter((c) => !cols.includes(c))
    if (faltando.length) problemas.push(`${tabela}: INSERT omite NOT NULL sem DEFAULT (${faltando.join(', ')}) — viraria 23502 antes da constraint testada`)
  }

  for (const [, tabela, chamada] of fonte.matchAll(/(?:\bUPDATE|\bDELETE\s+FROM|\bFROM)\s+([a-z_][a-z0-9_]*)(\s*\()/gi)) {
    if (chamada || NAO_SAO_TABELA.has(tabela) || colunas.has(tabela)) continue
    problemas.push(`tabela citada sem existir nas migrations: ${tabela}`)
  }

  // Contagem de $n diferente x comprimento do array de parâmetros: um a menos faz o servidor recusar
  // com 08P01 antes de qualquer constraint, e o cenário de CI morreria por um erro de escrita.
  const chamadaComParametros = /'((?:SELECT|INSERT|UPDATE|DELETE)(?:[^'\\]|\\.)*)'\s*,\s*\[([^\[\]]*)\]/g
  for (const m of fonte.matchAll(chamadaComParametros)) {
    const marcadores = new Set([...m[1].matchAll(/\$(\d+)/g)].map((x) => x[1])).size
    if (!marcadores) continue
    const fornecidos = m[2].trim() ? m[2].split(',').length : 0
    if (marcadores !== fornecidos) {
      problemas.push(`SQL com ${marcadores} marcadores e ${fornecidos} parâmetros: ${m[1].slice(0, 70)}…`)
    }
  }
  return problemas
}

// `pg_constraint.confdeltype` -> mesma string que o inventário grava.
export function acaoAoApagar(codigo) {
  return { a: 'NO ACTION', r: 'RESTRICT', c: 'CASCADE', n: 'SET NULL', d: 'SET DEFAULT' }[codigo] ?? '?'
}

const ordenar = (lista) => [...lista].sort((a, b) => a.localeCompare(b, 'en'))
const diferenca = (a, b) => `(só inventário: ${a.filter((x) => !b.includes(x)).join(', ') || '-'}; só banco: ${b.filter((x) => !a.includes(x)).join(', ') || '-'})`
const igual = (a, b) => JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(b))

// `inventario` = docs/gerados/inventario-banco.json; `catalogo` = leitura do pg_catalog do banco recém-migrado.
// catalogo.tabelas: { nome: { colunas[], primarias[], estrangeiras[], unicas[], checks } }
// catalogo.indices: [{ nome, tabela, colunas[], unico, parcial }] (só os explícitos, sem os de constraint)
export function compararComInventario(inventario, catalogo) {
  const divergencias = []
  const esperadas = new Map(inventario.detalhes.tabelas.map((t) => [t.nome, t]))
  const reais = new Map(Object.entries(catalogo.tabelas))

  const soInventario = [...esperadas.keys()].filter((t) => !reais.has(t))
  const soBanco = [...reais.keys()].filter((t) => !esperadas.has(t))
  if (soInventario.length) divergencias.push(`tabelas só no inventário: ${soInventario.join(', ')}`)
  if (soBanco.length) divergencias.push(`tabelas só no banco: ${soBanco.join(', ')}`)

  for (const [nome, t] of esperadas) {
    const r = reais.get(nome)
    if (!r) continue
    if (!igual(t.colunas ?? [], r.colunas)) {
      divergencias.push(`${nome}: colunas divergem ${diferenca(ordenar(t.colunas ?? []), ordenar(r.colunas))}`)
    }
    if (!igual(t.primarias ?? [], r.primarias)) divergencias.push(`${nome}: PRIMARY KEY divergem ${diferenca(ordenar(t.primarias ?? []), ordenar(r.primarias))}`)
    if (!igual(t.estrangeiras ?? [], r.estrangeiras)) divergencias.push(`${nome}: foreign keys divergem ${diferenca(ordenar(t.estrangeiras ?? []), ordenar(r.estrangeiras))}`)
    if (!igual(t.unicas ?? [], r.unicas)) divergencias.push(`${nome}: unique divergem ${diferenca(ordenar(t.unicas ?? []), ordenar(r.unicas))}`)
    if ((t.checks ?? 0) !== r.checks) divergencias.push(`${nome}: ${t.checks ?? 0} CHECK no inventário vs ${r.checks} no banco`)
  }

  // PostgreSQL normaliza expressões de índice (ex.: LOWER(col) → lower((col)::text)).
  // Para comparar o inventário estático com o catálogo real, normalizamos ambos os lados.
  const normalizarExpressao = (expr) => {
    let e = expr.trim()
    // Remove casts explícitos do PostgreSQL: ::text, ::varchar, etc.
    e = e.replace(/::[\w\s()[\]]+/g, '')
    // Remove parênteses extras ao redor de referências de coluna: (col) → col
    e = e.replace(/\((\w+)\)/g, '$1')
    // Lowercase em nomes de função: LOWER → lower
    e = e.replace(/([A-Za-z_]\w*)\s*\(/g, (match, fn) => fn.toLowerCase() + '(')
    return e.trim()
  }

  const assinar = (i) => `${i.nome}|${i.tabela}|${ordenar(i.colunas.map(normalizarExpressao)).join(',')}|${i.unico ? 'único' : 'comum'}|${i.parcial ? 'parcial' : 'cheio'}`
  const esperados = ordenar((inventario.detalhes.indices ?? []).map(assinar))
  const obtidos = ordenar(catalogo.indices.map(assinar))
  if (JSON.stringify(esperados) !== JSON.stringify(obtidos)) {
    divergencias.push(`índices explícitos divergem ${diferenca(esperados, obtidos)}`)
  }
  return divergencias
}
