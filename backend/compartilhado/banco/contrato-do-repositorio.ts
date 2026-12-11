import type { DominioPersonalizado } from '../../sites-gerados/publicacao/dominios/tipos-de-dominio.js'
import type { ResumoDeSitePersistido } from '../../sites-gerados/publicacao/resumo-de-site.js'
import type { IntervaloSite } from '../../sites-gerados/monitoramento/desempenho-periodo.js'
import type { EventoSite, ResumoEventoSite } from '../../sites-gerados/monitoramento/desempenho-tipos.js'
import type { Assinatura, ConfiguracaoPix, CampanhaComercial, CupomComercial, RegraComunicacaoComercial, ConfiguracaoInfraestrutura, ContagemDeSites, Cortesia, DestinoDoSalvamento, EventoDeAuditoriaComercial, PapelUsuario, Pagamento, Plano, StatusDoPagamento, LinhaDeExemplo, LinhaDeSiteAdministrativo, SuspensaoDeSite, PortfolioUsuario, DesafioCodigoAutenticacao, EstadoOAuthGoogle, EventoEnvioEmail, FiltroContatos, FiltroEventosEnvioEmail, MensagemContato, MidiaDeModelo, MidiaDoSite, ResumoDeMidia, PeriodoGratuito, ResultadoCodigoAutenticacao, SessaoUsuario, SolicitacaoServico, AutorizacaoEdicao, StatusUsuario, SuspensaoAdministrativa, TicketLoginGoogle, TipoCodigoAutenticacao, Usuario } from '../contratos.js'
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
  /** Biblioteca de mídia da conta (fotos e vídeos guardados no banco). Apagar a conta apaga as mídias. */
  criarMidia(midia: MidiaDoSite): Promise<ResumoDeMidia>
  /** Devolve o arquivo inteiro; é o que serve o endereço público /api/v1/midias/{id}. */
  buscarMidia(id: string): Promise<MidiaDoSite | undefined>
  buscarMidiaPorHash(usuarioId: string, sha256: string): Promise<ResumoDeMidia | undefined>
  /** Mais recentes primeiro, sem o conteúdo dos arquivos. */
  listarMidias(usuarioId: string): Promise<ResumoDeMidia[]>
  somarBytesDeMidias(usuarioId: string): Promise<number>
  /** Troca o arquivo mantendo o mesmo id: todo lugar do site que usa esta mídia passa a mostrar a nova. */
  substituirMidia(id: string, usuarioId: string, novo: MidiaDoSite): Promise<ResumoDeMidia | undefined>
  atualizarDadosDaMidia(id: string, usuarioId: string, dados: { nome?: string; descricao?: string }): Promise<ResumoDeMidia | undefined>
  excluirMidia(id: string, usuarioId: string): Promise<boolean>
  /** Coleção de mídia de modelo no banco: grava ou atualiza pelo par (modelo, sha256). */
  salvarMidiaDeModelo(midia: MidiaDeModelo): Promise<void>
  /** Na ordem do catálogo, com o conteúdo: é o que o seed copia para a biblioteca da conta. */
  listarMidiasDeModelo(modelo: string): Promise<MidiaDeModelo[]>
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
  /** Domínios personalizados: CRUD e resolução multi-tenant. */
  criarDominioPersonalizado(dominio: DominioPersonalizado): Promise<void>
  buscarDominioPersonalizado(id: string): Promise<DominioPersonalizado | undefined>
  buscarDominioPorNome(nome: string): Promise<DominioPersonalizado | undefined>
  /** Resolve o site pelo domínio HTTP (resolução multi-tenant). */
  buscarPortfolioPorDominio(nomeDominio: string): Promise<PortfolioUsuario | undefined>
  listarDominiosDoPortfolio(portfolioId: string): Promise<DominioPersonalizado[]>
  listarDominiosDoUsuario(usuarioId: string): Promise<DominioPersonalizado[]>
  /** Todos os domínios da plataforma (admin). */
  listarTodosDominios(): Promise<DominioPersonalizado[]>
  atualizarDominioPersonalizado(id: string, atualizacoes: Partial<Pick<DominioPersonalizado, 'statusVerificacao' | 'statusCertificado' | 'idProvedor' | 'ehPrincipal' | 'redirecionaPara' | 'ultimaFalha' | 'atualizadoEm'>>): Promise<DominioPersonalizado | undefined>
  removerDominioPersonalizado(id: string): Promise<boolean>
  /** Conta domínios verificados do usuário (para aplicar limite do plano). */
  contarDominiosDoUsuario(usuarioId: string): Promise<number>
  /** Conta domínios verificados do site (para aplicar limite por site). */
  contarDominiosDoPortfolio(portfolioId: string): Promise<number>
  /** Define um domínio como principal e desativa os demais do mesmo site. */
  definirDominioPrincipal(portfolioId: string, dominioId: string): Promise<void>
  fechar(): Promise<void>
}
