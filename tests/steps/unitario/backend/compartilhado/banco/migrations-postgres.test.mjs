// Sensibilidade do comparador usado por tests/steps/e2e/backend/compartilhado/banco/migrations-postgres-ci.mjs.
// O cenário real precisa de um PostgreSQL; as funções de comparação são puras justamente para que
// "o teste de catálogo falha quando o schema diverge" seja provado aqui, sem servidor disponível.
// Cada caso injeta uma divergência diferente e exige que ela seja nomeada — um comparador que só
// devolve "divergiu" não apontaria o que consertar.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { acaoAoApagar, auditarCenarioSql, compararComInventario, interpretarIndice } from '../../../../e2e/backend/compartilhado/banco/contrato-migrations.mjs'

const inventario = JSON.parse(readFileSync(new URL('../../../../../../docs/gerados/inventario-banco.json', import.meta.url), 'utf8'))

// Catálogo perfeito: reconstruído a partir do próprio baseline. Se o baseline perder um campo que o
// comparador lê, isto quebra aqui antes de o cenário de CI chegar ao PostgreSQL.
const catalogoFiel = () => ({
  tabelas: Object.fromEntries(
    inventario.detalhes.tabelas.map((t) => [
      t.nome,
      { colunas: [...t.colunas], primarias: [...t.primarias], estrangeiras: [...t.estrangeiras], unicas: [...t.unicas], checks: t.checks },
    ]),
  ),
  indices: inventario.detalhes.indices.map((i) => ({ ...i, colunas: [...i.colunas] })),
})

test('baseline do inventário tem o formato que o comparador consome', () => {
  assert.ok(inventario.detalhes.tabelas.length > 0)
  assert.ok(inventario.detalhes.indices.length > 0)
  for (const t of inventario.detalhes.tabelas) {
    for (const campo of ['colunas', 'primarias', 'estrangeiras', 'unicas']) {
      assert.ok(Array.isArray(t[campo]), `${t.nome}.${campo} precisa ser lista`)
    }
    assert.equal(typeof t.checks, 'number', `${t.nome}.checks precisa ser contagem`)
    assert.ok(t.colunas.includes(t.primarias[0]), `${t.nome}: PRIMARY KEY sobre coluna não listada`)
  }
  for (const i of inventario.detalhes.indices) {
    assert.ok(inventario.detalhes.tabelas.some((t) => t.nome === i.tabela), `índice ${i.nome} em tabela inexistente`)
    assert.equal(i.colunas.length > 0, true, `índice ${i.nome} sem colunas`)
  }
})

test('catálogo fiel ao baseline não gera divergência', () => {
  assert.deepEqual(compararComInventario(inventario, catalogoFiel()), [])
})

