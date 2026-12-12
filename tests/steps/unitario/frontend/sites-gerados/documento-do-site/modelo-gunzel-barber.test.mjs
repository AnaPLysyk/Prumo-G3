import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criarSiteGunzelBarber, incluirMidiasNoSiteGunzel, secoesDeMidiaDaGunzel } from '../../../../../../frontend/sites-gerados/modelos/modelo-gunzel-barber.ts'

const componentes = (site) => site.paginas[0].secoes.flatMap((secao) => secao.componentes)

test('o site do Gunzel nasce com os 23 serviços reais, a equipe e o endereço, sem texto de exemplo', () => {
  const site = criarSiteGunzelBarber()
  const todos = componentes(site)
  assert.equal(site.nome, 'Gunzel Barber')
  assert.ok(todos.every((item) => item.exemplo === false), 'nada de texto de modelo para trocar')
  // Serviços agora vêm em formato de abas: cada aba tem seus itens.
  const tabelaComAbas = todos.find((item) => item.tipo === 'tabela' && item.formato === 'abas')
  assert.ok(tabelaComAbas, 'deve haver uma tabela em formato de abas')
  const itens = tabelaComAbas.abas.flatMap((aba) => aba.itens)
  assert.equal(itens.length, 23)
  assert.ok(itens.includes('Corte Degradê · 45 min · a partir de | R$ 45,00'))
  assert.ok(itens.includes('Corte Degradê + Sobrancelha · 45 min | Consultar'))
  assert.deepEqual(todos.find((item) => item.tipo === 'equipe').itens, ['Gustavo | Barbeiro', 'Jonathan | Barbeiro', 'Yuri | Barbeiro'])
  assert.match(todos.find((item) => item.tipo === 'mapa').texto, /Rua Lopez Trovão, 302/)
})

test('a agenda do Gunzel é demonstrativa, tem os mesmos serviços e profissionais e os dois links distintos do Instagram', () => {
  const todos = componentes(criarSiteGunzelBarber())
  const agenda = todos.find((item) => item.tipo === 'formulario').agendamento
  assert.equal(agenda.demonstrativo, true)
  assert.equal(agenda.servicos.length, 23)
  assert.equal(new Set(agenda.servicos.map((servico) => servico.id)).size, 23)
  assert.deepEqual(agenda.profissionais.map((profissional) => profissional.nome), ['Gustavo', 'Jonathan', 'Yuri'])
  const instagram = todos.filter((item) => /instagram\.com/.test(item.link))
  assert.deepEqual(instagram.map(item => [item.titulo, item.link]), [
    ['Seguir no Instagram', 'https://www.instagram.com/gunzelbarber/'],
    ['Instagram da barbearia', 'https://www.instagram.com/gunzelbarber/'],
  ])
})

test('a identidade é preto, branco e dourado e cada seção tem âncora própria', () => {
  const site = criarSiteGunzelBarber()
  assert.equal(site.aparencia.corDeFundo, '#0b0a09')
  assert.equal(site.aparencia.corDeDestaque, '#b8935a')
  const ids = site.paginas[0].secoes.map((secao) => secao.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(componentes(site).some((item) => item.link === '#gunzel-agenda' && ids.includes('gunzel-agenda')))
})

test('a galeria de reels não repete a mesma mídia recebida mais de uma vez', () => {
  const midias = [
    { grupo: 'reels', id: 'reel-a', nome: 'Reel A', descricao: '', categoria: 'video' },
    { grupo: 'reels', id: 'reel-a', nome: 'Reel A repetido', descricao: '', categoria: 'video' },
    { grupo: 'reels', id: 'reel-b', nome: 'Reel B', descricao: '', categoria: 'video' },
  ]
  const [secao] = secoesDeMidiaDaGunzel(midias)
  const galeria = secao.componentes.find((item) => item.tipo === 'galeria')
  assert.deepEqual([galeria.midia, ...galeria.itens], ['/api/v1/midias/reel-a?c=video', '/api/v1/midias/reel-b?c=video'])
})

test('a atualização troca somente a galeria padrão de reels antigos e preserva uma galeria personalizada', () => {
  const antigas = [1, 2, 3, 4].map((numero) => ({ grupo: 'reels', id: `antigo-${numero}`, nome: `Reel ${numero}`, descricao: '', categoria: 'video' }))
  const novas = ['a', 'b', 'c', 'd'].map((letra) => ({ grupo: 'reels', id: `novo-${letra}`, nome: `Reel ${letra}`, descricao: '', categoria: 'video' }))
  const idsAntigos = new Set(antigas.map((midia) => midia.id))
  const site = criarSiteGunzelBarber(antigas)

  const atualizado = incluirMidiasNoSiteGunzel(site, novas, idsAntigos)
  const galeriaAtualizada = componentes(atualizado).find((item) => item.tipo === 'galeria')
  assert.deepEqual([galeriaAtualizada.midia, ...galeriaAtualizada.itens], novas.map((midia) => `/api/v1/midias/${midia.id}?c=video`))

  const secaoReels = site.paginas[0].secoes.find((s) => s.id === 'gunzel-reels')
  const galeriaDoSite = secaoReels.componentes.find((item) => item.tipo === 'galeria')
  galeriaDoSite.itens = ['/api/v1/midias/escolhido-pela-pessoa?c=video']
  assert.equal(incluirMidiasNoSiteGunzel(site, novas, idsAntigos), undefined, 'não substitui escolha feita no editor')
})
