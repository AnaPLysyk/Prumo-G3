// Assistente da MVP Açaí: pré-atendimento amigável e comercial (cardápio, combos, complementos, entrega e contato).
// Os preços, tamanhos, complementos e combos vêm do próprio cardápio do modelo (modelo-mvp-acai.ts), então o assistente
// nunca fala um valor diferente do que o site mostra, e as contas de economia saem desses mesmos valores. O que o cardápio
// não informa (horário, endereço, formas de pagamento) NÃO é inventado: o assistente diz que não tem e passa o WhatsApp da
// equipe. Também não afirma o que não está no cardápio (por exemplo, "o mais pedido").
import type { AssistantFlow, AssistantFlowBlock, AssistantIdentity } from '../../compartilhado/tipos.ts'
import { formatarReais } from '../../../frontend/sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido.ts'
import { DADOS_DA_MVP_ACAI } from '../../../frontend/sites-gerados/modelos/modelo-mvp-acai.ts'

const cardapio = DADOS_DA_MVP_ACAI

const produto = (id: string) => {
  const achado = cardapio.produtos.find((item) => item.id === id)
  if (!achado) throw new Error(`Produto ${id} não existe no cardápio da MVP Açaí.`)
  return achado
}

// "555194053059" -> "(51) 9405-3059"; com 9 dígitos -> "(51) 98936-8842".
export function formatarTelefone(numero: string) {
  const digitos = numero.replace(/\D/g, '').replace(/^55/, '')
  const ddd = digitos.slice(0, 2)
  const resto = digitos.slice(2)
  const corte = resto.length === 9 ? 5 : 4
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`
}

const COPOS_DO_ACAI = ['acai-330', 'acai-550', 'acai-700']
const nomesDosComplementos = (grupo: string) => cardapio.complementos.filter((item) => item.grupo === grupo && item.precoCentavos === 0).map((item) => item.nome)
const complementosPremium = cardapio.complementos.filter((item) => item.precoCentavos > 0)
const combos = cardapio.produtos.filter((item) => item.categoriaId === 'cat-combos')
const economiaDoCombo = (combo: (typeof combos)[number]) => Math.max(0, (combo.precoOriginalCentavos ?? combo.precoCentavos) - combo.precoCentavos)

const linhaDoCopo = (id: string) => {
  const copo = produto(id)
  return `• ${copo.nome} ${copo.tamanho} — ${formatarReais(copo.precoCentavos)} (${copo.complementosInclusos} complementos inclusos)`
}
const linhaDoCombo = (combo: (typeof combos)[number]) => {
  const antes = combo.precoOriginalCentavos ? `, de ${formatarReais(combo.precoOriginalCentavos)}` : ''
  return `• Combo ${combo.tamanho}: ${combo.descricao} — por ${formatarReais(combo.precoCentavos)}${antes}`
}

// ---------- montagem dos fluxos ----------

const bloco = (id: string, tipo: AssistantFlowBlock['type'], titulo: string, conteudo: string, x: number, y: number, perguntas: string[] = [], minMatch = 65): AssistantFlowBlock =>
  ({ id, type: tipo, title: titulo, content: conteudo, x, y, questions: perguntas, minMatch })

const fluxoSimples = (id: string, nome: string, perguntas: string[], resposta: string): AssistantFlow => ({
  id: `fluxo-${id}`,
  name: nome,
  enabled: true,
  blocks: [
    bloco(`pergunta-${id}`, 'pergunta', nome, '', 80, 80, perguntas),
    bloco(`resposta-${id}`, 'resposta', nome, resposta, 380, 80),
  ],
  connections: [{ id: `${id}-resposta`, from: `pergunta-${id}`, to: `resposta-${id}`, condition: 'proximo' }],
})

export function criarFluxosDoAcai(whatsapp: string): AssistantFlow[] {
  const telefone = formatarTelefone(whatsapp)
  const linkDoWhatsapp = `https://wa.me/${whatsapp.replace(/\D/g, '')}`
  const contatoDaEquipe = `WhatsApp ${telefone}: ${linkDoWhatsapp}`
  const fluxos: AssistantFlow[] = []

  const pequeno = produto('acai-330')
  const medio = produto('acai-550')
  const grande = produto('acai-700')
  const nutella = complementosPremium.find((item) => item.id === 'nutella')
  const casal = produto('combo-casal')
  const familia = produto('combo-familia-01')
  const super01 = produto('combo-super-01')

  fluxos.push(fluxoSimples('sobre-a-loja', 'Sobre a MVP Açaí',
    ['Quem é a MVP Açaí?', 'O que é a MVP Açaí?', 'Fale sobre a loja', 'O que vocês vendem na loja?', 'Quem são vocês?'],
    'A MVP Açaí é a sua parada para um açaí bem caprichado 💜 Temos copos Pequeno, Médio e Grande, sorvetes e combos que compensam, e a entrega é grátis! Você merece o melhor. O que está com vontade hoje: açaí, sorvete ou um combo?'))

  fluxos.push(fluxoSimples('cardapio', 'Cardápio e preços do açaí',
    ['Qual é o cardápio?', 'Quais são os tamanhos do açaí?', 'Quais os tamanhos?', 'Quais tamanhos vocês têm?', 'Tamanhos', 'Açaí grande quanto é?', 'Quanto custa o grande?', 'Quanto custa o médio?', 'Quanto custa o pequeno?', 'Tem açaí pequeno?', 'Tem açaí médio?', 'Tem açaí grande?', 'Quanto custa o açaí?', 'Qual o preço do açaí?', 'Quais são os valores?', 'Tamanhos e preços', 'Quanto é o açaí pequeno?', 'Quanto é o açaí grande?'],
    `Olha só o nosso açaí 🍇\n${COPOS_DO_ACAI.map(linhaDoCopo).join('\n')}\n\nVocê monta do seu jeito, com os complementos inclusos de cada tamanho. Quer ver os complementos ou os combos, que saem mais em conta do que os copos separados?`))

  fluxos.push(fluxoSimples('quantos-complementos', 'Quantos complementos vêm no copo',
    ['Quantos complementos vêm no açaí?', 'Quantos complementos vem no médio?', 'Quantos complementos vem no grande?', 'Quantos complementos vem no pequeno?', 'Quantos complementos posso escolher?', 'Quantos adicionais são inclusos?', 'Quantos acompanhamentos vêm no copo?'],
    `Cada copo já vem com complementos inclusos: o ${pequeno.nome} (${pequeno.tamanho}) leva ${pequeno.complementosInclusos}, o ${medio.nome} (${medio.tamanho}) leva ${medio.complementosInclusos} e o ${grande.nome} (${grande.tamanho}) leva ${grande.complementosInclusos}. Quer caprichar mais? Os premium entram à parte. Posso te mostrar quais são?`))

  fluxos.push(fluxoSimples('complementos', 'Complementos disponíveis',
    ['Quais são os complementos?', 'Quais os complementos?', 'Complementos', 'Quais complementos vocês têm?', 'O que posso colocar no açaí?', 'Quais frutas vocês têm?', 'Quais acompanhamentos vocês têm?', 'Tem granola?', 'Tem leite condensado?', 'Tem morango?', 'Tem paçoca?', 'Tem amendoim?', 'Tem leite em pó?', 'Tem chocoball?', 'Tem M&M?', 'Tem banana?', 'Tem abacaxi?'],
    `Que delícia escolher, né? 😋 Inclusos no copo:\n• Frutas: ${nomesDosComplementos('Frutas').join(', ')}\n• Acompanhamentos: ${nomesDosComplementos('Acompanhamentos').join(', ')}\n\nPara caprichar ainda mais, temos os premium (valor extra por copo): ${complementosPremium.map((item) => `${item.nome} ${formatarReais(item.precoCentavos)}`).join(', ')}.\nQuer uma sugestão de copo já montado?`))

  fluxos.push(fluxoSimples('premium', 'Complementos premium',
    ['Quais são os complementos premium?', 'Tem nutella?', 'Quanto custa a nutella?', 'Tem bis?', 'Tem creme de avelã?', 'Quais são os adicionais pagos?', 'Complementos pagos'],
    `Para quem quer um toque especial ✨ (valor extra por copo):\n${complementosPremium.map((item) => `• ${item.nome}: ${formatarReais(item.precoCentavos)}`).join('\n')}\n\nEles não gastam as vagas dos complementos inclusos: você escolhe os inclusos normalmente e acrescenta o premium. Quer que eu sugira um copo com ${nutella?.nome ?? 'um premium'}?`))

  fluxos.push(fluxoSimples('monte-seu-copo', 'Sugestão de copo montado',
    ['Me sugere um copo montado', 'Monta um açaí para mim', 'Quero uma sugestão', 'Qual combinação de complementos você sugere?', 'O que combina com açaí?', 'Sugestão de complementos', 'Não sei o que colocar no açaí'],
    `Minha sugestão: um ${medio.nome} (${medio.tamanho}, ${formatarReais(medio.precoCentavos)}) com banana, morango e granola, que são exatamente os ${medio.complementosInclusos} complementos inclusos 💜${nutella ? `\nQuer um toque a mais? Com ${nutella.nome} (+${formatarReais(nutella.precoCentavos)}) fica por ${formatarReais(medio.precoCentavos + nutella.precoCentavos)}.` : ''}\nÉ só adicionar o ${medio.nome} no cardápio e marcar os complementos em "Meu pedido".`))

  fluxos.push(fluxoSimples('combos', 'Combos e promoções',
    ['Quais são os combos?', 'Quais os combos?', 'Combos', 'O que tem nos combos?', 'Ver os combos', 'Tem combo?', 'Tem promoção?', 'Quais são as promoções?', 'Tem desconto?', 'Combos disponíveis'],
    `Nossos combos têm preço especial e entrega grátis 🎉\n${combos.map(linhaDoCombo).join('\n')}\n\nEm cada copo do combo você escolhe os complementos, com o mesmo limite do tamanho. Quer saber o que vem em algum deles?`))

  const perguntasDoCombo: Record<string, string[]> = {
    'combo-super-01': ['Combo Super 01', 'Quanto custa o combo Super 01?', 'O que vem no combo Super 01?', 'Super 01'],
    'combo-casal': ['Combo Casal', 'Quanto custa o combo casal?', 'Combo para casal', 'Combo para dois', 'O que vem no combo casal?', 'O que tem no combo casal?'],
    'combo-familia-01': ['Combo Família 01', 'Quanto custa o combo família?', 'Combo para família', 'O que vem no combo família?', 'O que tem no combo família?'],
    'combo-super-02': ['Combo Super 02', 'Quanto custa o combo Super 02?', 'O que vem no combo Super 02?', 'Super 02'],
  }
  for (const combo of combos) {
    const economia = economiaDoCombo(combo)
    fluxos.push(fluxoSimples(combo.id, `Combo ${combo.tamanho}`, perguntasDoCombo[combo.id] ?? [`Combo ${combo.tamanho}`],
      `O Combo ${combo.tamanho} é ${combo.descricao}. Sai por ${formatarReais(combo.precoCentavos)}${economia > 0 ? ` (de ${formatarReais(combo.precoOriginalCentavos ?? 0)}: você economiza ${formatarReais(economia)}!)` : ''}, com entrega grátis 💜 Você escolhe os complementos de cada copo. Para pedir, é só adicionar no cardápio e finalizar pelo WhatsApp.`))
  }

  fluxos.push(fluxoSimples('custo-beneficio', 'Como economizar',
    ['Qual é o melhor custo-benefício?', 'Como economizar?', 'O que compensa mais?', 'Tem algo mais em conta?', 'Qual é a opção mais barata?', 'Qual o açaí mais barato?'],
    `Para gastar menos 💰\n• Açaí ${pequeno.nome} (${pequeno.tamanho}): ${formatarReais(pequeno.precoCentavos)}, o mais em conta do açaí\n• Sorvete ${produto('sorvete-330').tamanho}: ${formatarReais(produto('sorvete-330').precoCentavos)}\n• Nos combos você paga menos do que nos copos separados: no Casal economiza ${formatarReais(economiaDoCombo(casal))}, no Super 01 ${formatarReais(economiaDoCombo(super01))} e no Família 01 ${formatarReais(economiaDoCombo(familia))}.\nQuer ver os combos?`))

  fluxos.push(fluxoSimples('sorvetes', 'Sorvetes',
    ['Tem sorvete?', 'Sorvetes', 'Quais são os sabores de sorvete?', 'Quanto custa o sorvete?', 'Qual o preço do sorvete?', 'Sorvete napolitano'],
    `Também temos sorvete! 🍦 Acompanha 1 calda:\n• ${produto('sorvete-330').tamanho}: ${formatarReais(produto('sorvete-330').precoCentavos)}\n• ${produto('sorvete-550').tamanho}: ${formatarReais(produto('sorvete-550').precoCentavos)}\nSabores: napolitano, morango, chocolate ou abacate. Qual você escolhe?`))

  fluxos.push(fluxoSimples('entrega', 'Entrega',
    ['A entrega é grátis?', 'Vocês entregam?', 'Qual é a taxa de entrega?', 'Qual é o valor da entrega?', 'Tem frete?', 'Entregam na minha casa?', 'Entrega grátis', 'Posso retirar na loja?', 'Tem retirada?'],
    `Sim, a entrega é grátis! 🛵 Ao finalizar o pedido você escolhe entrega (informando o endereço) ou retirada na loja. Para confirmar se atendemos o seu endereço, chame a equipe: ${contatoDaEquipe}`))

  fluxos.push(fluxoSimples('como-pedir', 'Como fazer o pedido',
    ['Como faço um pedido?', 'Quero um açaí', 'Quero pedir um açaí', 'Quero um açaí médio com granola', 'Como peço um açaí?', 'Como pedir?', 'Quero fazer um pedido', 'Como comprar?', 'Como funciona o pedido?', 'Como peço pelo site?'],
    'Pedir é fácil 😉 1) escolha seus produtos no cardápio e toque em "Adicionar"; 2) em "Meu pedido", marque os complementos de cada copo e escreva observações, se quiser; 3) informe o endereço (ou escolha retirada) e toque em "Abrir WhatsApp": o pedido já vai pronto para a nossa equipe. Posso te ajudar a escolher o que pedir?'))

  fluxos.push(fluxoSimples('observacoes', 'Observações no pedido',
    ['Posso pedir sem banana?', 'Posso tirar um ingrediente?', 'Tem como fazer observação no pedido?', 'Posso pedir sem granola?'],
    'Pode sim! Em "Meu pedido" tem o campo Observações: escreva ali o que precisa (por exemplo "sem banana") e a equipe vê junto com o pedido. Você também pode simplesmente não marcar o complemento.'))

  fluxos.push(fluxoSimples('telefone', 'Telefone e WhatsApp da loja',
    ['Qual é o telefone?', 'Qual é o WhatsApp?', 'Qual é o número de vocês?', 'Telefone para contato', 'Número do WhatsApp', 'Qual é o contato da loja?'],
    `Fale com a nossa equipe pelo ${contatoDaEquipe} 💬`))

  fluxos.push(fluxoSimples('informacoes-da-loja', 'Horário, endereço e pagamento',
    ['Qual é o horário de funcionamento?', 'Que horas vocês abrem?', 'Até que horas vocês atendem?', 'Qual é o endereço da loja?', 'Onde fica a loja?', 'Vocês abrem no domingo?', 'Quais são as formas de pagamento?', 'Como posso pagar?', 'Como pago?', 'Aceita pix?', 'Aceita cartão?', 'Vocês abrem hoje?'],
    `Essas informações (horário, endereço e formas de pagamento) eu ainda não tenho cadastradas aqui, e prefiro não te passar nada errado 😊 A equipe confirma tudo rapidinho pelo ${contatoDaEquipe}`))

  // Atendimento: se a pessoa fala de um problema com o pedido, a resposta é mais urgente; senão, é o contato padrão.
  // Nos dois casos o WhatsApp da equipe vai junto (o motor decide o ramo pelo conteúdo da mensagem).
  fluxos.push({
    id: 'fluxo-atendimento',
    name: 'Falar com a equipe',
    enabled: true,
    blocks: [
      bloco('pergunta-atendimento', 'pergunta', 'Falar com a equipe', '', 80, 120,
        ['Quero falar com um atendente', 'Falar com alguém', 'Falar com uma pessoa', 'Falar com a equipe', 'Atendimento humano', 'Preciso de ajuda', 'Me ajuda', 'Pode me ajudar?', 'Quero falar com o dono', 'Tenho um problema com o pedido']),
      bloco('condicao-atendimento-problema', 'condicao', 'Tem algum problema?', 'problema', 380, 120),
      bloco('resposta-atendimento-problema', 'resposta', 'Problema com o pedido', `Poxa, sinto muito pelo transtorno! Para resolver o seu pedido com rapidez, chame a nossa equipe agora no ${contatoDaEquipe}`, 680, 40),
      bloco('resposta-atendimento-contato', 'resposta', 'Contato da equipe', `Claro! Nossa equipe atende pelo ${contatoDaEquipe}\nSe preferir, eu já te ajudo por aqui com o cardápio, os combos ou o pedido 💜`, 680, 200),
    ],
    connections: [
      { id: 'atendimento-condicao', from: 'pergunta-atendimento', to: 'condicao-atendimento-problema', condition: 'proximo' },
      { id: 'atendimento-problema', from: 'condicao-atendimento-problema', to: 'resposta-atendimento-problema', condition: 'sim' },
      { id: 'atendimento-contato', from: 'condicao-atendimento-problema', to: 'resposta-atendimento-contato', condition: 'nao' },
    ],
  })

  // Fluxo com decisão pelo conteúdo da pergunta: para quantas pessoas é o pedido.
  fluxos.push({
    id: 'fluxo-recomendacao',
    name: 'Qual escolher',
    enabled: true,
    blocks: [
      bloco('pergunta-recomendacao', 'pergunta', 'Qual escolher', '', 80, 120,
        ['Qual tamanho eu escolho?', 'Qual açaí você recomenda?', 'Me recomenda um açaí', 'Não sei qual escolher', 'Qual é o melhor tamanho?', 'Qual tamanho é melhor para duas pessoas?', 'Qual tamanho é melhor para a família?']),
      bloco('condicao-recomendacao-casal', 'condicao', 'Para duas pessoas?', 'duas pessoas', 380, 120),
      bloco('resposta-recomendacao-casal', 'resposta', 'Para duas pessoas', `Para duas pessoas, o Combo Casal é perfeito 💜 ${casal.descricao}, por ${formatarReais(casal.precoCentavos)}. Se um de vocês quiser um tamanho diferente, o Combo Super 01 (${super01.descricao}) sai por ${formatarReais(super01.precoCentavos)}.`, 680, 20),
      bloco('condicao-recomendacao-familia', 'condicao', 'Para a família?', 'família', 680, 220),
      bloco('resposta-recomendacao-familia', 'resposta', 'Para a família', `Para a família toda, o Combo Família 01: ${familia.descricao}, por ${formatarReais(familia.precoCentavos)} 🎉`, 980, 140),
      bloco('resposta-recomendacao-sozinho', 'resposta', 'Para uma pessoa', `Para uma pessoa: o ${pequeno.nome} (${pequeno.tamanho}, ${formatarReais(pequeno.precoCentavos)}) é leve; o ${medio.nome} (${medio.tamanho}, ${formatarReais(medio.precoCentavos)}) é o meio-termo ideal; e o ${grande.nome} (${grande.tamanho}, ${formatarReais(grande.precoCentavos)}) é para quando a fome é grande 😄 Quer uma sugestão de complementos?`, 980, 300),
    ],
    connections: [
      { id: 'recomendacao-condicao-casal', from: 'pergunta-recomendacao', to: 'condicao-recomendacao-casal', condition: 'proximo' },
      { id: 'recomendacao-casal-sim', from: 'condicao-recomendacao-casal', to: 'resposta-recomendacao-casal', condition: 'sim' },
      { id: 'recomendacao-casal-nao', from: 'condicao-recomendacao-casal', to: 'condicao-recomendacao-familia', condition: 'nao' },
      { id: 'recomendacao-familia-sim', from: 'condicao-recomendacao-familia', to: 'resposta-recomendacao-familia', condition: 'sim' },
      { id: 'recomendacao-familia-nao', from: 'condicao-recomendacao-familia', to: 'resposta-recomendacao-sozinho', condition: 'nao' },
    ],
  })

  fluxos.push(fluxoSimples('despedida', 'Agradecimento e despedida',
    ['Não', 'Não obrigado', 'Obrigado', 'Obrigada', 'Valeu', 'Tchau', 'Até mais', 'Era só isso'],
    'Por nada! Quando bater a vontade de um açaí, é só voltar por aqui 🍇💜'))

  return fluxos
}

export function criarIdentidadeDoAcai(whatsapp: string): AssistantIdentity {
  const telefone = formatarTelefone(whatsapp)
  return {
    name: 'Assistente MVP Açaí',
    avatarUrl: '/sites-gerados/componentes/assistente-do-site/avatar-acai.svg',
    welcomeMessage: 'Oi! 💜 Eu sou o assistente da MVP Açaí. Posso te ajudar a escolher o seu copo, ver os combos e complementos, falar da entrega grátis e de como pedir. Por onde quer começar?',
    tone: 'profissional',
    suggestions: ['Ver os combos', 'Quanto custa o açaí?', 'Me sugere um copo montado', 'A entrega é grátis?', 'Falar com a equipe'],
    unknownMessage: `Hmm, essa eu não sei responder por aqui 😅 Mas posso te ajudar com cardápio, combos, complementos, entrega e pedidos, ou você pode chamar a equipe no WhatsApp ${telefone}.`,
    visible: true,
  }
}
