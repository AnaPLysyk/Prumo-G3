import { randomUUID } from 'node:crypto'
import type { SolicitacaoServico, StatusSolicitacaoServico, Usuario } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import type { EnviadorEmail } from '../autenticacao/servico-email.js'

export class ErroServico extends Error {
  constructor(public readonly codigo: string, mensagem = codigo) {
    super(mensagem)
  }
}

const ID_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Transições que a administração pode fazer. Concluído e cancelado são estados finais:
// o histórico não é reescrito. Cancelar pelo cliente só vale enquanto "solicitado".
const TRANSICOES: Record<StatusSolicitacaoServico, StatusSolicitacaoServico[]> = {
  solicitado: ['em_andamento', 'concluido', 'cancelado'],
  em_andamento: ['concluido', 'cancelado'],
  concluido: [],
  cancelado: [],
}

// "Criação personalizada pela equipe G3" e variações com/sem acento contam como serviço de design.
const semAcentos = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export interface ServicosDoPlano {
  design: boolean
  manutencao: boolean
  limiteManutencao: number
}

// Solicitações de serviço: estrutura simples (sem CRM/kanban). A dona do site pede, a administração
// responde. A edição do site em si continua dependendo de autorização explícita (módulo próprio).
export class ServicoServicos {
  constructor(
    private readonly repositorio: RepositorioPlataforma,
    private readonly opcoes: { enviadorEmail?: EnviadorEmail; relogio?: () => Date } = {},
  ) {}

  private agora() { return this.opcoes.relogio ? this.opcoes.relogio() : new Date() }

  // Os serviços vêm do plano contratado (cópia guardada na assinatura): mudar a vitrine não muda o
  // contrato. Cortesia e trial não têm plano contratado; assinatura vencida ou pendente não dá serviço.
  private async servicosDoPlano(usuarioId: string): Promise<ServicosDoPlano> {
    const vazio: ServicosDoPlano = { design: false, manutencao: false, limiteManutencao: 0 }
    const assinatura = await this.repositorio.buscarAssinatura(usuarioId)
    if (!assinatura || assinatura.status === 'pendente') return vazio
    if (!assinatura.proximoVencimento || new Date(assinatura.proximoVencimento) <= this.agora()) return vazio
    const plano = await this.repositorio.buscarPlano(assinatura.planoId)
    if (!plano) return vazio
    const mencionaCriacao = plano.servicosInclusos.some((item) => semAcentos(item).includes('criacao'))
    return {
      design: plano.designDisponivel ?? (plano.valorCriacaoCentavos > 0 || mencionaCriacao),
      manutencao: plano.limiteManutencao > 0,
      limiteManutencao: plano.limiteManutencao,
    }
  }

  async minhasSolicitacoes(usuarioId: string) {
    const [servicos, solicitacoes] = await Promise.all([
      this.servicosDoPlano(usuarioId),
      this.repositorio.listarSolicitacoesServico(usuarioId),
    ])
    return {
      designDisponivel: servicos.design,
      manutencaoDisponivel: servicos.manutencao,
      limiteManutencao: servicos.limiteManutencao,
      solicitacoes,
    }
  }

