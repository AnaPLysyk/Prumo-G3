// Tela "Qualidade dos testes": filtros da árvore e realce de código (lógica pura, sem navegador).
import test from 'node:test'
import assert from 'node:assert/strict'
import { aplicarFiltros, contarCenarios, opcoesDosFiltros, podarArvore, SEM_FILTROS } from '../../../../../../frontend/plataforma/administracao/qualidade-dos-testes/arvore-de-testes.ts'
import { realcarLinhas } from '../../../../../../frontend/plataforma/administracao/qualidade-dos-testes/realce-de-codigo.ts'

const cenario = (id, titulo, status, tags = []) => ({ id, ids: [id], titulo, tags, linha: 1, passos: [{ palavra: 'Dado', texto: `passo de ${titulo}` }], provas: [], porque: '', origem: '', status })
const feature = (caminho, id, tipo, camada, modulo, cenarios, tags = []) => ({
  caminho, id, titulo: `Feature ${id}`, tipo, camada, grupo: 'plataforma', modulo, objetivo: '', historia: { como: '', quero: '', para: '' },
  tags, contexto: [], cenarios, steps: [], revisao: { redundancias: [], fracos: [], lacunas: [] }, historico: [], status: 'nao-executado',
})
const features = [
  feature('a.feature', 'FEAT-A-01', 'unitario', 'backend', 'login', [cenario('CT-A-001', 'Entrar com senha', 'aprovado'), cenario('CT-A-002', 'Senha errada', 'falhou', ['@lento'])], ['@auth']),
  feature('b.feature', 'FEAT-B-01', 'e2e', 'frontend', 'editor', [cenario('CT-B-001', 'Abrir o editor', 'nao-executado')]),
]
const doc = {
  features,
  arquivos: [],
  comparacao: { testesSemFeature: ['tests/steps/unitario/x/solto.test.mjs'] },
  arvore: features.map((f) => ({ id: f.tipo, nome: f.tipo, nivel: 'tipo', filhos: [{ id: f.caminho, nome: f.titulo, nivel: 'feature', filhos: f.cenarios.map((c) => ({ id: c.id, nome: c.titulo, nivel: 'cenario', filhos: [] })) }] })),
}

test('sem filtros todas as funcionalidades e cenários aparecem', () => {
  const r = aplicarFiltros(doc, SEM_FILTROS)
  assert.equal(r.features.size, 2)
  assert.equal(contarCenarios(r.features), 3)
  assert.deepEqual(r.arquivosSemFeature, ['tests/steps/unitario/x/solto.test.mjs'])
})

test('filtros de tipo, camada, módulo, status e tag combinam entre si', () => {
  assert.deepEqual([...aplicarFiltros(doc, { ...SEM_FILTROS, tipo: 'e2e' }).features.keys()], ['b.feature'])
  assert.deepEqual([...aplicarFiltros(doc, { ...SEM_FILTROS, camada: 'backend' }).features.keys()], ['a.feature'])
  assert.deepEqual([...aplicarFiltros(doc, { ...SEM_FILTROS, modulo: 'plataforma/editor' }).features.keys()], ['b.feature'])
  const falhas = aplicarFiltros(doc, { ...SEM_FILTROS, status: 'falhou' })
  assert.deepEqual([...falhas.features.get('a.feature')], [1])
  assert.deepEqual(falhas.arquivosSemFeature, [])
  assert.deepEqual([...aplicarFiltros(doc, { ...SEM_FILTROS, tag: '@lento' }).features.get('a.feature')], [1])
  assert.equal(aplicarFiltros(doc, { ...SEM_FILTROS, tag: '@auth', status: 'nao-executado' }).features.size, 0)
})

test('a busca ignora acento e caixa, acha id, título e passo, e cabeçalho mostra todos os cenários', () => {
  assert.deepEqual([...aplicarFiltros(doc, { ...SEM_FILTROS, busca: 'SENHA ERRADA' }).features.get('a.feature')], [1])
  assert.deepEqual([...aplicarFiltros(doc, { ...SEM_FILTROS, busca: 'passo de abrir' }).features.keys()], ['b.feature'])
  assert.deepEqual([...aplicarFiltros(doc, { ...SEM_FILTROS, busca: 'feat-a-01' }).features.get('a.feature')], [0, 1])
  assert.equal(aplicarFiltros(doc, { ...SEM_FILTROS, busca: 'inexistente' }).features.size, 0)
  assert.deepEqual(aplicarFiltros(doc, { ...SEM_FILTROS, busca: 'solto' }).arquivosSemFeature, ['tests/steps/unitario/x/solto.test.mjs'])
})

test('a árvore é podada: só ficam nós com funcionalidade visível e só os cenários que passaram', () => {
  const visiveis = aplicarFiltros(doc, { ...SEM_FILTROS, status: 'falhou' }).features
  const podada = podarArvore(doc.arvore, visiveis)
  assert.equal(podada.length, 1)
  assert.deepEqual(podada[0].filhos[0].filhos.map((c) => c.id), ['CT-A-002'])
})

test('as opções de módulo acompanham o tipo escolhido e as tags não repetem @FEAT/@CT', () => {
  const o = opcoesDosFiltros({ features: [...features, feature('c.feature', 'FEAT-C-01', 'unitario', 'backend', 'planos', [], ['@FEAT-C-01'])] }, { ...SEM_FILTROS, tipo: 'unitario' })
  assert.deepEqual(o.tipos, ['e2e', 'unitario'])
  assert.deepEqual(o.camadas, ['backend'])
  assert.deepEqual(o.modulos, ['plataforma/login', 'plataforma/planos'])
  assert.deepEqual(o.tags, ['@auth', '@lento'])
})

test('realce de Gherkin marca comentário, etiqueta, título, passo e texto entre aspas', () => {
  const linhas = realcarLinhas('# nota\n@unitario @CT-1\nCenário: Salvar\n    Quando a dona salva "Olá"', 'gherkin')
  assert.deepEqual(linhas[0], [{ texto: '# nota', classe: 'comentario' }])
  assert.equal(linhas[1][0].classe, 'etiqueta')
  assert.deepEqual(linhas[2].filter((t) => t.classe).map((t) => [t.texto, t.classe]), [['Cenário:', 'titulo']])
  assert.deepEqual(linhas[3].filter((t) => t.classe).map((t) => [t.texto, t.classe]), [['Quando', 'passo'], ['"Olá"', 'texto']])
})

test('realce de TypeScript marca palavra reservada, texto, número e comentários de linha e de bloco', () => {
  const linhas = realcarLinhas("const a = 'x' // fim\n/* abre\nainda comentário */ let n = 42", 'typescript')
  assert.deepEqual(linhas[0].filter((t) => t.classe).map((t) => [t.texto, t.classe]), [['const', 'palavra'], ["'x'", 'texto'], ['// fim', 'comentario']])
  assert.deepEqual(linhas[1], [{ texto: '/* abre', classe: 'comentario' }])
  assert.deepEqual(linhas[2].filter((t) => t.classe).map((t) => [t.texto, t.classe]), [['ainda comentário */', 'comentario'], ['let', 'palavra'], ['42', 'numero']])
  // O texto original é preservado exatamente (nada some ao realçar).
  assert.equal(linhas[0].map((t) => t.texto).join(''), "const a = 'x' // fim")
})
