import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Pool } from 'pg'

const databaseUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error('Defina DATABASE_URL_UNPOOLED ou DATABASE_URL para executar as migrations.')
}

const pasta = fileURLToPath(new URL('./', import.meta.url))
const pool = new Pool({ connectionString: databaseUrl, max: 1 })

// `npm run db:migrate:check` é somente leitura: serve para confirmar em qual banco a aplicação está
// apontando e o que ainda falta aplicar, sem criar a tabela de controle nem tocar em dado nenhum.
const modoConsulta = process.argv.includes('--check')

try {
  if (modoConsulta) {
    const contexto = await pool.query(
      `SELECT current_database() AS banco, version() AS versao,
              to_regclass('public.migracoes_aplicadas') IS NOT NULL AS controlada`,
    )
    const { banco, versao, controlada } = contexto.rows[0] as { banco: string; versao: string; controlada: boolean }
    const aplicadas = controlada
      ? new Set<string>((await pool.query('SELECT nome FROM migracoes_aplicadas')).rows.map((linha) => linha.nome))
      : new Set<string>()
    const arquivos = (await readdir(pasta)).filter((nome) => nome.endsWith('.sql')).sort()
    const pendentes = arquivos.filter((nome) => !aplicadas.has(nome))
    for (const nome of arquivos) console.log(`${aplicadas.has(nome) ? 'MIGRATION_APLICADA' : 'MIGRATION_PENDENTE'} | ${nome}`)
    console.log(`AMBIENTE | banco=${banco} | ${versao.split(' ').slice(0, 2).join(' ')} | controle=${controlada ? 'migracoes_aplicadas' : 'ausente'}`)
    console.log(`DB_CHECK_RESUMO | aplicadas=${aplicadas.size} | pendentes=${pendentes.length}`)
    if (pendentes.length) process.exitCode = 1
    await pool.end()
    process.exit(process.exitCode ?? 0)
  }

  await pool.query(`CREATE TABLE IF NOT EXISTS migracoes_aplicadas (
    nome TEXT PRIMARY KEY,
    aplicada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`)

  const jaAplicadas = new Set(
    (await pool.query('SELECT nome FROM migracoes_aplicadas')).rows.map((linha) => linha.nome),
  )
  // Ordem pelo nome: 001-..., 002-... Cada arquivo roda uma vez, dentro de uma transação.
  const arquivos = (await readdir(pasta)).filter((nome) => nome.endsWith('.sql')).sort()

  for (const arquivo of arquivos) {
    if (jaAplicadas.has(arquivo)) {
      console.log(`MIGRATION_JA_APLICADA | ${arquivo}`)
      continue
    }
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(await readFile(pasta + arquivo, 'utf8'))
      await client.query('INSERT INTO migracoes_aplicadas (nome) VALUES ($1)', [arquivo])
      await client.query('COMMIT')
      console.log(`MIGRATION_OK | ${arquivo}`)
    } catch (erro) {
      await client.query('ROLLBACK')
      throw erro
    } finally {
      client.release()
    }
  }
} finally {
  await pool.end()
}
