import { caminhoPublico } from '../../../backend/sites-gerados/publicacao/endereco-publico'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  alterarPlanoDaConta, alterarStatusDaConta, definirPapelDaConta, detalharUsuario, formatarData, listarPlanosComerciais, removerConta, revogarSessoesDaConta,
  type ClienteComercial, type DetalheDoUsuario, type Plano,
} from '../assinaturas/assinatura'
import { ACOES, dataEHora, mensagemDe } from './rotulos'


// Ações administrativas sobre a conta e tudo que pertence a ela (sites e histórico). Só carrega quando a
// linha do usuário é aberta. O papel de administradora é conferido pela API em cada chamada.
export default function GestaoDaConta({ cliente, aoMudar }: { cliente: ClienteComercial; aoMudar: () => void }) {
  const [detalhe, setDetalhe] = useState<DetalheDoUsuario | null>(null)
  const [planos, setPlanos] = useState<Plano[]>([])
  const [justificativa, setJustificativa] = useState('')
  const [planoEscolhido, setPlanoEscolhido] = useState('')
  const [confirmandoRemocao, setConfirmandoRemocao] = useState(false)
  const [emailDeConfirmacao, setEmailDeConfirmacao] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const removida = cliente.statusDaConta === 'removido'
  const motivoValido = justificativa.trim().length >= 5

  const carregar = useCallback(() => {
    detalharUsuario(cliente.id).then(setDetalhe).catch((falha) => setMensagem(mensagemDe(falha, 'Não foi possível carregar os detalhes da conta.')))
  }, [cliente.id])
  useEffect(carregar, [carregar])
  useEffect(() => {
    listarPlanosComerciais().then((lista) => setPlanos(lista.filter((plano) => plano.valorCentavos > 0))).catch(() => undefined)
  }, [])

  async function executar(operacao: () => Promise<unknown>, sucesso: string) {
    setOcupado(true)
    setMensagem('')
    try {
      await operacao()
      setJustificativa('')
      setConfirmandoRemocao(false)
      setEmailDeConfirmacao('')
      setMensagem(sucesso)
      carregar()
      aoMudar()
    } catch (falha) {
      setMensagem(mensagemDe(falha, 'Não foi possível concluir.'))
    } finally {
      setOcupado(false)
    }
  }

  const bloqueada = cliente.statusDaConta === 'bloqueado'
  function promoverAdministradora() {
    const motivo = (motivoValido ? justificativa : window.prompt('Justificativa para conceder acesso administrativo (mínimo de 5 caracteres):', justificativa))?.trim()
    if (motivo === undefined) return
    if (motivo.length < 5 || motivo.length > 300) {
      setMensagem('Informe uma justificativa entre 5 e 300 caracteres.')
      return
    }
    void executar(() => definirPapelDaConta(cliente.id, 'administradora', motivo), `${cliente.nome} agora é administrador(a). Ela some desta lista e aparece em Administradores.`)
  }
  const alterarBloqueio = (evento: FormEvent) => {
    evento.preventDefault()
    void executar(() => alterarStatusDaConta(cliente.id, bloqueada ? 'ativo' : 'bloqueado', justificativa), bloqueada ? 'Conta desbloqueada. A assinatura continua valendo só até o vencimento.' : 'Conta bloqueada: sessões encerradas e sites fora do ar.')
  }

  return (
    <section className="comercial__gestao" aria-label={`Gestão da conta de ${cliente.nome}`}>
      <h3>Conta</h3>
      <p>
        Cadastro em {formatarData(cliente.criadoEm)} · último acesso {cliente.ultimoAcessoEm ? dataEHora(cliente.ultimoAcessoEm) : 'nenhum registrado'}
        {detalhe ? ` · ${detalhe.sessoesAtivas} ${detalhe.sessoesAtivas === 1 ? 'sessão ativa' : 'sessões ativas'}` : ''} · {cliente.cortesiasConcedidas} {cliente.cortesiasConcedidas === 1 ? 'cortesia concedida' : 'cortesias concedidas'}.
      </p>

      {!removida&&<div className="usuarios-admin__gestao-acoes">
        <form onSubmit={alterarBloqueio} className="comercial__acao-conta">
          <label>Justificativa (aparece no histórico)
            <input type="text" minLength={5} maxLength={300} value={justificativa} onChange={(evento) => setJustificativa(evento.target.value)} placeholder="Ex.: pedido da própria pessoa" />
          </label>
          <div className="comercial__acoes">
            <button type="submit" disabled={ocupado || !motivoValido}>{bloqueada ? 'Desbloquear conta' : 'Bloquear conta'}</button>
            <button type="button" disabled={ocupado || !motivoValido} onClick={() => executar(() => revogarSessoesDaConta(cliente.id, justificativa), 'Todas as sessões foram encerradas.')}>Revogar sessões</button>
            <button type="button" disabled={ocupado} className="comercial__perigo" onClick={() => setConfirmandoRemocao((aberto) => !aberto)} aria-expanded={confirmandoRemocao}>Remover conta…</button>
          </div>
          <small>Bloquear encerra as sessões, impede entrar, editar e publicar e tira os sites do ar. O conteúdo é preservado e o desbloqueio não libera assinatura vencida.</small>
        </form>
      {planos.length > 0 && (
        <div className="comercial__acao-conta">
          <label>Alterar plano (só para quem já contratou; não cria pagamento)
            <select value={planoEscolhido} onChange={(evento) => setPlanoEscolhido(evento.target.value)}>
              <option value="">Escolha o novo plano</option>
              {planos.filter((plano) => plano.id !== cliente.plano.id).map((plano) => <option key={plano.id} value={plano.id}>{plano.nome}</option>)}
            </select>
          </label>
          <button type="button" disabled={ocupado || !motivoValido || !planoEscolhido} onClick={() => executar(() => alterarPlanoDaConta(cliente.id, planoEscolhido, justificativa), 'Plano alterado. O vencimento e os pagamentos já registrados não mudaram.')}>Alterar plano</button>
        </div>
      )}

        <div className="comercial__acao-conta comercial__administracao">
          <p>
            <strong>Administração.</strong> Acesso ao Comercial, sem assinatura, plano ou pagamento. A promoção encerra as sessões e exige justificativa.
          </p>
          <button type="button" disabled={ocupado || bloqueada} onClick={promoverAdministradora}>
            Tornar administrador(a)
          </button>
          {bloqueada && <small>Desbloqueie a conta antes: só conta ativa pode ser administradora.</small>}
        </div>
      </div>}

      {confirmandoRemocao && !removida && (
        <form className="comercial__acao-conta comercial__remocao" onSubmit={(evento) => { evento.preventDefault(); void executar(() => removerConta(cliente.id, justificativa, emailDeConfirmacao), 'Conta removida. Os registros ficam guardados por 90 dias.') }}>
          <p>A conta deixa de entrar e os sites saem do ar. Pagamentos, sites e histórico <strong>não são apagados</strong>: ficam retidos por 90 dias, e a exclusão definitiva depois disso é decisão sua.</p>
          <label>Digite o e-mail da conta para confirmar ({cliente.email})
            <input type="email" value={emailDeConfirmacao} onChange={(evento) => setEmailDeConfirmacao(evento.target.value)} autoComplete="off" />
          </label>
          <button type="submit" className="comercial__perigo" disabled={ocupado || !motivoValido || emailDeConfirmacao.trim().toLowerCase() !== cliente.email.toLowerCase()}>Confirmar remoção</button>
        </form>
      )}
      {mensagem && <p role="status" className="comercial__nota">{mensagem}</p>}

      <h3>Sites da conta</h3>
      {!detalhe ? <p>Carregando…</p> : detalhe.sites.length === 0 ? <p>Esta conta ainda não criou sites.</p> : (
        <ul>
          {detalhe.sites.map((site) => (
            <li key={site.id}>
              <span><strong>{site.nome}</strong> <small>{caminhoPublico(site.endereco)}</small></span>
              <span className={`comercial__selo comercial__selo--${site.disponibilidade}`}>{site.disponibilidade === 'no_ar' ? 'No ar' : site.publicado ? 'Fora do ar' : 'Rascunho'}</span>
              {site.motivoDaSuspensao && <small>{site.motivoDaSuspensao}</small>}
              {site.publicado && <a href={caminhoPublico(site.endereco)} target="_blank" rel="noreferrer">Visitar</a>}
            </li>
          ))}
        </ul>
      )}

      <h3>Histórico de ações administrativas</h3>
      {!detalhe ? null : detalhe.acoes.length === 0 ? <p>Nenhuma ação registrada para esta conta.</p> : (
        <ul>
          {detalhe.acoes.map((acao) => (
            <li key={acao.id}>
              <span>{ACOES[acao.acao] ?? acao.acao.replaceAll('_', ' ')}</span>
              <span>{dataEHora(acao.criadaEm)}{acao.administradora ? ` · por ${acao.administradora.nome}` : ''}</span>
              {typeof acao.detalhes.justificativa === 'string' && <small>{acao.detalhes.justificativa}</small>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
