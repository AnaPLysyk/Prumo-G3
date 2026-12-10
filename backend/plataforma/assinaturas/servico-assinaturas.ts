import { randomUUID } from 'node:crypto'
import type {
  Assinatura,
  ConfiguracaoPix,
  CampanhaComercial,
  CupomComercial,
  RegraComunicacaoComercial,
  ContagemDeSites,
  Cortesia,
  TipoDeCortesia,
  EventoDeAuditoriaComercial,
  Pagamento,
  PapelUsuario,
  PeriodicidadeDoPlano,
  PeriodoGratuito,
  Plano,
  SuspensaoAdministrativa,
  Usuario,
} from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import type { EnviadorEmail } from '../autenticacao/servico-email.js'
import { carregarRegras, regrasPadrao, mensagemComercial, dataComercial, valorComercial, variaveisComerciais } from './comunicacoes-comerciais.js'
import { ErroBrCode, gerarPixEstatico, gerarTxidUnico, normalizarCidade, validarBrCode, type PixEstatico } from './br-code.js'

export class ErroAssinatura extends Error {
  constructor(public readonly codigo: string, mensagem = codigo) {
    super(mensagem)
  }
}

// De onde vem o direito de publicar. Cortesia é autorização da administração, não pagamento.
// Trial é o período gratuito de 30 dias que nasce na primeira publicação e nunca recomeça.
export type OrigemDoAcesso = 'administradora' | 'cortesia' | 'assinatura' | 'trial' | 'nenhuma'

export interface AutorizacaoDePublicacao {
  origem: OrigemDoAcesso
  // Quantos sites a conta pode ter publicados ao mesmo tempo. null = sem limite (administradora).
  limiteDeSitesPublicados: number | null
}

export type SituacaoDaAssinatura = 'sem_assinatura' | 'pendente' | 'ativa' | 'vencida' | 'cancelada'

const ID_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const LIMITE_MAXIMO_DE_SITES_PUBLICADOS = 5
const LIMITE_MAXIMO_DE_MANUTENCAO = 50
// Plano usado quando a pessoa não escolhe um e ainda não tem assinatura. Renovação sem escolha mantém o plano contratado.
const PLANO_PADRAO = 'essencial'
const diasDeAcessoDoPlano = (periodicidade: PeriodicidadeDoPlano) => periodicidade === 'anual' ? 365 : 30
export const DIAS_DE_PERIODO_GRATUITO = 30
const MS_POR_DIA = 24 * 60 * 60 * 1000

// O QR agora é gerado por cobrança a partir da chave + nome + cidade; a imagem própria (qrCode) é opcional.
const configuracaoPixCompleta = (pix: ConfiguracaoPix) =>
  pix.chave.trim().length >= 3 && pix.nomeRecebedor.trim().length >= 2 && pix.cidade.trim().length >= 2

const vigente = (assinatura: Assinatura, agora: Date) =>
  Boolean(assinatura.proximoVencimento) && new Date(assinatura.proximoVencimento as string) > agora

export function situacaoDaAssinatura(assinatura: Assinatura | undefined, agora: Date): SituacaoDaAssinatura {
  if (!assinatura) return 'sem_assinatura'
  if (assinatura.status === 'pendente') return 'pendente'
  if (assinatura.status === 'cancelada') return 'cancelada'
  return vigente(assinatura, agora) ? 'ativa' : 'vencida'
}

const valorMensal = (valorCentavos: number, periodicidade: PeriodicidadeDoPlano) =>
  periodicidade === 'anual' ? Math.round(valorCentavos / 12) : valorCentavos

// A regra de acesso num lugar só, sem consultar o banco:
// administradora > cortesia > assinatura vigente > trial vigente (1 site) > nada.
// Assinatura cancelada continua valendo até o fim do período já pago.
function calcularAcesso(
  papel: PapelUsuario,
  assinatura: Assinatura | undefined,
  cortesia: Cortesia | undefined,
  periodo: PeriodoGratuito | undefined,
  agora: Date,
): AutorizacaoDePublicacao {
  if (papel === 'administradora') return { origem: 'administradora', limiteDeSitesPublicados: null }
  if (cortesia) return { origem: 'cortesia', limiteDeSitesPublicados: cortesia.limiteSitesPublicados }
  if (assinatura && assinatura.status !== 'pendente' && vigente(assinatura, agora)) {
    return { origem: 'assinatura', limiteDeSitesPublicados: assinatura.limiteSitesPublicados }
  }
  if (periodo && new Date(periodo.venceEm) > agora) return { origem: 'trial', limiteDeSitesPublicados: 1 }
  return { origem: 'nenhuma', limiteDeSitesPublicados: 0 }
}

const diasRestantesDoPeriodo = (periodo: PeriodoGratuito, agora: Date) =>
  Math.max(0, Math.ceil((Date.parse(periodo.venceEm) - agora.getTime()) / MS_POR_DIA))

const resumoDoPeriodo = (periodo: PeriodoGratuito | undefined, agora: Date) =>
  periodo ? { iniciadoEm: periodo.iniciadoEm, venceEm: periodo.venceEm, diasRestantes: diasRestantesDoPeriodo(periodo, agora) } : null

export interface DadosDoPlano {
  nome?: unknown
  descricao?: unknown
  valorCentavos?: unknown
  periodicidade?: unknown
  limiteSitesPublicados?: unknown
  valorCriacaoCentavos?: unknown
  limiteManutencao?: unknown
  servicosInclusos?: unknown
  designDisponivel?: unknown
  cardapioDisponivel?: unknown
  whatsappDisponivel?: unknown
  gamificacaoDisponivel?: unknown
  cena3dDisponivel?: unknown
  efeitosDisponiveis?: unknown
  limiteGeracoesIA?: unknown
  vitrine?: unknown
  disponivel?: unknown
}

export class ServicoAssinaturas {
  // O relógio entra por opção para os testes controlarem o tempo (vencimento do trial); em produção é a hora real.
  constructor(
    private readonly repositorio: RepositorioPlataforma,
    private readonly opcoes: { enviadorEmail?: EnviadorEmail; relogio?: () => Date } = {},
  ) {}

  private agora() { return this.opcoes.relogio ? this.opcoes.relogio() : new Date() }

