import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criarPortfolioInicialEmBranco } from '../../../../../backend/sites-gerados/modelos-e-exemplos/semente-portfolio.ts'
import { DADOS_DA_MVP_ACAI } from '../../../../../frontend/sites-gerados/modelos/modelo-mvp-acai.ts'
import { formatarReais } from '../../../../../frontend/sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido.ts'
import { criarFluxosDoAcai, criarIdentidadeDoAcai, formatarTelefone } from '../../../../../backend/sites-gerados/modelos-e-exemplos/assistente-do-acai.ts'
import { answerFromPortfolio, normalizarTexto } from '../../../../../backend/sites-gerados/assistente-do-site/motor-de-respostas.ts'
import { publicarAssistente } from '../../../../../backend/sites-gerados/assistente-do-site/servico-assistente.ts'
import { validarFluxosAssistente } from '../../../../../backend/sites-gerados/assistente-do-site/migracao-legada.ts'

// O assistente da MVP Açaí responde só com o que o cardápio informa e nunca inventa horário, endereço ou pagamento.
const WHATSAPP = '5551989368842'

function portfolioDoAcai() {
  const portfolio = criarPortfolioInicialEmBranco()
  portfolio.assistant = { ...portfolio.assistant, identity: criarIdentidadeDoAcai(WHATSAPP), flows: criarFluxosDoAcai(WHATSAPP), contexts: [], testCases: [], enabled: true, usePortfolioKnowledge: false }
  portfolio.assistant.published = publicarAssistente(portfolio)
  return portfolio
}
const portfolio = portfolioDoAcai()
const resposta = (pergunta) => answerFromPortfolio(pergunta, portfolio)
const contem = (texto, trecho) => normalizarTexto(texto).includes(normalizarTexto(trecho))

test('os fluxos do açaí são válidos e formam uma lista ampla de assuntos', () => {
  const fluxos = criarFluxosDoAcai(WHATSAPP)
  assert.deepEqual(validarFluxosAssistente(fluxos, []), [])
  assert.ok(fluxos.length >= 18, `esperava muitos fluxos, veio ${fluxos.length}`)
  assert.ok(fluxos.some((fluxo) => fluxo.blocks.some((bloco) => bloco.type === 'condicao')), 'tem fluxo com decisão (Condição)')
  assert.equal(formatarTelefone('5551989368842'), '(51) 98936-8842')
  assert.equal(formatarTelefone('555194053059'), '(51) 9405-3059')
})

test('cumprimento mostra o pré-atendimento com as opções do que o assistente sabe', () => {
  const r = resposta('Oi, bom dia')
  assert.equal(r.intent, 'saudacao')
  for (const assunto of ['copo', 'combos', 'complementos', 'entrega', 'pedir']) assert.ok(contem(r.reply, assunto), assunto)
})

const casos = [
  ['Quanto custa o açaí?', ['R$ 17,00', 'R$ 22,00', 'R$ 28,00', '330 ml', '550 ml', '700 ml']],
  ['Quais os tamanhos?', ['Pequeno', 'Médio', 'Grande']],
  ['Quanto custa o grande?', ['R$ 28,00']],
  ['Quais são os complementos?', ['Granola', 'Leite condensado', 'Morango', 'Nutella']],
  ['Tem granola?', ['Granola']],
  ['Tem nutella?', ['R$ 8,90']],
  ['Quais são os complementos premium?', ['Bis Preto', 'R$ 5,90', 'Creme Avelã', 'R$ 4,90']],
  ['Quantos complementos vem no médio?', ['550 ml leva 3']],
  ['Quais os combos?', ['Super 01', 'Casal', 'Família 01', 'Super 02', 'R$ 40,00', 'R$ 54,99']],
  ['Tem promoção?', ['Combo Casal', 'R$ 44,00']],
  ['Quanto custa o combo casal?', ['R$ 40,00', 'economiza R$ 4,00', '550 ml']],
  ['Super 01', ['R$ 35,00', '330 ml']],
  ['O que tem no combo família?', ['R$ 54,99', '330 ml']],
  ['Combo Super 02', ['700 ml', '500 ml', 'R$ 47,00']],
  ['Tem sorvete?', ['R$ 15,00', 'R$ 20,00', 'napolitano']],
  ['A entrega é grátis?', ['entrega é grátis', 'retirada']],
  ['Posso retirar na loja?', ['retirada na loja']],
  ['Como faço um pedido?', ['Meu pedido', 'Abrir WhatsApp']],
  ['Posso pedir sem banana?', ['Observações']],
  ['Qual é o WhatsApp de vocês?', ['(51) 98936-8842', 'wa.me/5551989368842']],
  ['Qual é o horário de funcionamento?', ['Ainda não tenho', '(51) 98936-8842']],
  ['Onde fica a loja?', ['Ainda não tenho', 'WhatsApp']],
  ['Aceita pix?', ['Ainda não tenho']],
  ['Quero falar com um atendente', ['(51) 98936-8842']],
  ['Tenho um problema com o meu pedido', ['Sinto muito', '(51) 98936-8842']],
  ['Qual tamanho é melhor para duas pessoas?', ['Combo Casal', 'R$ 40,00']],
  ['Qual tamanho é melhor para a minha família?', ['Combo Família 01', 'R$ 54,99']],
  ['Qual açaí você recomenda?', ['Médio', 'Grande', 'Pequeno']],
  ['Obrigado', ['Por nada']],
  ['Me sugere um copo montado', ['Médio', 'R$ 22,00', 'banana', 'R$ 30,90']],
  ['Como economizar?', ['R$ 17,00', 'R$ 4,00', 'R$ 6,01']],
]
for (const [pergunta, trechos] of casos) {
  test(`responde "${pergunta}" com os dados do cardápio`, () => {
    const r = resposta(pergunta)
    assert.ok(!r.fallbackReason, `não deveria cair em "${r.fallbackReason}": ${r.reply}`)
    for (const trecho of trechos) assert.ok(contem(r.reply, trecho), `faltou "${trecho}" na resposta: ${r.reply}`)
  })
}

