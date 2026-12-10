import { useState, type FormEvent } from 'react'
import {
  concederCortesia, confirmarPagamento, formatarData, formatarReais, reativarConta, recusarPagamento, revogarCortesia, suspenderConta,
  type ClienteComercial,
} from '../assinaturas/assinatura'
import GestaoDaConta from './GestaoDaConta'
import { mensagemDe, ORIGEM, SITUACAO, STATUS_DA_CONTA, STATUS_DO_PAGAMENTO } from './rotulos'

// Uma conta na central: o resumo separa conta, assinatura, pagamento e publicação; o detalhe traz a gestão
// da conta e as áreas de pagamentos, cortesia e suspensão da assinatura.
// A linha mostra só o que pede atenção primeiro; o resto (assinatura, pagamentos, publicação) fica no detalhe.
function situacaoEmDestaque(cliente: ClienteComercial) {
  if (cliente.suspenso) return 'Assinatura suspensa'
  if (cliente.pagamentosPendentes > 0) return `${cliente.pagamentosPendentes} pagamento${cliente.pagamentosPendentes > 1 ? 's' : ''} pendente${cliente.pagamentosPendentes > 1 ? 's' : ''}`
  if (cliente.situacao === 'vencida') return `Assinatura vencida em ${formatarData(cliente.proximoVencimento)}`
  if (cliente.proximoVencimento) return `${SITUACAO[cliente.situacao]} · vence ${formatarData(cliente.proximoVencimento)}`
  if (cliente.periodoGratuito) return `Período gratuito até ${formatarData(cliente.periodoGratuito.venceEm)}`
  return SITUACAO[cliente.situacao]
}

