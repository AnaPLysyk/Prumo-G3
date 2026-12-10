// Medição pura da suíte de testes: recebe (nome, fonte) e o mapa de rotas do Swagger e devolve o
// inventário. Separada do CLI de propósito — assim tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs injeta
// fontes sintéticas e prova que cada classe de falha dispara sem subir a Fastify nem tocar no disco.
//
// O que ela mede e por quê:
//  - rotas citadas vs. rotas registradas: um teste pode chamar rota que a API não tem mais (T-004);
//  - casos e asserções por arquivo: "595 testes" não diz se algum deles não afirma nada;
//  - escrita sem reconsulta: chamar POST e só olhar 200 não prova persistência;
//  - .only / skip: uma linha reduz a suíte inteira sem ninguém perceber.
import { createHash } from 'node:crypto'

export const METODOS_ROTA = ['get', 'put', 'post', 'delete', 'patch']
// `${expr}` e `{param}` descrevem o mesmo segmento. O buraco vira `§` (e não `{}`) para que a
// comparação com `{endereco}` do Swagger funcione e para que um segmento parcialmente interpolado
// (`/api/v1${caminho}` → `v1§`) seja reconhecível como base de concatenação, não como rota.
export const BURACO = '§'

export function normalizar(bruto: string): string {
  const semQuery = bruto.split('?')[0].split('#')[0]
  return semQuery.replace(/\$\{[^}]*\}/g, BURACO).replace(/\{[^}]*\}/g, BURACO).replace(/\/+$/, '') || '/'
}

export type MapaRotas = Map<string, Set<string>>

// O Swagger é o registro do que a API expõe de verdade. Detalhe medido: operação não tem `.length`, e a
// primeira versão testou `itens[m]?.length` — o mapa saiu vazio, "escritas sem teste" contou zero e o
// inventário mentiu de forma limpa (verde, vazio, silencioso).
export function mapaDeRotas(swagger: { paths?: Record<string, Record<string, any>> }): MapaRotas {
  const mapa: MapaRotas = new Map()
  for (const [caminho, itens] of Object.entries(swagger.paths ?? {})) {
    mapa.set(caminho, new Set(METODOS_ROTA.filter((m) => itens[m])))
  }
  return mapa
}

// Espaços de nome derivados do Swagger real: `/auth`, `/me`, `/admin`, `/sites`... Sem lista manual.
export function primeirosSegmentos(caminhos: MapaRotas): Set<string> {
  return new Set([...caminhos.keys()].map((c) => c.split('/').filter(Boolean)[2]).filter(Boolean) as string[])
}

// Fastify resolve estático antes de paramétrico: `/api/v1/me/sites/rascunho` é rota própria, e não uma
// instância de `/api/v1/me/sites/{endereco}`. Sem preferir a correspondência exata, a citação era
// creditada ao `{endereco}` e a rota real aparecia como "sem teste" — buraco que parecia cobertura.
export function criarResolver(caminhos: MapaRotas) {
  return function resolver(caminho: string): { rota: string; metodos: Set<string> } | null {
    const segmentos = caminho.split('/').filter(Boolean)
    let melhor: { rota: string; metodos: Set<string>; exatas: number } | null = null
    for (const [rota, metodos] of caminhos) {
      const reais = rota.split('/').filter(Boolean)
      if (reais.length !== segmentos.length) continue
      let exatas = 0
      const ok = reais.every((seg, i) => {
        if (seg.startsWith('{')) return true
        if (seg === segmentos[i]) {
          exatas += 1
          return true
        }
        return false
      })
      if (ok && (!melhor || exatas > melhor.exatas)) melhor = { rota, metodos, exatas }
    }
    return melhor
  }
}

const SUPORTE = new Set(['tests/config/servidor-teste.ts', 'tests/steps/e2e/backend/compartilhado/banco/contrato-migrations.mjs'])

export type Natureza =
  | 'unit-http' | 'unit-unidade' | 'playwright' | 'postgres-ci' | 'piloto-local' | 'piloto-neon'
  | 'carga' | 'sonda' | 'apoio'

