import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  PEDIDO_VAZIO, resumoDaEconomia,
  precoAtual, promocaoAtiva, fimDaPromocao, saldoNoPedido, chaveDoModelo,
  adicionarAoPedido,
  alternarComplemento,
  configDoWhatsappPadrao,
  incluidosEscolhidos,
  podeMarcarComplemento,
  formatarReais,
  montarLinkWhatsapp,
  montarMensagem,
  mudarQuantidade,
  pedidoValido,
  reaisParaCentavos,
  removerDoPedido,
  totalDoPedido,
  validarNumeroWhatsapp,
} from '../../../../../../../frontend/sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido.ts'
import { criarSiteAcaiDaThais } from '../../../../../../../frontend/sites-gerados/modelos/modelo-acai-da-thais.ts'
import { criarSiteMvpAcai } from '../../../../../../../frontend/sites-gerados/modelos/modelo-mvp-acai.ts'

const cardapio = criarSiteAcaiDaThais().paginas[0].secoes[1].componentes[0].cardapio
const produto = (id) => cardapio.produtos.find((p) => p.id === id)

test('valores em centavos são formatados em reais sem erro de precisão', () => {
  assert.equal(formatarReais(1600), 'R$ 16,00')
  assert.equal(formatarReais(5), 'R$ 0,05')
  assert.equal(formatarReais(123456), 'R$ 1.234,56')
  assert.equal(reaisParaCentavos('R$ 12,50'), 1250)
  assert.equal(reaisParaCentavos('0,10') + reaisParaCentavos('0,20'), 30)
  assert.equal(reaisParaCentavos('abc'), 0)
})

test('cálculo do pedido: copos iguais com complementos diferentes, quantidades e total', () => {
  let pedido = adicionarAoPedido(PEDIDO_VAZIO, produto('acai-500'), 1)
  pedido = adicionarAoPedido(pedido, produto('acai-500'), 2)
  pedido = adicionarAoPedido(pedido, produto('sorvete-300'), 3)
  pedido = alternarComplemento(pedido, cardapio, 1, 'morango', true)
  pedido = mudarQuantidade(pedido, cardapio, 1, 1) // 2 copos de açaí 500 com morango
  assert.equal(pedido.itens[0].quantidade, 2)
  assert.deepEqual(pedido.itens[1].complementoIds, [])
  // 2 × (16 + 3) + 1 × 16 + 1 × 10 = 64
  assert.equal(totalDoPedido(cardapio, pedido), 6400)
  // quantidade nunca fica abaixo de 1 nem passa do máximo do produto
  assert.equal(mudarQuantidade(pedido, cardapio, 3, -5).itens[2].quantidade, 1)
  assert.equal(mudarQuantidade(pedido, cardapio, 3, 500).itens[2].quantidade, 99)
  // remover tudo esvazia o pedido
  const vazio = [1, 2, 3].reduce((atual, id) => removerDoPedido(atual, id), pedido)
  assert.equal(vazio.itens.length, 0)
  assert.equal(totalDoPedido(cardapio, vazio), 0)
})

test('produto indisponível não entra no pedido e some se ficar indisponível depois', () => {
  const sem = { ...cardapio, produtos: cardapio.produtos.map((p) => (p.id === 'acai-300' ? { ...p, disponivel: false } : p)) }
  assert.equal(adicionarAoPedido(PEDIDO_VAZIO, sem.produtos[0], 1).itens.length, 0)
  const pedido = adicionarAoPedido(PEDIDO_VAZIO, produto('acai-300'), 1)
  assert.equal(pedidoValido(sem, pedido).itens.length, 0)
})

test('número do WhatsApp: exige código do país e DDD, e devolve só dígitos', () => {
  assert.deepEqual(validarNumeroWhatsapp('+55 (11) 99999-8888'), { valido: true, numero: '5511999998888' })
  assert.deepEqual(validarNumeroWhatsapp('55 11 3333-4444'), { valido: true, numero: '551133334444' })
  for (const ruim of ['', '   ', '11999998888', '5511', '55 99999-8888', 'abc', '5501999998888']) {
    assert.equal(validarNumeroWhatsapp(ruim).valido, false, `"${ruim}" deveria ser inválido`)
  }
})

