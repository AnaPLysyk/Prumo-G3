import { resumirSite, nomeDoSite, alteracoesNoResumo, type ResumoDeSitePersistido } from '../../site-publico/resumo-de-site.js'
import type {IntervaloSite} from '../../site-publico/desempenho-periodo.js'
import { randomUUID } from 'node:crypto'
import { Pool, type PoolClient } from 'pg'
import {resumirEventos,type EventoSite,type ResumoEventoSite} from '../../site-publico/desempenho-tipos.js'
import type {
  Assinatura,
  ConfiguracaoPix,
  CampanhaComercial,
  CupomComercial,
  RegraComunicacaoComercial,
  ConfiguracaoInfraestrutura,
  ContagemDeSites,
  Cortesia,
  DestinoDoSalvamento,
  EventoDeAuditoriaComercial,
  PapelUsuario,
  Pagamento,
  Plano,
  StatusDoPagamento,
  LinhaDeExemplo,
  LinhaDeSiteAdministrativo,
  SuspensaoDeSite,
  PortfolioUsuario,
  DesafioCodigoAutenticacao,
  EstadoOAuthGoogle,
  EventoEnvioEmail,
  FiltroContatos,
  FiltroEventosEnvioEmail,
  MensagemContato,
  PeriodoGratuito,
  ResultadoCodigoAutenticacao,
  SessaoUsuario,
  SolicitacaoServico,
  AutorizacaoEdicao,
  StatusUsuario,
  SuspensaoAdministrativa,
  TicketLoginGoogle,
  TipoCodigoAutenticacao,
  Usuario,
} from '../contratos.js'
import { DOMINIO_DAS_CONTAS_DE_EXEMPLO } from '../contratos.js'
import type { PortfolioDocument } from '../tipos.js'

export interface SaudeDoBanco {
  tipo: 'memoria' | 'postgres'
  ok: boolean
  latenciaMs: number
  erro?: string
}

export type MetadadosPortfolioPublicado = Pick<PortfolioUsuario, 'id' | 'usuarioId' | 'endereco' | 'revisao' | 'atualizadoEm' | 'emExemplos'>

export interface RepositorioPlataforma {
  registrarEventoSite(evento:EventoSite):Promise<void>
  resumoEventoSite(ids:string[],intervalos:IntervaloSite[],detalhes:boolean,limiteRegistros?:number):Promise<ResumoEventoSite>

  /** Consulta mínima com limite de tempo: diz se a persistência está respondendo agora. */
  verificarSaude(): Promise<SaudeDoBanco>
  buscarUsuarioPorEmail(email: string): Promise<Usuario | undefined>
  buscarUsuarioPorId(id: string): Promise<Usuario | undefined>
  listarUsuarios(): Promise<Usuario[]>
  criarUsuarioComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario): Promise<void>
  atualizarEmailUsuario(usuarioId: string, email: string): Promise<void>
  atualizarSenha(usuarioId: string, senhaHash: string): Promise<void>
  atualizarNomeUsuario(usuarioId: string, nome: string): Promise<void>
  /** Apaga a conta e tudo que é dela (site, sessões, vínculo Google). No PostgreSQL o ON DELETE CASCADE faz o resto. */
  excluirUsuario(usuarioId: string): Promise<void>
  atualizarStatusUsuario(usuarioId: string, status: StatusUsuario): Promise<void>
  // Promove ou rebaixa a conta (administradora ou comum). Quem chama encerra as sessões, porque o papel vai dentro do token.
  atualizarPapelUsuario(usuarioId: string, papel: PapelUsuario): Promise<void>
  /** Sem endereço, devolve o site mais antigo da conta (o principal). */
  buscarPortfolioPorUsuario(usuarioId: string, endereco?: string): Promise<PortfolioUsuario | undefined>
  /** Todos os sites da conta, do mais antigo para o mais novo. */
  listarPortfoliosDoUsuario(usuarioId: string): Promise<PortfolioUsuario[]>
  listarResumosDoUsuario(usuarioId: string): Promise<ResumoDeSitePersistido[]>
  // Com limiteDeSites, a contagem e a criação são atômicas: lança LIMITE_DE_SITES se a conta já atingiu o limite.
  criarPortfolio(portfolio: PortfolioUsuario, limiteDeSites?: number): Promise<void>
  excluirPortfolio(usuarioId: string, endereco: string): Promise<void>
  buscarPortfolioPublicado(endereco: string): Promise<PortfolioUsuario | undefined>
  buscarMetadadosPortfolioPublicado(endereco: string): Promise<MetadadosPortfolioPublicado | undefined>
  /** Site pelo endereço atual, publicado ou rascunho, de qualquer conta (uso administrativo com autorização). */
  buscarPortfolioPorEndereco(endereco: string): Promise<PortfolioUsuario | undefined>
  salvarPortfolio(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
    endereco?: string,
    // Só vale ao publicar: a contagem dos sites publicados da conta e a gravação acontecem juntas,
    // então publicações simultâneas não passam do limite. Lança LIMITE_DE_PUBLICACAO.
    limiteDePublicados?: number,
  ): Promise<PortfolioUsuario>
  definirEmExemplos(usuarioId: string, valor: boolean, endereco?: string): Promise<void>
  /** Todos os sites publicados de contas ativas, exceto os que o dono ocultou. */
  listarExemplos(): Promise<LinhaDeExemplo[]>
  /** Endereço público livre: considera sites ativos e aliases de outras contas. O próprio alias pode ser reutilizado. */
  enderecoDisponivel(endereco: string, portfolioId?: string): Promise<boolean>
  /** Troca o endereço público de um site da conta; o antigo vira alias do mesmo site (não apropriável por outra conta). */
  renomearEndereco(usuarioId: string, enderecoAtual: string | undefined, novoEndereco: string): Promise<PortfolioUsuario>
  /** Endereços antigos que continuam apontando para o site, do mais antigo para o mais novo. */
  listarAliases(portfolioId: string): Promise<string[]>
  criarSessao(sessao: SessaoUsuario): Promise<void>
  sessaoAtiva(sessaoId: string, usuarioId: string, papel: PapelUsuario): Promise<boolean>
  listarSessoes(usuarioId: string): Promise<SessaoUsuario[]>
  encerrarSessao(sessaoId: string, usuarioId: string): Promise<void>
  encerrarSessoesDoUsuario(usuarioId: string): Promise<void>
  criarCodigoAutenticacao(desafio: DesafioCodigoAutenticacao): Promise<boolean>
  verificarCodigoAutenticacao(
    email: string,
    tipo: TipoCodigoAutenticacao,
    codigoHash: string,
  ): Promise<ResultadoCodigoAutenticacao>
  redefinirSenhaComCodigo(email: string, codigoHash: string, senhaHash: string): Promise<string | undefined>
  removerCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao): Promise<void>
  /** Limites de tentativa e de envio ficam no banco: reiniciar o serviço não zera a proteção. */
  registrarTentativaAutenticacao(chave: string): Promise<void>
  contarTentativasAutenticacao(chave: string, janelaMs: number): Promise<number>
  limparTentativasAutenticacao(chave: string): Promise<void>
  registrarEventoEnvioEmail(evento: EventoEnvioEmail): Promise<void>
  contarEventosEnvioEmail(filtro: FiltroEventosEnvioEmail): Promise<number>
  /** Formulário de contato dos sites publicados. Apagar o site apaga as mensagens dele. */
  criarContato(contato: MensagemContato): Promise<void>
  buscarContato(id: string): Promise<MensagemContato | undefined>
  /** Mais recentes primeiro. `total` ignora a paginação. */
  listarContatos(portfolioId: string, limite: number, deslocamento: number): Promise<{ itens: MensagemContato[]; total: number }>
  contarContatos(filtro: FiltroContatos): Promise<number>
  definirContatoLido(id: string, lida: boolean): Promise<MensagemContato | undefined>
  marcarAvisoDeContatoEnviado(id: string): Promise<void>
  /** Planos, assinaturas, pagamentos e cortesias (módulo comercial). Valores em centavos. */
  listarPlanos(): Promise<Plano[]>
  buscarPlano(id: string): Promise<Plano | undefined>
  salvarPlano(plano: Plano): Promise<void>
  criarPlano(plano: Plano): Promise<boolean>
  contarGeracoesIA(chave: string): Promise<number>
  reservarGeracaoIA(cotas: {chave:string; limite:number}[]): Promise<boolean>
  buscarAssinatura(usuarioId: string): Promise<Assinatura | undefined>
  listarAssinaturas(): Promise<Assinatura[]>
  /** Cria ou atualiza a assinatura da conta (uma por conta). */
  salvarAssinatura(assinatura: Assinatura): Promise<void>
  criarPagamento(pagamento: Pagamento): Promise<void>
  criarCobranca(assinatura: Assinatura, pagamento: Pagamento, primeiraCompra: boolean): Promise<'criada' | 'aberta' | 'cupom_invalido'>
  buscarPagamento(id: string): Promise<Pagamento | undefined>
  /** Mais recentes primeiro; sem usuário, de todas as contas. */
  listarPagamentos(usuarioId?: string): Promise<Pagamento[]>
  /**
   * Muda o status do pagamento só se ele ainda estiver em `de`. Devolve false quando outro evento já o
   * mudou: é isso que torna eventos duplicados do provedor inofensivos.
   */
  transicionarPagamento(id: string, de: StatusDoPagamento, para: StatusDoPagamento, referenciaExterna?: string, pagoEm?: string): Promise<boolean>
  encerrarPagamento(id: string, encerradoEm: string): Promise<boolean>
  informarPagamento(id: string, usuarioId: string, informadoEm: string, nomePagador: string): Promise<boolean>
  registrarAceiteDaAssinatura(id: string, usuarioId: string, aceiteEm: string): Promise<boolean>
  /** Grava o txid da cobrança só se ela ainda não tem um (solicitações abertas criadas antes do txid existir). */
  definirTxidSeAusente(id: string, txid: string): Promise<boolean>
  /**
   * Confirma pagamento e soma o período à assinatura na mesma transação. A referência bancária é
   * registrada junto e não pode ter aprovado outra cobrança ('referencia_em_uso').
   */
  confirmarPagamentoManual(id: string, administradoraId: string, confirmadoEm: string, diasDeAcesso: number, referenciaBancaria: string): Promise<'confirmado' | 'duplicado' | 'nao_informado' | 'referencia_em_uso'>
  buscarComunicacoes(): Promise<RegraComunicacaoComercial[] | null>
  salvarComunicacoes(regras:RegraComunicacaoComercial[]): Promise<void>
  listarCupons(): Promise<CupomComercial[]>
  buscarCupom(codigo: string): Promise<CupomComercial | undefined>
  salvarCupom(cupom: CupomComercial): Promise<void>
  buscarCampanhaComercial(): Promise<CampanhaComercial | null>
  salvarCampanhaComercial(campanha: CampanhaComercial): Promise<void>
  buscarConfiguracaoPix(): Promise<ConfiguracaoPix>
  salvarConfiguracaoPix(configuracao: ConfiguracaoPix): Promise<void>
  buscarConfiguracaoInfraestrutura(): Promise<ConfiguracaoInfraestrutura>
  salvarConfiguracaoInfraestrutura(configuracao: ConfiguracaoInfraestrutura): Promise<void>
  buscarCortesiaAtiva(usuarioId: string): Promise<Cortesia | undefined>
  /** Histórico completo (ativas e revogadas); sem usuário, de todas as contas. */
  listarCortesias(usuarioId?: string): Promise<Cortesia[]>
  /** Cria a cortesia ou grava a revogação dela. */
  salvarCortesia(cortesia: Cortesia): Promise<void>
  registrarAuditoriaComercial(evento: EventoDeAuditoriaComercial): Promise<void>
  listarAuditoriaComercial(): Promise<EventoDeAuditoriaComercial[]>
  contarSitesPorUsuario(): Promise<Record<string, ContagemDeSites>>
  /** Período gratuito (trial) da conta: nasce na primeira publicação e nunca recomeça. */
  buscarPeriodoGratuito(usuarioId: string): Promise<PeriodoGratuito | undefined>
  listarPeriodosGratuitos(): Promise<PeriodoGratuito[]>
  /** Insere só se a conta ainda não tem período (devolve false quando já existe): o trial nunca reinicia. */
  iniciarPeriodoGratuito(periodo: PeriodoGratuito): Promise<boolean>
  /** Reserva o marco (7/3/1 dias) antes do envio; false = já enviado, não reenviar. */
  registrarNotificacaoVencimento(usuarioId: string, marco: string, enviadaEm: string): Promise<boolean>
  buscarSuspensaoAdministrativa(usuarioId: string): Promise<SuspensaoAdministrativa | undefined>
  listarSuspensoesAdministrativas(): Promise<SuspensaoAdministrativa[]>
  /** Cria a suspensão ou grava a reativação dela (uma por conta). */
  salvarSuspensaoAdministrativa(suspensao: SuspensaoAdministrativa): Promise<void>
  /** Data da sessão mais recente de cada conta (último acesso). Contas que nunca entraram não aparecem. */
  ultimosAcessos(): Promise<Record<string, string>>
  /** Todos os sites da plataforma, sem o conteúdo (aba Sites da administração). */
  listarSitesAdministrativos(): Promise<LinhaDeSiteAdministrativo[]>
  buscarSuspensaoDeSite(portfolioId: string): Promise<SuspensaoDeSite | undefined>
  listarSuspensoesDeSites(): Promise<SuspensaoDeSite[]>
  /** Cria a suspensão do site ou grava a reativação dela (uma por site). */
  salvarSuspensaoDeSite(suspensao: SuspensaoDeSite): Promise<void>
  /** Solicitações de serviço (design/manutenção): a dona pede, a administração responde. */
  /**
   * Guardas atômicas: design tem no máximo 1 solicitação aberta por site (lança SOLICITACAO_ABERTA);
   * com limiteAbertas, a contagem de abertas do mesmo tipo da conta e a criação acontecem juntas
   * (lança LIMITE_DE_SOLICITACOES). Aberta = solicitado ou em_andamento.
   */
  criarSolicitacaoServico(solicitacao: SolicitacaoServico, limiteAbertas?: number): Promise<void>
  buscarSolicitacaoServico(id: string): Promise<SolicitacaoServico | undefined>
  /** Mais recentes primeiro; sem usuário, de todas as contas (área da administradora). */
  listarSolicitacoesServico(usuarioId?: string): Promise<SolicitacaoServico[]>
  /** Grava a resposta/mudança de status da administração (upsert por id). */
  salvarSolicitacaoServico(solicitacao: SolicitacaoServico): Promise<void>
  /** Autorização explícita de edição por site: a dona concede com prazo e revoga quando quiser. */
  /**
   * No máximo 1 autorização não revogada por site: lança AUTORIZACAO_JA_ATIVA se ainda houver uma
   * vigente. Uma autorização já vencida (prazoEm <= agora) é marcada como revogada na mesma operação,
   * abrindo espaço para a nova. `agora` vem do relógio do serviço (ISO).
   */
  criarAutorizacaoEdicao(autorizacao: AutorizacaoEdicao, agora: string): Promise<void>
  buscarAutorizacaoEdicao(id: string): Promise<AutorizacaoEdicao | undefined>
  /** Autorização válida do site: não revogada e com prazoEm > agora. Sem ela, não há edição administrativa. */
  buscarAutorizacaoEdicaoAtiva(portfolioId: string, agora: string): Promise<AutorizacaoEdicao | undefined>
  /** Mais recentes primeiro; sem usuário, de todas as contas (área da administradora). */
  listarAutorizacoesEdicao(usuarioId?: string): Promise<AutorizacaoEdicao[]>
  /** Grava a revogação (upsert por id). */
  salvarAutorizacaoEdicao(autorizacao: AutorizacaoEdicao): Promise<void>
  buscarUsuarioPorGoogle(subject: string): Promise<Usuario | undefined>
  vincularGoogle(usuarioId: string, subject: string, email: string): Promise<void>
  criarUsuarioGoogleComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario, subject: string): Promise<void>
  criarEstadoOAuthGoogle(estado: EstadoOAuthGoogle): Promise<void>
  consumirEstadoOAuthGoogle(hashEstado: string): Promise<EstadoOAuthGoogle | undefined>
  criarTicketLoginGoogle(ticket: TicketLoginGoogle): Promise<void>
  consumirTicketLoginGoogle(hashTicket: string): Promise<string | undefined>
  criarDesafioMfa(usuarioId: string, hash: string, expiraEm: string): Promise<boolean>
  buscarDesafioMfa(hash: string): Promise<string | undefined>
  verificarDesafioMfa(hash: string, passo: number | null): Promise<boolean>
  consumirRecuperacaoMfa(hash: string, codigoHash: string | null): Promise<boolean>
  fechar(): Promise<void>
}

const copiar = <T>(valor: T): T => structuredClone(valor)

// Mesma retenção usada nas tabelas do PostgreSQL, para os dois repositórios se comportarem igual.
const RETENCAO_TENTATIVAS_MS = 24 * 60 * 60 * 1000
const RETENCAO_EVENTOS_ENVIO_MS = 7 * 24 * 60 * 60 * 1000