test('o comparador é sensível a cada tipo de divergência estrutural', () => {
  const casos = [
    {
      rotulo: 'coluna a mais no banco',
      muta: (c) => c.tabelas.usuarios.colunas.push('telefone'),
      espera: (d) => d.some((x) => x.startsWith('usuarios: colunas divergem') && x.includes('telefone')),
    },
    {
      rotulo: 'coluna sumida do banco',
      muta: (c) => {
        c.tabelas.portfolios.colunas = c.tabelas.portfolios.colunas.filter((x) => x !== 'em_exemplos')
      },
      espera: (d) => d.some((x) => x.includes('portfolios: colunas divergem') && x.includes('só inventário: em_exemplos')),
    },
    {
      rotulo: 'tabela que a migration cria e o runner não aplica',
      muta: (c) => delete c.tabelas.midias,
      espera: (d) => d.some((x) => x.includes('tabelas só no inventário: midias')),
    },
    {
      rotulo: 'tabela criada fora das migrations',
      muta: (c) => {
        c.tabelas.planos_do_momento = { colunas: ['id'], primarias: ['id'], estrangeiras: [], unicas: [], checks: 0 }
      },
      espera: (d) => d.some((x) => x.includes('tabelas só no banco: planos_do_momento')),
    },
    {
      rotulo: 'PRIMARY KEY trocada',
      muta: (c) => {
        c.tabelas.usuarios.primarias = ['email']
      },
      espera: (d) => d.some((x) => x.includes('usuarios: PRIMARY KEY divergem')),
    },
    {
      rotulo: 'ON DELETE que virou SET NULL na prática',
      muta: (c) => {
        c.tabelas.pagamentos.estrangeiras = c.tabelas.pagamentos.estrangeiras.map((f) =>
          f.startsWith('assinatura_id->') ? f.replace('CASCADE', 'SET NULL') : f,
        )
      },
      espera: (d) => d.some((x) => x.includes('pagamentos: foreign keys divergem') && x.includes('SET NULL')),
    },
    {
      rotulo: 'UNIQUE com nome diferente no banco',
      muta: (c) => {
        c.tabelas.portfolios.unicas = c.tabelas.portfolios.unicas.map((u) => u.replace('portfolios_endereco_key', 'uk_endereco'))
      },
      espera: (d) => d.some((x) => x.includes('portfolios: unique divergem')),
    },
    {
      rotulo: 'CHECK que o servidor não tem',
      muta: (c) => {
        c.tabelas.usuarios.checks = c.tabelas.usuarios.checks + 1
      },
      espera: (d) => d.some((x) => x.includes('usuarios:') && x.includes('CHECK no inventário')),
    },
    {
      rotulo: 'índice parcial declarado como cheio',
      muta: (c) => {
        const alvo = c.indices.find((i) => i.parcial)
        alvo.parcial = false
      },
      espera: (d) => d.some((x) => x.includes('índices explícitos divergem')),
    },
    {
      rotulo: 'índice sem a coluna da migration',
      muta: (c) => {
        c.indices[0].colunas = ['outra_coisa']
      },
      espera: (d) => d.some((x) => x.includes('índices explícitos divergem') && x.includes('outra_coisa')),
    },
    {
      rotulo: 'índice que só existe no banco',
      muta: (c) => {
        c.indices.push({ nome: 'idx_a_mao', tabela: 'usuarios', colunas: ['nome'], unico: false, parcial: false })
      },
      espera: (d) => d.some((x) => x.includes('índices explícitos divergem') && x.includes('idx_a_mao')),
    },
  ]

  const reportadas = []
  for (const { rotulo, muta, espera } of casos) {
    const catalogo = catalogoFiel()
    muta(catalogo)
    const divergencias = compararComInventario(inventario, catalogo)
    assert.ok(divergencias.length, `${rotulo}: o comparador não viu nada.`)
    assert.ok(espera(divergencias), `${rotulo}: divergência genérica demais -> ${JSON.stringify(divergencias)}`)
    reportadas.push(`${rotulo}: ${divergencias[0].slice(0, 90)}`)
  }
  assert.equal(reportadas.length, casos.length)
})

test('a ausência total de catálogo não passa como compatível', () => {
  const divergencias = compararComInventario(inventario, { tabelas: {}, indices: [] })
  assert.ok(divergencias.length >= 2, 'banco vazio precisa gerar divergência de tabelas e de índices')
})

test('o SQL do cenário de PostgreSQL cabe no schema que as migrations criam', () => {
  const fonte = readFileSync(new URL('../../../../e2e/backend/compartilhado/banco/migrations-postgres-ci.mjs', import.meta.url), 'utf8')
  assert.deepEqual(auditarCenarioSql(inventario, fonte), [], 'INSERT com coluna fora do schema não testa a constraint pretendida.')
})

test('o auditor do cenário percebe SQL fora do schema', () => {
  const base = `INSERT INTO usuarios (id, nome, email, senha_hash, papel, status) VALUES ('x','y','z','w','usuario','ativo')`
  assert.deepEqual(auditarCenarioSql(inventario, base.repeat(11)), [])
  const problemas = auditarCenarioSql(
    inventario,
    [
      `INSERT INTO usuarios (id, nome, email, senha_hash, papel, status, telefone) VALUES (1,2,3,4,5,6,7)`,
      `INSERT INTO pagamentos (id, valor_centavos) VALUES (1,2)`,
      `INSERT INTO mesas_de_bar (id) VALUES (1)`,
      `DELETE FROM usuarios WHERE id = 1`,
      `SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'`,
      `SELECT count(*) FROM assinaturas`,
    ].join('\n'),
  )
  assert.ok(problemas.some((p) => p.includes('usuarios.telefone')), JSON.stringify(problemas))
  assert.ok(problemas.some((p) => p.includes('pagamentos') && p.includes('omite NOT NULL')), JSON.stringify(problemas))
  assert.ok(problemas.some((p) => p.includes('mesas_de_bar')), JSON.stringify(problemas))
  assert.ok(!problemas.some((p) => p.includes('pg_indexes') || p.includes('assinaturas')), `catálogo e tabelas válidas não podem aparecer: ${JSON.stringify(problemas)}`)
})

