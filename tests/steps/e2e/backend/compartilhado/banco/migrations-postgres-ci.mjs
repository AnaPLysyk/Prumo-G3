// Aplicação real das migrations num PostgreSQL descartável do GitHub Actions, com o catálogo
// comparado ao inventário estático (npm run db:inventario) e as constraints provadas em inserções
// de verdade. Existe porque os testes unitários correm sobre o repositório em memória: até aqui
// nenhuma execução cruzava o schema com um servidor real.
//
// Roda somente com CI=true e numa URL local de banco de teste (migrations_ci). Fora disso o arquivo
// se recusa a executar — ele apaga o schema onde roda.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { acaoAoApagar, compararComInventario, interpretarIndice } from './contrato-migrations.mjs'

assert.equal(process.env.CI, 'true', 'migrations-postgres-ci exige o serviço PostgreSQL descartável do GitHub Actions.')
const url = new URL(process.env.QA_MIGRATIONS_DATABASE_URL ?? '')
assert.equal(url.hostname, '127.0.0.1', 'O banco de migração precisa ser local ao runner.')
assert.equal(url.pathname, '/migrations_ci', 'Só o banco migrations_ci pode ser recriado por este cenário.')

// Caminhos relativos ao arquivo, não ao cwd: o job roda da raiz, mas a asserção não pode depender disso.
const raiz = fileURLToPath(new URL('../../../../../../', import.meta.url))
const runner = fileURLToPath(new URL('../../../../../../backend/compartilhado/banco/migracoes/executar.ts', import.meta.url))
const rodaRunner = (args = []) =>
  execFileSync(process.execPath, ['--import', 'tsx', runner, ...args], {
    cwd: raiz,
    // O runner prefere DATABASE_URL_UNPOOLED: fixar os dois evita que uma variável do job aponte a
    // aplicação de migrations para outro banco que não o descartável verificado acima.
    env: { ...process.env, DATABASE_URL: url.href, DATABASE_URL_UNPOOLED: url.href },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

const inventario = JSON.parse(readFileSync(fileURLToPath(new URL('../../../../../../docs/gerados/inventario-banco.json', import.meta.url)), 'utf8'))
const client = new pg.Client({ connectionString: url.href })
const recusas = []
const aceitas = []

// Executa uma escrita que DEVE falhar e confere o SQLSTATE. Sem isso, "a constraint existe" é só texto.
async function recusa(rotulo, sql, parametros, codigoEsperado) {
  try {
    await client.query(sql, parametros)
    assert.fail(`${rotulo}: o PostgreSQL aceitou a escrita que a constraint deveria recusar (${codigoEsperado}).`)
  } catch (erro) {
    assert.equal(erro.code, codigoEsperado, `${rotulo}: esperado SQLSTATE ${codigoEsperado}, veio ${erro.code} (${erro.message})`)
    recusas.push(`${rotulo} -> ${erro.code}`)
  }
}

async function aceita(rotulo, sql, parametros) {
  try {
    await client.query(sql, parametros)
    aceitas.push(rotulo)
  } catch (erro) {
    assert.fail(`${rotulo}: a escrita deveria ser aceita mas falhou (${erro.code} ${erro.message})`)
  }
}

async function catalogoReal() {
  const tabelas = {}
  const colunas = await client.query(
    `SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name <> 'migracoes_aplicadas'`,
  )
  for (const linha of colunas.rows) {
    tabelas[linha.table_name] ??= { colunas: [], primarias: [], estrangeiras: [], unicas: [], checks: 0 }
    tabelas[linha.table_name].colunas.push(linha.column_name)
  }
  const restricoes = await client.query(`
    SELECT c.contype, c.conname, rel.relname AS tabela, c.confdeltype,
           (SELECT string_agg(a.attname, ',' ORDER BY o.ord) FROM unnest(c.conkey) WITH ORDINALITY o(attnum, ord)
              JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = o.attnum) AS colunas,
           frel.relname AS referencia_tabela,
           (SELECT string_agg(a.attname, ',' ORDER BY o.ord) FROM unnest(c.confkey) WITH ORDINALITY o(attnum, ord)
              JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = o.attnum) AS referencia_colunas
      FROM pg_constraint c
      JOIN pg_class rel ON rel.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = rel.relnamespace
      LEFT JOIN pg_class frel ON frel.oid = c.confrelid
     WHERE n.nspname = 'public'`)
  const nomesDeConstraint = new Set()
  for (const l of restricoes.rows) {
    nomesDeConstraint.add(l.conname)
    const alvo = tabelas[l.tabela]
    if (!alvo) continue
    if (l.contype === 'p') alvo.primarias.push(...l.colunas.split(','))
    if (l.contype === 'u') alvo.unicas.push(`${l.conname}(${l.colunas.split(',')})`)
    if (l.contype === 'c') alvo.checks += 1
    if (l.contype === 'f') {
      const remota = l.referencia_colunas.split(',')[0]
      for (const coluna of l.colunas.split(',')) {
        alvo.estrangeiras.push(`${coluna}->${l.referencia_tabela}.${remota} ${acaoAoApagar(l.confdeltype)}`)
      }
    }
  }
  // Índice de constraint não é índice criado pelas migrations; o inventário não lista nenhum deles.
  const indices = await client.query(`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'`)
  const explicitos = indices.rows
    .filter((l) => !nomesDeConstraint.has(l.indexname) && !l.indexname.endsWith('_pkey'))
    .map((l) => interpretarIndice(l.indexdef))
  return { tabelas, indices: explicitos }
}

try {
  await client.connect()
  await client.query('DROP SCHEMA public CASCADE')
  await client.query('CREATE SCHEMA public')

  // ── 1. O modo --check é somente leitura ──────────────────────────────────
  let codigoCheck = 0
  let saidaCheck = ''
  try {
    saidaCheck = rodaRunner(['--check'])
  } catch (erro) {
    saidaCheck = erro.stdout ?? ''
    codigoCheck = erro.status ?? 1
  }
  assert.equal(codigoCheck, 1, '--check em banco vazio deve sinalizar migrações pendentes com código 1.')
  assert.match(saidaCheck, new RegExp(`DB_CHECK_RESUMO \\| aplicadas=0 \\| pendentes=${inventario.migrations}`))
  const controle = await client.query(`SELECT to_regclass('public.migracoes_aplicadas') AS tabela`)
  assert.equal(controle.rows[0].tabela, null, '--check não pode criar migracoes_aplicadas.')

  // ── 2. Aplicar, repetir e conferir o registro ────────────────────────────
  const primeira = rodaRunner()
  assert.equal((primeira.match(/MIGRATION_OK \|/g) ?? []).length, inventario.migrations, 'A primeira aplicação deve gravar todas as migrations.')
  const segunda = rodaRunner()
  assert.equal((segunda.match(/MIGRATION_OK \|/g) ?? []).length, 0, 'Rodar de novo não pode reexecutar nenhuma migration.')
  assert.equal((segunda.match(/MIGRATION_JA_APLICADA \|/g) ?? []).length, inventario.migrations)
  assert.match(rodaRunner(['--check']), new RegExp(`DB_CHECK_RESUMO \\| aplicadas=${inventario.migrations} \\| pendentes=0`))

  // ── 3. Catálogo real == inventário estático ──────────────────────────────
  const catalogo = await catalogoReal()
  const divergencias = compararComInventario(inventario, catalogo)
  assert.deepEqual(divergencias, [], 'O inventário estático e o catálogo do PostgreSQL precisam concordar.')
  // migracoes_aplicadas fica de fora das duas contagens: existe só no banco, criado pelo runner.
  assert.equal(Object.keys(catalogo.tabelas).length, inventario.medido.tabelas, 'Toda tabela criada pelas migrations deve aparecer no catálogo.')

  // ── 4. As constraints fecham no servidor ─────────────────────────────────
  const u1 = 'a1000000-0000-4000-8000-000000000001'
  const adm = 'a1000000-0000-4000-8000-000000000003'
  const p1 = 'b1000000-0000-4000-8000-000000000001'
  const usuario = 'c1000000-0000-4000-8000-000000000001'
  const insereUsuario = (id, email, papel = 'usuario') =>
    client.query('INSERT INTO usuarios (id, nome, email, senha_hash, papel, status) VALUES ($1,$2,$3,$4,$5,$6)', [id, 'QA', email, 'hash', papel, 'ativo'])
  await insereUsuario(u1, 'una@qa.test')
  await insereUsuario(adm, 'adm@qa.test', 'administradora')
  await client.query('INSERT INTO portfolios (id, usuario_id, endereco, conteudo) VALUES ($1,$2,$3,$4)', [p1, u1, 'qa-site', '{"p":1}'])
  await client.query('INSERT INTO sessoes (id, usuario_id, token_hash, expiracao) VALUES ($1,$2,$3,NOW() + interval \'1 hour\')', [usuario, u1, 'hash-qa'])

  await recusa('e-mail duplicado', 'INSERT INTO usuarios (id, nome, email, senha_hash, papel, status) VALUES ($1,$2,$3,$4,$5,$6)', ['a1000000-0000-4000-8000-000000000009', 'QA', 'una@qa.test', 'hash', 'usuario', 'ativo'], '23505')
  await recusa('e-mail com maiúscula', 'INSERT INTO usuarios (id, nome, email, senha_hash, papel, status) VALUES ($1,$2,$3,$4,$5,$6)', ['a1000000-0000-4000-8000-000000000010', 'QA', 'Una@qa.test', 'hash', 'usuario', 'ativo'], '23514')
  await recusa('papel fora do conjunto', 'INSERT INTO usuarios (id, nome, email, senha_hash, papel, status) VALUES ($1,$2,$3,$4,$5,$6)', ['a1000000-0000-4000-8000-000000000011', 'QA', 'x@qa.test', 'hash', 'superuser', 'ativo'], '23514')
  await recusa('status fora do conjunto', 'INSERT INTO usuarios (id, nome, email, senha_hash, papel, status) VALUES ($1,$2,$3,$4,$5,$6)', ['a1000000-0000-4000-8000-000000000012', 'QA', 'y@qa.test', 'hash', 'usuario', 'suspenso'], '23514')
  await recusa('revisão zero', 'INSERT INTO portfolios (id, usuario_id, endereco, conteudo, revisao) VALUES ($1,$2,$3,$4,$5)', ['b1000000-0000-4000-8000-000000000002', u1, 'qa-2', '{}', 0], '23514')
  await recusa('endereço em uso', 'INSERT INTO portfolios (id, usuario_id, endereco, conteudo) VALUES ($1,$2,$3,$4)', ['b1000000-0000-4000-8000-000000000003', u1, 'qa-site', '{}'], '23505')
  await recusa('site de conta inexistente', 'INSERT INTO portfolios (id, usuario_id, endereco, conteudo) VALUES ($1,$2,$3,$4)', ['b1000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-0000000000ff', 'qa-4', '{}'], '23503')
  await recusa('sessão de conta inexistente', 'INSERT INTO sessoes (id, usuario_id, token_hash, expiracao) VALUES ($1,$2,$3,NOW())', ['c1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-0000000000ff', 'hash'], '23503')
  await recusa('segunda linha de configuração do Pix', 'INSERT INTO configuracao_pix (id) VALUES (TRUE)', [], '23505')
  await recusa('configuração do Pix com id FALSE', 'INSERT INTO configuracao_pix (id) VALUES (FALSE)', [], '23514')

  await client.query('INSERT INTO cortesias (id, usuario_id, limite_sites_publicados, justificativa) VALUES ($1,$2,1,$3)', ['d1000000-0000-4000-8000-000000000001', u1, 'primeira'])
  await recusa('segunda cortesia ativa na conta', 'INSERT INTO cortesias (id, usuario_id, limite_sites_publicados, justificativa) VALUES ($1,$2,1,$3)', ['d1000000-0000-4000-8000-000000000002', u1, 'segunda'], '23505')
  await client.query('UPDATE cortesias SET revogada_em = NOW() WHERE id = $1', ['d1000000-0000-4000-8000-000000000001'])
  await aceita('cortesia nova depois de revogar a ativa', 'INSERT INTO cortesias (id, usuario_id, limite_sites_publicados, justificativa) VALUES ($1,$2,1,$3)', ['d1000000-0000-4000-8000-000000000003', u1, 'terceira'])

  await client.query('INSERT INTO notificacoes_vencimento (usuario_id, marco) VALUES ($1,$2)', [u1, '7'])
  await recusa('mesmo aviso de vencimento repetido', 'INSERT INTO notificacoes_vencimento (usuario_id, marco) VALUES ($1,$2)', [u1, '7'], '23505')
  await aceita('aviso em outro marco', 'INSERT INTO notificacoes_vencimento (usuario_id, marco) VALUES ($1,$2)', [u1, '3'])

  await client.query("INSERT INTO solicitacoes_servico (id, usuario_id, portfolio_id, endereco, tipo, descricao) VALUES ($1,$2,$3,$4,'design','um')", ['e1000000-0000-4000-8000-000000000001', u1, p1, 'qa-site'])
  await recusa('dois pedidos de design abertos no site', "INSERT INTO solicitacoes_servico (id, usuario_id, portfolio_id, endereco, tipo, descricao) VALUES ($1,$2,$3,$4,'design','dois')", ['e1000000-0000-4000-8000-000000000002', u1, p1, 'qa-site'], '23505')
  await aceita('pedido de manutenção junto com design aberto', "INSERT INTO solicitacoes_servico (id, usuario_id, portfolio_id, endereco, tipo, descricao) VALUES ($1,$2,$3,$4,'manutencao','tres')", ['e1000000-0000-4000-8000-000000000003', u1, p1, 'qa-site'])

  await client.query("INSERT INTO assinaturas (id, usuario_id, plano_id, valor_centavos, limite_sites_publicados, periodicidade, status) VALUES ($1,$2,$3,1990,1,'mensal','ativa')", ['f1000000-0000-4000-8000-000000000001', u1, 'essencial'])
  // Outra conta: a de u1 já tem assinatura e a unicidade (23505) dispararia antes da chave estrangeira.
  await recusa('assinatura de plano inexistente', "INSERT INTO assinaturas (id, usuario_id, plano_id, valor_centavos, limite_sites_publicados, periodicidade, status) VALUES ($1,$2,$3,1990,1,'mensal','ativa')", ['f1000000-0000-4000-8000-000000000002', adm, 'plano-que-nao-existe'], '23503')
  await recusa('cobrança com valor zero', "INSERT INTO pagamentos (id, assinatura_id, usuario_id, valor_centavos, status) VALUES ($1,$2,$3,0,'pendente')", ['0a100000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', u1], '23514')
  await client.query("INSERT INTO pagamentos (id, assinatura_id, usuario_id, valor_centavos, status, referencia_bancaria) VALUES ($1,$2,$3,1990,'pago','ref-qa')", ['0a100000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000001', u1])
  await recusa('referência bancária repetida', "INSERT INTO pagamentos (id, assinatura_id, usuario_id, valor_centavos, status, referencia_bancaria) VALUES ($1,$2,$3,1990,'pago','ref-qa')", ['0a100000-0000-4000-8000-000000000003', 'f1000000-0000-4000-8000-000000000001', u1], '23505')
  await aceita('referência bancária nula mais de uma vez', "INSERT INTO pagamentos (id, assinatura_id, usuario_id, valor_centavos, status) VALUES ($1,$2,$3,1990,'pago')", ['0a100000-0000-4000-8000-000000000004', 'f1000000-0000-4000-8000-000000000001', u1])
  await aceita('segunda cobrança sem referência (índice parcial, não UNIQUE simples)', "INSERT INTO pagamentos (id, assinatura_id, usuario_id, valor_centavos, status) VALUES ($1,$2,$3,1990,'pendente')", ['0a100000-0000-4000-8000-000000000008', 'f1000000-0000-4000-8000-000000000001', u1])
  await client.query("INSERT INTO pagamentos (id, assinatura_id, usuario_id, valor_centavos, status, confirmado_por) VALUES ($1,$2,$3,1990,'pago',$4)", ['0a100000-0000-4000-8000-000000000007', 'f1000000-0000-4000-8000-000000000001', u1, adm])
  // Dívida medida pelo inventário: pagamentos.plano_id é VARCHAR(40) e planos.id é VARCHAR(30).
  // Passa no comprimento e morre na foreign key — a coluna larga não protege nada.
  await recusa('plano_id de 34 caracteres', "INSERT INTO pagamentos (id, assinatura_id, usuario_id, valor_centavos, status, plano_id) VALUES ($1,$2,$3,1990,'pago',$4)", ['0a100000-0000-4000-8000-000000000005', 'f1000000-0000-4000-8000-000000000001', u1, 'p'.repeat(34)], '23503')
  // Pagamento registra cupom que nunca existiu: cupom_codigo não tem FOREIGN KEY (dívida registrada
  // em docs/gerados/inventario-banco.json). Aceitar aqui é o defeito, não a proteção.
  await aceita('pagamento com cupom inexistente (falta FK em cupom_codigo)', "INSERT INTO pagamentos (id, assinatura_id, usuario_id, valor_centavos, status, cupom_codigo) VALUES ($1,$2,$3,1990,'pago',$4)", ['0a100000-0000-4000-8000-000000000006', 'f1000000-0000-4000-8000-000000000001', u1, 'CUPOM-NAO-EXISTE'])
  const cupomFantasma = await client.query('SELECT cupom_codigo FROM pagamentos WHERE id = $1', ['0a100000-0000-4000-8000-000000000006'])
  assert.equal(cupomFantasma.rows[0].cupom_codigo, 'CUPOM-NAO-EXISTE')

  await recusa('permanência sem duração', "INSERT INTO eventos_desempenho_site (portfolio_id, id, visita, tipo, rotulo, origem) VALUES ($1,$2,$3,'permanencia','r','Direto')", [p1, '1a000000-0000-4000-8000-000000000001', '2a000000-0000-4000-8000-000000000001'], '23514')
  await recusa('acesso com duração', "INSERT INTO eventos_desempenho_site (portfolio_id, id, visita, tipo, rotulo, origem, duracao_ms) VALUES ($1,$2,$3,'acesso','r','Direto',10)", [p1, '1a000000-0000-4000-8000-000000000002', '2a000000-0000-4000-8000-000000000002'], '23514')
  await aceita('observação de vídeo com duração', "INSERT INTO eventos_desempenho_site (portfolio_id, id, visita, tipo, rotulo, origem, duracao_ms, acao) VALUES ($1,$2,$3,'observacao','r','Direto',100,'video_tempo')", [p1, '1a000000-0000-4000-8000-000000000003', '2a000000-0000-4000-8000-000000000003'])
  await recusa('agenda com dados fora de objeto', "INSERT INTO agendas_atendimento (portfolio_id, dados) VALUES ($1,'[]'::jsonb)", [p1], '23514')
  await aceita('agenda do site', 'INSERT INTO agendas_atendimento (portfolio_id) VALUES ($1)', [p1])

  // ── 5. Cascata e anulação ────────────────────────────────────────────────
  await client.query('DELETE FROM usuarios WHERE id = $1', [adm])
  const confirmacao = await client.query('SELECT confirmado_por FROM pagamentos WHERE id = $1', ['0a100000-0000-4000-8000-000000000007'])
  assert.equal(confirmacao.rows[0].confirmado_por, null, 'ON DELETE SET NULL não anulou pagamentos.confirmado_por.')
  await client.query('DELETE FROM usuarios WHERE id = $1', [u1])
  for (const [rotulo, sql, parametro] of [
    ['portfolios', 'SELECT 1 FROM portfolios WHERE id = $1', p1],
    ['agendas_atendimento', 'SELECT 1 FROM agendas_atendimento WHERE portfolio_id = $1', p1],
    ['sessoes', 'SELECT 1 FROM sessoes WHERE id = $1', usuario],
    ['assinaturas', 'SELECT 1 FROM assinaturas WHERE usuario_id = $1', u1],
    ['cortesias', 'SELECT 1 FROM cortesias WHERE usuario_id = $1', u1],
  ]) {
    const sobra = await client.query(sql, [parametro])
    assert.equal(sobra.rowCount, 0, `ON DELETE CASCADE manteve linha em ${rotulo}.`)
  }

  console.log(`MIGRATIONS_POSTGRES_OK | aplicadas=${inventario.migrations} | tabelas=${inventario.medido.tabelas} | recusas=${recusas.length} | aceitações=${aceitas.length}`)
  console.log(recusas.map((r) => `  recusa  ${r}`).join('\n'))
} finally {
  await client.end()
}
