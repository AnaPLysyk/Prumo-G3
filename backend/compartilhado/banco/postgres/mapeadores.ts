import type { Assinatura, Cortesia, Pagamento, Plano, SuspensaoDeSite, PortfolioUsuario, MensagemContato, PeriodoGratuito, SolicitacaoServico, AutorizacaoEdicao, SuspensaoAdministrativa, Usuario } from '../../contratos.js'

// Converte as linhas do PostgreSQL (snake_case) nos tipos do domínio.
export const mapearUsuario = (linha: any): Usuario => ({
  id: linha.id,
  nome: linha.nome,
  email: linha.email,
  senhaHash: linha.senha_hash,
  emailVerificado: linha.email_verificado !== false,
  papel: linha.papel,
  status: linha.status,
  criadoEm: linha.criado_em.toISOString(),
})

export const mapearPortfolio = (linha: any): PortfolioUsuario => ({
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

export const mapearPlano = (linha: any): Plano => ({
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

export const mapearAssinatura = (linha: any): Assinatura => ({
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

export const mapearPagamento = (linha: any): Pagamento => ({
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

export const mapearCortesia = (linha: any): Cortesia => ({
  id: linha.id,
  tipo: linha.tipo === 'demonstracao_comercial' ? 'demonstracao_comercial' : 'cortesia',
  usuarioId: linha.usuario_id,
  limiteSitesPublicados: linha.limite_sites_publicados,
  justificativa: linha.justificativa,
  concedidaPor: linha.concedida_por ?? undefined,
  concedidaEm: linha.concedida_em.toISOString(),
  revogadaEm: linha.revogada_em ? linha.revogada_em.toISOString() : undefined,
  revogadaPor: linha.revogada_por ?? undefined,
  justificativaRevogacao: linha.justificativa_revogacao ?? undefined,
})

export const mapearPeriodoGratuito = (linha: any): PeriodoGratuito => ({
  usuarioId: linha.usuario_id,
  iniciadoEm: linha.iniciado_em.toISOString(),
  venceEm: linha.vence_em.toISOString(),
})

export const mapearSuspensao = (linha: any): SuspensaoAdministrativa => ({
  usuarioId: linha.usuario_id,
  justificativa: linha.justificativa,
  suspensaPor: linha.suspensa_por ?? undefined,
  suspensaEm: linha.suspensa_em.toISOString(),
  reativadaEm: linha.reativada_em ? linha.reativada_em.toISOString() : undefined,
  reativadaPor: linha.reativada_por ?? undefined,
  justificativaReativacao: linha.justificativa_reativacao ?? undefined,
})

export const mapearSuspensaoDeSite = (linha: any): SuspensaoDeSite => ({
  portfolioId: linha.portfolio_id,
  motivo: linha.motivo,
  suspensoPor: linha.suspenso_por ?? undefined,
  suspensoEm: linha.suspenso_em.toISOString(),
  reativadoEm: linha.reativado_em ? linha.reativado_em.toISOString() : undefined,
  reativadoPor: linha.reativado_por ?? undefined,
  justificativaReativacao: linha.justificativa_reativacao ?? undefined,
})

export const mapearSolicitacaoServico = (linha: any): SolicitacaoServico => ({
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

export const mapearAutorizacaoEdicao = (linha: any): AutorizacaoEdicao => ({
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

export const mapearContato = (linha: any): MensagemContato => ({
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
