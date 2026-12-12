// Documentação automática dos testes: entrada (textos de feature e de código) -> saída (JSON documentado).
// Cada teste monta arquivos sintéticos pequenos; nada aqui lê o disco real nem sobe servidor.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  categoriaDoArquivo, lerCodigoDeTeste, lerFeature, lerProvas, lerResultadoPlaywright, lerResultadoUnitarios,
  localizar, montarDocumentacaoDeTestes, resolverImportacao,
} from '../../../../../../backend/compartilhado/validacao/documentacao-de-testes.ts'

const FEATURE = `# language: pt
@documentacao @unitario @backend @FEAT-XPT-01
Funcionalidade: Exemplo
  # Identificador: FEAT-XPT-01
  # Módulo: sites-gerados/exemplo
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: provar o parser
  Como dona do site
  Quero salvar
  Para não perder nada

  Contexto:
    Dado uma API em memória

  @unitario @CT-XPT-001 @CT-XPT-002
  Cenário: Salvar guarda o texto
    # prova: tests/steps/unitario/backend/sites-gerados/exemplo/salvar.test.mjs :: salvar guarda o texto
    # por quê: perder texto é perder o trabalho da pessoa.
    # origem: abc123 feat: exemplo
    Dado um site vazio
    Quando a dona salva "Olá"
    E recarrega a página
    Então o texto "Olá" continua lá

  @unitario @fail
  Cenário: Sem identificador
    # prova: tests/steps/unitario/backend/sites-gerados/exemplo/some.test.mjs :: nome que não existe
    Dado nada
    Então nada

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - repete o caso X
# b) TESTES FRACOS OU ALEATÓRIOS
#   - só confere status
# c) LACUNAS
#   - falta o caso de erro
`

test('o parser lê cabeçalho, história, tags, contexto, passos, provas e revisão de qualidade', () => {
  const f = lerFeature('tests/features/unitario/backend/sites-gerados/exemplo/exemplo.feature', FEATURE)
  assert.equal(f.id, 'FEAT-XPT-01')
  assert.equal(f.titulo, 'Exemplo')
  assert.deepEqual([f.tipo, f.camada, f.grupo, f.modulo], ['unitario', 'backend', 'sites-gerados', 'exemplo'])
  assert.deepEqual(f.historia, { como: 'dona do site', quero: 'salvar', para: 'não perder nada' })
  assert.equal(f.objetivo, 'provar o parser')
  assert.ok(f.tags.includes('@FEAT-XPT-01') && f.tags.includes('@documentacao'))
  assert.deepEqual(f.contexto, [{ palavra: 'Dado', texto: 'uma API em memória' }])
  assert.equal(f.cenarios.length, 2)
  const [c1, c2] = f.cenarios
  assert.deepEqual(c1.ids, ['CT-XPT-001', 'CT-XPT-002'])
  assert.equal(c1.id, 'CT-XPT-001')
  assert.equal(c1.porque, 'perder texto é perder o trabalho da pessoa.')
  assert.equal(c1.origem, 'abc123 feat: exemplo')
  assert.deepEqual(c1.passos.map((p) => p.palavra), ['Dado', 'Quando', 'Quando (E)', 'Então'])
  assert.deepEqual(c2.tags, ['@unitario', '@fail'])
  assert.equal(c2.id, '')
  assert.deepEqual(f.provasBrutas[0], ['tests/steps/unitario/backend/sites-gerados/exemplo/salvar.test.mjs :: salvar guarda o texto'])
  assert.deepEqual(f.revisao, { redundancias: ['repete o caso X'], fracos: ['só confere status'], lacunas: ['falta o caso de erro'] })
})

test('provas são separadas em arquivo e nome do caso, inclusive quando há mais de uma', () => {
  assert.deepEqual(lerProvas(['tests/steps/a/x.test.mjs :: um caso + tests/steps/b/y.spec.ts :: outro']), [
    { arquivo: 'tests/steps/a/x.test.mjs', caso: 'um caso' },
    { arquivo: 'tests/steps/b/y.spec.ts', caso: 'outro' },
  ])
  assert.deepEqual(lerProvas(['sem caminho nenhum']), [])
})

test('localizar e categoriaDoArquivo separam tipo, camada, grupo e módulo pelo caminho', () => {
  assert.deepEqual(localizar('tests/steps/e2e/frontend/plataforma/editor/x.spec.ts'), { tipo: 'e2e', camada: 'frontend', grupo: 'plataforma', modulo: 'editor' })
  assert.deepEqual(localizar('tests/steps/integracao/compartilhado/api/x.test.mjs'), { tipo: 'integracao', camada: 'integrada', grupo: 'compartilhado', modulo: 'api' })
  assert.deepEqual(localizar('tests/steps/api/plataforma/autenticacao/a.steps.ts'), { tipo: 'api', camada: 'integrada', grupo: 'plataforma', modulo: 'autenticacao' })
  assert.equal(categoriaDoArquivo('tests/pom/a/B.ts'), 'pom')
  assert.equal(categoriaDoArquivo('tests/utils/x.mjs'), 'util')
  assert.equal(categoriaDoArquivo('tests/steps/api/a/b.steps.ts'), 'steps')
  assert.equal(categoriaDoArquivo('tests/steps/e2e/a/b.spec.ts'), 'spec')
  assert.equal(categoriaDoArquivo('tests/steps/unitario/a/b.test.mjs'), 'teste')
})