test('mensagem do WhatsApp reflete exatamente o pedido e não inclui o que foi removido', () => {
  const config = configDoWhatsappPadrao('5511999998888')
  let pedido = adicionarAoPedido(PEDIDO_VAZIO, produto('acai-500'), 1)
  pedido = adicionarAoPedido(pedido, produto('sorvete-300'), 2)
  pedido = adicionarAoPedido(pedido, produto('sorvete-600'), 3)
  pedido = alternarComplemento(pedido, cardapio, 1, 'morango', true)
  pedido = mudarQuantidade(pedido, cardapio, 1, 1)
  pedido = removerDoPedido(pedido, 3)
  pedido = { ...pedido, observacoes: 'Sem banana, por favor. Ação & coração 100%?' }
  assert.equal(montarMensagem(config, cardapio, pedido), [
    'Oi, tudo bem? Eu gostaria de fazer um pedido com essas opções:',
    '',
    '1) Açaí 500 ml',
    'Quantidade: 2',
    'Adicionais por copo: Morango',
    'Subtotal: R$ 38,00',
    '',
    '2) Sorvete 300 ml',
    'Quantidade: 1',
    'Adicionais por copo: Nenhum',
    'Subtotal: R$ 10,00',
    '',
    'Observações: Sem banana, por favor. Ação & coração 100%?',
    '',
    'Total estimado: R$ 48,00',
  ].join('\n'))
  const link = montarLinkWhatsapp(config, cardapio, pedido)
  assert.ok(link.startsWith('https://wa.me/5511999998888?text='))
  assert.equal(decodeURIComponent(link.split('?text=')[1]), montarMensagem(config, cardapio, pedido))
  assert.ok(!link.includes('Sorvete%20600'))
})

test('opções do componente WhatsApp controlam o que entra na mensagem; número inválido não gera link', () => {
  let pedido = adicionarAoPedido(PEDIDO_VAZIO, produto('acai-300'), 1)
  pedido = { ...pedido, observacoes: 'Obs' }
  const enxuta = { ...configDoWhatsappPadrao('5511999998888'), incluirSubtotais: false, incluirTotal: false, incluirObservacoes: false, incluirComplementos: false, incluirQuantidades: false }
  assert.equal(montarMensagem(enxuta, cardapio, pedido), 'Oi, tudo bem? Eu gostaria de fazer um pedido com essas opções:\n\n1) Açaí 300 ml')
  assert.equal(montarLinkWhatsapp({ ...enxuta, numero: '123' }, cardapio, pedido), '')
  // sem cardápio conectado, vale a mensagem inicial
  assert.equal(montarMensagem(configDoWhatsappPadrao('5511999998888'), null, PEDIDO_VAZIO), 'Oi, tudo bem? Eu gostaria de fazer um pedido com essas opções:')
})

test('endereço opcional do pedido aparece codificado na mensagem do WhatsApp quando habilitado', () => {
  const config = { ...configDoWhatsappPadrao('5511999998888'), solicitarEndereco: true }
  const pedido = { ...adicionarAoPedido(PEDIDO_VAZIO, produto('acai-300'), 1), endereco: 'Rua das Flores, 123 - Centro' }
  const link = montarLinkWhatsapp(config, cardapio, pedido)
  assert.ok(link.includes(encodeURIComponent('Endereço de entrega: Rua das Flores, 123 - Centro')))
  assert.equal(decodeURIComponent(link.split('?text=')[1]), montarMensagem(config, cardapio, pedido))
  assert.ok(!montarMensagem(configDoWhatsappPadrao('5511999998888'), cardapio, pedido).includes('Endereço de entrega'))
})

