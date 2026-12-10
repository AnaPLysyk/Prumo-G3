import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criarSiteGunzelBarber } from '../../../../../../frontend/sites-gerados/modelos/modelo-gunzel-barber.ts'

const componentes = (site) => site.paginas[0].secoes.flatMap((secao) => secao.componentes)

test('o site do Gunzel nasce com os 23 serviços reais, a equipe e o endereço, sem texto de exemplo', () => {
  const site = criarSiteGunzelBarber()
  const todos = componentes(site)
  assert.equal(site.nome, 'Gunzel Barber')
  assert.ok(todos.every((item) => item.exemplo === false), 'nada de texto de modelo para trocar')
  const itens = todos.filter((item) => item.tipo === 'tabela').flatMap((item) => item.itens)
  assert.equal(itens.length, 23)
  assert.ok(itens.includes('Corte Degradê · 45 min · a partir de | R$ 45,00'))
  assert.ok(itens.includes('Corte Degradê + Sobrancelha · 45 min | Consultar'))
  assert.deepEqual(todos.find((item) => item.tipo === 'equipe').itens, ['Gustavo | Barbeiro', 'Jonathan | Barbeiro', 'Yuri | Barbeiro'])
  assert.match(todos.find((item) => item.tipo === 'mapa').texto, /Rua Lopez Trovão, 302/)
})

test('a agenda do Gunzel é demonstrativa, tem os mesmos serviços e profissionais e só um link de Instagram: Seguir', () => {
  const todos = componentes(criarSiteGunzelBarber())
  const agenda = todos.find((item) => item.tipo === 'formulario').agendamento
  assert.equal(agenda.demonstrativo, true)
  assert.equal(agenda.servicos.length, 23)
  assert.equal(new Set(agenda.servicos.map((servico) => servico.id)).size, 23)
  assert.deepEqual(agenda.profissionais.map((profissional) => profissional.nome), ['Gustavo', 'Jonathan', 'Yuri'])
  const instagram = todos.filter((item) => /instagram\.com/.test(item.link))
  assert.equal(instagram.length, 1)
  assert.equal(instagram[0].titulo, 'Seguir')
})

test('a identidade é preto, branco e dourado e cada seção tem âncora própria', () => {
  const site = criarSiteGunzelBarber()
  assert.equal(site.aparencia.corDeFundo, '#0a0a0a')
  assert.equal(site.aparencia.corDeDestaque, '#c9a46a')
  const ids = site.paginas[0].secoes.map((secao) => secao.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(componentes(site).some((item) => item.link === '#gunzel-agenda' && ids.includes('gunzel-agenda')))
})
