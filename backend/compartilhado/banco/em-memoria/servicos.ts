import type { SolicitacaoServico, AutorizacaoEdicao } from '../../contratos.js'
import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { copiar } from '../apoio-do-repositorio.js'
import type { EstadoEmMemoria } from './estado.js'

// Serviços: solicitações de serviço e autorizações de edição.
export function servicosEmMemoria(armazem: EstadoEmMemoria, repo: RepositorioPlataforma) {
  return {
  async criarSolicitacaoServico(solicitacao: SolicitacaoServico, limiteAbertas?: number) {
      const aberta = (item: SolicitacaoServico) => item.status === 'solicitado' || item.status === 'em_andamento'
      if (solicitacao.tipo === 'design') {
        const jaAberta = [...armazem.solicitacoesServico.values()].some((item) => item.portfolioId === solicitacao.portfolioId && item.tipo === 'design' && aberta(item))
        if (jaAberta) throw new Error('SOLICITACAO_ABERTA')
      }
      if (limiteAbertas !== undefined) {
        const abertas = [...armazem.solicitacoesServico.values()].filter((item) => item.usuarioId === solicitacao.usuarioId && item.tipo === solicitacao.tipo && aberta(item)).length
        if (abertas >= limiteAbertas) throw new Error('LIMITE_DE_SOLICITACOES')
      }
      armazem.solicitacoesServico.set(solicitacao.id, copiar(solicitacao))
    },
  
  async buscarSolicitacaoServico(id: string) {
      const solicitacao = armazem.solicitacoesServico.get(id)
      return solicitacao ? copiar(solicitacao) : undefined
    },
  
  async listarSolicitacoesServico(usuarioId?: string) {
      return [...armazem.solicitacoesServico.values()]
        .filter((solicitacao) => !usuarioId || solicitacao.usuarioId === usuarioId)
        .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
        .map(copiar)
    },
  
  async salvarSolicitacaoServico(solicitacao: SolicitacaoServico) {
      armazem.solicitacoesServico.set(solicitacao.id, copiar(solicitacao))
    },
  
  async criarAutorizacaoEdicao(autorizacao: AutorizacaoEdicao, agora: string) {
      const existente = [...armazem.autorizacoesEdicao.values()].find((item) => item.portfolioId === autorizacao.portfolioId && !item.revogadaEm)
      if (existente) {
        if (existente.prazoEm > agora) throw new Error('AUTORIZACAO_JA_ATIVA')
        // Vencida: a nova concessão encerra a anterior no mesmo ato, sem deixar duas "ativas".
        armazem.autorizacoesEdicao.set(existente.id, { ...existente, revogadaEm: agora, revogadaPor: autorizacao.concedidaPor })
      }
      armazem.autorizacoesEdicao.set(autorizacao.id, copiar(autorizacao))
    },
  
  async buscarAutorizacaoEdicao(id: string) {
      const autorizacao = armazem.autorizacoesEdicao.get(id)
      return autorizacao ? copiar(autorizacao) : undefined
    },
  
  async buscarAutorizacaoEdicaoAtiva(portfolioId: string, agora: string) {
      const ativa = [...armazem.autorizacoesEdicao.values()]
        .filter((item) => item.portfolioId === portfolioId && !item.revogadaEm && item.prazoEm > agora)
        .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))[0]
      return ativa ? copiar(ativa) : undefined
    },
  
  async listarAutorizacoesEdicao(usuarioId?: string) {
      return [...armazem.autorizacoesEdicao.values()]
        .filter((autorizacao) => !usuarioId || autorizacao.usuarioId === usuarioId)
        .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
        .map(copiar)
    },
  
  async salvarAutorizacaoEdicao(autorizacao: AutorizacaoEdicao) {
      armazem.autorizacoesEdicao.set(autorizacao.id, copiar(autorizacao))
    },
  }
}