// Mesmos planos que as migrações 009, 014 e 018 criam no PostgreSQL. Valores mensais editáveis.
// O plano Profissional, descontinuado, fica indisponível para novas contratações; assinaturas existentes não mudam.
const planosIniciais = (): Plano[] => {
  const agora = new Date().toISOString()
  return [
    { id: 'gratuito', nome: 'Gratuito', descricao: 'Criar, editar e salvar rascunhos à vontade. A primeira publicação inaugura 30 dias de período gratuito com 1 site no ar.', valorCentavos: 0, periodicidade: 'mensal', limiteSitesPublicados: 0, valorCriacaoCentavos: 0, limiteManutencao: 0, servicosInclusos: [], disponivel: true, atualizadoEm: agora },
    { id: 'profissional', nome: 'Profissional', descricao: 'Tudo do Gratuito, mais a publicação de um site com hospedagem e endereço público exclusivo.', valorCentavos: 2990, periodicidade: 'mensal', limiteSitesPublicados: 1, valorCriacaoCentavos: 0, limiteManutencao: 0, servicosInclusos: [], disponivel: false, atualizadoEm: agora },
    { id: 'essencial', nome: 'Site no ar', descricao: 'Mantenha um site publicado no Prumo e continue editando e republicando quando quiser.', valorCentavos: 1990, periodicidade: 'mensal', limiteSitesPublicados: 1, valorCriacaoCentavos: 0, limiteManutencao: 0, servicosInclusos: ['Hospedagem incluída', 'Endereço público no Prumo', 'Edições e republicações'], disponivel: true, atualizadoEm: agora },
    { id: 'designer', nome: 'Sob medida', descricao: 'Tudo do Essencial, mais criação inicial personalizada e identidade visual pela equipe G3. A criação é orçada e cobrada à parte da mensalidade.', valorCentavos: 4990, periodicidade: 'mensal', limiteSitesPublicados: 1, valorCriacaoCentavos: 0, limiteManutencao: 0, servicosInclusos: ['Tudo do Essencial', 'Criação personalizada pela equipe G3', 'Identidade visual personalizada', 'Editor do proprietário'], disponivel: false, atualizadoEm: agora },
    { id: 'designer-manutencao', nome: 'Sob medida + manutenção', descricao: 'Tudo do Sob medida, mais manutenção de conteúdo com solicitações acompanhadas pela plataforma.', valorCentavos: 9990, periodicidade: 'mensal', limiteSitesPublicados: 1, valorCriacaoCentavos: 0, limiteManutencao: 4, servicosInclusos: ['Tudo do Sob medida', 'Criação personalizada pela equipe G3', 'Manutenção de conteúdo', 'Solicitações pela plataforma'], disponivel: false, atualizadoEm: agora },
  ]
}

export const configuracaoInicialDaInfraestrutura = (): ConfiguracaoInfraestrutura => ({
  itens: [
    { id: 'aplicacao', categoria: 'Aplicação', nome: 'Frontend e API', provedor: 'Render Web Service', descricao: 'O React e a API Fastify são entregues pelo mesmo serviço na homologação.' },
    { id: 'banco', categoria: 'Dados', nome: 'Banco de dados', provedor: 'Neon PostgreSQL', descricao: 'Persistência principal com migrations versionadas no repositório.' },
    { id: 'email', categoria: 'Comunicação', nome: 'E-mails transacionais', provedor: 'Brevo', descricao: 'Confirmação de conta, códigos de acesso e avisos do serviço.' },
    { id: 'codigo', categoria: 'Código', nome: 'Repositório e versões', provedor: 'GitHub', descricao: 'Código-fonte, histórico de mudanças e branches do projeto.' },
    { id: 'ci', categoria: 'Qualidade', nome: 'Integração contínua', provedor: 'GitHub Actions', descricao: 'Builds e testes automáticos antes da evolução dos ambientes.' },
    { id: 'pagamento', categoria: 'Comercial', nome: 'Pagamentos', provedor: 'Pix manual', descricao: 'A administradora confere o recebimento antes de ativar a assinatura.' },
  ],
  observacoes: 'Ambiente atual de homologação. Atualize este inventário quando algum provedor ou responsabilidade mudar.',
  atualizadoEm: new Date().toISOString(),
})

// Para o visitante e para a galeria, o "conteúdo" do site é a versão publicada, não o rascunho.
function comVersaoPublicada(portfolio: PortfolioUsuario): PortfolioUsuario {
  const { conteudoPublicado, conteudo, ...resto } = portfolio
  return { ...resto, conteudo: copiar(conteudoPublicado ?? conteudo) }
}

export class RepositorioPlataformaEmMemoria implements RepositorioPlataforma {
  private eventosSite = new Map<string,EventoSite>()
  async registrarEventoSite(e:EventoSite){if(!this.portfolios.has(e.portfolioId))return;const chave=e.portfolioId+":"+e.id;if(this.eventosSite.has(chave))return;this.eventosSite.set(chave,e)}
  async resumoEventoSite(ids:string[],intervalos:IntervaloSite[],detalhes:boolean,limiteRegistros=100){const conjunto=new Set(ids);return resumirEventos([...this.eventosSite.values()].filter(e=>conjunto.has(e.portfolioId)&&intervalos.some(i=>e.criadoEm>=i.inicio&&e.criadoEm<i.fim)),detalhes,limiteRegistros,intervalos)}

  private usuarios = new Map<string, Usuario>()
  private portfolios = new Map<string, PortfolioUsuario>()
  private sessoes = new Map<string, SessaoUsuario>()
  private codigos = new Map<string, DesafioCodigoAutenticacao & { tentativas: number; criadoEm: string; consumido: boolean }>()
  private identidadesGoogle = new Map<string, { usuarioId: string; email: string }>()
  private estadosGoogle = new Map<string, EstadoOAuthGoogle & { consumido: boolean }>()
  private ticketsGoogle = new Map<string, TicketLoginGoogle & { consumido: boolean }>()
  private recuperacoesMfa = new Set<string>()
  private desafiosMfa = new Map<string, { hash: string; expiraEm: string; tentativas: number; consumido: boolean; ultimoPasso: number | null }>()
  private tentativasAutenticacao = new Map<string, number[]>()
  private eventosEnvioEmail: (EventoEnvioEmail & { criadoEm: number })[] = []
  private contatos = new Map<string, MensagemContato>()
  private cotasIA = new Map<string,number>()
  private planos = new Map<string, Plano>(planosIniciais().map((plano) => [plano.id, plano]))
  private assinaturas = new Map<string, Assinatura>()
  private pagamentos = new Map<string, Pagamento>()
  private configuracaoPix: ConfiguracaoPix = { chave: '', nomeRecebedor: '', cidade: '', qrCode: '', atualizadoEm: new Date().toISOString() }
  private configuracaoInfraestrutura: ConfiguracaoInfraestrutura = configuracaoInicialDaInfraestrutura()
  private campanhaComercial: CampanhaComercial | null = null
  private cupons = new Map<string, CupomComercial>()
  private comunicacoes:RegraComunicacaoComercial[] | null=null
  private cortesias = new Map<string, Cortesia>()
  private auditoriaComercial: EventoDeAuditoriaComercial[] = []
  private periodosGratuitos = new Map<string, PeriodoGratuito>()
  private notificacoesVencimento = new Map<string, string>()
  private suspensoes = new Map<string, SuspensaoAdministrativa>()
  private suspensoesDeSites = new Map<string, SuspensaoDeSite>()
  private criadosEm = new Map<string, string>()
  private solicitacoesServico = new Map<string, SolicitacaoServico>()
  private autorizacoesEdicao = new Map<string, AutorizacaoEdicao>()
  private aliasesEndereco = new Map<string, { portfolioId: string; usuarioId: string; criadoEm: string }>()

  async verificarSaude(): Promise<SaudeDoBanco> {
    return { tipo: 'memoria', ok: true, latenciaMs: 0 }
  }

  async buscarUsuarioPorEmail(email: string) {
    const usuario = [...this.usuarios.values()].find((item) => item.email === email)
    return usuario ? copiar(usuario) : undefined
  }

  async buscarUsuarioPorId(id: string) {
    const usuario = this.usuarios.get(id)
    return usuario ? copiar(usuario) : undefined
  }

  async listarUsuarios() {
    return [...this.usuarios.values()].map(copiar)
  }

