// Regras do cardápio e do pedido: tudo em centavos (inteiros), sem estado e sem React,
// para o editor, o site publicado e os testes usarem exatamente as mesmas contas.

export interface CategoriaDoCardapio { id: string; nome: string }

export interface ComplementoDoCardapio {
  id: string
  nome: string
  precoCentavos: number
  disponivel: boolean
  // Título do bloco em que o complemento aparece no pedido (ex.: Frutas, Premium).
  grupo?: string
}

export interface AparenciaDoProduto {
  fundo?: string
  texto?: string
  destaque?: string
  borda?: string
  raio?: number
  altura?: number
  tamanhoTitulo?: number
  fonte?: 'herdada' | 'serifada' | 'sem-serifa'
  foto?: 'lateral' | 'topo' | 'fundo'
  enquadramento?: 'cover' | 'contain'
  efeito?: 'nenhum' | 'brilho' | 'sombra'
}

export interface ProdutoDoCardapio {
  aparencia?: AparenciaDoProduto
  id: string
  categoriaId: string
  nome: string
  descricao: string
  tamanho: string
  precoCentavos: number
  imagem: string
  disponivel: boolean
  visivel: boolean
  // Quantidade máxima por item do pedido (1 a 99).
  quantidadeMaxima: number
  // Preço antigo, mostrado riscado ("De R$ 39,00") quando maior que o preço atual.
  precoOriginalCentavos?: number
  estoque?: number
  promocao?: { etiqueta: string; descontoPercentual: number; terminaEm?: string; cor?: string }
  modeloId?: string
  // Quantos complementos de preço R$ 0,00 (incluídos) cada copo leva; ausente = sem limite.
  complementosInclusos?: number
  // Combos e itens fechados: o visitante não escolhe complementos.
  semComplementos?: boolean
  // Combo: ids dos produtos-copo que o compõem (um por copo, repetidos se preciso). Cada copo mostra seu
  // tamanho e tem os próprios complementos, limitados pelo `complementosInclusos` do produto-copo.
  coposDoCombo?: string[]
}

export interface ConfigDoCardapio {
  compraDemonstrativa?: boolean
  cupomDemonstrativo?: { codigo: string; descontoPercentual: number; terminaEm?: string }
  vitrineLoja?: boolean
  categorias: CategoriaDoCardapio[]
  produtos: ProdutoDoCardapio[]
  complementos: ComplementoDoCardapio[]
  tituloDoPedido?: string
  etapasDoPedido?: string[]
  textoDoPedidoVazio?: string
}

export interface ConfigDoWhatsapp {
  // Só dígitos, com código do país e DDD (ex.: 5511999998888).
  numero: string
  textoDoBotao: string
  mensagemInicial: string
  // Onde o botão aparece: dentro do resumo do pedido ou no lugar em que o componente foi colocado.
  posicao: 'resumo' | 'secao'
  incluirPedido: boolean
  incluirQuantidades: boolean
  incluirComplementos: boolean
  incluirObservacoes: boolean
  incluirSubtotais: boolean
  incluirTotal: boolean
  solicitarEndereco?: boolean
  // Pergunta ao visitante como quer receber: entrega (exige endereço) ou retirada na loja.
  perguntarEntrega?: boolean
  taxaEntregaCentavos?: number
  bairrosEntrega?: { id: string; nome: string; taxaCentavos: number }[]
  entregaGratisAPartirCentavos?: number
  ativo: boolean
}

// Um copo de dentro de um combo: qual produto-copo é (define o tamanho) e o que o visitante escolheu nele.
export interface CopoDoCombo { produtoId: string; complementoIds: string[] }

// Um item do pedido: o mesmo produto pode aparecer várias vezes, cada um com seus complementos.
// Em combos, os complementos ficam em `copos` (um grupo por copo) e `complementoIds` fica vazio.
export interface ItemDoPedido {
  id: number
  produtoId: string
  quantidade: number
  complementoIds: string[]
  copos?: CopoDoCombo[]
}

export interface Pedido {
  itens: ItemDoPedido[]
  observacoes: string
  endereco?: string
  // Como o visitante quer receber quando o botão pergunta: entrega (padrão) ou retirada.
  entrega?: 'entrega' | 'retirada'
  enderecoDeEntrega?: string
  bairroEntregaId?: string
}

export const PEDIDO_VAZIO: Pedido = { itens: [], observacoes: '' }

