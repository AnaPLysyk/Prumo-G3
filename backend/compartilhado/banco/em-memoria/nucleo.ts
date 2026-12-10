import type { SaudeDoBanco, RepositorioPlataforma } from '../contrato-do-repositorio.js'
import type { EstadoEmMemoria } from './estado.js'

// Núcleo: saúde e encerramento da persistência.
export function nucleoEmMemoria(armazem: EstadoEmMemoria, repo: RepositorioPlataforma) {
  return {
  async verificarSaude(): Promise<SaudeDoBanco> {
      return { tipo: 'memoria', ok: true, latenciaMs: 0 }
    },
  
  async fechar() {},
  }
}
