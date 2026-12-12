import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { instalarMetodos } from '../apoio-do-repositorio.js'
import { Pool } from 'pg'
import { AgendaPostgres } from '../../../sites-gerados/agendamento/repositorio.js'
import { midiasPostgres } from './midias.js'
import { atividadeDosSitesPostgres } from './atividade-dos-sites.js'
import { contasPostgres } from './contas.js'
import { sitesPostgres } from './sites.js'
import { acessoPostgres } from './acesso.js'
import { comercialPostgres } from './comercial.js'
import { servicosPostgres } from './servicos.js'
import { nucleoPostgres } from './nucleo.js'

export interface RepositorioPlataformaPostgres extends RepositorioPlataforma {}

// Cada domínio mora no seu arquivo e todos usam o mesmo pool de conexões.
export class RepositorioPlataformaPostgres {
  readonly agendaAtendimentos: AgendaPostgres
  constructor(databaseUrl: string) {
    // Limites de tempo: sem eles, um Neon lento ou fora do ar seguraria as requisições para sempre.
    // 8 s de conexão cobre o despertar do Neon; 15 s por comando evita consulta presa.
    const pool = new Pool({
      connectionString: databaseUrl,
      max: 5,
      connectionTimeoutMillis: 8_000,
      idleTimeoutMillis: 30_000,
      statement_timeout: 15_000,
    })
    this.agendaAtendimentos = new AgendaPostgres(pool)
    // O Neon fecha conexões ociosas ao suspender; sem este handler o Node derruba o processo.
    pool.on('error', (erro) => console.error('Conexão ociosa com o PostgreSQL encerrada:', erro.message))
  
    instalarMetodos(this, {
      ...atividadeDosSitesPostgres(pool, this),
      ...midiasPostgres(pool),
      ...contasPostgres(pool, this),
      ...sitesPostgres(pool, this),
      ...acessoPostgres(pool, this),
      ...comercialPostgres(pool, this),
      ...servicosPostgres(pool, this),
      ...nucleoPostgres(pool),
    } satisfies RepositorioPlataforma)
  }
}
