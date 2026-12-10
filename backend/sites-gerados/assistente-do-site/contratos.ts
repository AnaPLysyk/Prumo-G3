import type {
  AssistantContext,
  AssistantFlow,
  AssistantFlowBlock,
  AssistantIdentity,
  AssistantTestCase,
} from '../../compartilhado/tipos.js'

export interface RascunhoAssistente {
  identity: AssistantIdentity
  contexts: AssistantContext[]
  flows: AssistantFlow[]
  testCases: AssistantTestCase[]
  enabled: boolean
  usePortfolioKnowledge: boolean
}

export interface Candidato {
  flow: AssistantFlow
  block: AssistantFlowBlock
  score: number
}