  async criarUsuarioComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario) {
    if (await this.buscarUsuarioPorEmail(usuario.email)) throw new Error('EMAIL_EM_USO')
    if ([...this.portfolios.values()].some((item) => item.endereco === portfolio.endereco) || this.aliasesEndereco.has(portfolio.endereco)) {
      throw new Error('ENDERECO_EM_USO')
    }
    this.usuarios.set(usuario.id, copiar(usuario))
    this.portfolios.set(portfolio.id, copiar(portfolio))
    this.criadosEm.set(portfolio.id, new Date().toISOString())
  }

  async atualizarSenha(usuarioId: string, senhaHash: string) {
    const usuario = this.usuarios.get(usuarioId)
    if (!usuario) return
    this.usuarios.set(usuarioId, { ...usuario, senhaHash })
  }

  async atualizarNomeUsuario(usuarioId: string, nome: string) {
    const usuario = this.usuarios.get(usuarioId)
    if (usuario) this.usuarios.set(usuarioId, { ...usuario, nome })
  }

  async excluirUsuario(usuarioId: string) {
    this.usuarios.delete(usuarioId)
    for (const [chave, portfolio] of this.portfolios) {
      if (portfolio.usuarioId !== usuarioId) continue
      this.portfolios.delete(chave)
      this.apagarContatosDoPortfolio(portfolio.id)
    for(const [chave,e] of this.eventosSite)if(e.portfolioId===portfolio.id)this.eventosSite.delete(chave)
      this.apagarAliasesDoPortfolio(portfolio.id)
      this.apagarSolicitacoesDoPortfolio(portfolio.id)
      this.apagarAutorizacoesDoPortfolio(portfolio.id)
    }
    for (const [chave, sessao] of this.sessoes) if (sessao.usuarioId === usuarioId) this.sessoes.delete(chave)
    for (const [chave, identidade] of this.identidadesGoogle) if (identidade.usuarioId === usuarioId) this.identidadesGoogle.delete(chave)
    this.assinaturas.delete(usuarioId)
    for (const [chave, pagamento] of this.pagamentos) if (pagamento.usuarioId === usuarioId) this.pagamentos.delete(chave)
    for (const [chave, cortesia] of this.cortesias) if (cortesia.usuarioId === usuarioId) this.cortesias.delete(chave)
  }

  async atualizarEmailUsuario(usuarioId: string, email: string) {
    const usuario = this.usuarios.get(usuarioId)
    if (!usuario) return
    if (await this.buscarUsuarioPorEmail(email)) throw new Error('EMAIL_EM_USO')
    this.usuarios.set(usuarioId, { ...usuario, email })
  }

  async atualizarStatusUsuario(usuarioId: string, status: StatusUsuario) {
    const usuario = this.usuarios.get(usuarioId)
    if (!usuario) return
    this.usuarios.set(usuarioId, { ...usuario, status })
  }

  async atualizarPapelUsuario(usuarioId: string, papel: PapelUsuario) {
    const usuario = this.usuarios.get(usuarioId)
    if (!usuario) return
    this.usuarios.set(usuarioId, { ...usuario, papel })
  }

  private acharPortfolio(usuarioId: string, endereco?: string) {
    return [...this.portfolios.values()].find(
      (item) => item.usuarioId === usuarioId && (!endereco || item.endereco === endereco),
    )
  }

  async buscarPortfolioPorUsuario(usuarioId: string, endereco?: string) {
    const portfolio = this.acharPortfolio(usuarioId, endereco)
    return portfolio ? copiar(portfolio) : undefined
  }

  async listarResumosDoUsuario(usuarioId:string){
    return [...this.portfolios.values()].filter(p=>p.usuarioId===usuarioId).map(resumirSite)
  }

  async listarPortfoliosDoUsuario(usuarioId: string) {
    return [...this.portfolios.values()].filter((item) => item.usuarioId === usuarioId).map(copiar)
  }

  async criarPortfolio(portfolio: PortfolioUsuario, limiteDeSites?: number) {
    if ([...this.portfolios.values()].some((item) => item.endereco === portfolio.endereco) || this.aliasesEndereco.has(portfolio.endereco)) {
      throw new Error('ENDERECO_EM_USO')
    }
    if (limiteDeSites !== undefined) {
      const total = [...this.portfolios.values()].filter((item) => item.usuarioId === portfolio.usuarioId).length
      if (total >= limiteDeSites) throw new Error('LIMITE_DE_SITES')
    }
    this.portfolios.set(portfolio.id, copiar(portfolio))
    this.criadosEm.set(portfolio.id, new Date().toISOString())
  }

  async excluirPortfolio(usuarioId: string, endereco: string) {
    const portfolio = this.acharPortfolio(usuarioId, endereco)
    if (!portfolio) return
    this.portfolios.delete(portfolio.id)
    this.apagarContatosDoPortfolio(portfolio.id)
    for(const [chave,e] of this.eventosSite)if(e.portfolioId===portfolio.id)this.eventosSite.delete(chave)
    this.apagarAliasesDoPortfolio(portfolio.id)
    this.apagarSolicitacoesDoPortfolio(portfolio.id)
    this.apagarAutorizacoesDoPortfolio(portfolio.id)
  }

  private apagarContatosDoPortfolio(portfolioId: string) {
    for (const [id, contato] of this.contatos) if (contato.portfolioId === portfolioId) this.contatos.delete(id)
  }

  private apagarSolicitacoesDoPortfolio(portfolioId: string) {
    for (const [id, solicitacao] of this.solicitacoesServico) if (solicitacao.portfolioId === portfolioId) this.solicitacoesServico.delete(id)
  }

  private apagarAutorizacoesDoPortfolio(portfolioId: string) {
    for (const [id, autorizacao] of this.autorizacoesEdicao) if (autorizacao.portfolioId === portfolioId) this.autorizacoesEdicao.delete(id)
  }

  private apagarAliasesDoPortfolio(portfolioId: string) {
    for (const [endereco, alias] of this.aliasesEndereco) if (alias.portfolioId === portfolioId) this.aliasesEndereco.delete(endereco)
  }

  async buscarMetadadosPortfolioPublicado(endereco: string): Promise<MetadadosPortfolioPublicado | undefined> {
    const p = [...this.portfolios.values()].find(item => item.endereco === endereco && item.publicado && item.conteudoPublicado) ?? this.portfolioDoAlias(endereco)
    if (!p) return undefined
    return { id:p.id, usuarioId:p.usuarioId, endereco:p.endereco, revisao:p.revisao, atualizadoEm:p.atualizadoEm, emExemplos:p.emExemplos }
  }

  async buscarPortfolioPublicado(endereco: string) {
    const portfolio = [...this.portfolios.values()].find(
      (item) => item.endereco === endereco && item.publicado && item.conteudoPublicado,
    ) ?? this.portfolioDoAlias(endereco)
    return portfolio ? comVersaoPublicada(portfolio) : undefined
  }

  // Endereço antigo (alias) resolve para o site atual, desde que ele continue publicado.
  private portfolioDoAlias(endereco: string) {
    const alias = this.aliasesEndereco.get(endereco)
    if (!alias) return undefined
    const portfolio = this.portfolios.get(alias.portfolioId)
    return portfolio?.publicado && portfolio.conteudoPublicado ? portfolio : undefined
  }

  async buscarPortfolioPorEndereco(endereco: string) {
    const portfolio = [...this.portfolios.values()].find((item) => item.endereco === endereco)
    return portfolio ? copiar(portfolio) : undefined
  }

  async enderecoDisponivel(endereco: string, portfolioId?: string) {
    const emUsoPorSite = [...this.portfolios.values()].some((item) => item.endereco === endereco && item.id !== portfolioId)
    const alias = this.aliasesEndereco.get(endereco)
    return !emUsoPorSite && (!alias || alias.portfolioId === portfolioId)
  }

  async renomearEndereco(usuarioId: string, enderecoAtual: string | undefined, novoEndereco: string) {
    const atual = this.acharPortfolio(usuarioId, enderecoAtual)
    if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
    if (atual.endereco === novoEndereco) return copiar(atual)
    if (!(await this.enderecoDisponivel(novoEndereco, atual.id))) throw new Error('ENDERECO_EM_USO')
    // O endereço antigo fica reservado para este site; um alias próprio do mesmo endereço é absorvido.
    this.aliasesEndereco.delete(novoEndereco)
    this.aliasesEndereco.set(atual.endereco, { portfolioId: atual.id, usuarioId, criadoEm: new Date().toISOString() })
    const salvo = { ...atual, endereco: novoEndereco }
    this.portfolios.set(atual.id, salvo)
    return copiar(salvo)
  }

  async listarAliases(portfolioId: string) {
    return [...this.aliasesEndereco.entries()]
      .filter(([, alias]) => alias.portfolioId === portfolioId)
      .sort((a, b) => a[1].criadoEm.localeCompare(b[1].criadoEm))
      .map(([endereco]) => endereco)
  }

  async salvarPortfolio(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
    endereco?: string,
    limiteDePublicados?: number,
  ) {
    const atual = this.acharPortfolio(usuarioId, endereco)
    if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
    if (atual.revisao !== revisaoEsperada) throw new Error('CONFLITO_REVISAO')
    if (destino === 'publicar' && limiteDePublicados !== undefined && !atual.publicado) {
      const publicados = [...this.portfolios.values()].filter((item) => item.usuarioId === usuarioId && item.publicado).length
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
    this.portfolios.set(atual.id, salvo)
    return copiar(salvo)
  }

  async definirEmExemplos(usuarioId: string, valor: boolean, endereco?: string) {
    const atual = this.acharPortfolio(usuarioId, endereco)
    if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
    this.portfolios.set(atual.id, { ...atual, emExemplos: valor })
  }

  async listarExemplos(): Promise<LinhaDeExemplo[]> {
    const linhas: LinhaDeExemplo[] = []
    for (const portfolio of this.portfolios.values()) {
      const usuario = this.usuarios.get(portfolio.usuarioId)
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
  }

  async criarSessao(sessao: SessaoUsuario) {
    this.sessoes.set(sessao.id, copiar({ ...sessao, criadoEm: sessao.criadoEm ?? new Date().toISOString() }))
  }

  async sessaoAtiva(sessaoId: string, usuarioId: string, papel: PapelUsuario) {
    const usuario = this.usuarios.get(usuarioId)
    const sessao = this.sessoes.get(sessaoId)
    return Boolean(
      usuario?.status === 'ativo' && usuario.papel === papel &&
        sessao &&
        sessao.usuarioId === usuarioId &&
        !sessao.encerradaEm &&
        new Date(sessao.expiraEm).getTime() > Date.now(),
    )
  }

  async listarSessoes(usuarioId: string) {
    return [...this.sessoes.values()]
      .filter((sessao) => sessao.usuarioId === usuarioId && !sessao.encerradaEm && new Date(sessao.expiraEm).getTime() > Date.now())
      .sort((a, b) => (b.criadoEm ?? '').localeCompare(a.criadoEm ?? ''))
      .map(copiar)
  }

  async encerrarSessao(sessaoId: string, usuarioId: string) {
    const sessao = this.sessoes.get(sessaoId)
    if (sessao?.usuarioId === usuarioId) {
      this.sessoes.set(sessaoId, { ...sessao, encerradaEm: new Date().toISOString() })
    }
  }

  async encerrarSessoesDoUsuario(usuarioId: string) {
    for (const [id, sessao] of this.sessoes) {
      if (sessao.usuarioId === usuarioId && !sessao.encerradaEm) {
        this.sessoes.set(id, { ...sessao, encerradaEm: new Date().toISOString() })
      }
    }
  }

  async criarCodigoAutenticacao(desafio: DesafioCodigoAutenticacao) {
    for (const [chave, atual] of this.codigos) {
      if (new Date(atual.expiraEm).getTime() <= Date.now()) this.codigos.delete(chave)
    }
    const chave = `${desafio.email}:${desafio.tipo}`
    const atual = this.codigos.get(chave)
    if (atual && Date.now() - new Date(atual.criadoEm).getTime() < 60_000) return false
    this.codigos.set(chave, { ...copiar(desafio), tentativas: 0, criadoEm: new Date().toISOString(), consumido: false })
    return true
  }

  async verificarCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao, codigoHash: string) {
    const chave = `${email}:${tipo}`
    const desafio = this.codigos.get(chave)
    if (!desafio || desafio.consumido || new Date(desafio.expiraEm).getTime() <= Date.now() || desafio.tentativas >= 5) {
      return { valido: false }
    }
    desafio.tentativas += 1
    if (desafio.codigoHash !== codigoHash) return { valido: false }
    desafio.consumido = true
    return { valido: true, dados: copiar(desafio.dados) }
  }

  async redefinirSenhaComCodigo(email: string, codigoHash: string, senhaHash: string) {
    const desafio = this.codigos.get(`${email}:redefinir_senha`)
    if (!desafio || desafio.consumido || new Date(desafio.expiraEm).getTime() <= Date.now() || desafio.tentativas >= 5) {
      return undefined
    }

    desafio.tentativas += 1
    if (desafio.codigoHash !== codigoHash) return undefined
    desafio.consumido = true

    const usuario = [...this.usuarios.values()].find(
      (item) => item.email === email && item.status === 'ativo' && item.emailVerificado !== false,
    )
    if (!usuario) return undefined

    this.usuarios.set(usuario.id, { ...usuario, senhaHash })
    for (const [id, sessao] of this.sessoes) {
      if (sessao.usuarioId === usuario.id && !sessao.encerradaEm) {
        this.sessoes.set(id, { ...sessao, encerradaEm: new Date().toISOString() })
      }
    }
    return usuario.email
  }

  async removerCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao) {
    this.codigos.delete(`${email}:${tipo}`)
  }

  async registrarTentativaAutenticacao(chave: string) {
    const agora = Date.now()
    const recentes = (this.tentativasAutenticacao.get(chave) ?? []).filter(
      (instante) => agora - instante < RETENCAO_TENTATIVAS_MS,
    )
    recentes.push(agora)
    this.tentativasAutenticacao.set(chave, recentes)
  }

  async contarTentativasAutenticacao(chave: string, janelaMs: number) {
    const agora = Date.now()
    return (this.tentativasAutenticacao.get(chave) ?? []).filter((instante) => agora - instante < janelaMs).length
  }

  async limparTentativasAutenticacao(chave: string) {
    this.tentativasAutenticacao.delete(chave)
  }

  async registrarEventoEnvioEmail(evento: EventoEnvioEmail) {
    const agora = Date.now()
    this.eventosEnvioEmail = this.eventosEnvioEmail.filter(
      (item) => agora - item.criadoEm < RETENCAO_EVENTOS_ENVIO_MS,
    )
    this.eventosEnvioEmail.push({ ...copiar(evento), criadoEm: agora })
  }

  async contarEventosEnvioEmail(filtro: FiltroEventosEnvioEmail) {
    const desde = new Date(filtro.desde).getTime()
    return this.eventosEnvioEmail.filter((item) =>
      item.criadoEm > desde &&
      (!filtro.emailHash || item.emailHash === filtro.emailHash) &&
      (!filtro.ipHash || item.ipHash === filtro.ipHash),
    ).length
  }

  async criarContato(contato: MensagemContato) {
    this.contatos.set(contato.id, copiar(contato))
  }

  async buscarContato(id: string) {
    const contato = this.contatos.get(id)
    return contato ? copiar(contato) : undefined
  }

  async listarContatos(portfolioId: string, limite: number, deslocamento: number) {
    const todos = [...this.contatos.values()]
      .filter((contato) => contato.portfolioId === portfolioId)
      .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
    return { itens: todos.slice(deslocamento, deslocamento + limite).map(copiar), total: todos.length }
  }

  async contarContatos(filtro: FiltroContatos) {
    const desde = new Date(filtro.desde).getTime()
    return [...this.contatos.values()].filter((contato) =>
      new Date(contato.criadaEm).getTime() > desde &&
      (!filtro.portfolioId || contato.portfolioId === filtro.portfolioId) &&
      (!filtro.ipHash || contato.ipHash === filtro.ipHash) &&
      (!filtro.apenasComAviso || contato.avisoEnviado),
    ).length
  }

  async definirContatoLido(id: string, lida: boolean) {
    const contato = this.contatos.get(id)
    if (!contato) return undefined
    contato.lidaEm = lida ? (contato.lidaEm ?? new Date().toISOString()) : undefined
    return copiar(contato)
  }

  async marcarAvisoDeContatoEnviado(id: string) {
    const contato = this.contatos.get(id)
    if (contato) contato.avisoEnviado = true
  }

  async buscarUsuarioPorGoogle(subject: string) {
    const identidade = this.identidadesGoogle.get(subject)
    return identidade ? this.buscarUsuarioPorId(identidade.usuarioId) : undefined
  }

  async vincularGoogle(usuarioId: string, subject: string, email: string) {
    const existente = this.identidadesGoogle.get(subject)
    if (existente && existente.usuarioId !== usuarioId) throw new Error('IDENTIDADE_GOOGLE_EM_USO')
    if ([...this.identidadesGoogle.entries()].some(([id, identidade]) => id !== subject && identidade.usuarioId === usuarioId)) {
      throw new Error('IDENTIDADE_GOOGLE_EM_USO')
    }
    this.identidadesGoogle.set(subject, { usuarioId, email })
  }

  async criarUsuarioGoogleComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario, subject: string) {
    if (this.identidadesGoogle.has(subject)) throw new Error('IDENTIDADE_GOOGLE_EM_USO')
    await this.criarUsuarioComPortfolio(usuario, portfolio)
    this.identidadesGoogle.set(subject, { usuarioId: usuario.id, email: usuario.email })
  }

  async criarEstadoOAuthGoogle(estado: EstadoOAuthGoogle) {
    for (const [hash, atual] of this.estadosGoogle) {
      if (new Date(atual.expiraEm).getTime() <= Date.now()) this.estadosGoogle.delete(hash)
    }
    this.estadosGoogle.set(estado.hashEstado, { ...copiar(estado), consumido: false })
  }

  async consumirEstadoOAuthGoogle(hashEstado: string) {
    const estado = this.estadosGoogle.get(hashEstado)
    if (!estado || estado.consumido || new Date(estado.expiraEm).getTime() <= Date.now()) return undefined
    estado.consumido = true
    const { consumido: _consumido, ...resultado } = estado
    return copiar(resultado)
  }

  async criarTicketLoginGoogle(ticket: TicketLoginGoogle) {
    for (const [hash, atual] of this.ticketsGoogle) {
      if (new Date(atual.expiraEm).getTime() <= Date.now()) this.ticketsGoogle.delete(hash)
    }
    this.ticketsGoogle.set(ticket.hashTicket, { ...copiar(ticket), consumido: false })
  }

  async consumirTicketLoginGoogle(hashTicket: string) {
    const ticket = this.ticketsGoogle.get(hashTicket)
    if (!ticket || ticket.consumido || new Date(ticket.expiraEm).getTime() <= Date.now()) return undefined
    ticket.consumido = true
    return ticket.usuarioId
  }

  async criarDesafioMfa(usuarioId: string, hash: string, expiraEm: string) {
    const atual = this.desafiosMfa.get(usuarioId)
    if (atual && !atual.consumido && Date.parse(atual.expiraEm) > Date.now()) return false
    this.desafiosMfa.set(usuarioId, { hash, expiraEm, tentativas: 0, consumido: false, ultimoPasso: atual?.ultimoPasso ?? null })
    return true
  }

  async buscarDesafioMfa(hash: string) {
    for (const [id, atual] of this.desafiosMfa) {
      if (atual.hash === hash && !atual.consumido && atual.tentativas < 5 && Date.parse(atual.expiraEm) > Date.now()) return id
    }
    return undefined
  }

  async verificarDesafioMfa(hash: string, passo: number | null) {
    for (const atual of this.desafiosMfa.values()) {
      if (atual.hash !== hash || atual.consumido || atual.tentativas >= 5 || Date.parse(atual.expiraEm) <= Date.now()) continue
      atual.tentativas++
      if (passo === null || (atual.ultimoPasso !== null && passo <= atual.ultimoPasso)) return false
      atual.ultimoPasso = passo
      atual.consumido = true
      return true
    }
    return false
  }

  async consumirRecuperacaoMfa(hash: string, codigoHash: string | null) {
    for (const [id, atual] of this.desafiosMfa) {
      if (atual.hash !== hash || atual.consumido || atual.tentativas >= 5 || Date.parse(atual.expiraEm) <= Date.now()) continue
      atual.tentativas++
      if (!codigoHash || this.recuperacoesMfa.has(id + ':' + codigoHash)) return false
      this.recuperacoesMfa.add(id + ':' + codigoHash)
      atual.consumido = true
      return true
    }
    return false
  }

  async listarPlanos() {
    return [...this.planos.values()].map(copiar)
  }

  async buscarPlano(id: string) {
    const plano = this.planos.get(id)
    return plano ? copiar(plano) : undefined
  }

  async salvarPlano(plano: Plano) {
    this.planos.set(plano.id, copiar(plano))
  }
  async criarPlano(plano: Plano) {
    if(this.planos.has(plano.id))return false
    this.planos.set(plano.id,copiar(plano));return true
  }

  async contarGeracoesIA(chave: string) { return this.cotasIA.get(chave) ?? 0 }

  async reservarGeracaoIA(cotas: {chave:string; limite:number}[]) {
    if (cotas.some(c => (this.cotasIA.get(c.chave) ?? 0) >= c.limite)) return false
    for (const c of cotas) this.cotasIA.set(c.chave,(this.cotasIA.get(c.chave) ?? 0)+1)
    return true
  }

  async buscarAssinatura(usuarioId: string) {
    const assinatura = this.assinaturas.get(usuarioId)
    return assinatura ? copiar(assinatura) : undefined
  }

  async listarAssinaturas() {
    return [...this.assinaturas.values()].map(copiar)
  }

  async salvarAssinatura(assinatura: Assinatura) {
    this.assinaturas.set(assinatura.usuarioId, copiar(assinatura))
  }

  async criarPagamento(pagamento: Pagamento) {
    this.pagamentos.set(pagamento.id, copiar(pagamento))
  }

  async criarCobranca(assinatura: Assinatura,pagamento: Pagamento,primeiraCompra: boolean) {
    const anteriores=[...this.pagamentos.values()].filter(p=>p.usuarioId===pagamento.usuarioId)
    if(anteriores.some(p=>p.status==='pendente'||p.status==='informado')) return 'aberta' as const
    if(primeiraCompra && anteriores.some(p=>p.status==='pago'||p.status==='estornado')) return 'cupom_invalido' as const
    const atual=this.assinaturas.get(assinatura.usuarioId)
    if(atual) { assinatura={...assinatura,id:atual.id}; pagamento={...pagamento,assinaturaId:atual.id} }
    if(!atual) this.assinaturas.set(assinatura.usuarioId,copiar(assinatura))
    this.pagamentos.set(pagamento.id,copiar(pagamento))
    return 'criada' as const
  }

  async buscarPagamento(id: string) {
    const pagamento = this.pagamentos.get(id)
    return pagamento ? copiar(pagamento) : undefined
  }

  async listarPagamentos(usuarioId?: string) {
    return [...this.pagamentos.values()]
      .filter((pagamento) => !usuarioId || pagamento.usuarioId === usuarioId)
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
      .map(copiar)
  }

  async transicionarPagamento(id: string, de: StatusDoPagamento, para: StatusDoPagamento, referenciaExterna?: string, pagoEm?: string) {
    const pagamento = this.pagamentos.get(id)
    if (!pagamento || pagamento.status !== de) return false
    this.pagamentos.set(id, {
      ...pagamento,
      status: para,
      referenciaExterna: referenciaExterna ?? pagamento.referenciaExterna,
      pagoEm: pagoEm ?? pagamento.pagoEm,
    })
    return true
  }

  async encerrarPagamento(id: string, encerradoEm: string) {
    const pagamento = this.pagamentos.get(id)
    if (!pagamento || !['pendente', 'informado'].includes(pagamento.status)) return false
    this.pagamentos.set(id, { ...pagamento, status: 'falhou' })
    const assinatura = this.assinaturas.get(pagamento.usuarioId)
    const outraAberta = [...this.pagamentos.values()].some(p => p.assinaturaId === pagamento.assinaturaId && ['pendente', 'informado', 'pago'].includes(p.status))
    if (assinatura?.id === pagamento.assinaturaId && assinatura.status === 'pendente' && !assinatura.proximoVencimento && !outraAberta) {
      this.assinaturas.set(pagamento.usuarioId, { ...assinatura, status: 'cancelada', atualizadaEm: encerradoEm })
    }
    return true
  }

  async informarPagamento(id: string, usuarioId: string, informadoEm: string, nomePagador: string) {
    const pagamento = this.pagamentos.get(id)
    if (!pagamento || pagamento.usuarioId !== usuarioId || pagamento.status !== 'pendente') return false
    this.pagamentos.set(id, { ...pagamento, status: 'informado', informadoEm, nomePagador })
    return true
  }

  async registrarAceiteDaAssinatura(id: string, usuarioId: string, aceiteEm: string) {
    const pagamento = this.pagamentos.get(id)
    if (!pagamento || pagamento.usuarioId !== usuarioId || pagamento.status !== 'pendente') return false
    this.pagamentos.set(id, { ...pagamento, aceiteAssinaturaEm: pagamento.aceiteAssinaturaEm ?? aceiteEm })
    return true
  }

  async definirTxidSeAusente(id: string, txid: string) {
    const pagamento = this.pagamentos.get(id)
    if (!pagamento || pagamento.txid) return false
    this.pagamentos.set(id, { ...pagamento, txid })
    return true
  }

  async confirmarPagamentoManual(id: string, administradoraId: string, confirmadoEm: string, diasDeAcesso: number, referenciaBancaria: string) {
    const pagamento = this.pagamentos.get(id)
    if (!pagamento || pagamento.status === 'pago') return 'duplicado' as const
    if (pagamento.status !== 'informado') return 'nao_informado' as const
    // A mesma referência bancária não aprova duas cobranças.
    if ([...this.pagamentos.values()].some((item) => item.id !== id && item.referenciaBancaria === referenciaBancaria)) return 'referencia_em_uso' as const
    const assinatura = this.assinaturas.get(pagamento.usuarioId)
    if (!assinatura) return 'duplicado' as const
    const agora = new Date(confirmadoEm)
    const base = assinatura.proximoVencimento && new Date(assinatura.proximoVencimento) > agora
      ? new Date(assinatura.proximoVencimento)
      : agora
    base.setUTCDate(base.getUTCDate() + diasDeAcesso)
    this.pagamentos.set(id, { ...pagamento, status: 'pago', pagoEm: confirmadoEm, confirmadoPor: administradoraId, referenciaBancaria })
    this.assinaturas.set(assinatura.usuarioId, { ...assinatura, planoId:pagamento.planoId??assinatura.planoId, valorCentavos:pagamento.planoValorCentavos??assinatura.valorCentavos, periodicidade:pagamento.planoPeriodicidade??assinatura.periodicidade, limiteSitesPublicados:pagamento.planoLimiteSites??assinatura.limiteSitesPublicados, status: 'ativa', proximoVencimento: base.toISOString(), atualizadaEm: confirmadoEm })
    return 'confirmado' as const
  }

  async buscarComunicacoes(){return this.comunicacoes?copiar(this.comunicacoes):null}
  async salvarComunicacoes(regras:RegraComunicacaoComercial[]){this.comunicacoes=copiar(regras)}
  async listarCupons() { return [...this.cupons.values()].sort((a,b)=>a.codigo.localeCompare(b.codigo)).map(copiar) }
  async buscarCupom(codigo: string) { const cupom=this.cupons.get(codigo); return cupom ? copiar(cupom) : undefined }
  async salvarCupom(cupom: CupomComercial) { this.cupons.set(cupom.codigo,copiar(cupom)) }

  async buscarCampanhaComercial() { return this.campanhaComercial ? copiar(this.campanhaComercial) : null }
  async salvarCampanhaComercial(campanha: CampanhaComercial) { this.campanhaComercial = copiar(campanha) }

  async buscarConfiguracaoPix() { return copiar(this.configuracaoPix) }

  async salvarConfiguracaoPix(configuracao: ConfiguracaoPix) { this.configuracaoPix = copiar(configuracao) }

  async buscarConfiguracaoInfraestrutura() { return copiar(this.configuracaoInfraestrutura) }

  async salvarConfiguracaoInfraestrutura(configuracao: ConfiguracaoInfraestrutura) { this.configuracaoInfraestrutura = copiar(configuracao) }

  async buscarCortesiaAtiva(usuarioId: string) {
    const cortesia = [...this.cortesias.values()].find((item) => item.usuarioId === usuarioId && !item.revogadaEm)
    return cortesia ? copiar(cortesia) : undefined
  }

  async listarCortesias(usuarioId?: string) {
    return [...this.cortesias.values()]
      .filter((cortesia) => !usuarioId || cortesia.usuarioId === usuarioId)
      .sort((a, b) => b.concedidaEm.localeCompare(a.concedidaEm))
      .map(copiar)
  }

  async salvarCortesia(cortesia: Cortesia) {
    const ativa = [...this.cortesias.values()].find((item) => item.usuarioId === cortesia.usuarioId && !item.revogadaEm && item.id !== cortesia.id)
    if (!cortesia.revogadaEm && ativa) throw new Error('CORTESIA_JA_ATIVA')
    this.cortesias.set(cortesia.id, copiar(cortesia))
  }

  async registrarAuditoriaComercial(evento: EventoDeAuditoriaComercial) {
    this.auditoriaComercial.push(copiar(evento))
  }

  async listarAuditoriaComercial() { return [...this.auditoriaComercial].reverse().map(copiar) }

  async contarSitesPorUsuario() {
    const contagem: Record<string, ContagemDeSites> = {}
    for (const portfolio of this.portfolios.values()) {
      const atual = contagem[portfolio.usuarioId] ?? { total: 0, publicados: 0 }
      atual.total += 1
      if (portfolio.publicado) atual.publicados += 1
      contagem[portfolio.usuarioId] = atual
    }
    return contagem
  }

  async buscarPeriodoGratuito(usuarioId: string) {
    const periodo = this.periodosGratuitos.get(usuarioId)
    return periodo ? copiar(periodo) : undefined
  }

  async listarPeriodosGratuitos() { return [...this.periodosGratuitos.values()].map(copiar) }

  async iniciarPeriodoGratuito(periodo: PeriodoGratuito) {
    if (this.periodosGratuitos.has(periodo.usuarioId)) return false
    this.periodosGratuitos.set(periodo.usuarioId, copiar(periodo))
    return true
  }

  async registrarNotificacaoVencimento(usuarioId: string, marco: string, enviadaEm: string) {
    const chave = `${usuarioId}|${marco}`
    if (this.notificacoesVencimento.has(chave)) return false
    this.notificacoesVencimento.set(chave, enviadaEm)
    return true
  }

  async buscarSuspensaoAdministrativa(usuarioId: string) {
    const suspensao = this.suspensoes.get(usuarioId)
    return suspensao ? copiar(suspensao) : undefined
  }

  async listarSuspensoesAdministrativas() { return [...this.suspensoes.values()].map(copiar) }

  async salvarSuspensaoAdministrativa(suspensao: SuspensaoAdministrativa) {
    this.suspensoes.set(suspensao.usuarioId, copiar(suspensao))
  }

  async ultimosAcessos() {
    const acessos: Record<string, string> = {}
    for (const sessao of this.sessoes.values()) {
      const quando = sessao.criadoEm ?? ''
      if (quando && (!acessos[sessao.usuarioId] || quando > acessos[sessao.usuarioId])) acessos[sessao.usuarioId] = quando
    }
    return acessos
  }

  async listarSitesAdministrativos() {
    return [...this.portfolios.values()].map((portfolio): LinhaDeSiteAdministrativo => {
      return {
        id: portfolio.id, usuarioId: portfolio.usuarioId, endereco: portfolio.endereco,
        nome: portfolio.conteudo.website?.nome || portfolio.conteudo.profile?.name || portfolio.endereco,
        tipo: portfolio.conteudo.website?.tipo || 'portfolio',
        publicado: portfolio.publicado, criadoEm: this.criadosEm.get(portfolio.id) ?? portfolio.atualizadoEm,
        atualizadoEm: portfolio.atualizadoEm,
      }
    })
  }

  async buscarSuspensaoDeSite(portfolioId: string) {
    const suspensao = this.suspensoesDeSites.get(portfolioId)
    return suspensao ? copiar(suspensao) : undefined
  }

  async listarSuspensoesDeSites() { return [...this.suspensoesDeSites.values()].map(copiar) }

  async salvarSuspensaoDeSite(suspensao: SuspensaoDeSite) {
    this.suspensoesDeSites.set(suspensao.portfolioId, copiar(suspensao))
  }

  async criarSolicitacaoServico(solicitacao: SolicitacaoServico, limiteAbertas?: number) {
    const aberta = (item: SolicitacaoServico) => item.status === 'solicitado' || item.status === 'em_andamento'
    if (solicitacao.tipo === 'design') {
      const jaAberta = [...this.solicitacoesServico.values()].some((item) => item.portfolioId === solicitacao.portfolioId && item.tipo === 'design' && aberta(item))
      if (jaAberta) throw new Error('SOLICITACAO_ABERTA')
    }
    if (limiteAbertas !== undefined) {
      const abertas = [...this.solicitacoesServico.values()].filter((item) => item.usuarioId === solicitacao.usuarioId && item.tipo === solicitacao.tipo && aberta(item)).length
      if (abertas >= limiteAbertas) throw new Error('LIMITE_DE_SOLICITACOES')
    }
    this.solicitacoesServico.set(solicitacao.id, copiar(solicitacao))
  }

  async buscarSolicitacaoServico(id: string) {
    const solicitacao = this.solicitacoesServico.get(id)
    return solicitacao ? copiar(solicitacao) : undefined
  }

  async listarSolicitacoesServico(usuarioId?: string) {
    return [...this.solicitacoesServico.values()]
      .filter((solicitacao) => !usuarioId || solicitacao.usuarioId === usuarioId)
      .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
      .map(copiar)
  }

  async salvarSolicitacaoServico(solicitacao: SolicitacaoServico) {
    this.solicitacoesServico.set(solicitacao.id, copiar(solicitacao))
  }

  async criarAutorizacaoEdicao(autorizacao: AutorizacaoEdicao, agora: string) {
    const existente = [...this.autorizacoesEdicao.values()].find((item) => item.portfolioId === autorizacao.portfolioId && !item.revogadaEm)
    if (existente) {
      if (existente.prazoEm > agora) throw new Error('AUTORIZACAO_JA_ATIVA')
      // Vencida: a nova concessão encerra a anterior no mesmo ato, sem deixar duas "ativas".
      this.autorizacoesEdicao.set(existente.id, { ...existente, revogadaEm: agora, revogadaPor: autorizacao.concedidaPor })
    }
    this.autorizacoesEdicao.set(autorizacao.id, copiar(autorizacao))
  }

  async buscarAutorizacaoEdicao(id: string) {
    const autorizacao = this.autorizacoesEdicao.get(id)
    return autorizacao ? copiar(autorizacao) : undefined
  }

  async buscarAutorizacaoEdicaoAtiva(portfolioId: string, agora: string) {
    const ativa = [...this.autorizacoesEdicao.values()]
      .filter((item) => item.portfolioId === portfolioId && !item.revogadaEm && item.prazoEm > agora)
      .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))[0]
    return ativa ? copiar(ativa) : undefined
  }

  async listarAutorizacoesEdicao(usuarioId?: string) {
    return [...this.autorizacoesEdicao.values()]
      .filter((autorizacao) => !usuarioId || autorizacao.usuarioId === usuarioId)
      .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
      .map(copiar)
  }

  async salvarAutorizacaoEdicao(autorizacao: AutorizacaoEdicao) {
    this.autorizacoesEdicao.set(autorizacao.id, copiar(autorizacao))
  }

  async fechar() {}
}

