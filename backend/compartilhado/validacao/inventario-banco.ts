// Inventário do PostgreSQL a partir das migrations reais, aplicado em ordem (não de lista manual).
// Uso: npm run db:inventario        -> resumo na saída
//      npm run db:inventario:json  -> grava o resumo em docs/gerados/inventario-banco.json (baseline commitado)
//      npm run db:inventario:check -> exige que o estado medido seja o estado registrado no baseline
// Falha com código de saída quando o schema é internamente inconsistente ou quando o SQL da
// aplicação menciona tabela/coluna que as migrations não criam — é o único jeito de ver esse
// problema sem um PostgreSQL de verdade, já que os testes unitários rodam em memória.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const RAIZ = new URL('../../../', import.meta.url)
const PASTA_MIGRACOES = new URL('backend/compartilhado/banco/migracoes/', RAIZ)
const PASTA_REPOSITORIO_POSTGRES = 'backend/compartilhado/banco/postgres/'
const ARQUIVOS_COM_SQL = [
  ...readdirSync(new URL(PASTA_REPOSITORIO_POSTGRES, RAIZ)).filter((nome) => nome.endsWith('.ts')).map((nome) => PASTA_REPOSITORIO_POSTGRES + nome),
  'backend/sites-gerados/agendamento/repositorio.ts',
  'backend/sites-gerados/modelos-e-exemplos/semear-exemplos.ts',
]

type Coluna = { nome: string; tipo: string; nula: boolean; padrao: boolean; primaria: boolean; unica: boolean }
type ChaveEstrangeira = { nome: string; coluna: string; tabela: string; remota: string; aoApagar: string; origem: string }
type Restricao = { nome: string; tipo: string; colunas: string[]; expressao: string; origem: string }
type Indice = { nome: string; tabela: string; colunas: string[]; unico: boolean; parcial: boolean }
type Tabela = { nome: string; criadaEm: string; colunas: Map<string, Coluna>; pks: string[]; fks: ChaveEstrangeira[]; restricoes: Restricao[]; unicos: { cols: string[]; nome: string }[] }

const tabelas = new Map<string, Tabela>()
const indices: Indice[] = []
// Chave registrada a mão: um CHECK por coluna que a API aceita como texto livre e que o produto
// só entende como conjunto fechado. A asserção abaixo exige que a lista continue verdadeira — se
// alguém criar o CHECK (ou a coluna), a entrada tem de sair, senão o inventário falha.
const ENUMS_DECLARADOS = ['status', 'tipo', 'papel', 'situacao', 'metodo', 'periodicidade', 'marco', 'origem', 'acao', 'operacao']
// Referência real a outra tabela guardada por nome próprio, sem FOREIGN KEY. Mesma regra de
// manutenção da lista acima: quando o FK existir, a entrada sai e o inventário avisa.
const REFERENCIAS_SEM_FK = ['pagamentos.cupom_codigo->cupons_comerciais.codigo']
const problemas: Record<string, string[]> = {
  fkSemTabelaDestino: [],
  fkSemColunaDestino: [],
  fkLarguraDivergente: [],
  indiceDuplicado: [],
  indiceRedundante: [],
  enumSemCheck: [],
  referenciaSemFk: [],
  sqlDeTabelaInexistente: [],
  sqlDeColunaInexistente: [],
  migrationForaDaOrdem: [],
  migracaoEditadaAposCommit: [],
  colunaNaoNulaSemPadrao: [],
  identificadorCamelCase: [],
}
const medido = { arquivos: 0, sentencas: 0, statementsDeDados: 0, tabelas: 0, colunas: 0, fks: 0, checks: 0, unicos: 0, indices: 0 }

// ── Leitura ────────────────────────────────────────────────────────────────
const removerComentarios = (sql: string) =>
  sql
    .split('\n')
    .map((linha) => {
      let cita = false
      let corte = -1
      for (let i = 0; i < linha.length - 1; i++) {
        if (linha[i] === "'") cita = !cita
        else if (!cita && linha[i] === '-' && linha[i + 1] === '-') { corte = i; break }
      }
      return corte === -1 ? linha : linha.slice(0, corte)
    })
    .join('\n')

