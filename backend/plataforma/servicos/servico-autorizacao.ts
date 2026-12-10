import { randomUUID } from 'node:crypto'
import type { AutorizacaoEdicao, Usuario } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import type { EnviadorEmail } from '../autenticacao/servico-email.js'
import type { PortfolioDocument } from '../../compartilhado/tipos.js'
import { PortfolioUsuarioService } from '../../sites-gerados/publicacao/servico-usuario.js'

export class ErroAutorizacao extends Error {
  constructor(public readonly codigo: string, mensagem = codigo) {
    super(mensagem)
  }
}

const ID_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Autorização explícita de edição por site. A dona concede com prazo e revoga quando quiser;
// a administração só lê/edita o site autorizado por uma rota própria que confere a autorização
// a cada acesso. Não há compartilhamento de senhas nem acesso irrestrito às contas.
export class ServicoAutorizacao {
  constructor(
    private readonly repositorio: RepositorioPlataforma,
    private readonly portfolios: PortfolioUsuarioService,
    private readonly opcoes: { enviadorEmail?: EnviadorEmail; relogio?: () => Date } = {},
  ) {}

  private agora() { return this.opcoes.relogio ? this.opcoes.relogio() : new Date() }

  async minhasAutorizacoes(usuarioId: string) {
    return this.repositorio.listarAutorizacoesEdicao(usuarioId)
  }