test('o site demonstrativo traz os valores combinados e nenhum número de WhatsApp', () => {
  assert.deepEqual(cardapio.produtos.map((p) => [p.nome, p.tamanho, p.precoCentavos]), [
    ['Açaí', '300 ml', 1200], ['Açaí', '500 ml', 1600], ['Açaí', '600 ml', 1900],
    ['Sorvete', '300 ml', 1000], ['Sorvete', '500 ml', 1400], ['Sorvete', '600 ml', 1700],
  ])
  assert.deepEqual(cardapio.complementos.map((c) => [c.nome, c.precoCentavos]), [
    ['Leite condensado', 200], ['Leite em pó', 200], ['Paçoca', 200], ['Granola', 200], ['Banana', 200], ['Morango', 300], ['Nutella', 400],
  ])
  const site = criarSiteAcaiDaThais()
  const todos = site.paginas[0].secoes.flatMap((s) => s.componentes)
  const inicio = site.paginas[0].secoes[0]
  const componenteDoCardapio = site.paginas[0].secoes[1].componentes[0]
  assert.equal(inicio.id, 'acai-da-thais-inicio')
  assert.equal(inicio.componentes.find((c) => c.tipo === 'titulo').titulo, 'Chuva de sabor\nem cada copo.')
  assert.equal(componenteDoCardapio.subtitulo, 'Escolha seu tamanho e personalize seu copo.')
  assert.equal(todos.some((c) => c.tipo === 'whatsapp'), false)
  assert.equal(JSON.stringify(site).includes('wa.me'), false)
})

const mvp = criarSiteMvpAcai()
const cardapioMvp = mvp.paginas[0].secoes[1].componentes[0].cardapio
const itemMvp = (id) => cardapioMvp.produtos.find((p) => p.id === id)

test('MVP Açaí: valores, combos e complementos do cardápio real', () => {
  assert.equal(mvp.nome, 'MVP Açaí')
  const whatsappMvp = mvp.paginas[0].secoes[1].componentes.find((componente) => componente.tipo === 'whatsapp').whatsapp
  assert.equal(whatsappMvp.numero, '555194053059')
  assert.equal(whatsappMvp.solicitarEndereco, true)
  assert.deepEqual(cardapioMvp.produtos.map((p) => [p.nome, p.tamanho, p.precoCentavos, p.precoOriginalCentavos ?? null]), [
    ['Pequeno', '330 ml', 1700, null], ['Médio', '550 ml', 2200, null], ['Grande', '700 ml', 2800, null],
    ['Copo', '500 ml', 0, null], ['Sorvete', 'Pequeno · 330 ml', 1500, null], ['Sorvete', 'Médio · 550 ml', 2000, null],
    ['Combo', 'Super 01', 3500, 3900], ['Combo', 'Casal', 4000, 4400], ['Combo', 'Família 01', 5499, 6100], ['Combo', 'Super 02', 4700, 5000],
  ])
  assert.deepEqual(cardapioMvp.produtos.slice(0, 3).map((p) => p.complementosInclusos), [2, 3, 4])
  const pagos = cardapioMvp.complementos.filter((c) => c.precoCentavos > 0).map((c) => [c.nome, c.precoCentavos])
  assert.deepEqual(pagos, [['Nutella Original®', 890], ['Bis Preto ®', 590], ['Creme Leitinho®', 490], ['Creme Avelã®', 490]])
  assert.equal(cardapioMvp.complementos.filter((c) => c.precoCentavos === 0).length, 10)
  assert.ok(cardapioMvp.categorias.some((c) => c.nome === 'Combos'))
})