export function formatarReais(centavos: number) {
  const inteiro = Math.round(centavos)
  const reais = Math.floor(Math.abs(inteiro) / 100).toLocaleString('pt-BR')
  const resto = String(Math.abs(inteiro) % 100).padStart(2, '0')
  return `${inteiro < 0 ? '-' : ''}R$ ${reais},${resto}`
}

// "12,50" ou "R$ 12,50" → 1250. Texto inválido vira 0.
export function reaisParaCentavos(texto: string) {
  const limpo = texto.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  const valor = Number(limpo)
  return Number.isFinite(valor) && valor > 0 ? Math.round(valor * 100) : 0
}

export function centavosParaCampo(centavos: number) {
  return (centavos / 100).toFixed(2).replace('.', ',')
}

export function achar<T extends { id: string }>(lista: T[], id: string) {
  return lista.find((item) => item.id === id)
}

// Todos os complementos escolhidos no item, somando os de cada copo quando é combo.
export function complementosDoItem(item: ItemDoPedido) {
  return [...item.complementoIds, ...(item.copos ?? []).flatMap((copo) => copo.complementoIds)]
}

export function chaveDoModelo(p: ProdutoDoCardapio) {
  return JSON.stringify([p.categoriaId,p.modeloId || [p.nome,p.imagem]])
}
export function fimDaPromocao(data?:string) {
  if(!data)return Infinity
  if(!/^\d{4}-\d{2}-\d{2}$/.test(data))return -Infinity
  const utc=Date.parse(data+'T00:00:00Z')
  if(!Number.isFinite(utc)||new Date(utc).toISOString().slice(0,10)!==data)return -Infinity
  return Date.parse(data+'T23:59:59.999-03:00')+1
}
export function promocaoAtiva(p:ProdutoDoCardapio, agora=Date.now()) {
  return p.promocao && agora<fimDaPromocao(p.promocao.terminaEm) ? p.promocao : undefined
}
export function precoAtual(p:ProdutoDoCardapio, agora=Date.now()) {
  const desconto=Math.max(0,Math.min(100,promocaoAtiva(p,agora)?.descontoPercentual??0))
  return Math.round(p.precoCentavos*(100-desconto)/100)
}
export function disponivelParaCompra(p:ProdutoDoCardapio) {
  return p.disponivel&&p.visivel&&(p.estoque===undefined||p.estoque>0)
}
export function saldoNoPedido(p:ProdutoDoCardapio,pedido:Pedido,exceto?:number) {
  return p.estoque===undefined?Infinity:Math.max(0,p.estoque-pedido.itens.filter(i=>i.produtoId===p.id&&i.id!==exceto).reduce((n,i)=>n+i.quantidade,0))
}

export function precoDeReferencia(p: ProdutoDoCardapio, agora=Date.now()) {
  return promocaoAtiva(p,agora)?.descontoPercentual ? p.precoCentavos : Math.max(p.precoCentavos,p.precoOriginalCentavos??0)
}

export function precoDoCopo(cardapio: ConfigDoCardapio, item: ItemDoPedido, agora=Date.now()) {
  const produto = achar(cardapio.produtos, item.produtoId)
  if (!produto) return 0
  const extras = complementosDoItem(item).reduce((soma, id) => soma + (achar(cardapio.complementos, id)?.precoCentavos ?? 0), 0)
  return precoAtual(produto,agora) + extras
}

export function subtotalDoItem(cardapio: ConfigDoCardapio, item: ItemDoPedido, agora=Date.now()) {
  return item.quantidade * precoDoCopo(cardapio, item,agora)
}

export function economiaDoItem(cardapio:ConfigDoCardapio,item:ItemDoPedido,agora=Date.now()) {
 const p=achar(cardapio.produtos,item.produtoId)
 return p?Math.max(0,precoDeReferencia(p,agora)-precoAtual(p,agora))*item.quantidade:0
}

export function resumoDaEconomia(cardapio:ConfigDoCardapio,pedido:Pedido,codigo='',agora=Date.now()) {
 const subtotal=pedido.itens.reduce((s,i)=>s+subtotalDoItem(cardapio,i,agora),0)
 const descontos=pedido.itens.reduce((s,i)=>s+economiaDoItem(cardapio,i,agora),0)
 const cupom=cardapio.compraDemonstrativa?cardapio.cupomDemonstrativo:undefined
 const cupomValido=Boolean(cupom&&codigo.trim().toUpperCase()===cupom.codigo&&agora<fimDaPromocao(cupom.terminaEm)&&cupom.descontoPercentual>0&&cupom.descontoPercentual<=100)
 const descontoCupom=cupomValido?Math.round(subtotal*cupom!.descontoPercentual/100):0
 return {original:subtotal+descontos,subtotal,descontos,descontoCupom,economia:descontos+descontoCupom,liquido:subtotal-descontoCupom,cupomValido}
}

