import type {
  AssistantConnectionCondition,
  AssistantContext,
  AssistantFlow,
  AssistantFlowBlock,
  AssistantFlowConnection,
  AssistantIdentity,
  PortfolioDocument,
} from '../../compartilhado/tipos.js'
import type { RascunhoAssistente } from './contratos.js'

const TIPOS_VALIDOS = new Set(['pergunta', 'resposta', 'condicao', 'ligacao'])
const CONDICOES_VALIDAS = new Set<AssistantConnectionCondition>(['proximo', 'sim', 'nao'])

const listaTexto = (value: unknown): string[] => {
  const itens = Array.isArray(value) ? value : String(value ?? '').split(/\n|,|;/)
  return [...new Set(itens.map((item) => String(item).trim()).filter(Boolean))]
}

export const normalizarContexto = (contexto: AssistantContext): AssistantContext => ({
  ...contexto,
  title: String(contexto.title ?? '').trim(),
  category: String(contexto.category ?? '').trim(),
  keywords: listaTexto(contexto.keywords),
  content: String(contexto.content ?? '').trim(),
  enabled: contexto.enabled !== false,
  questions: listaTexto(contexto.questions),
  variations: listaTexto(contexto.variations),
  synonyms: listaTexto(contexto.synonyms),
  references: listaTexto(contexto.references),
})

export const identidadePadrao = (portfolio: PortfolioDocument): AssistantIdentity => ({
  name: `Assistente de ${portfolio.profile.name.split(' ')[0] || 'Portfólio'}`,
  avatarUrl: portfolio.profile.photoUrl ?? '',
  welcomeMessage:
    portfolio.assistant.greeting ||
    `Olá! Sou o assistente virtual de ${portfolio.profile.name}. Posso responder sobre este portfólio.`,
  tone: 'profissional',
  suggestions: listaTexto(portfolio.assistant.suggestions),
  unknownMessage:
    'Não encontrei essa informação no conteúdo público deste portfólio. Tente perguntar sobre experiência, projetos, competências ou contato.',
  visible: true,
})

const normalizarBloco = (
  bloco: AssistantFlowBlock,
  contextos: Map<string, AssistantContext>,
  indice: number,
): AssistantFlowBlock => {
  const antigo = bloco as AssistantFlowBlock & {
    knowledgeId?: string
    questions?: string[]
    minMatch?: number
    targetFlowId?: string
  }
  const tipos: Record<string, AssistantFlowBlock['type']> = {
    inicio: 'pergunta',
    mensagem: 'resposta',
    pergunta: 'pergunta',
    intencao: 'condicao',
    condicao: 'condicao',
    conhecimento: 'resposta',
    resposta: 'resposta',
    link: 'ligacao',
    encerramento: 'resposta',
  }
  const tipo = TIPOS_VALIDOS.has(bloco.type) ? bloco.type : tipos[bloco.type] ?? 'resposta'
  const questions = listaTexto(antigo.questions)
  const content = String(bloco.content ?? '').trim() ||
    (antigo.knowledgeId ? contextos.get(antigo.knowledgeId)?.content ?? '' : '')
  if (tipo === 'pergunta' && !questions.length && content.endsWith('?')) questions.push(content)
  const minMatch = Number(antigo.minMatch ?? 60)
  return {
    id: String(bloco.id ?? `bloco-${indice + 1}`),
    type: tipo,
    title: String(bloco.title ?? '').trim() || 'Bloco sem título',
    content,
    x: Number.isFinite(Number(bloco.x)) ? Number(bloco.x) : 80 + indice * 40,
    y: Number.isFinite(Number(bloco.y)) ? Number(bloco.y) : 80 + indice * 110,
    questions,
    minMatch: Number.isFinite(minMatch) ? Math.max(0, Math.min(100, minMatch)) : 60,
    ...(antigo.targetFlowId ? { targetFlowId: String(antigo.targetFlowId) } : {}),
  }
}