// Divide em sentenças respeitando aspas simples e parênteses (JSONB tem vírgula e ponto e vírgula).
const dividirSentencas = (sql: string) => {
  const saida: string[] = []
  let atual = ''
  let cita = false
  let profundidade = 0
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i]
    if (c === "'" && sql[i + 1] === "'" && cita) { atual += c; i++; continue }
    if (c === "'") cita = !cita
    if (!cita) {
      if (c === '(') profundidade++
      else if (c === ')') profundidade--
      else if (c === ';' && profundidade === 0) { if (atual.trim()) saida.push(atual.trim()); atual = ''; continue }
    }
    atual += c
  }
  if (atual.trim()) saida.push(atual.trim())
  return saida
}

// Divide uma lista de colunas/cláusulas no nível zero de parênteses.
const dividirTopo = (texto: string) => {
  const partes: string[] = []
  let atual = ''
  let profundidade = 0
  let cita = false
  for (const c of texto) {
    if (c === "'") cita = !cita
    if (!cita) {
      if (c === '(') profundidade++
      else if (c === ')') profundidade--
      else if (c === ',' && profundidade === 0) { if (atual.trim()) partes.push(atual.trim()); atual = ''; continue }
    }
    atual += c
  }
  if (atual.trim()) partes.push(atual.trim())
  return partes
}

const MAIUSCULAS = /[A-Z]/

