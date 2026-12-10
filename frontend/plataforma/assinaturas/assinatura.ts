import { api, cabecalho, mensagemDeErro } from '../autenticacao/sessao'

// Chamadas da API de assinatura (conta) e da área Comercial (administradora). Valores sempre em centavos.

export type SituacaoDaAssinatura = 'sem_assinatura' | 'pendente' | 'ativa' | 'vencida' | 'cancelada'
export type OrigemDoAcesso = 'administradora' | 'cortesia' | 'assinatura' | 'trial' | 'nenhuma'

export interface Acesso { origem: OrigemDoAcesso; limiteDeSitesPublicados: number | null }

// Período gratuito de 30 dias: começa na primeira publicação e nunca reinicia. Datas vêm do servidor.
export interface PeriodoGratuitoResumo { iniciadoEm: string; venceEm: string; diasRestantes: number }

export interface PagamentoDaConta {
  id: string
  valorCentavos: number
  status: 'pendente' | 'informado' | 'pago' | 'falhou' | 'estornado'
  txid?: string
  referenciaBancaria?: string
  planoId?: string
  planoNome?: string
  aceiteAssinaturaEm?: string
  cupomCodigo?: string
  descontoCentavos?: number
  nomePagador?: string
  // Só em pagamento recusado: o motivo escrito pela administração.
  motivoDaRecusa?: string
  criadoEm: string
  informadoEm?: string
  pagoEm?: string
}

export interface ConfiguracaoPix { chave: string; nomeRecebedor: string; cidade: string; qrCode: string; atualizadoEm: string }

// QR estático real da cobrança: payload EMV com valor e txid, copia e cola e imagem PNG gerada no servidor.
export interface PixBrCode { payload: string; copiaECola: string; qrDataUrl: string }

export interface VitrinePlano {ordem:number;destaque:string;cor:string;textoBotao:string}
export interface Plano {
  id: string
  nome: string
  descricao: string
  valorCentavos: number
  periodicidade: 'mensal' | 'anual'
  limiteSitesPublicados: number
  // Opcionais para tolerar respostas antigas/mocks: criação inicial à parte, limite de manutenção e serviços inclusos.
  valorCriacaoCentavos?: number
  limiteManutencao?: number
  servicosInclusos?: string[]
  designDisponivel?: boolean
  cardapioDisponivel?: boolean
  whatsappDisponivel?: boolean
  gamificacaoDisponivel?: boolean
  cena3dDisponivel?: boolean
  efeitosDisponiveis?: boolean
  limiteGeracoesIA?: number
  vitrine?: VitrinePlano
  disponivel: boolean
}

export interface MinhaAssinaturaDados {
  avisosComerciais?:{evento:string;titulo:string;mensagem:string}[]
  plano: { id: string; nome: string }
  valorCentavos: number
  periodicidade: 'mensal' | 'anual'
  situacao: SituacaoDaAssinatura
  proximoVencimento?: string
  acesso: Acesso
  sitesPublicados: number
  pagamentos: PagamentoDaConta[]
  oferta: Plano | null
  // Vitrine completa ordenada por preço; oferta é a primeira (mais barata).
  ofertas?: Plano[]
  pix: ConfiguracaoPix | null
  brCode?: PixBrCode | null
  contratacaoDisponivel: boolean
  periodoGratuito: PeriodoGratuitoResumo | null
  suspenso: boolean
}

export interface VisaoGeral {
  mes: string
  receitaDoMesCentavos: number
  receitaRecorrenteCentavos: number
  assinaturasAtivas: number
  pagamentosPendentes: number
  assinaturasVencidas: number
  sitesPublicados: number
  trialsAtivos: number
  trialsVencendoEm7Dias: number
  contasSuspensas: number
}

export interface CortesiaDoCliente {
  id: string
  // Ausente nas cortesias antigas: vale 'cortesia'.
  tipo?: 'cortesia' | 'demonstracao_comercial'
  limiteSitesPublicados: number
  justificativa: string
  concedidaPor?: string
  concedidaEm: string
  revogadaEm?: string
  justificativaRevogacao?: string
}

