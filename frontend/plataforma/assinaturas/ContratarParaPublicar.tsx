import { useEffect, useState } from 'react'
import { incluiDesign, PrecoAlteradoError, buscarMinhaAssinatura, formatarReais, informarPagamento, solicitarPagamento, type ConfiguracaoPix, type PagamentoDaConta, type PixBrCode, type Plano } from './assinatura'
import CampoCupom from './CampoCupom'
import type { SimulacaoCupom } from './assinatura'
import './assinatura.css'

interface Props {
  // Tenta publicar de novo (usado depois que a pessoa contratou e o pagamento foi confirmado).
  aoTentarPublicarNovamente: () => void
  aoFechar: () => void
  publicando: boolean
}

// Aparece quando a API recusa publicar por falta de assinatura. O rascunho já foi salvo antes de abrir isto.
// O Pix é conferido manualmente; informar o pagamento nunca libera a publicação sozinho.
export default function ContratarParaPublicar({ aoTentarPublicarNovamente, aoFechar, publicando }: Props) {
  const [oferta, setOferta] = useState<Plano | null>(null)
  const [ofertas, setOfertas] = useState<Plano[]>([])
  const [planoId, setPlanoId] = useState('')
  const [contratacaoDisponivel, setContratacaoDisponivel] = useState(true)
  const [erro, setErro] = useState('')
  const [ocupada, setOcupada] = useState(false)
  const [pix, setPix] = useState<ConfiguracaoPix | null>(null)
  const [brCode, setBrCode] = useState<PixBrCode | null>(null)
  const [pagamento, setPagamento] = useState<PagamentoDaConta | null>(null)
  const [aceitouAssinatura, setAceitouAssinatura] = useState(false)
  const [nomePagador, setNomePagador] = useState('')
  const [cupom,setCupom]=useState<SimulacaoCupom|null>(null)
  const alterarCupom=(v:SimulacaoCupom|null)=>{setCupom(v);setAceitouAssinatura(false)}

  useEffect(() => {
    buscarMinhaAssinatura()
      .then((dados) => {
        setOferta(dados.oferta)
        setOfertas(dados.ofertas ?? (dados.oferta ? [dados.oferta] : []))
        setPlanoId(dados.oferta?.id ?? '')
        setPix(dados.pix)
        setBrCode(dados.brCode ?? null)
        setContratacaoDisponivel(dados.contratacaoDisponivel)
        setPagamento(dados.pagamentos.find((item) => item.status === 'pendente' || item.status === 'informado') ?? null)
      })
      .catch((falha) => setErro(falha instanceof Error ? falha.message : 'Não foi possível consultar o plano.'))
  }, [])

  const escolhido = ofertas.find((plano) => plano.id === planoId) ?? oferta
  const precisaAceite = !pagamento || (pagamento.status === 'pendente' && !pagamento.aceiteAssinaturaEm)

  async function contratar() {
    if (!escolhido || !aceitouAssinatura) return
    setOcupada(true)
    setErro('')
    try {
      const solicitacao = await solicitarPagamento(pagamento?.planoId ?? escolhido.id,pagamento?.valorCentavos ?? cupom?.totalCentavos ?? escolhido.valorCentavos,pagamento?undefined:cupom??undefined)
      setPagamento(solicitacao.pagamento)
      setPix(solicitacao.pix)
      setBrCode(solicitacao.brCode ?? null)
    } catch (falha) {
      if (falha instanceof PrecoAlteradoError) {
        alterarCupom(null)
        await buscarMinhaAssinatura().then(dados => {
          setOferta(dados.oferta); setOfertas(dados.ofertas ?? (dados.oferta ? [dados.oferta] : [])); setPix(dados.pix); setBrCode(dados.brCode ?? null); setContratacaoDisponivel(dados.contratacaoDisponivel); setPagamento(dados.pagamentos.find(item => item.status === 'pendente' || item.status === 'informado') ?? null)
        }).catch(() => undefined)
      }
      setErro(falha instanceof Error ? falha.message : 'Não foi possível iniciar a contratação.')
    } finally {
      setOcupada(false)
    }
  }

  async function informar() {
    if (!pagamento) return
    if (nomePagador.trim().length < 2) { setErro('Informe o nome da pessoa que realizou o Pix.'); return }
    setOcupada(true)
    setErro('')
    try {
      setPagamento(await informarPagamento(pagamento.id, nomePagador))
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível informar o pagamento.')
    } finally {
      setOcupada(false)
    }
  }

  const periodo = escolhido?.periodicidade === 'anual' ? 'ano' : 'mês'
  const incluiCriacaoPersonalizada = incluiDesign(escolhido)
  return (
    <div className="contratacao__fundo" role="presentation">
      <section className="contratacao" role="dialog" aria-modal="true" aria-labelledby="contratacao-titulo">
        <h2 id="contratacao-titulo">{escolhido ? `Para publicar, contrate o plano ${escolhido.nome}` : 'Para publicar, contrate um plano'}</h2>
        <p className="contratacao__aviso">Seu rascunho foi salvo. Você continua editando normalmente.</p>
        {escolhido ? (
          <>
            {ofertas.length > 1 && (
              <label>Plano
                <select aria-label="Plano" value={escolhido.id} disabled={Boolean(pagamento)} onChange={(evento) => {setPlanoId(evento.target.value);alterarCupom(null)}}>
                  {ofertas.map((plano) => <option key={plano.id} value={plano.id}>{plano.nome} · {formatarReais(plano.valorCentavos)}/{plano.periodicidade === 'anual' ? 'ano' : 'mês'}</option>)}
                </select>
              </label>
            )}
            <p className="contratacao__preco"><strong>{formatarReais(escolhido.valorCentavos)}</strong> / {periodo}</p>
            {escolhido.descricao && <p className="contratacao__aviso">{escolhido.descricao}</p>}
            {incluiCriacaoPersonalizada && (
              <p className="contratacao__aviso">Criação inicial pela equipe G3: {(escolhido.valorCriacaoCentavos ?? 0) > 0 ? `${formatarReais(escolhido.valorCriacaoCentavos!)} — cobrada à parte.` : 'orçamento combinado e cobrado à parte.'}</p>
            )}
            <ul className="contratacao__beneficios">
              <li>Publicação de {escolhido.limiteSitesPublicados === 1 ? 'um site' : `até ${escolhido.limiteSitesPublicados} sites`}</li>
              {escolhido.cardapioDisponivel !== false && <li>Cardápio interativo</li>}
              {escolhido.whatsappDisponivel !== false && <li>WhatsApp integrado</li>}
              {escolhido.gamificacaoDisponivel !== false && <li>Missões e gamificação</li>}
              {escolhido.cena3dDisponivel !== false && <li>Cenas 3D</li>}
              {escolhido.efeitosDisponiveis !== false && <li>Cascatas, marcas animadas e partículas</li>}
              {(escolhido.servicosInclusos?.length ? escolhido.servicosInclusos : ['Hospedagem incluída', 'Endereço público exclusivo', 'Editar e republicar quando quiser']).map((servico) => <li key={servico}>{servico}</li>)}
              {(escolhido.limiteManutencao ?? 0) > 0 && <li>Até {escolhido.limiteManutencao} solicitações de manutenção por período</li>}
            </ul>
          </>
        ) : !erro && <p>Consultando o plano…</p>}
        {erro && <p className="contratacao__erro" role="alert">{erro}</p>}
        {!contratacaoDisponivel && <p className="contratacao__aviso">O Pix ainda não foi configurado pela administradora.</p>}
        {!pagamento && escolhido && <CampoCupom key={escolhido.id} planoId={escolhido.id} cupom={cupom} aoAlterar={alterarCupom} desabilitado={ocupada}/>}
        {precisaAceite && escolhido && (
          <label className="minha-assinatura__aceite"><input type="checkbox" checked={aceitouAssinatura} onChange={(evento) => setAceitouAssinatura(evento.target.checked)} />
            <span>Li e aceito a proposta do plano {pagamento?.planoNome ?? escolhido.nome}, no valor de {formatarReais(pagamento?.valorCentavos ?? escolhido.valorCentavos)} por {periodo}{!pagamento && cupom && ' (esta cobrança com desconto: '+formatarReais(cupom.totalCentavos)+')'}, e os <a href="/termos" target="_blank" rel="noreferrer">Termos de uso</a>.</span>
          </label>
        )}
        {pagamento && pix && (
          <div className="minha-assinatura__pix">
            {brCode
              ? <img src={brCode.qrDataUrl} alt="QR Code Pix com o valor da cobrança" />
              : pix.qrCode ? <img src={pix.qrCode} alt="QR Code Pix" /> : null}
            <p>Total desta cobrança: <strong>{formatarReais(pagamento.valorCentavos)}</strong></p>
            {pagamento.cupomCodigo&&<p className="contratacao__aviso">Cupom: {pagamento.cupomCodigo} · desconto de {formatarReais(pagamento.descontoCentavos??0)}</p>}
            <p>Recebedor: <strong>{pix.nomeRecebedor}</strong></p>
            {brCode && (
              <>
                <label>Pix copia e cola<input readOnly value={brCode.copiaECola} /></label>
                <button type="button" onClick={() => navigator.clipboard.writeText(brCode.copiaECola)}>Copiar código Pix</button>
              </>
            )}
            <label>Chave Pix<input readOnly value={pix.chave} /></label>
            <button type="button" onClick={() => navigator.clipboard.writeText(pix.chave)}>Copiar chave Pix</button>
            <p className="contratacao__aviso">Não há cobrança automática. Após o Pix, informe o pagamento e aguarde a conferência bancária.</p>
            {pagamento.status === 'pendente' && !precisaAceite && <label>Nome de quem fez o Pix<input value={nomePagador} minLength={2} maxLength={120} onChange={(evento) => setNomePagador(evento.target.value)} placeholder="Nome como aparece no pagamento" /></label>}
          </div>
        )}
        <div className="contratacao__acoes">
          <button type="button" className="contratacao__principal" onClick={precisaAceite ? contratar : informar} disabled={!escolhido || ocupada || !contratacaoDisponivel || pagamento?.status === 'informado' || (precisaAceite && !aceitouAssinatura)}>
            {ocupada ? 'Aguarde…' : pagamento?.status === 'informado' ? 'Aguardando conferência' : precisaAceite ? 'Aceitar e ver dados do Pix' : 'Informar que paguei'}
          </button>
          <button type="button" onClick={aoTentarPublicarNovamente} disabled={publicando}>{publicando ? 'Verificando…' : 'Já contratei — publicar'}</button>
          <button type="button" onClick={aoFechar}>Agora não</button>
        </div>
      </section>
    </div>
  )
}
