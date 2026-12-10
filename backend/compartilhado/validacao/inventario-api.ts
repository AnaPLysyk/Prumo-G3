// Inventário da API a partir do Swagger realmente registrado (não de lista manual).
// Uso: npm run docs:inventario           -> resumo na saída
//      npm run docs:inventario -- --json -> mesmo resumo em JSON (para comparar rodadas)
// Saída com erro quando a documentação cita uma rota que a API não tem.
import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.env.ADMIN_PASSWORD ??= randomUUID()
process.env.JWT_SECRET ??= 'inventario-api-secret-with-enough-entropy'

const { buildApp } = await import('../aplicacao.js')

const app = await buildApp()
await app.ready()

const doc = app.swagger({ yaml: false }) as {
  paths: Record<string, Record<string, any>>
  tags?: { name: string }[]
}

const METODOS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options']

let operacoes = 0
const caminhos = new Set<string>()
const tagsUsadas = new Map<string, number>()
const semDescricao: string[] = []
const semTag: string[] = []
const semSegurancaExplicita: string[] = []
const genericas: string[] = []
const abertas: string[] = []
const porTag = new Map<string, string[]>()

for (const [caminho, itens] of Object.entries(doc.paths)) {
  caminhos.add(caminho)
  for (const metodo of METODOS) {
    const op = itens[metodo]
    if (!op) continue
    operacoes += 1
    const id = `${metodo.toUpperCase()} ${caminho}`

    for (const tag of op.tags ?? []) {
      tagsUsadas.set(tag, (tagsUsadas.get(tag) ?? 0) + 1)
      porTag.set(tag, [...(porTag.get(tag) ?? []), id])
    }
    if (!op.tags?.length) semTag.push(id)
    if (!op.description) semDescricao.push(id)

    // Rotas públicas (🔓, login/cadastro e health) não declaram security; as demais devem declarar.
    const publica =
      (op.description ?? '').includes('🔓') ||
      caminho.startsWith('/api/v1/auth/') ||
      caminho.startsWith('/api/v1/health')
    if (!publica && !op.security) semSegurancaExplicita.push(id)

    for (const [codigo, resposta] of Object.entries<Record<string, any>>(op.responses ?? {})) {
      if (!codigo.startsWith('2')) continue
      const schema = resposta?.content?.['application/json']?.schema
      // Um array de objetos sem campos declarados é tão vago quanto um objeto sem campos.
      const candidatos = [schema, schema?.items].filter(Boolean)
      for (const s of candidatos) {
        const ehObjeto = s?.type === 'object' || s?.properties || s?.additionalProperties !== undefined
        if (!ehObjeto) continue
        // Objeto sem nenhum campo e sem $ref não é contrato: ninguém sabe o que chega.
        if (!s?.properties && !s?.$ref) genericas.push(`${id} -> ${codigo}`)
        // Com campos mas sem additionalProperties:false, um campo extra existe na resposta e é
        // calado pelo serializador do Fastify — a tela depende dele e o Swagger não promete.
        else if (s?.additionalProperties !== false) abertas.push(`${id} -> ${codigo}`)
      }
    }
  }
}

await app.close()

