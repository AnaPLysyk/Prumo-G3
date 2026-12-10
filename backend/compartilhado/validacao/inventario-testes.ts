// Inventário da suíte de testes a partir dos arquivos reais (não de lista manual).
// Uso: npm run test:inventario        -> resumo na saída
//      npm run test:inventario:json   -> grava docs/gerados/inventario-testes.json (baseline commitado)
//      npm run test:inventario:check  -> exige que o estado medido seja o do baseline
//
// Existe porque "temos 595 testes" não diz o que eles cobrem: um teste pode chamar uma rota que a API
// não registra mais (T-004 achou `/api/v1/agenda/*` exatamente assim), pode não afirmar nada, e pode
// sumir com a suíte por um `.only`. Nada disso aparece em contagem de arquivos.
//
// A medição mora em auditoria-de-testes.ts (pura, injetável) e o teste de sensibilidade está em
// tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs. Este arquivo só liga o Swagger real ao disco e imprime.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compararComBaseline, montarInventario, mapaDeRotas } from './auditoria-de-testes.js'

process.env.ADMIN_PASSWORD ??= 'inventario-testes'
process.env.JWT_SECRET ??= 'inventario-testes-secret-with-enough-entropy'

const { buildApp } = await import('../aplicacao.js')
const app = await buildApp()
await app.ready()
// O Swagger construído é a fonte das rotas: se a rota não está aqui, nenhum teste pode chamá-la.
const caminhos = mapaDeRotas(app.swagger({ yaml: false }) as { paths: Record<string, Record<string, any>> })
await app.close()

const RAIZ = new URL('../../../', import.meta.url)
// Varredura recursiva: subpasta nova não pode sair do inventário em silêncio.
// tests/utils/contrato-de-corpo.mjs fica de fora de propósito (é instrumento, não cenário);
// do apoio compartilhado só entra o servidor de teste.
const PASTAS = ['tests/steps']
const arquivos: string[] = []
const varrer = (pasta: string, prefixo = '') => {
  for (const entrada of readdirSync(fileURLToPath(new URL(`${pasta}/${prefixo}`, RAIZ)), { withFileTypes: true })) {
    const nome = prefixo ? `${prefixo}/${entrada.name}` : entrada.name
    if (entrada.isDirectory()) varrer(pasta, nome)
    else if (/\.(mjs|ts)$/.test(entrada.name)) arquivos.push(`${pasta}/${nome}`)
  }
}
for (const pasta of PASTAS) varrer(pasta)
arquivos.push('tests/config/servidor-teste.ts')
arquivos.sort((a, b) => a.localeCompare(b, 'en'))

// Fim de linha normalizado: o checkout no Windows vira CRLF e hashes/linhas divergiriam do CI (LF).
const fontes = arquivos.map((arquivo): [string, string] => [arquivo, readFileSync(fileURLToPath(new URL(arquivo, RAIZ)), 'utf8').replace(/\r\n/g, '\n')])
const {
  saida, medido, porNatureza, lacunas, operacoesSemTeste, escritasSemTeste, escritaSemReconsulta,
  assercaoRala, withSkip, withOnly, semAssercao, citacoesQuebradas, duplicidade, falhas,
} = montarInventario(fontes, caminhos)

const baseline = fileURLToPath(new URL('docs/gerados/inventario-testes.json', RAIZ))
const resumir = (lista: string[], n = 10) => (lista.length ? `${lista.slice(0, n).join(' | ')}${lista.length > n ? ` (+${lista.length - n})` : ''}` : 'nenhum')

if (process.argv.includes('--check')) {
  if (!existsSync(baseline)) {
    console.error('INVENTARIO_TESTES_FALHOU: docs/gerados/inventario-testes.json não existe — rode npm run test:inventario:json.')
    process.exitCode = 1
  } else {
    const linhas = compararComBaseline(JSON.parse(readFileSync(baseline, 'utf8')), saida as unknown as Record<string, any>)
    if (linhas.length) {
      for (const linha of linhas) console.log(linha)
      console.error(`INVENTARIO_TESTES_FALHOU: inventário divergente do baseline em ${linhas.length} campo(s).`)
      process.exitCode = 1
    } else {
      console.log(`TESTES_INVENTARIO_OK | ${medido.arquivos} arquivos, ${medido.casos} casos, ${medido.assercoes} asserções, ${medido.rotasCitadas}/${medido.caminhosRegistrados} rotas citadas`)
    }
  }
} else if (process.argv.includes('--json')) {
  // Recusar regravar com falha aberta é o que impede o baseline de virar fotografia do defeito.
  if (falhas.length && existsSync(baseline)) {
    console.error(`INVENTARIO_TESTES_FALHOU: ${falhas.length} problema(s) aberto(s) — baseline não regravado.`)
    process.exitCode = 1
  } else {
    writeFileSync(baseline, JSON.stringify(saida, null, 2) + '\n')
    console.log(`docs/gerados/inventario-testes.json atualizado (${medido.arquivos} arquivos, ${medido.casos} casos).`)
  }
} else {
  console.log(`Arquivos: ${medido.arquivos}  Casos: ${medido.casos}  Asserções: ${medido.assercoes}  Linhas: ${medido.linhas}`)
  for (const [natureza, m] of Object.entries(porNatureza)) console.log(`  ${natureza.padEnd(13)} ${m.arquivos} arquivos  ${m.casos} casos  ${m.assercoes} asserções`)
  console.log(`Rotas citadas: ${medido.rotasCitadas} de ${medido.caminhosRegistrados} caminhos (${medido.operacoesRegistradas} operações)`)
  console.log(`Citações que esperam 404 (rota morta de propósito): ${medido.citacoesEsperandoAusencia}  Arquivos com rota só de piloto: ${medido.arquivosComRotasCondicionais}  Fixtures do próprio auditor: ${medido.arquivosFixtureDoAuditor}  Iscas presas em texto (only ${medido.onlyPresoEmTexto}, skip ${medido.skipsPresosEmTexto})`)
  console.log(`Escritas sem teste: ${escritasSemTeste.length}  Leituras sem teste: ${operacoesSemTeste.length}  Escrita sem reconsulta: ${escritaSemReconsulta.length}`)
  console.log(`Asserção rala (<1 por caso): ${assercaoRala.length}  Skips: ${withSkip.length}  Retries: ${lacunas.retries}  Mocks: ${lacunas.mocks}  Duplicidade (>3 arquivos): ${duplicidade.length}`)
  if (semAssercao.length) console.log(`  SEM ASSERÇÃO: ${resumir(semAssercao)}`)
  if (citacoesQuebradas.length) console.log(`  ROTA FORA DO SWAGGER: ${resumir(citacoesQuebradas)}`)
  if (withOnly.length) console.log(`  .only/grepInvert (reduz a suíte): ${resumir(withOnly)}`)
  if (withSkip.length) console.log(`  skip/fixme: ${resumir(withSkip)}`)
  if (assercaoRala.length) console.log(`  asserção rala: ${resumir(assercaoRala)}`)
  if (escritasSemTeste.length) console.log(`  escritas sem teste: ${resumir(escritasSemTeste)}`)
  if (operacoesSemTeste.length) console.log(`  leituras sem teste: ${resumir(operacoesSemTeste)}`)
  if (duplicidade.length) console.log(`  duplicidade: ${resumir(duplicidade, 6)}`)
}

if (falhas.length) {
  console.error(`INVENTARIO_TESTES_FALHOU: ${falhas.length} problema(s) aberto(s) na suíte.`)
  process.exitCode = 1
}