const mapearUsuario = (linha: any): Usuario => ({
  id: linha.id,
  nome: linha.nome,
  email: linha.email,
  senhaHash: linha.senha_hash,
  emailVerificado: linha.email_verificado !== false,
  papel: linha.papel,
  status: linha.status,
  criadoEm: linha.criado_em.toISOString(),
})

const mapearPortfolio = (linha: any): PortfolioUsuario => ({
  id: linha.id,
  usuarioId: linha.usuario_id,
  endereco: linha.endereco,
  conteudo: linha.conteudo,
  conteudoPublicado: linha.conteudo_publicado ?? undefined,
  publicado: linha.publicado,
  emExemplos: Boolean(linha.em_exemplos),
  revisao: linha.revisao,
  atualizadoEm: linha.atualizado_em.toISOString(),
})

const mapearPlano = (linha: any): Plano => ({
  id: linha.id,
  nome: linha.nome,
  descricao: linha.descricao,
  valorCentavos: linha.valor_centavos,
  periodicidade: linha.periodicidade,
  limiteSitesPublicados: linha.limite_sites_publicados,
  valorCriacaoCentavos: linha.valor_criacao_centavos ?? 0,
  limiteManutencao: linha.limite_manutencao ?? 0,
  servicosInclusos: linha.servicos_inclusos ?? [],
  designDisponivel: linha.design_disponivel ?? undefined,
  cardapioDisponivel: linha.cardapio_disponivel ?? undefined,
  whatsappDisponivel: linha.whatsapp_disponivel ?? undefined,
  gamificacaoDisponivel: linha.gamificacao_disponivel ?? undefined,
  cena3dDisponivel: linha.cena3d_disponivel ?? undefined,
  efeitosDisponiveis: linha.efeitos_disponiveis ?? undefined,
  limiteGeracoesIA: linha.limite_geracoes_ia ?? 0,
  vitrine: linha.vitrine ?? undefined,
  disponivel: linha.disponivel,
  atualizadoEm: linha.atualizado_em.toISOString(),
})

const mapearAssinatura = (linha: any): Assinatura => ({
  id: linha.id,
  usuarioId: linha.usuario_id,
  planoId: linha.plano_id,
  valorCentavos: linha.valor_centavos,
  periodicidade: linha.periodicidade,
  limiteSitesPublicados: linha.limite_sites_publicados,
  status: linha.status,
  proximoVencimento: linha.proximo_vencimento ? linha.proximo_vencimento.toISOString() : undefined,
  criadaEm: linha.criada_em.toISOString(),
  atualizadaEm: linha.atualizada_em.toISOString(),
})

const mapearPagamento = (linha: any): Pagamento => ({
  id: linha.id,
  assinaturaId: linha.assinatura_id,
  usuarioId: linha.usuario_id,
  valorCentavos: linha.valor_centavos,
  moeda: linha.moeda,
  status: linha.status,
  metodo: linha.metodo,
  planoId: linha.plano_id ?? undefined,
  aceiteAssinaturaEm: linha.aceite_assinatura_em ? linha.aceite_assinatura_em.toISOString() : undefined,
  nomePagador: linha.nome_pagador ?? undefined,
  cupomCodigo: linha.cupom_codigo ?? undefined,
  descontoCentavos: linha.desconto_centavos ?? undefined,
  planoValorCentavos: linha.plano_valor_centavos ?? undefined,
  planoPeriodicidade: linha.plano_periodicidade ?? undefined,
  planoLimiteSites: linha.plano_limite_sites ?? undefined,
  referenciaExterna: linha.referencia_externa ?? undefined,
  txid: linha.txid ?? undefined,
  referenciaBancaria: linha.referencia_bancaria ?? undefined,
  criadoEm: linha.criado_em.toISOString(),
  informadoEm: linha.informado_em ? linha.informado_em.toISOString() : undefined,
  pagoEm: linha.pago_em ? linha.pago_em.toISOString() : undefined,
  confirmadoPor: linha.confirmado_por ?? undefined,
})

const mapearCortesia = (linha: any): Cortesia => ({
  id: linha.id,
  usuarioId: linha.usuario_id,
  limiteSitesPublicados: linha.limite_sites_publicados,
  justificativa: linha.justificativa,
  concedidaPor: linha.concedida_por ?? undefined,
  concedidaEm: linha.concedida_em.toISOString(),
  revogadaEm: linha.revogada_em ? linha.revogada_em.toISOString() : undefined,
  revogadaPor: linha.revogada_por ?? undefined,
  justificativaRevogacao: linha.justificativa_revogacao ?? undefined,
})

const mapearPeriodoGratuito = (linha: any): PeriodoGratuito => ({
  usuarioId: linha.usuario_id,
  iniciadoEm: linha.iniciado_em.toISOString(),
  venceEm: linha.vence_em.toISOString(),
})

const mapearSuspensao = (linha: any): SuspensaoAdministrativa => ({
  usuarioId: linha.usuario_id,
  justificativa: linha.justificativa,
  suspensaPor: linha.suspensa_por ?? undefined,
  suspensaEm: linha.suspensa_em.toISOString(),
  reativadaEm: linha.reativada_em ? linha.reativada_em.toISOString() : undefined,
  reativadaPor: linha.reativada_por ?? undefined,
  justificativaReativacao: linha.justificativa_reativacao ?? undefined,
})

const mapearSuspensaoDeSite = (linha: any): SuspensaoDeSite => ({
  portfolioId: linha.portfolio_id,
  motivo: linha.motivo,
  suspensoPor: linha.suspenso_por ?? undefined,
  suspensoEm: linha.suspenso_em.toISOString(),
  reativadoEm: linha.reativado_em ? linha.reativado_em.toISOString() : undefined,
  reativadoPor: linha.reativado_por ?? undefined,
  justificativaReativacao: linha.justificativa_reativacao ?? undefined,
})

const mapearSolicitacaoServico = (linha: any): SolicitacaoServico => ({
  id: linha.id,
  usuarioId: linha.usuario_id,
  portfolioId: linha.portfolio_id,
  endereco: linha.endereco,
  tipo: linha.tipo,
  descricao: linha.descricao,
  status: linha.status,
  resposta: linha.resposta ?? undefined,
  criadaEm: linha.criada_em.toISOString(),
  atualizadaEm: linha.atualizada_em.toISOString(),
  respondidaEm: linha.respondida_em ? linha.respondida_em.toISOString() : undefined,
  respondidaPor: linha.respondida_por ?? undefined,
})

const mapearAutorizacaoEdicao = (linha: any): AutorizacaoEdicao => ({
  id: linha.id,
  usuarioId: linha.usuario_id,
  portfolioId: linha.portfolio_id,
  endereco: linha.endereco,
  concedidaPor: linha.concedida_por,
  prazoEm: linha.prazo_em.toISOString(),
  revogadaEm: linha.revogada_em ? linha.revogada_em.toISOString() : undefined,
  revogadaPor: linha.revogada_por ?? undefined,
  criadaEm: linha.criada_em.toISOString(),
})

const mapearContato = (linha: any): MensagemContato => ({
  id: linha.id,
  portfolioId: linha.portfolio_id,
  nome: linha.nome,
  email: linha.email,
  mensagem: linha.mensagem,
  ipHash: linha.ip_hash,
  criadaEm: linha.criada_em.toISOString(),
  lidaEm: linha.lida_em ? linha.lida_em.toISOString() : undefined,
  avisoEnviado: linha.aviso_enviado,
})

export class RepositorioPlataformaPostgres implements RepositorioPlataforma {
  async registrarEventoSite(e:EventoSite){await this.pool.query('INSERT INTO eventos_desempenho_site (portfolio_id,id,visita,tipo,rotulo,origem,detalhe,criado_em,canal_id,duracao_ms,componente_id,pagina_id,acao) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT DO NOTHING',[e.portfolioId,e.id,e.visita,e.tipo,e.rotulo,e.origem,e.detalhe??null,e.criadoEm,e.canalId??null,e.duracaoMs??null,e.componenteId??null,e.paginaId??null,e.acao??null])}
  async resumoEventoSite(ids:string[],intervalos:IntervaloSite[],detalhes:boolean,limiteRegistros=100):Promise<ResumoEventoSite>{
    if(!ids.length)return resumirEventos([])
    const p=[ids,intervalos.map(i=>i.inicio),intervalos.map(i=>i.fim)],where='portfolio_id = ANY($1::uuid[]) AND EXISTS (SELECT 1 FROM unnest($2::timestamptz[],$3::timestamptz[]) AS janela(inicio,fim) WHERE criado_em >= janela.inicio AND criado_em < janela.fim)'
    const metricas="count(*) FILTER (WHERE tipo='acesso')::int AS acessos,count(DISTINCT (portfolio_id,visita)) FILTER (WHERE tipo='acesso')::int AS visitantes,count(*) FILTER (WHERE tipo='interacao')::int AS interacoes,count(*) FILTER (WHERE tipo='pedido')::int AS pedidos,count(*) FILTER (WHERE tipo IN ('pedido','whatsapp'))::int AS \"contatosWhatsapp\", round((sum(duracao_ms) FILTER (WHERE tipo='permanencia'))::numeric / nullif(count(DISTINCT (portfolio_id,visita)) FILTER (WHERE tipo='permanencia'),0))::int AS \"tempoMedioMs\""
    const [total,dias,horas,origens,acoes,registros,contatos,tempo,medicoes]=await Promise.all([
      this.pool.query("SELECT count(*) FILTER (WHERE tipo='acesso')::int AS acessos,count(DISTINCT (portfolio_id,visita)) FILTER (WHERE tipo='acesso')::int AS visitantes,count(*) FILTER (WHERE tipo='interacao')::int AS interacoes,count(*) FILTER (WHERE tipo='pedido')::int AS pedidos,count(*) FILTER (WHERE tipo IN ('pedido','whatsapp'))::int AS \"contatosWhatsapp\" FROM eventos_desempenho_site WHERE "+where,p),
      this.pool.query("SELECT to_char((SELECT janela.inicio FROM unnest($2::timestamptz[],$3::timestamptz[]) AS janela(inicio,fim) WHERE criado_em >= janela.inicio AND criado_em < janela.fim LIMIT 1) AT TIME ZONE 'America/Sao_Paulo','YYYY-MM-DD') AS dia,"+metricas+" FROM eventos_desempenho_site WHERE "+where+" GROUP BY 1 ORDER BY 1",p),
      this.pool.query("SELECT extract(hour FROM criado_em AT TIME ZONE 'America/Sao_Paulo')::int AS hora,"+metricas+" FROM eventos_desempenho_site WHERE "+where+" GROUP BY 1 ORDER BY 1",p),
      this.pool.query("SELECT origem AS rotulo,count(*)::int AS quantidade FROM (SELECT DISTINCT ON (portfolio_id,visita) origem FROM eventos_desempenho_site WHERE "+where+" AND tipo='acesso' ORDER BY portfolio_id,visita,criado_em,id) primeiras GROUP BY 1 ORDER BY 2 DESC",p),
      this.pool.query("SELECT rotulo,count(*)::int AS quantidade FROM eventos_desempenho_site WHERE "+where+" AND tipo='interacao' GROUP BY 1 ORDER BY 2 DESC LIMIT 30",p),
      detalhes?this.pool.query("SELECT id,criado_em AS criadoem,detalhe FROM eventos_desempenho_site WHERE "+where+" AND tipo='pedido' AND detalhe IS NOT NULL ORDER BY criado_em DESC,id LIMIT $4",[...p,limiteRegistros]):Promise.resolve({rows:[]}),
      detalhes?this.pool.query("SELECT id,criado_em AS criadoem,origem,tipo,canal_id FROM eventos_desempenho_site WHERE "+where+" AND tipo IN ('pedido','whatsapp') ORDER BY criado_em DESC,id LIMIT $4",[...p,limiteRegistros]):Promise.resolve({rows:[]}),
      this.pool.query("SELECT round(avg(ms))::int AS \"tempoMedioMs\",count(*)::int AS \"sessoesComTempo\" FROM (SELECT sum(duracao_ms) AS ms FROM eventos_desempenho_site WHERE "+where+" AND tipo='permanencia' GROUP BY portfolio_id,visita) t",p),
      detalhes?this.pool.query("SELECT pagina_id AS \"paginaId\",componente_id AS \"componenteId\",acao,count(*)::int AS quantidade,COALESCE(sum(duracao_ms),0)::float8 AS \"duracaoMs\" FROM eventos_desempenho_site WHERE "+where+" AND componente_id IS NOT NULL AND pagina_id IS NOT NULL AND acao IS NOT NULL GROUP BY 1,2,3",p):Promise.resolve({rows:[]})
    ])
    return {...total.rows[0],...tempo.rows[0],medicoes:medicoes.rows,dias:dias.rows,horas:horas.rows,contatos:contatos.rows.map(r=>({id:r.id,criadoEm:new Date(r.criadoem).toISOString(),origem:r.origem,canalId:r.canal_id??undefined,tipo:r.tipo})),origens:origens.rows,acoes:acoes.rows,registros:registros.rows.map(r=>({id:r.id,detalhe:r.detalhe,criadoEm:new Date(r.criadoem).toISOString()}))}
  }

