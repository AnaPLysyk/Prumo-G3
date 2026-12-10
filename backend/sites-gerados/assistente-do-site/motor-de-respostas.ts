import type {
  AssistantContext,
  AssistantFlow,
  AssistantFlowBlock,
  AssistantIdentity,
  AssistantMessageResponse,
  AssistantTestCase,
  PortfolioDocument,
} from '../../compartilhado/tipos.js'
import type { Candidato, RascunhoAssistente } from './contratos.js'
import {
  blocoEntrada,
  contextosDoPortfolio,
  prepararRascunhoAssistente,
} from './migracao-legada.js'
import { configuracaoPublicada } from './servico-assistente.js'

const PALAVRAS_IGNORADAS = new Set([
  'a', 'o', 'as', 'os', 'um', 'uma', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na',
  'nos', 'nas', 'por', 'para', 'com', 'sem', 'que', 'qual', 'quais', 'como', 'onde', 'quando',
  'fale', 'fala', 'conte', 'conta', 'explica', 'explique', 'pode', 'poderia', 'me', 'seu', 'sua',
  'voce', 'você', 'eu', 'ela', 'ele', 'sobre', 'mais', 'isso', 'esta', 'este',
])

export const normalizarTexto = (value: string) =>
  value
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const distancia = (a: string, b: string) => {
  const custos = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    let anterior = custos[0]
    custos[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const atual = custos[j]
      custos[j] = Math.min(
        custos[j] + 1,
        custos[j - 1] + 1,
        anterior + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
      anterior = atual
    }
  }
  return custos[b.length]
}

const pontuarExpressao = (pergunta: string, expressao: string) => {
  const recebida = normalizarTexto(expressao)
  if (!recebida || !pergunta) return 0
  if (pergunta === recebida) return 100
  if (pergunta.includes(recebida)) return Math.round(82 + 18 * Math.min(1, recebida.length / pergunta.length))
  if (recebida.includes(pergunta) && pergunta.length >= 4) return 78

  const palavrasRecebidas = pergunta.split(' ').filter((palavra) => !PALAVRAS_IGNORADAS.has(palavra))
  const palavrasEsperadas = recebida.split(' ').filter((palavra) => !PALAVRAS_IGNORADAS.has(palavra))
  if (!palavrasEsperadas.length || !palavrasRecebidas.length) return 0
  let correspondidas = 0
  for (const esperada of palavrasEsperadas) {
    const encontrou = palavrasRecebidas.some((recebidaPalavra) =>
      recebidaPalavra === esperada ||
      (esperada.length >= 4 && recebidaPalavra.length >= 4 && distancia(recebidaPalavra, esperada) <= 1),
    )
    if (encontrou) correspondidas += 1
  }
  if (!correspondidas) return 0
  const cobertura = correspondidas / palavrasEsperadas.length
  const precisao = correspondidas / Math.max(1, palavrasRecebidas.length)
  if (cobertura === 1) return Math.round(70 + 30 * precisao)
  if (cobertura >= 0.5) return Math.round(cobertura * 80 + precisao * 10)
  return 0
}

const pontuarBloco = (pergunta: string, bloco: AssistantFlowBlock) =>
  Math.max(0, ...[bloco.title, ...bloco.questions].map((expressao) => pontuarExpressao(pergunta, expressao)))

const pontuarContexto = (pergunta: string, contexto: AssistantContext) =>
  Math.max(0, ...[
    contexto.title,
    contexto.category,
    ...contexto.keywords,
    ...(contexto.questions ?? []),
    ...(contexto.variations ?? []),
    ...(contexto.synonyms ?? []),
  ].map((expressao) => pontuarExpressao(pergunta, expressao)))

const ehContinuacao = (pergunta: string) =>
  /^(sim|nao|n|claro|certo|correto|verdadeiro|continuar|continuando|conte mais|fale mais|mais|e ai|e so|isso|proximo)\b/.test(pergunta)

const encontrarBloco = (flows: AssistantFlow[], id?: string) => {
  if (!id) return undefined
  for (const flow of flows) {
    const block = flow.blocks.find((item) => item.id === id)
    if (block) return { flow, block }
  }
  return undefined
}