// Todo CHECK do texto, com o conteúdo entre parênteses balanceados (pode haver função e string).
function extrairChecks(texto: string): string[] {
  const achados: string[] = []
  const re = /\bCHECK\s*\(/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(texto))) {
    let profundidade = 1
    let i = m.index + m[0].length
    while (i < texto.length && profundidade > 0) {
      if (texto[i] === '(') profundidade++
      else if (texto[i] === ')') profundidade--
      i++
    }
    achados.push(texto.slice(m.index + m[0].length, i - 1).trim())
  }
  return achados
}
const nomeDaTabela = (referencia: string) => referencia.replace(/["`]/g, '').trim().split('.').pop() ?? ''

const lerColunas = (lista: string) =>
  dividirTopo(lista).map((p) => p.replace(/["`()]/g, ' ').trim().split(/\s+/)[0]).filter(Boolean)

const parsearColuna = (def: string, tabela: Tabela, arquivo: string): void => {
  const texto = def.trim()
  const primeiro = texto.split(/\s+/)[0] ?? ''
  const nome = primeiro.replace(/["`]/g, '')
  if (!nome) return
  if (MAIUSCULAS.test(nome)) problemas.identificadorCamelCase.push(`${tabela.nome}.${nome} (${arquivo})`)
  const resto = texto.slice(primeiro.length)
  for (const expressao of extrairChecks(resto)) {
    tabela.restricoes.push({ nome: `${tabela.nome}_${nome}_check`, tipo: 'CHECK', colunas: [nome], expressao, origem: arquivo })
  }
  const tipoParada = resto.search(/\b(NOT\s+NULL|NULL\s*,|DEFAULT|PRIMARY\s+KEY|UNIQUE|CHECK|REFERENCES|CONSTRAINT)\b/i)
  const tipo = (tipoParada === -1 ? resto : resto.slice(0, tipoParada)).trim().replace(/\s+/g, ' ')
  const coluna: Coluna = {
    nome,
    tipo,
    nula: !/\bNOT\s+NULL\b/i.test(resto),
    padrao: /\bDEFAULT\b/i.test(resto),
    primaria: /\bPRIMARY\s+KEY\b/i.test(resto),
    unica: /\bUNIQUE\b/i.test(resto) && !/\bPRIMARY\s+KEY\b/i.test(resto),
  }
  tabela.colunas.set(nome, coluna)
  if (coluna.primaria) tabela.pks.push(nome)
  // UNIQUE em coluna recebe o nome automático do Postgres (`<tabela>_<coluna>_key`), porque é assim
  // que as migrations seguintes a removem (a 007 faz exatamente isso com portfolios_usuario_id_key).
  if (coluna.unica) tabela.unicos.push({ cols: [nome], nome: `${tabela.nome}_${nome}_key` })
  const fk = resto.match(/\bREFERENCES\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\))?([^)]*)/i)
  if (fk) {
    const remota = nomeDaTabela(fk[1])
    tabela.fks.push({
      // Sem nome explícito o Postgres usa `<tabela>_<coluna>_fkey`; é assim que um DROP CONSTRAINT acha.
      nome: `${tabela.nome}_${nome}_fkey`,
      coluna: nome,
      tabela: remota,
      remota: fk[2] ?? 'id',
      aoApagar: (fk[3].match(/ON\s+DELETE\s+(NO\s+ACTION|RESTRICT|CASCADE|SET\s+NULL|SET\s+DEFAULT)/i)?.[1] ?? 'NO ACTION').replace(/\s+/g, ' ').toUpperCase(),
      origem: arquivo,
    })
  }
}

const parsearReplicacao = (clausula: string, tabela: Tabela, arquivo: string): void => {
  const pk = clausula.match(/\bPRIMARY\s+KEY\s*\(([^)]*)\)/i)
  if (pk) { tabela.pks.push(...lerColunas(pk[1])); return }
  const unica = clausula.match(/\bUNIQUE\s*\(([^)]*)\)/i)
  if (unica) {
    const cols = lerColunas(unica[1])
    const nome = clausula.match(/CONSTRAINT\s+([A-Za-z_][A-Za-z0-9_]*)/i)?.[1] ?? `${tabela.nome}_${cols.join('_')}_key`
    tabela.unicos.push({ cols, nome })
    return
  }
  const fk = clausula.match(/\bFOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(\s*([^)]*)\))?([^]*)/i)
  if (fk) {
    const remota = nomeDaTabela(fk[2])
    const nomeFk = clausula.match(/CONSTRAINT\s+([A-Za-z_][A-Za-z0-9_]*)/i)?.[1]
    for (const local of lerColunas(fk[1])) {
      tabela.fks.push({
        nome: nomeFk ?? `${tabela.nome}_${local}_fkey`,
        coluna: local,
        tabela: remota,
        remota: (fk[3] ? lerColunas(fk[3])[0] : undefined) ?? 'id',
        aoApagar: (fk[4].match(/ON\s+DELETE\s+(NO\s+ACTION|RESTRICT|CASCADE|SET\s+NULL|SET\s+DEFAULT)/i)?.[1] ?? 'NO ACTION').replace(/\s+/g, ' ').toUpperCase(),
        origem: arquivo,
      })
    }
    return
  }
  const check = clausula.match(/\bCHECK\s*\(/i)
  if (check) {
    const inicio = clausula.indexOf('(', check.index!) + 1
    let profundidade = 1
    let fim = inicio
    while (fim < clausula.length && profundidade > 0) {
      if (clausula[fim] === '(') profundidade++
      else if (clausula[fim] === ')') profundidade--
      fim++
    }
    const nome = clausula.match(/CONSTRAINT\s+([A-Za-z_][A-Za-z0-9_]*)/i)?.[1] ?? `${tabela.nome}_check_anonimo`
    tabela.restricoes.push({ nome, tipo: 'CHECK', colunas: [], expressao: clausula.slice(inicio, fim - 1).trim(), origem: arquivo })
  }
}

const aplicarSentenca = (sentenca: string, arquivo: string): void => {
  const limpa = sentenca.replace(/\s+/g, ' ').trim()
  medido.sentencas++
  const criar = limpa.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][A-Za-z0-9_"]*)\s*\((.*)\)\s*$/i)
  if (criar) {
    const nome = nomeDaTabela(criar[1])
    if (tabelas.has(nome)) return
    const tabela: Tabela = { nome, criadaEm: arquivo, colunas: new Map(), pks: [], fks: [], restricoes: [], unicos: [] }
    tabelas.set(nome, tabela)
    for (const item of dividirTopo(criar[2])) {
      if (/^\s*(CONSTRAINT|PRIMARY\s+KEY|UNIQUE|CHECK|FOREIGN\s+KEY)\b/i.test(item)) parsearReplicacao(item, tabela, arquivo)
      else parsearColuna(item, tabela, arquivo)
    }
    return
  }
  if (/^CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(limpa)) {
    const m = limpa.match(/^CREATE\s+(UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][A-Za-z0-9_]*)\s+ON\s+([A-Za-z_][A-Za-z0-9_"]*)\s*(\(([^)]*)\))?([^\n]*)/i)
    if (!m) return
    const tabela = nomeDaTabela(m[3])
    if (!tabelas.has(tabela)) { problemas.migrationForaDaOrdem.push(`índice ${m[2]} sobre tabela inexistente ${tabela} (${arquivo})`); return }
    indices.push({ nome: m[2], tabela, colunas: m[5] ? lerColunas(m[5]) : [], unico: Boolean(m[1]), parcial: /\bWHERE\b/i.test(m[6] ?? '') })
    return
  }
  if (/^DROP\s+INDEX\b/i.test(limpa)) {
    const nome = limpa.match(/DROP\s+INDEX\s+(?:IF\s+EXISTS\s+)?([A-Za-z_][A-Za-z0-9_]*)/i)?.[1]
    if (nome) {
      const i = indices.findIndex((x) => x.nome === nome)
      if (i !== -1) indices.splice(i, 1)
    }
    return
  }
  const alterar = limpa.match(/^ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?([A-Za-z_][A-Za-z0-9_"]*)\s+(.*)$/i)
  if (alterar) {
    const nome = nomeDaTabela(alterar[1])
    const tabela = tabelas.get(nome)
    if (!tabela) { problemas.migrationForaDaOrdem.push(`ALTER em tabela inexistente ${nome} (${arquivo})`); return }
    // Um ALTER TABLE pode encadear várias cláusulas separadas por vírgula no nível zero.
    const corpo = alterar[2]
    const inicios: { indice: number; tipo: string }[] = []
    const re = /\b(ADD\s+COLUMN|DROP\s+COLUMN|ADD\s+CONSTRAINT|DROP\s+CONSTRAINT|ALTER\s+COLUMN)\b/gi
    let achado: RegExpExecArray | null
    while ((achado = re.exec(corpo))) inicios.push({ indice: achado.index, tipo: achado[1].replace(/\s+/g, ' ').toUpperCase() })
    inicios.forEach(({ indice, tipo }, i) => {
      const fim = i + 1 < inicios.length ? inicios[i + 1].indice : corpo.length
      const clausula = corpo.slice(indice + tipo.length, fim).replace(/,\s*$/, '').trim()
      // `IF EXISTS` / `IF NOT EXISTS` vêm antes do nome; sem removê-los o "nome" extraído seria IF.
      const semCondicao = clausula.replace(/^\s*(?:IF\s+(?:NOT\s+)?EXISTS\s+)?/i, '').trim()
      const nomeExplícito = semCondicao.match(/^CONSTRAINT\s+([A-Za-z_][A-Za-z0-9_]*)\b/i)?.[1]
      if (tipo === 'ADD COLUMN') {
        const alvo = semCondicao
        const colunaNome = alvo.split(/\s+/)[0]?.replace(/["`]/g, '')
        if (colunaNome && tabela.colunas.has(colunaNome)) return
        if (alvo) {
          parsearColuna(alvo, tabela, arquivo)
          const criada = tabela.colunas.get(colunaNome ?? '')
          if (criada && !criada.nula && !criada.padrao && !criada.primaria) problemas.colunaNaoNulaSemPadrao.push(`${nome}.${criada.nome} (${arquivo})`)
        }
      } else if (tipo === 'DROP COLUMN') {
        tabela.colunas.delete(semCondicao.split(/[\s(]/)[0].replace(/["`]/g, ''))
      } else if (tipo === 'ADD CONSTRAINT') {
        parsearReplicacao(`CONSTRAINT ${semCondicao}`, tabela, arquivo)
      } else if (tipo === 'DROP CONSTRAINT') {
        const alvo = nomeExplícito ?? semCondicao.split(/[\s(]/)[0]
        tabela.restricoes = tabela.restricoes.filter((r) => r.nome !== alvo)
        tabela.unicos = tabela.unicos.filter((u) => u.nome !== alvo)
        tabela.fks = tabela.fks.filter((f) => f.nome !== alvo)
      } else if (tipo === 'ALTER COLUMN') {
        const m = clausula.match(/^([A-Za-z_][A-Za-z0-9_]*)\s+(SET\s+DEFAULT|DROP\s+DEFAULT|SET\s+NOT\s+NULL|DROP\s+NOT\s+NULL|TYPE\s+.*)$/i)
        const coluna = m ? tabela.colunas.get(m[1]) : undefined
        if (!coluna || !m) return
        if (/^SET\s+DEFAULT/i.test(m[2])) coluna.padrao = true
        if (/^DROP\s+DEFAULT/i.test(m[2])) coluna.padrao = false
        if (/^SET\s+NOT\s+NULL/i.test(m[2])) coluna.nula = false
        if (/^DROP\s+NOT\s+NULL/i.test(m[2])) coluna.nula = true
        if (/^TYPE\s+(.*)$/i.test(m[2])) coluna.tipo = m[2].replace(/^TYPE\s+/i, '').trim()
      }
    })
    return
  }
  if (/^(INSERT|UPDATE|DELETE|ALTER\s+SEQUENCE|COMMENT)\b/i.test(limpa)) medido.statementsDeDados++
}

// ── Aplica as migrations em ordem de nome (a mesma ordem do runner) ────────
const arquivos = readdirSync(fileURLToPath(PASTA_MIGRACOES)).filter((n) => n.endsWith('.sql')).sort((a, b) => a.localeCompare(b, 'en'))
const hashes = new Map<string, string>()
for (const arquivo of arquivos) {
  // Fim de linha normalizado: no Windows o checkout vira CRLF e o hash divergiria do CI (LF).
  const texto = readFileSync(fileURLToPath(new URL(arquivo, PASTA_MIGRACOES)), 'utf8').replace(/\r\n/g, '\n')
  hashes.set(arquivo, createHash('sha256').update(texto).digest('hex').slice(0, 16))
  medido.arquivos++
  for (const sentenca of dividirSentencas(removerComentarios(texto))) aplicarSentenca(sentenca, arquivo)
}

// ── Índices/unicidades que cobrem cada coluna de FK ────────────────────────
const coberto = (tabela: string, coluna: string) => {
  const t = tabelas.get(tabela)
  if (!t) return false
  if (t.pks[0] === coluna) return true
  if (t.unicos.some((u) => u.cols[0] === coluna)) return true
  return indices.some((i) => i.tabela === tabela && i.colunas[0] === coluna)
}
const fksSemIndice: string[] = []
const numeracao = arquivos.map((a) => Number(a.slice(0, 3)))
for (const t of tabelas.values()) {
  for (const fk of t.fks) {
    medido.fks++
    const destino = tabelas.get(fk.tabela)
    if (!destino) { problemas.fkSemTabelaDestino.push(`${t.nome}.${fk.coluna} -> ${fk.tabela} (${fk.origem})`); continue }
    if (!destino.colunas.has(fk.remota)) { problemas.fkSemColunaDestino.push(`${t.nome}.${fk.coluna} -> ${fk.tabela}(${fk.remota}) (${fk.origem})`); continue }
    const largura = (tipo: string) => Number(tipo.match(/\((\d+)\)/)?.[1] ?? 0)
    if (largura(t.colunas.get(fk.coluna)?.tipo ?? '') > largura(destino.colunas.get(fk.remota)?.tipo ?? '')) {
      problemas.fkLarguraDivergente.push(`${t.nome}.${fk.coluna} ${t.colunas.get(fk.coluna)?.tipo} -> ${fk.tabela}.${fk.remota} ${destino.colunas.get(fk.remota)?.tipo}`)
    }
    if (!coberto(t.nome, fk.coluna)) fksSemIndice.push(`${t.nome}.${fk.coluna} (${fk.aoApagar})`)
  }
  for (const r of t.restricoes) if (r.tipo === 'CHECK') medido.checks++
  medido.unicos += t.unicos.length
}
const nomesDeIndice = indices.map((i) => i.nome)
for (const nome of new Set(nomesDeIndice)) if (nomesDeIndice.filter((n) => n === nome).length > 1) problemas.indiceDuplicado.push(nome)
for (const t of tabelas.values()) for (const c of t.colunas.values()) if (MAIUSCULAS.test(c.nome)) problemas.identificadorCamelCase.push(`${t.nome}.${c.nome}`)

// Índice cujo começo é idêntico ao de outro na mesma tabela é redundante: o Postgres usa o maior
// para as mesmas consultas e paga a escrita duas vezes. (Ordem de coluna importa; `DESC` e predicado
// parcial são mostrados para quem revisa decidir qual dos dois fica.)
const direcao = (c: string) => c.replace(/\s+(ASC|DESC)/gi, '').trim()
for (const a of indices) {
  for (const b of indices) {
    if (a === b || a.tabela !== b.tabela || a.colunas.length >= b.colunas.length) continue
    if (a.colunas.every((c, i) => direcao(c) === direcao(b.colunas[i]))) {
      problemas.indiceRedundante.push(`${a.tabela}: ${a.nome}(${a.colunas.map(direcao).join(',')}) é prefixo de ${b.nome}(${b.colunas.map(direcao).join(',')})${a.parcial || b.parcial ? ' [parcial]' : ''}`)
    }
  }
}

// Coluna de conjunto fechado sem CHECK: o banco aceita qualquer texto e a divergência só aparece
// na tela. O teste é por expressão, não por nome de constraint, porque as migrations misturam os dois.
for (const t of tabelas.values()) {
  for (const c of t.colunas.values()) {
    if (!ENUMS_DECLARADOS.includes(c.nome)) continue
    const coberta = t.restricoes.some((r) => r.tipo === 'CHECK' && new RegExp(`\\b${c.nome}\\b`, 'i').test(r.expressao))
    if (!coberta) problemas.enumSemCheck.push(`${t.nome}.${c.nome} ${c.tipo} (${t.criadaEm})`)
  }
}

// Registrador de dívida de referência: vale enquanto o FK não existir. Se existir, a entrada tem de
// sair da lista — assim o inventário não deixa a lista virar literatura.
for (const entrada of REFERENCIAS_SEM_FK) {
  const [local, destino] = entrada.split('->')
  const [tabelaNome, colunaNome] = local.split('.')
  const t = tabelas.get(tabelaNome)
  const temFk = t?.fks.some((f) => f.coluna === colunaNome && `${f.tabela}.${f.remota}` === destino)
  if (!temFk) problemas.referenciaSemFk.push(entrada)
}

// ── Cruzamento com o SQL da aplicação ──────────────────────────────────────
const usadas = new Map<string, Set<string>>()
const colunasPorTabela = new Map<string, Set<string>>()
const insercoes = new Set<string>()
const podas = new Set<string>()
for (const caminho of ARQUIVOS_COM_SQL) {
  const texto = readFileSync(fileURLToPath(new URL(caminho, RAIZ)), 'utf8')
  for (const m of texto.matchAll(/\bINSERT\s+INTO\s+([a-z_][a-z0-9_]*)/gi)) insercoes.add(m[1].toLowerCase())
  for (const m of texto.matchAll(/\bDELETE\s+FROM\s+([a-z_][a-z0-9_]*)/gi)) podas.add(m[1].toLowerCase())
  const ctes = new Set([...texto.matchAll(/\b([a-z_][a-z0-9_]*)\s+AS\s*\(/g)].map((m) => m[1]))
  for (const m of texto.matchAll(/\b(?:FROM|INTO|UPDATE|JOIN)\s+([a-z_][a-z0-9_]*)\b/gi)) {
    const t = m[1].toLowerCase()
    if (ctes.has(t) || ['unnest', 'select', 'lateral', 'values', 'generate_series', 'set', 'where', 'conflict', 'encerrado', 'criado_em', 'jsonb_array_elements'].includes(t)) continue
    if (!tabelas.has(t)) { problemas.sqlDeTabelaInexistente.push(`${t} em ${caminho}`); continue }
    if (!usadas.has(t)) usadas.set(t, new Set())
    usadas.get(t)!.add(caminho)
  }
  // INSERT INTO t (colunas) e UPDATE t SET col = — as duas formas em que uma coluna errada quebra em runtime.
  for (const m of texto.matchAll(/\bINSERT\s+INTO\s+([a-z_][a-z0-9_]*)\s*\(([^)]*)\)/gi)) {
    const t = m[1].toLowerCase()
    const tabela = tabelas.get(t)
    if (!tabela) continue
    if (!colunasPorTabela.has(t)) colunasPorTabela.set(t, new Set())
    for (const col of lerColunas(m[2])) {
      colunasPorTabela.get(t)!.add(col)
      if (!tabela.colunas.has(col)) problemas.sqlDeColunaInexistente.push(`${t}.${col} em ${caminho}`)
    }
  }
  for (const m of texto.matchAll(/\bUPDATE\s+([a-z_][a-z0-9_]*)\s+SET\s+([A-Za-z_][A-Za-z0-9_,\s]*?)\s*=\s/gi)) {
    const tabela = tabelas.get(m[1].toLowerCase())
    if (!tabela) continue
    for (const col of m[2].split(',')) {
      const nome = col.trim().replace(/["`]/g, '')
      if (nome && !/^\$\d+$/.test(nome) && !tabela.colunas.has(nome)) problemas.sqlDeColunaInexistente.push(`${tabela.nome}.${nome} em ${caminho}`)
    }
  }
}
const tabelasSemSql = [...tabelas.keys()].filter((t) => !usadas.has(t) && t !== 'migracoes_aplicadas').sort((a, b) => a.localeCompare(b, 'en'))
// Tabela da qual o repositório nunca apaga nada. A maioria é intencional (configuração de linha
// única, histórico financeiro, trilha de auditoria); o que importa é a tabela de eventos, que cresce
// sem limite. A lista é medida aqui e interpretada em docs/BACKEND_ARCHITECTURE.md, sem regra esperta.
const tabelasSemPoda = [...insercoes].filter((t) => tabelas.has(t) && !podas.has(t)).sort((a, b) => a.localeCompare(b, 'en'))

// ── Guarda contra editar migration já commitada ───────────────────────────
// O runner registra só o nome (migracoes_aplicadas): mudar o texto de uma migration aplicada não
// tem efeito nenhum no banco existente e o divergence fica invisível. Comparar com o baseline
// commitado torna isso uma falha explícita.
const baseline = fileURLToPath(new URL('docs/gerados/inventario-banco.json', RAIZ))
if (existsSync(baseline)) {
  const anterior = JSON.parse(readFileSync(baseline, 'utf8')) as { hashes?: Record<string, string> }
  for (const [arquivo, hash] of hashes) {
    if (anterior.hashes?.[arquivo] && anterior.hashes[arquivo] !== hash) problemas.migracaoEditadaAposCommit.push(`${arquivo} (${anterior.hashes[arquivo]} -> ${hash})`)
  }
}

for (const t of tabelas.values()) { medido.tabelas++; medido.colunas += t.colunas.size }
medido.indices = indices.length
// Mesma causa listada uma vez: 40 ocorrências do mesmo problema escondem as outras.
const unificar = (lista: string[]) => [...new Set(lista)].sort((a, b) => a.localeCompare(b, 'en'))
for (const chave of Object.keys(problemas)) problemas[chave] = unificar(problemas[chave])

const falhas = [
  ...problemas.fkSemTabelaDestino, ...problemas.fkSemColunaDestino, ...problemas.indiceDuplicado,
  ...problemas.sqlDeTabelaInexistente, ...problemas.sqlDeColunaInexistente, ...problemas.migrationForaDaOrdem,
  ...problemas.migracaoEditadaAposCommit,
]

// 035–039 não existem no diretório: o runner ordena por nome, então pular número não quebra nada,
// mas deixa de ser possível saber se uma migration foi perdida no caminho.
const lacunas: string[] = []
for (let i = 1; i < numeracao.length; i++) if (numeracao[i] - numeracao[i - 1] > 1) lacunas.push(`${numeracao[i - 1] + 1} a ${numeracao[i] - 1}`)

const saida = {
  geradoEm: new Date().toISOString(),
  migrations: medido.arquivos,
  intervalo: `${arquivos[0]} .. ${arquivos[arquivos.length - 1]}`,
  lacunasDeNumeracao: lacunas,
  medido: {
    ...medido,
    checagens: medido.checks,
    fksSemIndice: fksSemIndice.length,
    tabelasSemSql: tabelasSemSql.length,
    tabelasSemPoda: tabelasSemPoda.length,
  },
  problemas: Object.fromEntries(Object.entries(problemas).map(([k, v]) => [k, v.length])),
  hashes: Object.fromEntries([...hashes.entries()]),
  detalhes: {
    ...problemas,
    fksSemIndice,
    tabelasSemSql,
    tabelasSemPoda,
    indices: indices.map((i) => ({
      nome: i.nome,
      tabela: i.tabela,
      // `DESC` é direção, não coluna: o catálogo devolve o nome sem ela.
      colunas: i.colunas.map((c) => c.replace(/\s+(ASC|DESC)\b/gi, '').trim()),
      unico: i.unico,
      parcial: i.parcial,
    })),
    lacunasDeNumeracao: lacunas,
    tabelas: [...tabelas.values()].map((t) => ({
      nome: t.nome,
      criadaEm: t.criadaEm,
      colunas: [...t.colunas.keys()].sort((a, b) => a.localeCompare(b, 'en')),
      // NOT NULL sem DEFAULT e sem PRIMARY KEY: toda INSERT precisa fornecer estas colunas, ou o
      // servidor recusa. É o que permite auditar o SQL dos cenários de CI sem um banco disponível.
      obrigatorias: [...t.colunas.values()].filter((c) => !c.nula && !c.padrao && !c.primaria).map((c) => c.nome).sort((a, b) => a.localeCompare(b, 'en')),
      primarias: t.pks,
      estrangeiras: t.fks.map((f) => `${f.coluna}->${f.tabela}.${f.remota} ${f.aoApagar}`),
      unicas: t.unicos.map((u) => `${u.nome}(${u.cols.join(',')})`),
      checks: t.restricoes.filter((r) => r.tipo === 'CHECK').length,
      indices: indices.filter((i) => i.tabela === t.nome).map((i) => `${i.nome}${i.unico ? ' (único)' : ''}${i.parcial ? ' (parcial)' : ''}`),
    })),
  },
}

if (process.argv.includes('--check')) {
  // O baseline commitado é a memória do schema. Recalcular e não comparar deixaria o CI verde mesmo
  // depois de alguém editar uma migration: o inventário "confere" com os arquivos porque lê os mesmos
  // arquivos. --check exige que o estado medido seja o estado registrado.
  if (!existsSync(baseline)) {
    console.error('INVENTARIO_BANCO_FALHOU: docs/gerados/inventario-banco.json não existe — rode npm run db:inventario:json.')
    process.exitCode = 1
  } else {
    const semData = (objeto: Record<string, any>) => {
      const { geradoEm, ...resto } = objeto
      return resto
    }
    const anterior = semData(JSON.parse(readFileSync(baseline, 'utf8')))
    const atual = semData(saida as unknown as Record<string, any>)
    const chaves = [...new Set([...Object.keys(anterior), ...Object.keys(atual)])]
    const divergentes = chaves.filter((chave) => JSON.stringify(anterior[chave]) !== JSON.stringify(atual[chave]))
    if (divergentes.length) {
      for (const chave of divergentes) {
        if (chave === 'medido' || chave === 'problemas' || chave === 'hashes') {
          for (const sub of [...new Set([...Object.keys(anterior[chave] ?? {}), ...Object.keys(atual[chave] ?? {})])]) {
            if (JSON.stringify(anterior[chave]?.[sub]) === JSON.stringify(atual[chave]?.[sub])) continue
            console.log(`  ${chave}.${sub}: ${JSON.stringify(anterior[chave]?.[sub])} -> ${JSON.stringify(atual[chave]?.[sub])}`)
          }
        } else {
          console.log(`  ${chave}: alterado`)
        }
      }
      console.error(`INVENTARIO_BANCO_FALHOU: divergente do baseline em ${divergentes.length} campo(s): ${divergentes.join(', ')}.`)
      process.exitCode = 1
    } else {
      console.log(`DB_INVENTARIO_OK | baseline coerente (${medido.arquivos} migrations, ${medido.tabelas} tabelas, ${medido.colunas} colunas, ${medido.fks} FKs, ${medido.checks} CHECK, ${medido.indices} índices)`)
    }
  }
} else if (process.argv.includes('--json')) {
  // Regravar o baseline com um problema estrutural aberto apagaria a própria evidência: o registro
  // passaria a tratar o schema quebrado como estado correto. Só se grava com o inventário limpo.
  if (falhas.length && existsSync(baseline)) {
    console.error('INVENTARIO_BANCO_FALHOU: baseline não regravado enquanto houver problema estrutural.')
    process.exitCode = 1
  } else {
    writeFileSync(baseline, JSON.stringify(saida, null, 2) + '\n')
    console.log(`docs/gerados/inventario-banco.json atualizado (${medido.tabelas} tabelas, ${medido.colunas} colunas).`)
  }
} else {
  const resumir = (lista: string[]) => (lista.length > 12 ? `${lista.slice(0, 12).join(' | ')} (+${lista.length - 12})` : lista.join(' | '))
  console.log(`Migrations: ${medido.arquivos} (${saida.intervalo})  Sentenças: ${medido.sentencas}  De dados: ${medido.statementsDeDados}  Lacunas de numeração: ${lacunas.length ? lacunas.join(', ') : 'nenhuma'}`)
  console.log(`Tabelas: ${medido.tabelas}  Colunas: ${medido.colunas}  PKs: ${[...tabelas.values()].filter((t) => t.pks.length).length}  FKs: ${medido.fks}  UNIQUE: ${medido.unicos}  CHECK: ${medido.checks}  Índices: ${medido.indices}`)
  console.log(`FKs sem índice na coluna local: ${fksSemIndice.length}`)
  console.log(`Tabelas sem uso no SQL da aplicação: ${tabelasSemSql.length}${tabelasSemSql.length ? ` (${tabelasSemSql.join(', ')})` : ''}`)
  console.log(`Tabelas das quais o repositório nunca apaga: ${tabelasSemPoda.length ? tabelasSemPoda.join(', ') : 'nenhuma'}`)
  for (const [chave, lista] of Object.entries(problemas)) if (lista.length) console.log(`  ${chave} (${lista.length}): ${resumir(lista)}`)
  if (fksSemIndice.length) console.log(`  fksSemIndice (${fksSemIndice.length}): ${resumir(fksSemIndice)}`)
}

if (falhas.length) {
  console.error(`INVENTARIO_BANCO_FALHOU: ${falhas.length} problemas estruturais.`)
  process.exitCode = 1
}