const normalizarFluxo = (fluxo: AssistantFlow, contextos: Map<string, AssistantContext>): AssistantFlow => ({
  id: String(fluxo.id),
  name: String(fluxo.name ?? '').trim() || 'Fluxo sem nome',
  enabled: fluxo.enabled !== false,
  blocks: (fluxo.blocks ?? []).map((bloco, indice) => normalizarBloco(bloco, contextos, indice)),
  connections: (fluxo.connections ?? []).map((conexao) => ({
    id: String(conexao.id),
    from: String(conexao.from),
    to: String(conexao.to),
    condition: CONDICOES_VALIDAS.has(conexao.condition as AssistantConnectionCondition)
      ? conexao.condition
      : 'proximo',
  })),
})

export const normalizarFluxosAssistente = (flows: AssistantFlow[], contexts: AssistantContext[]) => {
  const contextosPorId = new Map(contexts.map((contexto) => [contexto.id, contexto]))
  return flows.map((fluxo) => normalizarFluxo(fluxo, contextosPorId))
}

export const fluxosDosContextos = (contextos: AssistantContext[]): AssistantFlow[] =>
  contextos.map((contexto) => {
    const id = `fluxo-${contexto.id}`
    const perguntas = [
      contexto.title,
      contexto.category,
      ...contexto.keywords,
      ...(contexto.questions ?? []),
      ...(contexto.variations ?? []),
      ...(contexto.synonyms ?? []),
    ].filter(Boolean)
    return {
      id,
      name: contexto.title,
      enabled: contexto.enabled,
      blocks: [
        {
          id: `${contexto.id}-pergunta`,
          type: 'pergunta',
          title: contexto.title,
          content: '',
          x: 80,
          y: 80,
          questions: listaTexto(perguntas),
          minMatch: 55,
        },
        {
          id: `${contexto.id}-resposta`,
          type: 'resposta',
          title: `Resposta · ${contexto.title}`,
          content: contexto.content,
          x: 80,
          y: 230,
          questions: [],
          minMatch: 70,
        },
      ],
      connections: [{
        id: `conexao-${contexto.id}`,
        from: `${contexto.id}-pergunta`,
        to: `${contexto.id}-resposta`,
        condition: 'proximo',
      }],
    }
  })

const contextosDoRascunho = (portfolio: PortfolioDocument): AssistantContext[] => {
  const contextos = new Map<string, AssistantContext>()
  const salvos = portfolio.prototypeState?.['ana_portfolio_ai_contexts_v1']
  if (salvos) {
    try {
      const itens = JSON.parse(salvos)
      if (Array.isArray(itens)) {
        itens.forEach((item) => {
          if (item?.id) contextos.set(String(item.id), normalizarContexto(item))
        })
      }
    } catch {}
  }
  ;(portfolio.assistant.contexts ?? []).forEach((contexto) => {
    contextos.set(contexto.id, normalizarContexto(contexto))
  })
  return [...contextos.values()]
}

export const prepararRascunhoAssistente = (portfolio: PortfolioDocument): RascunhoAssistente => {
  const contexts = contextosDoRascunho(portfolio)
  const flows = Array.isArray(portfolio.assistant.flows)
    ? normalizarFluxosAssistente(portfolio.assistant.flows, contexts)
    : fluxosDosContextos(contexts)
  return {
    identity: structuredClone(portfolio.assistant.identity ?? identidadePadrao(portfolio)),
    contexts,
    flows,
    testCases: structuredClone(portfolio.assistant.testCases ?? []),
    enabled: portfolio.assistant.enabled !== false,
    usePortfolioKnowledge: portfolio.assistant.usePortfolioKnowledge !== false,
  }
}

export const blocoEntrada = (fluxo: AssistantFlow) =>
  fluxo.blocks.find((bloco) => bloco.type === 'pergunta') ?? fluxo.blocks[0]