const continuidadeRecente = (
  pergunta: string,
  configuracao: RascunhoAssistente,
  recentBlockId?: string,
  recentContextId?: string,
): Candidato | undefined => {
  const flows = configuracao.flows.filter((fluxo) => fluxo.enabled)
  let recente = encontrarBloco(flows, recentBlockId)
  if (!recente && recentContextId) {
    const fluxo = flows.find((item) => item.id === recentContextId)
    const entrada = fluxo ? blocoEntrada(fluxo) : undefined
    if (fluxo && entrada) recente = { flow: fluxo, block: entrada }
  }
  if (!recente) return undefined
  const saidas = recente.flow.connections.filter((conexao) => conexao.from === recente.block.id)
  if (recente.block.type === 'condicao') {
    const explicito = /^(sim|claro|certo|correto|verdadeiro)\b/.test(pergunta) ? 'sim'
      : /^(nao|n|negativo|incorreto)\b/.test(pergunta) ? 'nao'
        : undefined
    const condicao = explicito ?? (pontuarExpressao(pergunta, recente.block.content) >= recente.block.minMatch ? 'sim' : 'nao')
    const conexao = saidas.find((item) => item.condition === condicao)
    const destino = conexao ? recente.flow.blocks.find((item) => item.id === conexao.to) : undefined
    return destino ? { flow: recente.flow, block: destino, score: 100 } : undefined
  }
  if (saidas.length === 1 && ehContinuacao(pergunta)) {
    const destino = recente.flow.blocks.find((item) => item.id === saidas[0].to)
    return destino ? { flow: recente.flow, block: destino, score: Math.max(1, destino.minMatch) } : undefined
  }
  const candidatos = saidas.map((conexao) => {
    const destino = recente!.flow.blocks.find((item) => item.id === conexao.to)
    return destino ? { flow: recente!.flow, block: destino, score: pontuarBloco(pergunta, destino) } : undefined
  }).filter((item): item is Candidato => Boolean(item) && item!.score >= item!.block.minMatch)
  return candidatos.sort((a, b) => b.score - a.score)[0]
}

const escolherMelhorBloco = (pergunta: string, flows: AssistantFlow[], flowId?: string) => {
  const candidatos = flows
    .filter((fluxo) => fluxo.enabled && (!flowId || fluxo.id === flowId))
    .flatMap((flow) => flow.blocks
      .filter((block) => block.type !== 'condicao')
      .map((block) => ({ flow, block, score: pontuarBloco(pergunta, block) }))
      .filter((candidato) => candidato.score > 0 && candidato.score >= candidato.block.minMatch))
    .sort((a, b) => b.score - a.score || Number(b.block.type === 'pergunta') - Number(a.block.type === 'pergunta'))
  const melhor = candidatos[0]
  const ambiguo = Boolean(melhor && candidatos[1] && candidatos[1].score === melhor.score && candidatos[1].flow.id !== melhor.flow.id)
  return { melhor, ambiguo, alternativas: candidatos.slice(0, 2) }
}

const executarCandidato = (
  pergunta: string,
  candidato: Candidato,
  configuracao: RascunhoAssistente,
  identity: AssistantIdentity,
): AssistantMessageResponse => {
  const respostas: string[] = []
  const path: string[] = []
  const visitados = new Set<string>()
  let flow = candidato.flow
  let bloco = candidato.block
  let blockId = bloco.id
  let fallbackReason: string | undefined

  for (let passo = 0; passo < 24; passo += 1) {
    const chave = `${flow.id}:${bloco.id}`
    if (visitados.has(chave)) {
      fallbackReason = 'ciclo_de_execucao'
      break
    }
    visitados.add(chave)
    blockId = bloco.id
    path.push(bloco.title)
    const conteudo = bloco.content.trim()
    const possuiSaida = flow.connections.some((conexao) => conexao.from === bloco.id)
    const prompt = bloco.type === 'pergunta' && (!conteudo || conteudo.endsWith('?')) && possuiSaida
    if (conteudo && !prompt && (bloco.type === 'pergunta' || bloco.type === 'resposta')) respostas.push(conteudo)

    if (bloco.type === 'condicao') {
      const explicito = /^(sim|claro|certo|correto|verdadeiro)\b/.test(pergunta) ? 'sim'
        : /^(nao|n|negativo|incorreto)\b/.test(pergunta) ? 'nao'
          : undefined
      const condicao = explicito ?? (pontuarExpressao(pergunta, conteudo) >= bloco.minMatch ? 'sim' : 'nao')
      const conexao = flow.connections.find((item) => item.from === bloco.id && item.condition === condicao)
      const destino = conexao ? flow.blocks.find((item) => item.id === conexao.to) : undefined
      if (!destino) break
      bloco = destino
      continue
    }

    if (bloco.type === 'ligacao') {
      const destino = configuracao.flows.find((item) => item.id === bloco.targetFlowId && item.enabled)
      const entrada = destino ? blocoEntrada(destino) : undefined
      if (!destino || !entrada) {
        fallbackReason = 'ligacao_invalida'
        break
      }
      flow = destino
      bloco = entrada
      continue
    }

    const saidas = flow.connections.filter((conexao) => conexao.from === bloco.id)
    if (!saidas.length) break
    if (saidas.length === 1) {
      const destino = flow.blocks.find((item) => item.id === saidas[0].to)
      if (!destino) break
      bloco = destino
      continue
    }

    const opcoes = saidas.map((conexao) => {
      const destino = flow.blocks.find((item) => item.id === conexao.to)
      return destino ? { block: destino, score: pontuarBloco(pergunta, destino) } : undefined
    }).filter((item): item is { block: AssistantFlowBlock; score: number } => Boolean(item))
      .sort((a, b) => b.score - a.score)
    if (opcoes[0] && opcoes[0].score >= opcoes[0].block.minMatch) {
      bloco = opcoes[0].block
      continue
    }
    fallbackReason = 'ramo_nao_definido'
    if (!respostas.length) {
      respostas.push(`Posso continuar com: ${opcoes.map((item) => item.block.title).join(', ')}. Qual você prefere?`)
    }
    break
  }

  const reply = [...new Set(respostas.map((item) => item.trim()).filter(Boolean))].join('\n\n') || identity.unknownMessage
  return {
    reply,
    source: 'portfolio',
    intent: flow.name,
    contextId: flow.id,
    path,
    flowId: flow.id,
    blockId,
    matchScore: candidato.score,
    ...(fallbackReason ? { fallbackReason } : {}),
  }
}

