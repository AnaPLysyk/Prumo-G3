import type { PortfolioDocument } from './tipos.js'

export type PapelUsuario = 'administradora' | 'usuario'
// 'removido' é exclusão lógica: a conta some do sistema, mas o histórico financeiro e a auditoria ficam guardados.
export type StatusUsuario = 'ativo' | 'bloqueado' | 'removido'

export interface Usuario {
  id: string
  nome: string
  email: string
  senhaHash: string
  emailVerificado?: boolean
  papel: PapelUsuario
  status: StatusUsuario
  criadoEm: string
}

export interface UsuarioPublico {
  id: string
  nome: string
  email: string
  papel: PapelUsuario
  status: StatusUsuario
}

// Para onde um salvamento vai: só o rascunho, o rascunho + a versão publicada, retirar o site do ar,
// ou só a parte do assistente na versão publicada.
export type DestinoDoSalvamento = 'rascunho' | 'publicar' | 'despublicar' | 'assistente'

export interface PortfolioUsuario {
  id: string
  usuarioId: string
  endereco: string
  // Rascunho: é o que a dona edita. O visitante nunca o vê.
  conteudo: PortfolioDocument
  // Versão que o visitante vê. Só existe depois da primeira publicação.
  conteudoPublicado?: PortfolioDocument
  publicado: boolean
  // Começa ativado e fica fora do conteúdo editável: a dona pode ocultar o site,
  // e salvar pelo editor nunca desfaz essa escolha.
  emExemplos: boolean
  revisao: number
  atualizadoEm: string
}

// O mínimo que a página de exemplos precisa de cada site: nada de conteúdo completo.
/** Domínio das contas dos sites-modelo oficiais da galeria (criadas por `npm run seed:exemplos`). */
export const DOMINIO_DAS_CONTAS_DE_EXEMPLO = 'exemplos.g3.invalid'

export interface LinhaDeExemplo {
  usuarioId: string
  endereco: string
  atualizadoEm: string
  ehAdministradora: boolean
  ehContaDeExemplo: boolean
  nomeDoPerfil?: string
  nomeDoSite?: string
  tipoDoSite?: string
  estadoDoEditor?: string
}

export interface SessaoUsuario {
  id: string
  usuarioId: string
  tokenHash: string
  expiraEm: string
  criadoEm?: string
  encerradaEm?: string
}

export interface DadosSessao {
  usuarioId: string
  papel: PapelUsuario
  sessaoId: string
  email: string
}

export type TipoCodigoAutenticacao = 'cadastro' | 'login' | 'redefinir_senha'

export interface DesafioCodigoAutenticacao {
  email: string
  tipo: TipoCodigoAutenticacao
  codigoHash: string
  expiraEm: string
  dados?: Record<string, string>
}

export interface ResultadoCodigoAutenticacao {
  valido: boolean
  dados?: Record<string, string>
}

/**
 * Situação de um envio de e-mail, do ponto de vista do servidor.
 * 'aceito' = o provedor recebeu o pedido (201 + messageId); não prova entrega na caixa de entrada.
 * 'rejeitado' = o provedor respondeu com erro HTTP; 'falha' = nem houve resposta (rede, timeout, configuração).
 */
export type SituacaoEnvioEmail = 'aceito' | 'rejeitado' | 'falha'

/** Registro de observabilidade e de limite de envios. Guarda hashes, nunca o endereço ou o IP em texto. */
export interface EventoEnvioEmail {
  emailHash: string
  ipHash?: string
  operacao: string
  situacao: SituacaoEnvioEmail
  categoria?: string
  statusHttp?: number
  codigoProvedor?: string
  mensagemSanitizada?: string
  identificadorProvedor?: string
  correlacao?: string
}

export interface FiltroEventosEnvioEmail {
  emailHash?: string
  ipHash?: string
  desde: string
}

export interface EstadoOAuthGoogle {
  hashEstado: string
  modo: 'login' | 'vincular'
  usuarioId?: string
  verificadorPkce: string
  expiraEm: string
}