  async conceder(usuarioId: string, dados: { endereco?: unknown; prazoEm?: unknown }) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario || usuario.papel === 'administradora') throw new ErroAutorizacao('CONTA_NAO_PERMITIDA')
    const prazoEm = typeof dados.prazoEm === 'string' ? new Date(dados.prazoEm) : new Date(NaN)
    const agora = this.agora()
    if (Number.isNaN(prazoEm.getTime()) || prazoEm <= agora) {
      throw new ErroAutorizacao('PRAZO_INVALIDO', 'Informe uma data futura para o fim da autorização.')
    }
    const endereco = typeof dados.endereco === 'string' && dados.endereco.trim() ? dados.endereco.trim() : undefined
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId, endereco)
    if (!portfolio) throw new ErroAutorizacao('PORTFOLIO_NAO_ENCONTRADO')

    const autorizacao: AutorizacaoEdicao = {
      id: randomUUID(),
      usuarioId,
      portfolioId: portfolio.id,
      endereco: portfolio.endereco,
      concedidaPor: usuarioId,
      prazoEm: prazoEm.toISOString(),
      criadaEm: agora.toISOString(),
    }
    try {
      await this.repositorio.criarAutorizacaoEdicao(autorizacao, agora.toISOString())
    } catch (erro: any) {
      if (erro.message === 'AUTORIZACAO_JA_ATIVA') {
        throw new ErroAutorizacao('AUTORIZACAO_JA_ATIVA', 'Já existe uma autorização ativa para este site. Revogue-a antes de conceder outra.')
      }
      throw erro
    }
    await this.repositorio.registrarAuditoriaComercial({
      id: randomUUID(),
      administradoraId: usuarioId,
      acao: 'edicao_autorizada',
      alvo: usuarioId,
      detalhes: { por: 'dona', autorizacaoId: autorizacao.id, site: portfolio.endereco, prazoEm: autorizacao.prazoEm },
      criadaEm: agora.toISOString(),
    })
    void this.avisarAdministracao('edicao-autorizada', autorizacao, usuario)
    return autorizacao
  }

  async revogar(usuarioId: string, id: string) {
    if (!ID_UUID.test(id)) throw new ErroAutorizacao('AUTORIZACAO_NAO_ENCONTRADA')
    const autorizacao = await this.repositorio.buscarAutorizacaoEdicao(id)
    if (!autorizacao || autorizacao.usuarioId !== usuarioId) throw new ErroAutorizacao('AUTORIZACAO_NAO_ENCONTRADA')
    if (autorizacao.revogadaEm) {
      throw new ErroAutorizacao('AUTORIZACAO_JA_REVOGADA', 'Esta autorização já foi revogada.')
    }
    const agora = this.agora().toISOString()
    const revogada: AutorizacaoEdicao = { ...autorizacao, revogadaEm: agora, revogadaPor: usuarioId }
    await this.repositorio.salvarAutorizacaoEdicao(revogada)
    await this.repositorio.registrarAuditoriaComercial({
      id: randomUUID(),
      administradoraId: usuarioId,
      acao: 'edicao_revogada',
      alvo: usuarioId,
      detalhes: { por: 'dona', autorizacaoId: id, site: autorizacao.endereco, prazoEm: autorizacao.prazoEm },
      criadaEm: agora,
    })
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (usuario) void this.avisarAdministracao('edicao-revogada', revogada, usuario)
    return revogada
  }

  async listarParaAdministracao() {
    const [autorizacoes, usuarios] = await Promise.all([
      this.repositorio.listarAutorizacoesEdicao(),
      this.repositorio.listarUsuarios(),
    ])
    const porId = new Map(usuarios.map((usuario) => [usuario.id, usuario]))
    const agora = this.agora().toISOString()
    return autorizacoes.map((autorizacao) => {
      const cliente = porId.get(autorizacao.usuarioId)
      const situacao = autorizacao.revogadaEm ? 'revogada' : autorizacao.prazoEm > agora ? 'ativa' : 'vencida'
      return { ...autorizacao, situacao, cliente: { nome: cliente?.nome ?? 'Conta removida', email: cliente?.email ?? '' } }
    })
  }

  // Cada acesso administrativo confere a autorização do site: sem grant vigente, nada é lido nem gravado.
  private async siteAutorizado(endereco: string) {
    const portfolio = await this.repositorio.buscarPortfolioPorEndereco(endereco)
    if (!portfolio) throw new ErroAutorizacao('SITE_NAO_ENCONTRADO')
    const autorizacao = await this.repositorio.buscarAutorizacaoEdicaoAtiva(portfolio.id, this.agora().toISOString())
    if (!autorizacao) {
      throw new ErroAutorizacao('AUTORIZACAO_NECESSARIA', 'A dona do site não autorizou a edição deste site, ou a autorização venceu/foi revogada.')
    }
    return { portfolio, autorizacao }
  }

  async lerSite(administradoraId: string, endereco: string) {
    const { portfolio } = await this.siteAutorizado(endereco)
    return this.portfolios.buscarProprio(portfolio.usuarioId, portfolio.endereco)
  }

  async editarSite(administradoraId: string, endereco: string, dados: { revisaoEsperada: number; conteudo: PortfolioDocument; publicado: boolean }) {
    const { portfolio, autorizacao } = await this.siteAutorizado(endereco)
    // As mesmas regras da dona valem aqui: revisão, limites de publicação, assinatura e suspensão.
    const salvo = await this.portfolios.salvar(portfolio.usuarioId, dados.revisaoEsperada, dados.conteudo, dados.publicado, portfolio.endereco)
    const agora = this.agora().toISOString()
    await this.repositorio.registrarAuditoriaComercial({
      id: randomUUID(),
      administradoraId,
      acao: 'edicao_administrativa',
      alvo: portfolio.usuarioId,
      detalhes: { autorizacaoId: autorizacao.id, site: portfolio.endereco, publicado: dados.publicado, revisao: salvo.revisao },
      criadaEm: agora,
    })
    const dona = await this.repositorio.buscarUsuarioPorId(portfolio.usuarioId)
    if (dona) void this.avisarDona(salvo.endereco, dona)
    return salvo
  }

  private async avisarAdministracao(tipo: 'edicao-autorizada' | 'edicao-revogada', autorizacao: AutorizacaoEdicao, usuario: Usuario) {
    try {
      const enviador = this.opcoes.enviadorEmail
      if (!enviador?.estaConfigurado()) return
      const administradora = await this.repositorio.listarUsuarios().then((usuarios) => usuarios.find((item) => item.papel === 'administradora'))
      if (!administradora) return
      await enviador.enviar({
        para: administradora.email,
        tipo,
        autorizacao: { nome: usuario.nome, email: usuario.email, site: autorizacao.endereco, prazoEm: autorizacao.prazoEm },
      })
    } catch (erro) {
      console.warn({ operacao: tipo, situacao: 'aviso-falhou', mensagem: erro instanceof Error ? erro.message : 'erro desconhecido' }, 'Autorização registrada, mas o aviso à administradora falhou.')
    }
  }

  private async avisarDona(site: string, dona: Usuario) {
    try {
      const enviador = this.opcoes.enviadorEmail
      if (!enviador?.estaConfigurado()) return
      await enviador.enviar({ para: dona.email, tipo: 'edicao-administrativa', autorizacao: { site } })
    } catch (erro) {
      console.warn({ operacao: 'edicao-administrativa', situacao: 'aviso-falhou', mensagem: erro instanceof Error ? erro.message : 'erro desconhecido' }, 'Edição registrada, mas o aviso à dona do site falhou.')
    }
  }
}