export const validarFluxosAssistente = (flows: AssistantFlow[], _contexts: AssistantContext[] = []) => {
  const erros: string[] = []
  const fluxosPorId = new Map<string, AssistantFlow>()
  const blocosUtilizados = new Set<string>()
  const grafo = new Map<string, string[]>()
  const chave = (fluxoId: string, blocoId: string) => `${fluxoId}:${blocoId}`

  for (const fluxo of flows) {
    if (!fluxo.id || fluxosPorId.has(fluxo.id)) erros.push(`ID de fluxo duplicado ou vazio: ${fluxo.id || '(vazio)'}.`)
    fluxosPorId.set(fluxo.id, fluxo)
    if (!fluxo.name.trim()) erros.push(`O fluxo ${fluxo.id || '(sem id)'} precisa de um nome.`)
    if (!fluxo.blocks.length) erros.push(`${fluxo.name || fluxo.id}: adicione pelo menos um bloco.`)
    if (fluxo.enabled && !fluxo.blocks.some((bloco) => bloco.type === 'pergunta')) {
      erros.push(`${fluxo.name || fluxo.id}: o fluxo ativo precisa de um bloco de pergunta.`)
    }

    const blocosPorId = new Map<string, AssistantFlowBlock>()
    for (const bloco of fluxo.blocks) {
      if (!bloco.id || blocosUtilizados.has(bloco.id)) erros.push(`ID de bloco duplicado ou vazio: ${bloco.id || '(vazio)'}.`)
      blocosUtilizados.add(bloco.id)
      if (!bloco.id || blocosPorId.has(bloco.id)) erros.push(`${fluxo.name || fluxo.id}: bloco duplicado ${bloco.id || '(vazio)'}.`)
      blocosPorId.set(bloco.id, bloco)
      grafo.set(chave(fluxo.id, bloco.id), [])
      if (!TIPOS_VALIDOS.has(bloco.type)) erros.push(`${fluxo.name || fluxo.id}: tipo de bloco inválido ${bloco.type}.`)
      if (!bloco.title.trim()) erros.push(`${fluxo.name || fluxo.id}: o bloco ${bloco.id || '(vazio)'} precisa de título.`)
      if (bloco.content.length > 5000) erros.push(`${fluxo.name || fluxo.id}: a resposta do bloco ${bloco.title} excede 5000 caracteres.`)
      if (!Number.isFinite(bloco.minMatch) || bloco.minMatch < 0 || bloco.minMatch > 100) {
        erros.push(`${fluxo.name || fluxo.id}: a correspondência de ${bloco.title} deve ficar entre 0 e 100%.`)
      }
      if (!Number.isFinite(bloco.x) || !Number.isFinite(bloco.y)) erros.push(`${fluxo.name || fluxo.id}: posição inválida no bloco ${bloco.title}.`)
      if (bloco.type === 'ligacao' && !bloco.targetFlowId) erros.push(`${fluxo.name || fluxo.id}: selecione o fluxo destino da ligação ${bloco.title}.`)
    }

    const conexoesPorId = new Set<string>()
    const saidas = new Map<string, AssistantFlowConnection[]>()
    for (const conexao of fluxo.connections) {
      if (!conexao.id || conexoesPorId.has(conexao.id)) erros.push(`${fluxo.name || fluxo.id}: conexão duplicada ${conexao.id || '(vazio)'}.`)
      conexoesPorId.add(conexao.id)
      if (!blocosPorId.has(conexao.from) || !blocosPorId.has(conexao.to)) {
        erros.push(`${fluxo.name || fluxo.id}: conexão ${conexao.id} referencia bloco inexistente.`)
        continue
      }
      if (conexao.from === conexao.to) erros.push(`${fluxo.name || fluxo.id}: um bloco não pode conectar a si mesmo.`)
      const origem = blocosPorId.get(conexao.from)!
      const condicao = conexao.condition ?? 'proximo'
      if (!CONDICOES_VALIDAS.has(condicao)) erros.push(`${fluxo.name || fluxo.id}: condição de conexão inválida.`)
      if (origem.type === 'condicao' && condicao === 'proximo') {
        erros.push(`${fluxo.name || fluxo.id}: a condição ${origem.title} precisa de saídas Sim e Não.`)
      }
      if (origem.type !== 'condicao' && condicao !== 'proximo') {
        erros.push(`${fluxo.name || fluxo.id}: somente condições podem usar saídas Sim e Não.`)
      }
      const lista = saidas.get(conexao.from) ?? []
      lista.push(conexao)
      saidas.set(conexao.from, lista)
      grafo.get(chave(fluxo.id, conexao.from))?.push(chave(fluxo.id, conexao.to))
    }

    for (const bloco of fluxo.blocks) {
      const lista = saidas.get(bloco.id) ?? []
      if (bloco.type === 'condicao' && fluxo.enabled) {
        if (!lista.some((conexao) => conexao.condition === 'sim') || !lista.some((conexao) => conexao.condition === 'nao')) {
          erros.push(`${fluxo.name || fluxo.id}: a condição ${bloco.title} precisa de saídas Sim e Não.`)
        }
      }
      if (bloco.type !== 'condicao' && lista.length > 1) erros.push(`${fluxo.name || fluxo.id}: o bloco ${bloco.title} só pode ter uma próxima conexão.`)
    }
  }

  for (const fluxo of flows) {
    for (const bloco of fluxo.blocks) {
      if (bloco.type !== 'ligacao' || !bloco.targetFlowId) continue
      const destino = fluxosPorId.get(bloco.targetFlowId)
      const entrada = destino ? blocoEntrada(destino) : undefined
      if (!destino || !entrada) erros.push(`${fluxo.name || fluxo.id}: fluxo destino inexistente para ${bloco.title}.`)
      else grafo.get(chave(fluxo.id, bloco.id))?.push(chave(destino.id, entrada.id))
    }
  }

  const visitando = new Set<string>()
  const visitados = new Set<string>()
  const possuiCiclo = (id: string): boolean => {
    if (visitando.has(id)) return true
    if (visitados.has(id)) return false
    visitando.add(id)
    if ((grafo.get(id) ?? []).some(possuiCiclo)) return true
    visitando.delete(id)
    visitados.add(id)
    return false
  }
  if ([...grafo.keys()].some(possuiCiclo)) erros.push('Os fluxos contêm um ciclo de conexões ou ligações.')
  return erros
}