  async solicitar(usuarioId: string, dados: { tipo?: unknown; descricao?: unknown; endereco?: unknown }) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario || usuario.papel === 'administradora') throw new ErroServico('CONTA_NAO_PERMITIDA')
    const tipo = dados.tipo
    if (tipo !== 'design' && tipo !== 'manutencao') throw new ErroServico('TIPO_INVALIDO')
    const descricao = typeof dados.descricao === 'string' ? dados.descricao.trim() : ''
    if (descricao.length < 10 || descricao.length > 1000) {
      throw new ErroServico('DESCRICAO_INVALIDA', 'Descreva o serviço em 10 a 1000 caracteres.')
    }
    const endereco = typeof dados.endereco === 'string' && dados.endereco.trim() ? dados.endereco.trim() : undefined
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId, endereco)
    if (!portfolio) throw new ErroServico('PORTFOLIO_NAO_ENCONTRADO')

    const servicos = await this.servicosDoPlano(usuarioId)
    if (tipo === 'design' && !servicos.design) throw new ErroServico('SERVICO_NAO_INCLUSO', 'A criação/design não está incluída no seu plano.')
    if (tipo === 'manutencao' && !servicos.manutencao) throw new ErroServico('SERVICO_NAO_INCLUSO', 'A manutenção não está incluída no seu plano.')

    const agora = this.agora().toISOString()
    const solicitacao: SolicitacaoServico = {
      id: randomUUID(),
      usuarioId,
      portfolioId: portfolio.id,
      endereco: portfolio.endereco,
      tipo,
      descricao,
      status: 'solicitado',
      criadaEm: agora,
      atualizadaEm: agora,
    }
    try {
      // Design: 1 aberta por site (guarda no repositório). Manutenção: limite de abertas do plano.
      await this.repositorio.criarSolicitacaoServico(solicitacao, tipo === 'manutencao' ? servicos.limiteManutencao : undefined)
    } catch (erro: any) {
      if (erro.message === 'SOLICITACAO_ABERTA') {
        throw new ErroServico('SOLICITACAO_ABERTA', 'Já existe uma solicitação de design em aberto para este site. Aguarde a conclusão ou cancele a anterior.')
      }
      if (erro.message === 'LIMITE_DE_SOLICITACOES') {
        throw new ErroServico('LIMITE_DE_SOLICITACOES', `Seu plano permite ${servicos.limiteManutencao} solicitações de manutenção em aberto. Conclua ou cancele uma antes de pedir outra.`)
      }
      throw erro
    }
    // A administração fica sabendo na hora; falha no aviso nunca desfaz a solicitação.
    void this.avisarAdministracao(solicitacao, usuario)
    return solicitacao
  }

  // A dona só cancela o que ainda não foi atendido; depois disso, a decisão é da administração.
  async cancelar(usuarioId: string, id: string) {
    if (!ID_UUID.test(id)) throw new ErroServico('SOLICITACAO_NAO_ENCONTRADA')
    const solicitacao = await this.repositorio.buscarSolicitacaoServico(id)
    if (!solicitacao || solicitacao.usuarioId !== usuarioId) throw new ErroServico('SOLICITACAO_NAO_ENCONTRADA')
    if (solicitacao.status !== 'solicitado') {
      throw new ErroServico('SOLICITACAO_NAO_CANCELAVEL', 'Só é possível cancelar uma solicitação ainda não atendida. Fale com a administração.')
    }
    const atualizada: SolicitacaoServico = { ...solicitacao, status: 'cancelado', atualizadaEm: this.agora().toISOString() }
    await this.repositorio.salvarSolicitacaoServico(atualizada)
    return atualizada
  }

  async listarParaAdministracao() {
    const [solicitacoes, usuarios] = await Promise.all([
      this.repositorio.listarSolicitacoesServico(),
      this.repositorio.listarUsuarios(),
    ])
    const porId = new Map(usuarios.map((usuario) => [usuario.id, usuario]))
    return solicitacoes.map((solicitacao) => {
      const cliente = porId.get(solicitacao.usuarioId)
      return { ...solicitacao, cliente: { nome: cliente?.nome ?? 'Conta removida', email: cliente?.email ?? '' } }
    })
  }

  async responder(administradora: { id: string }, id: string, dados: { status?: unknown; resposta?: unknown }) {
    if (!ID_UUID.test(id)) throw new ErroServico('SOLICITACAO_NAO_ENCONTRADA')
    const solicitacao = await this.repositorio.buscarSolicitacaoServico(id)
    if (!solicitacao) throw new ErroServico('SOLICITACAO_NAO_ENCONTRADA')
    const temStatus = dados.status !== undefined
    const temResposta = dados.resposta !== undefined
    if (!temStatus && !temResposta) throw new ErroServico('DADOS_INVALIDOS', 'Informe um novo status, uma resposta ou os dois.')

    let status = solicitacao.status
    if (temStatus) {
      const desejado = dados.status
      if (desejado !== 'em_andamento' && desejado !== 'concluido' && desejado !== 'cancelado') throw new ErroServico('STATUS_INVALIDO')
      // Repetir o status atual é permitido (ex.: só acrescentar uma resposta).
      if (desejado !== solicitacao.status && !TRANSICOES[solicitacao.status].includes(desejado)) {
        throw new ErroServico('TRANSICAO_INVALIDA', `Transição de "${solicitacao.status}" para "${desejado}" não é permitida.`)
      }
      status = desejado
    }
    let resposta = solicitacao.resposta
    if (temResposta) {
      const texto = typeof dados.resposta === 'string' ? dados.resposta.trim() : ''
      if (texto.length < 2 || texto.length > 1000) throw new ErroServico('RESPOSTA_INVALIDA', 'A resposta deve ter de 2 a 1000 caracteres.')
      resposta = texto
    }

    const agora = this.agora().toISOString()
    const atualizada: SolicitacaoServico = {
      ...solicitacao,
      status,
      resposta,
      atualizadaEm: agora,
      respondidaEm: agora,
      respondidaPor: administradora.id,
    }
    await this.repositorio.salvarSolicitacaoServico(atualizada)
    await this.repositorio.registrarAuditoriaComercial({
      id: randomUUID(),
      administradoraId: administradora.id,
      acao: 'servico_atualizado',
      alvo: solicitacao.usuarioId,
      detalhes: {
        solicitacaoId: id,
        site: solicitacao.endereco,
        tipo: solicitacao.tipo,
        antes: { status: solicitacao.status, resposta: solicitacao.resposta ?? null },
        depois: { status, resposta: resposta ?? null },
      },
      criadaEm: agora,
    })
    const cliente = await this.repositorio.buscarUsuarioPorId(solicitacao.usuarioId)
    if (cliente) void this.avisarCliente(atualizada, cliente)
    return atualizada
  }

  private async avisarAdministracao(solicitacao: SolicitacaoServico, usuario: Usuario) {
    try {
      const enviador = this.opcoes.enviadorEmail
      if (!enviador?.estaConfigurado()) return
      const administradora = await this.repositorio.listarUsuarios().then((usuarios) => usuarios.find((item) => item.papel === 'administradora'))
      if (!administradora) return
      await enviador.enviar({
        para: administradora.email,
        tipo: 'servico-solicitado',
        servico: { nome: usuario.nome, email: usuario.email, site: solicitacao.endereco, tipo: solicitacao.tipo, descricao: solicitacao.descricao },
      })
    } catch (erro) {
      console.warn({ operacao: 'servico-solicitado', situacao: 'aviso-falhou', mensagem: erro instanceof Error ? erro.message : 'erro desconhecido' }, 'Solicitação registrada, mas o aviso à administradora falhou.')
    }
  }

  private async avisarCliente(solicitacao: SolicitacaoServico, cliente: Usuario) {
    try {
      const enviador = this.opcoes.enviadorEmail
      if (!enviador?.estaConfigurado()) return
      await enviador.enviar({
        para: cliente.email,
        tipo: 'servico-atualizado',
        servico: { site: solicitacao.endereco, tipo: solicitacao.tipo, status: solicitacao.status, resposta: solicitacao.resposta },
      })
    } catch (erro) {
      console.warn({ operacao: 'servico-atualizado', situacao: 'aviso-falhou', mensagem: erro instanceof Error ? erro.message : 'erro desconhecido' }, 'Solicitação atualizada, mas o aviso à dona do site falhou.')
    }
  }
}