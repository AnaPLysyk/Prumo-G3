import { caminhoPublico } from '../../../../backend/sites-gerados/publicacao/endereco-publico'
import { useEffect, useRef, useState } from 'react'
import { alterarEnderecoPublico, consultarEnderecoPublico, type MeuPortfolio } from '../../autenticacao/sessao'

interface Props {
  portfolio: MeuPortfolio
  // O editor é remontado quando o endereço muda (key no App); por isso as alterações pendentes são
  // salvas como rascunho antes da troca, e nada que a pessoa escreveu se perde.
  temAlteracoesNaoSalvas: boolean
  salvarRascunho: () => Promise<MeuPortfolio | null>
  aoAlterado: (portfolio: MeuPortfolio) => void
}

interface Consulta {
  endereco: string
  disponivel: boolean
  problema: string | null
}

// Endereço público do site (/p/endereco): editar, pré-visualizar, conferir disponibilidade e trocar.
// Os links antigos continuam funcionando como atalhos do mesmo site.
export default function EnderecoDoSite({ portfolio, temAlteracoesNaoSalvas, salvarRascunho, aoAlterado }: Props) {
  const [texto, setTexto] = useState(portfolio.endereco)
  const [consulta, setConsulta] = useState<Consulta | null>(null)
  const [consultando, setConsultando] = useState(false)
  const [aplicando, setAplicando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')
  // O formulário só aparece quando a pessoa clica em "Alterar endereço"; ler ou clicar no endereço não abre nada.
  const [editando, setEditando] = useState(false)
  const temporizador = useRef<number | undefined>(undefined)

  useEffect(() => {
    setTexto(portfolio.endereco)
    setConsulta(null)
  }, [portfolio.endereco])

  // Conferência com espera curta: só consulta quando o texto difere do endereço atual.
  useEffect(() => {
    window.clearTimeout(temporizador.current)
    setMensagem('')
    setErro('')
    if (!texto.trim() || texto === portfolio.endereco) {
      setConsulta(null)
      setConsultando(false)
      return
    }
    setConsultando(true)
    temporizador.current = window.setTimeout(() => {
      consultarEnderecoPublico(texto, portfolio.endereco)
        .then((resultado) => setConsulta(resultado))
        .catch((falha) => setErro(falha instanceof Error ? falha.message : 'Não foi possível conferir o endereço.'))
        .finally(() => setConsultando(false))
    }, 350)
    return () => window.clearTimeout(temporizador.current)
  }, [texto, portfolio.endereco])

  const previa = `${window.location.origin}${caminhoPublico(consulta?.endereco || texto || portfolio.endereco)}`
  const podeAplicar = Boolean(consulta?.disponivel) && consulta?.endereco !== portfolio.endereco && !aplicando

  async function aplicar() {
    if (!consulta?.disponivel) return
    // Site publicado: a troca afeta o link compartilhado, então pedimos confirmação explícita.
    if (portfolio.publicado && !window.confirm('O site já está publicado. Trocar o endereço público? Os links antigos continuam funcionando.')) return
    setAplicando(true)
    setErro('')
    try {
      let atual = portfolio
      if (temAlteracoesNaoSalvas) {
        const salvo = await salvarRascunho()
        if (!salvo) { setErro('Não foi possível salvar o rascunho, então o endereço não foi trocado.'); return }
        atual = salvo
      }
      const novo = await alterarEnderecoPublico(atual, texto, atual.publicado)
      sessionStorage.setItem('prumo_site_atual', novo.endereco)
      setMensagem('Endereço atualizado. Os links antigos continuam funcionando.')
      setConsulta(null)
      aoAlterado(novo)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível trocar o endereço.')
    } finally {
      setAplicando(false)
    }
  }

  return (
    <div className={`site-editor__endereco${editando ? ' site-editor__endereco--aberto' : ''}`}>
      <div className="site-editor__endereco-topo">
        <span className="site-editor__endereco-rotulo">ENDEREÇO DO SITE</span>
        <span className="site-editor__endereco-atual">{caminhoPublico(portfolio.endereco)}</span>
        {portfolio.publicado && <button type="button" className="site-editor__endereco-alterar" onClick={async () => {
          try { await navigator.clipboard.writeText(new URL(caminhoPublico(portfolio.endereco), window.location.origin).href); setMensagem('Endereço copiado.') }
          catch { setMensagem('Não foi possível copiar. Selecione o endereço na prévia.'); setEditando(true) }
        }}>Copiar URL</button>}
        <button type="button" className="site-editor__endereco-alterar" aria-expanded={editando} aria-controls="endereco-do-site-corpo" onClick={() => setEditando(!editando)}>
          {editando ? 'Fechar' : 'Alterar endereço'}
        </button>
      </div>
      {!editando && mensagem && <p className="site-editor__endereco-ok" role="status">{mensagem}</p>}
      {editando && <div className="site-editor__endereco-corpo" id="endereco-do-site-corpo">
        <label htmlFor="endereco-do-site">Endereço público</label>
        <div className="site-editor__endereco-linha">
          <span aria-hidden="true">/</span>
          <input
            id="endereco-do-site"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            maxLength={120}
            autoComplete="off"
            spellCheck={false}
            aria-describedby="endereco-do-site-previa"
          />
          <button type="button" onClick={() => { void aplicar() }} disabled={!podeAplicar}>
            {aplicando ? 'Trocando…' : 'Usar'}
          </button>
        </div>
        <p id="endereco-do-site-previa" className="site-editor__endereco-previa">{previa}</p>
        {temAlteracoesNaoSalvas && <p className="site-editor__endereco-aviso" role="status">Suas alterações serão salvas como rascunho ao trocar o endereço. O site publicado não muda.</p>}
        {consultando && <p className="site-editor__endereco-estado" role="status">Conferindo disponibilidade…</p>}
        {!consultando && consulta && !consulta.disponivel && consulta.problema && (
          <p className="site-editor__endereco-erro" role="alert">{consulta.problema}</p>
        )}
        {!consultando && consulta?.disponivel && consulta.endereco !== portfolio.endereco && (
          <p className="site-editor__endereco-ok" role="status">Endereço disponível.</p>
        )}
        {mensagem && <p className="site-editor__endereco-ok" role="status">{mensagem}</p>}
        {erro && <p className="site-editor__endereco-erro" role="alert">{erro}</p>}
        {Boolean(portfolio.enderecosAnteriores?.length) && (
          <div className="site-editor__endereco-antigos">
            <small>Links anteriores que continuam funcionando</small>
            <ul>
              {portfolio.enderecosAnteriores?.map((antigo) => <li key={antigo}>{caminhoPublico(antigo)}</li>)}
            </ul>
          </div>
        )}
      </div>}
    </div>
  )
}