export interface PerfilGoogle {
  subject: string
  nome: string
  email: string
}

export interface TicketLoginGoogle {
  hashTicket: string
  usuarioId: string
  expiraEm: string
}

/** Mensagem enviada por um visitante pelo formulário de contato de um site publicado. */
/** Biblioteca de mídia da conta: foto ou vídeo guardado no banco e servido pelo endereço /api/v1/midias/{id}. */
export type CategoriaDeMidia = 'foto' | 'video'

export interface ResumoDeMidia {
  id: string
  usuarioId: string
  nome: string
  /** Tipo MIME verificado pelo conteúdo do arquivo (nunca só pelo cabeçalho enviado). */
  formato: string
  categoria: CategoriaDeMidia
  bytes: number
  largura?: number
  altura?: number
  duracaoMs?: number
  /** SHA-256 do conteúdo: evita guardar o mesmo arquivo duas vezes na mesma conta. */
  sha256: string
  /** De onde veio: 'enviada' pela pessoa ou 'prototipo' (importada do protótipo do site). */
  procedencia: string
  descricao: string
  criadaEm: string
  atualizadaEm: string
}

export interface MidiaDoSite extends ResumoDeMidia {
  conteudo: Buffer
}

/** Mídia de modelo de site: a fonte canônica fica no banco (nada pessoal de cliente fica versionado no repositório).
 * O arquivo identifica uma posição estável do catálogo, mesmo quando seu conteúdo é substituído.
 * O seed copia a coleção para a biblioteca da conta; a ordem é a do catálogo original. */
export interface MidiaDeModelo {
  modelo: string
  ordem: number
  arquivo: string
  grupo: string
  nome: string
  descricao: string
  /** De onde a mídia veio (ex.: endereço público do reel no Instagram). */
  fonte: string
  formato: string
  categoria: CategoriaDeMidia
  bytes: number
  largura?: number
  altura?: number
  duracaoMs?: number
  sha256: string
  conteudo: Buffer
}

export interface MensagemContato {
  id: string
  portfolioId: string
  nome: string
  email: string
  mensagem: string
  /** Resumo (HMAC) do IP de quem enviou: o IP em texto nunca é guardado. */
  ipHash: string
  criadaEm: string
  /** Vazio enquanto a dona não marcou como lida. */
  lidaEm?: string
  /** Verdadeiro quando o provedor aceitou o e-mail de aviso para a dona. */
  avisoEnviado: boolean
}

export interface FiltroContatos {
  portfolioId?: string
  ipHash?: string
  desde: string
  /** Quando verdadeiro, conta só as mensagens cujo aviso por e-mail foi enviado. */
  apenasComAviso?: boolean
}

// ---- Planos, assinaturas e pagamentos (primeira fundação comercial) ----
// Valores sempre em centavos. A situação financeira (assinatura/pagamento) é separada da autorização
// de acesso (cortesia): cortesia nunca aparece como pagamento recebido.

export type PeriodicidadeDoPlano = 'mensal' | 'anual'

export interface VitrinePlano {
  ordem: number
  destaque: string
  cor: string
  textoBotao: string
}

export interface Plano {
  id: string
  nome: string
  descricao: string
  valorCentavos: number
  periodicidade: PeriodicidadeDoPlano
  limiteSitesPublicados: number
  // Criação inicial pela equipe G3, combinada e cobrada à parte do valor mensal (0 = plano sem criação).
  valorCriacaoCentavos: number
  // Limite de solicitações de manutenção por período de assinatura (0 = plano sem manutenção).
  limiteManutencao: number
  // Serviços inclusos, editáveis pela administração.
  servicosInclusos: string[]
  // Permissão explícita; ausente somente em planos descontinuados.
  designDisponivel?: boolean
  cardapioDisponivel?: boolean
  whatsappDisponivel?: boolean
  gamificacaoDisponivel?: boolean
  cena3dDisponivel?: boolean
  efeitosDisponiveis?: boolean
  limiteGeracoesIA?: number
  // Domínio personalizado: permissão e limites. NULL = recurso não disponível (planos legados).
  dominioProprioDisponivel?: boolean
  limiteDominiosPorSite?: number
  limiteDominiosPorConta?: number
  vitrine?: VitrinePlano
  disponivel: boolean
  atualizadoEm: string
}

