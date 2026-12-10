import { useCallback, useEffect, useRef, useState } from 'react'
import {
  confirmarPagamento, formatarData, formatarReais, listarPagamentosComerciais, recusarPagamento,
  type PagamentoComercial,
} from '../../assinaturas/assinatura'
import { mensagemDe, STATUS_DO_PAGAMENTO } from '../rotulos'

type Linha = PagamentoComercial
const prioridade = (status: Linha['status']) => status === 'informado' ? 0 : status === 'pendente' ? 1 : 2
const FILTROS = [['', 'Todos'], ['informado', 'Aguardando conferência'], ['pendente', 'Aguardando aviso'], ['pago', 'Confirmados'], ['falhou', 'Recusados'], ['estornado', 'Estornados']] as const

// Todas as cobranças num lugar só. Confirmar exige a referência bancária conferida no extrato:
// o clique da pessoa ou um comprovante nunca confirmam pagamento.
export function usePagamentosComerciais() {
  const [clientes, setClientes] = useState<Linha[] | null>(null)
  const [erro, setErro] = useState('')
  const sequencia = useRef(0)
  const carregar = useCallback(async () => {
    const atual = ++sequencia.current
    try {
      const lista = await listarPagamentosComerciais()
      if (atual === sequencia.current) { setClientes(lista); setErro('') }
    } catch (falha) {
      if (atual === sequencia.current) setErro(mensagemDe(falha, 'Não foi possível atualizar os pagamentos.'))
    }
  }, [])
  useEffect(() => {
    void carregar()
    const aoRetomar = () => { if (!document.hidden) void carregar() }
    const intervalo = window.setInterval(aoRetomar, 15000)
    window.addEventListener('focus', aoRetomar)
    document.addEventListener('visibilitychange', aoRetomar)
    return () => { ++sequencia.current; window.clearInterval(intervalo); window.removeEventListener('focus', aoRetomar); document.removeEventListener('visibilitychange', aoRetomar) }
  }, [carregar])
  return { clientes, erro, carregar }
}

