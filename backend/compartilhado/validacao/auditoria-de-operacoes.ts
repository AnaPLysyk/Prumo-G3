// Auditoria das operações da API: quem consome cada uma?
// Uso: npm run docs:operacoes           -> resumo e grava docs/gerados/auditoria-operacoes.json
//      npm run docs:operacoes -- --check -> falha se o arquivo versionado divergir do código
//
// Regra do contrato: testes e documentação NÃO são consumidores funcionais. Eles ficam registrados
// à parte (`testes`), mas não bastam para manter uma operação. E ausência de correspondência textual
// não prova que ninguém usa: quando existe citação dinâmica no front que poderia cobrir a rota, a
// operação é INCONCLUSIVA, nunca "sem consumidor". Nenhuma exclusão acontece a partir deste relatório.
import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { montarMatriz } from './matriz-de-rastreabilidade.js'
import { criarResolver, juntarConcatenacao, mapaDeRotas, normalizar, BURACO } from './auditoria-de-testes.js'

process.env.ADMIN_PASSWORD ??= randomUUID()
process.env.JWT_SECRET ??= 'auditoria-operacoes-secret-with-enough-entropy'

const raiz = fileURLToPath(new URL('../../../', import.meta.url))
const arquivoDeSaida = join(raiz, 'docs', 'gerados', 'auditoria-operacoes.json')

export type Classe =
  | 'frontend'
  | 'integracao-externa'
  | 'administracao'
  | 'automacao'
  | 'infraestrutura'
  | 'redundante-comprovada'
  | 'sem-consumidor-comprovado'
  | 'inconclusiva'

// Redundância só entra aqui com prova escrita (mesmo contrato, mesmo efeito, nenhum consumidor).
// Vazio de propósito: candidatas aparecem no relatório como `observacao`, sem mudar a classe.
const REDUNDANTES_COMPROVADAS: Record<string, string> = {}

// Revisão feita lendo o código: casos em que a URL é montada por concatenação com variável e o
// auditor textual não consegue ligar a chamada à rota, ou em que a busca em todo o front não achou
// chamada alguma. Cada entrada cita a evidência. "Sem consumidor" aqui NÃO autoriza remover:
// é pergunta para a dona do produto (ex.: o recebimento de contatos pode estar previsto para o CRM).
const REVISAO_MANUAL: Record<string, { classe: Classe; motivo: string }> = {
  'GET /api/v1/me/desempenho/exportar': { classe: 'frontend', motivo: 'frontend/plataforma/administracao/desempenho/Desempenho.tsx:28 monta `/me/desempenho/` + `exportar?`.' },
  'GET /api/v1/me/desempenho/contatos/exportar': { classe: 'frontend', motivo: 'frontend/plataforma/administracao/desempenho/Desempenho.tsx:28 monta `/me/desempenho/contatos/exportar?`.' },
  'GET /api/v1/admin/desempenho': { classe: 'administracao', motivo: 'frontend/plataforma/administracao/desempenho/Desempenho.tsx:30 escolhe `/admin` ou `/me` + `/desempenho?` conforme o papel.' },
  'POST /api/v1/sites/{endereco}/eventos': { classe: 'frontend', motivo: 'frontend/sites-gerados/monitoramento/desempenho-publico.ts:21 envia POST ao site publicado (medição anônima).' },
  'GET /p/{endereco}': { classe: 'frontend', motivo: 'Endereço público do site publicado: é o link que a dona compartilha e que os visitantes abrem no navegador.' },
  'GET /api/v1/auth/google': { classe: 'sem-consumidor-comprovado', motivo: 'O front inicia o Google por POST /auth/google/start e volta por GET /auth/google/callback (ticket em google_ticket). Esta rota é a entrada por redirecionamento do navegador: usa a mesma criarUrlGoogle(login) (state de uso único + PKCE), tem teste (cobertura-auditada.test.mjs) e não duplica regra. DECISÃO: manter; remover só se a dona do produto abrir mão do login por link direto.' },
  'POST /api/v1/me/sites/despublicar': { classe: 'sem-consumidor-comprovado', motivo: 'Única forma de tirar um site do ar: PUT /me/sites/rascunho com publicado:false só grava o rascunho. Regra viva e testada (trial não reinicia, isolamento entre contas). Falta o botão no front. DECISÃO: manter; candidata ao backlog: botão Despublicar no editor.' },
  'POST /api/v1/sites/{endereco}/contato': { classe: 'sem-consumidor-comprovado', motivo: 'Backend completo: grava em mensagens_contato (migração 008), antispam, limite por IP e site, aviso por e-mail, testes em contato.test.mjs. Nenhum site publicado envia o formulário ainda. DECISÃO: manter; candidata ao backlog: formulário de contato no site publicado.' },
  'GET /api/v1/me/contatos': { classe: 'sem-consumidor-comprovado', motivo: 'Lista só as mensagens do site da dona (isolamento testado). Não há tela de gestão de contatos nem CRM que a use. DECISÃO: manter; candidata ao backlog: caixa de entrada de contatos.' },
  'PATCH /api/v1/me/contatos/{id}': { classe: 'sem-consumidor-comprovado', motivo: 'Marca mensagem como lida ou não lida; mensagem de outra conta responde 404. Sem tela que a use. DECISÃO: manter; candidata ao backlog junto da caixa de entrada de contatos.' },
}

