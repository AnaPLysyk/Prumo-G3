import { nomeDoSite, alteracoesNoResumo, type ResumoDeSitePersistido } from '../../../sites-gerados/publicacao/resumo-de-site.js'
import type { DominioPersonalizado } from '../../../sites-gerados/publicacao/dominios/tipos-de-dominio.js'
import { Pool } from 'pg'
import type { ContagemDeSites, DestinoDoSalvamento, LinhaDeExemplo, LinhaDeSiteAdministrativo, SuspensaoDeSite, PortfolioUsuario } from '../../contratos.js'
import { DOMINIO_DAS_CONTAS_DE_EXEMPLO } from '../../contratos.js'
import type { PortfolioDocument } from '../../tipos.js'
import type { MetadadosPortfolioPublicado, RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { comVersaoPublicada } from '../apoio-do-repositorio.js'
import { mapearPortfolio, mapearSuspensaoDeSite } from './mapeadores.js'

// Sites: rascunho, publicação, endereços, exemplos e suspensão de sites.

function mapearDominio(linha: any): DominioPersonalizado {
  return {
    id: linha.id,
    portfolioId: linha.portfolio_id,
    usuarioId: linha.usuario_id,
    nome: linha.nome,
    tipoDominio: linha.tipo_dominio,
    codigoVerificacao: linha.codigo_verificacao,
    statusVerificacao: linha.status_verificacao,
    statusCertificado: linha.status_certificado,
    idProvedor: linha.id_provedor ?? undefined,
    ehPrincipal: linha.eh_principal,
    redirecionaPara: linha.redireciona_para ?? undefined,
    ultimaFalha: linha.ultima_falha ?? undefined,
    criadoEm: linha.criado_em?.toISOString?.() ?? linha.criado_em,
    atualizadoEm: linha.atualizado_em?.toISOString?.() ?? linha.atualizado_em,
  }
}

export function sitesPostgres(pool: Pool, repo: RepositorioPlataforma) {
  async function gravarPortfolio(
      executor: { query: Pool['query'] },
      usuarioId: string,
      revisaoEsperada: number,
      conteudo: PortfolioDocument,
      destino: DestinoDoSalvamento,
      endereco?: string,
    ) {
      // Cada destino muda só o que precisa: o rascunho (conteudo) sempre; a versão publicada só ao publicar.
      const alteracoesDaPublicacao: Record<DestinoDoSalvamento, string> = {
        rascunho: '',
        publicar: ', conteudo_publicado = $3, publicado = true',
        despublicar: ', conteudo_publicado = NULL, publicado = false',
        assistente: `, conteudo_publicado = CASE WHEN conteudo_publicado IS NULL THEN NULL
                       ELSE jsonb_set(conteudo_publicado, '{assistant}', $3::jsonb -> 'assistant') END`,
      }
      const result = await executor.query(
        `UPDATE portfolios
         SET conteudo = $3, revisao = revisao + 1, atualizado_em = NOW()${alteracoesDaPublicacao[destino]}
         WHERE id = (SELECT id FROM portfolios WHERE usuario_id = $1 AND ($4::text IS NULL OR endereco = $4)
                     ORDER BY criado_em, id LIMIT 1)
           AND revisao = $2
         RETURNING *`,
        [usuarioId, revisaoEsperada, conteudo, endereco ?? null],
      )
      if (result.rows[0]) return mapearPortfolio(result.rows[0])
      const atual = await repo.buscarPortfolioPorUsuario(usuarioId, endereco)
      if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
      throw new Error('CONFLITO_REVISAO')
    }

  return {
  async buscarPortfolioPorUsuario(usuarioId: string, endereco?: string) {
      const result = await pool.query(
        `SELECT * FROM portfolios WHERE usuario_id = $1 AND ($2::text IS NULL OR endereco = $2)
         ORDER BY criado_em, id LIMIT 1`,
        [usuarioId, endereco ?? null],
      )
      return result.rows[0] ? mapearPortfolio(result.rows[0]) : undefined
    },
  
  async listarResumosDoUsuario(usuarioId:string):Promise<ResumoDeSitePersistido[]>{
      const result=await pool.query("SELECT id,endereco,publicado,em_exemplos,atualizado_em,conteudo->'website'->>'nome' AS nome_site,conteudo->'profile'->>'name' AS nome_perfil,conteudo->'prototypeState' AS estado,conteudo_publicado->'prototypeState' AS estado_publicado,COALESCE(conteudo_publicado ? 'prototypeState',false) AS publicado_tem_estado,COALESCE((conteudo - 'prototypeState')=(conteudo_publicado - 'prototypeState'),false) AS outros_iguais FROM portfolios WHERE usuario_id=$1 ORDER BY criado_em,id",[usuarioId])
      return result.rows.map(l=>({id:l.id,endereco:l.endereco,publicado:l.publicado,emExemplos:l.em_exemplos,atualizadoEm:l.atualizado_em.toISOString(),nome:nomeDoSite(l.nome_site,l.estado?.ana_portfolio_editor_v106,l.nome_perfil),alteracoesNaoPublicadas:alteracoesNoResumo(l.outros_iguais,l.estado??undefined,l.estado_publicado,l.publicado_tem_estado)}))
    },
  
  async listarPortfoliosDoUsuario(usuarioId: string) {
      const result = await pool.query('SELECT * FROM portfolios WHERE usuario_id = $1 ORDER BY criado_em, id', [usuarioId])
      return result.rows.map(mapearPortfolio)
    },
  
  async criarPortfolio(portfolio: PortfolioUsuario, limiteDeSites?: number) {
      const cliente = await pool.connect()
      try {
        await cliente.query('BEGIN')
        if (limiteDeSites !== undefined) {
          // Trava a linha da conta: duas criações simultâneas esperam uma pela outra e a contagem fica correta.
          await cliente.query('SELECT id FROM usuarios WHERE id = $1 FOR UPDATE', [portfolio.usuarioId])
          const contagem = await cliente.query('SELECT COUNT(*)::int AS total FROM portfolios WHERE usuario_id = $1', [portfolio.usuarioId])
          if (contagem.rows[0].total >= limiteDeSites) throw new Error('LIMITE_DE_SITES')
        }
        const aliasExistente = await cliente.query('SELECT 1 FROM aliases_endereco WHERE endereco = $1 LIMIT 1', [portfolio.endereco])
        if (aliasExistente.rows[0]) throw new Error('ENDERECO_EM_USO')
        await cliente.query(
          `INSERT INTO portfolios (id, usuario_id, endereco, conteudo, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [portfolio.id, portfolio.usuarioId, portfolio.endereco, portfolio.conteudo, portfolio.conteudoPublicado ?? null,
            portfolio.publicado, portfolio.emExemplos, portfolio.revisao, portfolio.atualizadoEm],
        )
        await cliente.query('COMMIT')
      } catch (error: any) {
        await cliente.query('ROLLBACK')
        if (error.code === '23505') throw new Error('ENDERECO_EM_USO')
        throw error
      } finally {
        cliente.release()
      }
    },
  
  async excluirPortfolio(usuarioId: string, endereco: string) {
      await pool.query('DELETE FROM portfolios WHERE usuario_id = $1 AND endereco = $2', [usuarioId, endereco])
    },
  
  async buscarPortfolioPorEndereco(endereco: string) {
      const result = await pool.query('SELECT * FROM portfolios WHERE endereco = $1', [endereco])
      return result.rows[0] ? mapearPortfolio(result.rows[0]) : undefined
    },
  
  async buscarMetadadosPortfolioPublicado(endereco: string): Promise<MetadadosPortfolioPublicado | undefined> {
      const colunas = 'p.id, p.usuario_id, p.endereco, p.revisao, p.atualizado_em, p.em_exemplos'
      const direto = await pool.query(`SELECT ${colunas} FROM portfolios p WHERE p.endereco = $1 AND p.publicado = true AND p.conteudo_publicado IS NOT NULL`, [endereco])
      const linha = direto.rows[0] ?? (await pool.query(`SELECT ${colunas} FROM aliases_endereco a JOIN portfolios p ON p.id = a.portfolio_id WHERE a.endereco = $1 AND p.publicado = true AND p.conteudo_publicado IS NOT NULL`, [endereco])).rows[0]
      if (!linha) return undefined
      return { id:linha.id, usuarioId:linha.usuario_id, endereco:linha.endereco, revisao:linha.revisao, atualizadoEm:linha.atualizado_em.toISOString(), emExemplos:Boolean(linha.em_exemplos) }
    },
  
  async buscarPortfolioPublicado(endereco: string) {
      // Não lê o rascunho (conteudo): a leitura pública só usa a versão publicada, e o rascunho pode ser grande.
      const colunas = 'id, usuario_id, endereco, conteudo_publicado, publicado, em_exemplos, revisao, atualizado_em'
      const result = await pool.query(
        `SELECT ${colunas} FROM portfolios WHERE endereco = $1 AND publicado = true AND conteudo_publicado IS NOT NULL`,
        [endereco],
      )
      if (result.rows[0]) return comVersaoPublicada(mapearPortfolio(result.rows[0]))
      // Endereço antigo (alias): resolve para o site atual, desde que ele continue publicado.
      const porAlias = await pool.query(
        `SELECT ${colunas.split(', ').map((coluna) => `p.${coluna}`).join(', ')}
           FROM aliases_endereco a JOIN portfolios p ON p.id = a.portfolio_id
          WHERE a.endereco = $1 AND p.publicado = true AND p.conteudo_publicado IS NOT NULL`,
        [endereco],
      )
      return porAlias.rows[0] ? comVersaoPublicada(mapearPortfolio(porAlias.rows[0])) : undefined
    },
  
  async enderecoDisponivel(endereco: string, portfolioId?: string) {
      const emSite = await pool.query(
        'SELECT 1 FROM portfolios WHERE endereco = $1 AND ($2::uuid IS NULL OR id <> $2) LIMIT 1',
        [endereco, portfolioId ?? null],
      )
      if (emSite.rows[0]) return false
      const emAlias = await pool.query(
        'SELECT 1 FROM aliases_endereco WHERE endereco = $1 AND ($2::uuid IS NULL OR portfolio_id <> $2) LIMIT 1',
        [endereco, portfolioId ?? null],
      )
      return !emAlias.rows[0]
    },
  
  async renomearEndereco(usuarioId: string, enderecoAtual: string | undefined, novoEndereco: string) {
      const cliente = await pool.connect()
      try {
        await cliente.query('BEGIN')
        // Trava pelo endereço desejado: duas contas disputando o mesmo endereço esperam uma pela outra,
        // e a checagem de site/alias acontece sempre depois da troca anterior estar gravada.
        await cliente.query('SELECT pg_advisory_xact_lock(hashtext($1))', [novoEndereco])
        const alvo = await cliente.query(
          `SELECT * FROM portfolios WHERE usuario_id = $1 AND ($2::text IS NULL OR endereco = $2)
           ORDER BY criado_em, id LIMIT 1 FOR UPDATE`,
          [usuarioId, enderecoAtual ?? null],
        )
        const atual = alvo.rows[0]
        if (!atual) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
        if (atual.endereco === novoEndereco) {
          await cliente.query('COMMIT')
          return mapearPortfolio(atual)
        }
        const ocupado = await cliente.query('SELECT 1 FROM portfolios WHERE endereco = $1 AND id <> $2 LIMIT 1', [novoEndereco, atual.id])
        if (ocupado.rows[0]) throw new Error('ENDERECO_EM_USO')
        const alias = (await cliente.query('SELECT portfolio_id FROM aliases_endereco WHERE endereco = $1', [novoEndereco])).rows[0]
        if (alias && alias.portfolio_id !== atual.id) throw new Error('ENDERECO_EM_USO')
        // Alias próprio do mesmo endereço é absorvido; o endereço antigo fica reservado para este site.
        if (alias) await cliente.query('DELETE FROM aliases_endereco WHERE endereco = $1', [novoEndereco])
        await cliente.query(
          'INSERT INTO aliases_endereco (endereco, portfolio_id, usuario_id) VALUES ($1, $2, $3)',
          [atual.endereco, atual.id, usuarioId],
        )
        const salvo = await cliente.query('UPDATE portfolios SET endereco = $2 WHERE id = $1 RETURNING *', [atual.id, novoEndereco])
        await cliente.query('COMMIT')
        return mapearPortfolio(salvo.rows[0])
      } catch (erro: any) {
        await cliente.query('ROLLBACK')
        if (erro.code === '23505') throw new Error('ENDERECO_EM_USO')
        throw erro
      } finally {
        cliente.release()
      }
    },
  
  async listarAliases(portfolioId: string) {
      const resultado = await pool.query(
        'SELECT endereco FROM aliases_endereco WHERE portfolio_id = $1 ORDER BY criado_em, endereco',
        [portfolioId],
      )
      return resultado.rows.map((linha) => linha.endereco as string)
    },
  
  async salvarPortfolio(
      usuarioId: string,
      revisaoEsperada: number,
      conteudo: PortfolioDocument,
      destino: DestinoDoSalvamento,
      endereco?: string,
      limiteDePublicados?: number,
    ) {
      if (destino !== 'publicar' || limiteDePublicados === undefined) {
        return gravarPortfolio(pool, usuarioId, revisaoEsperada, conteudo, destino, endereco)
      }
      const cliente = await pool.connect()
      try {
        await cliente.query('BEGIN')
        // Trava a linha da conta: duas publicações simultâneas esperam uma pela outra e a contagem fica correta.
        await cliente.query('SELECT id FROM usuarios WHERE id = $1 FOR UPDATE', [usuarioId])
        const alvo = await cliente.query(
          `SELECT publicado FROM portfolios WHERE usuario_id = $1 AND ($2::text IS NULL OR endereco = $2)
           ORDER BY criado_em, id LIMIT 1`,
          [usuarioId, endereco ?? null],
        )
        if (alvo.rows[0] && !alvo.rows[0].publicado) {
          const contagem = await cliente.query('SELECT COUNT(*)::int AS total FROM portfolios WHERE usuario_id = $1 AND publicado', [usuarioId])
          if (contagem.rows[0].total >= limiteDePublicados) throw new Error('LIMITE_DE_PUBLICACAO')
        }
        const salvo = await gravarPortfolio(cliente, usuarioId, revisaoEsperada, conteudo, destino, endereco)
        await cliente.query('COMMIT')
        return salvo
      } catch (erro) {
        await cliente.query('ROLLBACK')
        throw erro
      } finally {
        cliente.release()
      }
    },
  
  async definirEmExemplos(usuarioId: string, valor: boolean, endereco?: string) {
      // Não mexe em revisao nem em conteudo: é uma escolha da dona, separada da edição do site.
      const result = await pool.query(
        `UPDATE portfolios SET em_exemplos = $2
          WHERE id = (SELECT id FROM portfolios WHERE usuario_id = $1 AND ($3::text IS NULL OR endereco = $3)
                      ORDER BY criado_em, id LIMIT 1)`,
        [usuarioId, valor, endereco ?? null],
      )
      if (result.rowCount === 0) throw new Error('PORTFOLIO_NAO_ENCONTRADO')
    },
  
  async listarExemplos(): Promise<LinhaDeExemplo[]> {
      const result = await pool.query(
        `SELECT p.endereco,
                p.usuario_id,
                p.atualizado_em,
                (u.papel = 'administradora') AS eh_administradora,
                (u.email LIKE $1) AS eh_conta_de_exemplo,
                p.conteudo_publicado->'profile'->>'name' AS nome_do_perfil,
                p.conteudo_publicado->'website'->>'nome' AS nome_do_site,
                p.conteudo_publicado->'website'->>'tipo' AS tipo_do_site,
                p.conteudo_publicado->'prototypeState'->>'ana_portfolio_editor_v106' AS estado_do_editor
           FROM portfolios p
           JOIN usuarios u ON u.id = p.usuario_id
          WHERE p.publicado AND p.conteudo_publicado IS NOT NULL AND u.status = 'ativo' AND p.em_exemplos
          ORDER BY (u.papel = 'administradora') DESC, p.atualizado_em DESC
        `,
        [`%@${DOMINIO_DAS_CONTAS_DE_EXEMPLO}`],
      )
      return result.rows.map((linha): LinhaDeExemplo => ({
        usuarioId: linha.usuario_id,
        endereco: linha.endereco,
        atualizadoEm: linha.atualizado_em.toISOString(),
        ehAdministradora: linha.eh_administradora,
        ehContaDeExemplo: linha.eh_conta_de_exemplo,
        nomeDoPerfil: linha.nome_do_perfil ?? undefined,
        nomeDoSite: linha.nome_do_site ?? undefined,
        tipoDoSite: linha.tipo_do_site ?? undefined,
        estadoDoEditor: linha.estado_do_editor ?? undefined,
      }))
    },
  
  async contarSitesPorUsuario() {
      const result = await pool.query(
        `SELECT usuario_id, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE publicado)::int AS publicados
           FROM portfolios GROUP BY usuario_id`,
      )
      const contagem: Record<string, ContagemDeSites> = {}
      for (const linha of result.rows) contagem[linha.usuario_id] = { total: linha.total, publicados: linha.publicados }
      return contagem
    },
  
  async listarSitesAdministrativos() {
      // O nome e o tipo ficam dentro do JSON do documento; o conteúdo inteiro não sai do banco.
      const resultado = await pool.query(
        `SELECT id, usuario_id, endereco, publicado, criado_em, atualizado_em,
                COALESCE(NULLIF(conteudo->'website'->>'nome', ''), NULLIF(conteudo->'profile'->>'name', ''), endereco) AS nome,
                COALESCE(NULLIF(conteudo->'website'->>'tipo', ''), 'portfolio') AS tipo
           FROM portfolios ORDER BY criado_em DESC`,
      )
      return resultado.rows.map((linha): LinhaDeSiteAdministrativo => ({
        id: linha.id, usuarioId: linha.usuario_id, endereco: linha.endereco, nome: linha.nome, tipo: linha.tipo,
        publicado: linha.publicado, criadoEm: linha.criado_em.toISOString(), atualizadoEm: linha.atualizado_em.toISOString(),
      }))
    },
  
  async buscarSuspensaoDeSite(portfolioId: string) {
      const linha = (await pool.query('SELECT * FROM sites_suspensos WHERE portfolio_id = $1', [portfolioId])).rows[0]
      return linha ? mapearSuspensaoDeSite(linha) : undefined
    },
  
  async listarSuspensoesDeSites() {
      const resultado = await pool.query('SELECT * FROM sites_suspensos ORDER BY suspenso_em DESC')
      return resultado.rows.map(mapearSuspensaoDeSite)
    },
  
  async salvarSuspensaoDeSite(suspensao: SuspensaoDeSite) {
      await pool.query(
        `INSERT INTO sites_suspensos (portfolio_id, motivo, suspenso_por, suspenso_em, reativado_em, reativado_por, justificativa_reativacao)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (portfolio_id) DO UPDATE SET motivo = EXCLUDED.motivo, suspenso_por = EXCLUDED.suspenso_por,
                                                  suspenso_em = EXCLUDED.suspenso_em, reativado_em = EXCLUDED.reativado_em,
                                                  reativado_por = EXCLUDED.reativado_por,
                                                  justificativa_reativacao = EXCLUDED.justificativa_reativacao`,
        [suspensao.portfolioId, suspensao.motivo, suspensao.suspensoPor ?? null, suspensao.suspensoEm,
          suspensao.reativadoEm ?? null, suspensao.reativadoPor ?? null, suspensao.justificativaReativacao ?? null],
      )
    },

  // --- Dominios personalizados ---

  async criarDominioPersonalizado(dominio: DominioPersonalizado) {
      try {
        await pool.query(
          `INSERT INTO dominios_personalizados (id, portfolio_id, usuario_id, nome, tipo_dominio, codigo_verificacao, status_verificacao, status_certificado, id_provedor, eh_principal, redireciona_para, ultima_falha, criado_em, atualizado_em)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [dominio.id, dominio.portfolioId, dominio.usuarioId, dominio.nome, dominio.tipoDominio, dominio.codigoVerificacao, dominio.statusVerificacao, dominio.statusCertificado, dominio.idProvedor ?? null, dominio.ehPrincipal, dominio.redirecionaPara ?? null, dominio.ultimaFalha ?? null, dominio.criadoEm, dominio.atualizadoEm],
        )
      } catch (err: any) {
        if (err.code === '23505') throw new Error('DOMINIO_EM_USO')
        throw err
      }
    },

  async buscarDominioPersonalizado(id: string) {
      const resultado = await pool.query('SELECT * FROM dominios_personalizados WHERE id = $1', [id])
      return resultado.rows[0] ? mapearDominio(resultado.rows[0]) : undefined
    },

  async buscarDominioPorNome(nome: string) {
      const resultado = await pool.query('SELECT * FROM dominios_personalizados WHERE LOWER(nome) = LOWER($1)', [nome])
      return resultado.rows[0] ? mapearDominio(resultado.rows[0]) : undefined
    },

  async buscarPortfolioPorDominio(nomeDominio: string) {
      const resultado = await pool.query(
        `SELECT p.* FROM portfolios p
         JOIN dominios_personalizados d ON d.portfolio_id = p.id
         WHERE LOWER(d.nome) = LOWER($1) AND d.status_verificacao = 'verificado' AND p.publicado = true`,
        [nomeDominio],
      )
      return resultado.rows[0] ? mapearPortfolio(resultado.rows[0]) : undefined
    },

  async listarDominiosDoPortfolio(portfolioId: string) {
      const resultado = await pool.query('SELECT * FROM dominios_personalizados WHERE portfolio_id = $1 ORDER BY criado_em', [portfolioId])
      return resultado.rows.map(mapearDominio)
    },

  async listarDominiosDoUsuario(usuarioId: string) {
      const resultado = await pool.query('SELECT * FROM dominios_personalizados WHERE usuario_id = $1 ORDER BY criado_em', [usuarioId])
      return resultado.rows.map(mapearDominio)
    },

  async listarTodosDominios() {
      const resultado = await pool.query('SELECT * FROM dominios_personalizados ORDER BY criado_em DESC')
      return resultado.rows.map(mapearDominio)
    },

  async atualizarDominioPersonalizado(id: string, atualizacoes: Partial<Pick<DominioPersonalizado, 'statusVerificacao' | 'statusCertificado' | 'idProvedor' | 'ehPrincipal' | 'redirecionaPara' | 'ultimaFalha' | 'atualizadoEm'>>) {
      const campos: string[] = []
      const valores: any[] = []
      let i = 1
      if (atualizacoes.statusVerificacao !== undefined) { campos.push(`status_verificacao = $${i}`); valores.push(atualizacoes.statusVerificacao); i++ }
      if (atualizacoes.statusCertificado !== undefined) { campos.push(`status_certificado = $${i}`); valores.push(atualizacoes.statusCertificado); i++ }
      if (atualizacoes.idProvedor !== undefined) { campos.push(`id_provedor = $${i}`); valores.push(atualizacoes.idProvedor); i++ }
      if (atualizacoes.ehPrincipal !== undefined) { campos.push(`eh_principal = $${i}`); valores.push(atualizacoes.ehPrincipal); i++ }
      if (atualizacoes.redirecionaPara !== undefined) { campos.push(`redireciona_para = $${i}`); valores.push(atualizacoes.redirecionaPara); i++ }
      if (atualizacoes.ultimaFalha !== undefined) { campos.push(`ultima_falha = $${i}`); valores.push(atualizacoes.ultimaFalha); i++ }
      campos.push(`atualizado_em = NOW()`)
      valores.push(id)
      const resultado = await pool.query(
        `UPDATE dominios_personalizados SET ${campos.join(', ')} WHERE id = $${i} RETURNING *`,
        valores,
      )
      return resultado.rows[0] ? mapearDominio(resultado.rows[0]) : undefined
    },

  async removerDominioPersonalizado(id: string) {
      const resultado = await pool.query('DELETE FROM dominios_personalizados WHERE id = $1', [id])
      return (resultado.rowCount ?? 0) > 0
    },

  async contarDominiosDoUsuario(usuarioId: string) {
      const resultado = await pool.query(
        `SELECT COUNT(*)::int AS total FROM dominios_personalizados WHERE usuario_id = $1`,
        [usuarioId],
      )
      return resultado.rows[0].total
    },

  async contarDominiosDoPortfolio(portfolioId: string) {
      const resultado = await pool.query(
        `SELECT COUNT(*)::int AS total FROM dominios_personalizados WHERE portfolio_id = $1`,
        [portfolioId],
      )
      return resultado.rows[0].total
    },

  async definirDominioPrincipal(portfolioId: string, dominioId: string) {
      await pool.query(
        `UPDATE dominios_personalizados SET eh_principal = (id = $2), atualizado_em = NOW() WHERE portfolio_id = $1`,
        [portfolioId, dominioId],
      )
    },
  }
}