  private readonly pool: Pool

  constructor(databaseUrl: string) {
    // Limites de tempo: sem eles, um Neon lento ou fora do ar seguraria as requisições para sempre.
    // 8 s de conexão cobre o despertar do Neon; 15 s por comando evita consulta presa.
    this.pool = new Pool({
      connectionString: databaseUrl,
      max: 5,
      connectionTimeoutMillis: 8_000,
      idleTimeoutMillis: 30_000,
      statement_timeout: 15_000,
    })
    // O Neon fecha conexões ociosas ao suspender; sem este handler o Node derruba o processo.
    this.pool.on('error', (erro) => console.error('Conexão ociosa com o PostgreSQL encerrada:', erro.message))
  }

  async verificarSaude(): Promise<SaudeDoBanco> {
    const inicio = Date.now()
    try {
      await Promise.race([
        this.pool.query('SELECT 1'),
        new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error('O banco não respondeu em 3 segundos.')), 3_000).unref()),
      ])
      return { tipo: 'postgres', ok: true, latenciaMs: Date.now() - inicio }
    } catch (erro) {
      // Só a mensagem curta: nada de string de conexão nem credencial.
      return { tipo: 'postgres', ok: false, latenciaMs: Date.now() - inicio, erro: erro instanceof Error ? erro.message.slice(0, 120) : 'Falha desconhecida.' }
    }
  }

  async buscarUsuarioPorEmail(email: string) {
    const result = await this.pool.query('SELECT * FROM usuarios WHERE email = $1', [email])
    return result.rows[0] ? mapearUsuario(result.rows[0]) : undefined
  }

  async buscarUsuarioPorId(id: string) {
    const result = await this.pool.query('SELECT * FROM usuarios WHERE id = $1', [id])
    return result.rows[0] ? mapearUsuario(result.rows[0]) : undefined
  }

  async listarUsuarios() {
    const result = await this.pool.query('SELECT * FROM usuarios ORDER BY criado_em')
    return result.rows.map(mapearUsuario)
  }

  async criarUsuarioComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        `INSERT INTO usuarios (id, nome, email, senha_hash, email_verificado, papel, status, criado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [usuario.id, usuario.nome, usuario.email, usuario.senhaHash, usuario.emailVerificado !== false, usuario.papel, usuario.status, usuario.criadoEm],
      )
      // O endereço gerado no cadastro também não pode ser um alias de outro site.
      const aliasExistente = await client.query('SELECT 1 FROM aliases_endereco WHERE endereco = $1 LIMIT 1', [portfolio.endereco])
      if (aliasExistente.rows[0]) throw new Error('EMAIL_OU_ENDERECO_EM_USO')
      await client.query(
        `INSERT INTO portfolios (id, usuario_id, endereco, conteudo, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          portfolio.id,
          portfolio.usuarioId,
          portfolio.endereco,
          portfolio.conteudo,
          portfolio.conteudoPublicado ?? null,
          portfolio.publicado,
          portfolio.emExemplos,
          portfolio.revisao,
          portfolio.atualizadoEm,
        ],
      )
      await client.query('COMMIT')
    } catch (error: any) {
      await client.query('ROLLBACK')
      if (error.code === '23505') throw new Error('EMAIL_OU_ENDERECO_EM_USO')
      throw error
    } finally {
      client.release()
    }
  }

  async atualizarSenha(usuarioId: string, senhaHash: string) {
    await this.pool.query('UPDATE usuarios SET senha_hash = $2 WHERE id = $1', [usuarioId, senhaHash])
  }

  async atualizarNomeUsuario(usuarioId: string, nome: string) {
    await this.pool.query('UPDATE usuarios SET nome = $2 WHERE id = $1', [usuarioId, nome])
  }

  async excluirUsuario(usuarioId: string) {
    await this.pool.query('DELETE FROM usuarios WHERE id = $1', [usuarioId])
  }

  async atualizarEmailUsuario(usuarioId: string, email: string) {
    await this.pool.query('UPDATE usuarios SET email = $2 WHERE id = $1', [usuarioId, email])
  }

  async atualizarStatusUsuario(usuarioId: string, status: StatusUsuario) {
    await this.pool.query('UPDATE usuarios SET status = $2 WHERE id = $1', [usuarioId, status])
  }

  async atualizarPapelUsuario(usuarioId: string, papel: PapelUsuario) {
    await this.pool.query('UPDATE usuarios SET papel = $2 WHERE id = $1', [usuarioId, papel])
  }

  async buscarPortfolioPorUsuario(usuarioId: string, endereco?: string) {
    const result = await this.pool.query(
      `SELECT * FROM portfolios WHERE usuario_id = $1 AND ($2::text IS NULL OR endereco = $2)
       ORDER BY criado_em, id LIMIT 1`,
      [usuarioId, endereco ?? null],
    )
    return result.rows[0] ? mapearPortfolio(result.rows[0]) : undefined
  }

  async listarResumosDoUsuario(usuarioId:string):Promise<ResumoDeSitePersistido[]>{
    const result=await this.pool.query("SELECT id,endereco,publicado,em_exemplos,atualizado_em,conteudo->'website'->>'nome' AS nome_site,conteudo->'profile'->>'name' AS nome_perfil,conteudo->'prototypeState' AS estado,conteudo_publicado->'prototypeState' AS estado_publicado,COALESCE(conteudo_publicado ? 'prototypeState',false) AS publicado_tem_estado,COALESCE((conteudo - 'prototypeState')=(conteudo_publicado - 'prototypeState'),false) AS outros_iguais FROM portfolios WHERE usuario_id=$1 ORDER BY criado_em,id",[usuarioId])
    return result.rows.map(l=>({id:l.id,endereco:l.endereco,publicado:l.publicado,emExemplos:l.em_exemplos,atualizadoEm:l.atualizado_em.toISOString(),nome:nomeDoSite(l.nome_site,l.estado?.ana_portfolio_editor_v106,l.nome_perfil),alteracoesNaoPublicadas:alteracoesNoResumo(l.outros_iguais,l.estado??undefined,l.estado_publicado,l.publicado_tem_estado)}))
  }

  async listarPortfoliosDoUsuario(usuarioId: string) {
    const result = await this.pool.query('SELECT * FROM portfolios WHERE usuario_id = $1 ORDER BY criado_em, id', [usuarioId])
    return result.rows.map(mapearPortfolio)
  }

  async criarPortfolio(portfolio: PortfolioUsuario, limiteDeSites?: number) {
    const cliente = await this.pool.connect()
    try {
      await cliente.query('BEGIN')
      if (limiteDeSites !== undefined) {
        // Trava a linha da conta: duas criações simultâneas esperam uma pela outra e a contagem fica correta.
        await cliente.query('SELECT id FROM usuarios WHERE id = $1 FOR UPDATE', [portfolio.usuarioId])
        const contagem = await cliente.query('SELECT COUNT(*)::int AS total FROM portfolios WHERE usuario_id = $1', [portfolio.usuarioId])
        if (contagem.rows[0].total >= limiteDeSites) throw new Error('LIMITE_DE_SITES')
      }
      const aliasExistente = await cliente.query('SELECT 1 FROM aliases_endereco WHERE endereco = $1 LIMIT 1', [portfolio.endereco])
      if (aliasExistente.rows[0]) throw new Error('ENDERECO_EM_USO')
      await cliente.query(
        `INSERT INTO portfolios (id, usuario_id, endereco, conteudo, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [portfolio.id, portfolio.usuarioId, portfolio.endereco, portfolio.conteudo, portfolio.conteudoPublicado ?? null,
          portfolio.publicado, portfolio.emExemplos, portfolio.revisao, portfolio.atualizadoEm],
      )
      await cliente.query('COMMIT')
    } catch (error: any) {
      await cliente.query('ROLLBACK')
      if (error.code === '23505') throw new Error('ENDERECO_EM_USO')
      throw error
    } finally {
      cliente.release()
    }
  }

  async excluirPortfolio(usuarioId: string, endereco: string) {
    await this.pool.query('DELETE FROM portfolios WHERE usuario_id = $1 AND endereco = $2', [usuarioId, endereco])
  }

  async buscarPortfolioPorEndereco(endereco: string) {
    const result = await this.pool.query('SELECT * FROM portfolios WHERE endereco = $1', [endereco])
    return result.rows[0] ? mapearPortfolio(result.rows[0]) : undefined
  }

  async buscarMetadadosPortfolioPublicado(endereco: string): Promise<MetadadosPortfolioPublicado | undefined> {
    const colunas = 'p.id, p.usuario_id, p.endereco, p.revisao, p.atualizado_em, p.em_exemplos'
    const direto = await this.pool.query(`SELECT ${colunas} FROM portfolios p WHERE p.endereco = $1 AND p.publicado = true AND p.conteudo_publicado IS NOT NULL`, [endereco])
    const linha = direto.rows[0] ?? (await this.pool.query(`SELECT ${colunas} FROM aliases_endereco a JOIN portfolios p ON p.id = a.portfolio_id WHERE a.endereco = $1 AND p.publicado = true AND p.conteudo_publicado IS NOT NULL`, [endereco])).rows[0]
    if (!linha) return undefined
    return { id:linha.id, usuarioId:linha.usuario_id, endereco:linha.endereco, revisao:linha.revisao, atualizadoEm:linha.atualizado_em.toISOString(), emExemplos:Boolean(linha.em_exemplos) }
  }

  async buscarPortfolioPublicado(endereco: string) {
    // Não lê o rascunho (conteudo): a leitura pública só usa a versão publicada, e o rascunho pode ser grande.
    const colunas = 'id, usuario_id, endereco, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em'
    const result = await this.pool.query(
      `SELECT ${colunas} FROM portfolios WHERE endereco = $1 AND publicado = true AND conteudo_publicado IS NOT NULL`,
      [endereco],
    )
    if (result.rows[0]) return comVersaoPublicada(mapearPortfolio(result.rows[0]))
    // Endereço antigo (alias): resolve para o site atual, desde que ele continue publicado.
    const porAlias = await this.pool.query(
      `SELECT ${colunas.split(', ').map((coluna) => `p.${coluna}`).join(', ')}
         FROM aliases_endereco a JOIN portfolios p ON p.id = a.portfolio_id
        WHERE a.endereco = $1 AND p.publicado = true AND p.conteudo_publicado IS NOT NULL`,
      [endereco],
    )
    return porAlias.rows[0] ? comVersaoPublicada(mapearPortfolio(porAlias.rows[0])) : undefined
  }

  async enderecoDisponivel(endereco: string, portfolioId?: string) {
    const emSite = await this.pool.query(
      'SELECT 1 FROM portfolios WHERE endereco = $1 AND ($2::uuid IS NULL OR id <> $2) LIMIT 1',
      [endereco, portfolioId ?? null],
    )
    if (emSite.rows[0]) return false
    const emAlias = await this.pool.query(
      'SELECT 1 FROM aliases_endereco WHERE endereco = $1 AND ($2::uuid IS NULL OR portfolio_id <> $2) LIMIT 1',
      [endereco, portfolioId ?? null],
    )
    return !emAlias.rows[0]
  }

  async renomearEndereco(usuarioId: string, enderecoAtual: string | undefined, novoEndereco: string) {
    const cliente = await this.pool.connect()
    try {
      await cliente.query('BEGIN')
      // Trava pelo endereço desejado: duas contas disputando o mesmo endereço esperam uma pela outra,
      // e a checagem de site/alias acontece sempre depois da troca anterior estar gravada.
      await cliente.query('SELECT pg_advisory_xact_lock(hashtext($1))', [novoEndereco])
      const alvo = await cliente.query(
        `SELECT * FROM portfolios WHERE usuario_id = $1 AND ($2::text IS NULL OR endereco = $2)
         ORDER BY criado_em, id LIMIT 1 FOR UPDATE`,
        [usuarioId, enderecoAtual ?? null],
      )
      const atual = alvo.rows[0]
      if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
      if (atual.endereco === novoEndereco) {
        await cliente.query('COMMIT')
        return mapearPortfolio(atual)
      }
      const ocupado = await cliente.query('SELECT 1 FROM portfolios WHERE endereco = $1 AND id <> $2 LIMIT 1', [novoEndereco, atual.id])
      if (ocupado.rows[0]) throw new Error('ENDERECO_EM_USO')
      const alias = (await cliente.query('SELECT portfolio_id FROM aliases_endereco WHERE endereco = $1', [novoEndereco])).rows[0]
      if (alias && alias.portfolio_id !== atual.id) throw new Error('ENDERECO_EM_USO')
      // Alias próprio do mesmo endereço é absorvido; o endereço antigo fica reservado para este site.
      if (alias) await cliente.query('DELETE FROM aliases_endereco WHERE endereco = $1', [novoEndereco])
      await cliente.query(
        'INSERT INTO aliases_endereco (endereco, portfolio_id, usuario_id) VALUES ($1, $2, $3)',
        [atual.endereco, atual.id, usuarioId],
      )
      const salvo = await cliente.query('UPDATE portfolios SET endereco = $2 WHERE id = $1 RETURNING *', [atual.id, novoEndereco])
      await cliente.query('COMMIT')
      return mapearPortfolio(salvo.rows[0])
    } catch (erro: any) {
      await cliente.query('ROLLBACK')
      if (erro.code === '23505') throw new Error('ENDERECO_EM_USO')
      throw erro
    } finally {
      cliente.release()
    }
  }

  async listarAliases(portfolioId: string) {
    const resultado = await this.pool.query(
      'SELECT endereco FROM aliases_endereco WHERE portfolio_id = $1 ORDER BY criado_em, endereco',
      [portfolioId],
    )
    return resultado.rows.map((linha) => linha.endereco as string)
  }

  async salvarPortfolio(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
    endereco?: string,
    limiteDePublicados?: number,
  ) {
    if (destino !== 'publicar' || limiteDePublicados === undefined) {
      return this.gravarPortfolio(this.pool, usuarioId, revisaoEsperada, conteudo, destino, endereco)
    }
    const cliente = await this.pool.connect()
    try {
      await cliente.query('BEGIN')
      // Trava a linha da conta: duas publicações simultâneas esperam uma pela outra e a contagem fica correta.
      await cliente.query('SELECT id FROM usuarios WHERE id = $1 FOR UPDATE', [usuarioId])
      const alvo = await cliente.query(
        `SELECT publicado FROM portfolios WHERE usuario_id = $1 AND ($2::text IS NULL OR endereco = $2)
         ORDER BY criado_em, id LIMIT 1`,
        [usuarioId, endereco ?? null],
      )
      if (alvo.rows[0] && !alvo.rows[0].publicado) {
        const contagem = await cliente.query('SELECT COUNT(*)::int AS total FROM portfolios WHERE usuario_id = $1 AND publicado', [usuarioId])
        if (contagem.rows[0].total >= limiteDePublicados) throw new Error('LIMITE_DE_PUBLICACAO')
      }
      const salvo = await this.gravarPortfolio(cliente, usuarioId, revisaoEsperada, conteudo, destino, endereco)
      await cliente.query('COMMIT')
      return salvo
    } catch (erro) {
      await cliente.query('ROLLBACK')
      throw erro
    } finally {
      cliente.release()
    }
  }

  private async gravarPortfolio(
    executor: { query: Pool['query'] },
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
    endereco?: string,
  ) {
    // Cada destino muda só o que precisa: o rascunho (conteudo) sempre; a versão publicada só ao publicar.
    const alteracoesDaPublicacao: Record<DestinoDoSalvamento, string> = {
      rascunho: '',
      publicar: ', conteudo_publicado = $3, publicado = true',
      despublicar: ', conteudo_publicado = NULL, publicado = false',
      assistente: `, conteudo_publicado = CASE WHEN conteudo_publicado IS NULL THEN NULL
                     ELSE jsonb_set(conteudo_publicado, '{assistant}', $3::jsonb -> 'assistant') END`,
    }
    const result = await executor.query(
      `UPDATE portfolios
       SET conteudo = $3, revisao = revisao + 1, atualizado_em = NOW()${alteracoesDaPublicacao[destino]}
       WHERE id = (SELECT id FROM portfolios WHERE usuario_id = $1 AND ($4::text IS NULL OR endereco = $4)
                   ORDER BY criado_em, id LIMIT 1)
         AND revisao = $2
       RETURNING *`,
      [usuarioId, revisaoEsperada, conteudo, endereco ?? null],
    )
    if (result.rows[0]) return mapearPortfolio(result.rows[0])
    const atual = await this.buscarPortfolioPorUsuario(usuarioId, endereco)
    if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
    throw new Error('CONFLITO_REVISAO')
  }

  async definirEmExemplos(usuarioId: string, valor: boolean, endereco?: string) {
    // Não mexe em revisao nem em conteudo: é uma escolha da dona, separada da edição do site.
    const result = await this.pool.query(
      `UPDATE portfolios SET em_exemplos = $2
        WHERE id = (SELECT id FROM portfolios WHERE usuario_id = $1 AND ($3::text IS NULL OR endereco = $3)
                    ORDER BY criado_em, id LIMIT 1)`,
      [usuarioId, valor, endereco ?? null],
    )
    if (result.rowCount === 0) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
  }

  async listarExemplos(): Promise<LinhaDeExemplo[]> {
    const result = await this.pool.query(
      `SELECT p.endereco,
              p.usuario_id,
              p.atualizado_em,
              (u.papel = 'administradora') AS eh_administradora,
              (u.email LIKE $1) AS eh_conta_de_exemplo,
              p.conteudo_publicado->'profile'->>'name' AS nome_do_perfil,
              p.conteudo_publicado->'website'->>'nome' AS nome_do_site,
              p.conteudo_publicado->'website'->>'tipo' AS tipo_do_site,
              p.conteudo_publicado->'prototypeState'->>'ana_portfolio_editor_v106' AS estado_do_editor
         FROM portfolios p
         JOIN usuarios u ON u.id = p.usuario_id
        WHERE p.publicado AND p.conteudo_publicado IS NOT NULL AND u.status = 'ativo' AND p.em_exemplos
        ORDER BY (u.papel = 'administradora') DESC, p.atualizado_em DESC
      `,
      [`%@${DOMINIO_DAS_CONTAS_DE_EXEMPLO}`],
    )
    return result.rows.map((linha): LinhaDeExemplo => ({
      usuarioId: linha.usuario_id,
      endereco: linha.endereco,
      atualizadoEm: linha.atualizado_em.toISOString(),
      ehAdministradora: linha.eh_administradora,
      ehContaDeExemplo: linha.eh_conta_de_exemplo,
      nomeDoPerfil: linha.nome_do_perfil ?? undefined,
      nomeDoSite: linha.nome_do_site ?? undefined,
      tipoDoSite: linha.tipo_do_site ?? undefined,
      estadoDoEditor: linha.estado_do_editor ?? undefined,
    }))
  }

  async criarSessao(sessao: SessaoUsuario) {
    await this.pool.query(
      `INSERT INTO sessoes (id, usuario_id, token_hash, expiracao)
       VALUES ($1, $2, $3, $4)`,
      [sessao.id, sessao.usuarioId, sessao.tokenHash, sessao.expiraEm],
    )
  }

  async listarSessoes(usuarioId: string) {
    const result = await this.pool.query(
      `SELECT id, usuario_id, token_hash, expiracao, criado_em, encerrada_em
         FROM sessoes
        WHERE usuario_id = $1 AND encerrada_em IS NULL AND expiracao > NOW()
        ORDER BY criado_em DESC`,
      [usuarioId],
    )
    return result.rows.map((linha): SessaoUsuario => ({
      id: linha.id,
      usuarioId: linha.usuario_id,
      tokenHash: linha.token_hash,
      expiraEm: linha.expiracao.toISOString(),
      criadoEm: linha.criado_em.toISOString(),
      encerradaEm: linha.encerrada_em?.toISOString(),
    }))
  }

  async sessaoAtiva(sessaoId: string, usuarioId: string, papel: PapelUsuario) {
    const result = await this.pool.query(
      `SELECT 1 FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
       WHERE s.id = $1 AND s.usuario_id = $2 AND s.encerrada_em IS NULL AND s.expiracao > NOW()
         AND u.status = 'ativo' AND u.papel = $3`,
      [sessaoId, usuarioId, papel],
    )
    return result.rowCount === 1
  }

  async encerrarSessao(sessaoId: string, usuarioId: string) {
    await this.pool.query(
      'UPDATE sessoes SET encerrada_em = NOW() WHERE id = $1 AND usuario_id = $2',
      [sessaoId, usuarioId],
    )
  }

  async encerrarSessoesDoUsuario(usuarioId: string) {
    await this.pool.query(
      'UPDATE sessoes SET encerrada_em = NOW() WHERE usuario_id = $1 AND encerrada_em IS NULL',
      [usuarioId],
    )
  }

  async criarCodigoAutenticacao(desafio: DesafioCodigoAutenticacao) {
    await this.pool.query('DELETE FROM codigos_autenticacao WHERE expira_em <= NOW()')
    const result = await this.pool.query(
      `INSERT INTO codigos_autenticacao
         (email, tipo, codigo_hash, dados, expira_em, enviado_em, tentativas, consumido_em)
       VALUES ($1, $2, $3, $4, $5, NOW(), 0, NULL)
       ON CONFLICT (email, tipo) DO UPDATE
         SET codigo_hash = EXCLUDED.codigo_hash,
             dados = EXCLUDED.dados,
             expira_em = EXCLUDED.expira_em,
             enviado_em = NOW(),
             tentativas = 0,
             consumido_em = NULL
       WHERE codigos_autenticacao.enviado_em <= NOW() - INTERVAL '60 seconds'
       RETURNING email`,
      [desafio.email, desafio.tipo, desafio.codigoHash, desafio.dados ?? null, desafio.expiraEm],
    )
    return result.rowCount === 1
  }

  async verificarCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao, codigoHash: string) {
    const result = await this.pool.query(
      `UPDATE codigos_autenticacao
          SET tentativas = tentativas + 1,
              consumido_em = CASE WHEN codigo_hash = $3 THEN NOW() ELSE consumido_em END
        WHERE email = $1 AND tipo = $2 AND expira_em > NOW()
          AND consumido_em IS NULL AND tentativas < 5
        RETURNING dados, (codigo_hash = $3) AS valido`,
      [email, tipo, codigoHash],
    )
    const linha = result.rows[0]
    return linha?.valido
      ? { valido: true, dados: linha.dados ?? undefined }
      : { valido: false }
  }

  async redefinirSenhaComCodigo(email: string, codigoHash: string, senhaHash: string) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const resultadoCodigo = await client.query(
        `SELECT codigo_hash, tentativas
           FROM codigos_autenticacao
          WHERE email = $1 AND tipo = 'redefinir_senha'
            AND expira_em > NOW() AND consumido_em IS NULL
          FOR UPDATE`,
        [email],
      )
      const codigo = resultadoCodigo.rows[0]
      if (!codigo || codigo.tentativas >= 5) {
        await client.query('COMMIT')
        return undefined
      }

      await client.query(
        `UPDATE codigos_autenticacao SET tentativas = tentativas + 1
          WHERE email = $1 AND tipo = 'redefinir_senha'`,
        [email],
      )
      if (codigo.codigo_hash !== codigoHash) {
        await client.query('COMMIT')
        return undefined
      }

      const usuario = await client.query(
        `UPDATE usuarios SET senha_hash = $2
          WHERE email = $1 AND status = 'ativo' AND email_verificado = TRUE
          RETURNING id`,
        [email, senhaHash],
      )
      await client.query(
        `UPDATE codigos_autenticacao SET consumido_em = NOW()
          WHERE email = $1 AND tipo = 'redefinir_senha'`,
        [email],
      )
      const linha = usuario.rows[0]
      if (!linha) {
        await client.query('COMMIT')
        return undefined
      }

      await client.query(
        'UPDATE sessoes SET encerrada_em = NOW() WHERE usuario_id = $1 AND encerrada_em IS NULL',
        [linha.id],
      )
      await client.query('COMMIT')
      return email
    } catch (erro) {
      await client.query('ROLLBACK')
      throw erro
    } finally {
      client.release()
    }
  }

  async removerCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao) {
    await this.pool.query('DELETE FROM codigos_autenticacao WHERE email = $1 AND tipo = $2', [email, tipo])
  }

  async registrarTentativaAutenticacao(chave: string) {
    await this.pool.query("DELETE FROM tentativas_autenticacao WHERE criado_em <= NOW() - INTERVAL '1 day'")
    await this.pool.query('INSERT INTO tentativas_autenticacao (chave) VALUES ($1)', [chave])
  }

  async contarTentativasAutenticacao(chave: string, janelaMs: number) {
    const result = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM tentativas_autenticacao
        WHERE chave = $1 AND criado_em > NOW() - make_interval(secs => $2::double precision / 1000)`,
      [chave, janelaMs],
    )
    return result.rows[0].total as number
  }

  async limparTentativasAutenticacao(chave: string) {
    await this.pool.query('DELETE FROM tentativas_autenticacao WHERE chave = $1', [chave])
  }

  async registrarEventoEnvioEmail(evento: EventoEnvioEmail) {
    await this.pool.query("DELETE FROM eventos_envio_email WHERE criado_em <= NOW() - INTERVAL '7 days'")
    await this.pool.query(
      `INSERT INTO eventos_envio_email
         (email_hash, ip_hash, operacao, situacao, categoria, status_http, codigo_provedor,
          mensagem_sanitizada, identificador_provedor, correlacao)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        evento.emailHash,
        evento.ipHash ?? null,
        evento.operacao,
        evento.situacao,
        evento.categoria ?? null,
        evento.statusHttp ?? null,
        evento.codigoProvedor ?? null,
        evento.mensagemSanitizada ?? null,
        evento.identificadorProvedor ?? null,
        evento.correlacao ?? null,
      ],
    )
  }

  async contarEventosEnvioEmail(filtro: FiltroEventosEnvioEmail) {
    const result = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM eventos_envio_email
        WHERE criado_em > $1
          AND ($2::text IS NULL OR email_hash = $2)
          AND ($3::text IS NULL OR ip_hash = $3)`,
      [filtro.desde, filtro.emailHash ?? null, filtro.ipHash ?? null],
    )
    return result.rows[0].total as number
  }

  async criarContato(contato: MensagemContato) {
    await this.pool.query(
      `INSERT INTO mensagens_contato (id, portfolio_id, nome, email, mensagem, ip_hash, criada_em, aviso_enviado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [contato.id, contato.portfolioId, contato.nome, contato.email, contato.mensagem, contato.ipHash, contato.criadaEm, contato.avisoEnviado],
    )
  }

  async buscarContato(id: string) {
    const result = await this.pool.query('SELECT * FROM mensagens_contato WHERE id = $1', [id])
    return result.rows[0] ? mapearContato(result.rows[0]) : undefined
  }

  async listarContatos(portfolioId: string, limite: number, deslocamento: number) {
    const itens = await this.pool.query(
      'SELECT * FROM mensagens_contato WHERE portfolio_id = $1 ORDER BY criada_em DESC, id LIMIT $2 OFFSET $3',
      [portfolioId, limite, deslocamento],
    )
    const total = await this.pool.query('SELECT COUNT(*)::int AS total FROM mensagens_contato WHERE portfolio_id = $1', [portfolioId])
    return { itens: itens.rows.map(mapearContato), total: total.rows[0].total as number }
  }

  async contarContatos(filtro: FiltroContatos) {
    const result = await this.pool.query(
      `SELECT COUNT(*)::int AS total FROM mensagens_contato
        WHERE criada_em > $1
          AND ($2::uuid IS NULL OR portfolio_id = $2)
          AND ($3::text IS NULL OR ip_hash = $3)
          AND ($4::boolean IS NOT TRUE OR aviso_enviado)`,
      [filtro.desde, filtro.portfolioId ?? null, filtro.ipHash ?? null, filtro.apenasComAviso ?? null],
    )
    return result.rows[0].total as number
  }

  async definirContatoLido(id: string, lida: boolean) {
    const result = await this.pool.query(
      'UPDATE mensagens_contato SET lida_em = CASE WHEN $2::boolean THEN COALESCE(lida_em, NOW()) ELSE NULL END WHERE id = $1 RETURNING *',
      [id, lida],
    )
    return result.rows[0] ? mapearContato(result.rows[0]) : undefined
  }

  async marcarAvisoDeContatoEnviado(id: string) {
    await this.pool.query('UPDATE mensagens_contato SET aviso_enviado = TRUE WHERE id = $1', [id])
  }

  async buscarUsuarioPorGoogle(subject: string) {
    const result = await this.pool.query(
      `SELECT u.* FROM usuarios u
         JOIN identidades_externas i ON i.usuario_id = u.id
        WHERE i.provedor = 'google' AND i.id_externo = $1`,
      [subject],
    )
    return result.rows[0] ? mapearUsuario(result.rows[0]) : undefined
  }

  async vincularGoogle(usuarioId: string, subject: string, email: string) {
    try {
      await this.pool.query(
        `INSERT INTO identidades_externas (provedor, id_externo, usuario_id, email)
         VALUES ('google', $1, $2, $3)
         ON CONFLICT (provedor, id_externo) DO NOTHING`,
        [subject, usuarioId, email],
      )
      const result = await this.pool.query(
        `SELECT usuario_id FROM identidades_externas
          WHERE provedor = 'google' AND id_externo = $1`,
        [subject],
      )
      if (result.rows[0]?.usuario_id !== usuarioId) throw new Error('IDENTIDADE_GOOGLE_EM_USO')
    } catch (error: any) {
      if (error.code === '23505') throw new Error('IDENTIDADE_GOOGLE_EM_USO')
      throw error
    }
  }

  async criarUsuarioGoogleComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario, subject: string) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        `INSERT INTO usuarios (id, nome, email, senha_hash, email_verificado, papel, status, criado_em)
         VALUES ($1, $2, $3, $4, TRUE, $5, $6, $7)`,
        [usuario.id, usuario.nome, usuario.email, usuario.senhaHash, usuario.papel, usuario.status, usuario.criadoEm],
      )
      const aliasExistente = await client.query('SELECT 1 FROM aliases_endereco WHERE endereco = $1 LIMIT 1', [portfolio.endereco])
      if (aliasExistente.rows[0]) throw new Error('IDENTIDADE_GOOGLE_OU_EMAIL_EM_USO')
      await client.query(
        `INSERT INTO portfolios (id, usuario_id, endereco, conteudo, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          portfolio.id,
          portfolio.usuarioId,
          portfolio.endereco,
          portfolio.conteudo,
          portfolio.conteudoPublicado ?? null,
          portfolio.publicado,
          portfolio.emExemplos,
          portfolio.revisao,
          portfolio.atualizadoEm,
        ],
      )
      await client.query(
        `INSERT INTO identidades_externas (provedor, id_externo, usuario_id, email)
         VALUES ('google', $1, $2, $3)`,
        [subject, usuario.id, usuario.email],
      )
      await client.query('COMMIT')
    } catch (error: any) {
      await client.query('ROLLBACK')
      if (error.code === '23505') throw new Error('IDENTIDADE_GOOGLE_OU_EMAIL_EM_USO')
      throw error
    } finally {
      client.release()
    }
  }

  async criarEstadoOAuthGoogle(estado: EstadoOAuthGoogle) {
    await this.pool.query('DELETE FROM estados_oauth_google WHERE expira_em <= NOW()')
    await this.pool.query(
      `INSERT INTO estados_oauth_google (hash_estado, modo, usuario_id, verificador_pkce, expira_em)
       VALUES ($1, $2, $3, $4, $5)`,
      [estado.hashEstado, estado.modo, estado.usuarioId ?? null, estado.verificadorPkce, estado.expiraEm],
    )
  }

  async consumirEstadoOAuthGoogle(hashEstado: string) {
    const result = await this.pool.query(
      `UPDATE estados_oauth_google SET consumido_em = NOW()
        WHERE hash_estado = $1 AND consumido_em IS NULL AND expira_em > NOW()
        RETURNING hash_estado, modo, usuario_id, verificador_pkce, expira_em`,
      [hashEstado],
    )
    const linha = result.rows[0]
    return linha
      ? {
          hashEstado: linha.hash_estado,
          modo: linha.modo,
          usuarioId: linha.usuario_id ?? undefined,
          verificadorPkce: linha.verificador_pkce,
          expiraEm: linha.expira_em.toISOString(),
        } satisfies EstadoOAuthGoogle
      : undefined
  }

  async criarTicketLoginGoogle(ticket: TicketLoginGoogle) {
    await this.pool.query('DELETE FROM tickets_login_google WHERE expira_em <= NOW()')
    await this.pool.query(
      `INSERT INTO tickets_login_google (hash_ticket, usuario_id, expira_em)
       VALUES ($1, $2, $3)`,
      [ticket.hashTicket, ticket.usuarioId, ticket.expiraEm],
    )
  }

  async consumirTicketLoginGoogle(hashTicket: string) {
    const result = await this.pool.query(
      `UPDATE tickets_login_google SET consumido_em = NOW()
        WHERE hash_ticket = $1 AND consumido_em IS NULL AND expira_em > NOW()
        RETURNING usuario_id`,
      [hashTicket],
    )
    return result.rows[0]?.usuario_id
  }

  async criarDesafioMfa(usuarioId: string, hash: string, expiraEm: string) {
    const result = await this.pool.query(
      `INSERT INTO mfa_administrativa (usuario_id, hash_desafio, expira_em)
       VALUES ($1, $2, $3)
       ON CONFLICT (usuario_id) DO UPDATE SET hash_desafio = EXCLUDED.hash_desafio,
         expira_em = EXCLUDED.expira_em, tentativas = 0, consumido = FALSE
       WHERE mfa_administrativa.consumido OR mfa_administrativa.expira_em <= NOW()
       RETURNING usuario_id`, [usuarioId, hash, expiraEm])
    return result.rowCount === 1
  }

  async buscarDesafioMfa(hash: string) {
    const result = await this.pool.query(
      `SELECT usuario_id FROM mfa_administrativa WHERE hash_desafio = $1 AND NOT consumido
       AND expira_em > NOW() AND tentativas < 5`, [hash])
    return result.rows[0]?.usuario_id
  }

  async verificarDesafioMfa(hash: string, passo: number | null) {
    const result = await this.pool.query(
      `UPDATE mfa_administrativa SET tentativas = tentativas + 1,
       consumido = CASE WHEN $2::bigint IS NOT NULL AND (ultimo_passo IS NULL OR $2 > ultimo_passo) THEN TRUE ELSE FALSE END,
       ultimo_passo = CASE WHEN $2::bigint IS NOT NULL AND (ultimo_passo IS NULL OR $2 > ultimo_passo) THEN $2 ELSE ultimo_passo END
       WHERE hash_desafio = $1 AND NOT consumido AND expira_em > NOW() AND tentativas < 5
       RETURNING consumido`, [hash, passo])
    return result.rows[0]?.consumido === true
  }

  async consumirRecuperacaoMfa(hash: string, codigoHash: string | null) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      // A atualização bloqueia a linha do desafio e compartilha o limite TOTP.
      const desafio = await client.query(
        `UPDATE mfa_administrativa SET tentativas = tentativas + 1
         WHERE hash_desafio = $1 AND NOT consumido AND expira_em > NOW() AND tentativas < 5
         RETURNING usuario_id`, [hash])
      let consumido = false
      if (desafio.rowCount === 1 && codigoHash) {
        const uso = await client.query(
          `INSERT INTO mfa_recuperacao_consumida (usuario_id, hash_codigo)
           VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING usuario_id`,
          [desafio.rows[0].usuario_id, codigoHash])
        consumido = uso.rowCount === 1
        if (consumido) await client.query('UPDATE mfa_administrativa SET consumido = TRUE WHERE hash_desafio = $1', [hash])
      }
      await client.query('COMMIT')
      return consumido
    } catch (erro) {
      await client.query('ROLLBACK')
      throw erro
    } finally { client.release() }
  }

  async listarPlanos() {
    const result = await this.pool.query('SELECT * FROM planos ORDER BY valor_centavos, id')
    return result.rows.map(mapearPlano)
  }

  async buscarPlano(id: string) {
    const result = await this.pool.query('SELECT * FROM planos WHERE id = $1', [id])
    return result.rows[0] ? mapearPlano(result.rows[0]) : undefined
  }

  async salvarPlano(plano: Plano) {
    await this.pool.query(
      `UPDATE planos SET nome = $2, descricao = $3, valor_centavos = $4, periodicidade = $5,
              limite_sites_publicados = $6, disponivel = $7, atualizado_em = $8,
              valor_criacao_centavos = $9, limite_manutencao = $10, servicos_inclusos = $11, design_disponivel = $12, cardapio_disponivel = $13, whatsapp_disponivel = $14, gamificacao_disponivel = $15, cena3d_disponivel = $16, efeitos_disponiveis = $17, limite_geracoes_ia = $18, vitrine = $19::jsonb
        WHERE id = $1`,
      [plano.id, plano.nome, plano.descricao, plano.valorCentavos, plano.periodicidade,
        plano.limiteSitesPublicados, plano.disponivel, plano.atualizadoEm,
        plano.valorCriacaoCentavos, plano.limiteManutencao, plano.servicosInclusos, plano.designDisponivel ?? null, plano.cardapioDisponivel ?? null, plano.whatsappDisponivel ?? null, plano.gamificacaoDisponivel ?? null, plano.cena3dDisponivel ?? null, plano.efeitosDisponiveis ?? null, plano.limiteGeracoesIA ?? 0, plano.vitrine?JSON.stringify(plano.vitrine):null],
    )
  }

  async criarPlano(plano:Plano) {
    const resultado=await this.pool.query(
      `INSERT INTO planos (id,nome,descricao,valor_centavos,periodicidade,limite_sites_publicados,disponivel,atualizado_em,
      valor_criacao_centavos,limite_manutencao,servicos_inclusos,design_disponivel,cardapio_disponivel,whatsapp_disponivel,
      gamificacao_disponivel,cena3d_disponivel,efeitos_disponiveis,limite_geracoes_ia)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) ON CONFLICT (id) DO NOTHING`,
      [plano.id,plano.nome,plano.descricao,plano.valorCentavos,plano.periodicidade,plano.limiteSitesPublicados,plano.disponivel,plano.atualizadoEm,
      plano.valorCriacaoCentavos,plano.limiteManutencao,plano.servicosInclusos,plano.designDisponivel??null,plano.cardapioDisponivel??null,plano.whatsappDisponivel??null,
      plano.gamificacaoDisponivel??null,plano.cena3dDisponivel??null,plano.efeitosDisponiveis??null,plano.limiteGeracoesIA??0])
    return (resultado.rowCount??0)>0
  }

  async contarGeracoesIA(chave: string) {
    const result = await this.pool.query('SELECT usos FROM cotas_geracao_ia WHERE chave = $1',[chave])
    return Number(result.rows[0]?.usos ?? 0)
  }

  // Uma reserva é indivisível entre todas as cotas e todas as instâncias do servidor.
  async reservarGeracaoIA(cotas: {chave:string; limite:number}[]) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query('SELECT pg_advisory_xact_lock(73100412)')
      const result = await client.query('SELECT chave, usos FROM cotas_geracao_ia WHERE chave = ANY($1::text[])',[cotas.map(c=>c.chave)])
      const usos = new Map(result.rows.map(r=>[r.chave,Number(r.usos)]))
      if (cotas.some(c=>(usos.get(c.chave)??0)>=c.limite)) {
        await client.query('ROLLBACK')
        return false
      }
      for(const c of cotas) await client.query('INSERT INTO cotas_geracao_ia (chave, usos) VALUES ($1,1) ON CONFLICT(chave) DO UPDATE SET usos=cotas_geracao_ia.usos+1',[c.chave])
      await client.query('COMMIT')
      return true
    } catch(erro) {
      await client.query('ROLLBACK')
      throw erro
    } finally {client.release()}
  }

  async buscarAssinatura(usuarioId: string) {
    const result = await this.pool.query('SELECT * FROM assinaturas WHERE usuario_id = $1', [usuarioId])
    return result.rows[0] ? mapearAssinatura(result.rows[0]) : undefined
  }

  async listarAssinaturas() {
    const result = await this.pool.query('SELECT * FROM assinaturas ORDER BY criada_em')
    return result.rows.map(mapearAssinatura)
  }

  async salvarAssinatura(assinatura: Assinatura, executor: Pool | PoolClient = this.pool) {
    await executor.query(
      `INSERT INTO assinaturas (id, usuario_id, plano_id, valor_centavos, periodicidade, limite_sites_publicados,
                                status, proximo_vencimento, criada_em, atualizada_em)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (usuario_id) DO UPDATE SET
         plano_id = EXCLUDED.plano_id, valor_centavos = EXCLUDED.valor_centavos, periodicidade = EXCLUDED.periodicidade,
         limite_sites_publicados = EXCLUDED.limite_sites_publicados, status = EXCLUDED.status,
         proximo_vencimento = EXCLUDED.proximo_vencimento, atualizada_em = EXCLUDED.atualizada_em`,
      [assinatura.id, assinatura.usuarioId, assinatura.planoId, assinatura.valorCentavos, assinatura.periodicidade,
        assinatura.limiteSitesPublicados, assinatura.status, assinatura.proximoVencimento ?? null,
        assinatura.criadaEm, assinatura.atualizadaEm],
    )
  }

  async criarPagamento(pagamento: Pagamento, executor: Pool | PoolClient = this.pool) {
    await executor.query(
      `INSERT INTO pagamentos (id, assinatura_id, usuario_id, valor_centavos, moeda, status, metodo, referencia_externa,
                               criado_em, informado_em, pago_em, confirmado_por, txid, referencia_bancaria,
                               plano_id, aceite_assinatura_em, nome_pagador, cupom_codigo, desconto_centavos, plano_valor_centavos, plano_periodicidade, plano_limite_sites)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)`,
      [pagamento.id, pagamento.assinaturaId, pagamento.usuarioId, pagamento.valorCentavos, pagamento.moeda,
        pagamento.status, pagamento.metodo, pagamento.referenciaExterna ?? null, pagamento.criadoEm,
        pagamento.informadoEm ?? null, pagamento.pagoEm ?? null, pagamento.confirmadoPor ?? null,
        pagamento.txid ?? null, pagamento.referenciaBancaria ?? null, pagamento.planoId ?? null,
        pagamento.aceiteAssinaturaEm ?? null, pagamento.nomePagador ?? null, pagamento.cupomCodigo ?? null, pagamento.descontoCentavos ?? null, pagamento.planoValorCentavos??null, pagamento.planoPeriodicidade??null, pagamento.planoLimiteSites??null],
    )
  }

  async criarCobranca(assinatura: Assinatura, pagamento: Pagamento, primeiraCompra: boolean) {
    const cliente=await this.pool.connect()
    try {
      await cliente.query('BEGIN')
      await cliente.query('SELECT id FROM usuarios WHERE id=$1 FOR UPDATE',[pagamento.usuarioId])
      const anteriores=(await cliente.query('SELECT status FROM pagamentos WHERE usuario_id=$1',[pagamento.usuarioId])).rows
      if(anteriores.some(p=>p.status==='pendente'||p.status==='informado')) { await cliente.query('ROLLBACK'); return 'aberta' as const }
      if(primeiraCompra && anteriores.some(p=>p.status==='pago'||p.status==='estornado')) { await cliente.query('ROLLBACK'); return 'cupom_invalido' as const }
      const atual=(await cliente.query('SELECT id FROM assinaturas WHERE usuario_id=$1',[pagamento.usuarioId])).rows[0]
      if(atual) { assinatura={...assinatura,id:atual.id}; pagamento={...pagamento,assinaturaId:atual.id} }
      if(!atual) await this.salvarAssinatura(assinatura,cliente)
      await this.criarPagamento(pagamento,cliente)
      await cliente.query('COMMIT')
      return 'criada' as const
    } catch(e) { await cliente.query('ROLLBACK'); throw e }
    finally { cliente.release() }
  }

  async buscarPagamento(id: string) {
    const result = await this.pool.query('SELECT * FROM pagamentos WHERE id = $1', [id])
    return result.rows[0] ? mapearPagamento(result.rows[0]) : undefined
  }

  async listarPagamentos(usuarioId?: string) {
    const result = await this.pool.query(
      'SELECT * FROM pagamentos WHERE ($1::uuid IS NULL OR usuario_id = $1) ORDER BY criado_em DESC',
      [usuarioId ?? null],
    )
    return result.rows.map(mapearPagamento)
  }

  async transicionarPagamento(id: string, de: StatusDoPagamento, para: StatusDoPagamento, referenciaExterna?: string, pagoEm?: string) {
    // O WHERE status = $2 é o que garante que só um evento vence quando o provedor repete a notificação.
    const result = await this.pool.query(
      `UPDATE pagamentos
          SET status = $3, referencia_externa = COALESCE($4, referencia_externa), pago_em = COALESCE($5, pago_em)
        WHERE id = $1 AND status = $2`,
      [id, de, para, referenciaExterna ?? null, pagoEm ?? null],
    )
    return (result.rowCount ?? 0) > 0
  }

  async encerrarPagamento(id: string, encerradoEm: string) {
    // Encerra a cobrança e, apenas se nunca houve pagamento nem outra cobrança em aberto,
    // cancela a proposta inicial. Não altera uma assinatura paga ou seu vencimento.
    const resultado = await this.pool.query(
      `WITH encerrado AS (
        UPDATE pagamentos SET status = 'falhou' WHERE id = $1 AND status IN ('pendente', 'informado') RETURNING id, assinatura_id
      ), proposta AS (
        UPDATE assinaturas a SET status = 'cancelada', atualizada_em = $2
        FROM encerrado e WHERE a.id = e.assinatura_id AND a.status = 'pendente' AND a.proximo_vencimento IS NULL
          AND NOT EXISTS (SELECT 1 FROM pagamentos p WHERE p.assinatura_id = a.id AND p.id <> e.id AND p.status IN ('pendente', 'informado', 'pago'))
        RETURNING a.id
      ) SELECT id FROM encerrado`, [id, encerradoEm],
    )
    return (resultado.rowCount ?? 0) > 0
  }

  async informarPagamento(id: string, usuarioId: string, informadoEm: string, nomePagador: string) {
    const result = await this.pool.query(
      `UPDATE pagamentos SET status = 'informado', informado_em = $3, nome_pagador = $4
        WHERE id = $1 AND usuario_id = $2 AND status = 'pendente'`,
      [id, usuarioId, informadoEm, nomePagador],
    )
    return (result.rowCount ?? 0) > 0
  }

  async registrarAceiteDaAssinatura(id: string, usuarioId: string, aceiteEm: string) {
    const result = await this.pool.query(
      `UPDATE pagamentos SET aceite_assinatura_em = COALESCE(aceite_assinatura_em, $3)
        WHERE id = $1 AND usuario_id = $2 AND status = 'pendente'`,
      [id, usuarioId, aceiteEm],
    )
    return (result.rowCount ?? 0) > 0
  }

  async definirTxidSeAusente(id: string, txid: string) {
    const result = await this.pool.query(
      'UPDATE pagamentos SET txid = $2 WHERE id = $1 AND txid IS NULL',
      [id, txid],
    )
    return (result.rowCount ?? 0) > 0
  }

  async confirmarPagamentoManual(id: string, administradoraId: string, confirmadoEm: string, diasDeAcesso: number, referenciaBancaria: string) {
    const cliente = await this.pool.connect()
    try {
      await cliente.query('BEGIN')
      const pagamento = (await cliente.query('SELECT * FROM pagamentos WHERE id = $1 FOR UPDATE', [id])).rows[0]
      if (!pagamento || pagamento.status === 'pago') {
        await cliente.query('ROLLBACK')
        return 'duplicado' as const
      }
      if (pagamento.status !== 'informado') {
        await cliente.query('ROLLBACK')
        return 'nao_informado' as const
      }
      // A mesma referência bancária não aprova duas cobranças (o índice único cobre a corrida).
      const referenciaUsada = (await cliente.query(
        'SELECT 1 FROM pagamentos WHERE referencia_bancaria = $1 AND id <> $2',
        [referenciaBancaria, id],
      )).rows[0]
      if (referenciaUsada) {
        await cliente.query('ROLLBACK')
        return 'referencia_em_uso' as const
      }
      const assinatura = (await cliente.query('SELECT * FROM assinaturas WHERE usuario_id = $1 FOR UPDATE', [pagamento.usuario_id])).rows[0]
      if (!assinatura) {
        await cliente.query('ROLLBACK')
        return 'duplicado' as const
      }
      await cliente.query(
        `UPDATE pagamentos SET status = 'pago', pago_em = $2, confirmado_por = $3, referencia_bancaria = $4 WHERE id = $1`,
        [id, confirmadoEm, administradoraId, referenciaBancaria],
      )
      await cliente.query(
        `UPDATE assinaturas
            SET status = 'ativa',
                plano_id = COALESCE($4, plano_id), valor_centavos = COALESCE($5, valor_centavos),
                periodicidade = COALESCE($6, periodicidade), limite_sites_publicados = COALESCE($7, limite_sites_publicados),
                proximo_vencimento = GREATEST(COALESCE(proximo_vencimento, $2::timestamptz), $2::timestamptz)
                                      + ($3::text || ' days')::interval,
                atualizada_em = $2
          WHERE usuario_id = $1`,
        [pagamento.usuario_id, confirmadoEm, diasDeAcesso, pagamento.plano_id??null, pagamento.plano_valor_centavos??null, pagamento.plano_periodicidade??null, pagamento.plano_limite_sites??null],
      )
      await cliente.query('COMMIT')
      return 'confirmado' as const
    } catch (erro: any) {
      await cliente.query('ROLLBACK')
      // 23505 no índice único da referência: outra confirmação simultânea registrou a mesma referência.
      if (erro?.code === '23505') return 'referencia_em_uso' as const
      throw erro
    } finally {
      cliente.release()
    }
  }

  async buscarComunicacoes():Promise<RegraComunicacaoComercial[]|null>{return (await this.pool.query('SELECT dados FROM comunicacoes_comerciais WHERE id=TRUE')).rows[0]?.dados??null}
  async salvarComunicacoes(regras:RegraComunicacaoComercial[]){await this.pool.query('INSERT INTO comunicacoes_comerciais(id,dados) VALUES (TRUE,$1::jsonb) ON CONFLICT(id) DO UPDATE SET dados=EXCLUDED.dados',[JSON.stringify(regras)])}
  async listarCupons(): Promise<CupomComercial[]> {
    return (await this.pool.query('SELECT dados FROM cupons_comerciais ORDER BY codigo')).rows.map(r=>r.dados)
  }
  async buscarCupom(codigo: string): Promise<CupomComercial | undefined> {
    return (await this.pool.query('SELECT dados FROM cupons_comerciais WHERE codigo=$1',[codigo])).rows[0]?.dados
  }
  async salvarCupom(cupom: CupomComercial) {
    await this.pool.query('INSERT INTO cupons_comerciais(codigo,dados) VALUES ($1,$2::jsonb) ON CONFLICT(codigo) DO UPDATE SET dados=EXCLUDED.dados',[cupom.codigo,JSON.stringify(cupom)])
  }

  async buscarCampanhaComercial(): Promise<CampanhaComercial | null> {
    const linha = (await this.pool.query('SELECT dados FROM campanha_comercial WHERE id = TRUE')).rows[0]
    return linha?.dados ?? null
  }

  async salvarCampanhaComercial(campanha: CampanhaComercial) {
    await this.pool.query('INSERT INTO campanha_comercial (id, dados) VALUES (TRUE, $1::jsonb) ON CONFLICT (id) DO UPDATE SET dados = EXCLUDED.dados', [JSON.stringify(campanha)])
  }

  async buscarConfiguracaoPix() {
    const linha = (await this.pool.query('SELECT * FROM configuracao_pix WHERE id = TRUE')).rows[0]
    return {
      chave: linha?.chave ?? '',
      nomeRecebedor: linha?.nome_recebedor ?? '',
      cidade: linha?.cidade ?? '',
      qrCode: linha?.qr_code ?? '',
      atualizadoEm: linha?.atualizado_em?.toISOString() ?? new Date(0).toISOString(),
    }
  }

  async salvarConfiguracaoPix(configuracao: ConfiguracaoPix) {
    await this.pool.query(
      `INSERT INTO configuracao_pix (id, chave, nome_recebedor, cidade, qr_code, atualizado_em)
       VALUES (TRUE, $1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET chave = EXCLUDED.chave, nome_recebedor = EXCLUDED.nome_recebedor,
                                      cidade = EXCLUDED.cidade, qr_code = EXCLUDED.qr_code, atualizado_em = EXCLUDED.atualizado_em`,
      [configuracao.chave, configuracao.nomeRecebedor, configuracao.cidade, configuracao.qrCode, configuracao.atualizadoEm],
    )
  }

  async buscarConfiguracaoInfraestrutura() {
    const linha = (await this.pool.query('SELECT * FROM configuracao_infraestrutura WHERE id = TRUE')).rows[0]
    if (!linha) return configuracaoInicialDaInfraestrutura()
    return {
      itens: Array.isArray(linha.itens) ? linha.itens : [],
      observacoes: linha.observacoes ?? '',
      atualizadoEm: linha.atualizado_em?.toISOString() ?? new Date(0).toISOString(),
    }
  }

  async salvarConfiguracaoInfraestrutura(configuracao: ConfiguracaoInfraestrutura) {
    await this.pool.query(
      `INSERT INTO configuracao_infraestrutura (id, itens, observacoes, atualizado_em)
       VALUES (TRUE, $1::jsonb, $2, $3)
       ON CONFLICT (id) DO UPDATE SET itens = EXCLUDED.itens, observacoes = EXCLUDED.observacoes,
                                      atualizado_em = EXCLUDED.atualizado_em`,
      [JSON.stringify(configuracao.itens), configuracao.observacoes, configuracao.atualizadoEm],
    )
  }

  async buscarCortesiaAtiva(usuarioId: string) {
    const result = await this.pool.query('SELECT * FROM cortesias WHERE usuario_id = $1 AND revogada_em IS NULL', [usuarioId])
    return result.rows[0] ? mapearCortesia(result.rows[0]) : undefined
  }

  async listarCortesias(usuarioId?: string) {
    const result = await this.pool.query(
      'SELECT * FROM cortesias WHERE ($1::uuid IS NULL OR usuario_id = $1) ORDER BY concedida_em DESC',
      [usuarioId ?? null],
    )
    return result.rows.map(mapearCortesia)
  }

  async salvarCortesia(cortesia: Cortesia) {
    try {
      await this.pool.query(
        `INSERT INTO cortesias (id, usuario_id, limite_sites_publicados, justificativa, concedida_por, concedida_em,
                                revogada_em, revogada_por, justificativa_revogacao)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO UPDATE SET revogada_em = EXCLUDED.revogada_em, revogada_por = EXCLUDED.revogada_por,
                                        justificativa_revogacao = EXCLUDED.justificativa_revogacao`,
        [cortesia.id, cortesia.usuarioId, cortesia.limiteSitesPublicados, cortesia.justificativa, cortesia.concedidaPor ?? null,
          cortesia.concedidaEm, cortesia.revogadaEm ?? null, cortesia.revogadaPor ?? null, cortesia.justificativaRevogacao ?? null],
      )
    } catch (error: any) {
      // Índice único parcial: só uma cortesia ativa por conta.
      if (error.code === '23505') throw new Error('CORTESIA_JA_ATIVA')
      throw error
    }
  }

  async registrarAuditoriaComercial(evento: EventoDeAuditoriaComercial) {
    await this.pool.query(
      'INSERT INTO auditoria_comercial (id, administradora_id, acao, alvo, detalhes, criada_em) VALUES ($1, $2, $3, $4, $5, $6)',
      [evento.id, evento.administradoraId, evento.acao, evento.alvo, evento.detalhes, evento.criadaEm],
    )
  }

  async listarAuditoriaComercial() {
    const resultado = await this.pool.query('SELECT * FROM auditoria_comercial ORDER BY criada_em DESC')
    return resultado.rows.map((linha) => ({
      id: linha.id,
      administradoraId: linha.administradora_id,
      acao: linha.acao,
      alvo: linha.alvo,
      detalhes: linha.detalhes,
      criadaEm: linha.criada_em.toISOString(),
    }))
  }

  async contarSitesPorUsuario() {
    const result = await this.pool.query(
      `SELECT usuario_id, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE publicado)::int AS publicados
         FROM portfolios GROUP BY usuario_id`,
    )
    const contagem: Record<string, ContagemDeSites> = {}
    for (const linha of result.rows) contagem[linha.usuario_id] = { total: linha.total, publicados: linha.publicados }
    return contagem
  }

  async buscarPeriodoGratuito(usuarioId: string) {
    const linha = (await this.pool.query('SELECT * FROM periodo_gratuito WHERE usuario_id = $1', [usuarioId])).rows[0]
    return linha ? mapearPeriodoGratuito(linha) : undefined
  }

  async listarPeriodosGratuitos() {
    const resultado = await this.pool.query('SELECT * FROM periodo_gratuito ORDER BY iniciado_em')
    return resultado.rows.map(mapearPeriodoGratuito)
  }

  async iniciarPeriodoGratuito(periodo: PeriodoGratuito) {
    // ON CONFLICT DO NOTHING: a chave primária por conta garante que o trial nunca recomeça,
    // mesmo com duas publicações simultâneas.
    const resultado = await this.pool.query(
      `INSERT INTO periodo_gratuito (usuario_id, iniciado_em, vence_em) VALUES ($1, $2, $3)
       ON CONFLICT (usuario_id) DO NOTHING`,
      [periodo.usuarioId, periodo.iniciadoEm, periodo.venceEm],
    )
    return (resultado.rowCount ?? 0) > 0
  }

  async registrarNotificacaoVencimento(usuarioId: string, marco: string, enviadaEm: string) {
    // A reserva do marco acontece antes do envio: se outro processo já reservou, não reenvia.
    const resultado = await this.pool.query(
      `INSERT INTO notificacoes_vencimento (usuario_id, marco, enviada_em) VALUES ($1, $2, $3)
       ON CONFLICT (usuario_id, marco) DO NOTHING`,
      [usuarioId, marco, enviadaEm],
    )
    return (resultado.rowCount ?? 0) > 0
  }

  async buscarSuspensaoAdministrativa(usuarioId: string) {
    const linha = (await this.pool.query('SELECT * FROM suspensoes_administrativas WHERE usuario_id = $1', [usuarioId])).rows[0]
    return linha ? mapearSuspensao(linha) : undefined
  }

  async listarSuspensoesAdministrativas() {
    const resultado = await this.pool.query('SELECT * FROM suspensoes_administrativas ORDER BY suspensa_em DESC')
    return resultado.rows.map(mapearSuspensao)
  }

  async salvarSuspensaoAdministrativa(suspensao: SuspensaoAdministrativa) {
    await this.pool.query(
      `INSERT INTO suspensoes_administrativas (usuario_id, justificativa, suspensa_por, suspensa_em,
                                               reativada_em, reativada_por, justificativa_reativacao)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (usuario_id) DO UPDATE SET justificativa = EXCLUDED.justificativa, suspensa_por = EXCLUDED.suspensa_por,
                                              suspensa_em = EXCLUDED.suspensa_em, reativada_em = EXCLUDED.reativada_em,
                                              reativada_por = EXCLUDED.reativada_por,
                                              justificativa_reativacao = EXCLUDED.justificativa_reativacao`,
      [suspensao.usuarioId, suspensao.justificativa, suspensao.suspensaPor ?? null, suspensao.suspensaEm,
        suspensao.reativadaEm ?? null, suspensao.reativadaPor ?? null, suspensao.justificativaReativacao ?? null],
    )
  }

  async ultimosAcessos() {
    const resultado = await this.pool.query('SELECT usuario_id, MAX(criado_em) AS ultimo FROM sessoes GROUP BY usuario_id')
    const acessos: Record<string, string> = {}
    for (const linha of resultado.rows) acessos[linha.usuario_id] = linha.ultimo.toISOString()
    return acessos
  }

  async listarSitesAdministrativos() {
    // O nome e o tipo ficam dentro do JSON do documento; o conteúdo inteiro não sai do banco.
    const resultado = await this.pool.query(
      `SELECT id, usuario_id, endereco, publicado, criado_em, atualizado_em,
              COALESCE(NULLIF(conteudo->'website'->>'nome', ''), NULLIF(conteudo->'profile'->>'name', ''), endereco) AS nome,
              COALESCE(NULLIF(conteudo->'website'->>'tipo', ''), 'portfolio') AS tipo
         FROM portfolios ORDER BY criado_em DESC`,
    )
    return resultado.rows.map((linha): LinhaDeSiteAdministrativo => ({
      id: linha.id, usuarioId: linha.usuario_id, endereco: linha.endereco, nome: linha.nome, tipo: linha.tipo,
      publicado: linha.publicado, criadoEm: linha.criado_em.toISOString(), atualizadoEm: linha.atualizado_em.toISOString(),
    }))
  }

  async buscarSuspensaoDeSite(portfolioId: string) {
    const linha = (await this.pool.query('SELECT * FROM sites_suspensos WHERE portfolio_id = $1', [portfolioId])).rows[0]
    return linha ? mapearSuspensaoDeSite(linha) : undefined
  }

  async listarSuspensoesDeSites() {
    const resultado = await this.pool.query('SELECT * FROM sites_suspensos ORDER BY suspenso_em DESC')
    return resultado.rows.map(mapearSuspensaoDeSite)
  }

  async salvarSuspensaoDeSite(suspensao: SuspensaoDeSite) {
    await this.pool.query(
      `INSERT INTO sites_suspensos (portfolio_id, motivo, suspenso_por, suspenso_em, reativado_em, reativado_por, justificativa_reativacao)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (portfolio_id) DO UPDATE SET motivo = EXCLUDED.motivo, suspenso_por = EXCLUDED.suspenso_por,
                                                suspenso_em = EXCLUDED.suspenso_em, reativado_em = EXCLUDED.reativado_em,
                                                reativado_por = EXCLUDED.reativado_por,
                                                justificativa_reativacao = EXCLUDED.justificativa_reativacao`,
      [suspensao.portfolioId, suspensao.motivo, suspensao.suspensoPor ?? null, suspensao.suspensoEm,
        suspensao.reativadoEm ?? null, suspensao.reativadoPor ?? null, suspensao.justificativaReativacao ?? null],
    )
  }

  async criarSolicitacaoServico(solicitacao: SolicitacaoServico, limiteAbertas?: number) {
    const cliente = await this.pool.connect()
    try {
      await cliente.query('BEGIN')
      if (solicitacao.tipo === 'design') {
        const aberta = await cliente.query(
          `SELECT 1 FROM solicitacoes_servico
            WHERE portfolio_id = $1 AND tipo = 'design' AND status IN ('solicitado', 'em_andamento')`,
          [solicitacao.portfolioId],
        )
        if (aberta.rowCount) throw new Error('SOLICITACAO_ABERTA')
      }
      if (limiteAbertas !== undefined) {
        const contagem = await cliente.query(
          `SELECT COUNT(*)::int AS abertas FROM solicitacoes_servico
            WHERE usuario_id = $1 AND tipo = $2 AND status IN ('solicitado', 'em_andamento')`,
          [solicitacao.usuarioId, solicitacao.tipo],
        )
        if (contagem.rows[0].abertas >= limiteAbertas) throw new Error('LIMITE_DE_SOLICITACOES')
      }
      await cliente.query(
        `INSERT INTO solicitacoes_servico (id, usuario_id, portfolio_id, endereco, tipo, descricao, status,
                                           resposta, criada_em, atualizada_em, respondida_em, respondida_por)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [solicitacao.id, solicitacao.usuarioId, solicitacao.portfolioId, solicitacao.endereco, solicitacao.tipo,
          solicitacao.descricao, solicitacao.status, solicitacao.resposta ?? null, solicitacao.criadaEm,
          solicitacao.atualizadaEm, solicitacao.respondidaEm ?? null, solicitacao.respondidaPor ?? null],
      )
      await cliente.query('COMMIT')
    } catch (erro: any) {
      await cliente.query('ROLLBACK').catch(() => {})
      // Índice único parcial: outra solicitação simultânea abriu design para o mesmo site.
      if (erro?.code === '23505') throw new Error('SOLICITACAO_ABERTA')
      throw erro
    } finally {
      cliente.release()
    }
  }

  async buscarSolicitacaoServico(id: string) {
    const linha = (await this.pool.query('SELECT * FROM solicitacoes_servico WHERE id = $1', [id])).rows[0]
    return linha ? mapearSolicitacaoServico(linha) : undefined
  }

  async listarSolicitacoesServico(usuarioId?: string) {
    const resultado = await this.pool.query(
      'SELECT * FROM solicitacoes_servico WHERE ($1::uuid IS NULL OR usuario_id = $1) ORDER BY criada_em DESC',
      [usuarioId ?? null],
    )
    return resultado.rows.map(mapearSolicitacaoServico)
  }

  async salvarSolicitacaoServico(solicitacao: SolicitacaoServico) {
    await this.pool.query(
      `INSERT INTO solicitacoes_servico (id, usuario_id, portfolio_id, endereco, tipo, descricao, status,
                                         resposta, criada_em, atualizada_em, respondida_em, respondida_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, resposta = EXCLUDED.resposta,
                                      atualizada_em = EXCLUDED.atualizada_em, respondida_em = EXCLUDED.respondida_em,
                                      respondida_por = EXCLUDED.respondida_por`,
      [solicitacao.id, solicitacao.usuarioId, solicitacao.portfolioId, solicitacao.endereco, solicitacao.tipo,
        solicitacao.descricao, solicitacao.status, solicitacao.resposta ?? null, solicitacao.criadaEm,
        solicitacao.atualizadaEm, solicitacao.respondidaEm ?? null, solicitacao.respondidaPor ?? null],
    )
  }

  async criarAutorizacaoEdicao(autorizacao: AutorizacaoEdicao, agora: string) {
    const cliente = await this.pool.connect()
    try {
      await cliente.query('BEGIN')
      const existente = await cliente.query(
        'SELECT * FROM autorizacao_edicao WHERE portfolio_id = $1 AND revogada_em IS NULL',
        [autorizacao.portfolioId],
      )
      if (existente.rows[0]) {
        if (existente.rows[0].prazo_em.toISOString() > agora) throw new Error('AUTORIZACAO_JA_ATIVA')
        // Vencida: a nova concessão encerra a anterior no mesmo ato, sem deixar duas "ativas".
        await cliente.query(
          'UPDATE autorizacao_edicao SET revogada_em = $2, revogada_por = $3 WHERE id = $1',
          [existente.rows[0].id, agora, autorizacao.concedidaPor],
        )
      }
      await cliente.query(
        `INSERT INTO autorizacao_edicao (id, usuario_id, portfolio_id, endereco, concedida_por, prazo_em, criada_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [autorizacao.id, autorizacao.usuarioId, autorizacao.portfolioId, autorizacao.endereco,
          autorizacao.concedidaPor, autorizacao.prazoEm, autorizacao.criadaEm],
      )
      await cliente.query('COMMIT')
    } catch (erro: any) {
      await cliente.query('ROLLBACK').catch(() => {})
      // Índice único parcial: outra concessão simultânea abriu autorização para o mesmo site.
      if (erro?.code === '23505') throw new Error('AUTORIZACAO_JA_ATIVA')
      throw erro
    } finally {
      cliente.release()
    }
  }

  async buscarAutorizacaoEdicao(id: string) {
    const linha = (await this.pool.query('SELECT * FROM autorizacao_edicao WHERE id = $1', [id])).rows[0]
    return linha ? mapearAutorizacaoEdicao(linha) : undefined
  }

  async buscarAutorizacaoEdicaoAtiva(portfolioId: string, agora: string) {
    const linha = (await this.pool.query(
      `SELECT * FROM autorizacao_edicao
        WHERE portfolio_id = $1 AND revogada_em IS NULL AND prazo_em > $2::timestamptz
        ORDER BY criada_em DESC LIMIT 1`,
      [portfolioId, agora],
    )).rows[0]
    return linha ? mapearAutorizacaoEdicao(linha) : undefined
  }

  async listarAutorizacoesEdicao(usuarioId?: string) {
    const resultado = await this.pool.query(
      'SELECT * FROM autorizacao_edicao WHERE ($1::uuid IS NULL OR usuario_id = $1) ORDER BY criada_em DESC',
      [usuarioId ?? null],
    )
    return resultado.rows.map(mapearAutorizacaoEdicao)
  }

  async salvarAutorizacaoEdicao(autorizacao: AutorizacaoEdicao) {
    await this.pool.query(
      `INSERT INTO autorizacao_edicao (id, usuario_id, portfolio_id, endereco, concedida_por, prazo_em,
                                       revogada_em, revogada_por, criada_em)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO UPDATE SET revogada_em = EXCLUDED.revogada_em, revogada_por = EXCLUDED.revogada_por`,
      [autorizacao.id, autorizacao.usuarioId, autorizacao.portfolioId, autorizacao.endereco,
        autorizacao.concedidaPor, autorizacao.prazoEm, autorizacao.revogadaEm ?? null,
        autorizacao.revogadaPor ?? null, autorizacao.criadaEm],
    )
  }

  async fechar() {
    await this.pool.end()
  }
}

export const criarRepositorioPlataforma = (): RepositorioPlataforma => {
  if (process.env.DATABASE_URL) return new RepositorioPlataformaPostgres(process.env.DATABASE_URL)
  // Em produção, banco ausente é erro de configuração: subir em memória perderia os dados a cada reinício
  // e daria a impressão de que tudo funciona.
  if (process.env.NODE_ENV === 'production' || process.env.RENDER === 'true') {
    throw new Error('DATABASE_URL não configurada: em produção a plataforma não sobe com repositório em memória.')
  }
  return new RepositorioPlataformaEmMemoria()
}

export const criarPortfolioInicial = (
  usuarioId: string,
  endereco: string,
  conteudo: PortfolioDocument,
  publicado = false,
): PortfolioUsuario => ({
  id: randomUUID(),
  usuarioId,
  endereco,
  conteudo: copiar(conteudo),
  // Quem já nasce publicado (a administradora) começa com a versão publicada igual ao rascunho.
  conteudoPublicado: publicado ? copiar(conteudo) : undefined,
  publicado,
  emExemplos: true,
  revisao: 1,
  atualizadoEm: new Date().toISOString(),
})
