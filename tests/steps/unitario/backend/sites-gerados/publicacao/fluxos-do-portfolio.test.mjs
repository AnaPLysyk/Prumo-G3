import assert from 'node:assert/strict'
import { test } from 'node:test'

const { criarFluxosDoPortfolio, adicionarFluxosDoPortfolio } = await import('../../../../../../backend/sites-gerados/assistente-do-site/fluxos-do-portfolio.ts')

const portfolioBase = () => ({
  profile: {
    name: 'Ana Paula de Lima Lysyk', area: 'QA', role: 'QA Analyst', level: 'Pleno', company: 'Testing Company',
    cep: '', address: '', location: 'Porto Alegre, RS', email: 'ana@exemplo.dev', whatsapp: '', github: 'github.com/ana', linkedin: '', photoUrl: '',
  },
  hero: { title: 'Portfólio', intro: 'Faço testes que viram evidência.' },
  about: { title: 'Sobre mim', body: 'Comecei manual, hoje investigo agentes aplicados ao QA.' },
  competencies: [
    { id: 'c1', title: 'Automação', description: 'Playwright e TypeScript.', tags: ['Playwright', 'TypeScript'] },
    { id: 'c2', title: 'API', description: 'Contratos REST.', tags: ['Postman'] },
  ],
  projects: [
    { id: 'p1', name: 'Prumo QA', description: 'App desktop de QA.', stack: ['Electron', 'TypeScript'], href: '', status: 'ativo', visibility: 'public', linked: false },
    { id: 'p2', name: 'Segredo', description: 'Não publicado.', stack: ['Python'], href: '', status: 'ativo', visibility: 'private', linked: false },
  ],
  experience: [
    { id: 'e1', period: '2025 - 2026', company: 'Testing Company', role: 'QA Analyst Pleno', summary: 'Clientes e projetos internos.' },
  ],
  education: [{ id: 'f1', title: 'ADS', institution: 'ETEP EAD', status: 'cursando' }],
  highlights: [{ id: 'h1', title: 'TC Awards 2025', description: 'Equipe vencedora.' }],
  contentBlocks: {}, appearance: {}, assistant: {}, editor: {},
})

// extra substitui o campo inteiro (listas não se somam): é assim que o teste desliga um assunto.
const portfolio = (extra = {}) => {
  const base = portfolioBase()
  return {
    ...base, ...extra,
    profile: { ...base.profile, ...(extra.profile ?? {}) },
    hero: { ...base.hero, ...(extra.hero ?? {}) },
    about: { ...base.about, ...(extra.about ?? {}) },
  }
}

const ids = (fluxos) => fluxos.map((fluxo) => fluxo.id)
const respostaDo = (fluxos, id) => fluxos.find((fluxo) => fluxo.id === id)?.blocks.find((bloco) => bloco.type === 'resposta').content

test('as conversas novas saem dos dados reais do portfólio', () => {
  const fluxos = criarFluxosDoPortfolio(portfolio())
  assert.deepEqual(
    ['fluxo-sobre', 'fluxo-empresa-atual', 'fluxo-tecnologias', 'fluxo-localizacao'].filter((id) => !ids(fluxos).includes(id)),
    [],
  )
  assert.equal(respostaDo(fluxos, 'fluxo-sobre'), 'Comecei manual, hoje investigo agentes aplicados ao QA.')
  assert.match(respostaDo(fluxos, 'fluxo-empresa-atual'), /Testing Company/)
  assert.match(respostaDo(fluxos, 'fluxo-empresa-atual'), /QA Analyst/)
  assert.match(respostaDo(fluxos, 'fluxo-empresa-atual'), /2025 - 2026/)
  assert.match(respostaDo(fluxos, 'fluxo-localizacao'), /Porto Alegre, RS/)
  assert.match(respostaDo(fluxos, 'fluxo-localizacao'), /QA/)
})

test('tecnologias junta as etiquetas das competências com a stack dos projetos públicos, sem repetir e sem vazar projeto privado', () => {
  const resposta = respostaDo(criarFluxosDoPortfolio(portfolio()), 'fluxo-tecnologias')
  for (const item of ['Playwright', 'TypeScript', 'Postman', 'Electron']) assert.ok(resposta.includes(item), `faltou ${item} em: ${resposta}`)
  assert.ok(!resposta.includes('Python'), `projeto privado vazou: ${resposta}`)
  assert.equal(resposta.split('TypeScript').length - 1, 1, `TypeScript repetido: ${resposta}`)
})

test('assunto sem dado no portfólio não gera conversa', () => {
  const fluxos = criarFluxosDoPortfolio(portfolio({
    profile: { company: '', location: '' },
    about: { title: '', body: '' },
    competencies: [{ id: 'c3', title: 'Manual', description: 'Testes exploratórios.', tags: [] }],
    projects: [{ id: 'p3', name: 'Sem stack', description: 'Sem etiquetas.', stack: [], href: '', status: 'ativo', visibility: 'public', linked: false }],
    experience: [],
  }))
  for (const id of ['fluxo-sobre', 'fluxo-empresa-atual', 'fluxo-tecnologias', 'fluxo-localizacao']) {
    assert.ok(!ids(fluxos).includes(id), `${id} foi criado sem dado para responder`)
  }
  assert.ok(ids(fluxos).includes('fluxo-perfil'), 'o perfil continua gerando conversa')
})

test('criar conversas preserva os fluxos já escritos e não repete os ids', () => {
  const meuFluxo = { id: 'fluxo-sobre', name: 'Meu texto do Sobre', enabled: true, blocks: [], connections: [] }
  const resultado = adicionarFluxosDoPortfolio(portfolio(), [meuFluxo])
  assert.equal(resultado.fluxos[0], meuFluxo, 'o fluxo da pessoa foi substituído')
  assert.equal(resultado.fluxos.filter((fluxo) => fluxo.id === 'fluxo-sobre').length, 1, 'fluxo-sobre duplicado')
  assert.equal(new Set(ids(resultado.fluxos)).size, resultado.fluxos.length, 'ids repetidos na lista')
  assert.ok(resultado.adicionados > 0, 'nenhuma conversa nova entrou')
})
