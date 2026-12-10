import type { SituacaoDaAssinatura, StatusDaConta } from '../assinaturas/assinatura'

// Textos usados em mais de uma aba da central administrativa.
export const SITUACAO: Record<SituacaoDaAssinatura, string> = {
  sem_assinatura: 'Sem assinatura', pendente: 'Aguardando pagamento', ativa: 'Ativa', vencida: 'Vencida', cancelada: 'Cancelada',
}
export const ORIGEM: Record<string, string> = { assinatura: 'Assinatura', cortesia: 'Cortesia', administradora: 'Administradora', trial: 'Período gratuito', nenhuma: 'Sem acesso para publicar' }
export const STATUS_DO_PAGAMENTO = { pendente: 'Aguardando aviso', informado: 'Aguardando conferência', pago: 'Confirmado', falhou: 'Não concluído', estornado: 'Estornado' } as const
export const STATUS_DA_CONTA: Record<StatusDaConta, string> = { ativo: 'Conta ativa', bloqueado: 'Conta bloqueada', removido: 'Conta removida' }

// Nome de cada ação registrada no histórico administrativo (usado na ficha da conta e no Histórico do Comercial).
export const ACOES: Record<string, string> = {
  conta_bloqueada: 'Conta bloqueada', conta_desbloqueada: 'Conta desbloqueada', conta_removida: 'Conta removida', sessoes_revogadas: 'Sessões revogadas',
  plano_da_conta_alterado: 'Plano da conta alterado', site_suspenso: 'Site suspenso', site_reativado: 'Site reativado', site_transferido: 'Site transferido', conta_suspensa: 'Assinatura suspensa',
  conta_reativada: 'Assinatura reativada', cortesia_concedida: 'Cortesia concedida', cortesia_revogada: 'Cortesia revogada', demonstracao_concedida: 'Demonstração comercial iniciada', compra_confirmada: 'Compra confirmada',
  pagamento_confirmado: 'Pagamento confirmado', pagamento_recusado: 'Pagamento recusado', infraestrutura_alterada: 'Infraestrutura atualizada',
  campanha_alterada: 'Campanha configurada', cupom_alterado: 'Cupom configurado', comunicacao_alterada:'Comunicações configuradas', plano_alterado: 'Plano configurado', plano_criado:'Plano ou combo criado', pix_alterado: 'Pix configurado', servico_atualizado: 'Solicitação de serviço atualizada',
  edicao_autorizada: 'Edição autorizada', edicao_revogada: 'Edição revogada', edicao_administrativa: 'Edição administrativa',
  administrador_promovido: 'Virou administrador(a)', administrador_removido: 'Deixou de ser administrador(a)',
}

export const mensagemDe = (falha: unknown, padrao: string) => (falha instanceof Error ? falha.message : padrao)

export const dataEHora = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
