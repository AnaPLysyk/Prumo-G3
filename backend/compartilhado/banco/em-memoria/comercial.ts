import type { Assinatura, ConfiguracaoPix, CampanhaComercial, CupomComercial, RegraComunicacaoComercial, ConfiguracaoInfraestrutura, Cortesia, EventoDeAuditoriaComercial, Pagamento, Plano, StatusDoPagamento, PeriodoGratuito, SuspensaoAdministrativa } from '../../contratos.js'
import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { copiar } from '../apoio-do-repositorio.js'
import type { EstadoEmMemoria } from './estado.js'

// Comercial: planos, assinaturas, pagamentos, cupons, cortesias e suspensões de contas.
export function comercialEmMemoria(armazem: EstadoEmMemoria, repo: RepositorioPlataforma) {
  return {
  async listarPlanos() {
      return [...armazem.planos.values()].map(copiar)
    },
  
  async buscarPlano(id: string) {
      const plano = armazem.planos.get(id)
      return plano ? copiar(plano) : undefined
    },
  
  async salvarPlano(plano: Plano) {
      armazem.planos.set(plano.id, copiar(plano))
    },
  
  async criarPlano(plano: Plano) {
      if(armazem.planos.has(plano.id))return false
      armazem.planos.set(plano.id,copiar(plano));return true
    },
  
  async contarGeracoesIA(chave: string) { return armazem.cotasIA.get(chave) ?? 0 },
  
  async reservarGeracaoIA(cotas: {chave:string; limite:number}[]) {
      if (cotas.some(c => (armazem.cotasIA.get(c.chave) ?? 0) >= c.limite)) return false
      for (const c of cotas) armazem.cotasIA.set(c.chave,(armazem.cotasIA.get(c.chave) ?? 0)+1)
      return true
    },
  
  async buscarAssinatura(usuarioId: string) {
      const assinatura = armazem.assinaturas.get(usuarioId)
      return assinatura ? copiar(assinatura) : undefined
    },
  
  async listarAssinaturas() {
      return [...armazem.assinaturas.values()].map(copiar)
    },
  
  async salvarAssinatura(assinatura: Assinatura) {
      armazem.assinaturas.set(assinatura.usuarioId, copiar(assinatura))
    },
  
  async criarPagamento(pagamento: Pagamento) {
      armazem.pagamentos.set(pagamento.id, copiar(pagamento))
    },
  
  async criarCobranca(assinatura: Assinatura,pagamento: Pagamento,primeiraCompra: boolean) {
      const anteriores=[...armazem.pagamentos.values()].filter(p=>p.usuarioId===pagamento.usuarioId)
      if(anteriores.some(p=>p.status==='pendente'||p.status==='informado')) return 'aberta' as const
      if(primeiraCompra && anteriores.some(p=>p.status==='pago'||p.status==='estornado')) return 'cupom_invalido' as const
      const atual=armazem.assinaturas.get(assinatura.usuarioId)
      if(atual) { assinatura={...assinatura,id:atual.id}; pagamento={...pagamento,assinaturaId:atual.id} }
      if(!atual) armazem.assinaturas.set(assinatura.usuarioId,copiar(assinatura))
      armazem.pagamentos.set(pagamento.id,copiar(pagamento))
      return 'criada' as const
    },
  
  async buscarPagamento(id: string) {
      const pagamento = armazem.pagamentos.get(id)
      return pagamento ? copiar(pagamento) : undefined
    },
  
  async listarPagamentos(usuarioId?: string) {
      return [...armazem.pagamentos.values()]
        .filter((pagamento) => !usuarioId || pagamento.usuarioId === usuarioId)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
        .map(copiar)
    },
  
  async transicionarPagamento(id: string, de: StatusDoPagamento, para: StatusDoPagamento, referenciaExterna?: string, pagoEm?: string) {
      const pagamento = armazem.pagamentos.get(id)
      if (!pagamento || pagamento.status !== de) return false
      armazem.pagamentos.set(id, {
        ...pagamento,
        status: para,
        referenciaExterna: referenciaExterna ?? pagamento.referenciaExterna,
        pagoEm: pagoEm ?? pagamento.pagoEm,
      })
      return true
    },
  
  async encerrarPagamento(id: string, encerradoEm: string) {
      const pagamento = armazem.pagamentos.get(id)
      if (!pagamento || !['pendente', 'informado'].includes(pagamento.status)) return false
      armazem.pagamentos.set(id, { ...pagamento, status: 'falhou' })
      const assinatura = armazem.assinaturas.get(pagamento.usuarioId)
      const outraAberta = [...armazem.pagamentos.values()].some(p => p.assinaturaId === pagamento.assinaturaId && ['pendente', 'informado', 'pago'].includes(p.status))
      if (assinatura?.id === pagamento.assinaturaId && assinatura.status === 'pendente' && !assinatura.proximoVencimento && !outraAberta) {
        armazem.assinaturas.set(pagamento.usuarioId, { ...assinatura, status: 'cancelada', atualizadaEm: encerradoEm })
      }
      return true
    },
  
  async informarPagamento(id: string, usuarioId: string, informadoEm: string, nomePagador: string) {
      const pagamento = armazem.pagamentos.get(id)
      if (!pagamento || pagamento.usuarioId !== usuarioId || pagamento.status !== 'pendente') return false
      armazem.pagamentos.set(id, { ...pagamento, status: 'informado', informadoEm, nomePagador })
      return true
    },
  
  async registrarAceiteDaAssinatura(id: string, usuarioId: string, aceiteEm: string) {
      const pagamento = armazem.pagamentos.get(id)
      if (!pagamento || pagamento.usuarioId !== usuarioId || pagamento.status !== 'pendente') return false
      armazem.pagamentos.set(id, { ...pagamento, aceiteAssinaturaEm: pagamento.aceiteAssinaturaEm ?? aceiteEm })
      return true
    },
  
  async definirTxidSeAusente(id: string, txid: string) {
      const pagamento = armazem.pagamentos.get(id)
      if (!pagamento || pagamento.txid) return false
      armazem.pagamentos.set(id, { ...pagamento, txid })
      return true
    },
  
  async confirmarPagamentoManual(id: string, administradoraId: string, confirmadoEm: string, diasDeAcesso: number, referenciaBancaria: string) {
      const pagamento = armazem.pagamentos.get(id)
      if (!pagamento || pagamento.status === 'pago') return 'duplicado' as const
      if (pagamento.status !== 'informado') return 'nao_informado' as const
      // A mesma referência bancária não aprova duas cobranças.
      if ([...armazem.pagamentos.values()].some((item) => item.id !== id && item.referenciaBancaria === referenciaBancaria)) return 'referencia_em_uso' as const
      const assinatura = armazem.assinaturas.get(pagamento.usuarioId)
      if (!assinatura) return 'duplicado' as const
      const agora = new Date(confirmadoEm)
      const base = assinatura.proximoVencimento && new Date(assinatura.proximoVencimento) > agora
        ? new Date(assinatura.proximoVencimento)
        : agora
      base.setUTCDate(base.getUTCDate() + diasDeAcesso)
      armazem.pagamentos.set(id, { ...pagamento, status: 'pago', pagoEm: confirmadoEm, confirmadoPor: administradoraId, referenciaBancaria })
      armazem.assinaturas.set(assinatura.usuarioId, { ...assinatura, planoId:pagamento.planoId??assinatura.planoId, valorCentavos:pagamento.planoValorCentavos??assinatura.valorCentavos, periodicidade:pagamento.planoPeriodicidade??assinatura.periodicidade, limiteSitesPublicados:pagamento.planoLimiteSites??assinatura.limiteSitesPublicados, status: 'ativa', proximoVencimento: base.toISOString(), atualizadaEm: confirmadoEm })
      return 'confirmado' as const
    },
  
  async buscarComunicacoes(){return armazem.comunicacoes?copiar(armazem.comunicacoes):null},
  
  async salvarComunicacoes(regras:RegraComunicacaoComercial[]){armazem.comunicacoes=copiar(regras)},
  
  async listarCupons() { return [...armazem.cupons.values()].sort((a,b)=>a.codigo.localeCompare(b.codigo)).map(copiar) },
  
  async buscarCupom(codigo: string) { const cupom=armazem.cupons.get(codigo); return cupom ? copiar(cupom) : undefined },
  
  async salvarCupom(cupom: CupomComercial) { armazem.cupons.set(cupom.codigo,copiar(cupom)) },
  
  async buscarCampanhaComercial() { return armazem.campanhaComercial ? copiar(armazem.campanhaComercial) : null },
  
  async salvarCampanhaComercial(campanha: CampanhaComercial) { armazem.campanhaComercial = copiar(campanha) },
  
  async buscarConfiguracaoPix() { return copiar(armazem.configuracaoPix) },
  
  async salvarConfiguracaoPix(configuracao: ConfiguracaoPix) { armazem.configuracaoPix = copiar(configuracao) },
  
  async buscarConfiguracaoInfraestrutura() { return copiar(armazem.configuracaoInfraestrutura) },
  
  async salvarConfiguracaoInfraestrutura(configuracao: ConfiguracaoInfraestrutura) { armazem.configuracaoInfraestrutura = copiar(configuracao) },
  
  async buscarCortesiaAtiva(usuarioId: string) {
      const cortesia = [...armazem.cortesias.values()].find((item) => item.usuarioId === usuarioId && !item.revogadaEm)
      return cortesia ? copiar(cortesia) : undefined
    },
  
  async listarCortesias(usuarioId?: string) {
      return [...armazem.cortesias.values()]
        .filter((cortesia) => !usuarioId || cortesia.usuarioId === usuarioId)
        .sort((a, b) => b.concedidaEm.localeCompare(a.concedidaEm))
        .map(copiar)
    },
  
  async salvarCortesia(cortesia: Cortesia) {
      const ativa = [...armazem.cortesias.values()].find((item) => item.usuarioId === cortesia.usuarioId && !item.revogadaEm && item.id !== cortesia.id)
      if (!cortesia.revogadaEm && ativa) throw new Error('CORTESIA_JA_ATIVA')
      armazem.cortesias.set(cortesia.id, copiar(cortesia))
    },
  
  async registrarAuditoriaComercial(evento: EventoDeAuditoriaComercial) {
      armazem.auditoriaComercial.push(copiar(evento))
    },
  
  async listarAuditoriaComercial() { return [...armazem.auditoriaComercial].reverse().map(copiar) },
  
  async buscarPeriodoGratuito(usuarioId: string) {
      const periodo = armazem.periodosGratuitos.get(usuarioId)
      return periodo ? copiar(periodo) : undefined
    },
  
  async listarPeriodosGratuitos() { return [...armazem.periodosGratuitos.values()].map(copiar) },
  
  async iniciarPeriodoGratuito(periodo: PeriodoGratuito) {
      if (armazem.periodosGratuitos.has(periodo.usuarioId)) return false
      armazem.periodosGratuitos.set(periodo.usuarioId, copiar(periodo))
      return true
    },
  
  async registrarNotificacaoVencimento(usuarioId: string, marco: string, enviadaEm: string) {
      const chave = `${usuarioId}|${marco}`
      if (armazem.notificacoesVencimento.has(chave)) return false
      armazem.notificacoesVencimento.set(chave, enviadaEm)
      return true
    },
  
  async buscarSuspensaoAdministrativa(usuarioId: string) {
      const suspensao = armazem.suspensoes.get(usuarioId)
      return suspensao ? copiar(suspensao) : undefined
    },
  
  async listarSuspensoesAdministrativas() { return [...armazem.suspensoes.values()].map(copiar) },
  
  async salvarSuspensaoAdministrativa(suspensao: SuspensaoAdministrativa) {
      armazem.suspensoes.set(suspensao.usuarioId, copiar(suspensao))
    },
  }
}