export function bairroDoPedido(config: ConfigDoWhatsapp, pedido: Pedido) {
  return config.bairrosEntrega?.find(b=>b.id===pedido.bairroEntregaId)
}

export function taxaPendente(config: ConfigDoWhatsapp, pedido: Pedido) {
  return Boolean(config.ativo && config.perguntarEntrega && pedido.entrega !== 'retirada' && config.bairrosEntrega?.length && !bairroDoPedido(config,pedido))
}

export function taxaDoPedido(cardapio: ConfigDoCardapio, pedido: Pedido, config?: ConfigDoWhatsapp | null) {
  if (!config?.ativo || !config.incluirPedido || !config.perguntarEntrega || pedido.entrega === 'retirada' || !pedido.itens.length) return 0
  const minimo = config.entregaGratisAPartirCentavos ?? 0
  if (minimo > 0 && totalDoPedido(cardapio, pedido) >= minimo) return 0
  if (taxaPendente(config,pedido)) return 0
  return Math.max(0, Math.min(1000000, Math.round(bairroDoPedido(config,pedido)?.taxaCentavos ?? config.taxaEntregaCentavos ?? 0)))
}

export function totalDoPedido(cardapio: ConfigDoCardapio, pedido: Pedido, config?: ConfigDoWhatsapp | null) {
  const subtotal = pedido.itens.reduce((soma, item) => soma + subtotalDoItem(cardapio, item), 0)
  return subtotal + (config ? taxaDoPedido(cardapio, pedido, config) : 0)
}

// Operações do pedido. Cada uma devolve um pedido novo; o original nunca é alterado.
export function adicionarAoPedido(pedido: Pedido, produto: ProdutoDoCardapio, proximoId: number, produtosDoCardapio: ProdutoDoCardapio[] = [produto]): Pedido {
  if (!disponivelParaCompra(produto) || saldoNoPedido(produto,pedido)<1) return pedido
  const copos = (produto.coposDoCombo ?? []).filter((id) => achar(produtosDoCardapio, id)).map((id) => ({ produtoId: id, complementoIds: [] }))
  return { ...pedido, itens: [...pedido.itens, { id: proximoId, produtoId: produto.id, quantidade: 1, complementoIds: [], ...(copos.length ? { copos } : {}) }] }
}

export function removerDoPedido(pedido: Pedido, itemId: number): Pedido {
  return { ...pedido, itens: pedido.itens.filter((item) => item.id !== itemId) }
}

export function mudarQuantidade(pedido: Pedido, cardapio: ConfigDoCardapio, itemId: number, passo: number): Pedido {
  return {
    ...pedido,
    itens: pedido.itens.map((item) => {
      if (item.id !== itemId) return item
      const produto=achar(cardapio.produtos,item.produtoId)
      const maximo = Math.max(1, Math.min(99, produto?.quantidadeMaxima ?? 99,produto?saldoNoPedido(produto,pedido,item.id):Infinity))
      return { ...item, quantidade: Math.min(maximo, Math.max(1, item.quantidade + passo)) }
    }),
  }
}

// Os complementos de um item avulso ficam no item; os de um combo ficam em cada copo (indiceDoCopo).
function copoEscolhido(cardapio: ConfigDoCardapio, item: ItemDoPedido, indiceDoCopo?: number) {
  if (indiceDoCopo === undefined) return { produto: achar(cardapio.produtos, item.produtoId), complementoIds: item.complementoIds }
  const copo = item.copos?.[indiceDoCopo]
  return { produto: copo && achar(cardapio.produtos, copo.produtoId), complementoIds: copo?.complementoIds ?? [] }
}

// Complementos incluídos (preço zero) são limitados pelo copo; os pagos entram sempre.
export function podeMarcarComplemento(cardapio: ConfigDoCardapio, item: ItemDoPedido, complementoId: string, indiceDoCopo?: number) {
  const { produto, complementoIds } = copoEscolhido(cardapio, item, indiceDoCopo)
  const complemento = achar(cardapio.complementos, complementoId)
  if (!produto || !complemento || produto.semComplementos || !complemento.disponivel) return false
  if (complementoIds.includes(complementoId)) return true
  if (complemento.precoCentavos > 0 || produto.complementosInclusos === undefined) return true
  return incluidosEscolhidos(cardapio, item, indiceDoCopo) < produto.complementosInclusos
}

