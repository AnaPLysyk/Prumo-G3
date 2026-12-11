import { Pool } from 'pg'
import type { MidiaDeModelo, MidiaDoSite, ResumoDeMidia } from '../../contratos.js'

const COLUNAS_DO_RESUMO = 'id, usuario_id, nome, formato, categoria, bytes, largura, altura, duracao_ms, sha256, procedencia, descricao, criada_em, atualizada_em'

const mapearResumo = (linha: any): ResumoDeMidia => ({
  id: linha.id,
  usuarioId: linha.usuario_id,
  nome: linha.nome,
  formato: linha.formato,
  categoria: linha.categoria,
  bytes: linha.bytes,
  largura: linha.largura ?? undefined,
  altura: linha.altura ?? undefined,
  duracaoMs: linha.duracao_ms ?? undefined,
  sha256: linha.sha256,
  procedencia: linha.procedencia,
  descricao: linha.descricao,
  criadaEm: linha.criada_em.toISOString(),
  atualizadaEm: linha.atualizada_em.toISOString(),
})

// Biblioteca de mídia da conta: fotos e vídeos guardados no banco (coluna BYTEA) e servidos pelo próprio site.
export function midiasPostgres(pool: Pool) {
  return {
    async criarMidia(midia: MidiaDoSite) {
      const resultado = await pool.query(
        `INSERT INTO midias_do_site (id, usuario_id, nome, formato, categoria, bytes, largura, altura, duracao_ms, sha256, procedencia, descricao, conteudo, criada_em, atualizada_em)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         RETURNING ${COLUNAS_DO_RESUMO}`,
        [midia.id, midia.usuarioId, midia.nome, midia.formato, midia.categoria, midia.bytes, midia.largura ?? null, midia.altura ?? null, midia.duracaoMs ?? null, midia.sha256, midia.procedencia, midia.descricao, midia.conteudo, midia.criadaEm, midia.atualizadaEm],
      )
      return mapearResumo(resultado.rows[0])
    },

    async buscarMidia(id: string) {
      const resultado = await pool.query(`SELECT ${COLUNAS_DO_RESUMO}, conteudo FROM midias_do_site WHERE id = $1`, [id])
      const linha = resultado.rows[0]
      return linha ? { ...mapearResumo(linha), conteudo: linha.conteudo as Buffer } : undefined
    },

    async buscarMidiaPorHash(usuarioId: string, sha256: string) {
      const resultado = await pool.query(`SELECT ${COLUNAS_DO_RESUMO} FROM midias_do_site WHERE usuario_id = $1 AND sha256 = $2 ORDER BY criada_em LIMIT 1`, [usuarioId, sha256])
      return resultado.rows[0] ? mapearResumo(resultado.rows[0]) : undefined
    },

    async listarMidias(usuarioId: string) {
      const resultado = await pool.query(`SELECT ${COLUNAS_DO_RESUMO} FROM midias_do_site WHERE usuario_id = $1 ORDER BY criada_em DESC, nome`, [usuarioId])
      return resultado.rows.map(mapearResumo)
    },

    async somarBytesDeMidias(usuarioId: string) {
      const resultado = await pool.query('SELECT COALESCE(SUM(bytes), 0)::float8 AS total FROM midias_do_site WHERE usuario_id = $1', [usuarioId])
      return Number(resultado.rows[0].total)
    },

    async substituirMidia(id: string, usuarioId: string, novo: MidiaDoSite) {
      const resultado = await pool.query(
        `UPDATE midias_do_site
            SET formato = $3, categoria = $4, bytes = $5, largura = $6, altura = $7, duracao_ms = $8, sha256 = $9, conteudo = $10, atualizada_em = $11
          WHERE id = $1 AND usuario_id = $2
          RETURNING ${COLUNAS_DO_RESUMO}`,
        [id, usuarioId, novo.formato, novo.categoria, novo.bytes, novo.largura ?? null, novo.altura ?? null, novo.duracaoMs ?? null, novo.sha256, novo.conteudo, novo.atualizadaEm],
      )
      return resultado.rows[0] ? mapearResumo(resultado.rows[0]) : undefined
    },

    async atualizarDadosDaMidia(id: string, usuarioId: string, dados: { nome?: string; descricao?: string }) {
      const resultado = await pool.query(
        `UPDATE midias_do_site SET nome = COALESCE($3, nome), descricao = COALESCE($4, descricao), atualizada_em = NOW()
          WHERE id = $1 AND usuario_id = $2
          RETURNING ${COLUNAS_DO_RESUMO}`,
        [id, usuarioId, dados.nome ?? null, dados.descricao ?? null],
      )
      return resultado.rows[0] ? mapearResumo(resultado.rows[0]) : undefined
    },

    async excluirMidia(id: string, usuarioId: string) {
      const resultado = await pool.query('DELETE FROM midias_do_site WHERE id = $1 AND usuario_id = $2', [id, usuarioId])
      return (resultado.rowCount ?? 0) > 0
    },

    async salvarMidiaDeModelo(midia: MidiaDeModelo) {
      await pool.query(
        `INSERT INTO midias_de_modelo (modelo, ordem, arquivo, grupo, nome, descricao, fonte, formato, categoria, bytes, largura, altura, duracao_ms, sha256, conteudo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (modelo, arquivo) DO UPDATE SET
           ordem = EXCLUDED.ordem, grupo = EXCLUDED.grupo, nome = EXCLUDED.nome,
           descricao = EXCLUDED.descricao, fonte = EXCLUDED.fonte, formato = EXCLUDED.formato, categoria = EXCLUDED.categoria,
           bytes = EXCLUDED.bytes, largura = EXCLUDED.largura, altura = EXCLUDED.altura, duracao_ms = EXCLUDED.duracao_ms,
           sha256 = EXCLUDED.sha256, conteudo = EXCLUDED.conteudo`,
        [midia.modelo, midia.ordem, midia.arquivo, midia.grupo, midia.nome, midia.descricao, midia.fonte, midia.formato, midia.categoria, midia.bytes, midia.largura ?? null, midia.altura ?? null, midia.duracaoMs ?? null, midia.sha256, midia.conteudo],
      )
    },

    async listarMidiasDeModelo(modelo: string) {
      const resultado = await pool.query('SELECT modelo, ordem, arquivo, grupo, nome, descricao, fonte, formato, categoria, bytes, largura, altura, duracao_ms, sha256, conteudo FROM midias_de_modelo WHERE modelo = $1 ORDER BY ordem', [modelo])
      return resultado.rows.map((linha: any): MidiaDeModelo => ({
        modelo: linha.modelo,
        ordem: linha.ordem,
        arquivo: linha.arquivo,
        grupo: linha.grupo,
        nome: linha.nome,
        descricao: linha.descricao,
        fonte: linha.fonte,
        formato: linha.formato,
        categoria: linha.categoria,
        bytes: linha.bytes,
        largura: linha.largura ?? undefined,
        altura: linha.altura ?? undefined,
        duracaoMs: linha.duracao_ms ?? undefined,
        sha256: linha.sha256,
        conteudo: linha.conteudo as Buffer,
      }))
    },
  }
}
