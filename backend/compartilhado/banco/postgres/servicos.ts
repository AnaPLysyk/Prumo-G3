import { Pool } from 'pg'
import type { SolicitacaoServico, AutorizacaoEdicao } from '../../contratos.js'
import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { mapearSolicitacaoServico, mapearAutorizacaoEdicao } from './mapeadores.js'

// Serviços: solicitações de serviço e autorizações de edição.
export function servicosPostgres(pool: Pool, repo: RepositorioPlataforma) {
  

  return {
  async criarSolicitacaoServico(solicitacao: SolicitacaoServico, limiteAbertas?: number) {
      const cliente = await pool.connect()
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
    },
  
  async buscarSolicitacaoServico(id: string) {
      const linha = (await pool.query('SELECT * FROM solicitacoes_servico WHERE id = $1', [id])).rows[0]
      return linha ? mapearSolicitacaoServico(linha) : undefined
    },
  
  async listarSolicitacoesServico(usuarioId?: string) {
      const resultado = await pool.query(
        'SELECT * FROM solicitacoes_servico WHERE ($1::uuid IS NULL OR usuario_id = $1) ORDER BY criada_em DESC',
        [usuarioId ?? null],
      )
      return resultado.rows.map(mapearSolicitacaoServico)
    },
  
  async salvarSolicitacaoServico(solicitacao: SolicitacaoServico) {
      await pool.query(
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
    },
  
  async criarAutorizacaoEdicao(autorizacao: AutorizacaoEdicao, agora: string) {
      const cliente = await pool.connect()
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
    },
  
  async buscarAutorizacaoEdicao(id: string) {
      const linha = (await pool.query('SELECT * FROM autorizacao_edicao WHERE id = $1', [id])).rows[0]
      return linha ? mapearAutorizacaoEdicao(linha) : undefined
    },
  
  async buscarAutorizacaoEdicaoAtiva(portfolioId: string, agora: string) {
      const linha = (await pool.query(
        `SELECT * FROM autorizacao_edicao
          WHERE portfolio_id = $1 AND revogada_em IS NULL AND prazo_em > $2::timestamptz
          ORDER BY criada_em DESC LIMIT 1`,
        [portfolioId, agora],
      )).rows[0]
      return linha ? mapearAutorizacaoEdicao(linha) : undefined
    },
  
  async listarAutorizacoesEdicao(usuarioId?: string) {
      const resultado = await pool.query(
        'SELECT * FROM autorizacao_edicao WHERE ($1::uuid IS NULL OR usuario_id = $1) ORDER BY criada_em DESC',
        [usuarioId ?? null],
      )
      return resultado.rows.map(mapearAutorizacaoEdicao)
    },
  
  async salvarAutorizacaoEdicao(autorizacao: AutorizacaoEdicao) {
      await pool.query(
        `INSERT INTO autorizacao_edicao (id, usuario_id, portfolio_id, endereco, concedida_por, prazo_em,
                                         revogada_em, revogada_por, criada_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO UPDATE SET revogada_em = EXCLUDED.revogada_em, revogada_por = EXCLUDED.revogada_por`,
        [autorizacao.id, autorizacao.usuarioId, autorizacao.portfolioId, autorizacao.endereco,
          autorizacao.concedidaPor, autorizacao.prazoEm, autorizacao.revogadaEm ?? null,
          autorizacao.revogadaPor ?? null, autorizacao.criadaEm],
      )
    },
  }
}
