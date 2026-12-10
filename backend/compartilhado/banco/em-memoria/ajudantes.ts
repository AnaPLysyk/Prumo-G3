import type { EstadoEmMemoria } from './estado.js'

export function acharPortfolio(armazem: EstadoEmMemoria, usuarioId: string, endereco?: string) {
  return [...armazem.portfolios.values()].find(
    (item) => item.usuarioId === usuarioId && (!endereco || item.endereco === endereco),
  )
}

export function apagarContatosDoPortfolio(armazem: EstadoEmMemoria, portfolioId: string) {
  for (const [id, contato] of armazem.contatos) if (contato.portfolioId === portfolioId) armazem.contatos.delete(id)
}

export function apagarSolicitacoesDoPortfolio(armazem: EstadoEmMemoria, portfolioId: string) {
  for (const [id, solicitacao] of armazem.solicitacoesServico) if (solicitacao.portfolioId === portfolioId) armazem.solicitacoesServico.delete(id)
}

export function apagarAutorizacoesDoPortfolio(armazem: EstadoEmMemoria, portfolioId: string) {
  for (const [id, autorizacao] of armazem.autorizacoesEdicao) if (autorizacao.portfolioId === portfolioId) armazem.autorizacoesEdicao.delete(id)
}

export function apagarAliasesDoPortfolio(armazem: EstadoEmMemoria, portfolioId: string) {
  for (const [endereco, alias] of armazem.aliasesEndereco) if (alias.portfolioId === portfolioId) armazem.aliasesEndereco.delete(endereco)
}

// Endereço antigo (alias) resolve para o site atual, desde que ele continue publicado.
export function portfolioDoAlias(armazem: EstadoEmMemoria, endereco: string) {
  const alias = armazem.aliasesEndereco.get(endereco)
  if (!alias) return undefined
  const portfolio = armazem.portfolios.get(alias.portfolioId)
  return portfolio?.publicado && portfolio.conteudoPublicado ? portfolio : undefined
}