// ── Citações da documentação ──────────────────────────────────────────────
// Docs descrevem a API; se citarem uma rota que não existe, o leitor perde tempo e a
// documentação deixa de servir de contrato. Compara cada /api/v1/... citado com o Swagger.
const RAIZ = new URL('../../../', import.meta.url)
const ARQUIVOS_DE_DOC = [
  'README.md',
  'AGENTS.md',
  'frontend/plataforma/administracao/DocumentacaoTecnica.tsx',
  ...readdirSync(fileURLToPath(new URL('docs', RAIZ)), { withFileTypes: true })
    .filter((entrada) => entrada.isFile() && entrada.name.endsWith('.md'))
    .map((entrada) => `docs/${entrada.name}`),
  'docs/gerados/MATRIZ_DE_RASTREABILIDADE.md',
]
// Única rota citada sem existir: registrarAgenda só roda dentro de options.agendaPiloto
// (NODE_ENV=test sem DATABASE_URL), então a API real não monta /api/v1/agenda/*. A lacuna está
// documentada em docs/BACKEND_ARCHITECTURE.md; habilitar em produção é decisão de produto.
const EXCECOES_CONHECIDAS = [/^\/api\/v1\/agenda/]
// `:param` e `{param}` descrevem o mesmo segmento; pontuação final não faz parte da rota.
const normalizar = (caminho: string) => caminho.replace(/:([A-Za-z0-9_]+)/g, '{$1}').replace(/[.,;:)\s]+$/, '')
const reais = [...caminhos]
const citacoesFicticias = new Map<string, string[]>()
for (const arquivo of ARQUIVOS_DE_DOC) {
  const texto = readFileSync(fileURLToPath(new URL(arquivo, RAIZ)), 'utf8')
  for (const bruta of texto.match(/\/api\/v1\/[A-Za-z0-9/_{}.:-]+/g) ?? []) {
    const citacao = normalizar(bruta)
    if (citacao === '/api/v1') continue
    // Terminar em `/` ou descrever um prefixo com filhos reais é referência a uma família, não a uma operação.
    const existe =
      reais.some((real) => normalizar(real) === citacao) ||
      (citacao.endsWith('/') && reais.some((real) => real.startsWith(citacao))) ||
      reais.some((real) => real.startsWith(`${citacao}/`))
    if (existe || EXCECOES_CONHECIDAS.some((re) => re.test(citacao))) continue
    citacoesFicticias.set(citacao, [...(citacoesFicticias.get(citacao) ?? []), arquivo])
  }
}
const citacoes = [...citacoesFicticias.entries()].map(([citacao, arquivos]) => `${citacao} (${[...new Set(arquivos)].join(', ')})`)

const saida = {
  geradoEm: new Date().toISOString(),
  operacoes,
  caminhos: caminhos.size,
  arquivosDeDoc: ARQUIVOS_DE_DOC.length,
  tags: Object.fromEntries([...tagsUsadas.entries()].sort((a, b) => b[1] - a[1])),
  definidasNoSwagger: (doc.tags ?? []).map((t) => t.name),
  problemas: {
    semDescricao: semDescricao.length,
    semTag: semTag.length,
    semSegurancaExplicita: semSegurancaExplicita.length,
    respostaGenericas: genericas.length,
    respostaAbertas: abertas.length,
    citacoesFicticias: citacoes.length,
  },
  detalhes: {
    semDescricao,
    semTag,
    semSegurancaExplicita,
    respostaGenericas: genericas,
    respostaAbertas: abertas,
    citacoesFicticias: citacoes,
    operacoesPorTag: Object.fromEntries([...porTag.entries()].map(([t, l]) => [t, l])),
  },
}

if (process.argv.includes('--json')) {
  const destino = new URL('../../../docs/gerados/inventario-api.json', import.meta.url)
  writeFileSync(destino, JSON.stringify(saida, null, 2) + '\n')
  console.log(`docs/gerados/inventario-api.json atualizado (${operacoes} operações, ${caminhos.size} caminhos).`)
} else {
  console.log(`Operações: ${operacoes}`)
  console.log(`Caminhos: ${caminhos.size}`)
  console.log(`Tags: ${[...tagsUsadas.keys()].sort((a, b) => a.localeCompare(b, 'en')).join(', ')}`)
  console.log(`Sem descrição: ${saida.problemas.semDescricao}`)
  console.log(`Sem tag: ${saida.problemas.semTag}`)
  console.log(`Respostas 2xx genéricas: ${saida.problemas.respostaGenericas}`)
  console.log(`Respostas 2xx sem fechar (additionalProperties): ${saida.problemas.respostaAbertas}`)
  console.log(`Citações de rota fora do Swagger na documentação: ${citacoes.length} (${ARQUIVOS_DE_DOC.length} arquivos lidos)`)
  if (genericas.length) console.log(genericas.map((g) => `  genérica  ${g}`).join('\n'))
  if (abertas.length) console.log(abertas.map((g) => `  aberta    ${g}`).join('\n'))
  if (citacoes.length) console.log(citacoes.map((c) => `  fictícia  ${c}`).join('\n'))
}

// Documentação com rota inexistente quebra a ferramenta: é o único jeito de a divergência
// aparecer sem alguém reler todas as linhas à mão.
if (citacoes.length) {
  console.error(`INVENTARIO_API_FALHOU: ${citacoes.length} citações de rota não existem no Swagger registrado.`)
  process.exitCode = 1
}