// Integração externa: quem chama não é o nosso front nem o nosso agendador.
function ehIntegracaoExterna(caminho: string): boolean {
  return /webhook/.test(caminho) || caminho.endsWith('/auth/google/callback')
}
function ehInfraestrutura(caminho: string): boolean {
  return caminho.startsWith('/api/v1/health')
}

function listar(dir: string, aceita: (arquivo: string) => boolean, saida: string[] = []): string[] {
  if (!existsSync(dir)) return saida
  for (const nome of readdirSync(dir)) {
    if (['node_modules', 'build', 'dist', 'coverage', 'release', 'vendor', '.git', 'test-results', 'tmp'].includes(nome)) continue
    const completo = join(dir, nome)
    if (statSync(completo).isDirectory()) listar(completo, aceita, saida)
    else if (aceita(completo)) saida.push(completo)
  }
  return saida
}

const rel = (arquivo: string) => relative(raiz, arquivo).replace(/\\/g, '/')

// `${consulta({ a: 1 })}` tem chaves aninhadas: o `normalizar` do auditor pararia na primeira `}`.
function trocarInterpolacoes(texto: string): string {
  let saida = ''
  for (let i = 0; i < texto.length; i++) {
    if (texto[i] === '$' && texto[i + 1] === '{') {
      let nivel = 0
      let j = i + 1
      for (; j < texto.length; j++) {
        if (texto[j] === '{') nivel++
        else if (texto[j] === '}' && --nivel === 0) break
      }
      saida += BURACO
      i = j
    } else saida += texto[i]
  }
  return saida
}

type Citacao = { arquivo: string; rota: string; metodos: Set<string>; indeterminado: boolean }
type Dinamica = { arquivo: string; prefixo: string }