test('complementos inclusos respeitam o limite do tamanho; os pagos entram sempre', () => {
  let pedido = adicionarAoPedido(PEDIDO_VAZIO, itemMvp('acai-330'), 1) // 2 complementos
  pedido = alternarComplemento(pedido, cardapioMvp, 1, 'banana', true)
  pedido = alternarComplemento(pedido, cardapioMvp, 1, 'granola', true)
  // o terceiro incluso é recusado
  pedido = alternarComplemento(pedido, cardapioMvp, 1, 'amendoim', true)
  assert.deepEqual(pedido.itens[0].complementoIds, ['banana', 'granola'])
  assert.equal(incluidosEscolhidos(cardapioMvp, pedido.itens[0]), 2)
  assert.equal(podeMarcarComplemento(cardapioMvp, pedido.itens[0], 'amendoim'), false)
  // desmarcar libera a vaga; o premium não conta no limite
  pedido = alternarComplemento(pedido, cardapioMvp, 1, 'banana', false)
  pedido = alternarComplemento(pedido, cardapioMvp, 1, 'amendoim', true)
  pedido = alternarComplemento(pedido, cardapioMvp, 1, 'nutella', true)
  assert.deepEqual(pedido.itens[0].complementoIds.sort(), ['amendoim', 'granola', 'nutella'])
  // 17,00 + Nutella 8,90
  assert.equal(totalDoPedido(cardapioMvp, pedido), 2590)
})

test('Combo Super 02 usa um copo de 700 ml e um de 500 ml, como no cardápio', () => {
  const pedido = adicionarAoPedido(PEDIDO_VAZIO, itemMvp('combo-super-02'), 1, cardapioMvp.produtos)
  assert.deepEqual(pedido.itens[0].copos.map((c) => cardapioMvp.produtos.find((p) => p.id === c.produtoId).tamanho), ['700 ml', '500 ml'])
})

test('combo mostra cada copo com seu tamanho e complementos próprios, respeitando o limite de cada copo', () => {
  let pedido = adicionarAoPedido(PEDIDO_VAZIO, itemMvp('combo-super-01'), 1, cardapioMvp.produtos) // 550 ml (3) + 330 ml (2)
  assert.deepEqual(pedido.itens[0].copos.map((c) => c.produtoId), ['acai-550', 'acai-330'])
  for (const id of ['banana', 'morango', 'abacaxi']) pedido = alternarComplemento(pedido, cardapioMvp, 1, id, true, 0)
  for (const id of ['banana', 'morango', 'abacaxi']) pedido = alternarComplemento(pedido, cardapioMvp, 1, id, true, 1)
  assert.equal(pedido.itens[0].copos[0].complementoIds.length, 3)
  assert.equal(pedido.itens[0].copos[1].complementoIds.length, 2) // o copo de 330 ml só leva 2 inclusos
  pedido = alternarComplemento(pedido, cardapioMvp, 1, 'nutella', true, 1)
  // 35,00 + Nutella 8,90 = 43,90
  assert.equal(totalDoPedido(cardapioMvp, pedido), 4390)
  const mensagem = montarMensagem(configDoWhatsappPadrao('5551999917265'), cardapioMvp, pedido)
  for (const linha of ['1) Combo Super 01', 'Copo 1 (550 ml): Banana, Morango, Abacaxi', 'Copo 2 (330 ml): Banana, Morango, Nutella Original®']) assert.ok(mensagem.includes(linha), linha)
})

test('entrega: sem endereço o WhatsApp não abre; com endereço ou retirada a mensagem diz como receber', () => {
  const config = { ...configDoWhatsappPadrao('5551940530592'.slice(0, 12)), perguntarEntrega: true }
  let pedido = adicionarAoPedido(PEDIDO_VAZIO, itemMvp('acai-330'), 1)
  // entrega é o padrão e exige endereço
  assert.equal(montarLinkWhatsapp(config, cardapioMvp, pedido), '')
  pedido = { ...pedido, enderecoDeEntrega: 'Rua das Flores, 120, Centro' }
  const link = montarLinkWhatsapp(config, cardapioMvp, pedido)
  assert.ok(link.startsWith('https://wa.me/555194053059?text='))
  assert.ok(decodeURIComponent(link).includes('Recebimento: entrega no endereço\nRua das Flores, 120, Centro'))
  // retirada não precisa de endereço
  const retirada = { ...pedido, entrega: 'retirada', enderecoDeEntrega: '' }
  assert.ok(decodeURIComponent(montarLinkWhatsapp(config, cardapioMvp, retirada)).includes('Recebimento: retirada na loja'))
  // sem a opção ligada, a mensagem continua como antes
  const semPergunta = configDoWhatsappPadrao('555194053059')
  assert.ok(!montarMensagem(semPergunta, cardapioMvp, pedido).includes('Recebimento'))
})