export function classificar(arquivo: string, fonte: string): Natureza {
  if (SUPORTE.has(arquivo)) return 'apoio'
  if (arquivo.startsWith('tests/reproducao/')) return 'sonda'
  if (arquivo.startsWith('tests/steps/carga/')) return 'carga'
  if (arquivo.endsWith('.spec.ts')) return 'playwright'
  if (arquivo.includes('postgres-ci')) return 'postgres-ci'
  if (arquivo.includes('neon-piloto')) return 'piloto-neon'
  if (arquivo.includes('piloto-local')) return 'piloto-local'
  // Subir a Fastify e injetar requisição é outra natureza: cobre contrato HTTP, não função isolada.
  if (/buildApp\(/.test(fonte) && /\.inject\(/.test(fonte)) return 'unit-http'
  return 'unit-unidade'
}

// Contar `test(` puro inchava o Playwright com beforeEach/afterEach/step/describe (382 "casos" contra
// 265 testes declarados). Casos são só declarações; encadeamentos de ciclo de vida ficam fora e
// `.only`/`.skip`/`.each` continuam contando — um teste pulado é um teste que existe e não roda.
const NAO_SAO_CASO = /^(before|after)(Each|All)$|^step$|^describe$|^use$|^extend$|^info$|^slow$|^retries$|^setTimeout$|^fail$|^configure$|^disable$/
export function contarCasos(fonte: string): number {
  let total = 0
  for (const m of fonte.matchAll(/(?:^|\n)\s*(?:test|it)((?:\.\w+)+)?\s*\(/g)) {
    const cadeia = (m[1] ?? '').split('.').filter(Boolean)
    if (cadeia.some((parte) => NAO_SAO_CASO.test(parte))) continue
    total += 1
  }
  return total
}

// Superfícies que o app padrão não registra — só existem quando o arquivo que as chama liga o piloto.
// Não é allowlist aberta: sem o marcador de montagem no mesmo arquivo, a citação volta a ser defeito.
export const CONDICIONAIS: { prefixo: string; montadoPor: RegExp; motivo: string }[] = [
  { prefixo: '/api/v1/agenda/', montadoPor: /agendaPiloto|registrarAgenda/, motivo: 'buildApp({agendaPiloto:true}) / registrarAgenda em app próprio' },
  { prefixo: '/api/v1/agenda-webhook/', montadoPor: /agendaWebhookPiloto|registrarWebhookAgenda/, motivo: 'webhook do piloto de agendamento' },
]

const RE_LITERAIS = /['"`](\/[^'"`\n]{2,120})['"`]/g
// Globo do Playwright (`'**/api/v1/x/**'`): `*` e `**` viram buraco; `/**` no fim é só prefixo.
const RE_GLOBOS = /['"`]\*{1,2}(\/api\/[^'"`\n]{2,120})['"`]/g
// Expressão regular de rota (`page.route(/\/api\/v1\/x$/)`): o corpo vai até a barra não escapada.
const RE_REGEX_DE_ROTA = /\\\/api\\\/v1((?:\\\/|[^\/\n])*)\//g

// Junta 'a' + 'b' em 'ab' para a rota montada por concatenação de literais ser vista inteira.
// Concatenação com variável não se resolve aqui: vira citação inconclusiva, nunca "rota inexistente".
export function juntarConcatenacao(fonte: string): string {
  let atual = fonte
  for (let i = 0; i < 8; i++) {
    const proximo = atual.replace(/(['"`])([^'"`\n]*)\1\s*\+\s*(['"`])([^'"`\n]*)\3/g, (_t, _a, x, _b, y) => `'${x}${y}'`)
    if (proximo === atual) break
    atual = proximo
  }
  return atual
}

// Traduz o corpo de uma regex de rota para o caminho que ela descreve. Devolve null quando sobra
// operador que não se traduz com segurança (alternância, grupos): aí a citação é inconclusiva.
export function caminhoDeRegex(corpo: string): string | null {
  const limpo = corpo
    .replace(/\\\//g, '/')
    .replace(/\((?:\?:)?\\\?\.\*\)\?/g, '')
    .replace(/\\\?\.\*\$?/g, '')
    .replace(/\$$/, '')
    .replace(/\[\^\/\]\+|\.\+|\.\*|\\d\+|\\w\+/g, BURACO)
  if (/[()[\]|+*?\\]/.test(limpo)) return null
  return `/api/v1${limpo}`
}

// Arquivo que importa o próprio auditor é teste do auditor: as rotas ali dentro são iscas escritas para
// provar que a checagem dispara. A isenção é estreita de duas formas — só para quem importa o módulo, e
// só quando o import é código de verdade (não a string citada dentro de um template de teste).
const RE_FIXTURE_DE_AUDITOR = /from\s+['"][^'"]*\/(auditoria-de-testes|contrato-migrations)(\.ts|\.mjs)['"]/g
export function eFixtureDeAuditor(fonte: string): boolean {
  const regioes = regioesDeTexto(fonte)
  for (const m of fonte.matchAll(RE_FIXTURE_DE_AUDITOR)) {
    if (!estaEmTexto(m.index ?? 0, regioes)) return true
  }
  return false
}

// ── Código vs. texto: isca não executa ───────────────────────────────────
// `test.only` dentro de um template string é texto (é assim que o teste do auditor carrega a isca);
// `test.only` em código reduz a suíte inteira. Isentar o arquivo por importar o auditor deixava o buraco
// aberto: bastava acrescentar um `.only` de verdade naquele mesmo arquivo para o gate calar. Daí esta
// varredura — a isenção passa a ser da região de texto (comentário, string, parte literal de template),
// e não do arquivo. Limitação assumida: `test['only'](` ou código gerado por eval não são reconhecidos;
// isso é ofuscação deliberada e se pega na revisão do diff, não com regex.
type Regioes = Array<[number, number]>

function pularStringSimples(fonte: string, i: number, aspas: string, regioes: Regioes): number {
  let j = i + 1
  while (j < fonte.length) {
    if (fonte[j] === '\\') { j += 2; continue }
    if (fonte[j] === aspas) { regioes.push([i + 1, j]); return j + 1 }
    if (fonte[j] === '\n') { regioes.push([i + 1, j]); return j }
    j += 1
  }
  regioes.push([i + 1, fonte.length])
  return fonte.length
}

// Depois de `/` só existe regex literal onde um valor é esperado; o carácter significativo anterior diz
// em qual caso se está. Sem isto, /['"`]/ num teste seria lido como string e o arquivo inteiro depois
// dele viraria "texto" — a isenção vazaria exatamente na direção perigosa.
const ANTES_DE_REGEX = new Set(['=', '(', ',', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', '\n'])
function eInicioDeRegex(fonte: string, i: number): boolean {
  let j = i - 1
  while (j >= 0 && (fonte[j] === ' ' || fonte[j] === '\t')) j -= 1
  if (j < 0) return true
  return ANTES_DE_REGEX.has(fonte[j])
}

function pularRegex(fonte: string, i: number, regioes: Regioes): number {
  let j = i + 1
  let classe = false
  while (j < fonte.length) {
    const c = fonte[j]
    if (c === '\\') { j += 2; continue }
    if (c === '\n') { regioes.push([i, j]); return j }
    if (c === '[') classe = true
    else if (c === ']') classe = false
    else if (c === '/' && !classe) {
      while (j + 1 < fonte.length && /[gimsuyvd]/.test(fonte[j + 1])) j += 1
      regioes.push([i, j])
      return j + 1
    }
    j += 1
  }
  regioes.push([i, fonte.length])
  return fonte.length
}

function pularComentario(fonte: string, i: number, regioes: Regioes): number {
  if (fonte[i + 1] === '/') {
    const n = fonte.indexOf('\n', i)
    const fim = n === -1 ? fonte.length : n
    regioes.push([i, fim])
    return fim
  }
  const n = fonte.indexOf('*/', i + 2)
  const fim = n === -1 ? fonte.length : n + 2
  regioes.push([i, fim])
  return fim
}

function varrerCodigo(fonte: string, i: number, regioes: Regioes): number {
  while (i < fonte.length) {
    const c = fonte[i]
    if (c === '\\') { i += 2; continue }
    if (c === "'" || c === '"') { i = pularStringSimples(fonte, i, c, regioes); continue }
    if (c === '/' && (fonte[i + 1] === '/' || fonte[i + 1] === '*')) { i = pularComentario(fonte, i, regioes); continue }
    if (c === '`') { i = coletarTemplate(fonte, i, regioes); continue }
    if (c === '{') { i = varrerCodigo(fonte, i + 1, regioes); continue }
    // Fecha o bloco/template em que se entrou: devolve a posição seguinte ao `}` para o chamador retomar
    // o texto literal do lugar certo.
    if (c === '}') return i + 1
    if (c === '/' && eInicioDeRegex(fonte, i)) { i = pularRegex(fonte, i, regioes); continue }
    i += 1
  }
  return fonte.length
}

function coletarTemplate(fonte: string, inicio: number, regioes: Regioes): number {
  let i = inicio + 1
  let desde = i
  while (i < fonte.length) {
    const c = fonte[i]
    if (c === '\\') { i += 2; continue }
    if (c === '`') { regioes.push([desde, i]); return i + 1 }
    if (c === '$' && fonte[i + 1] === '{') {
      regioes.push([desde, i])
      i = varrerCodigo(fonte, i + 2, regioes)
      desde = i
      continue
    }
    i += 1
  }
  regioes.push([desde, fonte.length])
  return fonte.length
}

/** Regiões [início, fim) que não são código: comentários, strings e a parte literal de templates. */
export function regioesDeTexto(fonte: string): Regioes {
  const regioes: Regioes = []
  varrerCodigo(fonte, 0, regioes)
  return regioes
}

export function estaEmTexto(pos: number, regioes: Regioes): boolean {
  return regioes.some(([a, b]) => pos >= a && pos < b)
}

// Os objetos de `.inject({...})` que não declaram `method`. O light-my-request usa GET nesse caso — é o
// default do `inject`, não uma concessão do medidor — e é exatamente assim que os testes de agenda
// relêem o que acabaram de escrever (`app.inject({url, headers:g})` depois do PUT). Sem contar isso, o
// arquivo aparece como "escreveu e não releu" tendo relido.
function countInjectsSemMetodo(fonte: string, regioes: Regioes): number {
  let total = 0
  for (const m of fonte.matchAll(/\.inject\(\s*\{/g)) {
    if (estaEmTexto(m.index ?? 0, regioes)) continue
    const inicio = (m.index ?? 0) + m[0].length - 1
    let profundidade = 0
    let fim = fonte.length
    for (let i = inicio; i < fonte.length; i += 1) {
      if (estaEmTexto(i, regioes)) continue
      if (fonte[i] === '{') profundidade += 1
      else if (fonte[i] === '}') {
        profundidade -= 1
        if (!profundidade) { fim = i; break }
      }
    }
    const corpo = fonte.slice(inicio + 1, fim)
    if (!/\bmethod\s*:/.test(corpo) && /\burl\b/.test(corpo)) total += 1
  }
  return total
}

/** Divide as ocorrências de um marcador entre código (real) e texto (isca, comentário, string). */
export function contarMarcadores(fonte: string, re: RegExp): { reais: number; emTexto: number } {
  const regioes = regioesDeTexto(fonte)
  let reais = 0
  let emTexto = 0
  for (const m of fonte.matchAll(re)) {
    if (estaEmTexto(m.index ?? 0, regioes)) emTexto += 1
    else reais += 1
  }
  return { reais, emTexto }
}

export type Registro = {
  arquivo: string
  natureza: Natureza
  linhas: number
  casos: number
  assercoes: number
  rotas: string[]
  // Rotas citadas só dentro de `page.route(...)`: o teste substitui a resposta, não chama a API.
  rotasInterceptadas: string[]
  metodos: string[]
  status: string[]
  citacoesFora: string[]
  // Citações que o auditor não consegue resolver (concatenação com variável, regex com grupos).
  // Não são falha nem cobertura: ficam listadas para revisão humana.
  inconclusivas: string[]
  esperaAusencia: number
  condicionais: string[]
  fixture: boolean
  skips: number
  only: number
  // Ocorrências do mesmo marcador presas em texto entre crases (isca do auditor). Ficam no baseline
  // para que a isenção seja contada e auditável, e não uma diferença que ninguém enxerga.
  skipsEmTexto: number
  onlyEmTexto: number
  retries: number
  mocks: number
  escreve: boolean
  reconsulta: boolean
  // `.inject({url})` sem `method` = GET real. Fica no registro para que o GET creditado seja conferível
  // no baseline, e não uma palavra do medidor.
  getImplicito: number
  hash: string
}

export type Contexto = { caminhos: MapaRotas; nomes: Set<string> }

export function criarContexto(caminhos: MapaRotas): Contexto {
  return { caminhos, nomes: primeirosSegmentos(caminhos) }
}

export function auditarFonte(arquivo: string, fonte: string, ctx: Contexto): Registro {
  const resolver = criarResolver(ctx.caminhos)
  const fixture = eFixtureDeAuditor(fonte)
  const rotas = new Set<string>()
  const rotasInterceptadas = new Set<string>()
  const metodos = new Set<string>()
  const status = new Set<string>()
  const citacoesFora: string[] = []
  const inconclusivas = new Set<string>()
  let esperaAusencia = 0
  const condicionais = new Set<string>()

  // Quatro formas de citar uma rota: literal/template (concatenação de literais já juntada), globo e
  // expressão regular. Citação que não dá para resolver (concatenação com variável, regex com grupos)
  // é INCONCLUSIVA: o auditor não sabe, e dizer "inexistente" sem saber seria acusar sem prova.
  const texto = juntarConcatenacao(fonte)
  const candidatas: { bruto: string; index: number }[] = []
  for (const m of texto.matchAll(RE_LITERAIS)) candidatas.push({ bruto: m[1], index: m.index ?? 0 })
  for (const m of texto.matchAll(RE_GLOBOS)) {
    candidatas.push({ bruto: m[1].replace(/\/\*+$/, '/').replace(/\*+/g, BURACO), index: m.index ?? 0 })
  }
  for (const m of texto.matchAll(RE_REGEX_DE_ROTA)) {
    const caminho = caminhoDeRegex(m[1])
    if (caminho === null) inconclusivas.add(`/api/v1${m[1]}`.slice(0, 80))
    else candidatas.push({ bruto: caminho, index: m.index ?? 0 })
  }
  for (const { bruto, index } of candidatas) {
    if (normalizar(bruto) === '/api/v1') continue
    // Ignora recorte de HTML/CSS capturado em asserção de string (começa com tag ou espaço).
    if (!/^\/[a-z]/.test(bruto)) continue
    const formas = [normalizar(bruto)]
    if (!bruto.startsWith('/api/')) formas.unshift(`/api/v1${normalizar(bruto)}`)
    let achada = false
    for (const forma of formas) {
      const achado = resolver(forma)
      if (achado) {
        // Mock não é chamada HTTP: não conta como cobertura do endpoint nem como escrita no sistema.
        if (/\.route\(\s*\/?$/.test(texto.slice(Math.max(0, index - 40), index))) rotasInterceptadas.add(achado.rota)
        else rotas.add(achado.rota)
        achada = true
        break
      }
    }
    if (achada) continue
    // Base de concatenação não é rota: `/api/v1${caminho}` (segmento `v1§`) e `'/api/v1/sites/'` com o
    // endereço colado depois. O prefixo só é inocente quando existe rota naquele espaço —
    // `/api/v1/agenda/` não tem nenhuma e continua sendo achado real.
    const segmentos = normalizar(bruto).split('/').filter(Boolean)
    if (segmentos.some((s) => s.includes(BURACO) && s !== BURACO)) {
      inconclusivas.add(bruto.slice(0, 80))
      continue
    }
    if (bruto.replace(/\s/g, '').endsWith('/')) {
      const base = normalizar(bruto)
      const namespace = ctx.caminhos.has(base + BURACO) || [...ctx.caminhos.keys()].some((r) => r.startsWith(base + '/'))
      if (namespace) continue
    }
    // Só é "rota fora do Swagger" se pertence ao espaço da API: `/api/v1/...` ou um primeiro segmento
    // que existe no Swagger (`/auth`, `/me`...). Caminho de página do front (`/editor`) fica fora.
    if (!bruto.startsWith('/api/') && !ctx.nomes.has(segmentos[0])) continue
    // Asserção de ausência é produto: "esta rota tem que devolver 404" é como T-004 morreu e como se
    // garante que não volte. Numa janela em torno do literal, a ausência é intenção declarada.
    const janela = texto.slice(Math.max(0, index - 40), index + bruto.length + 120)
    if (/\b404\b/.test(janela)) {
      esperaAusencia += 1
      continue
    }
    // Superfície condicional exige o marcador de montagem no mesmo arquivo.
    const cond = CONDICIONAIS.find((c) => normalizar(bruto).startsWith(c.prefixo) || bruto.startsWith(c.prefixo))
    if (cond && cond.montadoPor.test(fonte)) {
      condicionais.add(`${cond.prefixo} (piloto)`)
      continue
    }
    // Rota citada dentro de comentário não é uma chamada de teste.
    const linha = texto.slice(0, index).split('\n').pop() ?? ''
    if (linha.trimStart().startsWith('//')) continue
    if (fixture) continue
    citacoesFora.push(bruto.slice(0, 80))
  }

  // ── Métodos chamados ──────────────────────────────────────────────────────────
  // Literal de método só conta quando está em código, pela mesma separação que já governa `.only` e
  // `skip` (`regioesDeTexto`). A assimetria é o que torna a regra certa sem matar a forma dominante do
  // Playwright: a região de string começa DEPOIS da aspa inicial, então `'POST'` argumento de
  // `api(page, token, 'POST', '/auth/login')` fica fora da região e conta; já `pularRegex` e
  // `pularComentario` marcam desde o primeiro carácter, então `/method:\s*'PUT'/` (editor-auth afirma
  // sobre o fonte do front, não chama nada) e `// method: 'POST'` caem dentro e não contam.
  const regioes = regioesDeTexto(fonte)
  for (const m of fonte.matchAll(/['"`](GET|POST|PUT|PATCH|DELETE)['"`]/gi)) {
    if (!estaEmTexto(m.index ?? 0, regioes)) metodos.add(m[1].toUpperCase())
  }
  for (const m of fonte.matchAll(/\.(get|post|put|patch|delete)\s*\(\s*['"`]/gi)) {
    if (!estaEmTexto(m.index ?? 0, regioes)) metodos.add(m[1].toUpperCase())
  }
  const getImplicito = countInjectsSemMetodo(fonte, regioes)
  if (getImplicito) metodos.add('GET')
  // `assert.equal(resposta.status(), 201)` é a forma do Playwright; sem este ramo o inventário de
  // status ficava vazio justamente nos cenários que mais usam a API HTTP.
  for (const m of fonte.matchAll(/\b(?:statusCode|status)\s*(?:===|==|:)\s*([1-5]\d\d)|\.expect\(\s*([1-5]\d\d)\s*\)|\.status\(\)\s*[,)]\s*([1-5]\d\d)\b|status\(\)\)\.toBe\(\s*([1-5]\d\d)/g)) {
    status.add(m[1] ?? m[2] ?? m[3] ?? m[4])
  }

  // Escrever numa rota que o próprio arquivo registrou (`app.post('/validar', ..., req => req.body)`) não
  // é escrita no sistema sob teste: é sonda de validador, sem estado a reler. Por isso a escrita só conta
  // quando o arquivo toca uma rota da API — as de piloto condicional entram, pois existem no app que o
  // próprio arquivo monta.
  const chamaApi = rotas.size > 0 || condicionais.size > 0
  const escreve = chamaApi && (metodos.has('POST') || metodos.has('PUT') || metodos.has('PATCH') || metodos.has('DELETE'))
  const pulados = contarMarcadores(fonte, /\b(?:test|it|describe)\.(?:skip|fixme)\s*\(|\bskip:\s*true/g)
  const isolados = contarMarcadores(fonte, /\b(?:test|it|describe)\.only\s*\(|grepInvert/g)
  return {
    arquivo,
    natureza: classificar(arquivo, fonte),
    linhas: fonte.split('\n').length,
    casos: contarCasos(fonte),
    assercoes: (fonte.match(/\bassert\.\w+\s*\(|\bexpect\s*[.(]|\bshould\.\w+/g) ?? []).length,
    rotas: [...rotas].sort((a, b) => a.localeCompare(b, 'en')),
    rotasInterceptadas: [...rotasInterceptadas].sort((a, b) => a.localeCompare(b, 'en')),
    metodos: [...metodos].sort((a, b) => a.localeCompare(b, 'en')),
    status: [...status].sort((a, b) => a.localeCompare(b, 'en')),
    citacoesFora: [...new Set(citacoesFora)].sort((a, b) => a.localeCompare(b, 'en')),
    inconclusivas: [...inconclusivas].sort((a, b) => a.localeCompare(b, 'en')),
    esperaAusencia,
    condicionais: [...condicionais].sort((a, b) => a.localeCompare(b, 'en')),
    fixture,
    skips: pulados.reais,
    skipsEmTexto: pulados.emTexto,
    only: isolados.reais,
    onlyEmTexto: isolados.emTexto,
    retries: (fonte.match(/\bretries\s*[:=]|\.retry\s*\(|test\.slow\b/g) ?? []).length,
    mocks: (fonte.match(/\bvi\.(?:fn|mock)\b|\bjest\.fn\b|\bsinon\b|\bmock\w*\s*\(|\bstub\w*\s*\(|\b(?:page|context)\.route\(/g) ?? []).length,
    escreve,
    getImplicito,
    // Granularidade de arquivo (não de rota): "escreveu e também releu". Escrever e só checar o 200
    // não prova persistência — é o que separa teste de contrato de teste de estado.
    reconsulta: escreve && metodos.has('GET'),
    hash: createHash('sha256').update(fonte).digest('hex').slice(0, 16),
  }
}

export type Inventario = ReturnType<typeof montarInventario>

// Cobertura, lacunas e falhas a partir das fontes.
export function montarInventario(fontes: [string, string][], caminhos: MapaRotas) {
  const ctx = criarContexto(caminhos)
  const registros = fontes.map(([nome, fonte]) => auditarFonte(nome, fonte, ctx))

  const citadas = new Map<string, string[]>()
  for (const r of registros) for (const rota of r.rotas) citadas.set(rota, [...(citadas.get(rota) ?? []), r.arquivo])

  const rotasSoComMock = [...new Set(registros.flatMap((r) => r.rotasInterceptadas))].filter((rota) => !citadas.has(rota)).sort((a, b) => a.localeCompare(b, 'en'))

  // Leituras sem teste. Admin e escrita têm listas próprias abaixo, com peso próprio.
  const operacoesSemTeste: string[] = []
  for (const [rota, metodos] of caminhos) {
    for (const metodo of metodos) {
      if (rota.startsWith('/api/v1/admin/') || metodo !== 'get') continue
      if (!citadas.has(rota)) operacoesSemTeste.push(`${metodo.toUpperCase()} ${rota}`)
    }
  }
  // Escrita sem teste algum é o risco maior: dado corrompido não aparece em leitura.
  const escritasSemTeste: string[] = []
  for (const [rota, metodos] of caminhos) {
    for (const metodo of metodos) {
      if (metodo === 'get') continue
      const coberto = (citadas.get(rota) ?? []).some((arquivo) =>
        registros.find((r) => r.arquivo === arquivo)!.metodos.includes(metodo.toUpperCase()),
      )
      if (!coberto) escritasSemTeste.push(`${metodo.toUpperCase()} ${rota}`)
    }
  }

  const duplicidade = [...citadas.entries()]
    .filter(([, lista]) => new Set(lista).size > 3)
    .map(([rota, lista]) => `${rota} em ${new Set(lista).size} arquivos`)
    .sort((a, b) => a.localeCompare(b, 'en'))

  const semAssercao = registros.filter((r) => r.casos > 0 && r.assercoes === 0).map((r) => r.arquivo)
  const assercaoRala = registros.filter((r) => r.casos >= 3 && r.assercoes / r.casos < 1).map((r) => `${r.arquivo} (${r.assercoes}/${r.casos})`)
  const citacoesQuebradas = registros.filter((r) => r.citacoesFora.length).map((r) => `${r.arquivo}: ${r.citacoesFora.join(', ')}`)
  // `.only` é falha dura em qualquer arquivo — inclusive no teste do auditor. A isca que prova que a
  // checagem dispara vive entre crases (texto), e `contarMarcadores` separa texto de código; por isso a
  // isenção é da região, não do arquivo, e um `.only` real escrito no próprio auditor continua estourando.
  const withOnly = registros.filter((r) => r.only).map((r) => `${r.arquivo} (${r.only})`)
  const withSkip = registros.filter((r) => r.skips).map((r) => `${r.arquivo} (${r.skips})`)
  const escritaSemReconsulta = registros.filter((r) => r.escreve && !r.reconsulta && r.natureza !== 'sonda').map((r) => r.arquivo)

  const medido = {
    arquivos: registros.length,
    casos: registros.reduce((a, r) => a + r.casos, 0),
    assercoes: registros.reduce((a, r) => a + r.assercoes, 0),
    linhas: registros.reduce((a, r) => a + r.linhas, 0),
    rotasCitadas: citadas.size,
    caminhosRegistrados: caminhos.size,
    operacoesRegistradas: [...caminhos.values()].reduce((a, m) => a + m.size, 0),
    // As duas classes que a auditoria de rotas separa de "rota morta": espera declarada de 404 e
    // superfície de piloto. Ficam no baseline para que sumirem (ou explodirem) sejam visíveis.
    citacoesInconclusivas: registros.reduce((a, r) => a + r.inconclusivas.length, 0),
    citacoesEsperandoAusencia: registros.reduce((a, r) => a + r.esperaAusencia, 0),
    arquivosComRotasCondicionais: registros.filter((r) => r.condicionais.length).length,
    arquivosFixtureDoAuditor: registros.filter((r) => r.fixture).length,
    // Iscas do próprio auditor, contadas em vez de escondidas: só não viram defeito porque são texto.
    onlyPresoEmTexto: registros.reduce((a, r) => a + r.onlyEmTexto, 0),
    skipsPresosEmTexto: registros.reduce((a, r) => a + r.skipsEmTexto, 0),
  }
  const porNatureza = Object.fromEntries(
    [...new Set(registros.map((r) => r.natureza))].sort((a, b) => a.localeCompare(b, 'en')).map((n) => {
      const grupo = registros.filter((r) => r.natureza === n)
      return [n, {
        arquivos: grupo.length,
        casos: grupo.reduce((a, r) => a + r.casos, 0),
        assercoes: grupo.reduce((a, r) => a + r.assercoes, 0),
        linhas: grupo.reduce((a, r) => a + r.linhas, 0),
      }]
    }),
  )
  const lacunas = {
    operacoesSemTeste: operacoesSemTeste.length,
    escritasSemTeste: escritasSemTeste.length,
    escritaSemReconsulta: escritaSemReconsulta.length,
    assercaoRala: assercaoRala.length,
    skips: withSkip.length,
    retries: registros.filter((r) => r.retries).length,
    mocks: registros.filter((r) => r.mocks).length,
    rotasSoComMock: rotasSoComMock.length,
    duplicidade: duplicidade.length,
  }
  const saida = {
    geradoEm: new Date().toISOString(),
    medido,
    porNatureza,
    // Falha dura = a suíte mente sobre si mesma. Dívida medida fica em relatório, não bloqueia.
    problemas: { semAssercao: semAssercao.length, citacoesQuebradas: citacoesQuebradas.length, withOnly: withOnly.length },
    lacunas,
    hashes: Object.fromEntries(registros.map((r) => [r.arquivo, r.hash])),
    detalhes: {
      arquivos: registros.map((r) => ({
        arquivo: r.arquivo,
        natureza: r.natureza,
        casos: r.casos,
        assercoes: r.assercoes,
        linhas: r.linhas,
        metodos: r.metodos,
        status: r.status,
        rotas: r.rotas,
        citacoesFora: r.citacoesFora,
        inconclusivas: r.inconclusivas,
        esperaAusencia: r.esperaAusencia,
        condicionais: r.condicionais,
        fixture: r.fixture,
        skips: r.skips,
        only: r.only,
        skipsEmTexto: r.skipsEmTexto,
        onlyEmTexto: r.onlyEmTexto,
        retries: r.retries,
        mocks: r.mocks,
        reconsulta: r.reconsulta,
        getImplicito: r.getImplicito,
      })),
      operacoesSemTeste,
      rotasSoComMock,
      escritasSemTeste,
      escritaSemReconsulta,
      assercaoRala,
      withSkip,
      withOnly,
      semAssercao,
      citacoesQuebradas,
      duplicidade,
    },
  }
  return {
    saida,
    medido,
    porNatureza,
    lacunas,
    registros,
    citadas,
    operacoesSemTeste,
    escritasSemTeste,
    escritaSemReconsulta,
    assercaoRala,
    withSkip,
    withOnly,
    semAssercao,
    citacoesQuebradas,
    duplicidade,
    falhas: [...semAssercao, ...citacoesQuebradas, ...withOnly],
  }
}

// Divergência campo a campo contra o baseline commitado. Não compara o JSON inteiro como string: a
// saída precisa dizer qual métrica mudou, senão o CI falha sem dizer o quê.
export function compararComBaseline(anterior: Record<string, any>, atual: Record<string, any>): string[] {
  const linhas: string[] = []
  const chaves = [...new Set([...Object.keys(anterior), ...Object.keys(atual)])]
  for (const chave of chaves) {
    if (chave === 'geradoEm') continue
    if (JSON.stringify(anterior[chave]) === JSON.stringify(atual[chave])) continue
    if (chave === 'medido' || chave === 'problemas' || chave === 'lacunas' || chave === 'hashes') {
      for (const sub of [...new Set([...Object.keys(anterior[chave] ?? {}), ...Object.keys(atual[chave] ?? {})])]) {
        if (JSON.stringify(anterior[chave]?.[sub]) === JSON.stringify(atual[chave]?.[sub])) continue
        const a = anterior[chave]?.[sub]
        const b = atual[chave]?.[sub]
        linhas.push(`  ${chave}.${sub}: ${Array.isArray(a) ? `${a.length} itens` : JSON.stringify(a)} -> ${Array.isArray(b) ? `${b.length} itens` : JSON.stringify(b)}`)
      }
    } else if (chave === 'detalhes') {
      for (const sub of Object.keys(atual.detalhes ?? {})) {
        if (JSON.stringify(anterior.detalhes?.[sub]) === JSON.stringify(atual.detalhes?.[sub])) continue
        const a = anterior.detalhes?.[sub]
        const b = atual.detalhes?.[sub]
        if (sub === 'arquivos') linhas.push(`  detalhes.arquivos: ${a?.length ?? 0} -> ${b?.length ?? 0} arquivos`)
        else linhas.push(`  detalhes.${sub}: ${JSON.stringify(a?.slice?.(0, 3) ?? a)} -> ${JSON.stringify(b?.slice?.(0, 3) ?? b)}`)
      }
    } else linhas.push(`  ${chave}: alterado`)
  }
  return linhas
}
