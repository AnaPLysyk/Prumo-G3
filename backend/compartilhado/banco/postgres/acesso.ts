import { Pool } from 'pg'
import type { PapelUsuario, DesafioCodigoAutenticacao, EventoEnvioEmail, FiltroEventosEnvioEmail, SessaoUsuario, TipoCodigoAutenticacao } from '../../contratos.js'
import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'

// Acesso: sessões, códigos enviados por e-mail e limites de tentativa.
export function acessoPostgres(pool: Pool, repo: RepositorioPlataforma) {
  

  return {
  async criarSessao(sessao: SessaoUsuario) {
      await pool.query(
        `INSERT INTO sessoes (id, usuario_id, token_hash, expiracao)
         VALUES ($1, $2, $3, $4)`,
        [sessao.id, sessao.usuarioId, sessao.tokenHash, sessao.expiraEm],
      )
    },
  
  async listarSessoes(usuarioId: string) {
      const result = await pool.query(
        `SELECT id, usuario_id, token_hash, expiracao, criado_em, encerrada_em
           FROM sessoes
          WHERE usuario_id = $1 AND encerrada_em IS NULL AND expiracao > NOW()
          ORDER BY criado_em DESC`,
        [usuarioId],
      )
      return result.rows.map((linha): SessaoUsuario => ({
        id: linha.id,
        usuarioId: linha.usuario_id,
        tokenHash: linha.token_hash,
        expiraEm: linha.expiracao.toISOString(),
        criadoEm: linha.criado_em.toISOString(),
        encerradaEm: linha.encerrada_em?.toISOString(),
      }))
    },
  
  async sessaoAtiva(sessaoId: string, usuarioId: string, papel: PapelUsuario) {
      const result = await pool.query(
        `SELECT 1 FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
         WHERE s.id = $1 AND s.usuario_id = $2 AND s.encerrada_em IS NULL AND s.expiracao > NOW()
           AND u.status = 'ativo' AND u.papel = $3`,
        [sessaoId, usuarioId, papel],
      )
      return result.rowCount === 1
    },
  
  async encerrarSessao(sessaoId: string, usuarioId: string) {
      await pool.query(
        'UPDATE sessoes SET encerrada_em = NOW() WHERE id = $1 AND usuario_id = $2',
        [sessaoId, usuarioId],
      )
    },
  
  async encerrarSessoesDoUsuario(usuarioId: string) {
      await pool.query(
        'UPDATE sessoes SET encerrada_em = NOW() WHERE usuario_id = $1 AND encerrada_em IS NULL',
        [usuarioId],
      )
    },
  
  async criarCodigoAutenticacao(desafio: DesafioCodigoAutenticacao) {
      await pool.query('DELETE FROM codigos_autenticacao WHERE expira_em <= NOW()')
      const result = await pool.query(
        `INSERT INTO codigos_autenticacao
           (email, tipo, codigo_hash, dados, expira_em, enviado_em, tentativas, consumido_em)
         VALUES ($1, $2, $3, $4, $5, NOW(), 0, NULL)
         ON CONFLICT (email, tipo) DO UPDATE
           SET codigo_hash = EXCLUDED.codigo_hash,
               dados = EXCLUDED.dados,
               expira_em = EXCLUDED.expira_em,
               enviado_em = NOW(),
               tentativas = 0,
               consumido_em = NULL
         WHERE codigos_autenticacao.enviado_em <= NOW() - INTERVAL '60 seconds'
         RETURNING email`,
        [desafio.email, desafio.tipo, desafio.codigoHash, desafio.dados ?? null, desafio.expiraEm],
      )
      return result.rowCount === 1
    },
  
  async verificarCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao, codigoHash: string) {
      const result = await pool.query(
        `UPDATE codigos_autenticacao
            SET tentativas = tentativas + 1,
                consumido_em = CASE WHEN codigo_hash = $3 THEN NOW() ELSE consumido_em END
          WHERE email = $1 AND tipo = $2 AND expira_em > NOW()
            AND consumido_em IS NULL AND tentativas < 5
          RETURNING dados, (codigo_hash = $3) AS valido`,
        [email, tipo, codigoHash],
      )
      const linha = result.rows[0]
      return linha?.valido
        ? { valido: true, dados: linha.dados ?? undefined }
        : { valido: false }
    },
  
  async redefinirSenhaComCodigo(email: string, codigoHash: string, senhaHash: string) {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const resultadoCodigo = await client.query(
          `SELECT codigo_hash, tentativas
             FROM codigos_autenticacao
            WHERE email = $1 AND tipo = 'redefinir_senha'
              AND expira_em > NOW() AND consumido_em IS NULL
            FOR UPDATE`,
          [email],
        )
        const codigo = resultadoCodigo.rows[0]
        if (!codigo || codigo.tentativas >= 5) {
          await client.query('COMMIT')
          return undefined
        }
  
        await client.query(
          `UPDATE codigos_autenticacao SET tentativas = tentativas + 1
            WHERE email = $1 AND tipo = 'redefinir_senha'`,
          [email],
        )
        if (codigo.codigo_hash !== codigoHash) {
          await client.query('COMMIT')
          return undefined
        }
  
        const usuario = await client.query(
          `UPDATE usuarios SET senha_hash = $2
            WHERE email = $1 AND status = 'ativo' AND email_verificado = TRUE
            RETURNING id`,
          [email, senhaHash],
        )
        await client.query(
          `UPDATE codigos_autenticacao SET consumido_em = NOW()
            WHERE email = $1 AND tipo = 'redefinir_senha'`,
          [email],
        )
        const linha = usuario.rows[0]
        if (!linha) {
          await client.query('COMMIT')
          return undefined
        }
  
        await client.query(
          'UPDATE sessoes SET encerrada_em = NOW() WHERE usuario_id = $1 AND encerrada_em IS NULL',
          [linha.id],
        )
        await client.query('COMMIT')
        return email
      } catch (erro) {
        await client.query('ROLLBACK')
        throw erro
      } finally {
        client.release()
      }
    },
  
  async removerCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao) {
      await pool.query('DELETE FROM codigos_autenticacao WHERE email = $1 AND tipo = $2', [email, tipo])
    },
  
  async registrarTentativaAutenticacao(chave: string) {
      await pool.query("DELETE FROM tentativas_autenticacao WHERE criado_em <= NOW() - INTERVAL '1 day'")
      await pool.query('INSERT INTO tentativas_autenticacao (chave) VALUES ($1)', [chave])
    },
  
  async contarTentativasAutenticacao(chave: string, janelaMs: number) {
      const result = await pool.query(
        `SELECT COUNT(*)::int AS total FROM tentativas_autenticacao
          WHERE chave = $1 AND criado_em > NOW() - make_interval(secs => $2::double precision / 1000)`,
        [chave, janelaMs],
      )
      return result.rows[0].total as number
    },
  
  async limparTentativasAutenticacao(chave: string) {
      await pool.query('DELETE FROM tentativas_autenticacao WHERE chave = $1', [chave])
    },
  
  async registrarEventoEnvioEmail(evento: EventoEnvioEmail) {
      await pool.query("DELETE FROM eventos_envio_email WHERE criado_em <= NOW() - INTERVAL '7 days'")
      await pool.query(
        `INSERT INTO eventos_envio_email
           (email_hash, ip_hash, operacao, situacao, categoria, status_http, codigo_provedor,
            mensagem_sanitizada, identificador_provedor, correlacao)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          evento.emailHash,
          evento.ipHash ?? null,
          evento.operacao,
          evento.situacao,
          evento.categoria ?? null,
          evento.statusHttp ?? null,
          evento.codigoProvedor ?? null,
          evento.mensagemSanitizada ?? null,
          evento.identificadorProvedor ?? null,
          evento.correlacao ?? null,
        ],
      )
    },
  
  async contarEventosEnvioEmail(filtro: FiltroEventosEnvioEmail) {
      const result = await pool.query(
        `SELECT COUNT(*)::int AS total FROM eventos_envio_email
          WHERE criado_em > $1
            AND ($2::text IS NULL OR email_hash = $2)
            AND ($3::text IS NULL OR ip_hash = $3)`,
        [filtro.desde, filtro.emailHash ?? null, filtro.ipHash ?? null],
      )
      return result.rows[0].total as number
    },
  }
}