  async autorizacaoDePublicacao(usuarioId: string, agora = this.agora()): Promise<AutorizacaoDePublicacao> {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario) return { origem: 'nenhuma', limiteDeSitesPublicados: 0 }
    const [assinatura, cortesia, periodo] = await Promise.all([
      this.repositorio.buscarAssinatura(usuarioId),
      this.repositorio.buscarCortesiaAtiva(usuarioId),
      this.repositorio.buscarPeriodoGratuito(usuarioId),
    ])
    return calcularAcesso(usuario.papel, assinatura, cortesia, periodo, agora)
  }

  // Chamada só no caminho de publicação: a primeira publicação bem-sucedida inaugura o trial de 30 dias.
  // O repositório insere só se ainda não existe período, então apagar/recriar site nunca reinicia a contagem.
  // Contas que já tiveram acesso pago ou cortesia não ganham trial: o período gratuito é para contas novas.
  async autorizacaoParaPublicar(usuarioId: string, agora = this.agora()): Promise<AutorizacaoDePublicacao> {
    const autorizacao = await this.autorizacaoDePublicacao(usuarioId, agora)
    if (autorizacao.origem !== 'nenhuma') return autorizacao
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario || usuario.papel === 'administradora') return autorizacao
    const [cortesias, assinatura] = await Promise.all([
      this.repositorio.listarCortesias(usuarioId),
      this.repositorio.buscarAssinatura(usuarioId),
    ])
    if (cortesias.length > 0 || assinatura?.proximoVencimento) return autorizacao
    const iniciou = await this.repositorio.iniciarPeriodoGratuito({
      usuarioId,
      iniciadoEm: agora.toISOString(),
      venceEm: new Date(agora.getTime() + DIAS_DE_PERIODO_GRATUITO * MS_POR_DIA).toISOString(),
    })
    // Já existia período (vencido): o trial não recomeça.
    if (!iniciou) return autorizacao
    return { origem: 'trial', limiteDeSitesPublicados: 1 }
  }

  // As permissões comerciais são verificadas na publicação, sem apagar rascunhos nem sites já publicados.
  async recursosParaPublicar(usuarioId: string, origem: AutorizacaoDePublicacao['origem']) {
    if (origem !== 'assinatura') return { cardapio: true, whatsapp: true, gamificacao: true, cena3d: true, efeitos: true }
    const assinatura = await this.repositorio.buscarAssinatura(usuarioId)
    const plano = assinatura && await this.repositorio.buscarPlano(assinatura.planoId)
    return { cardapio: plano?.cardapioDisponivel !== false, whatsapp: plano?.whatsappDisponivel !== false, gamificacao: plano?.gamificacaoDisponivel !== false, cena3d: plano?.cena3dDisponivel !== false, efeitos: plano?.efeitosDisponiveis !== false }
  }

  // Portaria de todo acesso público, conferida a cada requisição pela data — não depende de agendador.
  // Suspensão manual vale acima de qualquer acesso. Cortesia de transição (mesmo revogada) preserva
  // os sites publicados antes do trial existir; depois disso, vale assinatura, trial vigente ou nada.
  async siteSuspenso(usuarioId: string, agora = this.agora()): Promise<boolean> {
    return Boolean(await this.motivoDaSuspensao(usuarioId, undefined, agora))
  }

  // Mesma portaria, mas também olha a suspensão do site em si (a administração pode suspender um site só).
  async siteDoPortfolioSuspenso(portfolio: { id: string; usuarioId: string }, agora = this.agora()): Promise<boolean> {
    return Boolean(await this.motivoDaSuspensao(portfolio.usuarioId, portfolio.id, agora))
  }

  // Por que o site está fora do ar (undefined = no ar). Uma regra só para o visitante e para a aba Sites.
  // Conta bloqueada ou removida vale acima de tudo; o desbloqueio não libera sozinho uma assinatura vencida,
  // porque o acesso é recalculado aqui a cada visita.
  async motivoDaSuspensao(usuarioId: string, portfolioId?: string, agora = this.agora()): Promise<string | undefined> {
    return (await this.motivosDaSuspensaoDosSites(usuarioId,[portfolioId],agora)).get(portfolioId)
  }

  // Leitura por requisicao: os dados da conta sao consultados uma vez, sem cache de permissoes.
  async motivosDaSuspensaoDosSites(usuarioId:string, ids:(string|undefined)[], agora=this.agora()):Promise<Map<string|undefined,string|undefined>>{
    if(!ids.length)return new Map()
    const [usuario,suspensao,assinatura,cortesias,periodo,sites]=await Promise.all([
      this.repositorio.buscarUsuarioPorId(usuarioId),this.repositorio.buscarSuspensaoAdministrativa(usuarioId),this.repositorio.buscarAssinatura(usuarioId),this.repositorio.listarCortesias(usuarioId),this.repositorio.buscarPeriodoGratuito(usuarioId),Promise.all(ids.map(id=>id?this.repositorio.buscarSuspensaoDeSite(id):undefined))
    ])
    const motivoConta=usuario?.status==='removido'?'Conta removida':usuario?.status==='bloqueado'?'Conta bloqueada pela administra\u00e7\u00e3o':undefined
    const motivoAcesso=suspensao&&!suspensao.reativadaEm?suspensao.justificativa:!usuario||usuario.papel==='administradora'||cortesias.length>0||(assinatura&&assinatura.status!=='pendente'&&vigente(assinatura,agora))||(periodo&&new Date(periodo.venceEm)>agora)?undefined:'Per\u00edodo gratuito ou assinatura vencidos'
    return new Map(ids.map((id,i)=>[id,motivoConta??(sites[i]&&!sites[i]!.reativadoEm?sites[i]!.motivo:motivoAcesso)]))
  }

  // Sites suspensos um a um pela administração, por endereço (a galeria filtra por endereço).
  async enderecosDeSitesSuspensos(): Promise<Set<string>> {
    const ativas = (await this.repositorio.listarSuspensoesDeSites()).filter((suspensao) => !suspensao.reativadoEm)
    if (ativas.length === 0) return new Set()
    const ids = new Set(ativas.map((suspensao) => suspensao.portfolioId))
    return new Set((await this.repositorio.listarSitesAdministrativos()).filter((site) => ids.has(site.id)).map((site) => site.endereco))
  }

  // ---- Suspensão manual pela administração (justificativa obrigatória, auditada) ----

  async suspenderConta(administradora: { id: string }, usuarioId: string, justificativa: string) {
    const motivo = justificativa.trim()
    if (motivo.length < 5 || motivo.length > 300) throw new ErroAssinatura('JUSTIFICATIVA_INVALIDA')
    const alvo = await this.contaComum(usuarioId)
    const atual = await this.repositorio.buscarSuspensaoAdministrativa(alvo.id)
    if (atual && !atual.reativadaEm) throw new ErroAssinatura('CONTA_JA_SUSPENSA')
    const suspensao: SuspensaoAdministrativa = {
      usuarioId: alvo.id, justificativa: motivo, suspensaPor: administradora.id, suspensaEm: this.agora().toISOString(),
    }
    await this.repositorio.salvarSuspensaoAdministrativa(suspensao)
    await this.auditar(administradora.id, 'conta_suspensa', alvo.id, { justificativa: motivo })
    return suspensao
  }

  async reativarConta(administradora: { id: string }, usuarioId: string, justificativa: string) {
    const motivo = justificativa.trim()
    if (motivo.length < 5 || motivo.length > 300) throw new ErroAssinatura('JUSTIFICATIVA_INVALIDA')
    const alvo = await this.contaComum(usuarioId)
    const atual = await this.repositorio.buscarSuspensaoAdministrativa(alvo.id)
    if (!atual || atual.reativadaEm) throw new ErroAssinatura('CONTA_NAO_SUSPENSA')
    const reativada: SuspensaoAdministrativa = {
      ...atual, reativadaEm: this.agora().toISOString(), reativadaPor: administradora.id, justificativaReativacao: motivo,
    }
    await this.repositorio.salvarSuspensaoAdministrativa(reativada)
    await this.auditar(administradora.id, 'conta_reativada', alvo.id, { justificativa: motivo })
    return reativada
  }

  // ---- Troca de plano pela administração ----
  // Só vale para quem já tem assinatura contratada: muda o plano e o valor daqui para frente e mantém o
  // vencimento. Nunca cria pagamento (nada foi recebido) e não mexe nos pagamentos já registrados, que
  // guardam o valor da época. Liberar acesso sem pagamento é cortesia, não troca de plano.
  async alterarPlanoDaConta(administradora: { id: string }, usuarioId: string, planoId: string, justificativa: string) {
    const motivo = justificativa.trim()
    if (motivo.length < 5 || motivo.length > 300) throw new ErroAssinatura('JUSTIFICATIVA_INVALIDA')
    const alvo = await this.contaComum(usuarioId)
    const plano = await this.repositorio.buscarPlano(planoId)
    if (!plano) throw new ErroAssinatura('PLANO_NAO_ENCONTRADO')
    if (plano.valorCentavos <= 0) throw new ErroAssinatura('PLANO_INVALIDO', 'Escolha um plano pago. Para encerrar a assinatura, a própria pessoa a cancela em Minha assinatura.')
    const atual = await this.repositorio.buscarAssinatura(alvo.id)
    if (!atual || atual.status === 'pendente') throw new ErroAssinatura('SEM_ASSINATURA_CONTRATADA')
    if (atual.planoId === plano.id) throw new ErroAssinatura('PLANO_JA_CONTRATADO')
    const nova: Assinatura = {
      ...atual, planoId: plano.id, valorCentavos: plano.valorCentavos, periodicidade: plano.periodicidade,
      limiteSitesPublicados: plano.limiteSitesPublicados, atualizadaEm: this.agora().toISOString(),
    }
    await this.repositorio.salvarAssinatura(nova)
    await this.auditar(administradora.id, 'plano_da_conta_alterado', alvo.id, {
      justificativa: motivo, de: atual.planoId, para: plano.id, valorAnteriorCentavos: atual.valorCentavos, valorNovoCentavos: plano.valorCentavos,
    })
    return nova
  }

  // ---- Avisos de vencimento do trial (7, 3 e 1 dia antes; um envio por marco, para sempre) ----

  async processarNotificacoesDeVencimento(agora = this.agora()) {
    const enviador = this.opcoes.enviadorEmail
    if (!enviador?.estaConfigurado()) return { enviadas: 0, falhas: 0 }
    let enviadas = 0
    let falhas = 0
    const regras=await this.buscarComunicacoes()
    const trialRegra=regras.find(r=>r.evento==='trial-vencendo')!
    const renovacaoRegra=regras.find(r=>r.evento==='assinatura-vencendo')!
    const vencidaRegra=regras.find(r=>r.evento==='assinatura-vencida')!
    for (const periodo of await this.repositorio.listarPeriodosGratuitos()) {
      const diasRestantes = diasRestantesDoPeriodo(periodo, agora)
      if (diasRestantes <= 0 || Date.parse(periodo.venceEm) <= agora.getTime()) continue
      // O marco mais próximo do vencimento (1 antes de 3, 3 antes de 7): uma varredura perdida
      // não dispara os três avisos de uma vez quando o serviço volta.
      const marco = trialRegra.email ? trialRegra.dias.find((dias) => diasRestantes <= dias) : undefined
      if (!marco) continue
      const [usuario, assinatura, cortesia] = await Promise.all([
        this.repositorio.buscarUsuarioPorId(periodo.usuarioId),
        this.repositorio.buscarAssinatura(periodo.usuarioId),
        this.repositorio.buscarCortesiaAtiva(periodo.usuarioId),
      ])
      // Quem já contratou ou tem cortesia não precisa do aviso de vencimento.
      if (!usuario || usuario.papel === 'administradora' || usuario.status!=='ativo') continue
      if ((await this.repositorio.listarPagamentos(usuario.id)).some(p=>p.status==='informado')) continue
      if (cortesia || (assinatura && assinatura.status !== 'pendente' && vigente(assinatura, agora))) continue
      // Reserva o marco antes do envio: dois processos simultâneos não mandam o mesmo aviso duas vezes.
      const reservado = await this.repositorio.registrarNotificacaoVencimento(usuario.id, String(marco), agora.toISOString())
      if (!reservado) continue
      try {
        await enviador.enviar({ para: usuario.email, tipo: 'trial-vencendo', diasRestantes, personalizado:mensagemComercial(trialRegra,usuario,{dias:String(diasRestantes),vencimento:dataComercial(periodo.venceEm),plano:'Gratuito'}) })
        enviadas += 1
      } catch {
        falhas += 1
      }
    }
    // Assinatura PAGA perto de vencer: mesmo calendário (7, 3 e 1 dia). Como a conta renova todo período, o marco inclui a data de
    // vencimento (ex.: "a7-261230"), então cada ciclo recebe os seus avisos e nenhum aviso se repete dentro do mesmo ciclo.
    for (const assinatura of await this.repositorio.listarAssinaturas()) {
      if (assinatura.status !== 'ativa' || !assinatura.proximoVencimento) continue
      const vencimento = Date.parse(assinatura.proximoVencimento)
      const diasRestantes = Math.ceil((vencimento - agora.getTime()) / MS_POR_DIA)
      if (diasRestantes <= 0) continue
      const marco = renovacaoRegra.email ? renovacaoRegra.dias.find((dias) => diasRestantes <= dias) : undefined
      if (!marco) continue
      const usuario = await this.repositorio.buscarUsuarioPorId(assinatura.usuarioId)
      if (!usuario || usuario.papel === 'administradora' || usuario.status !== 'ativo') continue
      if ((await this.repositorio.listarPagamentos(usuario.id)).some(p=>p.status==='informado')) continue
      const ciclo = assinatura.proximoVencimento.slice(2, 10).replaceAll('-', '')
      const reservado = await this.repositorio.registrarNotificacaoVencimento(usuario.id, `a${marco}-${ciclo}`, agora.toISOString())
      if (!reservado) continue
      try {
        await enviador.enviar({ para: usuario.email, tipo: 'assinatura-vencendo', diasRestantes, vencimento: assinatura.proximoVencimento, personalizado:mensagemComercial(renovacaoRegra,usuario,{dias:String(diasRestantes),vencimento:dataComercial(assinatura.proximoVencimento),plano:(await this.repositorio.buscarPlano(assinatura.planoId))?.nome,valor:valorComercial(assinatura.valorCentavos)}) })
        enviadas += 1
      } catch {
        falhas += 1
      }
    }
    // Cobrança após vencimento só por opção explícita, dentro dos dias definidos.
    if(vencidaRegra.email && vencidaRegra.dias.length){
      for(const assinatura of await this.repositorio.listarAssinaturas()){
        if(assinatura.status!=='ativa'||!assinatura.proximoVencimento)continue
        const dias=Math.floor((agora.getTime()-Date.parse(assinatura.proximoVencimento))/MS_POR_DIA)
        if(dias<1||dias>Math.max(...vencidaRegra.dias))continue
        const marco=[...vencidaRegra.dias].reverse().find(d=>d<=dias)
        if(!marco)continue
        const usuario=await this.repositorio.buscarUsuarioPorId(assinatura.usuarioId)
        if(!usuario||usuario.papel==='administradora'||usuario.status!=='ativo'||(await this.autorizacaoDePublicacao(usuario.id,agora)).origem!=='nenhuma')continue
        if((await this.repositorio.listarPagamentos(usuario.id)).some(p=>p.status==='informado'))continue
        const ciclo=assinatura.proximoVencimento.slice(2,10).replaceAll('-','')
        if(!await this.repositorio.registrarNotificacaoVencimento(usuario.id,'v'+marco+'-'+ciclo,agora.toISOString()))continue
        try{await enviador.enviar({para:usuario.email,tipo:'assinatura-vencida',vencimento:assinatura.proximoVencimento,personalizado:mensagemComercial(vencidaRegra,usuario,{dias:String(dias),vencimento:dataComercial(assinatura.proximoVencimento),plano:(await this.repositorio.buscarPlano(assinatura.planoId))?.nome,valor:valorComercial(assinatura.valorCentavos)})});enviadas++}catch{falhas++}
      }
    }
    return { enviadas, falhas }
  }

  // ---- Visão da própria conta ("Minha assinatura") ----

  async minhaAssinatura(usuarioId: string, agora = this.agora()) {
    const [assinatura, planos, pagamentos, contagem, autorizacao, pix, periodo, suspensao] = await Promise.all([
      this.repositorio.buscarAssinatura(usuarioId),
      this.repositorio.listarPlanos(),
      this.repositorio.listarPagamentos(usuarioId),
      this.repositorio.contarSitesPorUsuario(),
      this.autorizacaoDePublicacao(usuarioId, agora),
      this.repositorio.buscarConfiguracaoPix(),
      this.repositorio.buscarPeriodoGratuito(usuarioId),
      this.repositorio.buscarSuspensaoAdministrativa(usuarioId),
    ])
    const gratuito = planos.find((plano) => plano.id === 'gratuito')
    // A pessoa precisa saber POR QUE o Pix não foi confirmado: o motivo escrito pela administração está na auditoria.
    const recusados = pagamentos.filter((pagamento) => pagamento.status === 'falhou')
    const motivos = new Map<string, string>()
    if (recusados.length) {
      for (const evento of await this.repositorio.listarAuditoriaComercial()) {
        if (evento.acao === 'pagamento_recusado' && typeof evento.detalhes.justificativa === 'string' && !motivos.has(evento.alvo)) motivos.set(evento.alvo, evento.detalhes.justificativa)
      }
    }
    const pagamentosComMotivo = pagamentos.map((pagamento) => ({
      ...pagamento,
      planoNome: planos.find((plano) => plano.id === pagamento.planoId)?.nome,
      ...(motivos.has(pagamento.id) ? { motivoDaRecusa: motivos.get(pagamento.id) } : {}),
    }))
    // Vitrine ordenada por preço: a oferta principal é a mais barata; a pessoa pode escolher qualquer uma.
    const ofertas = planos
      .filter((plano) => plano.disponivel && plano.valorCentavos > 0)
      .sort((a, b) => (a.vitrine?.ordem??1000)-(b.vitrine?.ordem??1000) || a.valorCentavos - b.valorCentavos || a.id.localeCompare(b.id))
    const administrativa = autorizacao.origem === 'administradora'
    const oferta = administrativa ? null : ofertas[0] ?? null
    // Assinatura só pendente (solicitação ainda não confirmada) ainda não é o plano da conta.
    const contratada = assinatura && assinatura.status !== 'pendente' && assinatura.proximoVencimento ? assinatura : undefined
    const plano = contratada ? planos.find((item) => item.id === contratada.planoId) : gratuito
    // QR da cobrança aberta: gerado na hora a partir da configuração atual, com valor e txid.
    const aberto = pagamentos.find((pagamento) => pagamento.status === 'pendente' || pagamento.status === 'informado')
    const brCode = !administrativa && aberto && configuracaoPixCompleta(pix) ? await this.gerarBrCode(aberto, pix) : null
    const avisosComerciais: {evento:string;titulo:string;mensagem:string}[]=[]
    if(!administrativa){
      const regras=(await this.buscarComunicacoes()).filter(r=>r.painel)
      const usuario=regras.length?await this.repositorio.buscarUsuarioPorId(usuarioId):undefined
      if(usuario?.status==='ativo'){
        const ultimoPago=pagamentos.find(p=>p.status==='pago'&&p.pagoEm)
        const vence=contratada?.proximoVencimento??periodo?.venceEm
        const dias=vence?Math.ceil((Date.parse(vence)-agora.getTime())/MS_POR_DIA):0
        const semCobrancaEmAnalise=aberto?.status!=='informado'
        for(const r of regras){
          let mostrar=false
          const limiteDias=Math.max(0,...r.dias)
          if(r.evento==='boas-vindas')mostrar=!periodo&&!contratada&&agora.getTime()-Date.parse(usuario.criadoEm)<7*MS_POR_DIA
          if(r.evento==='trial-vencendo')mostrar=autorizacao.origem==='trial'&&dias>0&&dias<=limiteDias&&semCobrancaEmAnalise
          if(r.evento==='assinatura-vencendo')mostrar=autorizacao.origem==='assinatura'&&contratada?.status==='ativa'&&dias>0&&dias<=limiteDias&&semCobrancaEmAnalise
          if(r.evento==='assinatura-vencida')mostrar=!!vence&&(!contratada||contratada.status==='ativa')&&autorizacao.origem==='nenhuma'&&Date.parse(vence)<=agora.getTime()&&Math.abs(dias)<=limiteDias&&semCobrancaEmAnalise&&(!suspensao||!!suspensao.reativadaEm)
          if(r.evento==='pagamento-confirmado')mostrar=!!ultimoPago?.pagoEm&&agora.getTime()-Date.parse(ultimoPago.pagoEm)<2*MS_POR_DIA
          if(mostrar){
            const msg=mensagemComercial(r,usuario,{plano:plano?.nome??'Gratuito',dias:String(Math.abs(dias)),vencimento:dataComercial(vence),valor:valorComercial(r.evento==='pagamento-confirmado'?ultimoPago?.valorCentavos:contratada?.valorCentavos)})
            avisosComerciais.push({evento:r.evento,titulo:msg.titulo,mensagem:msg.texto})
          }
        }
      }
    }
    return {
      avisosComerciais,
      plano: administrativa ? { id: 'administradora', nome: 'Acesso administrativo' } : { id: contratada?.planoId ?? 'gratuito', nome: plano?.nome ?? 'Gratuito' },
      valorCentavos: administrativa ? 0 : contratada?.valorCentavos ?? 0,
      periodicidade: contratada?.periodicidade ?? gratuito?.periodicidade ?? 'mensal',
      situacao: administrativa ? 'sem_assinatura' : situacaoDaAssinatura(assinatura, agora),
      proximoVencimento: administrativa ? undefined : contratada?.proximoVencimento,
      acesso: autorizacao,
      sitesPublicados: contagem[usuarioId]?.publicados ?? 0,
      pagamentos: pagamentosComMotivo,
      oferta,
      ofertas: administrativa ? [] : ofertas,
      pix: !administrativa && configuracaoPixCompleta(pix) ? pix : null,
      brCode,
      contratacaoDisponivel: !administrativa && configuracaoPixCompleta(pix),
      // Período gratuito: datas do servidor e dias que faltam; null para quem nunca publicou.
      periodoGratuito: resumoDoPeriodo(periodo, agora),
      suspenso: Boolean(suspensao && !suspensao.reativadaEm),
    }
  }

  // Cria uma solicitação Pix. Informar o pagamento não ativa nada; só a confirmação administrativa ativa.
  // Sem planoId, renova o plano já contratado; para conta nova, usa o plano padrão da vitrine.
  async solicitarPagamento(usuarioId: string, planoId: string | undefined, aceitouAssinatura: boolean, agora = this.agora(), cupomCodigo?: string, valorAceitoCentavos?: number) {
    if (aceitouAssinatura !== true) throw new ErroAssinatura('ACEITE_ASSINATURA_OBRIGATORIO')
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario || usuario.status !== 'ativo' || usuario.papel === 'administradora') throw new ErroAssinatura('CONTA_NAO_PERMITIDA')
    const existente = await this.repositorio.buscarAssinatura(usuarioId)
    const idAlvo = planoId ?? existente?.planoId ?? PLANO_PADRAO
    const plano = await this.repositorio.buscarPlano(idAlvo)
    // Plano indisponível não aceita novas contratações, mas a renovação do mesmo plano contratado continua possível.
    const mesmoPlano = existente?.planoId === idAlvo
    if (!plano || (!plano.disponivel && !mesmoPlano) || plano.valorCentavos <= 0) throw new ErroAssinatura('PLANO_INDISPONIVEL')
    const pix = await this.repositorio.buscarConfiguracaoPix()
    if (!configuracaoPixCompleta(pix)) throw new ErroAssinatura('PAGAMENTO_INDISPONIVEL')

    const solicitacaoAberta = (await this.repositorio.listarPagamentos(usuarioId))
      .find((pagamento) => pagamento.status === 'pendente' || pagamento.status === 'informado')
    if (solicitacaoAberta) {
      // Uma cobrança aberta pertence a um plano só; trocar de plano exige concluir ou recusar a atual.
      if ((solicitacaoAberta.planoId??existente?.planoId)!==idAlvo || (cupomCodigo && (solicitacaoAberta.cupomCodigo!==cupomCodigo.trim().toUpperCase() || solicitacaoAberta.valorCentavos!==valorAceitoCentavos))) throw new ErroAssinatura('SOLICITACAO_ABERTA')
      if (valorAceitoCentavos !== undefined && solicitacaoAberta.valorCentavos !== valorAceitoCentavos) throw new ErroAssinatura('PRECO_ALTERADO')
      // Solicitação aberta criada antes do txid existir ganha um agora; o QR é sempre regerado, nunca decorativo.
      if (!solicitacaoAberta.txid) {
        await this.repositorio.definirTxidSeAusente(solicitacaoAberta.id, gerarTxidUnico())
        solicitacaoAberta.txid = (await this.repositorio.buscarPagamento(solicitacaoAberta.id))?.txid
      }
      if (!solicitacaoAberta.aceiteAssinaturaEm) {
        await this.repositorio.registrarAceiteDaAssinatura(solicitacaoAberta.id, usuarioId, agora.toISOString())
        solicitacaoAberta.aceiteAssinaturaEm = (await this.repositorio.buscarPagamento(solicitacaoAberta.id))?.aceiteAssinaturaEm
      }
      return { pagamento: solicitacaoAberta, pix, brCode: await this.gerarBrCode(solicitacaoAberta, pix) }
    }

    const promocao=cupomCodigo ? await this.calcularCupom(usuarioId,plano,cupomCodigo,agora) : undefined
    const valorDaCobranca = promocao?.totalCentavos ?? plano.valorCentavos
    if ((promocao || valorAceitoCentavos !== undefined) && valorDaCobranca !== valorAceitoCentavos) throw new ErroAssinatura('PRECO_ALTERADO')
    const instante = agora.toISOString()
    const assinatura: Assinatura = {
      id: existente?.id ?? randomUUID(),
      usuarioId,
      planoId: plano.id,
      valorCentavos: plano.valorCentavos,
      periodicidade: plano.periodicidade,
      limiteSitesPublicados: plano.limiteSitesPublicados,
      status: existente?.proximoVencimento ? existente.status : 'pendente',
      proximoVencimento: existente?.proximoVencimento,
      criadaEm: existente?.criadaEm ?? instante,
      atualizadaEm: instante,
    }
    const pagamento: Pagamento = {
      id: randomUUID(), assinaturaId: assinatura.id, usuarioId, valorCentavos: valorDaCobranca,
      ...(promocao ? {cupomCodigo:promocao.cupomCodigo,descontoCentavos:promocao.descontoCentavos} : {}),
      moeda: 'BRL', status: 'pendente', metodo: 'pix_manual', planoId: plano.id,
      planoValorCentavos:plano.valorCentavos, planoPeriodicidade:plano.periodicidade, planoLimiteSites:plano.limiteSitesPublicados,
      aceiteAssinaturaEm: instante, txid: gerarTxidUnico(), criadoEm: instante,
    }
    const brCode=await this.gerarBrCode(pagamento,pix)
    const criada=await this.repositorio.criarCobranca(assinatura,pagamento,promocao?.primeiraCompra??false)
    if(criada==='aberta') throw new ErroAssinatura('SOLICITACAO_ABERTA')
    if(criada==='cupom_invalido') throw new ErroAssinatura('CUPOM_INVALIDO')
    return { pagamento:await this.repositorio.buscarPagamento(pagamento.id)??pagamento, pix, brCode }
  }

  // QR estático real: payload EMV com valor e txid, checksum conferido antes de entregar. Gerar não confirma nada.
  private async gerarBrCode(pagamento: Pagamento, pix: ConfiguracaoPix): Promise<PixEstatico> {
    try {
      const estatico = await gerarPixEstatico({
        chave: pix.chave,
        nomeRecebedor: pix.nomeRecebedor,
        cidade: pix.cidade,
        valorCentavos: pagamento.valorCentavos,
        txid: pagamento.txid,
      })
      const validacao = validarBrCode(estatico.payload)
      if (!validacao.valido) throw new ErroBrCode(validacao.erro ?? 'payload inválido')
      return estatico
    } catch (erro) {
      if (erro instanceof ErroBrCode) throw new ErroAssinatura('PAGAMENTO_INDISPONIVEL', 'Não foi possível gerar o QR Code Pix com a configuração atual.')
      throw erro
    }
  }

  async informarPagamento(usuarioId: string, pagamentoId: string, nomePagador: unknown, agora = this.agora()) {
    if (!ID_UUID.test(pagamentoId)) throw new ErroAssinatura('PAGAMENTO_NAO_ENCONTRADO')
    const pagamento = await this.repositorio.buscarPagamento(pagamentoId)
    if (!pagamento || pagamento.usuarioId !== usuarioId) throw new ErroAssinatura('PAGAMENTO_NAO_ENCONTRADO')
    if (pagamento.status === 'informado') return pagamento
    if (pagamento.status !== 'pendente') throw new ErroAssinatura('PAGAMENTO_NAO_PENDENTE')
    if (!pagamento.aceiteAssinaturaEm) throw new ErroAssinatura('ACEITE_ASSINATURA_OBRIGATORIO')
    const nome = typeof nomePagador === 'string' ? nomePagador.trim().replace(/\s+/g, ' ') : ''
    if (nome.length < 2 || nome.length > 120) throw new ErroAssinatura('NOME_PAGADOR_INVALIDO')
    const informado = await this.repositorio.informarPagamento(pagamentoId, usuarioId, agora.toISOString(), nome)
    if (!informado) {
      const atual = await this.repositorio.buscarPagamento(pagamentoId)
      if (atual?.status === 'informado') return atual
      throw new ErroAssinatura('PAGAMENTO_NAO_PENDENTE')
    }
    // A administradora fica sabendo na hora; falha no aviso nunca desfaz o "informado".
    void this.avisarAdministracaoDePagamento(pagamento)
    return this.repositorio.buscarPagamento(pagamentoId)
  }

  private async avisarAdministracaoDePagamento(pagamento: Pagamento) {
    try {
      const enviador = this.opcoes.enviadorEmail
      if (!enviador?.estaConfigurado()) return
      const [administradoras, usuario] = await Promise.all([
        this.repositorio.listarUsuarios().then((usuarios) => usuarios.filter((item) => item.papel === 'administradora' && item.status === 'ativo')),
        this.repositorio.buscarUsuarioPorId(pagamento.usuarioId),
      ])
      if (!administradoras.length || !usuario) return
      // Toda administradora ativa recebe o aviso: quem cuida do Comercial precisa saber que há Pix para conferir.
      await Promise.all(administradoras.map((administradora) => enviador.enviar({
        para: administradora.email,
        tipo: 'pagamento-informado',
        pagamento: { nome: usuario.nome, email: usuario.email, valorCentavos: pagamento.valorCentavos },
      })))
    } catch (erro) {
      console.warn({ operacao: 'pix-informado', situacao: 'aviso-falhou', mensagem: erro instanceof Error ? erro.message : 'erro desconhecido' }, 'Pagamento informado, mas o aviso à administradora falhou.')
    }
  }

  // Cancelar não derruba nada: o acesso vale até o fim do período pago e o site continua no ar.
  async cancelar(usuarioId: string, agora = this.agora()) {
    const assinatura = await this.repositorio.buscarAssinatura(usuarioId)
    if (!assinatura || assinatura.status === 'cancelada') throw new ErroAssinatura('SEM_ASSINATURA_PARA_CANCELAR')
    await this.repositorio.salvarAssinatura({
      ...assinatura,
      status: 'cancelada',
      proximoVencimento: assinatura.status === 'pendente' ? undefined : assinatura.proximoVencimento,
      atualizadaEm: agora.toISOString(),
    })
  }

  // ---- Área "Comercial" da administradora ----

  async visaoGeral(agora = this.agora()) {
    const [assinaturas, pagamentos, contagem, periodos, suspensoes] = await Promise.all([
      this.repositorio.listarAssinaturas(),
      this.repositorio.listarPagamentos(),
      this.repositorio.contarSitesPorUsuario(),
      this.repositorio.listarPeriodosGratuitos(),
      this.repositorio.listarSuspensoesAdministrativas(),
    ])
    const inicioDoMes = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1))
    const ativas = assinaturas.filter((assinatura) => situacaoDaAssinatura(assinatura, agora) === 'ativa')
    return {
      // Mês e vencimentos em UTC.
      mes: inicioDoMes.toISOString().slice(0, 7),
      receitaDoMesCentavos: pagamentos
        .filter((pagamento) => pagamento.status === 'pago' && pagamento.pagoEm && new Date(pagamento.pagoEm) >= inicioDoMes)
        .reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0),
      receitaRecorrenteCentavos: ativas.reduce((soma, assinatura) => soma + valorMensal(assinatura.valorCentavos, assinatura.periodicidade), 0),
      assinaturasAtivas: ativas.length,
      pagamentosPendentes: pagamentos.filter((pagamento) => pagamento.status === 'informado' || pagamento.status === 'pendente').length,
      assinaturasVencidas: assinaturas.filter((assinatura) => situacaoDaAssinatura(assinatura, agora) === 'vencida').length,
      sitesPublicados: Object.values(contagem).reduce((soma: number, item: ContagemDeSites) => soma + item.publicados, 0),
      trialsAtivos: periodos.filter((periodo) => new Date(periodo.venceEm) > agora).length,
      trialsVencendoEm7Dias: periodos.filter((periodo) => {
        const dias = diasRestantesDoPeriodo(periodo, agora)
        return new Date(periodo.venceEm) > agora && dias <= 7
      }).length,
      contasSuspensas: suspensoes.filter((suspensao) => !suspensao.reativadaEm).length,
    }
  }

  async listarPagamentosComerciais() {
    const [pagamentos, usuarios, planos] = await Promise.all([
      this.repositorio.listarPagamentos(), this.repositorio.listarUsuarios(), this.repositorio.listarPlanos(),
    ])
    const porUsuario = new Map(usuarios.map(u => [u.id, u]))
    return pagamentos.map(pagamento => {
      const usuario = porUsuario.get(pagamento.usuarioId)
      return { ...pagamento, planoNome: planos.find(p => p.id === pagamento.planoId)?.nome,
        cliente: { id: pagamento.usuarioId, nome: usuario?.nome ?? 'Conta indisponível', email: usuario?.email ?? '', papel: usuario?.papel, status: usuario?.status } }
    })
  }

  async listarClientes(agora = this.agora()) {
    const [usuarios, assinaturas, cortesias, pagamentos, planos, contagem, periodos, suspensoes, acessos] = await Promise.all([
      this.repositorio.listarUsuarios(),
      this.repositorio.listarAssinaturas(),
      this.repositorio.listarCortesias(),
      this.repositorio.listarPagamentos(),
      this.repositorio.listarPlanos(),
      this.repositorio.contarSitesPorUsuario(),
      this.repositorio.listarPeriodosGratuitos(),
      this.repositorio.listarSuspensoesAdministrativas(),
      this.repositorio.ultimosAcessos(),
    ])
    return usuarios.filter((usuario) => usuario.papel !== 'administradora').map((usuario) => {
      const assinatura = assinaturas.find((item) => item.usuarioId === usuario.id)
      const historico = cortesias.filter((item) => item.usuarioId === usuario.id)
      const cortesiaAtiva = historico.find((item) => !item.revogadaEm)
      const periodo = periodos.find((item) => item.usuarioId === usuario.id)
      const suspensao = suspensoes.find((item) => item.usuarioId === usuario.id)
      const acesso = calcularAcesso(usuario.papel, assinatura, cortesiaAtiva, periodo, agora)
      const contratada = assinatura && assinatura.status !== 'pendente' && assinatura.proximoVencimento ? assinatura : undefined
      return {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        statusDaConta: usuario.status,
        criadoEm: usuario.criadoEm,
        ultimoAcessoEm: acessos[usuario.id] ?? null,
        cortesiasConcedidas: historico.length,
        pagamentosPendentes: pagamentos.filter((pagamento) => pagamento.usuarioId === usuario.id && (pagamento.status === 'pendente' || pagamento.status === 'informado')).length,
        plano: { id: contratada?.planoId ?? 'gratuito', nome: planos.find((plano) => plano.id === (contratada?.planoId ?? 'gratuito'))?.nome ?? 'Gratuito' },
        situacao: situacaoDaAssinatura(assinatura, agora),
        proximoVencimento: contratada?.proximoVencimento,
        valorCentavos: contratada?.valorCentavos ?? 0,
        acesso,
        sitesTotal: contagem[usuario.id]?.total ?? 0,
        sitesPublicados: contagem[usuario.id]?.publicados ?? 0,
        pagamentos: pagamentos.filter((pagamento) => pagamento.usuarioId === usuario.id).map((pagamento) => ({
          ...pagamento,
          planoNome: planos.find((plano) => plano.id === pagamento.planoId)?.nome,
        })),
        // Histórico de cortesias: quem concedeu/revogou e por quê. Sem concedidaPor = cortesia de transição.
        cortesias: historico,
        periodoGratuito: resumoDoPeriodo(periodo, agora),
        suspenso: Boolean(suspensao && !suspensao.reativadaEm),
        demonstracaoComercial: cortesiaAtiva?.tipo === 'demonstracao_comercial',
      }
    })
  }

  async concederCortesia(administradora: { id: string }, usuarioId: string, justificativa: string, limiteSitesPublicados = 1, tipo: TipoDeCortesia = 'cortesia') {
    const motivo = justificativa.trim()
    if (motivo.length < 5 || motivo.length > 300) throw new ErroAssinatura('JUSTIFICATIVA_INVALIDA')
    if (!Number.isInteger(limiteSitesPublicados) || limiteSitesPublicados < 1 || limiteSitesPublicados > LIMITE_MAXIMO_DE_SITES_PUBLICADOS) {
      throw new ErroAssinatura('LIMITE_INVALIDO')
    }
    const alvo = await this.contaComum(usuarioId)
    const cortesia: Cortesia = {
      id: randomUUID(), tipo, usuarioId: alvo.id, limiteSitesPublicados, justificativa: motivo,
      concedidaPor: administradora.id, concedidaEm: this.agora().toISOString(),
    }
    try {
      await this.repositorio.salvarCortesia(cortesia)
    } catch (erro: any) {
      if (erro.message === 'CORTESIA_JA_ATIVA') throw new ErroAssinatura('CORTESIA_JA_ATIVA')
      throw erro
    }
    await this.auditar(administradora.id, tipo === 'demonstracao_comercial' ? 'demonstracao_concedida' : 'cortesia_concedida', alvo.id, { limiteSitesPublicados, justificativa: motivo })
    return cortesia
  }

  // Demonstração comercial: a conta usa tudo (até o limite máximo de sites) sem pagar, até a compra ser confirmada.
  // É uma cortesia com tipo próprio, então herda as regras de acesso, revogação e auditoria que já existem.
  concederDemonstracaoComercial(administradora: { id: string }, usuarioId: string, justificativa: string) {
    return this.concederCortesia(administradora, usuarioId, justificativa, LIMITE_MAXIMO_DE_SITES_PUBLICADOS, 'demonstracao_comercial')
  }

  // Confirma a compra de quem estava em demonstração: abre a cobrança do plano, registra o Pix conferido pela
  // administração (a mesma confirmação manual de sempre) e encerra a demonstração. O próximo pagamento fica
  // no próximoVencimento da assinatura, calculado pelo período do plano.
  async confirmarCompraDaDemonstracao(administradora: { id: string }, usuarioId: string, planoId: string, referenciaBancaria: string, agora = this.agora()) {
    const alvo = await this.contaComum(usuarioId)
    const ativa = await this.repositorio.buscarCortesiaAtiva(alvo.id)
    if (!ativa || ativa.tipo !== 'demonstracao_comercial') throw new ErroAssinatura('DEMONSTRACAO_NAO_ENCONTRADA')
    const { pagamento } = await this.solicitarPagamento(alvo.id, planoId, true, agora)
    await this.informarPagamento(alvo.id, pagamento.id, alvo.nome, agora)
    const confirmado = await this.confirmarPagamento(administradora, pagamento.id, referenciaBancaria, agora)
    const encerrada: Cortesia = { ...ativa, revogadaEm: agora.toISOString(), revogadaPor: administradora.id, justificativaRevogacao: 'Compra confirmada: a conta passou de demonstração comercial para assinatura.' }
    await this.repositorio.salvarCortesia(encerrada)
    await this.auditar(administradora.id, 'compra_confirmada', alvo.id, { planoId, pagamentoId: pagamento.id })
    return { pagamento: confirmado, assinatura: await this.minhaAssinatura(alvo.id, agora) }
  }

  // Revogar não despublica: o site continua no ar, mas a conta não republica sem outra autorização.
  async revogarCortesia(administradora: { id: string }, usuarioId: string, justificativa: string) {
    const motivo = justificativa.trim()
    if (motivo.length < 5 || motivo.length > 300) throw new ErroAssinatura('JUSTIFICATIVA_INVALIDA')
    const alvo = await this.contaComum(usuarioId)
    const ativa = await this.repositorio.buscarCortesiaAtiva(alvo.id)
    if (!ativa) throw new ErroAssinatura('CORTESIA_NAO_ENCONTRADA')
    const revogada: Cortesia = { ...ativa, revogadaEm: this.agora().toISOString(), revogadaPor: administradora.id, justificativaRevogacao: motivo }
    await this.repositorio.salvarCortesia(revogada)
    await this.auditar(administradora.id, 'cortesia_revogada', alvo.id, { justificativa: motivo })
    return revogada
  }

  listarPlanos() {
    return this.repositorio.listarPlanos()
  }

  buscarComunicacoes(){return carregarRegras(this.repositorio)}
  async atualizarComunicacoes(administradora:{id:string},dados:RegraComunicacaoComercial[]){
    const esperados=regrasPadrao().map(r=>r.evento)
    if(dados.length!==esperados.length||new Set(dados.map(r=>r.evento)).size!==esperados.length||dados.some(r=>!esperados.includes(r.evento) ||
      !r.assunto.trim() || r.assunto.length>120 || /[\r\n]/.test(r.assunto) || !r.mensagem.trim() || r.mensagem.length>1500 ||
      r.dias.some(d=>!Number.isInteger(d)||d<1||d>30) || new Set(r.dias).size!==r.dias.length ||
      (['trial-vencendo','assinatura-vencendo','assinatura-vencida'].includes(r.evento)&& (r.email||r.painel)&&!r.dias.length) ||
      [...(r.assunto+' '+r.mensagem).matchAll(/\{\{(\w+)\}\}/g)].some(m=>!(variaveisComerciais as readonly string[]).includes(m[1]))))
      throw new ErroAssinatura('COMUNICACAO_INVALIDA')
    const anterior=await this.buscarComunicacoes()
    const regras=esperados.map(evento=>{const r=dados.find(x=>x.evento===evento)!;return {...r,assunto:r.assunto.trim(),mensagem:r.mensagem.trim(),dias:[...r.dias].sort((a,b)=>a-b)}})
    await this.repositorio.salvarComunicacoes(regras)
    await this.auditar(administradora.id,'comunicacao_alterada','regua',{antes:anterior,depois:regras})
    return regras
  }

  listarCupons() { return this.repositorio.listarCupons() }

  async atualizarCupom(administradora: { id: string }, dados: CupomComercial) {
    const codigo=dados.codigo.trim().toUpperCase()
    if(!/^[A-Z0-9_-]{3,32}$/.test(codigo) || !Number.isInteger(dados.valor) || dados.valor<1 ||
      (dados.tipo==='percentual' ? dados.valor>99 : dados.valor>10000000) ||
      (dados.inicio && !Number.isFinite(Date.parse(dados.inicio))) ||
      (dados.fim && !Number.isFinite(Date.parse(dados.fim))) ||
      (dados.inicio && dados.fim && Date.parse(dados.inicio)>=Date.parse(dados.fim)) ||
      (dados.planoId && !(await this.repositorio.buscarPlano(dados.planoId))?.valorCentavos))
      throw new ErroAssinatura('CUPOM_INVALIDO')
    const cupom={...dados,codigo,inicio:dados.inicio?new Date(dados.inicio).toISOString():'',fim:dados.fim?new Date(dados.fim).toISOString():''}
    const anterior=await this.repositorio.buscarCupom(codigo)
    await this.repositorio.salvarCupom(cupom)
    await this.auditar(administradora.id,'cupom_alterado',codigo,{antes:anterior??{},depois:cupom})
    return cupom
  }

  private async calcularCupom(usuarioId:string, plano:Plano, codigo:string, agora:Date) {
    const cupom=await this.repositorio.buscarCupom(codigo.trim().toUpperCase())
    if(!cupom?.ativo || (cupom.planoId && cupom.planoId!==plano.id) ||
      (cupom.inicio && Date.parse(cupom.inicio)>agora.getTime()) ||
      (cupom.fim && Date.parse(cupom.fim)<=agora.getTime()) ||
      (cupom.primeiraCompra && (await this.repositorio.listarPagamentos(usuarioId)).some(p=>p.status==='pago'||p.status==='estornado')))
      throw new ErroAssinatura('CUPOM_INVALIDO')
    const descontoCentavos=cupom.tipo==='percentual'?Math.round(plano.valorCentavos*cupom.valor/100):cupom.valor
    const totalCentavos=plano.valorCentavos-descontoCentavos
    if(descontoCentavos<=0 || totalCentavos<1) throw new ErroAssinatura('CUPOM_INVALIDO')
    return {cupomCodigo:cupom.codigo,descontoCentavos,totalCentavos,valorOriginalCentavos:plano.valorCentavos,primeiraCompra:cupom.primeiraCompra}
  }

  async simularCupom(usuarioId:string, planoId:string, codigo:string) {
    const usuario=await this.repositorio.buscarUsuarioPorId(usuarioId)
    if(!usuario || usuario.papel==='administradora' || usuario.status!=='ativo') throw new ErroAssinatura('CONTA_NAO_PERMITIDA')
    const plano=await this.repositorio.buscarPlano(planoId)
    if(!plano?.disponivel || plano.valorCentavos<=0) throw new ErroAssinatura('PLANO_INDISPONIVEL')
    if((await this.repositorio.listarPagamentos(usuarioId)).some(p=>p.status==='pendente'||p.status==='informado')) throw new ErroAssinatura('SOLICITACAO_ABERTA')
    return this.calcularCupom(usuarioId,plano,codigo,this.agora())
  }

  buscarCampanha() { return this.repositorio.buscarCampanhaComercial() }

  async campanhaVisivel(local: 'planos' | 'conta') {
    const campanha = await this.buscarCampanha()
    const agora = this.agora().getTime()
    if (!campanha?.ativa || !(local === 'planos' ? campanha.exibirPlanos : campanha.exibirConta) ||
        (campanha.inicio && Date.parse(campanha.inicio) > agora) ||
        (campanha.fim && Date.parse(campanha.fim) <= agora)) return null
    return { titulo: campanha.titulo, mensagem: campanha.mensagem, cor: campanha.cor }
  }

  async atualizarCampanha(administradora: { id: string }, dados: CampanhaComercial) {
    const titulo = dados.titulo.trim(), mensagem = dados.mensagem.trim()
    if (titulo.length > 100 || mensagem.length > 500 || (dados.ativa && (!titulo || !mensagem || !(dados.exibirPlanos || dados.exibirConta))) ||
      !/^#[0-9a-f]{6}$/i.test(dados.cor) ||
      (dados.inicio && !Number.isFinite(Date.parse(dados.inicio))) ||
      (dados.fim && !Number.isFinite(Date.parse(dados.fim))) ||
      (dados.inicio && dados.fim && Date.parse(dados.inicio) >= Date.parse(dados.fim))) {
      throw new ErroAssinatura('CAMPANHA_INVALIDA')
    }
    const anterior = await this.buscarCampanha()
    const campanha = { ...dados, titulo, mensagem, inicio: dados.inicio ? new Date(dados.inicio).toISOString() : '', fim: dados.fim ? new Date(dados.fim).toISOString() : '' }
    await this.repositorio.salvarCampanhaComercial(campanha)
    await this.auditar(administradora.id, 'campanha_alterada', 'vitrine', { antes: anterior ?? {}, depois: campanha })
    return campanha
  }

  buscarConfiguracaoPix() { return this.repositorio.buscarConfiguracaoPix() }

  async atualizarConfiguracaoPix(administradora: { id: string }, dados: { chave?: unknown; nomeRecebedor?: unknown; cidade?: unknown; qrCode?: unknown }) {
    const chave = typeof dados.chave === 'string' ? dados.chave.trim() : ''
    const nomeRecebedor = typeof dados.nomeRecebedor === 'string' ? dados.nomeRecebedor.trim() : ''
    const cidadeBruta = typeof dados.cidade === 'string' ? dados.cidade.trim() : ''
    const qrCode = typeof dados.qrCode === 'string' ? dados.qrCode.trim() : ''
    // QR com imagem própria é opcional: o padrão é gerado por cobrança a partir da chave.
    const qrValido = qrCode === '' || /^https:\/\//i.test(qrCode) || /^data:image\/(png|jpe?g|webp);base64,/i.test(qrCode)
    if (chave.length < 3 || chave.length > 200 || nomeRecebedor.length < 2 || nomeRecebedor.length > 120 || cidadeBruta.length < 2 || cidadeBruta.length > 60 || !qrValido || qrCode.length > 1_500_000) {
      throw new ErroAssinatura('PIX_INVALIDO')
    }
    let cidade: string
    try {
      cidade = normalizarCidade(cidadeBruta)
    } catch {
      throw new ErroAssinatura('PIX_INVALIDO')
    }
    const configuracao = { chave, nomeRecebedor, cidade, qrCode, atualizadoEm: this.agora().toISOString() }
    await this.repositorio.salvarConfiguracaoPix(configuracao)
    await this.auditar(administradora.id, 'pix_alterado', 'pix_manual', { chaveMascarada: mascararChavePix(chave), nomeRecebedor, cidade })
    return configuracao
  }

  // O histórico mostra QUEM fez cada ajuste: cada evento ganha o nome e o e-mail da administradora, e o nome de quem foi o alvo
  // (quando o alvo é uma conta). A administradora é identificada pelo id gravado no momento da ação.
  async enriquecerAuditoria(eventos: EventoDeAuditoriaComercial[]) {
    const porId = new Map((await this.repositorio.listarUsuarios()).map((usuario) => [usuario.id, usuario]))
    return eventos.map((evento) => {
      const autora = porId.get(evento.administradoraId)
      const alvo = porId.get(evento.alvo)
      return {
        ...evento,
        administradora: autora ? { id: autora.id, nome: autora.nome, email: autora.email } : null,
        alvoNome: alvo?.nome,
        alvoEmail: alvo?.email,
      }
    })
  }

  async listarAuditoria() { return this.enriquecerAuditoria(await this.repositorio.listarAuditoriaComercial()) }

  // A administradora confere o Pix no banco e REGISTRA A REFERÊNCIA BANCÁRIA junto da confirmação.
  // A mesma referência não aprova duas cobranças; a confirmação + extensão continuam atômicas (FOR UPDATE).
  async confirmarPagamento(administradora: { id: string }, pagamentoId: string, referenciaBancaria: string, agora = this.agora()) {
    if (!ID_UUID.test(pagamentoId)) throw new ErroAssinatura('PAGAMENTO_NAO_ENCONTRADO')
    const referencia = typeof referenciaBancaria === 'string' ? referenciaBancaria.trim() : ''
    if (referencia.length < 3 || referencia.length > 120) throw new ErroAssinatura('REFERENCIA_BANCARIA_INVALIDA')
    const pagamento = await this.repositorio.buscarPagamento(pagamentoId)
    if (!pagamento) throw new ErroAssinatura('PAGAMENTO_NAO_ENCONTRADO')
    const assinatura = await this.repositorio.buscarAssinatura(pagamento.usuarioId)
    if (!assinatura) throw new ErroAssinatura('PAGAMENTO_NAO_ENCONTRADO')
    const diasDeAcesso = diasDeAcessoDoPlano(pagamento.planoPeriodicidade??assinatura.periodicidade)
    const resultado = await this.repositorio.confirmarPagamentoManual(
      pagamentoId,
      administradora.id,
      agora.toISOString(),
      diasDeAcesso,
      referencia,
    )
    if (resultado === 'duplicado') throw new ErroAssinatura('PAGAMENTO_JA_CONFIRMADO')
    if (resultado === 'nao_informado') throw new ErroAssinatura('PAGAMENTO_NAO_INFORMADO')
    if (resultado === 'referencia_em_uso') throw new ErroAssinatura('REFERENCIA_BANCARIA_EM_USO')
    await this.auditar(administradora.id, 'pagamento_confirmado', pagamentoId, {
      usuarioId: pagamento.usuarioId,
      valorCentavos: pagamento.valorCentavos,
      periodicidade: pagamento.planoPeriodicidade??assinatura.periodicidade,
      diasDeAcesso,
      referenciaBancaria: referencia,
    })
    // A conta fica sabendo da ativação; o site suspenso por vencimento volta ao ar sozinho (portaria por data).
    void this.avisarContaDeConfirmacao(pagamento.usuarioId,pagamento.valorCentavos)
    return this.repositorio.buscarPagamento(pagamentoId)
  }

  private async avisarContaDeConfirmacao(usuarioId: string,valorCentavos:number) {
    try {
      const enviador = this.opcoes.enviadorEmail
      if (!enviador?.estaConfigurado()) return
      const [usuario, assinatura] = await Promise.all([
        this.repositorio.buscarUsuarioPorId(usuarioId),
        this.repositorio.buscarAssinatura(usuarioId),
      ])
      if (!usuario || usuario.status!=='ativo') return
      const regra=(await this.buscarComunicacoes()).find(r=>r.evento==='pagamento-confirmado')!
      if(!regra.email)return
      await enviador.enviar({ para: usuario.email, tipo: 'pagamento-confirmado', vencimento: assinatura?.proximoVencimento, personalizado:mensagemComercial(regra,usuario,{valor:valorComercial(valorCentavos),vencimento:dataComercial(assinatura?.proximoVencimento),plano:assinatura?(await this.repositorio.buscarPlano(assinatura.planoId))?.nome:undefined}) })
    } catch (erro) {
      console.warn({ operacao: 'pix-confirmado', situacao: 'aviso-falhou', mensagem: erro instanceof Error ? erro.message : 'erro desconhecido' }, 'Pagamento confirmado, mas o aviso à conta falhou.')
    }
  }

  private async avisarContaDeRecusa(usuarioId: string, motivo: string) {
    try {
      const enviador = this.opcoes.enviadorEmail
      if (!enviador?.estaConfigurado()) return
      const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
      if (!usuario) return
      await enviador.enviar({ para: usuario.email, tipo: 'pagamento-recusado', motivo })
    } catch (erro) {
      console.warn({ operacao: 'pix-recusado', situacao: 'aviso-falhou', mensagem: erro instanceof Error ? erro.message : 'erro desconhecido' }, 'Pagamento recusado, mas o aviso à conta falhou.')
    }
  }

  // Conta com suspensão administrativa em vigor: não pode publicar (o site já está fora do ar para visitantes).
  async contaSuspensa(usuarioId: string) {
    const suspensao = await this.repositorio.buscarSuspensaoAdministrativa(usuarioId)
    return Boolean(suspensao && !suspensao.reativadaEm)
  }

  async recusarPagamento(administradora: { id: string }, pagamentoId: string, justificativa: string) {
    const motivo = justificativa.trim()
    if (motivo.length < 5 || motivo.length > 300) throw new ErroAssinatura('JUSTIFICATIVA_INVALIDA')
    const pagamento = ID_UUID.test(pagamentoId) ? await this.repositorio.buscarPagamento(pagamentoId) : undefined
    if (!pagamento) throw new ErroAssinatura('PAGAMENTO_NAO_ENCONTRADO')
    const mudou = await this.repositorio.encerrarPagamento(pagamentoId, this.agora().toISOString())
    if (!mudou) throw new ErroAssinatura('PAGAMENTO_NAO_PENDENTE')
    await this.auditar(administradora.id, 'pagamento_recusado', pagamentoId, { usuarioId: pagamento.usuarioId, justificativa: motivo })
    void this.avisarContaDeRecusa(pagamento.usuarioId, motivo)
    return this.repositorio.buscarPagamento(pagamentoId)
  }

  async criarPlanoPersonalizado(administradora:{id:string},origemId:string,nomeBruto:string) {
    const origem=await this.repositorio.buscarPlano(origemId)
    const nome=nomeBruto.trim()
    if(!origem || origem.valorCentavos<=0 || nome.length<2 || nome.length>60) throw new ErroAssinatura('PLANO_INVALIDO','Selecione um plano pago e um nome de 2 a 60 caracteres.')
    const novo:Plano={...origem,id:'combo-'+randomUUID().replaceAll('-','').slice(0,23),nome,disponivel:false,vitrine:undefined,atualizadoEm:this.agora().toISOString()}
    if(!(await this.repositorio.criarPlano(novo))) throw new ErroAssinatura('PLANO_INVALIDO','Não foi possível criar este plano.')
    await this.auditar(administradora.id,'plano_criado',novo.id,{nome,origemId,depois:novo})
    return novo
  }

  // Assinaturas existentes guardam a própria cópia do valor: mudar o plano vale só para novas contratações.
  async atualizarPlano(administradora: { id: string }, id: string, dados: DadosDoPlano): Promise<Plano> {
    const atual = await this.repositorio.buscarPlano(id)
    if (!atual) throw new ErroAssinatura('PLANO_NAO_ENCONTRADO')
    const nome = typeof dados.nome === 'string' ? dados.nome.trim() : atual.nome
    const descricao = typeof dados.descricao === 'string' ? dados.descricao.trim() : atual.descricao
    const valorCentavos = dados.valorCentavos === undefined ? atual.valorCentavos : dados.valorCentavos
    const periodicidade = dados.periodicidade === undefined ? atual.periodicidade : dados.periodicidade
    const limite = dados.limiteSitesPublicados === undefined ? atual.limiteSitesPublicados : dados.limiteSitesPublicados
    const valorCriacao = dados.valorCriacaoCentavos === undefined ? atual.valorCriacaoCentavos : dados.valorCriacaoCentavos
    const limiteManutencao = dados.limiteManutencao === undefined ? atual.limiteManutencao : dados.limiteManutencao
    const servicos = dados.servicosInclusos === undefined ? atual.servicosInclusos : dados.servicosInclusos
    const designDisponivel = dados.designDisponivel === undefined ? atual.designDisponivel : dados.designDisponivel
    const cardapioDisponivel = dados.cardapioDisponivel === undefined ? atual.cardapioDisponivel : dados.cardapioDisponivel
    const whatsappDisponivel = dados.whatsappDisponivel === undefined ? atual.whatsappDisponivel : dados.whatsappDisponivel
    const gamificacaoDisponivel = dados.gamificacaoDisponivel === undefined ? atual.gamificacaoDisponivel : dados.gamificacaoDisponivel
    const cena3dDisponivel = dados.cena3dDisponivel === undefined ? atual.cena3dDisponivel : dados.cena3dDisponivel
    const efeitosDisponiveis = dados.efeitosDisponiveis === undefined ? atual.efeitosDisponiveis : dados.efeitosDisponiveis
    const limiteGeracoesIA = dados.limiteGeracoesIA === undefined ? atual.limiteGeracoesIA ?? 0 : dados.limiteGeracoesIA
    if (typeof limiteGeracoesIA !== "number" || !Number.isInteger(limiteGeracoesIA) || limiteGeracoesIA < 0 || limiteGeracoesIA > 100 || (id === "gratuito" && limiteGeracoesIA > 0)) throw new ErroAssinatura("PLANO_INVALIDO", "Cota de IA inválida (0 a 100; gratuito = 0).")
    if ((gamificacaoDisponivel !== undefined && typeof gamificacaoDisponivel !== 'boolean') || (cena3dDisponivel !== undefined && typeof cena3dDisponivel !== 'boolean') || (efeitosDisponiveis !== undefined && typeof efeitosDisponiveis !== 'boolean')) throw new ErroAssinatura('PLANO_INVALIDO', 'Permissão de recurso inválida.')
    if (cardapioDisponivel !== undefined && typeof cardapioDisponivel !== 'boolean') throw new ErroAssinatura('PLANO_INVALIDO', 'Permissão de cardápio inválida.')
    if (whatsappDisponivel !== undefined && typeof whatsappDisponivel !== 'boolean') throw new ErroAssinatura('PLANO_INVALIDO', 'Permissão de WhatsApp inválida.')
    const disponivel = dados.disponivel === undefined ? atual.disponivel : dados.disponivel
    if (nome.length < 2 || nome.length > 60 || descricao.length > 300) throw new ErroAssinatura('PLANO_INVALIDO', 'Nome (2 a 60 caracteres) ou descrição (até 300) inválidos.')
    if (typeof valorCentavos !== 'number' || !Number.isInteger(valorCentavos) || valorCentavos < 0 || valorCentavos > 10_000_000) {
      throw new ErroAssinatura('PLANO_INVALIDO', 'O valor deve ser um número inteiro de centavos.')
    }
    if (periodicidade !== 'mensal' && periodicidade !== 'anual') throw new ErroAssinatura('PLANO_INVALIDO', 'Periodicidade deve ser mensal ou anual.')
    if (typeof limite !== 'number' || !Number.isInteger(limite) || limite < 0 || limite > LIMITE_MAXIMO_DE_SITES_PUBLICADOS) {
      throw new ErroAssinatura('PLANO_INVALIDO', `O limite de sites publicados vai de 0 a ${LIMITE_MAXIMO_DE_SITES_PUBLICADOS}.`)
    }
    if (typeof valorCriacao !== 'number' || !Number.isInteger(valorCriacao) || valorCriacao < 0 || valorCriacao > 10_000_000) {
      throw new ErroAssinatura('PLANO_INVALIDO', 'O valor de criação inicial deve ser um número inteiro de centavos.')
    }
    if (typeof limiteManutencao !== 'number' || !Number.isInteger(limiteManutencao) || limiteManutencao < 0 || limiteManutencao > LIMITE_MAXIMO_DE_MANUTENCAO) {
      throw new ErroAssinatura('PLANO_INVALIDO', `O limite de manutenção vai de 0 a ${LIMITE_MAXIMO_DE_MANUTENCAO}.`)
    }
    if (!Array.isArray(servicos) || servicos.length > 8 || servicos.some((item) => typeof item !== 'string' || item.trim().length < 2 || item.trim().length > 60)) {
      throw new ErroAssinatura('PLANO_INVALIDO', 'Serviços inclusos: até 8 itens de 2 a 60 caracteres.')
    }
    if (designDisponivel !== undefined && typeof designDisponivel !== 'boolean') throw new ErroAssinatura('PLANO_INVALIDO', 'Permissão de design deve ser verdadeira ou falsa.')
    if (id === 'gratuito' && designDisponivel === true) throw new ErroAssinatura('PLANO_INVALIDO', 'O plano Gratuito não inclui design.')
    if (typeof disponivel !== 'boolean') throw new ErroAssinatura('PLANO_INVALIDO', 'Disponibilidade deve ser verdadeiro ou falso.')
    if (id === 'gratuito' && valorCentavos !== 0) throw new ErroAssinatura('PLANO_INVALIDO', 'O plano Gratuito não pode ter valor.')
    if (id === 'gratuito' && (valorCriacao !== 0 || limiteManutencao !== 0)) throw new ErroAssinatura('PLANO_INVALIDO', 'O plano Gratuito não tem criação inicial nem manutenção.')

    let visual=atual.vitrine
    if(dados.vitrine!==undefined){
      const v=dados.vitrine as Partial<NonNullable<Plano['vitrine']>>
      if(!v || typeof v!=='object' || typeof v.ordem!=='number' || !Number.isInteger(v.ordem) || v.ordem<0 || v.ordem>1000 || typeof v.destaque!=='string' || v.destaque.length>40 || typeof v.cor!=='string' || !/^#[0-9a-f]{6}$/i.test(v.cor) || typeof v.textoBotao!=='string' || v.textoBotao.trim().length<2 || v.textoBotao.length>40) throw new ErroAssinatura('PLANO_INVALIDO','Configuração de vitrine inválida.')
      visual={ordem:v.ordem,destaque:v.destaque.trim(),cor:v.cor,textoBotao:v.textoBotao.trim()}
    }
    const servicosInclusos = servicos.map((item) => (item as string).trim())
    const novo: Plano = { ...atual, vitrine:visual, nome, descricao, valorCentavos, periodicidade, limiteSitesPublicados: limite, valorCriacaoCentavos: valorCriacao, limiteManutencao, servicosInclusos, designDisponivel, cardapioDisponivel, whatsappDisponivel, gamificacaoDisponivel, cena3dDisponivel, efeitosDisponiveis, limiteGeracoesIA, disponivel, atualizadoEm: this.agora().toISOString() }
    await this.repositorio.salvarPlano(novo)
    await this.auditar(administradora.id, 'plano_alterado', id, {
      antes: { nome: atual.nome, descricao: atual.descricao, valorCentavos: atual.valorCentavos, limiteSitesPublicados: atual.limiteSitesPublicados, disponivel: atual.disponivel, periodicidade: atual.periodicidade, valorCriacaoCentavos: atual.valorCriacaoCentavos, limiteManutencao: atual.limiteManutencao, servicosInclusos: atual.servicosInclusos, designDisponivel: atual.designDisponivel, cardapioDisponivel: atual.cardapioDisponivel, whatsappDisponivel: atual.whatsappDisponivel, gamificacaoDisponivel: atual.gamificacaoDisponivel, cena3dDisponivel: atual.cena3dDisponivel, efeitosDisponiveis: atual.efeitosDisponiveis, limiteGeracoesIA: atual.limiteGeracoesIA ?? 0, vitrine:atual.vitrine },
      depois: { nome, descricao, valorCentavos, limiteSitesPublicados: limite, disponivel, periodicidade, valorCriacaoCentavos: valorCriacao, limiteManutencao, servicosInclusos, designDisponivel, cardapioDisponivel, whatsappDisponivel, gamificacaoDisponivel, cena3dDisponivel, efeitosDisponiveis, limiteGeracoesIA, vitrine:visual },
    })
    return novo
  }

  private async contaComum(usuarioId: string): Promise<Usuario> {
    const usuario = ID_UUID.test(usuarioId) ? await this.repositorio.buscarUsuarioPorId(usuarioId) : undefined
    if (!usuario) throw new ErroAssinatura('CONTA_NAO_ENCONTRADA')
    if (usuario.papel === 'administradora') throw new ErroAssinatura('CONTA_NAO_PERMITIDA')
    return usuario
  }

  private auditar(administradoraId: string, acao: EventoDeAuditoriaComercial['acao'], alvo: string, detalhes: Record<string, unknown>) {
    return this.repositorio.registrarAuditoriaComercial({ id: randomUUID(), administradoraId, acao, alvo, detalhes, criadaEm: this.agora().toISOString() })
  }
}

function mascararChavePix(chave: string) {
  if (chave.length <= 6) return '***'
  return `${chave.slice(0, 3)}***${chave.slice(-3)}`
}
