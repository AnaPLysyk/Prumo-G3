import type { PapelUsuario, PortfolioUsuario, EstadoOAuthGoogle, StatusUsuario, TicketLoginGoogle, Usuario } from '../../contratos.js'
import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { copiar } from '../apoio-do-repositorio.js'
import type { EstadoEmMemoria } from './estado.js'
import { apagarContatosDoPortfolio, apagarSolicitacoesDoPortfolio, apagarAutorizacoesDoPortfolio, apagarAliasesDoPortfolio } from './ajudantes.js'

// Contas: usuários, login com Google e verificação em duas etapas (MFA).
export function contasEmMemoria(armazem: EstadoEmMemoria, repo: RepositorioPlataforma) {
  return {
  async buscarUsuarioPorEmail(email: string) {
      const usuario = [...armazem.usuarios.values()].find((item) => item.email === email)
      return usuario ? copiar(usuario) : undefined
    },
  
  async buscarUsuarioPorId(id: string) {
      const usuario = armazem.usuarios.get(id)
      return usuario ? copiar(usuario) : undefined
    },
  
  async listarUsuarios() {
      return [...armazem.usuarios.values()].map(copiar)
    },
  
  async criarUsuarioComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario) {
      if (await repo.buscarUsuarioPorEmail(usuario.email)) throw new Error('EMAIL_EM_USO')
      if ([...armazem.portfolios.values()].some((item) => item.endereco === portfolio.endereco) || armazem.aliasesEndereco.has(portfolio.endereco)) {
        throw new Error('ENDERECO_EM_USO')
      }
      armazem.usuarios.set(usuario.id, copiar(usuario))
      armazem.portfolios.set(portfolio.id, copiar(portfolio))
      armazem.criadosEm.set(portfolio.id, new Date().toISOString())
    },
  
  async atualizarSenha(usuarioId: string, senhaHash: string) {
      const usuario = armazem.usuarios.get(usuarioId)
      if (!usuario) return
      armazem.usuarios.set(usuarioId, { ...usuario, senhaHash })
    },
  
  async atualizarNomeUsuario(usuarioId: string, nome: string) {
      const usuario = armazem.usuarios.get(usuarioId)
      if (usuario) armazem.usuarios.set(usuarioId, { ...usuario, nome })
    },
  
  async excluirUsuario(usuarioId: string) {
      armazem.usuarios.delete(usuarioId)
      for (const [chave, portfolio] of armazem.portfolios) {
        if (portfolio.usuarioId !== usuarioId) continue
        armazem.portfolios.delete(chave)
        apagarContatosDoPortfolio(armazem, portfolio.id)
      for(const [chave,e] of armazem.eventosSite)if(e.portfolioId===portfolio.id)armazem.eventosSite.delete(chave)
        apagarAliasesDoPortfolio(armazem, portfolio.id)
        apagarSolicitacoesDoPortfolio(armazem, portfolio.id)
        apagarAutorizacoesDoPortfolio(armazem, portfolio.id)
      }
      for (const [chave, sessao] of armazem.sessoes) if (sessao.usuarioId === usuarioId) armazem.sessoes.delete(chave)
      for (const [chave, identidade] of armazem.identidadesGoogle) if (identidade.usuarioId === usuarioId) armazem.identidadesGoogle.delete(chave)
      armazem.assinaturas.delete(usuarioId)
      for (const [chave, pagamento] of armazem.pagamentos) if (pagamento.usuarioId === usuarioId) armazem.pagamentos.delete(chave)
      for (const [chave, cortesia] of armazem.cortesias) if (cortesia.usuarioId === usuarioId) armazem.cortesias.delete(chave)
    },
  
  async atualizarEmailUsuario(usuarioId: string, email: string) {
      const usuario = armazem.usuarios.get(usuarioId)
      if (!usuario) return
      if (await repo.buscarUsuarioPorEmail(email)) throw new Error('EMAIL_EM_USO')
      armazem.usuarios.set(usuarioId, { ...usuario, email })
    },
  
  async atualizarStatusUsuario(usuarioId: string, status: StatusUsuario) {
      const usuario = armazem.usuarios.get(usuarioId)
      if (!usuario) return
      armazem.usuarios.set(usuarioId, { ...usuario, status })
    },
  
  async atualizarPapelUsuario(usuarioId: string, papel: PapelUsuario) {
      const usuario = armazem.usuarios.get(usuarioId)
      if (!usuario) return
      armazem.usuarios.set(usuarioId, { ...usuario, papel })
    },
  
  async buscarUsuarioPorGoogle(subject: string) {
      const identidade = armazem.identidadesGoogle.get(subject)
      return identidade ? repo.buscarUsuarioPorId(identidade.usuarioId) : undefined
    },
  
  async vincularGoogle(usuarioId: string, subject: string, email: string) {
      const existente = armazem.identidadesGoogle.get(subject)
      if (existente && existente.usuarioId !== usuarioId) throw new Error('IDENTIDADE_GOOGLE_EM_USO')
      if ([...armazem.identidadesGoogle.entries()].some(([id, identidade]) => id !== subject && identidade.usuarioId === usuarioId)) {
        throw new Error('IDENTIDADE_GOOGLE_EM_USO')
      }
      armazem.identidadesGoogle.set(subject, { usuarioId, email })
    },
  
  async criarUsuarioGoogleComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario, subject: string) {
      if (armazem.identidadesGoogle.has(subject)) throw new Error('IDENTIDADE_GOOGLE_EM_USO')
      await repo.criarUsuarioComPortfolio(usuario, portfolio)
      armazem.identidadesGoogle.set(subject, { usuarioId: usuario.id, email: usuario.email })
    },
  
  async criarEstadoOAuthGoogle(estado: EstadoOAuthGoogle) {
      for (const [hash, atual] of armazem.estadosGoogle) {
        if (new Date(atual.expiraEm).getTime() <= Date.now()) armazem.estadosGoogle.delete(hash)
      }
      armazem.estadosGoogle.set(estado.hashEstado, { ...copiar(estado), consumido: false })
    },
  
  async consumirEstadoOAuthGoogle(hashEstado: string) {
      const estado = armazem.estadosGoogle.get(hashEstado)
      if (!estado || estado.consumido || new Date(estado.expiraEm).getTime() <= Date.now()) return undefined
      estado.consumido = true
      const { consumido: _consumido, ...resultado } = estado
      return copiar(resultado)
    },
  
  async criarTicketLoginGoogle(ticket: TicketLoginGoogle) {
      for (const [hash, atual] of armazem.ticketsGoogle) {
        if (new Date(atual.expiraEm).getTime() <= Date.now()) armazem.ticketsGoogle.delete(hash)
      }
      armazem.ticketsGoogle.set(ticket.hashTicket, { ...copiar(ticket), consumido: false })
    },
  
  async consumirTicketLoginGoogle(hashTicket: string) {
      const ticket = armazem.ticketsGoogle.get(hashTicket)
      if (!ticket || ticket.consumido || new Date(ticket.expiraEm).getTime() <= Date.now()) return undefined
      ticket.consumido = true
      return ticket.usuarioId
    },
  
  async criarDesafioMfa(usuarioId: string, hash: string, expiraEm: string) {
      const atual = armazem.desafiosMfa.get(usuarioId)
      if (atual && !atual.consumido && Date.parse(atual.expiraEm) > Date.now()) return false
      armazem.desafiosMfa.set(usuarioId, { hash, expiraEm, tentativas: 0, consumido: false, ultimoPasso: atual?.ultimoPasso ?? null })
      return true
    },
  
  async buscarDesafioMfa(hash: string) {
      for (const [id, atual] of armazem.desafiosMfa) {
        if (atual.hash === hash && !atual.consumido && atual.tentativas < 5 && Date.parse(atual.expiraEm) > Date.now()) return id
      }
      return undefined
    },
  
  async verificarDesafioMfa(hash: string, passo: number | null) {
      for (const atual of armazem.desafiosMfa.values()) {
        if (atual.hash !== hash || atual.consumido || atual.tentativas >= 5 || Date.parse(atual.expiraEm) <= Date.now()) continue
        atual.tentativas++
        if (passo === null || (atual.ultimoPasso !== null && passo <= atual.ultimoPasso)) return false
        atual.ultimoPasso = passo
        atual.consumido = true
        return true
      }
      return false
    },
  
  async consumirRecuperacaoMfa(hash: string, codigoHash: string | null) {
      for (const [id, atual] of armazem.desafiosMfa) {
        if (atual.hash !== hash || atual.consumido || atual.tentativas >= 5 || Date.parse(atual.expiraEm) <= Date.now()) continue
        atual.tentativas++
        if (!codigoHash || armazem.recuperacoesMfa.has(id + ':' + codigoHash)) return false
        armazem.recuperacoesMfa.add(id + ':' + codigoHash)
        atual.consumido = true
        return true
      }
      return false
    },
  
  async ultimosAcessos() {
      const acessos: Record<string, string> = {}
      for (const sessao of armazem.sessoes.values()) {
        const quando = sessao.criadoEm ?? ''
        if (quando && (!acessos[sessao.usuarioId] || quando > acessos[sessao.usuarioId])) acessos[sessao.usuarioId] = quando
      }
      return acessos
    },
  }
}
