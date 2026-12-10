import { registrarDesempenho, linkComReferenciaPrumo } from '../../monitoramento/desempenho-publico'
import { useEffect, useId, useRef, useState, useTransition, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import {
  achar,
  chaveDoModelo, precoAtual, promocaoAtiva, disponivelParaCompra, saldoNoPedido,
  adicionarAoPedido,
  alternarComplemento,
  incluidosEscolhidos,
  podeMarcarComplemento,
  formatarReais,
  montarLinkWhatsapp,
  montarMensagem,
  mudarQuantidade,
  removerDoPedido,
  subtotalDoItem,
  precoDeReferencia, economiaDoItem, resumoDaEconomia,
  taxaDoPedido,
  taxaPendente,
  validarNumeroWhatsapp,
  type ConfigDoCardapio,
  type AparenciaDoProduto,
  type ConfigDoWhatsapp,
  type ItemDoPedido,
  type Pedido,
} from './regras-do-cardapio-e-pedido'

export function estiloDoProduto(a?:AparenciaDoProduto):CSSProperties|undefined{
  if(!a)return undefined
  const cor=(v?:string)=>v&&/^#[0-9a-f]{6}$/i.test(v)?v:undefined
  const px=(v:number|undefined,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v))+'px':undefined
  return {'--produto-fundo':cor(a.fundo),'--produto-texto':cor(a.texto),'--produto-destaque':cor(a.destaque),'--produto-borda':cor(a.borda),'--produto-raio':px(a.raio,0,40),'--produto-altura':px(a.altura,160,520),'--produto-titulo':px(a.tamanhoTitulo,16,48),'--produto-fonte':a.fonte==='serifada'?'Georgia, serif':a.fonte==='sem-serifa'?'system-ui, sans-serif':undefined,'--produto-fit':a.enquadramento==='contain'?'contain':undefined} as CSSProperties
}

// O pedido é do visitante: vive só neste navegador, nesta página. Nada do que ele escolhe é enviado ao servidor
// nem altera o conteúdo do proprietário.

// Texto livre do pedido. O que a pessoa digita aparece na hora (estado local); a atualização do pedido, que refaz a
// página inteira, vai como transição: o React a interrompe se vier outra tecla, então digitar não engasga em celular fraco.
function TextoDoPedido({ valor, aoConfirmar, ...campo }: { valor: string; aoConfirmar: (texto: string) => void; id: string; rows: number; maxLength: number; placeholder: string; 'data-endereco-entrega'?: boolean }) {
  const [texto, definirTexto] = useState(valor)
  const [, iniciarTransicao] = useTransition()
  return (
    <textarea
      {...campo}
      value={texto}
      onChange={(e) => {
        const proximo = e.target.value
        definirTexto(proximo)
        iniciarTransicao(() => aoConfirmar(proximo))
      }}
    />
  )
}

export interface ContextoDoPedido {
  cardapioId?:string
  whatsappResumoId?:string
  cardapio: ConfigDoCardapio | null
  pedido: Pedido
  aoMudarPedido: (proximo: Pedido) => void
  // Botão do WhatsApp configurado para aparecer dentro do resumo (ou null).
  whatsappDoResumo: ConfigDoWhatsapp | null
  whatsappDoPedido?: ConfigDoWhatsapp | null
  idDoResumo?: string
  mostrarDoca?: boolean
}

function IconeWhatsapp() {
  return (
    <svg className="site-whatsapp__icone" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.600-1.200A9 9 0 1 0 12 3z" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinejoin="round" /><path d="M9 8.500c0 3.500 3 6.500 6.500 6.500l1.200-1.500-2.200-1-.9.900c-1-.4-2-1.400-2.400-2.400l.9-.9-1-2.200L9 8.500z" fill="currentColor" />
    </svg>
  )
}

// Atributos extras (data-cid, tabIndex...) vêm do editor e são repassados ao elemento principal.
type AtributosExtras = { className?: string; style?: CSSProperties; [atributo: string]: unknown }