// "Vencida" não é um status gravado: é calculada quando o proximoVencimento já passou.
export type StatusDaAssinatura = 'pendente' | 'ativa' | 'cancelada'

// Valor, periodicidade e limite são uma cópia do plano na contratação: mudar o plano não muda o contrato.
export interface Assinatura {
  id: string
  usuarioId: string
  planoId: string
  valorCentavos: number
  periodicidade: PeriodicidadeDoPlano
  limiteSitesPublicados: number
  status: StatusDaAssinatura
  proximoVencimento?: string
  criadaEm: string
  atualizadaEm: string
}

export type StatusDoPagamento = 'pendente' | 'informado' | 'pago' | 'falhou' | 'estornado'

export interface Pagamento {
  id: string
  assinaturaId: string
  usuarioId: string
  valorCentavos: number
  moeda: 'BRL'
  status: StatusDoPagamento
  metodo: 'pix_manual'
  // Proposta aceita pela pessoa quando abriu a cobrança. É um snapshot do plano naquele momento.
  planoId?: string
  aceiteAssinaturaEm?: string
  cupomCodigo?: string
  descontoCentavos?: number
  planoValorCentavos?: number
  planoPeriodicidade?: Assinatura['periodicidade']
  planoLimiteSites?: number
  // Nome informado pela pessoa para localizar o Pix no extrato antes da confirmação manual.
  nomePagador?: string
  // Mantido para uma futura integração automática, sem mudar o contrato das telas e serviços.
  referenciaExterna?: string
  // Identificador exclusivo da cobrança no BR Code (campo 62/05). Gerado na solicitação, nunca reutilizado.
  txid?: string
  // Referência do Pix no banco da administradora, registrada na confirmação. Única entre pagamentos.
  referenciaBancaria?: string
  criadoEm: string
  informadoEm?: string
  pagoEm?: string
  confirmadoPor?: string
}

export interface ConfiguracaoPix {
  chave: string
  nomeRecebedor: string
  // Cidade do recebedor (campo 59 do BR Code). Obrigatória para gerar o QR com valor.
  cidade: string
  // QR com imagem própria (URL ou imagem). O padrão atual é gerado por cobrança a partir da chave.
  qrCode: string
  atualizadoEm: string
}

export interface ItemInfraestrutura {
  id: string
  categoria: string
  nome: string
  provedor: string
  descricao: string
}

// Inventário administrativo do que sustenta a plataforma. Não guarda URLs privadas, chaves ou credenciais.
export interface ConfiguracaoInfraestrutura {
  itens: ItemInfraestrutura[]
  observacoes: string
  atualizadoEm: string
}

// Cortesia comum é autorização de acesso; demonstração comercial é o período em que a conta usa tudo antes de comprar.
export type TipoDeCortesia = 'cortesia' | 'demonstracao_comercial'
export interface Cortesia {
  id: string
  // Ausente nas cortesias antigas: vale 'cortesia'.
  tipo?: TipoDeCortesia
  usuarioId: string
  limiteSitesPublicados: number
  justificativa: string
  // Vazio na cortesia de transição criada pela migração.
  concedidaPor?: string
  concedidaEm: string
  revogadaEm?: string
  revogadaPor?: string
  justificativaRevogacao?: string
}

export type EventoComunicacaoComercial = 'boas-vindas' | 'trial-vencendo' | 'assinatura-vencendo' | 'assinatura-vencida' | 'pagamento-confirmado'
export interface RegraComunicacaoComercial {
  evento: EventoComunicacaoComercial
  email: boolean
  painel: boolean
  dias: number[]
  assunto: string
  mensagem: string
}