export interface ClienteComercial {
  id: string
  nome: string
  email: string
  plano: { id: string; nome: string }
  situacao: SituacaoDaAssinatura
  proximoVencimento?: string
  valorCentavos: number
  acesso: Acesso
  sitesTotal: number
  sitesPublicados: number
  pagamentos: PagamentoDaConta[]
  cortesias: CortesiaDoCliente[]
  periodoGratuito: PeriodoGratuitoResumo | null
  suspenso: boolean
  // Conta usando tudo antes de comprar; a administração confirma a compra quando o cliente fechar.
  demonstracaoComercial?: boolean
  statusDaConta: StatusDaConta
  criadoEm: string
  ultimoAcessoEm: string | null
  cortesiasConcedidas: number
  pagamentosPendentes: number
}

// Estado da conta (entrar ou não) é outra coisa que a assinatura (pagar) e a publicação (site no ar).
export type StatusDaConta = 'ativo' | 'bloqueado' | 'removido'

// Cada evento diz QUEM fez (administradora) e, quando o alvo é uma conta, o nome e o e-mail dela.
export interface EventoAdministrativo {
  id: string
  acao: string
  alvo: string
  detalhes: Record<string, unknown>
  criadaEm: string
  administradora?: { id: string; nome: string; email: string } | null
  alvoNome?: string
  alvoEmail?: string
}

export interface SiteAdministrativo {
  id: string
  usuarioId: string
  endereco: string
  nome: string
  tipo: string
  publicado: boolean
  criadoEm: string
  atualizadoEm: string
  proprietario: { id: string; nome: string; email: string } | null
  planoId: string
  disponibilidade: 'no_ar' | 'fora_do_ar'
  motivoDaSuspensao?: string
  suspensoPelaAdministracao: boolean
}

export interface DetalheDoUsuario extends ClienteComercial {
  sessoesAtivas: number
  sites: SiteAdministrativo[]
  acoes: EventoAdministrativo[]
}

export interface PaginaDe<T> { itens: T[]; total: number; pagina: number; porPagina: number; totalDePaginas: number }

export interface FiltroDeUsuarios {
  busca?: string
  plano?: string
  statusDaConta?: StatusDaConta
  situacao?: SituacaoDaAssinatura
  vencimento?: 'vencidos' | 'vencem_em_7_dias'
  pagina?: number
}

export type Estado = 'ok' | 'falha' | 'nao_verificado'

export interface ItemInfraestrutura {
  id: string
  categoria: string
  nome: string
  provedor: string
  descricao: string
}

export interface ConfiguracaoInfraestrutura {
  itens: ItemInfraestrutura[]
  observacoes: string
  atualizadoEm: string
}

export interface Infraestrutura {
  verificadoEm: string
  aplicacao: { liveness: Estado; readiness: Estado; iniciadoEm: string; uptimeSegundos: number; ambiente: string; versao: string | null; commit: string | null; ultimoDeploy: { estado: Estado } }
  banco: { estado: Estado; tipo: string; latenciaMs: number; erro?: string }
  email: { estado: Estado; detalhe: string; entregaReal: { estado: Estado } }
  leituraPublica: { estado: Estado; latenciaMs: number }
  requisicoes: { janelaMinutos: number; total: number; errosDeServidor: number; taxaDeErros: number | null; latenciaMediaMs: number | null; latenciaP95Ms: number | null }
  incidentes: Array<{ id: number; tipo: string; descricao: string; em: string }>
  backups: { estado: Estado; detalhe: string }
  configuracao: ConfiguracaoInfraestrutura
}

// Solicitações de serviço (design/manutenção): a dona pede, a administração responde. Sem CRM.
export type TipoServico = 'design' | 'manutencao'
export type StatusSolicitacaoServico = 'solicitado' | 'em_andamento' | 'concluido' | 'cancelado'

export interface SolicitacaoServico {
  id: string
  usuarioId: string
  portfolioId: string
  endereco: string
  tipo: TipoServico
  descricao: string
  status: StatusSolicitacaoServico
  resposta?: string
  criadaEm: string
  atualizadaEm: string
  respondidaEm?: string
  respondidaPor?: string
  // Só na listagem da administradora.
  cliente?: { nome: string; email: string }
}

export interface MeusServicos {
  designDisponivel: boolean
  manutencaoDisponivel: boolean
  limiteManutencao: number
  solicitacoes: SolicitacaoServico[]
}

export const formatarReais = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const formatarData = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR') : '—'

export class PrecoAlteradoError extends Error {}

export function incluiDesign(plano: { designDisponivel?: boolean; valorCriacaoCentavos?: number; servicosInclusos?: string[] } | null | undefined) {
  return plano?.designDisponivel ?? ((plano?.valorCriacaoCentavos ?? 0) > 0 || (plano?.servicosInclusos?.some(item => item.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes('criacao')) ?? false))
}