test('os modelos da loja já nascem perguntando a entrega', () => {
  const whatsapp = criarSiteMvpAcai().paginas[0].secoes[1].componentes.find((c) => c.tipo === 'whatsapp')
  assert.equal(whatsapp.whatsapp.perguntarEntrega, true)
  assert.equal(whatsapp.whatsapp.numero, '555194053059')
})

test('taxa de entrega por pedido, promoção por subtotal e retirada sem taxa', () => {
  const config = {...configDoWhatsappPadrao('5511999998888'), perguntarEntrega:true, taxaEntregaCentavos:500, entregaGratisAPartirCentavos:3000}
  const pedido = {...adicionarAoPedido(PEDIDO_VAZIO, produto('acai-500'),1), entrega:'entrega', enderecoDeEntrega:'Rua Teste, 1'}
  assert.equal(totalDoPedido(cardapio,PEDIDO_VAZIO,config),0)
  assert.equal(totalDoPedido(cardapio,pedido,config),2100)
  assert.match(montarMensagem(config,cardapio,pedido),/Taxa de entrega: R\$ 5,00/)
  assert.match(montarMensagem(config,cardapio,pedido),/Total estimado: R\$ 21,00/)
  const retirada={...pedido,entrega:'retirada'}
  assert.equal(totalDoPedido(cardapio,retirada,config),1600)
  assert.doesNotMatch(montarMensagem(config,cardapio,retirada),/Taxa de entrega/)
  const dois=mudarQuantidade(pedido,cardapio,1,1)
  assert.equal(totalDoPedido(cardapio,dois,config),3200)
  assert.equal(totalDoPedido(cardapio,pedido,{...config,ativo:false}),1600)
  assert.equal(totalDoPedido(cardapio,pedido,{...config,perguntarEntrega:false}),1600)
  assert.equal(totalDoPedido(cardapio,pedido),1600)
})

test('bairros atendidos exigem escolha válida e usam a taxa do bairro em vez da taxa fixa', () => {
  const config={...configDoWhatsappPadrao('5511999998888'),perguntarEntrega:true,taxaEntregaCentavos:500,entregaGratisAPartirCentavos:3000,bairrosEntrega:[{id:'centro',nome:'Centro',taxaCentavos:700},{id:'outro',nome:'Outro bairro',taxaCentavos:1000}]}
  const pedido={...adicionarAoPedido(PEDIDO_VAZIO,produto('acai-500'),1),entrega:'entrega',enderecoDeEntrega:'Rua Teste, 1'}
  assert.equal(montarLinkWhatsapp(config,cardapio,pedido),'')
  assert.equal(montarLinkWhatsapp(config,cardapio,{...pedido,bairroEntregaId:'inexistente'}),'')
  assert.match(montarMensagem(config,cardapio,pedido),/Subtotal \(sem entrega\)/)
  const centro={...pedido,bairroEntregaId:'centro'}
  assert.equal(totalDoPedido(cardapio,centro,config),2300)
  assert.match(montarMensagem(config,cardapio,centro),/Bairro: Centro/)
  assert.match(montarMensagem(config,cardapio,centro),/Taxa de entrega: R\$ 7,00/)
  assert.ok(montarLinkWhatsapp(config,cardapio,centro))
  assert.equal(totalDoPedido(cardapio,{...centro,bairroEntregaId:'outro'},config),2600)
  assert.equal(totalDoPedido(cardapio,mudarQuantidade(centro,cardapio,1,1),config),3200)
  assert.equal(totalDoPedido(cardapio,{...pedido,entrega:'retirada'},config),1600)
  assert.ok(montarLinkWhatsapp(config,cardapio,{...pedido,entrega:'retirada'}))
})

