import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  buscarMeusServicos, cancelarSolicitacaoServico, formatarData, solicitarServico,
  type MeusServicos, type StatusSolicitacaoServico, type TipoServico,
} from '../assinaturas/assinatura'
import '../assinaturas/assinatura.css'

const ROTULO_DO_STATUS: Record<StatusSolicitacaoServico, string> = {
  solicitado: 'Solicitado', em_andamento: 'Em andamento', concluido: 'Concluído', cancelado: 'Cancelado',
}
const ROTULO_DO_TIPO: Record<TipoServico, string> = { design: 'Criação/design', manutencao: 'Manutenção' }

// Seção "Solicitações de serviço" dentro de "Minha conta". Só aparece quando o plano prevê o serviço
// (ou quando já existe histórico): quem decide a disponibilidade é a API, não a tela.
export default function SolicitacoesDeServico({ sites, enderecoAtual }: { sites: Array<{ endereco: string; nome: string }>; enderecoAtual: string }) {
  const [dados, setDados] = useState<MeusServicos | null>(null)
  const [tipo, setTipo] = useState<TipoServico>('manutencao')
  const [endereco, setEndereco] = useState(enderecoAtual)
  const [descricao, setDescricao] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ocupada, setOcupada] = useState(false)

  const carregar = useCallback(() =>
    buscarMeusServicos().then(setDados).catch((falha) => setMensagem(falha instanceof Error ? falha.message : 'Não foi possível consultar os serviços.')), [])
  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => { setEndereco(enderecoAtual) }, [enderecoAtual])
  // O tipo escolhido precisa existir no plano; ajusta quando a resposta chega (ex.: plano só com design).
  useEffect(() => {
    if (!dados) return
    setTipo((atual) => {
      const disponivel = atual === 'design' ? dados.designDisponivel : dados.manutencaoDisponivel
      if (disponivel) return atual
      return dados.designDisponivel ? 'design' : 'manutencao'
    })
  }, [dados])

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setOcupada(true)
    setMensagem('')
    try {
      await solicitarServico({ tipo, descricao, endereco })
      setDescricao('')
      await carregar()
      setMensagem('Solicitação enviada. A administração foi avisada e responde por aqui.')
    } catch (falha) {
      setMensagem(falha instanceof Error ? falha.message : 'Não foi possível enviar a solicitação.')
    } finally {
      setOcupada(false)
    }
  }

  async function cancelar(id: string) {
    if (!window.confirm('Cancelar esta solicitação de serviço?')) return
    setOcupada(true)
    setMensagem('')
    try {
      await cancelarSolicitacaoServico(id)
      await carregar()
    } catch (falha) {
      setMensagem(falha instanceof Error ? falha.message : 'Não foi possível cancelar a solicitação.')
    } finally {
      setOcupada(false)
    }
  }

  const temServico = Boolean(dados?.designDisponivel || dados?.manutencaoDisponivel)
  const temHistorico = (dados?.solicitacoes.length ?? 0) > 0
  if (dados && !temServico && !temHistorico) return null

  return (
    <details className="minha-assinatura">
      <summary>Solicitações de serviço</summary>
      {mensagem && <p className="barra-seguranca-mensagem" role="status">{mensagem}</p>}
      {dados && (temServico || temHistorico) && (
        <>
          {temServico && (
            <form onSubmit={enviar}>
              <label>Tipo de serviço
                <select value={tipo} disabled={ocupada} onChange={(evento) => setTipo(evento.target.value as TipoServico)}>
                  {dados.manutencaoDisponivel && <option value="manutencao">Manutenção de conteúdo</option>}
                  {dados.designDisponivel && <option value="design">Criação/design pela equipe G3</option>}
                </select>
              </label>
              {sites.length > 1 && (
                <label>Site
                  <select value={endereco} disabled={ocupada} onChange={(evento) => setEndereco(evento.target.value)}>
                    {sites.map((site) => <option key={site.endereco} value={site.endereco}>{site.nome || site.endereco}</option>)}
                  </select>
                </label>
              )}
              <label>Descreva o que precisa
                <textarea value={descricao} minLength={10} maxLength={1000} required disabled={ocupada} onChange={(evento) => setDescricao(evento.target.value)} placeholder="Ex.: atualizar os preços do cardápio e trocar a foto da capa." />
              </label>
              <button type="submit" disabled={ocupada || descricao.trim().length < 10}>{ocupada ? 'Enviando…' : 'Solicitar serviço'}</button>
              {dados.manutencaoDisponivel && (
                <p className="minha-assinatura__nota">Seu plano permite {dados.limiteManutencao} solicitações de manutenção em aberto; concluir ou cancelar libera vaga.</p>
              )}
              <p className="minha-assinatura__nota">A solicitação não altera o site sozinha: qualquer edição depende da sua autorização explícita.</p>
            </form>
          )}
          {temHistorico ? (
            <ul className="minha-assinatura__solicitacoes" aria-label="Histórico de solicitações de serviço">
              {dados.solicitacoes.map((solicitacao) => (
                <li key={solicitacao.id}>
                  <span>{formatarData(solicitacao.criadaEm)} · {ROTULO_DO_TIPO[solicitacao.tipo]} · {solicitacao.endereco}</span>
                  <span>{ROTULO_DO_STATUS[solicitacao.status]}</span>
                  {solicitacao.status === 'solicitado' && <button type="button" disabled={ocupada} onClick={() => cancelar(solicitacao.id)}>Cancelar</button>}
                  {solicitacao.resposta && <span className="minha-assinatura__resposta">Resposta da administração: {solicitacao.resposta}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="minha-assinatura__nota">Nenhuma solicitação ainda.</p>}
        </>
      )}
    </details>
  )
}