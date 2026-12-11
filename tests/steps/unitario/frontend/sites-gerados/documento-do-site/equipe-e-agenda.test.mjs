import assert from 'node:assert/strict'
import test from 'node:test'
import { criarSiteGunzelBarber } from '../../../../../../frontend/sites-gerados/modelos/modelo-gunzel-barber.ts'
import { comIdsEstaveis, escreverPessoa, lerPessoa, sincronizarAgendaComEquipe } from '../../../../../../frontend/sites-gerados/documento-do-site/equipe-e-agenda.ts'

const achar = (site, tipo) => {
  const visita = (lista) => { for (const c of lista) { if (c.tipo === tipo || (tipo === 'agenda' && c.agendamento)) return c; const f = visita(c.filhos ?? []); if (f) return f } }
  for (const p of site.paginas) for (const s of p.secoes) { const c = visita(s.componentes); if (c) return c }
}

test('cada pessoa da equipe ganha um id estável que sobrevive à troca de nome', () => {
  const linhas = comIdsEstaveis(['Gustavo | Barbeiro', 'Gustavo | Aprendiz', 'Yuri | | | | yuri'])
  assert.deepEqual(linhas.map((l) => lerPessoa(l).id), ['gustavo', 'gustavo-2', 'yuri'])
  const trocado = lerPessoa(linhas[0])
  assert.equal(escreverPessoa({ ...trocado, nome: 'Gu' }).split('|').pop().trim(), 'gustavo', 'o id continua o mesmo')
})

test('nome, ordem e foto da equipe viram os profissionais da agenda, sem perder os dados deles', () => {
  const site = criarSiteGunzelBarber()
  const equipe = achar(site, 'equipe')
  const agenda = achar(site, 'agenda')
  assert.ok(equipe && agenda, 'o site da Gunzel tem equipe e agenda')
  const inicial = sincronizarAgendaComEquipe(site)
  const ids = achar(inicial, 'agenda').agendamento.profissionais.map((p) => p.id)
  assert.equal(new Set(ids).size, ids.length)
  // renomeia o primeiro, inverte a ordem e acrescenta alguém
  const editado = structuredClone(inicial)
  const e = achar(editado, 'equipe')
  const primeira = lerPessoa(e.itens[0])
  e.itens = [...e.itens.slice(1), escreverPessoa({ ...primeira, nome: 'Gustavo Gunzel', foto: '/api/v1/midias/abc' }), 'Nova Pessoa | Barbeiro']
  const depois = sincronizarAgendaComEquipe(editado)
  const profissionais = achar(depois, 'agenda').agendamento.profissionais
  const gustavo = profissionais.find((p) => p.id === primeira.id)
  assert.equal(gustavo.nome, 'Gustavo Gunzel', 'a agenda segue o nome novo com o mesmo id')
  assert.equal(profissionais.at(-1).nome, 'Nova Pessoa')
  assert.equal(profissionais.length, e.itens.length)
  assert.equal(sincronizarAgendaComEquipe(depois), depois, 'sem mudança devolve o mesmo documento')
})