export function BotaoWhatsapp({ cardapioId, whatsappId, config, cardapio, pedido, modoEdicao, className = '', style, aoClicar, aoCompletarPedido, ...extras }: {
  cardapioId?:string
  whatsappId?:string
  config: ConfigDoWhatsapp
  cardapio: ConfigDoCardapio | null
  pedido: Pedido
  modoEdicao: boolean
  aoClicar?: (evento: MouseEvent<HTMLElement>) => void
  aoCompletarPedido?: (evento: MouseEvent<HTMLButtonElement>) => void
} & AtributosExtras) {
  const texto = config.textoDoBotao.trim() || 'Abrir WhatsApp'
  const numeroValido = validarNumeroWhatsapp(config.numero).valido
  const semPedido = Boolean(cardapio) && config.incluirPedido && pedido.itens.length === 0
  const link = !modoEdicao && config.ativo && !semPedido ? montarLinkWhatsapp(config, cardapio, pedido) : ''
  const conteudo = <><IconeWhatsapp />{texto}</>
  if (modoEdicao) {
    return <div {...extras} className={`site-whatsapp ${className}`} style={style} onClick={aoClicar}>{conteudo}{!numeroValido && <small> — informe o número no painel</small>}</div>
  }
  if (!config.ativo || !numeroValido) return null
  if (!link) {
    const semEndereco = config.perguntarEntrega && pedido.entrega !== 'retirada' && !pedido.enderecoDeEntrega?.trim() && pedido.itens.length > 0
    return (
      <div className="site-whatsapp-bloco">
        <button type="button" {...extras} className={`site-whatsapp ${className}`} style={style} disabled>{conteudo}</button>
        <p className="site-whatsapp__dica" role="status">{semEndereco ? 'Informe o endereço de entrega ou escolha retirada na loja.' : taxaPendente(config,pedido) ? 'Selecione um bairro atendido pela loja.' : 'Escolha um produto para montar o pedido.'}</p>
        {aoCompletarPedido && (semEndereco || taxaPendente(config,pedido)) && <button type="button" className="site-whatsapp__completar" onClick={aoCompletarPedido}>Completar dados de entrega</button>}
      </div>
    )
  }
  return <a {...extras} className={`site-whatsapp ${className}`} style={style} href={link} target="_blank" rel="noopener noreferrer" onClick={e=>{const atualizado=montarLinkWhatsapp(config,cardapio,pedido);if(!atualizado){e.preventDefault();return}e.currentTarget.href=atualizado;const raiz=e.currentTarget.closest<HTMLElement>("[data-desempenho-site]");if(!raiz?.dataset.desempenhoSite||!raiz.dataset.desempenhoPagina||!whatsappId)return;const temPedido=Boolean(cardapio&&config.incluirPedido&&pedido.itens.length);const id=registrarDesempenho(raiz.dataset.desempenhoSite,raiz.dataset.desempenhoPagina,temPedido?'pedido':'whatsapp',temPedido?{componente:cardapioId,whatsappId,itens:pedido.itens.map(i=>({produtoId:i.produtoId,quantidade:i.quantidade,complementoIds:i.complementoIds,copos:i.copos})),entrega:pedido.entrega,bairroEntregaId:pedido.bairroEntregaId}:{whatsappId});if(id){const a=e.currentTarget;a.href=linkComReferenciaPrumo(atualizado,id)}}}>{conteudo}</a>
}

export function focarDadosEntrega(area: HTMLElement | null) {
  const endereco = area?.querySelector<HTMLTextAreaElement>('textarea[data-endereco-entrega]')
  const campo = endereco && !endereco.value.trim() ? endereco : area?.querySelector<HTMLElement>('select[data-bairro-entrega]:invalid') ?? endereco ?? area?.querySelector<HTMLElement>('input[type="radio"]')
  campo?.focus()
  campo?.scrollIntoView({ block: 'center', behavior: 'auto' })
}

