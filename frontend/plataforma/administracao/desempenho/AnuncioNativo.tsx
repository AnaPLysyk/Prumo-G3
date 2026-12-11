import { useEffect, useState } from 'react'
import { buscarMeuPortfolio, salvarMeuPortfolio, type MeuPortfolio } from '../../autenticacao/sessao'
import { listarBiblioteca, type MidiaDaBiblioteca } from '../../editor/midia/api-de-midia'
import { ANUNCIO_PADRAO, type AnuncioDeEntrada as Configuracao, type WebsiteDocument } from '../../../sites-gerados/documento-do-site/modelo-site'
import { referenciaDaMidia } from '../../../sites-gerados/midia/endereco-de-midia'
import AnuncioDeEntrada from '../../../sites-gerados/componentes/anuncio-de-entrada/AnuncioDeEntrada'

// Anúncio de entrada do site nativo (sem protótipo incorporado): a mesma aba "Anúncio" do Desempenho,
// com formulário próprio que grava no documento do site. Liga/desliga, mídia, textos, botão, duração,
// fecho e frequência; a prévia usa o mesmo componente que abre no site publicado. Nunca publica sozinho.
export default function AnuncioNativo({ endereco, aoGravar }: { endereco: string; aoGravar?: () => void }) {
  const [portfolio, definirPortfolio] = useState<MeuPortfolio | null>(null)
  const [config, definirConfig] = useState<Configuracao>(ANUNCIO_PADRAO)
  const [biblioteca, definirBiblioteca] = useState<MidiaDaBiblioteca[]>([])
  const [situacao, definirSituacao] = useState<'' | 'carregando' | 'gravando' | 'gravado' | 'erro'>('carregando')
  const [erro, definirErro] = useState('')
  const [testando, definirTestando] = useState(false)

  useEffect(() => {
    let ativo = true
    definirSituacao('carregando')
    definirErro('')
    buscarMeuPortfolio(endereco || undefined)
      .then((resultado) => {
        if (!ativo) return
        if (!resultado) { definirSituacao('erro'); definirErro('Não encontrei o site para configurar.'); return }
        definirPortfolio(resultado)
        const website = resultado.conteudo.website as WebsiteDocument | undefined
        definirConfig({ ...ANUNCIO_PADRAO, ...(website?.anuncio ?? {}) })
        definirSituacao('')
      })
      .catch((falha) => { if (ativo) { definirSituacao('erro'); definirErro(falha instanceof Error ? falha.message : 'Falha ao carregar.') } })
    listarBiblioteca().then((b) => { if (ativo) definirBiblioteca(b.itens) }).catch(() => { /* a biblioteca é opcional para digitar a mídia */ })
    return () => { ativo = false }
  }, [endereco])

  const alterar = (parcial: Partial<Configuracao>) => { definirConfig((atual) => ({ ...atual, ...parcial })); definirSituacao('') }

  async function gravar() {
    if (!portfolio) return
    definirSituacao('gravando')
    definirErro('')
    try {
      const website = { ...(portfolio.conteudo.website as WebsiteDocument), anuncio: config }
      const salvo = await salvarMeuPortfolio(portfolio, website, false)
      definirPortfolio(salvo)
      definirSituacao('gravado')
      aoGravar?.()
    } catch (falha) {
      definirSituacao('erro')
      definirErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.')
    }
  }

  if (situacao === 'carregando') return <p role="status" className="comercial__nota des-muted">Carregando o anúncio…</p>
  if (!portfolio) return <p role="alert" className="comercial__nota">{erro || 'Site indisponível.'}</p>

  const midiaAtual = biblioteca.find((m) => referenciaDaMidia(m) === config.midia)
  return (
    <section className="des-gestao des-anuncio" aria-label="Anúncio de entrada">
      <div className="des-gestao__barra">
        <h2 className="comercial__secao">Anúncio de entrada</h2>
        <div className="des-gestao__vistas">
          <button type="button" onClick={() => definirTestando(true)} disabled={!config.midia}>Testar anúncio</button>
        </div>
      </div>
      <p className="comercial__nota des-muted">Abre por cima do site publicado, uma vez conforme a frequência. Não aparece durante a edição. Os dados são salvos no rascunho; publique o site para valer para quem visita.</p>

      <div className="des-anuncio__campos">
        <label className="comercial__marcar des-anuncio__ligar">
          <input type="checkbox" checked={config.ativo} onChange={(e) => alterar({ ativo: e.target.checked })} />
          <span>Exibir o anúncio ao abrir o site publicado</span>
        </label>

        <label>Mídia (foto ou vídeo da biblioteca)
          <select value={config.midia} onChange={(e) => alterar({ midia: e.target.value })}>
            <option value="">Sem mídia</option>
            {biblioteca.map((m) => <option key={m.id} value={referenciaDaMidia(m)}>{m.nome} {m.categoria === 'video' ? '(vídeo)' : '(foto)'}</option>)}
          </select>
        </label>

        <label>Título
          <input type="text" value={config.titulo} maxLength={120} onChange={(e) => alterar({ titulo: e.target.value })} placeholder="Ex.: Gunzel Barber" />
        </label>

        <label>Texto
          <textarea value={config.texto} maxLength={400} onChange={(e) => alterar({ texto: e.target.value })} placeholder="Mensagem curta que aparece sobre a mídia." />
        </label>

        <label>Botão — rótulo
          <input type="text" value={config.botao?.rotulo ?? ''} maxLength={60} onChange={(e) => alterar({ botao: { rotulo: e.target.value, link: config.botao?.link ?? '' } })} placeholder="Ex.: Agendar horário" />
        </label>

        <label>Botão — link
          <input type="text" value={config.botao?.link ?? ''} onChange={(e) => alterar({ botao: { rotulo: config.botao?.rotulo ?? '', link: e.target.value } })} placeholder="https://… ou #secao" />
        </label>

        <label>Duração (segundos)
          <input type="number" min={5} max={60} value={config.duracaoSegundos} onChange={(e) => alterar({ duracaoSegundos: Math.max(5, Math.min(60, Number(e.target.value) || 8)) })} />
        </label>

        <label>Fechamento
          <select value={config.fechamento} onChange={(e) => alterar({ fechamento: e.target.value as Configuracao['fechamento'] })}>
            <option value="ambos">Automático e botão Pular</option>
            <option value="automatico">Só automático (ao fim da duração)</option>
            <option value="manual">Só pelo botão Pular</option>
          </select>
        </label>

        <label>Frequência
          <select value={config.frequencia} onChange={(e) => alterar({ frequencia: e.target.value as Configuracao['frequencia'] })}>
            <option value="sessao">Uma vez por visita</option>
            <option value="dia">Uma vez por dia</option>
            <option value="sempre">A cada abertura</option>
          </select>
        </label>

        <label>Momento
          <input type="text" value="Na entrada do site" readOnly aria-readonly="true" />
        </label>
      </div>

      {midiaAtual && <p className="comercial__nota des-muted">Mídia selecionada: {midiaAtual.nome}.</p>}

      <div className="des-gestao__salvar" role="group" aria-label="Salvar o anúncio no site">
        <button type="button" className="des-gestao__principal" disabled={situacao === 'gravando'} onClick={gravar}>{situacao === 'gravando' ? 'Salvando…' : 'Salvar no rascunho do site'}</button>
        {situacao === 'gravado' && <span role="status">Salvo no rascunho. Publique o site para valer para quem visita.</span>}
        {situacao === 'erro' && <span role="alert">{erro}</span>}
      </div>

      {testando && <AnuncioDeEntrada anuncio={config} endereco={endereco} forcar aoFechar={() => definirTestando(false)} />}
    </section>
  )
}