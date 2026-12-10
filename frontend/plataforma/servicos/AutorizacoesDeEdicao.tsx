import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  buscarMinhasAutorizacoes, concederAutorizacao, formatarData, revogarAutorizacao,
  type AutorizacaoEdicao,
} from '../assinaturas/assinatura'
import '../assinaturas/assinatura.css'

// Seção "Autorização de edição" dentro de "Minha conta". A dona autoriza a administração a editar
// um site específico, com prazo; pode revogar a qualquer momento. Não há compartilhamento de senhas.
const situacaoDa = (autorizacao: AutorizacaoEdicao, agora: number) =>
  autorizacao.revogadaEm ? 'Revogada' : new Date(autorizacao.prazoEm).getTime() <= agora ? 'Vencida' : 'Ativa'

export default function AutorizacoesDeEdicao({ sites, enderecoAtual }: { sites: Array<{ endereco: string; nome: string }>; enderecoAtual: string }) {
  const [autorizacoes, setAutorizacoes] = useState<AutorizacaoEdicao[] | null>(null)
  const [endereco, setEndereco] = useState(enderecoAtual)
  const [prazo, setPrazo] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ocupada, setOcupada] = useState(false)

  const carregar = useCallback(() =>
    buscarMinhasAutorizacoes().then(setAutorizacoes).catch((falha) => setMensagem(falha instanceof Error ? falha.message : 'Não foi possível consultar as autorizações.')), [])
  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => { setEndereco(enderecoAtual) }, [enderecoAtual])

  const prazoFuturo = prazo !== '' && new Date(prazo).getTime() > Date.now()

  async function conceder(evento: FormEvent) {
    evento.preventDefault()
    if (!prazoFuturo) return
    setOcupada(true)
    setMensagem('')
    try {
      await concederAutorizacao({ prazoEm: new Date(prazo).toISOString(), endereco })
      setPrazo('')
      await carregar()
      setMensagem('Autorização concedida. A administração foi avisada e só pode editar este site até o prazo.')
    } catch (falha) {
      setMensagem(falha instanceof Error ? falha.message : 'Não foi possível conceder a autorização.')
    } finally {
      setOcupada(false)
    }
  }

  async function revogar(autorizacao: AutorizacaoEdicao) {
    if (!window.confirm(`Revogar a autorização de edição do site ${autorizacao.endereco}? A administração deixa de poder editar este site imediatamente.`)) return
    setOcupada(true)
    setMensagem('')
    try {
      await revogarAutorizacao(autorizacao.id)
      await carregar()
    } catch (falha) {
      setMensagem(falha instanceof Error ? falha.message : 'Não foi possível revogar a autorização.')
    } finally {
      setOcupada(false)
    }
  }

  const agora = Date.now()
  return (
    <details className="minha-assinatura">
      <summary>Autorização de edição</summary>
      {mensagem && <p className="barra-seguranca-mensagem" role="status">{mensagem}</p>}
      <form onSubmit={conceder}>
        {sites.length > 1 && (
          <label>Site
            <select value={endereco} disabled={ocupada} onChange={(evento) => setEndereco(evento.target.value)}>
              {sites.map((site) => <option key={site.endereco} value={site.endereco}>{site.nome || site.endereco}</option>)}
            </select>
          </label>
        )}
        <label>Autorizar edição até
          <input type="datetime-local" value={prazo} required disabled={ocupada} onChange={(evento) => setPrazo(evento.target.value)} />
        </label>
        <button type="submit" disabled={ocupada || !prazoFuturo}>{ocupada ? 'Enviando…' : 'Autorizar edição'}</button>
        <p className="minha-assinatura__nota">A autorização vale só para o site escolhido e só até o prazo. Você pode revogar a qualquer momento; não há compartilhamento de senhas nem acesso irrestrito à sua conta.</p>
      </form>
      {autorizacoes && autorizacoes.length > 0 ? (
        <ul className="minha-assinatura__solicitacoes" aria-label="Autorizações de edição">
          {autorizacoes.map((autorizacao) => (
            <li key={autorizacao.id}>
              <span>{autorizacao.endereco} · até {formatarData(autorizacao.prazoEm)}</span>
              <span>{situacaoDa(autorizacao, agora)}</span>
              {!autorizacao.revogadaEm && <button type="button" disabled={ocupada} onClick={() => revogar(autorizacao)}>Revogar</button>}
              {autorizacao.revogadaEm && <span className="minha-assinatura__resposta">Revogada em {formatarData(autorizacao.revogadaEm)}</span>}
            </li>
          ))}
        </ul>
      ) : <p className="minha-assinatura__nota">{autorizacoes ? 'Nenhuma autorização concedida ainda.' : 'Carregando…'}</p>}
    </details>
  )
}