test('o auditor percebe SQL com marcadores sem parâmetro correspondente', () => {
  const chamada = `await recusa('x', 'INSERT INTO usuarios (id, nome, email, senha_hash, papel, status) VALUES ($1,$2,$3,$4,$5,$6)', ['a', 'b', 'c', 'd', 'e'], '23505')`
  const problemas = auditarCenarioSql(inventario, chamada.repeat(11))
  assert.ok(problemas.some((p) => p.includes('6 marcadores e 5 parâmetros')), JSON.stringify(problemas))
})

test('interpretarIndice lê definição real do pg_indexes', () => {
  const parcial = interpretarIndice(
    'CREATE UNIQUE INDEX pagamentos_txid_unico ON public.pagamentos USING btree (txid) WHERE (txid IS NOT NULL)',
  )
  assert.equal(parcial.unico, true)
  assert.equal(parcial.tabela, 'pagamentos')
  assert.equal(parcial.nome, 'pagamentos_txid_unico')

  const composto = interpretarIndice('CREATE UNIQUE INDEX t_idx ON public.t USING btree (a, b DESC) WHERE (c IS NOT NULL)')
  assert.deepEqual(composto.colunas, ['a', 'b'], 'direção ASC/DESC não é coluna')
  assert.equal(composto.parcial, true)
  assert.equal(composto.predicate, '(c IS NOT NULL)')
  assert.equal(composto.nome, 't_idx')

  const operador = interpretarIndice('CREATE INDEX t_ops ON public.t USING gin (conteudo jsonb_path_ops)')
  assert.deepEqual(operador.colunas, ['conteudo'], 'operador de índice não é coluna')
  assert.equal(operador.parcial, false)
  assert.equal(operador.unico, false)
  assert.equal(operador.tabela, 't')

  const simples = interpretarIndice('CREATE INDEX sessoes_usuario_id_idx ON public.sessoes USING btree (usuario_id)')
  assert.deepEqual(simples, {
    nome: 'sessoes_usuario_id_idx',
    tabela: 'sessoes',
    colunas: ['usuario_id'],
    unico: false,
    parcial: false,
    predicate: '',
  })
})

test('interpretarIndice cobre os índices que as migrations realmente criam', () => {
  // O texto do catálogo é o que chega do servidor; se algum formato aqui não for parseado, a
  // comparação de índices do cenário de PostgreSQL passaria a comparar listas vazias.
  for (const i of inventario.detalhes.indices) {
    const indexdef = `CREATE ${i.unico ? 'UNIQUE ' : ''}INDEX ${i.nome} ON public.${i.tabela} USING btree (${i.colunas.join(', ')})${i.parcial ? ' WHERE (id IS NOT NULL)' : ''}`
    const lido = interpretarIndice(indexdef)
    assert.equal(lido.nome, i.nome, indexdef)
    assert.equal(lido.tabela, i.tabela, indexdef)
    assert.deepEqual(lido.colunas, i.colunas, indexdef)
    assert.equal(lido.unico, i.unico, indexdef)
    assert.equal(lido.parcial, Boolean(i.parcial), indexdef)
  }
})

test('acaoAoApagar cobre todos os códigos de pg_constraint', () => {
  assert.deepEqual(
    {
      a: acaoAoApagar('a'),
      r: acaoAoApagar('r'),
      c: acaoAoApagar('c'),
      n: acaoAoApagar('n'),
      d: acaoAoApagar('d'),
    },
    { a: 'NO ACTION', r: 'RESTRICT', c: 'CASCADE', n: 'SET NULL', d: 'SET DEFAULT' },
  )
  assert.equal(acaoAoApagar('z'), '?', 'código desconhecido não pode virar texto vazio')
})
