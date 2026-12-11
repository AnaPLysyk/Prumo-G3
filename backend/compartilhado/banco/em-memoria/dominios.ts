import type { DominioPersonalizado } from '../../../sites-gerados/publicacao/dominios/tipos-de-dominio.js'
import type { EstadoEmMemoria } from './estado.js'
import { copiar } from '../apoio-do-repositorio.js'

// Domínios personalizados: CRUD, contagem e resolução por nome.
export function dominiosEmMemoria(armazem: EstadoEmMemoria) {
  return {
    async criarDominioPersonalizado(dominio: DominioPersonalizado) {
      armazem.dominiosPersonalizados.set(dominio.id, copiar(dominio))
    },

    async buscarDominioPersonalizado(id: string) {
      const dominio = armazem.dominiosPersonalizados.get(id)
      return dominio ? copiar(dominio) : undefined
    },

    async buscarDominioPorNome(nome: string) {
      const dominio = [...armazem.dominiosPersonalizados.values()].find(d => d.nome === nome)
      return dominio ? copiar(dominio) : undefined
    },

    async buscarPortfolioPorDominio(nomeDominio: string) {
      const dominio = [...armazem.dominiosPersonalizados.values()].find(
        d => d.nome === nomeDominio && d.statusVerificacao === 'verificado'
      )
      if (!dominio) return undefined
      const portfolio = armazem.portfolios.get(dominio.portfolioId)
      return portfolio ? copiar(portfolio) : undefined
    },

    async listarDominiosDoPortfolio(portfolioId: string) {
      return [...armazem.dominiosPersonalizados.values()]
        .filter(d => d.portfolioId === portfolioId)
        .map(copiar)
    },

    async listarDominiosDoUsuario(usuarioId: string) {
      const portfoliosDoUsuario = [...armazem.portfolios.values()]
        .filter(p => p.usuarioId === usuarioId)
        .map(p => p.id)
      return [...armazem.dominiosPersonalizados.values()]
        .filter(d => portfoliosDoUsuario.includes(d.portfolioId))
        .map(copiar)
    },

    async listarTodosDominios() {
      return [...armazem.dominiosPersonalizados.values()].map(copiar)
    },

    async atualizarDominioPersonalizado(
      id: string,
      atualizacoes: Partial<Pick<DominioPersonalizado, 'statusVerificacao' | 'statusCertificado' | 'idProvedor' | 'ehPrincipal' | 'redirecionaPara' | 'ultimaFalha' | 'atualizadoEm'>>
    ) {
      const dominio = armazem.dominiosPersonalizados.get(id)
      if (!dominio) return undefined
      const atualizado = { ...dominio, ...atualizacoes }
      armazem.dominiosPersonalizados.set(id, atualizado)
      return copiar(atualizado)
    },

    async removerDominioPersonalizado(id: string) {
      return armazem.dominiosPersonalizados.delete(id)
    },

    async contarDominiosDoUsuario(usuarioId: string) {
      const portfoliosDoUsuario = [...armazem.portfolios.values()]
        .filter(p => p.usuarioId === usuarioId)
        .map(p => p.id)
      return [...armazem.dominiosPersonalizados.values()]
        .filter(d => portfoliosDoUsuario.includes(d.portfolioId))
        .length
    },

    async contarDominiosDoPortfolio(portfolioId: string) {
      return [...armazem.dominiosPersonalizados.values()]
        .filter(d => d.portfolioId === portfolioId)
        .length
    },

    async definirDominioPrincipal(portfolioId: string, dominioId: string) {
      // Desativa o principal atual do portfolio
      for (const [id, dominio] of armazem.dominiosPersonalizados) {
        if (dominio.portfolioId === portfolioId && dominio.ehPrincipal) {
          armazem.dominiosPersonalizados.set(id, { ...dominio, ehPrincipal: false, atualizadoEm: new Date().toISOString() })
        }
      }
      // Ativa o novo principal
      const dominio = armazem.dominiosPersonalizados.get(dominioId)
      if (dominio && dominio.portfolioId === portfolioId) {
        armazem.dominiosPersonalizados.set(dominioId, { ...dominio, ehPrincipal: true, atualizadoEm: new Date().toISOString() })
      }
    },
  }
}