test('o leitor de código acha casos, asserções por caso, testes desativados, passos e imports', () => {
  const fonte = `import test from 'node:test'
import assert from 'node:assert/strict'
import { Tela } from '../../../pom/Tela.ts'
test('soma', () => {
  assert.equal(1 + 1, 2)
  assert.ok(true)
})
test.skip('pulado', () => { assert.ok(1) })
test.describe('grupo', () => { test.beforeEach(() => {}) })
test(\`modelo \${nome}\`, () => { expect(1).toBe(1) })
test.skip(!process.env.X, 'sem X')
Dado('um passo {string}', async () => {})
`
  const r = lerCodigoDeTeste('tests/steps/unitario/x/y.test.mjs', fonte)
  assert.deepEqual(r.casos.map((c) => [c.nome, c.linha, c.assercoes, c.desativado]), [['soma', 4, 2, ''], ['pulado', 8, 1, 'skip'], ['modelo …', 10, 1, '']])
  assert.equal(r.desativadosCondicionais.length, 1)
  assert.deepEqual(r.passos, [{ palavra: 'Dado', padrao: 'um passo {string}', linha: 12 }])
  assert.ok(r.importacoes.includes('../../../pom/Tela.ts'))
  const existentes = new Set(['tests/pom/Tela.ts'])
  assert.equal(resolverImportacao('tests/steps/unitario/x/y.test.mjs', '../../../pom/Tela.ts', existentes), 'tests/pom/Tela.ts')
  assert.equal(resolverImportacao('tests/steps/unitario/x/y.test.mjs', 'node:test', existentes), null)
})

test('resultados reais: junit do node:test e json do Playwright viram status e evidências', () => {
  const xml = `<testsuites>
<testcase name="salvar guarda o texto" time="0.5" classname="test" file="c:\\repo\\tests\\steps\\unitario\\backend\\sites-gerados\\exemplo\\salvar.test.mjs"/>
<testcase name="quebra &amp; falha" time="0.1" classname="test" file="c:\\repo\\tests\\steps\\unitario\\a.test.mjs"><failure message="esperava 1 &quot;e veio&quot; 2"/></testcase>
<testcase name="ignorado" time="0" file="c:\\repo\\tests\\steps\\unitario\\b.test.mjs"><skipped/></testcase>
</testsuites>`
  const u = lerResultadoUnitarios(xml)
  assert.deepEqual(u.map((r) => [r.arquivo, r.nome, r.status]), [
    ['tests/steps/unitario/backend/sites-gerados/exemplo/salvar.test.mjs', 'salvar guarda o texto', 'aprovado'],
    ['tests/steps/unitario/a.test.mjs', 'quebra & falha', 'falhou'],
    ['tests/steps/unitario/b.test.mjs', 'ignorado', 'pulado'],
  ])
  assert.equal(u[1].mensagem, 'esperava 1 "e veio" 2')

  const p = lerResultadoPlaywright({ suites: [
    { title: 'x.spec.ts', file: 'frontend/a/x.spec.ts', specs: [], suites: [{ title: 'grupo', specs: [{ title: 'abre a tela', tests: [{ status: 'unexpected', results: [{ status: 'failed', duration: 12, error: { message: '\u001b[31merro vermelho\u001b[39m' }, attachments: [{ name: 'trace', path: 'C:\\r\\trace.zip' }] }] }] }] }] },
    { title: '.features-gen/a.feature.spec.js', file: '.features-gen/a.feature.spec.js', specs: [{ title: 'Salvar guarda o texto', tests: [{ status: 'expected', results: [{ status: 'passed', duration: 3 }] }] }] },
  ] })
  assert.deepEqual(p.map((r) => [r.arquivo, r.nome, r.status]), [
    ['tests/steps/e2e/frontend/a/x.spec.ts', 'abre a tela', 'falhou'],
    ['', 'Salvar guarda o texto', 'aprovado'],
  ])
  assert.equal(p[0].mensagem, 'erro vermelho')
  assert.deepEqual(p[0].anexos, [{ nome: 'trace', caminho: 'C:/r/trace.zip' }])
})

