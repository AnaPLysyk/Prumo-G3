import type { IntervaloSite } from '../../../sites-gerados/monitoramento/desempenho-periodo.js'
import { Pool } from 'pg'
import { resumirEventos, type EventoSite, type ResumoEventoSite } from '../../../sites-gerados/monitoramento/desempenho-tipos.js'
import type { FiltroContatos, MensagemContato } from '../../contratos.js'
import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { mapearContato } from './mapeadores.js'

// Atividade dos sites: acessos medidos e mensagens do formulário de contato.
export function atividadeDosSitesPostgres(pool: Pool, repo: RepositorioPlataforma) {
  

  return {
  async registrarEventoSite(e:EventoSite){await pool.query('INSERT INTO eventos_desempenho_site (portfolio_id,id,visita,tipo,rotulo,origem,detalhe,criado_em,canal_id,duracao_ms,componente_id,pagina_id,acao) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT DO NOTHING',[e.portfolioId,e.id,e.visita,e.tipo,e.rotulo,e.origem,e.detalhe??null,e.criadoEm,e.canalId??null,e.duracaoMs??null,e.componenteId??null,e.paginaId??null,e.acao??null])},
  
  async resumoEventoSite(ids:string[],intervalos:IntervaloSite[],detalhes:boolean,limiteRegistros=100):Promise<ResumoEventoSite>{
      if(!ids.length)return resumirEventos([])
      const p=[ids,intervalos.map(i=>i.inicio),intervalos.map(i=>i.fim)],where='portfolio_id = ANY($1::uuid[]) AND EXISTS (SELECT 1 FROM unnest($2::timestamptz[],$3::timestamptz[]) AS janela(inicio,fim) WHERE criado_em >= janela.inicio AND criado_em < janela.fim)'
      const metricas="count(*) FILTER (WHERE tipo='acesso')::int AS acessos,count(DISTINCT (portfolio_id,visita)) FILTER (WHERE tipo='acesso')::int AS visitantes,count(*) FILTER (WHERE tipo='interacao')::int AS interacoes,count(*) FILTER (WHERE tipo='pedido')::int AS pedidos,count(*) FILTER (WHERE tipo IN ('pedido','whatsapp'))::int AS \"contatosWhatsapp\", round((sum(duracao_ms) FILTER (WHERE tipo='permanencia'))::numeric / nullif(count(DISTINCT (portfolio_id,visita)) FILTER (WHERE tipo='permanencia'),0))::int AS \"tempoMedioMs\""
      const [total,dias,horas,origens,acoes,registros,contatos,tempo,medicoes]=await Promise.all([
        pool.query("SELECT count(*) FILTER (WHERE tipo='acesso')::int AS acessos,count(DISTINCT (portfolio_id,visita)) FILTER (WHERE tipo='acesso')::int AS visitantes,count(*) FILTER (WHERE tipo='interacao')::int AS interacoes,count(*) FILTER (WHERE tipo='pedido')::int AS pedidos,count(*) FILTER (WHERE tipo IN ('pedido','whatsapp'))::int AS \"contatosWhatsapp\" FROM eventos_desempenho_site WHERE "+where,p),
        pool.query("SELECT to_char((SELECT janela.inicio FROM unnest($2::timestamptz[],$3::timestamptz[]) AS janela(inicio,fim) WHERE criado_em >= janela.inicio AND criado_em < janela.fim LIMIT 1) AT TIME ZONE 'America/Sao_Paulo','YYYY-MM-DD') AS dia,"+metricas+" FROM eventos_desempenho_site WHERE "+where+" GROUP BY 1 ORDER BY 1",p),
        pool.query("SELECT extract(hour FROM criado_em AT TIME ZONE 'America/Sao_Paulo')::int AS hora,"+metricas+" FROM eventos_desempenho_site WHERE "+where+" GROUP BY 1 ORDER BY 1",p),
        pool.query("SELECT origem AS rotulo,count(*)::int AS quantidade FROM (SELECT DISTINCT ON (portfolio_id,visita) origem FROM eventos_desempenho_site WHERE "+where+" AND tipo='acesso' ORDER BY portfolio_id,visita,criado_em,id) primeiras GROUP BY 1 ORDER BY 2 DESC",p),
        pool.query("SELECT rotulo,count(*)::int AS quantidade FROM eventos_desempenho_site WHERE "+where+" AND tipo='interacao' GROUP BY 1 ORDER BY 2 DESC LIMIT 30",p),
        detalhes?pool.query("SELECT id,criado_em AS criadoem,detalhe FROM eventos_desempenho_site WHERE "+where+" AND tipo='pedido' AND detalhe IS NOT NULL ORDER BY criado_em DESC,id LIMIT $4",[...p,limiteRegistros]):Promise.resolve({rows:[]}),
        detalhes?pool.query("SELECT id,criado_em AS criadoem,origem,tipo,canal_id FROM eventos_desempenho_site WHERE "+where+" AND tipo IN ('pedido','whatsapp') ORDER BY criado_em DESC,id LIMIT $4",[...p,limiteRegistros]):Promise.resolve({rows:[]}),
        pool.query("SELECT round(avg(ms))::int AS \"tempoMedioMs\",count(*)::int AS \"sessoesComTempo\" FROM (SELECT sum(duracao_ms) AS ms FROM eventos_desempenho_site WHERE "+where+" AND tipo='permanencia' GROUP BY portfolio_id,visita) t",p),
        detalhes?pool.query("SELECT pagina_id AS \"paginaId\",componente_id AS \"componenteId\",acao,count(*)::int AS quantidade,COALESCE(sum(duracao_ms),0)::float8 AS \"duracaoMs\" FROM eventos_desempenho_site WHERE "+where+" AND componente_id IS NOT NULL AND pagina_id IS NOT NULL AND acao IS NOT NULL GROUP BY 1,2,3",p):Promise.resolve({rows:[]})
      ])
      return {...total.rows[0],...tempo.rows[0],medicoes:medicoes.rows,dias:dias.rows,horas:horas.rows,contatos:contatos.rows.map(r=>({id:r.id,criadoEm:new Date(r.criadoem).toISOString(),origem:r.origem,canalId:r.canal_id??undefined,tipo:r.tipo})),origens:origens.rows,acoes:acoes.rows,registros:registros.rows.map(r=>({id:r.id,detalhe:r.detalhe,criadoEm:new Date(r.criadoem).toISOString()}))}
    },
  
  async criarContato(contato: MensagemContato) {
      await pool.query(
        `INSERT INTO mensagens_contato (id, portfolio_id, nome, email, mensagem, ip_hash, criada_em, aviso_enviado)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [contato.id, contato.portfolioId, contato.nome, contato.email, contato.mensagem, contato.ipHash, contato.criadaEm, contato.avisoEnviado],
      )
    },
  
  async buscarContato(id: string) {
      const result = await pool.query('SELECT * FROM mensagens_contato WHERE id = $1', [id])
      return result.rows[0] ? mapearContato(result.rows[0]) : undefined
    },
  
  async listarContatos(portfolioId: string, limite: number, deslocamento: number) {
      const itens = await pool.query(
        'SELECT * FROM mensagens_contato WHERE portfolio_id = $1 ORDER BY criada_em DESC, id LIMIT $2 OFFSET $3',
        [portfolioId, limite, deslocamento],
      )
      const total = await pool.query('SELECT COUNT(*)::int AS total FROM mensagens_contato WHERE portfolio_id = $1', [portfolioId])
      return { itens: itens.rows.map(mapearContato), total: total.rows[0].total as number }
    },
  
  async contarContatos(filtro: FiltroContatos) {
      const result = await pool.query(
        `SELECT COUNT(*)::int AS total FROM mensagens_contato
          WHERE criada_em > $1
            AND ($2::uuid IS NULL OR portfolio_id = $2)
            AND ($3::text IS NULL OR ip_hash = $3)
            AND ($4::boolean IS NOT TRUE OR aviso_enviado)`,
        [filtro.desde, filtro.portfolioId ?? null, filtro.ipHash ?? null, filtro.apenasComAviso ?? null],
      )
      return result.rows[0].total as number
    },
  
  async definirContatoLido(id: string, lida: boolean) {
      const result = await pool.query(
        'UPDATE mensagens_contato SET lida_em = CASE WHEN $2::boolean THEN COALESCE(lida_em, NOW()) ELSE NULL END WHERE id = $1 RETURNING *',
        [id, lida],
      )
      return result.rows[0] ? mapearContato(result.rows[0]) : undefined
    },
  
  async marcarAvisoDeContatoEnviado(id: string) {
      await pool.query('UPDATE mensagens_contato SET aviso_enviado = TRUE WHERE id = $1', [id])
    },
  }
}
