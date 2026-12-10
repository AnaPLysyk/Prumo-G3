import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criarSite } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import { AREA_DO_DESEMPENHO, criarSiteDaIdeia, ideiasDeLayout } from '../../../../../../frontend/sites-gerados/documento-do-site/ideias-de-layout.ts'

const titulos = (site) => site.paginas[0].secoes.map((secao) => secao.titulo)

test('barbearia oferece ideias de layout diferentes entre si, e tipos sem ideias não oferecem nenhuma', () => {
  const ideias = ideiasDeLayout('servicos', 'barbearia')
  assert.ok(ideias.length >= 3)
  assert.equal(new Set(ideias.map((ideia) => ideia.chave)).size, ideias.length)
  assert.equal(new Set(ideias.map((ideia) => ideia.secoes.join('|'))).size, ideias.length, 'cada ideia organiza as seções de um jeito')
  assert.deepEqual(ideiasDeLayout('servicos', 'beleza'), [])
  assert.deepEqual(ideiasDeLayout('portfolio', 'design'), [])
})

test('toda seção de toda ideia existe no modelo da barbearia e tem área do Desempenho', () => {
  const doModelo = titulos(criarSite('servicos', 'barbearia', 'Teste'))
  for (const ideia of ideiasDeLayout('servicos', 'barbearia')) {
    for (const titulo of ideia.secoes) {
      assert.ok(doModelo.includes(titulo), `${ideia.chave}: "${titulo}" não existe no modelo`)
      assert.ok(AREA_DO_DESEMPENHO[titulo], `${ideia.chave}: "${titulo}" sem área do Desempenho`)
    }
  }
})

test('a ideia respeita a ordem e só traz as seções marcadas, mantendo sempre a apresentação', () => {
  const agenda = ideiasDeLayout('servicos', 'barbearia').find((ideia) => ideia.chave === 'agenda-em-destaque')
  const completo = criarSiteDaIdeia('servicos', 'barbearia', 'Gunzel', agenda)
  assert.deepEqual(titulos(completo), agenda.secoes)
  assert.equal(titulos(completo)[1], 'Agendamento')
  const enxuto = criarSiteDaIdeia('servicos', 'barbearia', 'Gunzel', agenda, ['Profissionais'])
  assert.deepEqual(titulos(enxuto), ['Apresentação', 'Profissionais'])
  const sozinho = criarSiteDaIdeia('servicos', 'barbearia', 'Gunzel', agenda, [])
  assert.deepEqual(titulos(sozinho), ['Apresentação'])
})

test('a ideia mantém as cores da barbearia e muda só as variações de bloco', () => {
  const base = criarSite('servicos', 'barbearia', 'Gunzel')
  const ideias = ideiasDeLayout('servicos', 'barbearia')
  const sites = ideias.map((ideia) => criarSiteDaIdeia('servicos', 'barbearia', 'Gunzel', ideia))
  for (const site of sites) {
    assert.equal(site.segmento, 'barbearia')
    assert.equal(site.nome, 'Gunzel')
    assert.equal(site.aparencia.corDeFundo, base.aparencia.corDeFundo)
    assert.equal(site.aparencia.corDeDestaque, base.aparencia.corDeDestaque)
  }
  const variacoes = new Set(sites.map((site) => `${site.aparencia.varianteDoHero}|${site.aparencia.estiloDosCards}`))
  assert.ok(variacoes.size > 1, 'as ideias não ficam com a mesma cara')
})