export default function LinhaDoCliente({ cliente, aoMudar }: { cliente: ClienteComercial; aoMudar: () => void }) {
  const [justificativa, setJustificativa] = useState('')
  const [limite, setLimite] = useState(1)
  const [mensagem, setMensagem] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [justificativaSuspensao, setJustificativaSuspensao] = useState('')
  const [mensagemSuspensao, setMensagemSuspensao] = useState('')
  const [aberto, setAberto] = useState(false)
  const cortesiaAtiva = cliente.cortesias.find((item) => !item.revogadaEm)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setOcupado(true)
    setMensagem('')
    try {
      if (cortesiaAtiva) await revogarCortesia(cliente.id, justificativa)
      else await concederCortesia(cliente.id, justificativa, limite)
      setJustificativa('')
      aoMudar()
    } catch (falha) {
      setMensagem(mensagemDe(falha, 'Não foi possível concluir.'))
    } finally {
      setOcupado(false)
    }
  }

  async function enviarSuspensao(evento: FormEvent) {
    evento.preventDefault()
    setOcupado(true)
    setMensagemSuspensao('')
    try {
      if (cliente.suspenso) await reativarConta(cliente.id, justificativaSuspensao)
      else await suspenderConta(cliente.id, justificativaSuspensao)
      setJustificativaSuspensao('')
      aoMudar()
    } catch (falha) {
      setMensagemSuspensao(mensagemDe(falha, 'Não foi possível concluir.'))
    } finally {
      setOcupado(false)
    }
  }

  async function decidirPagamento(id: string, confirmar: boolean) {
    setOcupado(true)
    setMensagem('')
    try {
      if (confirmar) {
        const referencia = window.prompt('Referência bancária do Pix conferido no extrato (mínimo de 3 caracteres):')?.trim()
        if (!referencia) return
        await confirmarPagamento(id, referencia)
      } else {
        const motivo = window.prompt('Justificativa da recusa (mínimo de 5 caracteres):')?.trim()
        if (!motivo) return
        await recusarPagamento(id, motivo)
      }
      aoMudar()
    } catch (falha) {
      setMensagem(mensagemDe(falha, 'Não foi possível concluir.'))
    } finally { setOcupado(false) }
  }

  return (
    <li>
      <details className="comercial__cliente usuarios-admin__linha" onToggle={(evento) => setAberto(evento.currentTarget.open)}>
        <summary>
          <span className="comercial__cliente-nome"><strong>{cliente.nome}</strong><small>{cliente.email}</small></span>
          <span className="comercial__estado">{cliente.plano.nome}<small>{formatarReais(cliente.valorCentavos)}</small></span>
          <span className="comercial__estado">
            <span className={`comercial__selo comercial__selo--conta-${cliente.statusDaConta}`}>{STATUS_DA_CONTA[cliente.statusDaConta]}</span>
            <small>{situacaoEmDestaque(cliente)}</small>
          </span>
        </summary>
        <div className="comercial__detalhe">
          <p className="comercial__nota">Assinatura: {SITUACAO[cliente.situacao]} · {cliente.sitesPublicados}/{cliente.sitesTotal} {cliente.sitesTotal === 1 ? 'site' : 'sites'} no ar ({ORIGEM[cliente.acesso.origem]}).</p>
          {aberto && <GestaoDaConta cliente={cliente} aoMudar={aoMudar} />}
          {cliente.periodoGratuito && (
            <p>Período gratuito: {formatarData(cliente.periodoGratuito.iniciadoEm)} a {formatarData(cliente.periodoGratuito.venceEm)} · {cliente.periodoGratuito.diasRestantes} {cliente.periodoGratuito.diasRestantes === 1 ? 'dia restante' : 'dias restantes'}.</p>
          )}
          <h3>Pagamentos</h3>
          {cliente.pagamentos.length === 0 ? <p>Nenhum pagamento. {cortesiaAtiva ? 'O acesso desta conta é cortesia e não gera cobrança.' : ''}</p> : (
            <ul>
              {cliente.pagamentos.map((pagamento) => (
                <li key={pagamento.id}>
                  <span>{formatarData(pagamento.pagoEm ?? pagamento.informadoEm ?? pagamento.criadoEm)}</span>
                  <span>{formatarReais(pagamento.valorCentavos)}</span><span>{STATUS_DO_PAGAMENTO[pagamento.status]}</span>
                  {pagamento.status === 'informado' && <span><button type="button" disabled={ocupado} onClick={() => decidirPagamento(pagamento.id, true)}>Confirmar recebimento</button> <button type="button" disabled={ocupado} onClick={() => decidirPagamento(pagamento.id, false)}>Recusar</button></span>}
                </li>
              ))}
            </ul>
          )}
          <h3>Acesso cortesia</h3>
          <form onSubmit={enviar}>
            {cortesiaAtiva ? (
              <p>Ativa desde {formatarData(cortesiaAtiva.concedidaEm)}: {cortesiaAtiva.justificativa} ({cortesiaAtiva.limiteSitesPublicados} site{cortesiaAtiva.limiteSitesPublicados > 1 ? 's' : ''} publicado{cortesiaAtiva.limiteSitesPublicados > 1 ? 's' : ''}).
                {!cortesiaAtiva.concedidaPor && ' Concedida na transição para os planos.'}</p>
            ) : (
              <label>Sites publicados permitidos
                <input type="number" min={1} max={5} value={limite} onChange={(evento) => setLimite(Number(evento.target.value))} />
              </label>
            )}
            <label>Justificativa {cortesiaAtiva ? 'da revogação' : 'da concessão'}
              <input type="text" minLength={5} maxLength={300} value={justificativa} onChange={(evento) => setJustificativa(evento.target.value)} required />
            </label>
            <button type="submit" disabled={ocupado || justificativa.trim().length < 5}>{cortesiaAtiva ? 'Revogar cortesia' : 'Conceder cortesia'}</button>
            {cortesiaAtiva && <small>Revogar não tira o site do ar: só impede nova publicação sem outra autorização.</small>}
            {mensagem && <p className="comercial__erro" role="alert">{mensagem}</p>}
          </form>
          {cliente.cortesias.some((item) => item.revogadaEm) && (
            <>
              <h3>Cortesias anteriores</h3>
              <ul>
                {cliente.cortesias.filter((item) => item.revogadaEm).map((item) => (
                  <li key={item.id}><span>{formatarData(item.concedidaEm)} a {formatarData(item.revogadaEm)}</span><span>{item.justificativa} — revogada: {item.justificativaRevogacao}</span></li>
                ))}
              </ul>
            </>
          )}
          <h3>Suspensão da conta</h3>
          <form onSubmit={enviarSuspensao}>
            <p>{cliente.suspenso
              ? 'Conta suspensa: os sites estão indisponíveis para visitantes. Conteúdo, endereço e rascunhos continuam guardados.'
              : 'Suspender tira os sites do ar para visitantes (página, assistente, contato e galeria). Nada é apagado e o editor continua acessível.'}</p>
            <label>Justificativa {cliente.suspenso ? 'da reativação' : 'da suspensão'}
              <input type="text" minLength={5} maxLength={300} value={justificativaSuspensao} onChange={(evento) => setJustificativaSuspensao(evento.target.value)} required />
            </label>
            <button type="submit" disabled={ocupado || justificativaSuspensao.trim().length < 5}>{cliente.suspenso ? 'Reativar conta' : 'Suspender conta'}</button>
            {mensagemSuspensao && <p className="comercial__erro" role="alert">{mensagemSuspensao}</p>}
          </form>
        </div>
      </details>
    </li>
  )
}

