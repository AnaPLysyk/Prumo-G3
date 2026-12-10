import { randomUUID } from 'node:crypto'
import type { EventoDeAuditoriaComercial, PapelUsuario, StatusUsuario, SuspensaoDeSite, Usuario } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import type { ServicoAssinaturas, SituacaoDaAssinatura } from '../assinaturas/servico-assinaturas.js'

export class ErroAdministracao extends Error {
  constructor(public readonly codigo: string) {
    super(codigo)
  }
}

// Política de retenção: conta removida fica guardada (sem acesso) por 90 dias. A exclusão definitiva é
// uma decisão manual da administradora depois desse prazo; o sistema não apaga nada sozinho.
export const DIAS_DE_RETENCAO_DA_CONTA_REMOVIDA = 90
const MS_POR_DIA = 24 * 60 * 60 * 1000

export interface FiltroDeUsuarios {
  busca?: string
  plano?: string
  statusDaConta?: StatusUsuario
  situacao?: SituacaoDaAssinatura
  vencimento?: 'vencidos' | 'vencem_em_7_dias'
  pagina?: number
  porPagina?: number
}

export interface FiltroDeSites {
  busca?: string
  publicacao?: 'publicado' | 'rascunho'
  pagina?: number
  porPagina?: number
}

const semAcento = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function paginar<T>(itens: T[], pagina = 1, porPagina = 20) {
  const tamanho = Math.min(Math.max(Math.trunc(porPagina) || 20, 1), 100)
  const total = itens.length
  const totalDePaginas = Math.max(1, Math.ceil(total / tamanho))
  const atual = Math.min(Math.max(Math.trunc(pagina) || 1, 1), totalDePaginas)
  return { itens: itens.slice((atual - 1) * tamanho, atual * tamanho), total, pagina: atual, porPagina: tamanho, totalDePaginas }
}

export class ServicoAdministracao {
  constructor(
    private readonly repositorio: RepositorioPlataforma,
    private readonly assinaturas: ServicoAssinaturas,
    // emailDaAdministradoraPrincipal: a conta de gestão original (ADMIN_EMAIL). Ela nunca perde o papel por esta tela.
    private readonly opcoes: { relogio?: () => Date; emailDaAdministradoraPrincipal?: string } = {},
  ) {}

  private agora() { return this.opcoes.relogio ? this.opcoes.relogio() : new Date() }

  // ---- Usuários ----

  // A lista reaproveita a visão comercial (plano, valor, vencimento, pagamentos) e só acrescenta busca,
  // filtros e paginação. Contas removidas ficam escondidas, a menos que o filtro peça por elas.
  async listarUsuarios(filtro: FiltroDeUsuarios = {}) {
    const agora = this.agora()
    const todos = await this.assinaturas.listarClientes(agora)
    const contagemPorPlano: Record<string, number> = {}
    for (const cliente of todos.filter((item) => item.statusDaConta !== 'removido')) {
      contagemPorPlano[cliente.plano.id] = (contagemPorPlano[cliente.plano.id] ?? 0) + 1
    }
    const busca = filtro.busca ? semAcento(filtro.busca.trim()) : ''
    const em7Dias = agora.getTime() + 7 * MS_POR_DIA
    const selecionados = todos
      .filter((cliente) => (filtro.statusDaConta ? cliente.statusDaConta === filtro.statusDaConta : cliente.statusDaConta !== 'removido'))
      .filter((cliente) => !busca || semAcento(cliente.nome).includes(busca) || semAcento(cliente.email).includes(busca))
      .filter((cliente) => !filtro.plano || cliente.plano.id === filtro.plano)
      .filter((cliente) => !filtro.situacao || cliente.situacao === filtro.situacao)
      .filter((cliente) => {
        if (!filtro.vencimento) return true
        // Vencimento da assinatura, ou do período gratuito para quem ainda não contratou.
        const vence = cliente.proximoVencimento ?? cliente.periodoGratuito?.venceEm
        if (!vence) return false
        const quando = Date.parse(vence)
        return filtro.vencimento === 'vencidos' ? quando <= agora.getTime() : quando > agora.getTime() && quando <= em7Dias
      })
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
    return { ...paginar(selecionados, filtro.pagina, filtro.porPagina), contagemPorPlano }
  }