export function incluidosEscolhidos(cardapio: ConfigDoCardapio, item: ItemDoPedido, indiceDoCopo?: number) {
  return copoEscolhido(cardapio, item, indiceDoCopo).complementoIds.filter((id) => achar(cardapio.complementos, id)?.precoCentavos === 0).length
}

export function alternarComplemento(pedido: Pedido, cardapio: ConfigDoCardapio, itemId: string | number, complementoId: string, marcado: boolean, indiceDoCopo?: number): Pedido {
  return {
    ...pedido,
    itens: pedido.itens.map((item) => {
      if (item.id !== itemId) return item
      if (marcado && !podeMarcarComplemento(cardapio, item, complementoId, indiceDoCopo)) return item
      const alternar = (ids: string[]) => {
        const semEste = ids.filter((id) => id !== complementoId)
        return marcado ? [...semEste, complementoId] : semEste
      }
      if (indiceDoCopo === undefined) return { ...item, complementoIds: alternar(item.complementoIds) }
      return { ...item, copos: item.copos?.map((copo, indice) => (indice === indiceDoCopo ? { ...copo, complementoIds: alternar(copo.complementoIds) } : copo)) }
    }),
  }
}

// Itens cujo produto sumiu do cardápio (apagado ou indisponível depois) saem do pedido.
export function pedidoValido(cardapio: ConfigDoCardapio, pedido: Pedido): Pedido {
  const saldos = new Map<string,number>()
  const itens = pedido.itens.filter((item) => {
    const produto = achar(cardapio.produtos, item.produtoId)
    return produto && disponivelParaCompra(produto)
  }).map((item) => {
    const disponiveis = (ids: string[]) => ids.filter((id) => achar(cardapio.complementos, id)?.disponivel)
    const copos = item.copos?.map((copo) => ({ ...copo, complementoIds: achar(cardapio.produtos, copo.produtoId)?.semComplementos ? [] : disponiveis(copo.complementoIds) }))
    const produto=achar(cardapio.produtos,item.produtoId)!
    const saldo=saldos.get(produto.id)??produto.estoque??Infinity
    const quantidade=Math.max(0,Math.min(item.quantidade,produto.quantidadeMaxima??99,saldo))
    saldos.set(produto.id,saldo-quantidade)
    return { ...item, quantidade, complementoIds: produto.semComplementos ? [] : disponiveis(item.complementoIds), ...(copos ? { copos } : {}) }
  })
  return { ...pedido, itens:itens.filter(i=>i.quantidade>0) }
}

// ---------- WhatsApp ----------

export type ResultadoDoNumero = { valido: true; numero: string } | { valido: false; motivo: string }

// Aceita "+55 (11) 99999-8888" e devolve só dígitos. Exige código do país (55) e DDD, como o wa.me.
export function validarNumeroWhatsapp(bruto: string): ResultadoDoNumero {
  const numero = bruto.replace(/\D/g, '')
  if (!numero) return { valido: false, motivo: 'Informe o número comercial com código do país e DDD.' }
  if (!numero.startsWith('55')) return { valido: false, motivo: 'Comece pelo código do país: 55 para o Brasil (ex.: 55 11 99999-8888).' }
  if (!/^55[1-9]\d{9,10}$/.test(numero)) return { valido: false, motivo: 'Número incompleto: use 55 + DDD + telefone (10 ou 11 dígitos).' }
  return { valido: true, numero }
}

export function configDoWhatsappPadrao(numero = ''): ConfigDoWhatsapp {
  return {
    numero,
    textoDoBotao: 'Abrir WhatsApp',
    mensagemInicial: 'Oi, tudo bem? Eu gostaria de fazer um pedido com essas opções:',
    posicao: 'resumo',
    incluirPedido: true,
    incluirQuantidades: true,
    incluirComplementos: true,
    incluirObservacoes: true,
    incluirSubtotais: true,
    incluirTotal: true,
    solicitarEndereco: false,
    perguntarEntrega: false,
    ativo: true,
  }
}

