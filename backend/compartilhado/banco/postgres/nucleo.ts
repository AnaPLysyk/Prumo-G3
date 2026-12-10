import { Pool } from 'pg'
import type { SaudeDoBanco } from '../contrato-do-repositorio.js'

// Núcleo: saúde e encerramento da persistência.
export function nucleoPostgres(pool: Pool) {
  return {
  async verificarSaude(): Promise<SaudeDoBanco> {
      const inicio = Date.now()
      try {
        await Promise.race([
          pool.query('SELECT 1'),
          new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error('O banco não respondeu em 3 segundos.')), 3_000).unref()),
        ])
        return { tipo: 'postgres', ok: true, latenciaMs: Date.now() - inicio }
      } catch (erro) {
        // Só a mensagem curta: nada de string de conexão nem credencial.
        return { tipo: 'postgres', ok: false, latenciaMs: Date.now() - inicio, erro: erro instanceof Error ? erro.message.slice(0, 120) : 'Falha desconhecida.' }
      }
    },
  
  async fechar() {
      await pool.end()
    },
  }
}
