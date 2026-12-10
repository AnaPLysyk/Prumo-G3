// Gera backend/compartilhado/documentos/documentacao-testes.json a partir de tests/ e dos resultados reais.
// Uso: npm run docs:testes          -> grava o JSON (não versionado, não vai ao bundle do frontend)
//      npm run docs:testes:check    -> falha se não existe teste sem documentação ou há inconsistência grave
//
// Resultados: test-results/resultado-unitarios.xml (npm run test:unit) e test-results/resultado-playwright.json
// (npm run test:e2e). Se não existirem, o status de cada teste fica "nao-executado" — nada é inventado.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mapaDeRotas } from './auditoria-de-testes.js'
import { lerResultadoPlaywright, lerResultadoUnitarios, montarDocumentacaoDeTestes } from './documentacao-de-testes.js'

process.env.ADMIN_PASSWORD ??= 'documentacao-de-testes'
process.env.JWT_SECRET ??= 'documentacao-de-testes-secret-with-enough-entropy'

const { buildApp } = await import('../aplicacao.js')
const app = await buildApp()
await app.ready()
const caminhos = mapaDeRotas(app.swagger({ yaml: false }) as { paths: Record<string, Record<string, any>> })
await app.close()

const RAIZ = new URL('../../../', import.meta.url)
const aqui = (relativo: string) => fileURLToPath(new URL(relativo, RAIZ))
const SAIDA = 'backend/compartilhado/documentos/documentacao-testes.json'
const SAIDA_COMPILADA = 'build/backend/compartilhado/documentos/documentacao-testes.json'

const arquivos: string[] = []
const outrosArquivos: string[] = []
const varrer = (pasta: string) => {
  for (const entrada of readdirSync(aqui(pasta), { withFileTypes: true })) {
    const nome = `${pasta}/${entrada.name}`
    if (entrada.isDirectory()) varrer(nome)
    else if (/\.(feature|mjs|ts)$/.test(entrada.name)) arquivos.push(nome)
    else outrosArquivos.push(nome)
  }
}
for (const pasta of ['tests/features', 'tests/steps', 'tests/pom', 'tests/utils', 'tests/fixtures', 'tests/config']) if (existsSync(aqui(pasta))) varrer(pasta)
arquivos.sort((a, b) => a.localeCompare(b, 'en'))
const fontes = arquivos.map((a): [string, string] => [a, readFileSync(aqui(a), 'utf8').replace(/\r\n/g, '\n')])

const lerSeExistir = <T>(relativo: string, ler: (texto: string) => T) =>
  existsSync(aqui(relativo)) ? { geradoEm: statSync(aqui(relativo)).mtime.toISOString(), resultados: ler(readFileSync(aqui(relativo), 'utf8')) } : null

const documentacao = montarDocumentacaoDeTestes({
  fontes,
  outrosArquivos,
  caminhos,
  unitarios: lerSeExistir('test-results/resultado-unitarios.xml', lerResultadoUnitarios),
  playwright: lerSeExistir('test-results/resultado-playwright.json', (t) => lerResultadoPlaywright(JSON.parse(t))),
})

const { comparacao } = documentacao
const problemas = [...comparacao.provasSemArquivo, ...documentacao.duplicidades.identificadoresRepetidos]
if (process.argv.includes('--check')) {
  if (problemas.length) {
    console.error(`DOCUMENTACAO_TESTES_FALHOU: ${problemas.length} inconsistência(s):\n  ${problemas.slice(0, 10).join('\n  ')}`)
    process.exitCode = 1
  }
} else {
  const json = JSON.stringify(documentacao)
  for (const destino of [SAIDA, SAIDA_COMPILADA]) {
    mkdirSync(dirname(aqui(destino)), { recursive: true })
    writeFileSync(aqui(destino), json + '\n', 'utf8')
  }
}
const r = documentacao.resumo
console.log(`Documentação de testes: ${r.features} features, ${r.cenarios} cenários, ${documentacao.arquivos.length} arquivos, ${r.casos} casos, ${r.assercoes} asserções | aprovados ${r.aprovados}, falhas ${r.falhas}, não executados ${r.naoExecutados} | sem feature ${comparacao.testesSemFeature.length}, provas sem arquivo ${comparacao.provasSemArquivo.length}, provas sem caso ${comparacao.provasSemCaso.length}`)