test('assunto de fora não é inventado: o assistente diz que não sabe e passa o WhatsApp', () => {
  for (const pergunta of ['Quanto custa a pizza?', 'Qual é a capital da França?', 'asdfgh']) {
    const r = resposta(pergunta)
    assert.ok(r.fallbackReason, pergunta)
    assert.ok(contem(r.reply, '(51) 98936-8842'), `a mensagem de "não sei" leva o telefone: ${r.reply}`)
  }
})

// ---------- Conversas completas entre um cliente e o assistente ----------
// Cada conversa é uma sequência de mensagens do cliente; conferimos cada resposta contra o cardápio.
const conversas = [
  { nome: 'cliente indeciso que acaba escolhendo um combo', mensagens: [
    ['Oi', ['MVP Açaí']],
    ['Quanto custa o açaí?', ['R$ 17,00', 'R$ 22,00', 'R$ 28,00']],
    ['Qual tamanho é melhor para duas pessoas?', ['Combo Casal', 'R$ 40,00']],
    ['E o combo casal, o que vem?', ['02 Açaís de 550 ml', 'economiza R$ 4,00']],
    ['Posso pedir sem banana?', ['Observações']],
    ['A entrega é grátis?', ['entrega é grátis']],
    ['Como faço o pedido?', ['Abrir WhatsApp']],
    ['Obrigado', ['Por nada']],
  ] },
  { nome: 'cliente que quer incrementar o copo', mensagens: [
    ['Bom dia', ['MVP Açaí']],
    ['Quais são os complementos?', ['Granola', 'Nutella']],
    ['Quantos complementos vem no médio?', ['leva 3']],
    ['Tem nutella?', ['R$ 8,90']],
    ['Me sugere um copo montado', ['R$ 30,90']],
  ] },
  { nome: 'cliente com problema e pedido fora do assunto', mensagens: [
    ['Meu pedido veio errado, tenho um problema', ['Sinto muito', '(51) 98936-8842']],
    ['Vocês vendem pizza?', ['não sei responder', '(51) 98936-8842']],
    ['Qual é o horário de funcionamento?', ['não tenho cadastradas', '(51) 98936-8842']],
    ['Quero falar com um atendente', ['(51) 98936-8842']],
  ] },
]

for (const conversa of conversas) {
  test(`conversa: ${conversa.nome}`, () => {
    for (const [fala, trechos] of conversa.mensagens) {
      const r = resposta(fala)
      for (const trecho of trechos) assert.ok(contem(r.reply, trecho), `cliente: "${fala}" -> faltou "${trecho}" em: ${r.reply}`)
    }
  })
}

// Todo valor em reais que o assistente fala precisa existir no cardápio (ou ser uma conta feita com os valores dele).
test('todos os valores em reais ditos pelo assistente batem com o cardápio', () => {
  const { produtos, complementos } = DADOS_DA_MVP_ACAI
  const permitidos = new Set()
  for (const item of produtos) {
    permitidos.add(item.precoCentavos)
    if (item.precoOriginalCentavos) { permitidos.add(item.precoOriginalCentavos); permitidos.add(item.precoOriginalCentavos - item.precoCentavos) }
  }
  for (const item of complementos) if (item.precoCentavos) permitidos.add(item.precoCentavos)
  permitidos.add(2200 + 890) // sugestão: Médio + Nutella
  const todas = criarFluxosDoAcai(WHATSAPP).flatMap((fluxo) => fluxo.blocks.map((bloco) => bloco.content))
  const valoresDoCardapio = new Set([...permitidos].map((centavos) => formatarReais(centavos)))
  for (const texto of todas) {
    for (const valor of texto.match(/R\$ \d{1,3}(?:\.\d{3})*,\d{2}/g) ?? []) assert.ok(valoresDoCardapio.has(valor), `valor fora do cardápio: ${valor}`)
  }
})

test('o assistente não afirma o que o cardápio não diz', () => {
  const todas = criarFluxosDoAcai(WHATSAPP).flatMap((fluxo) => fluxo.blocks.map((bloco) => normalizarTexto(bloco.content))).join(' ')
  for (const invencao of ['mais pedido', 'mais vendido', 'vegano', 'sem lactose', 'aberto ate', 'funcionamos']) assert.ok(!todas.includes(invencao), invencao)
})
