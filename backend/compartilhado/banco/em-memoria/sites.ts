import { resumirSite, nomeDoSite } from '../../../sites-gerados/publicacao/resumo-de-site.js'
import type { DominioPersonalizado } from '../../../sites-gerados/publicacao/dominios/tipos-de-dominio.js'
import type { ContagemDeSites, DestinoDoSalvamento, LinhaDeExemplo, LinhaDeSiteAdministrativo, SuspensaoDeSite, PortfolioUsuario } from '../../contratos.js'
import { DOMINIO_DAS_CONTAS_DE_EXEMPLO } from '../../contratos.js'
import type { PortfolioDocument } from '../../tipos.js'
import type { MetadadosPortfolioPublicado, RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { copiar, comVersaoPublicada } from '../apoio-do-repositorio.js'
import type { EstadoEmMemoria } from './estado.js'
import { acharPortfolio, apagarContatosDoPortfolio, apagarSolicitacoesDoPortfolio, apagarAutorizacoesDoPortfolio, apagarAliasesDoPortfolio, portfolioDoAlias } from './ajudantes.js'

// Sites: rascunho, publicação, endereços, exemplos e suspensão de sites.
export function sitesEmMemoria(armazem: EstadoEmMemoria, repo: RepositorioPlataforma) {
  return {
  async buscarPortfolioPorUsuario(usuarioId: string, endereco?: string) {
      const portfolio = acharPortfolio(armazem, usuarioId, endereco)
      return portfolio ? copiar(portfolio) : undefined
    },
  
  async listarResumosDoUsuario(usuarioId:string){
      return [...armazem.portfolios.values()].filter(p=>p.usuarioId===usuarioId).map(resumirSite)
    },
  
  async listarPortfoliosDoUsuario(usuarioId: string) {
      return [...armazem.portfolios.values()].filter((item) => item.usuarioId === usuarioId).map(copiar)
    },
  
  async criarPortfolio(portfolio: PortfolioUsuario, limiteDeSites?: number) {
      if ([...armazem.portfolios.values()].some((item) => item.endereco === portfolio.endereco) || armazem.aliasesEndereco.has(portfolio.endereco)) {
        throw new Error('ENDERECO_EM_USO')
      }
      if (limiteDeSites !== undefined) {
        const total = [...armazem.portfolios.values()].filter((item) => item.usuarioId === portfolio.usuarioId).length
        if (total >= limiteDeSites) throw new Error('LIMITE_DE_SITES')
      }
      armazem.portfolios.set(portfolio.id, copiar(portfolio))
      armazem.criadosEm.set(portfolio.id, new Date().toISOString())
    },
  
  async excluirPortfolio(usuarioId: string, endereco: string) {
      const portfolio = acharPortfolio(armazem, usuarioId, endereco)
      if (!portfolio) return
      armazem.portfolios.delete(portfolio.id)
      apagarContatosDoPortfolio(armazem, portfolio.id)
      for(const [chave,e] of armazem.eventosSite)if(e.portfolioId===portfolio.id)armazem.eventosSite.delete(chave)
      apagarAliasesDoPortfolio(armazem, portfolio.id)
      apagarSolicitacoesDoPortfolio(armazem, portfolio.id)
      apagarAutorizacoesDoPortfolio(armazem, portfolio.id)
    },
  
  async buscarMetadadosPortfolioPublicado(endereco: string): Promise<MetadadosPortfolioPublicado | undefined> {
      const p = [...armazem.portfolios.values()].find(item => item.endereco === endereco && item.publicado && item.conteudoPublicado) ?? portfolioDoAlias(armazem, endereco)
      if (!p) return undefined
      return { id:p.id, usuarioId:p.usuarioId, endereco:p.endereco, revisao:p.revisao, atualizadoEm:p.atualizadoEm, emExemplos:p.emExemplos }
    },
  
  async buscarPortfolioPublicado(endereco: string) {
      const portfolio = [...armazem.portfolios.values()].find(
        (item) => item.endereco === endereco && item.publicado && item.conteudoPublicado,
      ) ?? portfolioDoAlias(armazem, endereco)
      return portfolio ? comVersaoPublicada(portfolio) : undefined
    },
  
  async buscarPortfolioPorEndereco(endereco: string) {
      const portfolio = [...armazem.portfolios.values()].find((item) => item.endereco === endereco)
      return portfolio ? copiar(portfolio) : undefined
    },
  
  async enderecoDisponivel(endereco: string, portfolioId?: string) {
      const emUsoPorSite = [...armazem.portfolios.values()].some((item) => item.endereco === endereco && item.id !== portfolioId)
      const alias = armazem.aliasesEndereco.get(endereco)
      return !emUsoPorSite && (!alias || alias.portfolioId === portfolioId)
    },
  
  async renomearEndereco(usuarioId: string, enderecoAtual: string | undefined, novoEndereco: string) {
      const atual = acharPortfolio(armazem, usuarioId, enderecoAtual)
      if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
      if (atual.endereco === novoEndereco) return copiar(atual)
      if (!(await repo.enderecoDisponivel(novoEndereco, atual.id))) throw new Error('ENDERECO_EM_USO')
      // O endereço antigo fica reservado para este site; um alias próprio do mesmo endereço é absorvido.
      armazem.aliasesEndereco.delete(novoEndereco)
      armazem.aliasesEndereco.set(atual.endereco, { portfolioId: atual.id, usuarioId, criadoEm: new Date().toISOString() })
      const salvo = { ...atual, endereco: novoEndereco }
      armazem.portfolios.set(atual.id, salvo)
      return copiar(salvo)
    },
  
  async listarAliases(portfolioId: string) {
      return [...armazem.aliasesEndereco.entries()]
        .filter(([, alias]) => alias.portfolioId === portfolioId)
        .sort((a, b) => a[1].criadoEm.localeCompare(b[1].criadoEm))
        .map(([endereco]) => endereco)
    },
  
  async salvarPortfolio(
      usuarioId: string,
      revisaoEsperada: number,
      conteudo: PortfolioDocument,
      destino: DestinoDoSalvamento,
      endereco?: string,
      limiteDePublicados?: number,
    ) {
      const atual = acharPortfolio(armazem, usuarioId, endereco)
      if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
      if (atual.revisao !== revisaoEsperada) throw new Error('CONFLITO_REVISAO')
      if (destino === 'publicar' && limiteDePublicados !== undefined && !atual.publicado) {
        const publicados = [...armazem.portfolios.values()].filter((item) => item.usuarioId === usuarioId && item.publicado).length
        if (publicados >= limiteDePublicados) throw new Error('LIMITE_DE_PUBLICACAO')
      }
      const salvo: PortfolioUsuario = {
        ...atual,
        conteudo: copiar(conteudo),
        revisao: atual.revisao + 1,
        atualizadoEm: new Date().toISOString(),
      }
      if (destino === 'publicar') {
        salvo.conteudoPublicado = copiar(conteudo)
        salvo.publicado = true
      } else if (destino === 'despublicar') {
        salvo.conteudoPublicado = undefined
        salvo.publicado = false
      } else if (destino === 'assistente' && atual.conteudoPublicado) {
        salvo.conteudoPublicado = { ...copiar(atual.conteudoPublicado), assistant: copiar(conteudo.assistant) }
      }
      armazem.portfolios.set(atual.id, salvo)
      return copiar(salvo)
    },
  
  async definirEmExemplos(usuarioId: string, valor: boolean, endereco?: string) {
      const atual = acharPortfolio(armazem, usuarioId, endereco)
      if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
      armazem.portfolios.set(atual.id, { ...atual, emExemplos: valor })
    },
  
  async listarExemplos(): Promise<LinhaDeExemplo[]> {
      const linhas: LinhaDeExemplo[] = []
      for (const portfolio of armazem.portfolios.values()) {
        const usuario = armazem.usuarios.get(portfolio.usuarioId)
        const ehAdministradora = usuario?.papel === 'administradora'
        if (!usuario || usuario.status !== 'ativo' || !portfolio.publicado || !portfolio.conteudoPublicado) continue
        if (!portfolio.emExemplos) continue
        linhas.push({
          usuarioId: portfolio.usuarioId,
          endereco: portfolio.endereco,
          atualizadoEm: portfolio.atualizadoEm,
          ehAdministradora,
          ehContaDeExemplo: usuario.email.endsWith(`@${DOMINIO_DAS_CONTAS_DE_EXEMPLO}`),
          nomeDoPerfil: portfolio.conteudoPublicado.profile?.name,
          nomeDoSite: portfolio.conteudoPublicado.website?.nome,
          tipoDoSite: portfolio.conteudoPublicado.website?.tipo,
          estadoDoEditor: portfolio.conteudoPublicado.prototypeState?.ana_portfolio_editor_v106,
        })
      }
      return linhas
        .sort((a, b) => Number(b.ehAdministradora) - Number(a.ehAdministradora) || b.atualizadoEm.localeCompare(a.atualizadoEm))
    },
  
  async contarSitesPorUsuario() {
      const contagem: Record<string, ContagemDeSites> = {}
      for (const portfolio of armazem.portfolios.values()) {
        const atual = contagem[portfolio.usuarioId] ?? { total: 0, publicados: 0 }
        atual.total += 1
        if (portfolio.publicado) atual.publicados += 1
        contagem[portfolio.usuarioId] = atual
      }
      return contagem
    },
  
  async listarSitesAdministrativos() {
      return [...armazem.portfolios.values()].map((portfolio): LinhaDeSiteAdministrativo => {
        return {
          id: portfolio.id, usuarioId: portfolio.usuarioId, endereco: portfolio.endereco,
          nome: portfolio.conteudo.website?.nome || portfolio.conteudo.profile?.name || portfolio.endereco,
          tipo: portfolio.conteudo.website?.tipo || 'portfolio',
          publicado: portfolio.publicado, criadoEm: armazem.criadosEm.get(portfolio.id) ?? portfolio.atualizadoEm,
          atualizadoEm: portfolio.atualizadoEm,
        }
      })
    },
  
  async buscarSuspensaoDeSite(portfolioId: string) {
      const suspensao = armazem.suspensoesDeSites.get(portfolioId)
      return suspensao ? copiar(suspensao) : undefined
    },
  
  async listarSuspensoesDeSites() { return [...armazem.suspensoesDeSites.values()].map(copiar) },
  
  async salvarSuspensaoDeSite(suspensao: SuspensaoDeSite) {
      armazem.suspensoesDeSites.set(suspensao.portfolioId, copiar(suspensao))
    },

  // --- Dominios personalizados ---

  async criarDominioPersonalizado(dominio: DominioPersonalizado) {
      const nomeLower = dominio.nome.toLowerCase()
      for (const existente of armazem.dominiosPersonalizados.values()) {
        if (existente.nome.toLowerCase() === nomeLower) {
          throw new Error('DOMINIO_EM_USO')
        }
      }
      armazem.dominiosPersonalizados.set(dominio.id, copiar(dominio))
    },

  async buscarDominioPersonalizado(id: string) {
      const d = armazem.dominiosPersonalizados.get(id)
      return d ? copiar(d) : undefined
    },

  async buscarDominioPorNome(nome: string) {
      const nomeLower = nome.toLowerCase()
      for (const d of armazem.dominiosPersonalizados.values()) {
        if (d.nome.toLowerCase() === nomeLower) return copiar(d)
      }
      return undefined
    },

  async buscarPortfolioPorDominio(nomeDominio: string) {
      const nomeLower = nomeDominio.toLowerCase()
      for (const d of armazem.dominiosPersonalizados.values()) {
        if (d.nome.toLowerCase() === nomeLower && d.statusVerificacao === 'verificado') {
          const portfolio = armazem.portfolios.get(d.portfolioId)
          return portfolio ? copiar(portfolio) : undefined
        }
      }
      return undefined
    },

  async listarDominiosDoPortfolio(portfolioId: string) {
      return [...armazem.dominiosPersonalizados.values()]
        .filter(d => d.portfolioId === portfolioId)
        .map(copiar)
    },

  async listarDominiosDoUsuario(usuarioId: string) {
      return [...armazem.dominiosPersonalizados.values()]
        .filter(d => d.usuarioId === usuarioId)
        .map(copiar)
    },

  async listarTodosDominios() {
      return [...armazem.dominiosPersonalizados.values()].map(copiar)
    },

  async atualizarDominioPersonalizado(id: string, atualizacoes: Partial<Pick<DominioPersonalizado, 'statusVerificacao' | 'statusCertificado' | 'idProvedor' | 'ehPrincipal' | 'redirecionaPara' | 'ultimaFalha' | 'atualizadoEm'>>) {
      const atual = armazem.dominiosPersonalizados.get(id)
      if (!atual) return undefined
      const atualizado = { ...atual, ...atualizacoes, atualizadoEm: new Date().toISOString() }
      armazem.dominiosPersonalizados.set(id, atualizado)
      return copiar(atualizado)
    },

  async removerDominioPersonalizado(id: string) {
      return armazem.dominiosPersonalizados.delete(id)
    },

  async contarDominiosDoUsuario(usuarioId: string) {
      return [...armazem.dominiosPersonalizados.values()].filter(d => d.usuarioId === usuarioId).length
    },

  async contarDominiosDoPortfolio(portfolioId: string) {
      return [...armazem.dominiosPersonalizados.values()].filter(d => d.portfolioId === portfolioId).length
    },

  async definirDominioPrincipal(portfolioId: string, dominioId: string) {
      for (const [id, d] of armazem.dominiosPersonalizados.entries()) {
        if (d.portfolioId === portfolioId) {
          armazem.dominiosPersonalizados.set(id, { ...d, ehPrincipal: id === dominioId, atualizadoEm: new Date().toISOString() })
        }
      }
    },
  }
}