export const contextosDoPortfolio = (portfolio: PortfolioDocument): AssistantContext[] => {
  const projetos = portfolio.projects.filter((item) => item.visibility === 'public' && item.linked)
  return [
    {
      id: 'portfolio-perfil',
      title: `Perfil profissional de ${portfolio.profile.name}`,
      category: 'perfil',
      keywords: ['perfil', 'quem e', 'profissional', portfolio.profile.role],
      content: `${portfolio.profile.name} atua como ${portfolio.profile.role}. ${portfolio.about.body}`,
      enabled: true,
    },
    {
      id: 'portfolio-projetos',
      title: 'Projetos publicados',
      category: 'projetos',
      keywords: ['projeto', 'github', 'repositorio', 'tecnologia'],
      content: projetos.length
        ? projetos.map((item) => `${item.name}: ${item.description}${item.href ? ` (${item.href})` : ''}`).join(' ')
        : 'Este portfólio ainda não apresenta projetos publicados.',
      enabled: true,
    },
    {
      id: 'portfolio-experiencia',
      title: 'Experiência profissional',
      category: 'experiência',
      keywords: ['experiencia', 'trajetoria', 'carreira', 'trabalho', 'empresa'],
      content: portfolio.experience.map((item) => `${item.role} em ${item.company}: ${item.summary}`).join(' ') || 'Nenhuma experiência cadastrada.',
      enabled: true,
    },
    {
      id: 'portfolio-competencias',
      title: 'Competências profissionais',
      category: 'competências',
      keywords: ['competencia', 'habilidade', 'ferramenta', 'tecnologia'],
      content: portfolio.competencies.map((item) => `${item.title}: ${item.description}`).join(' ') || 'Nenhuma competência cadastrada.',
      enabled: true,
    },
    {
      id: 'portfolio-formacao',
      title: 'Formação acadêmica',
      category: 'formação',
      keywords: ['formacao', 'curso', 'faculdade', 'estudo'],
      content: portfolio.education.map((item) => `${item.title} - ${item.institution} (${item.status})`).join(' ') || 'Nenhuma formação cadastrada.',
      enabled: true,
    },
    {
      id: 'portfolio-contato',
      title: 'Contato público',
      category: 'contato',
      keywords: ['contato', 'email', 'linkedin', 'github', 'falar'],
      content: [['Contato', portfolio.profile.email], ['LinkedIn', portfolio.profile.linkedin], ['GitHub', portfolio.profile.github]]
        .filter(([, valor]) => valor?.trim())
        .map(([rotulo, valor]) => `${rotulo}: ${valor}.`)
        .join(' ') || 'Nenhum contato público cadastrado.',
      enabled: true,
    },
  ]
}