// Só o que o visitante escolheu, nada fixo: produto removido do pedido não aparece aqui.
export function montarMensagem(config: ConfigDoWhatsapp, cardapio: ConfigDoCardapio | null, pedido: Pedido) {
  const partes: string[] = [config.mensagemInicial.trim()].filter(Boolean)
  if (cardapio && config.incluirPedido && pedido.itens.length) {
    const blocos = pedido.itens.map((item, indice) => {
      const produto = achar(cardapio.produtos, item.produtoId)
      const linhas = [`${indice + 1}) ${[produto?.nome, produto?.tamanho].filter(Boolean).join(' ')}`]
      if (config.incluirQuantidades) linhas.push(`Quantidade: ${item.quantidade}`)
      if (config.incluirComplementos) {
        const nomesDe = (ids: string[]) => ids.map((id) => achar(cardapio.complementos, id)?.nome).filter(Boolean).join(', ') || 'Nenhum'
        if (item.copos?.length) {
          item.copos.forEach((copo, i) => linhas.push(`Copo ${i + 1} (${achar(cardapio.produtos, copo.produtoId)?.tamanho ?? ''}): ${nomesDe(copo.complementoIds)}`))
        } else {
          linhas.push(`Adicionais por copo: ${nomesDe(item.complementoIds)}`)
        }
      }
      if (config.incluirSubtotais) linhas.push(`Subtotal: ${formatarReais(subtotalDoItem(cardapio, item))}`)
      return linhas.join('\n')
    })
    partes.push(blocos.join('\n\n'))
    const observacoes = pedido.observacoes.trim()
    if (config.incluirObservacoes && observacoes) partes.push(`Observações: ${observacoes}`)
    if (config.perguntarEntrega) {
      if (pedido.entrega === 'retirada') partes.push('Recebimento: retirada na loja')
      else {
        const enderecoDeEntrega = pedido.enderecoDeEntrega?.trim()
        if (enderecoDeEntrega) partes.push(`Recebimento: entrega no endereço\n${enderecoDeEntrega}`)
        const bairro = bairroDoPedido(config,pedido)
        if (bairro) partes.push(`Bairro: ${bairro.nome}`)
      }
    } else {
      const endereco = pedido.endereco?.trim()
      if (config.solicitarEndereco && endereco) partes.push(`Endereço de entrega: ${endereco}`)
    }
    if (taxaPendente(config,pedido)) partes.push('Taxa de entrega: selecione o bairro')
    else if (config.perguntarEntrega && pedido.entrega !== 'retirada' && ((config.taxaEntregaCentavos ?? 0) > 0 || config.bairrosEntrega?.length)) partes.push(`Taxa de entrega: ${formatarReais(taxaDoPedido(cardapio, pedido, config))}`)
    const economia=resumoDaEconomia(cardapio,pedido)
    if(config.incluirTotal&&economia.economia>0)partes.push(`Valor original dos itens: ${formatarReais(economia.original)}\nEconomia em produtos: ${formatarReais(economia.economia)}`)
    if (config.incluirTotal) partes.push(`${taxaPendente(config,pedido)?'Subtotal (sem entrega)':'Total estimado'}: ${formatarReais(totalDoPedido(cardapio, pedido, config))}`)
  }
  return partes.join('\n\n')
}

// Devolve '' quando o número não é válido: o botão nunca leva a um destinatário errado.
export function montarLinkWhatsapp(config: ConfigDoWhatsapp, cardapio: ConfigDoCardapio | null, pedido: Pedido) {
  const numero = validarNumeroWhatsapp(config.numero)
  if (!numero.valido) return ''
  // Entrega é o padrão: sem endereço o WhatsApp não abre, para o pedido não chegar sem onde entregar.
  if (config.perguntarEntrega && pedido.entrega !== 'retirada' && (!pedido.enderecoDeEntrega?.trim() || taxaPendente(config,pedido))) return ''
  return `https://wa.me/${numero.numero}?text=${encodeURIComponent(montarMensagem(config, cardapio, pedido))}`
}

// ---------- Cardápio inicial ----------

let sequencia = 0
export function idDoCardapio(prefixo: string) {
  sequencia += 1
  return `${prefixo}-${Date.now().toString(36)}${sequencia.toString(36)}${Math.random().toString(36).slice(2, 5)}`
}

export function cardapioVazio(): ConfigDoCardapio {
  const categoria = { id: idDoCardapio('cat'), nome: 'Categoria 1' }
  return { categorias: [categoria], produtos: [], complementos: [] }
}

export function novoProduto(categoriaId: string): ProdutoDoCardapio {
  return { id: idDoCardapio('prod'), categoriaId, nome: 'Novo produto', descricao: '', tamanho: '', precoCentavos: 0, imagem: '', disponivel: true, visivel: true, quantidadeMaxima: 99 }
}
