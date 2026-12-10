import type {
  AssistantConfig,
  PortfolioDocument,
  PublishedAssistantConfig,
} from '../../compartilhado/tipos.js'
import type { RascunhoAssistente } from './contratos.js'
import {
  fluxosDosContextos,
  identidadePadrao,
  normalizarContexto,
  normalizarFluxosAssistente,
  prepararRascunhoAssistente,
  validarFluxosAssistente,
} from './migracao-legada.js'

export const publicarAssistente = (portfolio: PortfolioDocument): PublishedAssistantConfig => {
  const rascunho = prepararRascunhoAssistente(portfolio)
  const erros = validarFluxosAssistente(rascunho.flows, rascunho.contexts)
  if (erros.length) throw new Error(`FLUXO_INVALIDO:${erros.join('|')}`)
  return {
    identity: rascunho.identity,
    contexts: rascunho.contexts.filter((contexto) => contexto.enabled),
    flows: rascunho.flows.filter((fluxo) => fluxo.enabled),
    enabled: rascunho.enabled,
    usePortfolioKnowledge: rascunho.usePortfolioKnowledge,
    publishedAt: new Date().toISOString(),
  }
}

export const prepararAssistentePublicado = (
  portfolio: PortfolioDocument,
): PublishedAssistantConfig | undefined => {
  const publicado = portfolio.assistant.published
  if (!publicado) return undefined
  const contextos = (publicado.contexts ?? []).map(normalizarContexto).filter((contexto) => contexto.enabled)
  const identidade = publicado.identity ?? {
    ...identidadePadrao(portfolio),
    welcomeMessage: 'Olá! Sou o assistente virtual deste portfólio.',
    suggestions: [],
    unknownMessage: 'Não encontrei essa informação no conteúdo público deste portfólio.',
  }
  const flows = Array.isArray(publicado.flows)
    ? normalizarFluxosAssistente(publicado.flows, contextos)
    : fluxosDosContextos(contextos)
  return {
    ...publicado,
    identity: structuredClone(identidade),
    contexts: contextos,
    flows: flows.filter((fluxo) => fluxo.enabled),
    enabled: publicado.enabled !== false,
    usePortfolioKnowledge: publicado.usePortfolioKnowledge !== false,
  }
}

export const configuracaoPublicada = (
  portfolio: PortfolioDocument,
  rascunho: RascunhoAssistente,
): RascunhoAssistente => {
  const publicado = prepararAssistentePublicado(portfolio)
  if (!publicado) {
    return { ...rascunho, contexts: [], flows: [], enabled: false, usePortfolioKnowledge: false }
  }
  return {
    identity: structuredClone(publicado.identity),
    contexts: publicado.contexts,
    flows: publicado.flows,
    testCases: [],
    enabled: publicado.enabled,
    usePortfolioKnowledge: publicado.usePortfolioKnowledge,
  }
}

export const assistenteParaVisitante = (portfolio: PortfolioDocument): AssistantConfig => {
  const publicado = prepararAssistentePublicado(portfolio)
  if (!publicado) {
    return {
      greeting: 'Este portfólio ainda não publicou um assistente.',
      suggestions: [],
      contexts: [],
      enabled: false,
      usePortfolioKnowledge: false,
    }
  }
  return {
    greeting: publicado.identity.welcomeMessage,
    suggestions: publicado.identity.suggestions,
    contexts: publicado.contexts,
    identity: publicado.identity,
    flows: publicado.flows,
    enabled: publicado.enabled,
    usePortfolioKnowledge: publicado.usePortfolioKnowledge,
    published: publicado,
  }
}