export default function AbaPagamentos({ clientes, erro, carregar, aoConfigurarPix }: ReturnType<typeof usePagamentosComerciais> & {aoConfigurarPix:()=>void}) {
  const [filtro, setFiltro] = useState('')
  const [busca, setBusca] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function decidir(id: string, confirmar: boolean) {
    setMensagem('')
    const texto = confirmar ? 'Referência bancária do Pix conferido no extrato (mínimo de 3 caracteres):' : 'Justificativa da recusa (mínimo de 5 caracteres):'
    const resposta = window.prompt(texto)?.trim()
    if (!resposta) return
    setOcupado(true)
    try {
      if (confirmar) await confirmarPagamento(id, resposta)
      else await recusarPagamento(id, resposta)
      await carregar()
    } catch (falha) {
      setMensagem(mensagemDe(falha, 'Não foi possível concluir.'))
    } finally {
      setOcupado(false)
    }
  }

  if (!clientes) return <div><header className="pagamentos__topo"><h3>Cobranças</h3><button type="button" onClick={aoConfigurarPix}>Configurar pagamentos</button></header><p>{erro || 'Carregando…'}</p>{erro && <button type="button" onClick={() => void carregar()}>Tentar novamente</button>}</div>
  const linhas: Linha[] = clientes
    .filter((linha) => (!filtro || linha.status === filtro) && [linha.cliente.nome, linha.cliente.email, linha.planoNome, linha.txid].some(valor => (valor ?? '').toLowerCase().includes(busca.trim().toLowerCase())))
    .sort((a, b) => prioridade(a.status) - prioridade(b.status) || (b.pagoEm ?? b.informadoEm ?? b.criadoEm).localeCompare(a.pagoEm ?? a.informadoEm ?? a.criadoEm))
  return (
    <section className="comercial__usuarios pagamentos" aria-label="Gestão de pagamentos">
      <header className="pagamentos__topo"><div><h3>Cobranças</h3><p className="comercial__nota" aria-live="polite">{linhas.length} de {clientes.length} cobranças</p></div><button type="button" onClick={aoConfigurarPix}>Configurar pagamentos</button></header>
      <div className="pagamentos__barra">
      <div className="comercial__fluxo-pagamentos" role="group" aria-label="Etapas das cobranças">{FILTROS.filter(([v])=>['','pendente','informado','pago'].includes(v)).map(([v,rotulo])=><button type="button" key={v} aria-pressed={filtro===v} onClick={()=>setFiltro(v)}><span>{rotulo}</span><strong>{clientes.filter(c=>!v||c.status===v).length}</strong></button>)}</div>
      <form className="comercial__filtros pagamentos__filtros" aria-label="Filtrar pagamentos" onSubmit={(evento) => evento.preventDefault()}>
          <select aria-label="Situação" value={filtro} onChange={(evento) => setFiltro(evento.target.value)}>
            {FILTROS.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo} ({clientes.filter(l => !valor || l.status === valor).length})</option>)}
          </select>
        <input aria-label="Buscar pagamento" type="search" value={busca} onChange={evento => setBusca(evento.target.value)} placeholder="Buscar pagamento" />
        <button type="button" onClick={carregar}>Atualizar</button>
      </form>
      </div>
      {erro && <p className="comercial__erro" role="alert">{erro} Os últimos registros carregados continuam visíveis.</p>}
      {mensagem && <p className="comercial__erro" role="alert">{mensagem}</p>}
      {linhas.length === 0 ? <p>Nenhum pagamento nesta situação.</p> : (
        <ul className="comercial__clientes" aria-label="Pagamentos">
          {linhas.map((linha) => (
            <li key={linha.id}><details className="comercial__cliente comercial__pagamento"><summary>
              <span className="comercial__cliente-nome"><strong>{linha.cliente.nome}</strong><small>{linha.cliente.email}</small></span>
              <span>{formatarReais(linha.valorCentavos)}</span>
              <span className="comercial__selo pagamentos__estado" data-status={linha.status}>{STATUS_DO_PAGAMENTO[linha.status]}</span>
              <span>{formatarData(linha.pagoEm ?? linha.informadoEm ?? linha.criadoEm)}</span>
              </summary><div className="comercial__detalhe comercial__pagamento-detalhe">
              <ol className="comercial__fluxo-cobranca" aria-label="Jornada da cobrança"><li data-ok="true">Contratação</li><li data-ok={Boolean(linha.informadoEm)||linha.status==='informado'||linha.status==='pago'}>Aviso recebido</li><li data-ok={linha.status==='pago'}>Conferência bancária</li><li data-ok={linha.status==='pago'}>Pagamento confirmado</li></ol>
              <small>Proposta: {linha.planoNome ?? linha.planoId ?? 'Plano não identificado'}</small>
              {linha.cupomCodigo&&<small>Cupom: {linha.cupomCodigo} · desconto de {formatarReais(linha.descontoCentavos??0)}</small>}
              <small>Aceite: {linha.aceiteAssinaturaEm ? formatarData(linha.aceiteAssinaturaEm) : 'registro anterior ao aceite separado'}</small>
              {linha.nomePagador && <small>Pagador informado: <strong>{linha.nomePagador}</strong></small>}
              {linha.txid && <small>Cobrança {linha.txid}</small>}
              {linha.referenciaBancaria && <small>Ref. bancária {linha.referenciaBancaria}</small>}
              {linha.status === 'pendente' && <p className="comercial__nota">Aguardando o aviso do cliente. Nenhum recebimento foi confirmado.</p>}
              {linha.cliente.papel === 'administradora' && <p className="comercial__nota">Conta administrativa: acesso integral sem assinatura. A cobrança anterior permanece no histórico para conciliação ou encerramento.</p>}
              {(linha.status === 'informado' || linha.status === 'pendente') && (
                <span className="comercial__acoes">
                  {linha.status === 'informado' && <button type="button" disabled={ocupado} onClick={() => decidir(linha.id, true)}>Confirmar recebimento</button>}
                  <button type="button" disabled={ocupado} onClick={() => decidir(linha.id, false)}>{linha.status === 'pendente' ? 'Encerrar cobrança não paga' : 'Recusar'}</button>
                </span>
              )}
            </div></details></li>
          ))}
        </ul>
      )}
    </section>
  )
}