test('a montagem liga requisito, cenário, código e resultado, e aponta o que não bate', () => {
  const salvar = `import test from 'node:test'
import assert from 'node:assert/strict'
import { util } from '../../../../../utils/ajuda.mjs'
test('salvar guarda o texto', () => { assert.equal(util(), 1) })
test.skip('desligado', () => {})
`
  const solto = `import test from 'node:test'
test('ninguém documentou', () => {})
`
  const documentacao = montarDocumentacaoDeTestes({
    fontes: [
      ['tests/features/unitario/backend/sites-gerados/exemplo/exemplo.feature', FEATURE],
      ['tests/steps/unitario/backend/sites-gerados/exemplo/salvar.test.mjs', salvar],
      ['tests/steps/unitario/backend/sites-gerados/exemplo/solto.test.mjs', solto],
      ['tests/utils/ajuda.mjs', 'export const util = () => 1\n'],
    ],
    caminhos: new Map(),
    unitarios: { geradoEm: '2026-01-01T00:00:00.000Z', resultados: [{ arquivo: 'tests/steps/unitario/backend/sites-gerados/exemplo/salvar.test.mjs', nome: 'salvar guarda o texto', status: 'aprovado', duracaoMs: 1, mensagem: '', anexos: [] }] },
    playwright: null,
  })
  assert.equal(documentacao.resumo.features, 1)
  assert.equal(documentacao.resumo.cenarios, 2)
  const [c1, c2] = documentacao.features[0].cenarios
  assert.equal(c1.status, 'aprovado')
  assert.equal(c1.provas[0].casoExiste, true)
  // Prova que aponta para arquivo inexistente nunca vira "aprovado" por omissão.
  assert.equal(c2.status, 'nao-executado')
  assert.deepEqual(documentacao.comparacao.provasSemArquivo, ['FEAT-XPT-01 : tests/steps/unitario/backend/sites-gerados/exemplo/some.test.mjs'])
  assert.deepEqual(documentacao.comparacao.testesSemFeature, ['tests/steps/unitario/backend/sites-gerados/exemplo/solto.test.mjs'])
  assert.equal(documentacao.comparacao.cenariosSemIdentificador.length, 1)
  assert.deepEqual(documentacao.desativados.map((d) => d.motivo).sort(), ['skip: desligado', 'tag @fail em Sem identificador'])
  const arquivo = documentacao.arquivos.find((a) => a.caminho.endsWith('salvar.test.mjs'))
  assert.deepEqual(arquivo.imports.utils, ['tests/utils/ajuda.mjs'])
  assert.ok(arquivo.relacionados.includes('tests/features/unitario/backend/sites-gerados/exemplo/exemplo.feature'))
  assert.ok(arquivo.relacionados.includes('tests/utils/ajuda.mjs'))
  assert.deepEqual(documentacao.regras.map((r) => r.cenario), ['CT-XPT-001'])
  assert.deepEqual(documentacao.rastreabilidade[0].codigo, [{ arquivo: 'tests/steps/unitario/backend/sites-gerados/exemplo/salvar.test.mjs', caso: 'salvar guarda o texto', status: 'aprovado' }])
  assert.deepEqual(documentacao.arvore.map((t) => t.nome), ['unitario'])
  assert.deepEqual(documentacao.features[0].revisao.lacunas, ['falta o caso de erro'])
})

test('sem arquivo de resultado nada é inventado: tudo fica não executado', () => {
  const documentacao = montarDocumentacaoDeTestes({
    fontes: [['tests/features/unitario/backend/sites-gerados/exemplo/exemplo.feature', FEATURE]],
    caminhos: new Map(),
  })
  assert.equal(documentacao.resumo.aprovados, 0)
  assert.equal(documentacao.resumo.naoExecutados, 2)
  assert.equal(documentacao.execucao.unitarios, null)
  assert.equal(documentacao.execucao.playwright, null)
})

test('falha esperada do Playwright nunca conta como aprovação de produto', () => {
  const [falha, surpresa, semExecucao] = lerResultadoPlaywright({ suites: [{ file: 'auditoria.spec.ts', specs: [
    { title: 'defeito conhecido', tests: [{ status: 'expected', expectedStatus: 'failed', results: [{ status: 'failed', error: { message: 'defeito real' } }] }] },
    { title: 'passou inesperadamente', tests: [{ status: 'unexpected', expectedStatus: 'failed', results: [{ status: 'passed' }] }] },
    { title: 'sem resultado', tests: [{ status: 'expected', results: [] }] },
  ] }] })
  assert.equal(falha.status, 'falhou')
  assert.equal(falha.mensagem, 'defeito real')
  assert.equal(surpresa.status, 'falhou')
  assert.equal(semExecucao.status, 'nao-executado')
  const lido = lerCodigoDeTeste('auditoria.spec.ts', "test('auditoria', () => { test.fail(true, 'defeito'); expect(1).toBe(2) }); test.fail('outro defeito', () => { expect(1).toBe(2) })")
  assert.equal(lido.casos.length, 2)
  assert.equal(lido.casos[1].desativado, 'fail')
  assert.equal(lido.desativadosCondicionais.length, 1)
  assert.match(lido.desativadosCondicionais[0].motivo, /test\.fail/)
})
