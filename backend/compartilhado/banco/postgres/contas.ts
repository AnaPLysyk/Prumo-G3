import { Pool } from 'pg'
import type { PapelUsuario, PortfolioUsuario, EstadoOAuthGoogle, StatusUsuario, TicketLoginGoogle, Usuario } from '../../contratos.js'
import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { mapearUsuario } from './mapeadores.js'

// Contas: usuários, login com Google e verificação em duas etapas (MFA).
export function contasPostgres(pool: Pool, repo: RepositorioPlataforma) {
  

  return {
  async buscarUsuarioPorEmail(email: string) {
      const result = await pool.query('SELECT * FROM usuarios WHERE email = $1', [email])
      return result.rows[0] ? mapearUsuario(result.rows[0]) : undefined
    },
  
  async buscarUsuarioPorId(id: string) {
      const result = await pool.query('SELECT * FROM usuarios WHERE id = $1', [id])
      return result.rows[0] ? mapearUsuario(result.rows[0]) : undefined
    },
  
  async listarUsuarios() {
      const result = await pool.query('SELECT * FROM usuarios ORDER BY criado_em')
      return result.rows.map(mapearUsuario)
    },
  
  async criarUsuarioComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario) {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        await client.query(
          `INSERT INTO usuarios (id, nome, email, senha_hash, email_verificado, papel, status, criado_em)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [usuario.id, usuario.nome, usuario.email, usuario.senhaHash, usuario.emailVerificado !== false, usuario.papel, usuario.status, usuario.criadoEm],
        )
        // O endereço gerado no cadastro também não pode ser um alias de outro site.
        const aliasExistente = await client.query('SELECT 1 FROM aliases_endereco WHERE endereco = $1 LIMIT 1', [portfolio.endereco])
        if (aliasExistente.rows[0]) throw new Error('EMAIL_OU_ENDERECO_EM_USO')
        await client.query(
          `INSERT INTO portfolios (id, usuario_id, endereco, conteudo, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            portfolio.id,
            portfolio.usuarioId,
            portfolio.endereco,
            portfolio.conteudo,
            portfolio.conteudoPublicado ?? null,
            portfolio.publicado,
            portfolio.emExemplos,
            portfolio.revisao,
            portfolio.atualizadoEm,
          ],
        )
        await client.query('COMMIT')
      } catch (error: any) {
        await client.query('ROLLBACK')
        if (error.code === '23505') throw new Error('EMAIL_OU_ENDERECO_EM_USO')
        throw error
      } finally {
        client.release()
      }
    },
  
  async atualizarSenha(usuarioId: string, senhaHash: string) {
      await pool.query('UPDATE usuarios SET senha_hash = $2 WHERE id = $1', [usuarioId, senhaHash])
    },
  
  async atualizarNomeUsuario(usuarioId: string, nome: string) {
      await pool.query('UPDATE usuarios SET nome = $2 WHERE id = $1', [usuarioId, nome])
    },
  
  async excluirUsuario(usuarioId: string) {
      await pool.query('DELETE FROM usuarios WHERE id = $1', [usuarioId])
    },
  
  async atualizarEmailUsuario(usuarioId: string, email: string) {
      await pool.query('UPDATE usuarios SET email = $2 WHERE id = $1', [usuarioId, email])
    },
  
  async atualizarStatusUsuario(usuarioId: string, status: StatusUsuario) {
      await pool.query('UPDATE usuarios SET status = $2 WHERE id = $1', [usuarioId, status])
    },
  
  async atualizarPapelUsuario(usuarioId: string, papel: PapelUsuario) {
      await pool.query('UPDATE usuarios SET papel = $2 WHERE id = $1', [usuarioId, papel])
    },
  
  async buscarUsuarioPorGoogle(subject: string) {
      const result = await pool.query(
        `SELECT u.* FROM usuarios u
           JOIN identidades_externas i ON i.usuario_id = u.id
          WHERE i.provedor = 'google' AND i.id_externo = $1`,
        [subject],
      )
      return result.rows[0] ? mapearUsuario(result.rows[0]) : undefined
    },
  
  async vincularGoogle(usuarioId: string, subject: string, email: string) {
      try {
        await pool.query(
          `INSERT INTO identidades_externas (provedor, id_externo, usuario_id, email)
           VALUES ('google', $1, $2, $3)
           ON CONFLICT (provedor, id_externo) DO NOTHING`,
          [subject, usuarioId, email],
        )
        const result = await pool.query(
          `SELECT usuario_id FROM identidades_externas
            WHERE provedor = 'google' AND id_externo = $1`,
          [subject],
        )
        if (result.rows[0]?.usuario_id !== usuarioId) throw new Error('IDENTIDADE_GOOGLE_EM_USO')
      } catch (error: any) {
        if (error.code === '23505') throw new Error('IDENTIDADE_GOOGLE_EM_USO')
        throw error
      }
    },
  
  async criarUsuarioGoogleComPortfolio(usuario: Usuario, portfolio: PortfolioUsuario, subject: string) {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        await client.query(
          `INSERT INTO usuarios (id, nome, email, senha_hash, email_verificado, papel, status, criado_em)
           VALUES ($1, $2, $3, $4, TRUE, $5, $6, $7)`,
          [usuario.id, usuario.nome, usuario.email, usuario.senhaHash, usuario.papel, usuario.status, usuario.criadoEm],
        )
        const aliasExistente = await client.query('SELECT 1 FROM aliases_endereco WHERE endereco = $1 LIMIT 1', [portfolio.endereco])
        if (aliasExistente.rows[0]) throw new Error('IDENTIDADE_GOOGLE_OU_EMAIL_EM_USO')
        await client.query(
          `INSERT INTO portfolios (id, usuario_id, endereco, conteudo, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            portfolio.id,
            portfolio.usuarioId,
            portfolio.endereco,
            portfolio.conteudo,
            portfolio.conteudoPublicado ?? null,
            portfolio.publicado,
            portfolio.emExemplos,
            portfolio.revisao,
            portfolio.atualizadoEm,
          ],
        )
        await client.query(
          `INSERT INTO identidades_externas (provedor, id_externo, usuario_id, email)
           VALUES ('google', $1, $2, $3)`,
          [subject, usuario.id, usuario.email],
        )
        await client.query('COMMIT')
      } catch (error: any) {
        await client.query('ROLLBACK')
        if (error.code === '23505') throw new Error('IDENTIDADE_GOOGLE_OU_EMAIL_EM_USO')
        throw error
      } finally {
        client.release()
      }
    },
  
  async criarEstadoOAuthGoogle(estado: EstadoOAuthGoogle) {
      await pool.query('DELETE FROM estados_oauth_google WHERE expira_em <= NOW()')
      await pool.query(
        `INSERT INTO estados_oauth_google (hash_estado, modo, usuario_id, verificador_pkce, expira_em)
         VALUES ($1, $2, $3, $4, $5)`,
        [estado.hashEstado, estado.modo, estado.usuarioId ?? null, estado.verificadorPkce, estado.expiraEm],
      )
    },
  
  async consumirEstadoOAuthGoogle(hashEstado: string) {
      const result = await pool.query(
        `UPDATE estados_oauth_google SET consumido_em = NOW()
          WHERE hash_estado = $1 AND consumido_em IS NULL AND expira_em > NOW()
          RETURNING hash_estado, modo, usuario_id, verificador_pkce, expira_em`,
        [hashEstado],
      )
      const linha = result.rows[0]
      return linha
        ? {
            hashEstado: linha.hash_estado,
            modo: linha.modo,
            usuarioId: linha.usuario_id ?? undefined,
            verificadorPkce: linha.verificador_pkce,
            expiraEm: linha.expira_em.toISOString(),
          } satisfies EstadoOAuthGoogle
        : undefined
    },
  
  async criarTicketLoginGoogle(ticket: TicketLoginGoogle) {
      await pool.query('DELETE FROM tickets_login_google WHERE expira_em <= NOW()')
      await pool.query(
        `INSERT INTO tickets_login_google (hash_ticket, usuario_id, expira_em)
         VALUES ($1, $2, $3)`,
        [ticket.hashTicket, ticket.usuarioId, ticket.expiraEm],
      )
    },
  
  async consumirTicketLoginGoogle(hashTicket: string) {
      const result = await pool.query(
        `UPDATE tickets_login_google SET consumido_em = NOW()
          WHERE hash_ticket = $1 AND consumido_em IS NULL AND expira_em > NOW()
          RETURNING usuario_id`,
        [hashTicket],
      )
      return result.rows[0]?.usuario_id
    },
  
  async criarDesafioMfa(usuarioId: string, hash: string, expiraEm: string) {
      const result = await pool.query(
        `INSERT INTO mfa_administrativa (usuario_id, hash_desafio, expira_em)
         VALUES ($1, $2, $3)
         ON CONFLICT (usuario_id) DO UPDATE SET hash_desafio = EXCLUDED.hash_desafio,
           expira_em = EXCLUDED.expira_em, tentativas = 0, consumido = FALSE
         WHERE mfa_administrativa.consumido OR mfa_administrativa.expira_em <= NOW()
         RETURNING usuario_id`, [usuarioId, hash, expiraEm])
      return result.rowCount === 1
    },
  
  async buscarDesafioMfa(hash: string) {
      const result = await pool.query(
        `SELECT usuario_id FROM mfa_administrativa WHERE hash_desafio = $1 AND NOT consumido
         AND expira_em > NOW() AND tentativas < 5`, [hash])
      return result.rows[0]?.usuario_id
    },
  
  async verificarDesafioMfa(hash: string, passo: number | null) {
      const result = await pool.query(
        `UPDATE mfa_administrativa SET tentativas = tentativas + 1,
         consumido = CASE WHEN $2::bigint IS NOT NULL AND (ultimo_passo IS NULL OR $2 > ultimo_passo) THEN TRUE ELSE FALSE END,
         ultimo_passo = CASE WHEN $2::bigint IS NOT NULL AND (ultimo_passo IS NULL OR $2 > ultimo_passo) THEN $2 ELSE ultimo_passo END
         WHERE hash_desafio = $1 AND NOT consumido AND expira_em > NOW() AND tentativas < 5
         RETURNING consumido`, [hash, passo])
      return result.rows[0]?.consumido === true
    },
  
  async consumirRecuperacaoMfa(hash: string, codigoHash: string | null) {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        // A atualização bloqueia a linha do desafio e compartilha o limite TOTP.
        const desafio = await client.query(
          `UPDATE mfa_administrativa SET tentativas = tentativas + 1
           WHERE hash_desafio = $1 AND NOT consumido AND expira_em > NOW() AND tentativas < 5
           RETURNING usuario_id`, [hash])
        let consumido = false
        if (desafio.rowCount === 1 && codigoHash) {
          const uso = await client.query(
            `INSERT INTO mfa_recuperacao_consumida (usuario_id, hash_codigo)
             VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING usuario_id`,
            [desafio.rows[0].usuario_id, codigoHash])
          consumido = uso.rowCount === 1
          if (consumido) await client.query('UPDATE mfa_administrativa SET consumido = TRUE WHERE hash_desafio = $1', [hash])
        }
        await client.query('COMMIT')
        return consumido
      } catch (erro) {
        await client.query('ROLLBACK')
        throw erro
      } finally { client.release() }
    },
  
  async ultimosAcessos() {
      const resultado = await pool.query('SELECT usuario_id, MAX(criado_em) AS ultimo FROM sessoes GROUP BY usuario_id')
      const acessos: Record<string, string> = {}
      for (const linha of resultado.rows) acessos[linha.usuario_id] = linha.ultimo.toISOString()
      return acessos
    },
  }
}