  // Tudo de uma conta para a administradora: nada de senha, hash ou token (o cliente da visão
  // comercial já é montado campo a campo, e as sessões aparecem só como contagem).
  async detalharUsuario(usuarioId: string) {
    const usuario = await this.contaDaPlataforma(usuarioId)
    const [clientes, sites, suspensoes, sessoes, auditoria] = await Promise.all([
      this.assinaturas.listarClientes(this.agora()),
      this.repositorio.listarSitesAdministrativos(),
      this.repositorio.listarSuspensoesDeSites(),
      this.repositorio.listarSessoes(usuario.id),
      this.repositorio.listarAuditoriaComercial(),
    ])
    const cliente = clientes.find((item) => item.id === usuario.id)
    if (!cliente) throw new ErroAdministracao('CONTA_PROTEGIDA')
    const agora = this.agora().getTime()
    const sitesDaConta = sites.filter((site) => site.usuarioId === usuario.id)
    return {
      ...cliente,
      sessoesAtivas: sessoes.filter((sessao) => !sessao.encerradaEm && Date.parse(sessao.expiraEm) > agora).length,
      sites: await Promise.all(sitesDaConta.map((site) => this.linhaDoSite(site, suspensoes, usuario))),
      acoes: await this.assinaturas.enriquecerAuditoria(auditoria.filter((evento) => evento.alvo === usuario.id)),
    }
  }

  async bloquearConta(administradora: { id: string }, usuarioId: string, justificativa?: string) {
    const alvo = await this.contaComum(usuarioId)
    if (alvo.status === 'removido') throw new ErroAdministracao('CONTA_REMOVIDA')
    if (alvo.status === 'bloqueado') return
    await this.repositorio.atualizarStatusUsuario(alvo.id, 'bloqueado')
    // Sessões encerradas na hora: o token que já estava na mão da pessoa deixa de valer na próxima requisição.
    await this.repositorio.encerrarSessoesDoUsuario(alvo.id)
    await this.auditar(administradora.id, 'conta_bloqueada', alvo.id, { justificativa: justificativa?.trim() || undefined })
  }

  // Desbloquear só devolve o login. Quem tem assinatura vencida continua sem publicar: o acesso é
  // recalculado pela data a cada visita (ServicoAssinaturas.motivoDaSuspensao).
  async desbloquearConta(administradora: { id: string }, usuarioId: string, justificativa?: string) {
    const alvo = await this.contaComum(usuarioId)
    if (alvo.status === 'removido') throw new ErroAdministracao('CONTA_REMOVIDA')
    if (alvo.status === 'ativo') return
    await this.repositorio.atualizarStatusUsuario(alvo.id, 'ativo')
    await this.auditar(administradora.id, 'conta_desbloqueada', alvo.id, { justificativa: justificativa?.trim() || undefined })
  }

  async revogarSessoes(administradora: { id: string }, usuarioId: string, justificativa?: string) {
    const alvo = await this.contaComum(usuarioId)
    await this.repositorio.encerrarSessoesDoUsuario(alvo.id)
    await this.auditar(administradora.id, 'sessoes_revogadas', alvo.id, { justificativa: justificativa?.trim() || undefined })
  }

  // Exclusão lógica: a administradora confirma digitando o e-mail da conta e justifica.
  // Nada é apagado (pagamentos, auditoria e sites ficam), mas a conta não entra e os sites saem do ar.
  async removerConta(administradora: { id: string }, usuarioId: string, justificativa: string, confirmacaoDoEmail: string) {
    const motivo = justificativa.trim()
    if (motivo.length < 5 || motivo.length > 300) throw new ErroAdministracao('JUSTIFICATIVA_INVALIDA')
    const alvo = await this.contaComum(usuarioId)
    if (alvo.status === 'removido') throw new ErroAdministracao('CONTA_REMOVIDA')
    if (confirmacaoDoEmail.trim().toLowerCase() !== alvo.email.toLowerCase()) throw new ErroAdministracao('CONFIRMACAO_INVALIDA')
    await this.repositorio.atualizarStatusUsuario(alvo.id, 'removido')
    await this.repositorio.encerrarSessoesDoUsuario(alvo.id)
    const exclusaoDefinitivaApos = new Date(this.agora().getTime() + DIAS_DE_RETENCAO_DA_CONTA_REMOVIDA * MS_POR_DIA).toISOString()
    await this.auditar(administradora.id, 'conta_removida', alvo.id, { justificativa: motivo, email: alvo.email, exclusaoDefinitivaApos })
    return { exclusaoDefinitivaApos }
  }