test('promoção: desconto em centavos e expiração no horário de Brasília, sem alterar o preço base',()=>{
 const p={...produto('acai-500'),precoCentavos:34990,promocao:{etiqueta:'Liquidação',descontoPercentual:20,terminaEm:'2026-12-15'}}
 assert.equal(precoAtual(p,Date.parse('2026-12-16T02:59:59.999Z')),27992)
 assert.equal(precoAtual(p,Date.parse('2026-12-16T03:00:00Z')),34990)
 assert.equal(promocaoAtiva(p,Date.parse('2026-12-16T03:00:00Z')),undefined)
 assert.equal(fimDaPromocao('2026-02-30'),-Infinity)
 assert.equal(precoAtual({...p,promocao:{...p.promocao,terminaEm:'2026-02-30'}},0),34990)
 assert.equal(p.precoCentavos,34990)
})
test('grade: estoque limita a soma das linhas, reposição manual e tamanho esgotado',()=>{
 const p={...produto('acai-500'),estoque:3,precoCentavos:10000,promocao:{etiqueta:'Promoção',descontoPercentual:25}}
 const c={...cardapio,produtos:[p]}
 let ped=adicionarAoPedido(PEDIDO_VAZIO,p,1)
 ped=mudarQuantidade(ped,c,1,1)
 ped=adicionarAoPedido(ped,p,2)
 assert.equal(saldoNoPedido(p,ped),0)
 assert.equal(adicionarAoPedido(ped,p,3).itens.length,2)
 assert.equal(mudarQuantidade(ped,c,1,1).itens[0].quantidade,2)
 assert.equal(totalDoPedido(c,ped),22500)
 assert.equal(pedidoValido({...c,produtos:[{...p,estoque:1}]},ped).itens.reduce((n,i)=>n+i.quantidade,0),1)
 assert.equal(adicionarAoPedido(PEDIDO_VAZIO,{...p,estoque:0},1).itens.length,0)
 assert.equal(chaveDoModelo({...p,modeloId:'m'}),chaveDoModelo({...p,modeloId:'m',tamanho:'40',precoCentavos:20000}))
})

test('economia: preço original, ofertas, cupom cumulativo e expiração',()=>{
 const p={...produto('acai-500'),precoCentavos:37990,promocao:{etiqueta:'Liquidação',descontoPercentual:20,terminaEm:'2099-12-15'}}
 const q={...produto('sorvete-300'),precoCentavos:25990,precoOriginalCentavos:29990}
 const c={...cardapio,compraDemonstrativa:true,cupomDemonstrativo:{codigo:'VESTA10',descontoPercentual:10,terminaEm:'2099-12-20'},produtos:[p,q]}
 let pedido=adicionarAoPedido(PEDIDO_VAZIO,p,1)
 pedido=mudarQuantidade(pedido,c,1,1)
 pedido=adicionarAoPedido(pedido,q,2)
 const agora=Date.parse('2026-12-05T12:00:00Z')
 const r=resumoDaEconomia(c,pedido,' vesta10 ',agora)
 assert.deepEqual(r,{original:105970,subtotal:86774,descontos:19196,descontoCupom:8677,economia:27873,liquido:78097,cupomValido:true})
 assert.equal(resumoDaEconomia(c,pedido,'INVALIDO',agora).descontoCupom,0)
 assert.equal(resumoDaEconomia({...c,compraDemonstrativa:false},pedido,'VESTA10',agora).descontoCupom,0)
 assert.equal(resumoDaEconomia(c,pedido,'VESTA10',Date.parse('2100-01-01')).economia,4000)
 assert.equal(resumoDaEconomia(c,PEDIDO_VAZIO,'VESTA10',agora).liquido,0)
 assert.equal(resumoDaEconomia(c,removerDoPedido(pedido,1),'VESTA10',agora).economia,6599)
 assert.equal(resumoDaEconomia(c,pedido,'',agora).liquido,totalDoPedido(c,pedido))
})
