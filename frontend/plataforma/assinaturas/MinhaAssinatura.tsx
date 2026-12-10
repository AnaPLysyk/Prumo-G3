import { useEffect, useState } from 'react'
import {
  incluiDesign, PrecoAlteradoError, buscarMinhaAssinatura, buscarAvisoDaConta, type AvisoComercial, cancelarMinhaAssinatura, formatarData, formatarReais, informarPagamento, solicitarPagamento,
  type MinhaAssinaturaDados, type Plano, type SituacaoDaAssinatura,
} from './assinatura'
import CampoCupom from './CampoCupom'
import type { SimulacaoCupom } from './assinatura'
import './assinatura.css'

const ROTULO_DA_SITUACAO: Record<SituacaoDaAssinatura, string> = {
  sem_assinatura: 'Sem assinatura',
  pendente: 'Aguardando pagamento',
  ativa: 'Ativa',
  vencida: 'Vencida',
  cancelada: 'Cancelada',
}
const ROTULO_DO_PAGAMENTO = { pendente: 'Aguardando seu aviso', informado: 'Aguardando conferência', pago: 'Confirmado', falhou: 'Não concluído', estornado: 'Estornado' } as const

// Seção "Minha assinatura" dentro de "Minha conta". Só mostra o que o servidor informa: quem decide o acesso é a API.
export default function MinhaAssinatura({ administrativa = false }: { administrativa?: boolean }) {
  const [dados, setDados] = useState<MinhaAssinaturaDados | null>(null)
  const [planoId, setPlanoId] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ocupada, setOcupada] = useState(false)
  const [aceitouAssinatura, setAceitouAssinatura] = useState(false)
  const [nomePagador, setNomePagador] = useState('')
  const [cupom,setCupom]=useState<SimulacaoCupom|null>(null)
  const alterarCupom=(v:SimulacaoCupom|null)=>{setCupom(v);setAceitouAssinatura(false)}
  const [aviso, setAviso] = useState<AvisoComercial | null>(null)
  useEffect(() => { if (!administrativa) buscarAvisoDaConta().then(r=>setAviso(r.campanha)).catch(()=>undefined) }, [administrativa])

  useEffect(() => {
    buscarMinhaAssinatura()
      .then((resposta) => { setDados(resposta); setPlanoId(resposta.oferta?.id ?? '') })
      .catch((falha) => setMensagem(falha instanceof Error ? falha.message : 'Não foi possível consultar a assinatura.'))
  }, [])

  const ofertas: Plano[] = dados?.ofertas ?? (dados?.oferta ? [dados.oferta] : [])
  const ofertaEscolhida = ofertas.find((plano) => plano.id === planoId) ?? dados?.oferta ?? null
  const incluiCriacaoPersonalizada = incluiDesign(ofertaEscolhida)
  const temCobrancaAberta = Boolean(dados?.pagamentos.some((item) => item.status === 'pendente' || item.status === 'informado'))

  async function contratar() {
    if (!ofertaEscolhida || !aceitouAssinatura) return
    setOcupada(true)
    setMensagem('')
    try {
      await solicitarPagamento(ofertaEscolhida.id,cupom?.totalCentavos ?? ofertaEscolhida.valorCentavos,cupom??undefined)
      setDados(await buscarMinhaAssinatura())
      setMensagem('Solicitação criada. Faça o Pix e depois informe o pagamento abaixo.')
      setAceitouAssinatura(false)
      setCupom(null)
    } catch (falha) {
      if (falha instanceof PrecoAlteradoError) {
        alterarCupom(null)
        await buscarMinhaAssinatura().then(setDados).catch(() => undefined)
      }
      setMensagem(falha instanceof Error ? falha.message : 'Não foi possível iniciar a contratação.')
    } finally {
      setOcupada(false)
    }
  }

  async function aceitarCobrancaAnterior(pagamento: MinhaAssinaturaDados['pagamentos'][number]) {
    if (!aceitouAssinatura) return
    setOcupada(true)
    setMensagem('')
    try {
      await solicitarPagamento(pagamento.planoId ?? dados?.plano.id,pagamento.valorCentavos)
      setDados(await buscarMinhaAssinatura())
      setAceitouAssinatura(false)
    } catch (falha) {
      setMensagem(falha instanceof Error ? falha.message : 'Não foi possível registrar o aceite.')
    } finally {
      setOcupada(false)
    }
  }

  async function informar(id: string) {
    if (nomePagador.trim().length < 2) { setMensagem('Informe o nome da pessoa que realizou o Pix.'); return }
    setOcupada(true)
    setMensagem('')
    try {
      await informarPagamento(id, nomePagador)
      setDados(await buscarMinhaAssinatura())
      setMensagem('Pagamento informado. Aguarde a conferência da administradora.')
    } catch (falha) {
      setMensagem(falha instanceof Error ? falha.message : 'Não foi possível informar o pagamento.')
    } finally {
      setOcupada(false)
    }
  }

  async function cancelar() {
    if (!window.confirm('Cancelar a assinatura? Você continua com o acesso até o fim do período pago e seus sites não saem do ar.')) return
    setOcupada(true)
    setMensagem('')
    try {
      setDados(await cancelarMinhaAssinatura())
      setMensagem('Assinatura cancelada. O acesso continua até o fim do período pago.')
    } catch (falha) {
      setMensagem(falha instanceof Error ? falha.message : 'Não foi possível cancelar.')
    } finally {
      setOcupada(false)
    }
  }

  const porCortesia = dados?.acesso.origem === 'cortesia'
  const limite = dados?.acesso.limiteDeSitesPublicados
  const podeContratar = Boolean(dados?.oferta) && dados?.acesso.origem !== 'administradora'
  const podeCancelar = !administrativa && (dados?.situacao === 'ativa' || dados?.situacao === 'pendente')

  return (
    <details className="minha-assinatura">
      <summary>{administrativa ? "Acesso administrativo e cobranças anteriores" : "Minha assinatura"}</summary>
      {!administrativa && aviso && <aside aria-label="Aviso comercial" className="aviso-comercial" style={{borderColor:aviso.cor}}><strong>{aviso.titulo}</strong><p>{aviso.mensagem}</p></aside>}
      {mensagem && <p className="barra-seguranca-mensagem" role="status">{mensagem}</p>}
      {dados && (
        <>
          {!administrativa && dados.avisosComerciais?.map(a=><aside key={a.evento} className="aviso-comercial" aria-label="Mensagem comercial"><strong>{a.titulo}</strong><p>{a.mensagem}</p></aside>)}
          {administrativa && <p className="minha-assinatura__nota">Acesso administrativo integral, sem assinatura ou cobrança obrigatória. Se houver um Pix anterior realmente efetuado, informe o pagamento para conciliação. Cobranças não pagas podem ser encerradas pelo Comercial.</p>}
          {!administrativa && <dl className="minha-assinatura__dados">
            <div><dt>Plano</dt><dd>{porCortesia ? `${dados.oferta?.nome ?? 'Plano'} (cortesia)` : dados.plano.nome}</dd></div>
            <div><dt>Valor</dt><dd>{dados.valorCentavos > 0 ? `${formatarReais(dados.valorCentavos)}/${dados.periodicidade === 'anual' ? 'ano' : 'mês'}` : porCortesia ? 'Sem cobrança' : 'Grátis'}</dd></div>
            <div><dt>Situação</dt><dd>{porCortesia && dados.situacao === 'sem_assinatura' ? 'Acesso concedido pela administração' : ROTULO_DA_SITUACAO[dados.situacao]}</dd></div>
            {dados.proximoVencimento && dados.situacao !== 'sem_assinatura' && (
              <div><dt>{dados.situacao === 'cancelada' ? 'Acesso até' : 'Próximo vencimento'}</dt><dd>{formatarData(dados.proximoVencimento)}</dd></div>
            )}
            {dados.periodoGratuito && dados.acesso.origem === 'trial' && (
              <div>
                <dt>Período gratuito</dt>
                <dd>{dados.periodoGratuito.diasRestantes} {dados.periodoGratuito.diasRestantes === 1 ? 'dia restante' : 'dias restantes'} · até {formatarData(dados.periodoGratuito.venceEm)}</dd>
              </div>
            )}
            <div><dt>Sites publicados</dt><dd>{dados.sitesPublicados} {limite === null ? '(sem limite)' : `de ${limite ?? 0}`}</dd></div>
          </dl>}
          {dados.suspenso && (
            <p className="minha-assinatura__nota" role="status">Sua conta está suspensa pela administração. Seus sites estão indisponíveis para visitantes; o conteúdo, o endereço e os rascunhos continuam guardados.</p>
          )}
          {dados.acesso.origem === 'nenhuma' && (
            dados.periodoGratuito ? (
              <p className="minha-assinatura__nota">Seu período gratuito terminou em {formatarData(dados.periodoGratuito.venceEm)} e os sites ficaram indisponíveis para visitantes. Nada foi apagado: contrate um plano para colocar seus sites no ar de novo, no mesmo endereço.</p>
            ) : (
              <p className="minha-assinatura__nota">No plano Gratuito você cria, edita e salva rascunhos. Ao publicar pela primeira vez, você ganha 30 dias de período gratuito com 1 site no ar.</p>
            )
          )}
          {podeContratar && ofertaEscolhida && (
            <>
              {ofertas.length > 1 && (
                <label>Plano
                  <select aria-label="Plano" value={ofertaEscolhida.id} disabled={ocupada || temCobrancaAberta} onChange={(evento) => {setPlanoId(evento.target.value);alterarCupom(null)}}>
                    {ofertas.map((plano) => <option key={plano.id} value={plano.id}>{plano.nome} · {formatarReais(plano.valorCentavos)}/{plano.periodicidade === 'anual' ? 'ano' : 'mês'}</option>)}
                  </select>
                </label>
              )}
              {!temCobrancaAberta && <CampoCupom key={ofertaEscolhida.id} planoId={ofertaEscolhida.id} cupom={cupom} aoAlterar={alterarCupom} desabilitado={ocupada}/>}
              {!temCobrancaAberta && <label className="minha-assinatura__aceite"><input type="checkbox" checked={aceitouAssinatura} onChange={(evento) => setAceitouAssinatura(evento.target.checked)} />
                <span>Li e aceito a proposta de {formatarReais(ofertaEscolhida.valorCentavos)}/{ofertaEscolhida.periodicidade === 'anual' ? 'ano' : 'mês'}{cupom && ' (esta cobrança com desconto: '+formatarReais(cupom.totalCentavos)+')'} e os <a href="/termos" target="_blank" rel="noreferrer">Termos de uso</a>.</span>
              </label>}
              {!temCobrancaAberta && <button type="button" onClick={contratar} disabled={ocupada || !dados.contratacaoDisponivel || !aceitouAssinatura}>
                {ocupada ? 'Aguarde…' : `${dados.acesso.origem === 'assinatura' ? 'Renovar' : 'Contratar'} ${ofertaEscolhida.nome} · ${formatarReais(cupom?.totalCentavos??ofertaEscolhida.valorCentavos)}${cupom?' neste pagamento':'/'+(ofertaEscolhida.periodicidade === 'anual' ? 'ano' : 'mês')}`}
              </button>}
              {ofertaEscolhida.descricao && <p className="minha-assinatura__nota">{ofertaEscolhida.descricao}</p>}
              {incluiCriacaoPersonalizada && (
                <p className="minha-assinatura__nota">Criação inicial pela equipe G3: {(ofertaEscolhida.valorCriacaoCentavos ?? 0) > 0 ? `${formatarReais(ofertaEscolhida.valorCriacaoCentavos!)} — cobrada à parte do valor do plano.` : 'orçamento combinado e cobrado à parte do valor do plano.'}</p>
              )}
              {!dados.contratacaoDisponivel && <p className="minha-assinatura__nota">O Pix ainda não foi configurado pela administradora.</p>}
            </>
          )}
          {dados.pix && dados.pagamentos.some((item) => item.status === 'pendente' || item.status === 'informado') && (
            <div className="minha-assinatura__pix">
              {dados.brCode
                ? <img src={dados.brCode.qrDataUrl} alt="QR Code Pix com o valor da cobrança" />
                : dados.pix.qrCode ? <img src={dados.pix.qrCode} alt="QR Code Pix" /> : null}
              <p>Recebedor: <strong>{dados.pix.nomeRecebedor}</strong></p>
              {dados.brCode && (
                <>
                  <label>Pix copia e cola<input readOnly value={dados.brCode.copiaECola} /></label>
                  <button type="button" onClick={() => navigator.clipboard.writeText(dados.brCode!.copiaECola)}>Copiar código Pix</button>
                </>
              )}
              <label>Chave Pix<input readOnly value={dados.pix.chave} /></label>
              <button type="button" onClick={() => navigator.clipboard.writeText(dados.pix!.chave)}>Copiar chave Pix</button>
              <small>Não há cobrança automática. A ativação ocorre após conferência bancária manual.</small>
            </div>
          )}
          {(dados.pagamentos.length > 0 || podeCancelar) && (
            <details open={temCobrancaAberta || undefined}>
              <summary>Gerenciar assinatura</summary>
              {dados.pagamentos.length > 0 ? (
                <ul className="minha-assinatura__historico" aria-label="Histórico de pagamentos">
                  {dados.pagamentos.map((pagamento) => (
                    <li key={pagamento.id} className="minha-assinatura__registro">
                      <div className="minha-assinatura__registro-topo">
                        <strong>{formatarReais(pagamento.valorCentavos)}</strong>
                        <span className="minha-assinatura__situacao" data-status={pagamento.status}>{ROTULO_DO_PAGAMENTO[pagamento.status]}</span>
                      </div>
                      <div className="minha-assinatura__registro-meta">
                        {pagamento.planoNome && <span>Proposta: {pagamento.planoNome}</span>}
                        <time dateTime={pagamento.pagoEm ?? pagamento.criadoEm}>{formatarData(pagamento.pagoEm ?? pagamento.criadoEm)}</time>
                      </div>
                      {pagamento.cupomCodigo && <small>Cupom: {pagamento.cupomCodigo} · desconto de {formatarReais(pagamento.descontoCentavos??0)}</small>}
                      {pagamento.aceiteAssinaturaEm && <small>Aceite registrado em {formatarData(pagamento.aceiteAssinaturaEm)}</small>}
                      {pagamento.nomePagador && <small>Pagador: {pagamento.nomePagador}</small>}
                      {pagamento.motivoDaRecusa && <small className="minha-assinatura__nota">Motivo: {pagamento.motivoDaRecusa}</small>}
                      {!administrativa && pagamento.status === 'pendente' && !pagamento.aceiteAssinaturaEm && <>
                        <label className="minha-assinatura__aceite"><input type="checkbox" checked={aceitouAssinatura} onChange={(evento) => setAceitouAssinatura(evento.target.checked)} /><span>Aceito a proposta desta cobrança de {formatarReais(pagamento.valorCentavos)} e os <a href="/termos" target="_blank" rel="noreferrer">Termos de uso</a>.</span></label>
                        <button type="button" disabled={ocupada || !aceitouAssinatura} onClick={() => aceitarCobrancaAnterior(pagamento)}>Registrar aceite</button>
                      </>}
                      {pagamento.status === 'pendente' && pagamento.aceiteAssinaturaEm && <><label>Nome de quem fez o Pix<input value={nomePagador} minLength={2} maxLength={120} onChange={(evento) => setNomePagador(evento.target.value)} placeholder="Nome como aparece no pagamento" /></label><button type="button" onClick={() => informar(pagamento.id)} disabled={ocupada}>Informar que paguei</button></>}
                    </li>
                  ))}
                </ul>
              ) : <p className="minha-assinatura__nota">Nenhum pagamento ainda.</p>}
              {podeCancelar && <button type="button" className="minha-assinatura__cancelar" onClick={cancelar} disabled={ocupada}>Cancelar assinatura</button>}
            </details>
          )}
        </>
      )}
    </details>
  )
}