// Lê as citações de rota de um conjunto de arquivos. O método vem da janela logo após a citação
// (`method: 'POST'`, `body?'POST':'GET'`, `.get(`); sem nenhuma pista, vale GET — é o padrão do fetch.
function citacoesDe(arquivos: string[], resolver: ReturnType<typeof criarResolver>) {
  const citacoes: Citacao[] = []
  const dinamicas: Dinamica[] = []
  for (const arquivo of arquivos) {
    const texto = juntarConcatenacao(readFileSync(arquivo, 'utf8'))
    for (const m of texto.matchAll(/['"`](\/[^'"`\n]{2,160})['"`]/g)) {
      const bruto = trocarInterpolacoes(m[1])
      if (!/^\/[a-z]/.test(bruto)) continue
      const formas = [normalizar(bruto)]
      if (!bruto.startsWith('/api/')) formas.unshift(`/api/v1${normalizar(bruto)}`)
      // `'/admin/usuarios${consulta(filtro)}'`: o buraco colado no fim é query string, a rota é o que vem antes.
      // A forma sem o buraco vem primeiro: `/me/sites/endereco§` casaria com `/me/sites/{endereco}`.
      for (const forma of [...formas]) if (/[^/]§$/.test(forma)) formas.unshift(forma.slice(0, -1))
      // O verbo vem na mesma linha da chamada; se a linha abre um objeto (`{`, `(`, `,`), vale mais 4 linhas.
      // Janela larga demais pegava o `'PUT'` da função vizinha e creditava o verbo errado.
      const fimDaChamada = (m.index ?? 0) + m[1].length
      const resto = texto.slice(fimDaChamada).split('\n')
      const abre = /[{(,]\s*$/.test(resto[0])
      const janela = resto.slice(0, abre ? 5 : 1).join('\n')
      const metodos = new Set<string>()
      for (const x of janela.matchAll(/['"`](GET|POST|PUT|PATCH|DELETE|HEAD)['"`]/g)) metodos.add(x[1])
      // `fetch(api('/x'))` sem method é GET por definição. Já `solicitar('/x', corpo)` esconde o método
      // dentro de um helper: sem pista na janela, o método é INDETERMINADO e não vira GET por palpite.
      const antes = texto.slice(Math.max(0, (m.index ?? 0) - 40), m.index ?? 0)
      // `solicitar` (frontend/plataforma/autenticacao/sessao.ts) é o único helper que sempre envia POST: está no
      // código acima (`method: 'POST'`) e por isso é tratado como verbo explícito.
      if (/\bsolicitar\s*\(\s*$/.test(texto.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0))) metodos.add('POST')
      // Chamada só com o caminho (`fetch(api('/x'))`, `chamar('/x')`) é GET; com segundo argumento e sem
      // verbo (`solicitar('/x', corpo)`) o helper decide o método e o auditor não sabe qual é.
      const depois = texto.slice((m.index ?? 0) + bruto.length + 2, (m.index ?? 0) + bruto.length + 40)
      const temSegundoArgumento = /^\s*(?:\)\s*)?,/.test(depois) && !/fetch\s*\(\s*api\s*\($/.test(antes)
      const indeterminado = !metodos.size && temSegundoArgumento && !/fetch\s*\(\s*(?:api\s*\()?\s*$/.test(antes)
      if (!metodos.size && !indeterminado) metodos.add('GET')
      let achou = false
      for (const forma of formas) {
        const achado = resolver(forma)
        if (achado) {
          citacoes.push({ arquivo: rel(arquivo), rota: achado.rota, metodos, indeterminado })
          achou = true
          break
        }
      }
      if (achou) continue
      // Base de concatenação (`'/agenda/' + site + path`): não resolve, mas indica uma família de rotas.
      const normal = normalizar(bruto)
      const prefixo = normal.split(BURACO)[0]
      if (prefixo.length > 3) dinamicas.push({ arquivo: rel(arquivo), prefixo: prefixo.startsWith('/api/') ? prefixo : `/api/v1${prefixo}` })
    }
  }
  return { citacoes, dinamicas }
}

const { buildApp } = await import('../aplicacao.js')
const app = await buildApp()
await app.ready()
const swagger = app.swagger({ yaml: false }) as { paths: Record<string, Record<string, any>> }
await app.close()

const caminhos = mapaDeRotas(swagger)
const resolver = criarResolver(caminhos)

const eFonte = (a: string) => /\.(ts|tsx|js|mjs|html)$/.test(a) && !/three-.*\.min\.js$/.test(a)
const arquivosFrontend = listar(join(raiz, 'frontend'), eFonte)
const arquivosBackend = listar(join(raiz, 'backend'), (a) => /\.ts$/.test(a))
const arquivosTestes = listar(join(raiz, 'tests'), eFonte)
const arquivosDocs = listar(join(raiz, 'docs'), (a) => /\.(md|yaml)$/.test(a))
const arquivosAutomacao = [
  ...listar(join(raiz, '.github'), (a) => /\.ya?ml$/.test(a)),
  ...['render.yaml', 'render.mcp-homologacao.yaml', 'package.json'].map((n) => join(raiz, n)).filter(existsSync),
]

const front = citacoesDe(arquivosFrontend, resolver)
const automacao = citacoesDe(arquivosAutomacao, resolver)
const testes = citacoesDe(arquivosTestes, resolver)
const docs = citacoesDe(arquivosDocs, resolver)

// Controlador que registra cada operação: `app.post<...>('/api/v1/...'`.
const registroDeRota = new Map<string, string>()
for (const arquivo of arquivosBackend) {
  const texto = readFileSync(arquivo, 'utf8')
  for (const m of texto.matchAll(/\bapp\.(get|post|put|patch|delete)\s*(?:<[^()]*>)?\s*\(\s*['"`](\/api\/v1[^'"`]*)['"`]/g)) {
    registroDeRota.set(`${m[1].toUpperCase()} ${m[2].replace(/:(\w+)/g, '{$1}').replace(/\/+$/, '')}`, rel(arquivo))
  }
}

const consumidoresDe = (lista: Citacao[], rota: string, metodo: string) =>
  [...new Set(lista.filter((c) => c.rota === rota && c.metodos.has(metodo)).map((c) => c.arquivo))].sort((a, b) => a.localeCompare(b, 'en'))
const semMetodoDe = (lista: Citacao[], rota: string) =>
  [...new Set(lista.filter((c) => c.rota === rota && c.indeterminado).map((c) => c.arquivo))].sort((a, b) => a.localeCompare(b, 'en'))

const operacoes = []
for (const [rota, metodos] of caminhos) {
  for (const metodo of [...metodos].map((m) => m.toUpperCase()).sort((a, b) => a.localeCompare(b, 'en'))) {
    const id = `${metodo} ${rota}`
    const noFront = consumidoresDe(front.citacoes, rota, metodo)
    const naAutomacao = consumidoresDe(automacao.citacoes, rota, metodo)
    const metodoIndeterminado = semMetodoDe(front.citacoes, rota)
    const dinamicasPossiveis = front.dinamicas.filter((d) => rota.startsWith(d.prefixo)).map((d) => d.arquivo)
    const emTestes = consumidoresDe(testes.citacoes, rota, metodo)
    const emDocs = [...new Set(docs.citacoes.filter((c) => c.rota === rota).map((c) => c.arquivo))].sort((a, b) => a.localeCompare(b, 'en'))

    let classe: Classe
    let motivo: string
    if (REDUNDANTES_COMPROVADAS[id]) {
      classe = 'redundante-comprovada'
      motivo = REDUNDANTES_COMPROVADAS[id]
    } else if (REVISAO_MANUAL[id] && !noFront.length) {
      classe = REVISAO_MANUAL[id].classe
      motivo = REVISAO_MANUAL[id].motivo
    } else if (ehInfraestrutura(rota)) {
      classe = 'infraestrutura'
      motivo = 'Sondas de saúde: usadas pela hospedagem e pelo monitoramento, não por tela.'
    } else if (ehIntegracaoExterna(rota)) {
      classe = 'integracao-externa'
      motivo = 'Chamada por serviço de fora (webhook ou retorno do OAuth), nunca pelo nosso front.'
    } else if (naAutomacao.length) {
      classe = 'automacao'
      motivo = 'Citada em workflow, configuração de hospedagem ou script do package.json.'
    } else if (rota.startsWith('/api/v1/admin/') && noFront.length) {
      classe = 'administracao'
      motivo = 'Operação administrativa consumida pela tela de administração.'
    } else if (noFront.length) {
      classe = 'frontend'
      motivo = 'Chamada pelo código do front-end.'
    } else if (metodoIndeterminado.length) {
      classe = 'inconclusiva'
      motivo = 'O front cita a rota por um helper que esconde o método HTTP; conferir qual verbo é enviado.'
    } else if (dinamicasPossiveis.length) {
      classe = 'inconclusiva'
      motivo = 'Sem citação literal, mas o front monta URLs dinamicamente nesta família de rotas; é preciso conferir em execução.'
    } else {
      classe = 'sem-consumidor-comprovado'
      motivo = emTestes.length || emDocs.length
        ? 'Só testes e/ou documentação a citam; isso não é consumo funcional. Não remover sem confirmar com a dona do produto.'
        : 'Nenhuma citação em front, automação, teste ou documentação.'
    }

    operacoes.push({
      operacao: id,
      classe,
      motivo,
      controlador: registroDeRota.get(`${metodo} ${rota}`) ?? null,
      consumidoresFront: noFront,
      consumidoresAutomacao: naAutomacao,
      citadaPeloFrontSemMetodo: metodoIndeterminado,
      familiaDinamicaNoFront: classe === 'inconclusiva' ? [...new Set(dinamicasPossiveis)].sort((a, b) => a.localeCompare(b, 'en')) : [],
      arquivosDeTeste: emTestes,
      documentos: emDocs,
    })
  }
}

const porClasse: Record<string, number> = {}
for (const o of operacoes) porClasse[o.classe] = (porClasse[o.classe] ?? 0) + 1

const relatorio = { total: operacoes.length, porClasse, operacoes }
const json = JSON.stringify(relatorio, null, 2) + '\n'

const arquivoDaMatriz = join(raiz, 'docs', 'gerados', 'MATRIZ_DE_RASTREABILIDADE.md')
const matriz = montarMatriz(
  raiz,
  swagger,
  operacoes.map((o) => ({ ...o, testesDaOperacao: o.arquivosDeTeste })),
)

if (process.argv.includes('--check')) {
  const matrizAtual = existsSync(arquivoDaMatriz) ? readFileSync(arquivoDaMatriz, 'utf8').replace(/\r\n/g, '\n') : ''
  const atual = existsSync(arquivoDeSaida) ? readFileSync(arquivoDeSaida, 'utf8').replace(/\r\n/g, '\n') : ''
  if (atual !== json || matrizAtual !== matriz) {
    console.error('AUDITORIA_OPERACOES_DIVERGENTE: rode `npm run docs:operacoes` e revise o diff.')
    process.exit(1)
  }
  console.log(`AUDITORIA_OPERACOES_OK | ${operacoes.length} operações`)
} else {
  writeFileSync(arquivoDeSaida, json)
  writeFileSync(arquivoDaMatriz, matriz)
  console.log(`docs/gerados/auditoria-operacoes.json atualizado (${operacoes.length} operações)`)
  for (const [classe, n] of Object.entries(porClasse)) console.log(`  ${classe.padEnd(28)} ${n}`)
  const semProva = operacoes.filter((o) => o.classe === 'sem-consumidor-comprovado' || o.classe === 'inconclusiva')
  for (const o of semProva) console.log(`  ? ${o.classe.padEnd(26)} ${o.operacao}`)
}