const responderPelosFluxos = (
  message: string,
  portfolio: PortfolioDocument,
  options: {
    useDraft?: boolean
    recentContextId?: string
    recentBlockId?: string
    flowId?: string
    ignorarAtivacao?: boolean
  } = {},
): AssistantMessageResponse => {
  const rascunho = prepararRascunhoAssistente(portfolio)
  const configuracao = options.useDraft ? rascunho : configuracaoPublicada(portfolio, rascunho)
  const pergunta = normalizarTexto(message)

  if (!configuracao.enabled && !options.ignorarAtivacao) {
    return {
      reply: 'Este assistente está desativado no momento.',
      source: 'portfolio',
      intent: 'desativada',
      path: [],
      fallbackReason: portfolio.assistant.published ? 'assistente_desativado' : 'assistente_nao_publicado',
    }
  }
  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai)\b/.test(pergunta)) {
    return { reply: configuracao.identity.welcomeMessage, source: 'portfolio', intent: 'saudacao', path: [] }
  }

  const recente = continuidadeRecente(
    pergunta,
    configuracao,
    options.recentBlockId,
    options.recentContextId,
  )
  if (recente && (!options.flowId || recente.flow.id === options.flowId)) return executarCandidato(pergunta, recente, configuracao, configuracao.identity)

  const selecao = escolherMelhorBloco(pergunta, configuracao.flows, options.flowId)
  if (selecao.ambiguo && selecao.alternativas.length === 2) {
    return {
      reply: `Encontrei mais de um assunto possível: ${selecao.alternativas[0].flow.name} ou ${selecao.alternativas[1].flow.name}. Sobre qual deles você quer saber?`,
      source: 'portfolio',
      intent: 'esclarecimento',
      path: [],
      fallbackReason: 'mais_de_um_fluxo',
    }
  }
  if (selecao.melhor) return executarCandidato(pergunta, selecao.melhor, configuracao, configuracao.identity)

  if (configuracao.usePortfolioKnowledge && !options.flowId) {
    const contextos = contextosDoPortfolio(portfolio)
      .map((contexto) => ({ contexto, score: pontuarContexto(pergunta, contexto) }))
      .filter((item) => item.score >= 50)
      .sort((a, b) => b.score - a.score)
    if (contextos.length > 1 && contextos[0].score === contextos[1].score) {
      return {
        reply: `Encontrei mais de um assunto possível: ${contextos[0].contexto.title} ou ${contextos[1].contexto.title}. Sobre qual deles você quer saber?`,
        source: 'portfolio',
        intent: 'esclarecimento',
        path: [],
        fallbackReason: 'mais_de_um_contexto',
      }
    }
    const escolhido = contextos[0]?.contexto
    if (escolhido) {
      return {
        reply: escolhido.content,
        source: 'portfolio',
        intent: escolhido.category || escolhido.title,
        contextId: escolhido.id,
        path: [escolhido.title],
        matchScore: contextos[0].score,
      }
    }
  }

  return {
    reply: configuracao.identity.unknownMessage,
    source: 'portfolio',
    intent: 'desconhecida',
    path: [],
    fallbackReason: pergunta.length < 4 ? 'pergunta_incompleta' : 'correspondencia_insuficiente',
  }
}

export const executarLaboratorio = (
  portfolio: PortfolioDocument,
  casos: AssistantTestCase[] = prepararRascunhoAssistente(portfolio).testCases,
) => casos.map((caso) => {
  const resultado = answerFromPortfolio(caso.question, portfolio, {
    useDraft: true,
    ignorarAtivacao: true,
  })
  const passou = normalizarTexto(resultado.reply).includes(normalizarTexto(caso.expectedContains))
  return { ...caso, passou, resultado }
})

// A personalidade só muda o jeito de falar (abertura da resposta); quais fluxos respondem não muda.
const ABERTURA_POR_TOM: Record<string, string> = { acolhedor: 'Claro! ', informal: 'Olha só: ' }

export const answerFromPortfolio = (
  message: string,
  portfolio: PortfolioDocument,
  options: Parameters<typeof responderPelosFluxos>[2] = {},
): AssistantMessageResponse => {
  const resposta = responderPelosFluxos(message, portfolio, options)
  const rascunho = prepararRascunhoAssistente(portfolio)
  const configuracao = options.useDraft ? rascunho : configuracaoPublicada(portfolio, rascunho)
  const abertura = ABERTURA_POR_TOM[configuracao.identity.tone] ?? ''
  const respondeuPeloFluxo = !resposta.fallbackReason && resposta.intent !== 'saudacao' && resposta.intent !== 'desativada'
  return abertura && respondeuPeloFluxo ? { ...resposta, reply: abertura + resposta.reply } : resposta
}
