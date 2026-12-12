// Documentação automática dos testes, montada a partir dos arquivos reais (features, steps, specs, POM).
// Não existe catálogo manual: se o arquivo muda, a documentação muda no próximo `npm run docs:testes`.
//
// Este arquivo é puro (recebe textos, devolve objeto) para poder ser testado sem disco nem servidor.
// A leitura dos arquivos e a gravação do JSON estão em gerar-documentacao-de-testes.ts.
// As contagens de casos, asserções e rotas vêm de auditoria-de-testes.ts (mesma medição do inventário).
import path from 'node:path'
import ts from 'typescript'
import { montarInventario, type MapaRotas, type Registro } from './auditoria-de-testes.js'

export type Status = 'aprovado' | 'falhou' | 'pulado' | 'nao-executado'
export type Categoria = 'feature' | 'steps' | 'spec' | 'teste' | 'pom' | 'util' | 'fixture' | 'config'

export type Passo = { palavra: string; texto: string }
export type Prova = { arquivo: string; caso: string; arquivoExiste: boolean; casoExiste: boolean; status: Status }
export type Cenario = {
  id: string; ids: string[]; titulo: string; tags: string[]; linha: number
  passos: Passo[]; provas: Prova[]; porque: string; origem: string; status: Status
}
export type FeatureDocumentada = {
  caminho: string; id: string; titulo: string; tipo: string; camada: string; grupo: string; modulo: string
  objetivo: string; historia: { como: string; quero: string; para: string }; tags: string[]
  contexto: Passo[]; cenarios: Cenario[]; steps: string[]
  revisao: { redundancias: string[]; fracos: string[]; lacunas: string[] }
  historico: string[]; status: Status
}
export type CasoDeTeste = { nome: string; linha: number; fim: number; assercoes: number; desativado: string; status: Status }
export type Execucao = { arquivo: string; nome: string; status: Status; duracaoMs: number; mensagem: string; anexos: { nome: string; caminho: string }[] }

const palavrasDoGherkin = ['Dado', 'Quando', 'Então', 'E', 'Mas']

// ---------------------------------------------------------------- Onde o arquivo mora

// tests/<raiz>/<tipo>/[<camada>/]<grupo>/<modulo...>/arquivo
// Sem frontend/ ou backend/ no caminho, o teste atravessa as duas metades: camada "integrada".
export function localizar(caminho: string) {
  const partes = caminho.split('/').slice(2)
  const tipo = partes[0] ?? ''
  let resto = partes.slice(1)
  let camada = 'integrada'
  if (resto[0] === 'frontend' || resto[0] === 'backend') { camada = resto[0]; resto = resto.slice(1) }
  const pastas = resto.slice(0, -1)
  return { tipo, camada, grupo: pastas[0] ?? '', modulo: pastas.slice(1).join('/') || pastas[0] || '' }
}

export function categoriaDoArquivo(caminho: string): Categoria {
  if (caminho.endsWith('.feature')) return 'feature'
  if (caminho.startsWith('tests/pom/')) return 'pom'
  if (caminho.startsWith('tests/utils/')) return 'util'
  if (caminho.startsWith('tests/fixtures/')) return 'fixture'
  if (caminho.startsWith('tests/config/')) return 'config'
  if (caminho.endsWith('.steps.ts')) return 'steps'
  if (caminho.endsWith('.spec.ts')) return 'spec'
  return 'teste'
}

// ---------------------------------------------------------------- Parser de .feature

const TAGS_DE_DESATIVADO = /^@(fail|skip|fixme|ignorar|wip)$/i

const limparTags = (linha: string) => linha.trim().split(/\s+/).filter((t) => t.startsWith('@'))

function lerPasso(linha: string, ultima: string): Passo | null {
  const m = linha.trim().match(/^(Dado|Quando|Então|Entao|E|Mas|Given|When|Then|And|But)\s+(.*)$/)
  if (!m) return null
  const bruta = m[1] === 'Entao' ? 'Então' : m[1]
  const eConjuncao = bruta === 'E' || bruta === 'Mas' || bruta === 'And' || bruta === 'But'
  // "E" continua o tipo do passo anterior: a leitura Dado/Quando/Então fica correta na tela.
  return { palavra: eConjuncao && ultima ? `${ultima} (${bruta})` : bruta, texto: m[2].trim() }
}