export interface CupomComercial {
  codigo: string
  ativo: boolean
  tipo: 'percentual' | 'fixo'
  valor: number // percentual inteiro ou centavos
  planoId: string // vazio = todos os planos pagos
  inicio: string
  fim: string
  primeiraCompra: boolean
}

export interface CampanhaComercial {
  ativa: boolean
  titulo: string
  mensagem: string
  cor: string
  inicio: string
  fim: string
  exibirPlanos: boolean
  exibirConta: boolean
}

export interface EventoDeAuditoriaComercial {
  id: string
  administradoraId: string
  acao: 'cortesia_concedida' | 'cortesia_revogada' | 'demonstracao_concedida' | 'compra_confirmada' | 'plano_alterado' | 'pix_alterado' | 'pagamento_confirmado' | 'pagamento_recusado' | 'conta_suspensa' | 'conta_reativada' | 'servico_atualizado' | 'edicao_autorizada' | 'edicao_revogada' | 'edicao_administrativa'
    | 'conta_bloqueada' | 'conta_desbloqueada' | 'conta_removida' | 'sessoes_revogadas' | 'plano_da_conta_alterado' | 'site_suspenso' | 'site_reativado' | 'site_transferido' | 'administrador_promovido' | 'administrador_removido' | 'infraestrutura_alterada' | 'campanha_alterada' | 'cupom_alterado' | 'plano_criado' | 'comunicacao_alterada'
  alvo: string
  detalhes: Record<string, unknown>
  criadaEm: string
}

// ---- Solicitações de serviço (design e manutenção) ----
// Estrutura simples, sem CRM: quem pede é a dona do site, quem responde é a administração.
export type TipoServico = 'design' | 'manutencao'
export type StatusSolicitacaoServico = 'solicitado' | 'em_andamento' | 'concluido' | 'cancelado'

export interface SolicitacaoServico {
  id: string
  usuarioId: string
  portfolioId: string
  // Endereço público do site no momento da solicitação (o id interno não muda se o endereço for trocado).
  endereco: string
  tipo: TipoServico
  descricao: string
  status: StatusSolicitacaoServico
  // Resposta da administração; vazia enquanto ninguém respondeu.
  resposta?: string
  criadaEm: string
  atualizadaEm: string
  respondidaEm?: string
  respondidaPor?: string
}

// ---- Autorização de edição por site ----
// A dona concede à administração o direito de editar UM site, com prazo. Sem compartilhamento de
// senhas: a administração usa rota própria que confere esta autorização a cada acesso.
export interface AutorizacaoEdicao {
  id: string
  // Dona do site (quem concede e quem revoga).
  usuarioId: string
  portfolioId: string
  endereco: string
  concedidaPor: string
  // Fim do prazo (ISO). Depois dele a autorização não vale mais, mesmo sem revogação.
  prazoEm: string
  revogadaEm?: string
  revogadaPor?: string
  criadaEm: string
}

// Período experimental de 30 dias: nasce na primeira publicação e nunca reinicia.
export interface PeriodoGratuito {
  usuarioId: string
  iniciadoEm: string
  venceEm: string
}

// Suspensão manual da administração. Com reativadaEm preenchida, é histórico.
export interface SuspensaoAdministrativa {
  usuarioId: string
  justificativa: string
  suspensaPor?: string
  suspensaEm: string
  reativadaEm?: string
  reativadaPor?: string
  justificativaReativacao?: string
}

// Suspensão de um site específico pela administração (a suspensão da conta inteira é outra tabela).
export interface SuspensaoDeSite {
  portfolioId: string
  motivo: string
  suspensoPor?: string
  suspensoEm: string
  reativadoEm?: string
  reativadoPor?: string
  justificativaReativacao?: string
}

// Linha da aba Sites: só o necessário para a administração, sem o conteúdo do site.
export interface LinhaDeSiteAdministrativo {
  id: string
  usuarioId: string
  endereco: string
  nome: string
  tipo: string
  publicado: boolean
  criadoEm: string
  atualizadoEm: string
}

export interface ContagemDeSites {
  total: number
  publicados: number
}
