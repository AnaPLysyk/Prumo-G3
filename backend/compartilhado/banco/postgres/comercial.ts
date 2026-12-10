import { Pool, type PoolClient } from 'pg'
import type { Assinatura, ConfiguracaoPix, CampanhaComercial, CupomComercial, RegraComunicacaoComercial, ConfiguracaoInfraestrutura, Cortesia, EventoDeAuditoriaComercial, Pagamento, Plano, StatusDoPagamento, PeriodoGratuito, SuspensaoAdministrativa } from '../../contratos.js'
import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { configuracaoInicialDaInfraestrutura } from '../apoio-do-repositorio.js'
import { mapearPlano, mapearAssinatura, mapearPagamento, mapearCortesia, mapearPeriodoGratuito, mapearSuspensao } from './mapeadores.js'

// Comercial: planos, assinaturas, pagamentos, cupons, cortesias e suspensões de contas.
export function comercialPostgres(pool: Pool, repo: RepositorioPlataforma) {
  async function salvarAssinatura(assinatura: Assinatura, executor: Pool | PoolClient = pool) {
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
  
  async function criarPagamento(pagamento: Pagamento, executor: Pool | PoolClient = pool) {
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

  return {
  async listarPlanos() {
      const result = await pool.query('SELECT * FROM planos ORDER BY valor_centavos, id')
      return result.rows.map(mapearPlano)
    },
  
  async buscarPlano(id: string) {
      const result = await pool.query('SELECT * FROM planos WHERE id = $1', [id])
      return result.rows[0] ? mapearPlano(result.rows[0]) : undefined
    },
  
  async salvarPlano(plano: Plano) {
      await pool.query(
        `UPDATE planos SET nome = $2, descricao = $3, valor_centavos = $4, periodicidade = $5,
                limite_sites_publicados = $6, disponivel = $7, atualizado_em = $8,
                valor_criacao_centavos = $9, limite_manutencao = $10, servicos_inclusos = $11, design_disponivel = $12, cardapio_disponivel = $13, whatsapp_disponivel = $14, gamificacao_disponivel = $15, cena3d_disponivel = $16, efeitos_disponiveis = $17, limite_geracoes_ia = $18, vitrine = $19::jsonb
          WHERE id = $1`,
        [plano.id, plano.nome, plano.descricao, plano.valorCentavos, plano.periodicidade,
          plano.limiteSitesPublicados, plano.disponivel, plano.atualizadoEm,
          plano.valorCriacaoCentavos, plano.limiteManutencao, plano.servicosInclusos, plano.designDisponivel ?? null, plano.cardapioDisponivel ?? null, plano.whatsappDisponivel ?? null, plano.gamificacaoDisponivel ?? null, plano.cena3dDisponivel ?? null, plano.efeitosDisponiveis ?? null, plano.limiteGeracoesIA ?? 0, plano.vitrine?JSON.stringify(plano.vitrine):null],
      )
    },
  
  async criarPlano(plano:Plano) {
      const resultado=await pool.query(
        `INSERT INTO planos (id,nome,descricao,valor_centavos,periodicidade,limite_sites_publicados,disponivel,atualizado_em,
        valor_criacao_centavos,limite_manutencao,servicos_inclusos,design_disponivel,cardapio_disponivel,whatsapp_disponivel,
        gamificacao_disponivel,cena3d_disponivel,efeitos_disponiveis,limite_geracoes_ia)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) ON CONFLICT (id) DO NOTHING`,
        [plano.id,plano.nome,plano.descricao,plano.valorCentavos,plano.periodicidade,plano.limiteSitesPublicados,plano.disponivel,plano.atualizadoEm,
        plano.valorCriacaoCentavos,plano.limiteManutencao,plano.servicosInclusos,plano.designDisponivel??null,plano.cardapioDisponivel??null,plano.whatsappDisponivel??null,
        plano.gamificacaoDisponivel??null,plano.cena3dDisponivel??null,plano.efeitosDisponiveis??null,plano.limiteGeracoesIA??0])
      return (resultado.rowCount??0)>0
    },
  
  async contarGeracoesIA(chave: string) {
      const result = await pool.query('SELECT usos FROM cotas_geracao_ia WHERE chave = $1',[chave])
      return Number(result.rows[0]?.usos ?? 0)
    },
  
  // Uma reserva é indivisível entre todas as cotas e todas as instâncias do servidor.
    async reservarGeracaoIA(cotas: {chave:string; limite:number}[]) {
      const client = await pool.connect()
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
    },
  
  async buscarAssinatura(usuarioId: string) {
      const result = await pool.query('SELECT * FROM assinaturas WHERE usuario_id = $1', [usuarioId])
      return result.rows[0] ? mapearAssinatura(result.rows[0]) : undefined
    },
  
  async listarAssinaturas() {
      const result = await pool.query('SELECT * FROM assinaturas ORDER BY criada_em')
      return result.rows.map(mapearAssinatura)
    },
  
  async criarCobranca(assinatura: Assinatura, pagamento: Pagamento, primeiraCompra: boolean) {
      const cliente=await pool.connect()
      try {
        await cliente.query('BEGIN')
        await cliente.query('SELECT id FROM usuarios WHERE id=$1 FOR UPDATE',[pagamento.usuarioId])
        const anteriores=(await cliente.query('SELECT status FROM pagamentos WHERE usuario_id=$1',[pagamento.usuarioId])).rows
        if(anteriores.some(p=>p.status==='pendente'||p.status==='informado')) { await cliente.query('ROLLBACK'); return 'aberta' as const }
        if(primeiraCompra && anteriores.some(p=>p.status==='pago'||p.status==='estornado')) { await cliente.query('ROLLBACK'); return 'cupom_invalido' as const }
        const atual=(await cliente.query('SELECT id FROM assinaturas WHERE usuario_id=$1',[pagamento.usuarioId])).rows[0]
        if(atual) { assinatura={...assinatura,id:atual.id}; pagamento={...pagamento,assinaturaId:atual.id} }
        if(!atual) await salvarAssinatura(assinatura,cliente)
        await criarPagamento(pagamento,cliente)
        await cliente.query('COMMIT')
        return 'criada' as const
      } catch(e) { await cliente.query('ROLLBACK'); throw e }
      finally { cliente.release() }
    },
  
  async buscarPagamento(id: string) {
      const result = await pool.query('SELECT * FROM pagamentos WHERE id = $1', [id])
      return result.rows[0] ? mapearPagamento(result.rows[0]) : undefined
    },
  
  async listarPagamentos(usuarioId?: string) {
      const result = await pool.query(
        'SELECT * FROM pagamentos WHERE ($1::uuid IS NULL OR usuario_id = $1) ORDER BY criado_em DESC',
        [usuarioId ?? null],
      )
      return result.rows.map(mapearPagamento)
    },
  
  async transicionarPagamento(id: string, de: StatusDoPagamento, para: StatusDoPagamento, referenciaExterna?: string, pagoEm?: string) {
      // O WHERE status = $2 é o que garante que só um evento vence quando o provedor repete a notificação.
      const result = await pool.query(
        `UPDATE pagamentos
            SET status = $3, referencia_externa = COALESCE($4, referencia_externa), pago_em = COALESCE($5, pago_em)
          WHERE id = $1 AND status = $2`,
        [id, de, para, referenciaExterna ?? null, pagoEm ?? null],
      )
      return (result.rowCount ?? 0) > 0
    },
  
  async encerrarPagamento(id: string, encerradoEm: string) {
      // Encerra a cobrança e, apenas se nunca houve pagamento nem outra cobrança em aberto,
      // cancela a proposta inicial. Não altera uma assinatura paga ou seu vencimento.
      const resultado = await pool.query(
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
    },
  
  async informarPagamento(id: string, usuarioId: string, informadoEm: string, nomePagador: string) {
      const result = await pool.query(
        `UPDATE pagamentos SET status = 'informado', informado_em = $3, nome_pagador = $4
          WHERE id = $1 AND usuario_id = $2 AND status = 'pendente'`,
        [id, usuarioId, informadoEm, nomePagador],
      )
      return (result.rowCount ?? 0) > 0
    },
  
  async registrarAceiteDaAssinatura(id: string, usuarioId: string, aceiteEm: string) {
      const result = await pool.query(
        `UPDATE pagamentos SET aceite_assinatura_em = COALESCE(aceite_assinatura_em, $3)
          WHERE id = $1 AND usuario_id = $2 AND status = 'pendente'`,
        [id, usuarioId, aceiteEm],
      )
      return (result.rowCount ?? 0) > 0
    },
  
  async definirTxidSeAusente(id: string, txid: string) {
      const result = await pool.query(
        'UPDATE pagamentos SET txid = $2 WHERE id = $1 AND txid IS NULL',
        [id, txid],
      )
      return (result.rowCount ?? 0) > 0
    },
  
  async confirmarPagamentoManual(id: string, administradoraId: string, confirmadoEm: string, diasDeAcesso: number, referenciaBancaria: string) {
      const cliente = await pool.connect()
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
    },
  
  async buscarComunicacoes():Promise<RegraComunicacaoComercial[]|null>{return (await pool.query('SELECT dados FROM comunicacoes_comerciais WHERE id=TRUE')).rows[0]?.dados??null},
  
  async salvarComunicacoes(regras:RegraComunicacaoComercial[]){await pool.query('INSERT INTO comunicacoes_comerciais(id,dados) VALUES (TRUE,$1::jsonb) ON CONFLICT(id) DO UPDATE SET dados=EXCLUDED.dados',[JSON.stringify(regras)])},
  
  async listarCupons(): Promise<CupomComercial[]> {
      return (await pool.query('SELECT dados FROM cupons_comerciais ORDER BY codigo')).rows.map(r=>r.dados)
    },
  
  async buscarCupom(codigo: string): Promise<CupomComercial | undefined> {
      return (await pool.query('SELECT dados FROM cupons_comerciais WHERE codigo=$1',[codigo])).rows[0]?.dados
    },
  
  async salvarCupom(cupom: CupomComercial) {
      await pool.query('INSERT INTO cupons_comerciais(codigo,dados) VALUES ($1,$2::jsonb) ON CONFLICT(codigo) DO UPDATE SET dados=EXCLUDED.dados',[cupom.codigo,JSON.stringify(cupom)])
    },
  
  async buscarCampanhaComercial(): Promise<CampanhaComercial | null> {
      const linha = (await pool.query('SELECT dados FROM campanha_comercial WHERE id = TRUE')).rows[0]
      return linha?.dados ?? null
    },
  
  async salvarCampanhaComercial(campanha: CampanhaComercial) {
      await pool.query('INSERT INTO campanha_comercial (id, dados) VALUES (TRUE, $1::jsonb) ON CONFLICT (id) DO UPDATE SET dados = EXCLUDED.dados', [JSON.stringify(campanha)])
    },
  
  async buscarConfiguracaoPix() {
      const linha = (await pool.query('SELECT * FROM configuracao_pix WHERE id = TRUE')).rows[0]
      return {
        chave: linha?.chave ?? '',
        nomeRecebedor: linha?.nome_recebedor ?? '',
        cidade: linha?.cidade ?? '',
        qrCode: linha?.qr_code ?? '',
        atualizadoEm: linha?.atualizado_em?.toISOString() ?? new Date(0).toISOString(),
      }
    },
  
  async salvarConfiguracaoPix(configuracao: ConfiguracaoPix) {
      await pool.query(
        `INSERT INTO configuracao_pix (id, chave, nome_recebedor, cidade, qr_code, atualizado_em)
         VALUES (TRUE, $1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET chave = EXCLUDED.chave, nome_recebedor = EXCLUDED.nome_recebedor,
                                        cidade = EXCLUDED.cidade, qr_code = EXCLUDED.qr_code, atualizado_em = EXCLUDED.atualizado_em`,
        [configuracao.chave, configuracao.nomeRecebedor, configuracao.cidade, configuracao.qrCode, configuracao.atualizadoEm],
      )
    },
  
  async buscarConfiguracaoInfraestrutura() {
      const linha = (await pool.query('SELECT * FROM configuracao_infraestrutura WHERE id = TRUE')).rows[0]
      if (!linha) return configuracaoInicialDaInfraestrutura()
      return {
        itens: Array.isArray(linha.itens) ? linha.itens : [],
        observacoes: linha.observacoes ?? '',
        atualizadoEm: linha.atualizado_em?.toISOString() ?? new Date(0).toISOString(),
      }
    },
  
  async salvarConfiguracaoInfraestrutura(configuracao: ConfiguracaoInfraestrutura) {
      await pool.query(
        `INSERT INTO configuracao_infraestrutura (id, itens, observacoes, atualizado_em)
         VALUES (TRUE, $1::jsonb, $2, $3)
         ON CONFLICT (id) DO UPDATE SET itens = EXCLUDED.itens, observacoes = EXCLUDED.observacoes,
                                        atualizado_em = EXCLUDED.atualizado_em`,
        [JSON.stringify(configuracao.itens), configuracao.observacoes, configuracao.atualizadoEm],
      )
    },
  
  async buscarCortesiaAtiva(usuarioId: string) {
      const result = await pool.query('SELECT * FROM cortesias WHERE usuario_id = $1 AND revogada_em IS NULL', [usuarioId])
      return result.rows[0] ? mapearCortesia(result.rows[0]) : undefined
    },
  
  async listarCortesias(usuarioId?: string) {
      const result = await pool.query(
        'SELECT * FROM cortesias WHERE ($1::uuid IS NULL OR usuario_id = $1) ORDER BY concedida_em DESC',
        [usuarioId ?? null],
      )
      return result.rows.map(mapearCortesia)
    },
  
  async salvarCortesia(cortesia: Cortesia) {
      try {
        await pool.query(
          `INSERT INTO cortesias (id, usuario_id, limite_sites_publicados, justificativa, concedida_por, concedida_em,
                                  revogada_em, revogada_por, justificativa_revogacao, tipo)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           ON CONFLICT (id) DO UPDATE SET revogada_em = EXCLUDED.revogada_em, revogada_por = EXCLUDED.revogada_por,
                                          justificativa_revogacao = EXCLUDED.justificativa_revogacao`,
          [cortesia.id, cortesia.usuarioId, cortesia.limiteSitesPublicados, cortesia.justificativa, cortesia.concedidaPor ?? null,
            cortesia.concedidaEm, cortesia.revogadaEm ?? null, cortesia.revogadaPor ?? null, cortesia.justificativaRevogacao ?? null, cortesia.tipo ?? 'cortesia'],
        )
      } catch (error: any) {
        // Índice único parcial: só uma cortesia ativa por conta.
        if (error.code === '23505') throw new Error('CORTESIA_JA_ATIVA')
        throw error
      }
    },
  
  async registrarAuditoriaComercial(evento: EventoDeAuditoriaComercial) {
      await pool.query(
        'INSERT INTO auditoria_comercial (id, administradora_id, acao, alvo, detalhes, criada_em) VALUES ($1, $2, $3, $4, $5, $6)',
        [evento.id, evento.administradoraId, evento.acao, evento.alvo, evento.detalhes, evento.criadaEm],
      )
    },
  
  async listarAuditoriaComercial() {
      const resultado = await pool.query('SELECT * FROM auditoria_comercial ORDER BY criada_em DESC')
      return resultado.rows.map((linha) => ({
        id: linha.id,
        administradoraId: linha.administradora_id,
        acao: linha.acao,
        alvo: linha.alvo,
        detalhes: linha.detalhes,
        criadaEm: linha.criada_em.toISOString(),
      }))
    },
  
  async buscarPeriodoGratuito(usuarioId: string) {
      const linha = (await pool.query('SELECT * FROM periodo_gratuito WHERE usuario_id = $1', [usuarioId])).rows[0]
      return linha ? mapearPeriodoGratuito(linha) : undefined
    },
  
  async listarPeriodosGratuitos() {
      const resultado = await pool.query('SELECT * FROM periodo_gratuito ORDER BY iniciado_em')
      return resultado.rows.map(mapearPeriodoGratuito)
    },
  
  async iniciarPeriodoGratuito(periodo: PeriodoGratuito) {
      // ON CONFLICT DO NOTHING: a chave primária por conta garante que o trial nunca recomeça,
      // mesmo com duas publicações simultâneas.
      const resultado = await pool.query(
        `INSERT INTO periodo_gratuito (usuario_id, iniciado_em, vence_em) VALUES ($1, $2, $3)
         ON CONFLICT (usuario_id) DO NOTHING`,
        [periodo.usuarioId, periodo.iniciadoEm, periodo.venceEm],
      )
      return (resultado.rowCount ?? 0) > 0
    },
  
  async registrarNotificacaoVencimento(usuarioId: string, marco: string, enviadaEm: string) {
      // A reserva do marco acontece antes do envio: se outro processo já reservou, não reenvia.
      const resultado = await pool.query(
        `INSERT INTO notificacoes_vencimento (usuario_id, marco, enviada_em) VALUES ($1, $2, $3)
         ON CONFLICT (usuario_id, marco) DO NOTHING`,
        [usuarioId, marco, enviadaEm],
      )
      return (resultado.rowCount ?? 0) > 0
    },
  
  async buscarSuspensaoAdministrativa(usuarioId: string) {
      const linha = (await pool.query('SELECT * FROM suspensoes_administrativas WHERE usuario_id = $1', [usuarioId])).rows[0]
      return linha ? mapearSuspensao(linha) : undefined
    },
  
  async listarSuspensoesAdministrativas() {
      const resultado = await pool.query('SELECT * FROM suspensoes_administrativas ORDER BY suspensa_em DESC')
      return resultado.rows.map(mapearSuspensao)
    },
  
  async salvarSuspensaoAdministrativa(suspensao: SuspensaoAdministrativa) {
      await pool.query(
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
    },
  
  salvarAssinatura,
  
  criarPagamento,
  }
}