const rotuloDaRevisao = (linha: string): 'redundancias' | 'fracos' | 'lacunas' | null => {
  if (/^#\s*a\)/i.test(linha)) return 'redundancias'
  if (/^#\s*b\)/i.test(linha)) return 'fracos'
  if (/^#\s*c\)/i.test(linha)) return 'lacunas'
  return null
}

export function lerFeature(caminho: string, texto: string) {
  const linhas = texto.replace(/\r\n/g, '\n').split('\n')
  const onde = localizar(caminho)
  const cabecalho: Record<string, string> = {}
  const historia = { como: '', quero: '', para: '' }
  const tagsDaFeature: string[] = []
  const contexto: Passo[] = []
  type CenarioLido = Omit<Cenario, 'provas' | 'status'>
  const cenarios: CenarioLido[] = []
  const brutas: string[][] = []
  const revisao = { redundancias: [] as string[], fracos: [] as string[], lacunas: [] as string[] }
  const historico: string[] = []
  let titulo = ''
  let tagsPendentes: string[] = []
  let atual: CenarioLido | null = null
  let noContexto = false
  let ultimaPalavra = ''
  let secao: 'revisao' | 'historico' | null = null
  let blocoDaRevisao: 'redundancias' | 'fracos' | 'lacunas' | null = null

  linhas.forEach((linha, indice) => {
    const limpa = linha.trim()
    if (/^#\s*=+\s*REVISÃO DE QUALIDADE/i.test(limpa)) { secao = 'revisao'; return }
    if (/^#\s*=+\s*HISTÓRICO/i.test(limpa)) { secao = 'historico'; historico.push(limpa.replace(/^#\s*=+\s*/, '').replace(/\s*=+$/, '')); return }
    if (secao === 'revisao') {
      const bloco = rotuloDaRevisao(limpa)
      if (bloco) { blocoDaRevisao = bloco; return }
      const item = limpa.match(/^#\s{1,}-\s+(.*)$/)
      if (item && blocoDaRevisao) revisao[blocoDaRevisao].push(item[1].trim())
      else if (/^#\s{3,}\S/.test(limpa) && blocoDaRevisao && revisao[blocoDaRevisao].length) revisao[blocoDaRevisao][revisao[blocoDaRevisao].length - 1] += ' ' + limpa.replace(/^#\s*/, '')
      return
    }
    if (secao === 'historico') { if (limpa.startsWith('#') && limpa.replace(/^#\s*/, '')) historico.push(limpa.replace(/^#\s?/, '')); return }

    if (limpa.startsWith('#')) {
      const corpo = limpa.replace(/^#\s*/, '')
      const chave = corpo.match(/^(Identificador|Módulo|Tipo de teste|Objetivo)\s*:\s*(.*)$/)
      if (chave && !atual) { cabecalho[chave[1]] = chave[2].trim(); return }
      if (atual) {
        const prova = corpo.match(/^prova:\s*(.*)$/)
        if (prova) { brutas[brutas.length - 1].push(prova[1].trim()); return }
        const porque = corpo.match(/^por quê:\s*(.*)$/)
        if (porque) { atual.porque = porque[1].trim(); return }
        const origem = corpo.match(/^origem:\s*(.*)$/)
        if (origem) { atual.origem = origem[1].trim(); return }
      }
      return
    }
    if (limpa.startsWith('@')) { tagsPendentes.push(...limparTags(limpa)); return }
    const funcionalidade = limpa.match(/^Funcionalidade:\s*(.*)$/)
    if (funcionalidade) { titulo = funcionalidade[1].trim(); tagsDaFeature.push(...tagsPendentes); tagsPendentes = []; return }
    const contextoAberto = /^Contexto:/.test(limpa)
    if (contextoAberto) { noContexto = true; atual = null; ultimaPalavra = ''; return }
    const cenario = limpa.match(/^(?:Esquema do Cenário|Cenário):\s*(.*)$/)
    if (cenario) {
      noContexto = false
      ultimaPalavra = ''
      const ids = tagsPendentes.filter((t) => /^@CT-/i.test(t)).map((t) => t.slice(1))
      atual = { id: ids[0] ?? '', ids, titulo: cenario[1].trim(), tags: tagsPendentes.filter((t) => !/^@CT-/i.test(t)), linha: indice + 1, passos: [], porque: '', origem: '' }
      cenarios.push(atual)
      brutas.push([])
      tagsPendentes = []
      return
    }
    const como = limpa.match(/^(Como|Quero|Para)\s+(.*)$/)
    if (como && !atual && !noContexto) { historia[como[1].toLowerCase() as 'como'] = como[2].trim(); return }
    const passo = lerPasso(limpa, ultimaPalavra)
    if (passo) {
      if (!/\(/.test(passo.palavra)) ultimaPalavra = passo.palavra
      if (noContexto) contexto.push(passo)
      else if (atual) atual.passos.push(passo)
    }
  })

  const [tipoDeclarado, camadaDeclarada] = (cabecalho['Tipo de teste'] ?? '').split('·').map((p) => p.replace(/^.*?:\s*/, '').trim())
  const idDaFeature = cabecalho['Identificador'] ?? tagsDaFeature.find((t) => /^@FEAT-/i.test(t))?.slice(1) ?? ''
  return {
    caminho,
    id: idDaFeature,
    titulo,
    tipo: onde.tipo || tipoDeclarado || '',
    camada: onde.camada || camadaDeclarada || '',
    grupo: onde.grupo,
    modulo: onde.modulo,
    moduloDeclarado: cabecalho['Módulo'] ?? '',
    objetivo: cabecalho['Objetivo'] ?? historia.para,
    historia,
    tags: tagsDaFeature,
    contexto,
    cenarios,
    provasBrutas: brutas,
    revisao,
    historico,
  }
}

// "# prova:" pode listar mais de um teste; cada um é "caminho :: nome do caso".
export function lerProvas(brutas: string[]): { arquivo: string; caso: string }[] {
  const provas: { arquivo: string; caso: string }[] = []
  for (const bruta of brutas) {
    for (const parte of bruta.split(/\s+\+\s+|;\s+(?=tests\/)/)) {
      const m = parte.match(/(tests\/[^\s:]+)(?:\s*::\s*(.+))?/)
      if (m) provas.push({ arquivo: m[1], caso: (m[2] ?? '').trim() })
    }
  }
  return provas
}

// ---------------------------------------------------------------- Código de teste (TypeScript/JavaScript)

const MODIFICADORES_QUE_NAO_SAO_CASO = new Set(['describe', 'beforeEach', 'afterEach', 'beforeAll', 'afterAll', 'step', 'use', 'extend', 'info', 'slow', 'setTimeout', 'configure', 'retries', 'disable', 'serial', 'parallel'])
const MODIFICADORES_DESATIVADOS = new Set(['skip', 'fixme', 'only', 'fail'])

function cadeiaDoCallee(no: ts.Expression): string[] {
  const cadeia: string[] = []
  let atual: ts.Expression = no
  while (ts.isPropertyAccessExpression(atual)) { cadeia.unshift(atual.name.text); atual = atual.expression }
  if (ts.isIdentifier(atual)) cadeia.unshift(atual.text)
  else return []
  return cadeia
}

function textoLiteral(no: ts.Node | undefined): string | null {
  if (!no) return null
  if (ts.isStringLiteral(no) || ts.isNoSubstitutionTemplateLiteral(no)) return no.text
  if (ts.isTemplateExpression(no)) return no.head.text + no.templateSpans.map((s) => '…' + s.literal.text).join('')
  return null
}

function contarAssercoes(no: ts.Node): number {
  let total = 0
  const visitar = (n: ts.Node) => {
    if (ts.isCallExpression(n)) {
      const cadeia = cadeiaDoCallee(n.expression)
      // expect(x).toBe(y) conta uma vez (a chamada expect); assert.equal(...) conta uma vez.
      if (cadeia[0] === 'assert' || (cadeia[0] === 'expect' && cadeia.length <= 2)) total += 1
    }
    ts.forEachChild(n, visitar)
  }
  visitar(no)
  return total
}

export function lerCodigoDeTeste(caminho: string, fonte: string) {
  const arquivo = ts.createSourceFile(caminho, fonte, ts.ScriptTarget.Latest, true, caminho.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS)
  const linhaDe = (pos: number) => arquivo.getLineAndCharacterOfPosition(pos).line + 1
  const casos: Omit<CasoDeTeste, 'status'>[] = []
  const passos: { palavra: string; padrao: string; linha: number }[] = []
  const desativadosCondicionais: { linha: number; motivo: string }[] = []
  const importacoes: string[] = []

  const visitar = (n: ts.Node) => {
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier)) importacoes.push(n.moduleSpecifier.text)
    if (ts.isCallExpression(n)) {
      const cadeia = cadeiaDoCallee(n.expression)
      const raiz = cadeia[0]
      const modificadores = cadeia.slice(1)
      if ((raiz === 'test' || raiz === 'it') && !modificadores.some((m) => MODIFICADORES_QUE_NAO_SAO_CASO.has(m))) {
        const nome = textoLiteral(n.arguments[0])
        const desativado = modificadores.find((m) => MODIFICADORES_DESATIVADOS.has(m)) ?? ''
        if (nome !== null) {
          const corpo = n.arguments[n.arguments.length - 1]
          casos.push({ nome, linha: linhaDe(n.getStart(arquivo)), fim: linhaDe(n.end), assercoes: corpo ? contarAssercoes(corpo) : 0, desativado })
        } else if (desativado) {
          desativadosCondicionais.push({ linha: linhaDe(n.getStart(arquivo)), motivo: `${raiz}.${desativado} condicional` })
        }
      }
      if (['Dado', 'Quando', 'Entao', 'Given', 'When', 'Then'].includes(raiz ?? '') && modificadores.length === 0) {
        const padrao = textoLiteral(n.arguments[0])
        if (padrao !== null) passos.push({ palavra: raiz === 'Entao' ? 'Então' : raiz!, padrao, linha: linhaDe(n.getStart(arquivo)) })
      }
    }
    ts.forEachChild(n, visitar)
  }
  visitar(arquivo)
  return { casos, passos, desativadosCondicionais, importacoes }
}

// Importação relativa -> caminho do repositório, para ligar teste a POM/util/fixture.
export function resolverImportacao(origem: string, importacao: string, existentes: Set<string>): string | null {
  if (!importacao.startsWith('.')) return null
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(origem), importacao))
  for (const sufixo of ['', '.ts', '.mjs', '.js', '/index.ts', '/index.mjs']) {
    if (existentes.has(base + sufixo)) return base + sufixo
  }
  return null
}

// ---------------------------------------------------------------- Resultados reais

const decodificar = (s: string) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

const semCoresDoTerminal = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '')

// Caminho absoluto do Windows/Linux -> "tests/..." do repositório.
export function caminhoRelativoDoRepositorio(absoluto: string): string {
  const posix = absoluto.replace(/\\/g, '/')
  const i = posix.indexOf('/tests/')
  return i >= 0 ? posix.slice(i + 1) : posix
}

// Relatório junit do node:test (resultado-unitarios.xml).
export function lerResultadoUnitarios(xml: string): Execucao[] {
  const resultados: Execucao[] = []
  for (const m of xml.matchAll(/<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g)) {
    const atributos = (nome: string) => decodificar(m[1].match(new RegExp(`\\b${nome}="([^"]*)"`))?.[1] ?? '')
    const interno = m[3] ?? ''
    const falha = interno.match(/<failure\b([^>]*?)(?:\/>|>([\s\S]*?)<\/failure>)/)
    const pulado = /<skipped\b/.test(interno)
    const mensagem = falha ? decodificar(falha[1].match(/message="([^"]*)"/)?.[1] ?? falha[2] ?? '') : ''
    resultados.push({
      arquivo: caminhoRelativoDoRepositorio(atributos('file')),
      nome: atributos('name'),
      status: falha ? 'falhou' : pulado ? 'pulado' : 'aprovado',
      duracaoMs: Math.round(Number(atributos('time')) * 1000) || 0,
      mensagem: semCoresDoTerminal(mensagem).slice(0, 2000),
      anexos: [],
    })
  }
  return resultados
}

type SuitePlaywright = { title?: string; file?: string; suites?: SuitePlaywright[]; specs?: any[] }

// Relatório json do Playwright (resultado-playwright.json). Para os testes do projeto "legado" o arquivo
// é o próprio .spec.ts; para os cenários do playwright-bdd a identidade é o título do cenário.
export function lerResultadoPlaywright(json: { suites?: SuitePlaywright[] }): Execucao[] {
  const resultados: Execucao[] = []
  const percorrer = (suite: SuitePlaywright, arquivoPai: string) => {
    const arquivo = suite.file ?? arquivoPai
    for (const spec of suite.specs ?? []) {
      for (const teste of spec.tests ?? []) {
        const execucoes: any[] = teste.results ?? []
        const ultima = execucoes[execucoes.length - 1]
        const status: Status = teste.status === 'skipped' || ultima?.status === 'skipped' ? 'pulado'
          : teste.status === 'expected' && ultima?.status === 'passed' && teste.expectedStatus !== 'failed' ? 'aprovado'
          : execucoes.length ? 'falhou' : 'nao-executado'
        resultados.push({
          arquivo: arquivo.startsWith('.features-gen') ? '' : `tests/steps/e2e/${arquivo}`.replace('tests/steps/e2e/tests/steps/e2e/', 'tests/steps/e2e/'),
          nome: spec.title,
          status,
          duracaoMs: Math.round(ultima?.duration ?? 0),
          mensagem: semCoresDoTerminal(ultima?.error?.message ?? '').slice(0, 2000),
          anexos: (ultima?.attachments ?? []).filter((a: any) => a.path).map((a: any) => ({ nome: a.name, caminho: String(a.path).replace(/\\/g, '/') })),
        })
      }
    }
    for (const filha of suite.suites ?? []) percorrer(filha, arquivo)
  }
  for (const suite of json.suites ?? []) percorrer(suite, suite.file ?? '')
  return resultados
}

// ---------------------------------------------------------------- Montagem

export type EntradaDeDocumentacao = {
  // Todos os arquivos de tests/ (features, steps, pom, utils, fixtures, config) com o texto já em LF.
  fontes: [string, string][]
  caminhos: MapaRotas
  // Arquivos de tests/ que não são texto de código (vídeo, imagem...) mas podem ser citados em "# prova:".
  outrosArquivos?: string[]
  unitarios?: { geradoEm: string; resultados: Execucao[] } | null
  playwright?: { geradoEm: string; resultados: Execucao[] } | null
}

const comparar = (a: string, b: string) => a.localeCompare(b, 'pt')
const normalizarTexto = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

function resumirStatus(lista: Status[]): Status {
  if (!lista.length) return 'nao-executado'
  if (lista.includes('falhou')) return 'falhou'
  if (lista.every((s) => s === 'aprovado')) return 'aprovado'
  if (lista.every((s) => s === 'nao-executado')) return 'nao-executado'
  if (lista.includes('nao-executado')) return 'nao-executado'
  return lista.includes('aprovado') ? 'aprovado' : 'pulado'
}

export function montarDocumentacaoDeTestes(entrada: EntradaDeDocumentacao) {
  const { fontes, caminhos } = entrada
  const existentes = new Set(fontes.map(([nome]) => nome))
  const existentesOuMidia = new Set([...existentes, ...(entrada.outrosArquivos ?? [])])
  const execucoes = [...(entrada.unitarios?.resultados ?? []), ...(entrada.playwright?.resultados ?? [])]

  // Mesma medição do inventário: só steps e o servidor de teste entram na contagem de casos/asserções.
  const paraInventario = fontes.filter(([n]) => n.startsWith('tests/steps/') || n === 'tests/config/servidor-teste.ts')
  const inventario = montarInventario(paraInventario, caminhos)
  const registroDe = new Map<string, Registro>(inventario.registros.map((r) => [r.arquivo, r]))

  // ---- Arquivos de código
  const codigoLido = new Map<string, ReturnType<typeof lerCodigoDeTeste>>()
  for (const [nome, fonte] of fontes) if (!nome.endsWith('.feature')) codigoLido.set(nome, lerCodigoDeTeste(nome, fonte))

  const resultadoDoCaso = (arquivo: string, nome: string): Execucao | undefined =>
    execucoes.find((e) => e.arquivo === arquivo && e.nome === nome)
  const resultadoPorTitulo = (titulo: string): Execucao | undefined => execucoes.find((e) => e.arquivo === '' && e.nome === titulo)

  const arquivos = fontes.map(([nome, fonte]) => {
    const categoria = categoriaDoArquivo(nome)
    const onde = localizar(nome)
    const lido = codigoLido.get(nome)
    const registro = registroDe.get(nome)
    const casos: CasoDeTeste[] = (lido?.casos ?? []).map((c) => {
      const exec = resultadoDoCaso(nome, c.nome)
      return { ...c, status: c.desativado === 'skip' || c.desativado === 'fixme' ? 'pulado' : exec?.status ?? 'nao-executado' }
    })
    const importados = (lido?.importacoes ?? []).map((i) => resolverImportacao(nome, i, existentes)).filter((i): i is string => !!i)
    const desativados = [
      ...casos.filter((c) => c.desativado).map((c) => ({ linha: c.linha, motivo: `${c.desativado}: ${c.nome}` })),
      ...(lido?.desativadosCondicionais ?? []),
    ]
    return {
      caminho: nome,
      categoria,
      tipo: categoria === 'pom' || categoria === 'util' || categoria === 'fixture' || categoria === 'config' ? categoria : onde.tipo,
      camada: onde.camada,
      grupo: onde.grupo,
      modulo: onde.modulo,
      linguagem: nome.endsWith('.feature') ? 'gherkin' : nome.endsWith('.ts') ? 'typescript' : 'javascript',
      linhas: fonte.split('\n').length,
      fonte,
      casos,
      passos: lido?.passos ?? [],
      assercoes: registro?.assercoes ?? casos.reduce((a, c) => a + c.assercoes, 0),
      rotas: registro?.rotas ?? [],
      metodos: registro?.metodos ?? [],
      imports: {
        pom: importados.filter((i) => i.startsWith('tests/pom/')),
        utils: importados.filter((i) => i.startsWith('tests/utils/')),
        fixtures: importados.filter((i) => i.startsWith('tests/fixtures/') || i.startsWith('tests/config/')),
      },
      desativados,
      status: categoria === 'teste' || categoria === 'spec' ? resumirStatus(casos.map((c) => c.status)) : ('nao-executado' as Status),
      relacionados: [] as string[],
    }
  })
  const arquivoDe = new Map(arquivos.map((a) => [a.caminho, a]))

  // ---- Features
  const features: FeatureDocumentada[] = []
  const provasPorArquivo = new Map<string, string[]>()
  const provasSemArquivo: string[] = []
  const provasSemCaso: string[] = []
  const regras: { feature: string; cenario: string; modulo: string; regra: string }[] = []

  for (const [nome, fonte] of fontes.filter(([n]) => n.endsWith('.feature'))) {
    const lida = lerFeature(nome, fonte)
    const dirDeSteps = path.posix.dirname(nome.replace('tests/features/', 'tests/steps/'))
    const steps = arquivos.filter((a) => a.categoria === 'steps' && path.posix.dirname(a.caminho) === dirDeSteps).map((a) => a.caminho)
    const cenarios: Cenario[] = lida.cenarios.map((c, i) => {
      const provas: Prova[] = lerProvas(lida.provasBrutas[i] ?? []).map((p) => {
        const alvo = arquivoDe.get(p.arquivo)
        if (!alvo && existentesOuMidia.has(p.arquivo)) return { ...p, arquivoExiste: true, casoExiste: true, status: 'nao-executado' as Status }
        if (!alvo) { provasSemArquivo.push(`${lida.id || nome} ${c.id}: ${p.arquivo}`); return { ...p, arquivoExiste: false, casoExiste: false, status: 'nao-executado' as Status } }
        // "(script, sem nome de teste)" descreve o arquivo inteiro; "${tipo}" marca um nome montado em laço.
        const descritiva = p.caso.startsWith('(')
        const prefixo = normalizarTexto(p.caso.split('${')[0])
        const casoAlvo = p.caso && !descritiva ? alvo.casos.find((k) => k.nome === p.caso) ?? alvo.casos.find((k) => normalizarTexto(k.nome).startsWith(prefixo)) : undefined
        if (p.caso && !descritiva && !casoAlvo) provasSemCaso.push(`${c.id || lida.id}: ${p.arquivo} :: ${p.caso}`)
        provasPorArquivo.set(p.arquivo, [...(provasPorArquivo.get(p.arquivo) ?? []), nome])
        return { ...p, arquivoExiste: true, casoExiste: !p.caso || descritiva || !!casoAlvo, status: casoAlvo?.status ?? (p.caso && !descritiva ? 'nao-executado' : alvo.status) }
      })
      // Cenário executável pelo playwright-bdd: o resultado vem do título do cenário.
      const direto = provas.length ? undefined : resultadoPorTitulo(c.titulo)
      const status: Status = provas.length ? resumirStatus(provas.map((p) => p.status)) : direto?.status ?? 'nao-executado'
      if (c.porque) regras.push({ feature: lida.id, cenario: c.id, modulo: `${lida.grupo}/${lida.modulo}`, regra: c.porque })
      return { ...c, provas, status }
    })
    for (const s of steps) provasPorArquivo.set(s, [...(provasPorArquivo.get(s) ?? []), nome])
    features.push({
      caminho: nome, id: lida.id, titulo: lida.titulo, tipo: lida.tipo, camada: lida.camada, grupo: lida.grupo, modulo: lida.modulo,
      objetivo: lida.objetivo, historia: lida.historia, tags: lida.tags, contexto: lida.contexto, cenarios, steps,
      revisao: lida.revisao, historico: lida.historico, status: resumirStatus(cenarios.map((c) => c.status)),
    })
  }
  features.sort((a, b) => comparar(a.caminho, b.caminho))

  // ---- Navegação entre arquivos relacionados (feature <-> steps <-> spec/test <-> POM <-> util)
  const ligar = (a: string, b: string) => {
    const x = arquivoDe.get(a), y = arquivoDe.get(b)
    if (!x || !y || a === b) return
    if (!x.relacionados.includes(b)) x.relacionados.push(b)
    if (!y.relacionados.includes(a)) y.relacionados.push(a)
  }
  for (const f of features) {
    for (const s of f.steps) ligar(f.caminho, s)
    for (const c of f.cenarios) for (const p of c.provas) ligar(f.caminho, p.arquivo)
  }
  for (const a of arquivos) for (const i of [...a.imports.pom, ...a.imports.utils, ...a.imports.fixtures]) ligar(a.caminho, i)
  for (const a of arquivos) a.relacionados.sort(comparar)

  // ---- Comparação entre o que está documentado e o que existe
  const testesSemFeature = arquivos
    .filter((a) => (a.categoria === 'teste' || a.categoria === 'spec') && a.casos.length > 0 && !provasPorArquivo.has(a.caminho))
    .map((a) => a.caminho)
  const cenariosSemIdentificador = features.flatMap((f) => f.cenarios.filter((c) => !c.id).map((c) => `${f.caminho}:${c.linha} ${c.titulo}`))
  const featuresSemProva = features.filter((f) => f.cenarios.some((c) => !c.provas.length) && !f.steps.length).map((f) => f.caminho)

  // ---- Duplicidades
  const nomesDeCaso = new Map<string, string[]>()
  for (const a of arquivos) for (const c of a.casos) nomesDeCaso.set(c.nome, [...(nomesDeCaso.get(c.nome) ?? []), a.caminho])
  const contagem = (ids: string[]) => {
    const vistos = new Map<string, number>()
    for (const id of ids.filter(Boolean)) vistos.set(id, (vistos.get(id) ?? 0) + 1)
    return [...vistos].filter(([, n]) => n > 1).map(([id, n]) => `${id} (${n}x)`).sort(comparar)
  }
  const duplicidades = {
    rotasEmMuitosArquivos: inventario.duplicidade,
    casosComMesmoNome: [...nomesDeCaso].filter(([, l]) => l.length > 1).map(([nome, l]) => `${nome} — ${l.join(', ')}`).sort(comparar),
    identificadoresRepetidos: [...contagem(features.map((f) => f.id)), ...contagem(features.flatMap((f) => f.cenarios.map((c) => c.id)))],
  }

  // ---- Desativados
  const desativados = [
    ...arquivos.flatMap((a) => a.desativados.map((d) => ({ arquivo: a.caminho, linha: d.linha, motivo: d.motivo }))),
    ...features.flatMap((f) => [
      ...f.tags.filter((t) => TAGS_DE_DESATIVADO.test(t)).map((t) => ({ arquivo: f.caminho, linha: 1, motivo: `tag ${t} na funcionalidade` })),
      ...f.cenarios.flatMap((c) => c.tags.filter((t) => TAGS_DE_DESATIVADO.test(t)).map((t) => ({ arquivo: f.caminho, linha: c.linha, motivo: `tag ${t} em ${c.id || c.titulo}` }))),
    ]),
  ]

  // ---- Cobertura por módulo
  const chaveDoModulo = (tipo: string, camada: string, grupo: string, modulo: string) => `${tipo}|${camada}|${grupo}/${modulo}`
  const cobertura = new Map<string, { tipo: string; camada: string; modulo: string; features: number; cenarios: number; arquivos: number; casos: number; assercoes: number; rotas: Set<string>; aprovados: number; falhas: number }>()
  const entradaDoModulo = (tipo: string, camada: string, grupo: string, modulo: string) => {
    const k = chaveDoModulo(tipo, camada, grupo, modulo)
    if (!cobertura.has(k)) cobertura.set(k, { tipo, camada, modulo: `${grupo}/${modulo}`, features: 0, cenarios: 0, arquivos: 0, casos: 0, assercoes: 0, rotas: new Set(), aprovados: 0, falhas: 0 })
    return cobertura.get(k)!
  }
  for (const f of features) {
    const m = entradaDoModulo(f.tipo, f.camada, f.grupo, f.modulo)
    m.features += 1
    m.cenarios += f.cenarios.length
    m.aprovados += f.cenarios.filter((c) => c.status === 'aprovado').length
    m.falhas += f.cenarios.filter((c) => c.status === 'falhou').length
  }
  for (const a of arquivos.filter((x) => x.categoria === 'teste' || x.categoria === 'spec' || x.categoria === 'steps')) {
    const m = entradaDoModulo(a.tipo, a.camada, a.grupo, a.modulo)
    m.arquivos += 1
    m.casos += a.casos.length
    m.assercoes += a.assercoes
    for (const r of a.rotas) m.rotas.add(r)
  }

  // ---- Rastreabilidade: requisito (história/@FEAT) -> cenário (@CT) -> arquivo/código -> resultado
  const rastreabilidade = features.flatMap((f) => f.cenarios.map((c) => ({
    feature: f.id,
    caminhoDaFeature: f.caminho,
    requisito: `${f.historia.como} · ${f.historia.quero}`.trim(),
    cenario: c.id,
    titulo: c.titulo,
    codigo: c.provas.length
      ? c.provas.map((p) => ({ arquivo: p.arquivo, caso: p.caso, status: p.status }))
      : f.steps.map((s) => ({ arquivo: s, caso: '', status: c.status })),
    status: c.status,
  })))

  // ---- Árvore Tipo -> Camada -> Módulo -> Funcionalidade -> Cenário
  type No = { id: string; nome: string; nivel: 'tipo' | 'camada' | 'modulo' | 'feature' | 'cenario'; filhos: No[]; referencia?: string; status?: Status }
  const arvore: No[] = []
  const filho = (pai: No[], id: string, nome: string, nivel: No['nivel']): No => {
    let no = pai.find((n) => n.id === id)
    if (!no) { no = { id, nome, nivel, filhos: [] }; pai.push(no) }
    return no
  }
  for (const f of features) {
    const tipo = filho(arvore, f.tipo, f.tipo, 'tipo')
    const camada = filho(tipo.filhos, `${f.tipo}/${f.camada}`, f.camada, 'camada')
    const modulo = filho(camada.filhos, `${f.tipo}/${f.camada}/${f.grupo}/${f.modulo}`, `${f.grupo}/${f.modulo}`, 'modulo')
    const no = filho(modulo.filhos, f.caminho, f.titulo || f.id, 'feature')
    no.referencia = f.caminho
    no.status = f.status
    for (const c of f.cenarios) no.filhos.push({ id: `${f.caminho}#${c.id || c.linha}`, nome: c.titulo, nivel: 'cenario', filhos: [], referencia: f.caminho, status: c.status })
  }
  const ordenar = (nos: No[]) => { nos.sort((a, b) => comparar(a.nome, b.nome)); nos.forEach((n) => n.nivel !== 'feature' && ordenar(n.filhos)) }
  ordenar(arvore)

  // ---- Resumo e execução
  const cenarios = features.flatMap((f) => f.cenarios)
  const executados = (campo: Status) => cenarios.filter((c) => c.status === campo).length
  const falhasDeExecucao = execucoes.filter((e) => e.status === 'falhou').map((e) => ({ arquivo: e.arquivo, nome: e.nome, mensagem: e.mensagem, anexos: e.anexos }))
  const { saida: saidaInventario } = inventario

  return {
    geradoEm: new Date().toISOString(),
    resumo: {
      features: features.length,
      cenarios: cenarios.length,
      arquivosDeTeste: arquivos.filter((a) => a.categoria === 'teste' || a.categoria === 'spec').length,
      casos: saidaInventario.medido.casos,
      assercoes: saidaInventario.medido.assercoes,
      rotasCitadas: saidaInventario.medido.rotasCitadas,
      aprovados: executados('aprovado'),
      falhas: executados('falhou'),
      pulados: executados('pulado'),
      naoExecutados: executados('nao-executado'),
    },
    execucao: {
      unitarios: entrada.unitarios ? { geradoEm: entrada.unitarios.geradoEm, casos: entrada.unitarios.resultados.length } : null,
      playwright: entrada.playwright ? { geradoEm: entrada.playwright.geradoEm, casos: entrada.playwright.resultados.length } : null,
      falhas: falhasDeExecucao,
    },
    arvore,
    features,
    arquivos,
    regras,
    cobertura: [...cobertura.values()].map((m) => ({ ...m, rotas: m.rotas.size })).sort((a, b) => comparar(`${a.tipo}/${a.camada}/${a.modulo}`, `${b.tipo}/${b.camada}/${b.modulo}`)),
    comparacao: { testesSemFeature, provasSemArquivo, provasSemCaso, featuresSemProva, cenariosSemIdentificador },
    duplicidades,
    desativados,
    rastreabilidade,
  }
}

export type DocumentacaoDeTestes = ReturnType<typeof montarDocumentacaoDeTestes>