export function CardapioInterativo({ cardapio, titulo, subtitulo, texto, className, style, modoEdicao, contexto, seguro, aoClicar, editarTitulo, editarAviso, produtoSelecionado, aoSelecionarProduto, aoAcaoProduto, ...extras }: {
  cardapio: ConfigDoCardapio
  titulo: string
  subtitulo?: string
  texto: string
  modoEdicao: boolean
  contexto: ContextoDoPedido
  seguro: (endereco: string) => string
  aoClicar: (evento: MouseEvent<HTMLElement>) => void
  editarTitulo?: ReactNode
  editarAviso?: ReactNode
  produtoSelecionado?: string
  aoSelecionarProduto?: (id: string) => void
  aoAcaoProduto?: (id: string, acao: 'duplicar' | 'subir' | 'descer' | 'editar' | 'similares') => void
} & AtributosExtras) {
  const { pedido, aoMudarPedido } = contexto
  const idCampos = useId()
  const [categoriaId, definirCategoria] = useState('')
  const [variantes, definirVariantes] = useState<Record<string,string>>({})
  const [simulando, definirSimulando] = useState(false)
  const [codigoCupom,definirCodigoCupom]=useState('')
  const [cupomAplicado,definirCupomAplicado]=useState('')
  const dialogo = useRef<HTMLDialogElement>(null)
  const demonstracao = cardapio.compraDemonstrativa === true
  const loja = demonstracao || cardapio.vitrineLoja===true
  const [agora,definirAgora]=useState(()=>Date.now())
  useEffect(()=>{if(!cardapio.produtos.some(p=>p.promocao?.terminaEm)&&!cardapio.cupomDemonstrativo?.terminaEm)return;const timer=setInterval(()=>definirAgora(Date.now()),1000);return ()=>clearInterval(timer)},[cardapio.produtos,cardapio.cupomDemonstrativo])
  useEffect(()=>{const d=dialogo.current;if(simulando&&d&&!d.open)d.showModal();else if(!simulando&&d?.open)d.close()},[simulando])
  const [adicionado, definirAdicionado] = useState('')
  const proximoId = useRef(1)
  const areaDoPedido = useRef<HTMLDivElement>(null)
  const [pedidoNaTela, definirPedidoNaTela] = useState(false)

  const categorias = cardapio.categorias.filter((categoria) => cardapio.produtos.some((produto) => produto.categoriaId === categoria.id && (modoEdicao || produto.visivel)))
  const categoriaDoProduto = modoEdicao ? cardapio.produtos.find(p => p.id === produtoSelecionado)?.categoriaId : undefined
  const categoriaAtual = categorias.find((categoria) => categoria.id === (categoriaDoProduto ?? categoriaId)) ?? categorias[0]
  const produtos = cardapio.produtos.filter((produto) => produto.categoriaId === categoriaAtual?.id && (modoEdicao || produto.visivel))
  const complementos = cardapio.complementos.filter((complemento) => complemento.disponivel)
  const configPedido = demonstracao ? null : contexto.whatsappDoPedido ?? contexto.whatsappDoResumo
  const grupos = new Map<string, typeof produtos>()
  if(loja&&!modoEdicao)for(const p of produtos){const chave=chaveDoModelo(p);const lista=grupos.get(chave)??[];lista.push(p);grupos.set(chave,lista)}
  const vitrines=loja&&!modoEdicao?[...grupos.values()]:produtos.map(p=>[p])
  const economia=resumoDaEconomia(cardapio,pedido,cupomAplicado,agora)
  const taxaEntrega = taxaDoPedido(cardapio, pedido, configPedido)
  const total=economia.liquido+taxaEntrega
  const temItens = pedido.itens.length > 0
  const pronto = Boolean(configPedido?.ativo && temItens && montarLinkWhatsapp(configPedido, cardapio, pedido))
  const tituloDoPedido = cardapio.tituloDoPedido?.trim() || 'Meu pedido.'
  const etapasDoPedido = cardapio.etapasDoPedido?.length === 4 ? cardapio.etapasDoPedido : ['Escolher', 'Personalizar', 'Receber', 'Enviar']
  const textoDoPedidoVazio = cardapio.textoDoPedidoVazio?.trim() || 'Escolha um produto para começar seu pedido.'

  useEffect(() => {
    const area = areaDoPedido.current
    if (!area || modoEdicao || typeof IntersectionObserver === 'undefined') return
    const observador = new IntersectionObserver((entradas) => definirPedidoNaTela(entradas[0].isIntersecting), { threshold: 0.1 })
    observador.observe(area)
    return () => observador.disconnect()
  }, [modoEdicao])

  function adicionar(evento: MouseEvent<HTMLButtonElement>, id: string) {
    if (modoEdicao) return
    evento.stopPropagation()
    const produto = achar(cardapio.produtos, id)
    if (!produto || !disponivelParaCompra(produto) || saldoNoPedido(produto,pedido)<1) return
    // Ao voltar para uma página, o carrinho é preservado, mas a referência pode ter sido remontada.
    const idDoItem = Math.max(proximoId.current, ...pedido.itens.map(item => item.id + 1))
    proximoId.current = idDoItem + 1
    aoMudarPedido(adicionarAoPedido(pedido, produto, idDoItem, cardapio.produtos))
    definirAdicionado(id)
    window.setTimeout(() => definirAdicionado(''), 850)
  }

  // Lista de complementos de um item avulso ou de um copo de combo (indiceDoCopo).
  function escolhaDeComplementos(item: ItemDoPedido, indiceDoCopo?: number) {
    if (complementos.length === 0) return null
    const produtoDoCopo = achar(cardapio.produtos, indiceDoCopo === undefined ? item.produtoId : item.copos?.[indiceDoCopo]?.produtoId ?? '')
    const marcados = indiceDoCopo === undefined ? item.complementoIds : item.copos?.[indiceDoCopo]?.complementoIds ?? []
    return (
      <div className="cardapio__complementos">
        {produtoDoCopo?.complementosInclusos !== undefined && (
          <p className="cardapio__limite" aria-live="polite">Complementos inclusos: {incluidosEscolhidos(cardapio, item, indiceDoCopo)} de {produtoDoCopo.complementosInclusos}</p>
        )}
        {complementos.map((complemento, indice) => (
          <div key={complemento.id} className="cardapio__complemento-bloco">
            {complemento.grupo && complemento.grupo !== complementos[indice - 1]?.grupo && <strong className="cardapio__grupo">{complemento.grupo}</strong>}
            <label className="cardapio__complemento">
              <input
                type="checkbox"
                checked={marcados.includes(complemento.id)}
                disabled={!podeMarcarComplemento(cardapio, item, complemento.id, indiceDoCopo)}
                onChange={(e) => aoMudarPedido(alternarComplemento(pedido, cardapio, item.id, complemento.id, e.target.checked, indiceDoCopo))}
              />
              <span>{complemento.nome}</span>
              <span>{complemento.precoCentavos === 0 ? 'incluso' : `+ ${formatarReais(complemento.precoCentavos)}`}</span>
            </label>
          </div>
        ))}
      </div>
    )
  }

  function completarPedido() {
    focarDadosEntrega(areaDoPedido.current)
  }

  const botaoWhatsapp = !demonstracao && contexto.whatsappDoResumo && (
    <BotaoWhatsapp cardapioId={contexto.cardapioId} whatsappId={contexto.whatsappResumoId} config={contexto.whatsappDoResumo} cardapio={cardapio} pedido={pedido} modoEdicao={false} className="site-whatsapp--resumo" aoCompletarPedido={completarPedido} />
  )

  return (
    <section {...extras} className={className} style={style} onClick={aoClicar} data-compra-demonstrativa={demonstracao?'sim':undefined} data-vitrine-loja={loja?'sim':undefined} aria-label={titulo || (demonstracao?'Coleção':'Cardápio')}>
      <div className="cardapio__cabecalho">
        {editarTitulo ?? (titulo && <h2>{titulo}</h2>)}
        {subtitulo?.trim() && <p>{subtitulo}</p>}
      </div>
      {categorias.length > 1 && (
        <div className="cardapio__abas" role="group" aria-label="Categoria">
          {categorias.map((categoria) => (
            <button key={categoria.id} type="button" aria-pressed={categoria.id === categoriaAtual?.id} onClick={(e) => { e.stopPropagation(); definirCategoria(categoria.id); if (modoEdicao) aoSelecionarProduto?.('') }}>{categoria.nome}</button>
          ))}
        </div>
      )}
      <div className="cardapio__grade">
        {vitrines.map((opcoes, indice) => {
          const chave=opcoes[0].id
          const produto=opcoes.find(p=>p.id===variantes[chave])??opcoes.find(p=>disponivelParaCompra(p))??opcoes[0]
          const imagem = seguro(produto.imagem)
          const promo=promocaoAtiva(produto,agora),preco=precoAtual(produto,agora)
          const antigo=precoDeReferencia(produto,agora)
          const saldo=saldoNoPedido(produto,pedido)
          return (
            <article key={chave} className={`cardapio__produto${produto.visivel ? '' : ' cardapio__produto--oculto'}${modoEdicao && produtoSelecionado === produto.id ? ' cardapio__produto--selecionado' : ''}`} data-produto={produto.id} data-produto-estilo={produto.aparencia?'personalizado':undefined} data-produto-foto={produto.aparencia?.foto} data-produto-efeito={produto.aparencia?.efeito} style={estiloDoProduto(produto.aparencia)}
              tabIndex={modoEdicao && aoSelecionarProduto ? 0 : undefined}
              onClick={modoEdicao && aoSelecionarProduto ? e => { e.stopPropagation(); aoSelecionarProduto(produto.id) } : undefined}
              onKeyDown={modoEdicao && aoSelecionarProduto ? e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); aoSelecionarProduto(produto.id) } } : undefined}>
              {modoEdicao && produtoSelecionado === produto.id && aoAcaoProduto && <div className="cardapio__acoes-editor" role="group" aria-label="Ações do produto" onClick={e => e.stopPropagation()}>
                <button type="button" title="Editar produto" aria-label="Editar produto" onClick={() => aoAcaoProduto(produto.id, 'editar')}>Editar</button>
                <button type="button" title="Duplicar produto" aria-label="Duplicar produto" disabled={cardapio.produtos.length >= 200} onClick={() => aoAcaoProduto(produto.id, 'duplicar')}>⧉</button>
                <button type="button" aria-label="Mover produto para antes" disabled={indice === 0} onClick={() => aoAcaoProduto(produto.id, 'subir')}>↑</button>
                <button type="button" aria-label="Mover produto para depois" disabled={indice === produtos.length - 1} onClick={() => aoAcaoProduto(produto.id, 'descer')}>↓</button>
                <button type="button" aria-label="Buscar produtos semelhantes" onClick={() => aoAcaoProduto(produto.id, 'similares')}>Similares</button>
              </div>}
              <div className="cardapio__texto">
                <span className="cardapio__tipo">{loja&&!modoEdicao?categoriaAtual?.nome:produto.tamanho ? produto.nome : ''}</span>
                <h3>{loja&&!modoEdicao?produto.nome:produto.tamanho || produto.nome}</h3>
                {loja&&!modoEdicao&&<div className="loja-grade__modelo"><small className="loja-grade__rotulo">Grade disponível</small><div className="loja-demo__tamanhos" role="group" aria-label={'Tamanhos de '+produto.nome}>{opcoes.map(p=><button key={p.id} type="button" disabled={!disponivelParaCompra(p)} title={disponivelParaCompra(p)?'Disponível':'Esgotado'} aria-label={(p.tamanho||'Único')+(disponivelParaCompra(p)?'':' — esgotado')} aria-pressed={p.id===produto.id} onClick={e=>{e.stopPropagation();definirVariantes(v=>({...v,[chave]:p.id}))}}>{p.tamanho||'Único'}</button>)}</div>{produto.estoque!==undefined&&<small className="loja-grade__estoque">{!disponivelParaCompra(produto)?'Esgotado':saldo===0?'Limite na sacola':produto.estoque<=3?'Últimas '+produto.estoque+' unidades':produto.estoque+' unidades disponíveis'}</small>}</div>}
                {produto.descricao && <p className="cardapio__descricao">{produto.descricao}</p>}
                {antigo>preco && <s className="cardapio__preco-antigo">De {formatarReais(antigo)}</s>}
                <div className="cardapio__preco">{formatarReais(preco)}</div>
                {antigo>preco&&<small className="loja-economia__item">Economize {formatarReais(antigo-preco)}</small>}
                {promo?.terminaEm&&<small className="loja-promo__prazo">Até {promo.terminaEm.split('-').reverse().join('/')} · Aproveite agora</small>}
                {disponivelParaCompra(produto)&&saldo>0
                  ? <button type="button" className="cardapio__adicionar" data-adicionar={produto.id} aria-label={`Adicionar ${produto.nome} ${produto.tamanho}`.trim()} onClick={(e) => adicionar(e, produto.id)}>{adicionado === produto.id ? 'Adicionado ✓' : <>Adicionar <span aria-hidden="true">＋</span></>}</button>
                  : <span className="cardapio__indisponivel">{saldo===0&&disponivelParaCompra(produto)?'Limite na sacola':'Indisponível'}</span>}
                {modoEdicao && !produto.visivel && <span className="cardapio__indisponivel">Oculto no site</span>}
              </div>
              {promo&&(promo.etiqueta||promo.descontoPercentual>0)&&<div className="loja-promo__tag" style={{background:/^#[0-9a-f]{6}$/i.test(promo.cor??'')?promo.cor:undefined}}>{promo.etiqueta}{promo.descontoPercentual>0&&<strong>−{promo.descontoPercentual}%</strong>}</div>}
              {imagem && <img src={imagem} alt={`${produto.nome} ${produto.tamanho} — foto ilustrativa`.trim()} loading="lazy" decoding="async" />}
            </article>
          )
        })}
        {produtos.length === 0 && modoEdicao && <p className="site-renderer__vazio">Cardápio sem produtos. Abra o painel do elemento para adicionar.</p>}
        {texto.trim() && <div className="cardapio__produto cardapio__nota"><p>{editarAviso ?? texto}</p></div>}
      </div>

      <div className="cardapio__pedido" id={(contexto.idDoResumo ?? 'meu-pedido')+(modoEdicao?'-edicao':'')} data-meu-pedido ref={areaDoPedido}>
        <h2>{tituloDoPedido}</h2>
        <ol className="cardapio__etapas" aria-label="Etapas do pedido">
          {etapasDoPedido.map((nome,i)=><li key={i} data-concluida={i===0?temItens:i===2?pronto:false} aria-current={(!temItens?0:!configPedido?1:!pronto?2:3)===i?'step':undefined}><span>{i+1}</span>{nome}</li>)}
        </ol>
        {!temItens && <p className="cardapio__vazio">{textoDoPedidoVazio}</p>}
        {temItens && (
          <div className="cardapio__pedido-grade">
            <div className="cardapio__painel">
              <h3>{loja?'Itens da sua sacola':'Seu copo, do seu jeito.'}</h3>
              {pedido.itens.map((item) => {
                const produto = achar(cardapio.produtos, item.produtoId)
                return (
                  <div key={item.id} className="cardapio__item" data-item={item.id}>
                    <div className="cardapio__item-topo">
                      <strong>{produto?.nome} {produto?.tamanho}</strong>
                      <button type="button" className="cardapio__remover" aria-label={`Remover ${produto?.nome ?? 'item'} ${produto?.tamanho ?? ''} do pedido`.replace(/\s+/g, ' ')} onClick={() => aoMudarPedido(removerDoPedido(pedido, item.id))}>Remover</button>
                    </div>
                    <div className="cardapio__quantidade">
                      <button type="button" aria-label={`Diminuir quantidade de ${produto?.nome ?? 'item'} ${produto?.tamanho ?? ''}`.trim()} onClick={() => aoMudarPedido(mudarQuantidade(pedido, cardapio, item.id, -1))}>−</button>
                      <span data-quantidade>{item.quantidade}</span>
                      <button type="button" aria-label={`Aumentar quantidade de ${produto?.nome ?? 'item'} ${produto?.tamanho ?? ''}`.trim()} onClick={() => aoMudarPedido(mudarQuantidade(pedido, cardapio, item.id, 1))}>+</button>
                      <small>{loja?'unidades':'copos iguais'}</small>
                    </div>
                    {item.copos?.length
                      ? item.copos.map((copo, indice) => {
                          const copoProduto = achar(cardapio.produtos, copo.produtoId)
                          return (
                            <div key={indice} className="cardapio__copo-do-combo">
                              <strong className="cardapio__grupo">Copo {indice + 1} · {copoProduto?.tamanho || copoProduto?.nome}</strong>
                              {escolhaDeComplementos(item, indice)}
                            </div>
                          )
                        })
                      : !produto?.semComplementos && escolhaDeComplementos(item)}
                  </div>
                )
              })}
              {configPedido?.perguntarEntrega ? (
                <div className="cardapio__complementos" role="radiogroup" aria-label="Como você quer receber">
                  <label className="cardapio__complemento">
                    <input type="radio" name={`entrega-${idCampos}`} checked={(pedido.entrega ?? 'entrega') === 'entrega'} onChange={() => aoMudarPedido({ ...pedido, entrega: 'entrega' })} />
                    <span>Entrega no endereço</span>
                  </label>
                  <label className="cardapio__complemento">
                    <input type="radio" name={`entrega-${idCampos}`} checked={pedido.entrega === 'retirada'} onChange={() => aoMudarPedido({ ...pedido, entrega: 'retirada' })} />
                    <span>Retirada na loja</span>
                  </label>
                  {(pedido.entrega ?? 'entrega') === 'entrega' && Boolean(configPedido.bairrosEntrega?.length) && <label>Bairro de entrega<select data-bairro-entrega required value={configPedido.bairrosEntrega?.some(b=>b.id===pedido.bairroEntregaId)?pedido.bairroEntregaId:''} onChange={e=>aoMudarPedido({...pedido,bairroEntregaId:e.target.value})}><option value="">Selecione o bairro</option>{configPedido.bairrosEntrega?.map(b=><option key={b.id} value={b.id}>{b.nome} · {formatarReais(b.taxaCentavos)}</option>)}</select><small>Entrega disponível nos bairros cadastrados.</small></label>}
                  {(pedido.entrega ?? 'entrega') === 'entrega' && (
                    <label htmlFor={`endereco-entrega-${idCampos}`}>Endereço de entrega
                      <TextoDoPedido
                        data-endereco-entrega
                        id={`endereco-entrega-${idCampos}`}
                        rows={2}
                        maxLength={300}
                        placeholder="Rua, número, bairro e complemento"
                        valor={pedido.enderecoDeEntrega ?? ''}
                        aoConfirmar={(enderecoDeEntrega) => aoMudarPedido({ ...pedido, enderecoDeEntrega })}
                      />
                    </label>
                  )}
                </div>
              ) : configPedido?.solicitarEndereco && (
                <label htmlFor={`endereco-${idCampos}`}>Endereço de entrega (opcional)
                  <TextoDoPedido
                    id={`endereco-${idCampos}`}
                    rows={2}
                    maxLength={300}
                    placeholder="Rua, número, bairro e complemento"
                    valor={pedido.endereco ?? ''}
                    aoConfirmar={(endereco) => aoMudarPedido({ ...pedido, endereco })}
                  />
                </label>
              )}
              {!demonstracao&&<><label htmlFor={`obs-${idCampos}`}>Observações (opcional)</label>
              <TextoDoPedido id={`obs-${idCampos}`} rows={2} maxLength={400} placeholder={loja?'Ex.: preferência de cor':'Ex.: sem banana'} valor={pedido.observacoes} aoConfirmar={(observacoes) => aoMudarPedido({ ...pedido, observacoes })} /></>}
            </div>
            <div className="cardapio__painel">
              <h3>Resumo</h3>
              <div className="cardapio__resumo" aria-live="polite">
                {pedido.itens.map((item) => {
                  const produto = achar(cardapio.produtos, item.produtoId)
                  const nomesDe = (ids: string[]) => ids.map((id) => achar(cardapio.complementos, id)?.nome).filter(Boolean).join(', ')
                  const nomes = nomesDe(item.complementoIds)
                  return (
                    <p key={item.id}>{item.quantidade} × {produto?.nome} {produto?.tamanho}{nomes ? <><br /><span>{nomes}</span></> : null}{item.copos?.map((copo, i) => <span key={i}><br />Copo {i + 1} ({achar(cardapio.produtos, copo.produtoId)?.tamanho}): {nomesDe(copo.complementoIds) || 'sem complementos'}</span>)}<br /><em>{formatarReais(subtotalDoItem(cardapio, item,agora))}</em>{economiaDoItem(cardapio,item,agora)>0&&<small className="loja-economia__item">Economia: {formatarReais(economiaDoItem(cardapio,item,agora))}</small>}</p>
                  )
                })}
              </div>
              {configPedido?.incluirPedido && configPedido.perguntarEntrega && ((configPedido.taxaEntregaCentavos??0)>0 || Boolean(configPedido.bairrosEntrega?.length)) && <div className="cardapio__frete"><span>Produtos e adicionais</span><strong>{formatarReais(total-taxaEntrega)}</strong><span>Entrega</span><strong>{taxaPendente(configPedido,pedido)?'Selecione o bairro':taxaEntrega?formatarReais(taxaEntrega):pedido.entrega==='retirada'?'Retirada sem taxa':'Grátis'}</strong></div>}
              {demonstracao&&cardapio.cupomDemonstrativo&&<div className="loja-cupom"><label htmlFor={'cupom-'+idCampos}>Cupom de desconto (simulação)</label><small>Experimente {cardapio.cupomDemonstrativo.codigo} para obter {cardapio.cupomDemonstrativo.descontoPercentual}% sobre os itens após as ofertas.</small><div className="loja-cupom__linha"><input id={'cupom-'+idCampos} value={codigoCupom} maxLength={32} onChange={e=>definirCodigoCupom(e.target.value.toUpperCase())}/><button type="button" disabled={!codigoCupom.trim()} onClick={()=>{definirCupomAplicado(codigoCupom.trim());definirAgora(Date.now())}}>Aplicar</button></div>{cupomAplicado&&<p role="status">{economia.cupomValido?'Cupom aplicado.':'Cupom inválido ou expirado.'} <button type="button" onClick={()=>{definirCupomAplicado('');definirCodigoCupom('')}}>Remover</button></p>}</div>}
              {economia.economia>0&&<div className="loja-economia" aria-live="polite"><div><span>Valor original dos itens</span><s>{formatarReais(economia.original)}</s></div>{economia.descontos>0&&<div><span>Descontos das ofertas</span><strong>− {formatarReais(economia.descontos)}</strong></div>}{economia.descontoCupom>0&&<div><span>Cupom {cupomAplicado}</span><strong>− {formatarReais(economia.descontoCupom)}</strong></div>}<div className="loja-economia__total"><span>Você economiza</span><strong data-economia>{formatarReais(economia.economia)}</strong></div></div>}
              <div className="cardapio__total"><span>{configPedido&&taxaPendente(configPedido,pedido)?'Subtotal (sem entrega)':'Total estimado'}</span><strong data-total>{formatarReais(total)}</strong></div>
              {configPedido && <details className="cardapio__mensagem"><summary>Conferir mensagem do WhatsApp</summary><pre>{montarMensagem(configPedido,cardapio,pedido)}</pre></details>}
              {botaoWhatsapp}
              {demonstracao&&<><p className="loja-demo__aviso">Esta é uma loja de exemplo. Nenhuma compra ou cobrança será realizada.</p><button type="button" className="site-whatsapp site-whatsapp--resumo loja-demo__finalizar" disabled={modoEdicao} onClick={()=>definirSimulando(true)}><IconeWhatsapp/> Finalizar compra (simulação)</button></>}
            </div>
          </div>
        )}
      </div>

      {demonstracao&&!modoEdicao&&<dialog ref={dialogo} className="loja-demo__dialogo" aria-labelledby={'simulacao-'+idCampos} onClose={()=>definirSimulando(false)}>
        <div className="loja-demo__chat-topo"><IconeWhatsapp/><strong>Atendimento demonstrativo</strong><button type="button" aria-label="Fechar simulação" onClick={()=>definirSimulando(false)}>×</button></div>
        <div className="loja-demo__chat"><h2 id={'simulacao-'+idCampos}>Compra simulada</h2><p>Veja como seu pedido chegaria à loja pelo WhatsApp:</p><div className="loja-demo__balao">Olá! Gostaria de fazer este pedido:<br/>{pedido.itens.map(i=>{const p=achar(cardapio.produtos,i.produtoId);return <div key={i.id}>{i.quantidade} × {p?.nome} {p?.tamanho} — {formatarReais(subtotalDoItem(cardapio,i,agora))}</div>})}{economia.economia>0&&<><div>Valor original: {formatarReais(economia.original)}</div>{economia.descontos>0&&<div>Ofertas: − {formatarReais(economia.descontos)}</div>}{economia.descontoCupom>0&&<div>Cupom {cupomAplicado}: − {formatarReais(economia.descontoCupom)}</div>}<strong>Você economiza: {formatarReais(economia.economia)}</strong></>}<strong>Total: {formatarReais(total)}</strong></div><p role="status" className="loja-demo__aviso">Não é possível finalizar a compra. Este é um site apenas de exemplo. Nenhuma mensagem foi enviada e nenhum pagamento será realizado.</p><button type="button" className="loja-demo__voltar" onClick={()=>definirSimulando(false)}>Continuar explorando</button></div>
      </dialog>}
      {!modoEdicao && contexto.mostrarDoca!==false && temItens && !pedidoNaTela && (
        <button type="button" className="cardapio__doca" onClick={() => areaDoPedido.current?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
          {loja?'Minha sacola':'Meu pedido'} · {formatarReais(total)} {economia.economia>0&&<small> · Economia {formatarReais(economia.economia)}</small>} ↗
        </button>
      )}
    </section>
  )
}