async function chamar<T>(caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  const resposta = await fetch(api(caminho), {
    method: metodo,
    headers: { ...cabecalho(), ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    cache: 'no-store',
  }).catch(() => {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  })
  if (!resposta.ok) {
    if (resposta.status === 409 && (await resposta.clone().json().catch(() => ({}))).code === 'PRECO_ALTERADO') throw new PrecoAlteradoError(await mensagemDeErro(resposta))
    throw new Error(await mensagemDeErro(resposta))
  }
  // Operações como bloquear conta respondem 204, sem corpo.
  if (resposta.status === 204) return undefined as T
  return resposta.json() as Promise<T>
}

export const buscarMinhaAssinatura = () => chamar<MinhaAssinaturaDados>('/me/assinatura')
export const cancelarMinhaAssinatura = () => chamar<MinhaAssinaturaDados>('/me/assinatura/cancelar', 'POST')
export interface RegraComunicacaoComercial {evento:'boas-vindas'|'trial-vencendo'|'assinatura-vencendo'|'assinatura-vencida'|'pagamento-confirmado';email:boolean;painel:boolean;dias:number[];assunto:string;mensagem:string}
export const buscarRegrasComerciais=()=>chamar<RegraComunicacaoComercial[]>('/admin/comercial/comunicacoes')
export const salvarRegrasComerciais=(regras:RegraComunicacaoComercial[])=>chamar<RegraComunicacaoComercial[]>('/admin/comercial/comunicacoes','PUT',regras)
export interface CupomComercial { codigo:string; ativo:boolean; tipo:'percentual'|'fixo'; valor:number; planoId:string; inicio:string; fim:string; primeiraCompra:boolean }
export interface SimulacaoCupom { cupomCodigo:string; descontoCentavos:number; totalCentavos:number; valorOriginalCentavos:number; primeiraCompra:boolean }
export const listarCuponsComerciais = () => chamar<CupomComercial[]>('/admin/comercial/cupons')
export const salvarCupomComercial = (dados:CupomComercial) => chamar<CupomComercial>('/admin/comercial/cupons','PUT',dados)
export const simularCupom = (planoId:string,codigo:string) => chamar<SimulacaoCupom>('/me/assinatura/cupom','POST',{planoId,codigo})
export const solicitarPagamento = (planoId: string | undefined, valorAceitoCentavos: number, cupom?: SimulacaoCupom) => chamar<{ pagamento: PagamentoDaConta; pix: ConfiguracaoPix; brCode: PixBrCode }>('/me/assinatura/pagamentos', 'POST', { planoId, aceitouAssinatura: true, valorAceitoCentavos, ...(cupom ? {cupomCodigo:cupom.cupomCodigo} : {}) })
export const informarPagamento = (pagamentoId: string, nomePagador: string) => chamar<PagamentoDaConta>(`/me/assinatura/pagamentos/${pagamentoId}/informar`, 'POST', { nomePagador })

export const buscarVisaoGeral = () => chamar<VisaoGeral>('/admin/comercial/visao-geral')
export const listarClientesComerciais = () => chamar<ClienteComercial[]>('/admin/comercial/clientes')
export type PagamentoComercial = PagamentoDaConta & { cliente: { id: string; nome: string; email: string; papel?: string; status?: string } }
export const listarPagamentosComerciais = () => chamar<PagamentoComercial[]>('/admin/comercial/pagamentos')
export const listarPlanosComerciais = () => chamar<Plano[]>('/admin/comercial/planos')
export const criarPlanoPersonalizado = (origemId:string,nome:string) => chamar<Plano>('/admin/comercial/planos','POST',{origemId,nome})
export const salvarPlano = (id: string, dados: Partial<Omit<Plano, 'id'>>) => chamar<Plano>(`/admin/comercial/planos/${encodeURIComponent(id)}`, 'PUT', dados)
export interface ModalidadesPagamento { modalidadeAtiva:'manual'; asaas:{ambiente:'sandbox'|'producao'|'nao_configurado';chaveConfigurada:boolean;webhookConfigurado:boolean;integrado:false} }
export const buscarModalidadesPagamento = () => chamar<ModalidadesPagamento>('/admin/comercial/modalidades-pagamento')
export interface CampanhaComercial {
  ativa: boolean; titulo: string; mensagem: string; cor: string; inicio: string; fim: string; exibirPlanos: boolean; exibirConta: boolean
}
export type AvisoComercial = Pick<CampanhaComercial, 'titulo' | 'mensagem' | 'cor'>
export const buscarCampanhaComercial = () => chamar<{campanha: CampanhaComercial | null}>('/admin/comercial/campanha')
export const salvarCampanhaComercial = (dados: CampanhaComercial) => chamar<CampanhaComercial>('/admin/comercial/campanha', 'PUT', dados)
export const buscarAvisoDaConta = () => chamar<{campanha: AvisoComercial | null}>('/me/assinatura/campanha')
export const buscarConfiguracaoPix = () => chamar<ConfiguracaoPix>('/admin/comercial/pix')
export const salvarConfiguracaoPix = (dados: { chave: string; nomeRecebedor: string; cidade: string; qrCode?: string }) => chamar<ConfiguracaoPix>('/admin/comercial/pix', 'PUT', dados)
export const confirmarPagamento = (id: string, referenciaBancaria: string) => chamar<PagamentoDaConta>(`/admin/comercial/pagamentos/${id}/confirmar`, 'POST', { referenciaBancaria })
export const recusarPagamento = (id: string, justificativa: string) => chamar<PagamentoDaConta>(`/admin/comercial/pagamentos/${id}/recusar`, 'POST', { justificativa })
export const listarAuditoriaComercial = () => chamar<EventoAdministrativo[]>('/admin/comercial/auditoria')

export interface Administradora { id: string; nome: string; email: string; status: StatusDaConta; criadoEm: string; principal: boolean }
export const listarAdministradores = () => chamar<Administradora[]>('/admin/administradores')
// Marca (administradora) ou desmarca (usuario) uma conta como administradora. As sessões da conta são encerradas.
export const definirPapelDaConta = (id: string, papel: 'administradora' | 'usuario', justificativa: string) =>
  chamar<void>(`/admin/usuarios/${id}/papel`, 'PUT', { papel, justificativa })
export const concederCortesia = (usuarioId: string, justificativa: string, limiteSitesPublicados: number) =>
  chamar<CortesiaDoCliente>(`/admin/comercial/clientes/${usuarioId}/cortesia`, 'POST', { justificativa, limiteSitesPublicados })
export const iniciarDemonstracao = (usuarioId: string, justificativa: string) =>
  chamar<CortesiaDoCliente>(`/admin/comercial/clientes/${usuarioId}/demonstracao`, 'POST', { justificativa })
export const confirmarCompraDaDemonstracao = (usuarioId: string, planoId: string, referenciaBancaria: string) =>
  chamar<unknown>(`/admin/comercial/clientes/${usuarioId}/confirmar-compra`, 'POST', { planoId, referenciaBancaria })
export const revogarCortesia = (usuarioId: string, justificativa: string) =>
  chamar<CortesiaDoCliente>(`/admin/comercial/clientes/${usuarioId}/cortesia/revogar`, 'POST', { justificativa })
export const suspenderConta = (usuarioId: string, justificativa: string) =>
  chamar<{ usuarioId: string; justificativa: string; suspensaEm: string }>(`/admin/comercial/clientes/${usuarioId}/suspender`, 'POST', { justificativa })
export const reativarConta = (usuarioId: string, justificativa: string) =>
  chamar<{ usuarioId: string; reativadaEm: string }>(`/admin/comercial/clientes/${usuarioId}/reativar`, 'POST', { justificativa })

// ---- Administração de contas, sites e infraestrutura ----
const consulta = (filtro: Record<string, string | number | undefined>) => {
  const parametros = new URLSearchParams()
  for (const [chave, valor] of Object.entries(filtro)) if (valor !== undefined && valor !== '') parametros.set(chave, String(valor))
  const texto = parametros.toString()
  return texto ? `?${texto}` : ''
}
export const listarUsuarios = (filtro: FiltroDeUsuarios) =>
  chamar<PaginaDe<ClienteComercial> & { contagemPorPlano: Record<string, number> }>(`/admin/usuarios${consulta({ ...filtro, porPagina: 20 })}`)
export const detalharUsuario = (id: string) => chamar<DetalheDoUsuario>(`/admin/usuarios/${id}`)
export const alterarStatusDaConta = (id: string, status: 'ativo' | 'bloqueado', justificativa: string) =>
  chamar<void>(`/admin/usuarios/${id}/status`, 'PUT', { status, justificativa })
export const revogarSessoesDaConta = (id: string, justificativa: string) => chamar<void>(`/admin/usuarios/${id}/revogar-sessoes`, 'POST', { justificativa })
export const removerConta = (id: string, justificativa: string, confirmacaoDoEmail: string) =>
  chamar<{ exclusaoDefinitivaApos: string }>(`/admin/usuarios/${id}/remover`, 'POST', { justificativa, confirmacaoDoEmail })
export const alterarPlanoDaConta = (id: string, planoId: string, justificativa: string) =>
  chamar<unknown>(`/admin/usuarios/${id}/plano`, 'POST', { planoId, justificativa })
export const listarSitesAdministrativos = (filtro: { busca?: string; publicacao?: 'publicado' | 'rascunho'; pagina?: number }) =>
  chamar<PaginaDe<SiteAdministrativo>>(`/admin/sites${consulta({ ...filtro, porPagina: 20 })}`)
export const suspenderSite = (id: string, justificativa: string) => chamar<unknown>(`/admin/sites/${id}/suspender`, 'POST', { justificativa })
export const reativarSite = (id: string, justificativa: string) => chamar<unknown>(`/admin/sites/${id}/reativar`, 'POST', { justificativa })
export const buscarInfraestrutura = () => chamar<Infraestrutura>('/admin/infraestrutura')
export const buscarDocumentacaoCodigo = () => chamar<import('../administracao/DocumentacaoTecnica').ArquivoDocumentado[]>('/admin/documentacao-codigo')
export const buscarDocumentacaoTestes = () => chamar<import('../administracao/qualidade-dos-testes/arvore-de-testes').DocumentacaoDeTestes>('/admin/documentacao-testes')
export const salvarInfraestrutura = (configuracao: Pick<ConfiguracaoInfraestrutura, 'itens' | 'observacoes'>) =>
  chamar<ConfiguracaoInfraestrutura>('/admin/infraestrutura/configuracao', 'PUT', configuracao)
export const urlDaDocumentacaoApi = () => api('').replace(/\/api\/v1$/, '/docs')

export const buscarMeusServicos = () => chamar<MeusServicos>('/me/servicos')
export const solicitarServico = (dados: { tipo: TipoServico; descricao: string; endereco?: string }) =>
  chamar<SolicitacaoServico>('/me/servicos', 'POST', dados)
export const cancelarSolicitacaoServico = (id: string) => chamar<SolicitacaoServico>(`/me/servicos/${id}/cancelar`, 'POST')
export const listarServicosComerciais = () => chamar<SolicitacaoServico[]>('/admin/comercial/servicos')
export const responderServico = (id: string, dados: { status?: 'em_andamento' | 'concluido' | 'cancelado'; resposta?: string }) =>
  chamar<SolicitacaoServico>(`/admin/comercial/servicos/${id}`, 'PUT', dados)

// Autorização explícita de edição por site: a dona concede com prazo e revoga; a administração
// só lê/edita o site autorizado por rotas próprias. Sem compartilhamento de senhas.
export interface AutorizacaoEdicao {
  id: string
  usuarioId: string
  portfolioId: string
  endereco: string
  concedidaPor: string
  prazoEm: string
  revogadaEm?: string
  revogadaPor?: string
  criadaEm: string
  // Só na listagem da administradora.
  situacao?: 'ativa' | 'vencida' | 'revogada'
  cliente?: { nome: string; email: string }
}

export const buscarMinhasAutorizacoes = () => chamar<AutorizacaoEdicao[]>('/me/autorizacoes')
export const concederAutorizacao = (dados: { prazoEm: string; endereco?: string }) => chamar<AutorizacaoEdicao>('/me/autorizacoes', 'POST', dados)
export const revogarAutorizacao = (id: string) => chamar<AutorizacaoEdicao>(`/me/autorizacoes/${id}/revogar`, 'POST')
export const listarAutorizacoesComerciais = () => chamar<AutorizacaoEdicao[]>('/admin/comercial/autorizacoes')
// O documento do site vai e volta como JSON: a ferramenta administrativa edita o mesmo conteúdo do editor da dona.
export const lerSiteAutorizado = (endereco: string) => chamar<{ endereco: string; revisao: number; conteudo: Record<string, unknown>; publicado: boolean }>(`/admin/comercial/sites/${encodeURIComponent(endereco)}`)
export const editarSiteAutorizado = (endereco: string, dados: { revisaoEsperada: number; conteudo: Record<string, unknown>; publicado: boolean }) =>
  chamar<{ endereco: string; revisao: number }>(`/admin/comercial/sites/${encodeURIComponent(endereco)}`, 'PUT', dados)