  // ---- Administradoras ----

  // Quem administra a plataforma hoje. A principal (conta de gestão original) vem marcada: ela não pode ser rebaixada.
  async listarAdministradores() {
    const administradoras = (await this.repositorio.listarUsuarios())
      .filter((usuario) => usuario.papel === 'administradora' && usuario.status !== 'removido')
      .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm))
    const principal = this.principalEntre(administradoras)
    return administradoras.map((usuario) => ({
      id: usuario.id, nome: usuario.nome, email: usuario.email, status: usuario.status, criadoEm: usuario.criadoEm, principal: usuario.id === principal?.id,
    }))
  }

  // Marca ou desmarca a conta como administradora. O papel vai dentro do token de login, então as sessões da conta são
  // encerradas: ao entrar de novo ela já tem (ou já não tem) a área Comercial. Tudo fica no histórico, com quem fez.
  async definirPapel(administradora: { id: string }, usuarioId: string, papel: PapelUsuario, justificativa: string) {
    const motivo = justificativa.trim()
    if (motivo.length < 5 || motivo.length > 300) throw new ErroAdministracao('JUSTIFICATIVA_INVALIDA')
    const alvo = await this.contaDaPlataforma(usuarioId)
    if (alvo.id === administradora.id) throw new ErroAdministracao('CONTA_PROPRIA')
    if (alvo.status === 'removido') throw new ErroAdministracao('CONTA_REMOVIDA')
    if (alvo.papel === papel) return { alterada: false }
    if (papel === 'administradora') {
      if (alvo.status !== 'ativo') throw new ErroAdministracao('CONTA_INATIVA')
    } else {
      const administradoras = (await this.repositorio.listarUsuarios()).filter((usuario) => usuario.papel === 'administradora' && usuario.status !== 'removido')
      if (this.principalEntre(administradoras)?.id === alvo.id) throw new ErroAdministracao('ADMINISTRADORA_PRINCIPAL')
      if (administradoras.length <= 1) throw new ErroAdministracao('ULTIMA_ADMINISTRADORA')
    }
    await this.repositorio.atualizarPapelUsuario(alvo.id, papel)
    await this.repositorio.encerrarSessoesDoUsuario(alvo.id)
    await this.auditar(administradora.id, papel === 'administradora' ? 'administrador_promovido' : 'administrador_removido', alvo.id, { justificativa: motivo, nome: alvo.nome, email: alvo.email })
    return { alterada: true }
  }

  private principalEntre(administradoras: Usuario[]) {
    const email = this.opcoes.emailDaAdministradoraPrincipal?.trim().toLowerCase()
    return administradoras.find((usuario) => email && usuario.email.toLowerCase() === email)
      ?? [...administradoras].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm))[0]
  }

  // ---- Sites ----

  async listarSites(filtro: FiltroDeSites = {}) {
    const [sites, suspensoes, usuarios] = await Promise.all([
      this.repositorio.listarSitesAdministrativos(),
      this.repositorio.listarSuspensoesDeSites(),
      this.repositorio.listarUsuarios(),
    ])
    const busca = filtro.busca ? semAcento(filtro.busca.trim()) : ''
    const donos = new Map(usuarios.map((usuario) => [usuario.id, usuario]))
    const selecionados = sites
      .filter((site) => !filtro.publicacao || (filtro.publicacao === 'publicado') === site.publicado)
      .filter((site) => {
        if (!busca) return true
        const dono = donos.get(site.usuarioId)
        return [site.nome, site.endereco, dono?.nome ?? '', dono?.email ?? ''].some((texto) => semAcento(texto).includes(busca))
      })
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
    const pagina = paginar(selecionados, filtro.pagina, filtro.porPagina)
    // A disponibilidade é calculada só para a página mostrada: cada site confere a portaria completa.
    return { ...pagina, itens: await Promise.all(pagina.itens.map((site) => this.linhaDoSite(site, suspensoes, donos.get(site.usuarioId)))) }
  }

  async suspenderSite(administradora: { id: string }, portfolioId: string, motivo: string) {
    const justificativa = motivo.trim()
    if (justificativa.length < 5 || justificativa.length > 300) throw new ErroAdministracao('JUSTIFICATIVA_INVALIDA')
    const site = await this.siteDaPlataforma(portfolioId)
    await this.contaComum(site.usuarioId)
    const atual = await this.repositorio.buscarSuspensaoDeSite(site.id)
    if (atual && !atual.reativadoEm) throw new ErroAdministracao('SITE_JA_SUSPENSO')
    const suspensao: SuspensaoDeSite = { portfolioId: site.id, motivo: justificativa, suspensoPor: administradora.id, suspensoEm: this.agora().toISOString() }
    await this.repositorio.salvarSuspensaoDeSite(suspensao)
    await this.auditar(administradora.id, 'site_suspenso', site.usuarioId, { portfolioId: site.id, endereco: site.endereco, justificativa })
    return suspensao
  }

  // Reativar o site só tira a suspensão dele; conta bloqueada ou assinatura vencida continuam valendo.
  async reativarSite(administradora: { id: string }, portfolioId: string, justificativa: string) {
    const motivo = justificativa.trim()
    if (motivo.length < 5 || motivo.length > 300) throw new ErroAdministracao('JUSTIFICATIVA_INVALIDA')
    const site = await this.siteDaPlataforma(portfolioId)
    const atual = await this.repositorio.buscarSuspensaoDeSite(site.id)
    if (!atual || atual.reativadoEm) throw new ErroAdministracao('SITE_NAO_SUSPENSO')
    const reativada: SuspensaoDeSite = { ...atual, reativadoEm: this.agora().toISOString(), reativadoPor: administradora.id, justificativaReativacao: motivo }
    await this.repositorio.salvarSuspensaoDeSite(reativada)
    await this.auditar(administradora.id, 'site_reativado', site.usuarioId, { portfolioId: site.id, endereco: site.endereco, justificativa: motivo })
    return reativada
  }

  // ---- Apoio ----

  private async linhaDoSite(
    site: Awaited<ReturnType<RepositorioPlataforma['listarSitesAdministrativos']>>[number],
    suspensoes: SuspensaoDeSite[],
    dono?: Usuario,
  ) {
    const proprietario = dono ?? (await this.repositorio.buscarUsuarioPorId(site.usuarioId))
    const [assinatura, motivo] = await Promise.all([
      this.repositorio.buscarAssinatura(site.usuarioId),
      this.assinaturas.motivoDaSuspensao(site.usuarioId, site.id, this.agora()),
    ])
    const planoId = assinatura && assinatura.status !== 'pendente' ? assinatura.planoId : 'gratuito'
    const suspensaoDoSite = suspensoes.find((item) => item.portfolioId === site.id && !item.reativadoEm)
    return {
      ...site,
      proprietario: proprietario ? { id: proprietario.id, nome: proprietario.nome, email: proprietario.email } : null,
      planoId,
      // "no_ar" exige estar publicado E passar na portaria; rascunho nunca está no ar.
      disponibilidade: site.publicado && !motivo ? 'no_ar' : 'fora_do_ar',
      motivoDaSuspensao: site.publicado ? motivo : undefined,
      suspensoPelaAdministracao: Boolean(suspensaoDoSite),
    }
  }

  private async contaDaPlataforma(usuarioId: string): Promise<Usuario> {
    const usuario = /^[0-9a-f-]{36}$/i.test(usuarioId) ? await this.repositorio.buscarUsuarioPorId(usuarioId) : undefined
    if (!usuario) throw new ErroAdministracao('CONTA_NAO_ENCONTRADA')
    return usuario
  }

  // A administradora principal nunca é alvo: bloquear ou remover a única conta de gestão trancaria a plataforma.
  private async contaComum(usuarioId: string): Promise<Usuario> {
    const usuario = await this.contaDaPlataforma(usuarioId)
    if (usuario.papel === 'administradora') throw new ErroAdministracao('CONTA_PROTEGIDA')
    return usuario
  }

  private async siteDaPlataforma(portfolioId: string) {
    const site = (await this.repositorio.listarSitesAdministrativos()).find((item) => item.id === portfolioId)
    if (!site) throw new ErroAdministracao('SITE_NAO_ENCONTRADO')
    return site
  }

  private auditar(administradoraId: string, acao: EventoDeAuditoriaComercial['acao'], alvo: string, detalhes: Record<string, unknown>) {
    return this.repositorio.registrarAuditoriaComercial({ id: randomUUID(), administradoraId, acao, alvo, detalhes, criadaEm: this.agora().toISOString() })
  }
}
