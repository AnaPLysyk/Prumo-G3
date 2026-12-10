import type { AssistantFlow, PortfolioDocument } from '../../compartilhado/tipos.js'

// Cria os fluxos de conversa (Pergunta -> Resposta) a partir dos dados do próprio portfólio:
// perfil, experiência, competências, projetos, formação, destaques e contato.
// Assunto sem dados no portfólio não gera fluxo, para o assistente nunca inventar resposta.

const umFluxo = (id: string, nome: string, perguntas: string[], resposta: string): AssistantFlow => ({
  id: `fluxo-${id}`,
  name: nome,
  enabled: true,
  blocks: [
    { id: `pergunta-${id}`, type: 'pergunta', title: nome, content: '', x: 80, y: 80, questions: perguntas, minMatch: 60 },
    { id: `resposta-${id}`, type: 'resposta', title: nome, content: resposta, x: 360, y: 80, questions: [], minMatch: 70 },
  ],
  connections: [{ id: `${id}-resposta`, from: `pergunta-${id}`, to: `resposta-${id}`, condition: 'proximo' }],
})

const lista = (itens: string[]) => itens.join('\n')

// Resposta de lista com uma frase de abertura e um convite no fim, para soar como conversa e não como despejo de dados.
const listaComConversa = (abertura: string, itens: string[], convite: string) => `${abertura}\n\n${lista(itens)}\n\n${convite}`

export const criarFluxosDoPortfolio = (portfolio: PortfolioDocument): AssistantFlow[] => {
  const { profile, about, competencies, projects, experience, education, highlights } = portfolio
  const fluxos: AssistantFlow[] = []
  const primeiroNome = profile.name.split(' ')[0]

  if (profile.name) {
    const cargo = [profile.role, profile.level].filter(Boolean).join(' ')
    const area = profile.area ? ` na área de ${profile.area}` : ''
    const local = profile.location ? ` Moro em ${profile.location}.` : ''
    fluxos.push(umFluxo(
      'perfil',
      'Quem sou eu',
      ['Quem é você?', `Quem é ${primeiroNome}?`, 'Fale sobre você', 'Qual é a sua profissão?', 'O que você faz?'],
      `Eu sou ${profile.name}${cargo ? `, ${cargo}` : ''}${area}. ${portfolio.hero.intro}${local}`.trim(),
    ))
  }

  if (about.body) {
    fluxos.push(umFluxo(
      'sobre',
      about.title || 'Sobre mim',
      ['Sobre você', 'Qual é a sua história?', 'Conte um pouco sobre o seu trabalho', 'Quais são os seus objetivos?', 'O que você busca?'],
      about.body,
    ))
  }

  if (experience.length > 0) {
    fluxos.push(umFluxo(
      'trajetoria',
      'Trajetória profissional',
      ['Trajetória', 'Qual é a sua trajetória?', 'Onde você já trabalhou?', 'Qual é a sua experiência?', 'Experiência profissional'],
      listaComConversa('Esta é a minha trajetória, da experiência mais recente para a mais antiga:', experience.map((item) => `• ${item.role} — ${item.company} (${item.period})
   ${item.summary}`), 'Quer saber mais sobre alguma delas? Pergunte sobre automação, API ou projetos.'),
    ))
  }

  if (profile.company) {
    const atual = experience[0]
    fluxos.push(umFluxo(
      'empresa-atual',
      'Onde trabalho hoje',
      ['Onde você trabalha?', 'Qual é a sua empresa atual?', 'Você trabalha em qual empresa?', 'Atualmente o que você faz?'],
      `Hoje estou na ${profile.company}${profile.role ? ` como ${profile.role}` : ''}.${atual?.period ? ` Estou lá desde ${atual.period}.` : ''}${atual?.summary ? ` ${atual.summary}` : ''}`.trim(),
    ))
  }

  const automacao = competencies.find((item) => /automa/i.test(item.title))
  if (automacao) {
    fluxos.push(umFluxo(
      'automacao',
      'Automação de testes',
      ['Você trabalha com automação?', 'Qual ferramenta de automação você usa?', 'Playwright', 'Automação de testes'],
      `${automacao.description} Tecnologias: ${automacao.tags.join(', ')}.`,
    ))
  }

  const api = competencies.find((item) => /api/i.test(item.title))
  if (api) {
    fluxos.push(umFluxo(
      'api',
      'API e integrações',
      ['Você testa API?', 'Você conhece Postman?', 'Experiência com API', 'Testes de integração'],
      `${api.description} Tecnologias: ${api.tags.join(', ')}.`,
    ))
  }

  if (competencies.length > 0) {
    fluxos.push(umFluxo(
      'competencias',
      'Competências',
      ['Quais são suas competências?', 'Quais são suas habilidades?', 'No que você é boa?', 'Habilidades técnicas'],
      listaComConversa('Estas são as minhas principais competências:', competencies.map((item) => `• ${item.title}: ${item.description}`), 'Posso detalhar qualquer uma delas, é só perguntar.'),
    ))
  }

  const projetosPublicos = projects.filter((item) => item.visibility === 'public')
  if (projetosPublicos.length > 0) {
    fluxos.push(umFluxo(
      'projetos',
      'Projetos',
      ['Projetos', 'Quais são seus projetos?', 'Você tem algum projeto?', 'Projetos pessoais', 'O que você já construiu?'],
      listaComConversa('Alguns projetos que eu construí:', projetosPublicos.map((item) => `• ${item.name}: ${item.description}${item.href ? `
   ${item.href}` : ''}`), 'Quer conversar sobre algum deles? Fale comigo pelo contato.'),
    ))
  }

  const tecnologias = [...new Set([
    ...competencies.flatMap((item) => item.tags),
    ...projetosPublicos.flatMap((item) => item.stack),
  ])].filter((item) => item.trim().length > 0)
  if (tecnologias.length > 0) {
    fluxos.push(umFluxo(
      'tecnologias',
      'Tecnologias que uso',
      ['Quais tecnologias você usa?', 'Quais ferramentas você domina?', 'Qual é a sua stack?', 'Com o que você trabalha?'],
      `Trabalho com ${tecnologias.join(', ')}.`,
    ))
  }

  if (education.length > 0) {
    fluxos.push(umFluxo(
      'formacao',
      'Formação e cursos',
      ['Qual é a sua formação?', 'Onde você estuda?', 'Você tem faculdade?', 'Cursos e extensões'],
      listaComConversa('Sobre minha formação:', education.map((item) => `• ${item.title} — ${item.institution} (${item.status})`), 'Estou sempre estudando para evoluir na área.'),
    ))
  }

  if (highlights.length > 0) {
    fluxos.push(umFluxo(
      'destaques',
      'Destaques e reconhecimentos',
      ['Quais são seus destaques?', 'Você ganhou algum prêmio?', 'Reconhecimentos', 'Palestras e eventos'],
      listaComConversa('Alguns momentos de que tenho orgulho:', highlights.map((item) => `• ${item.title}
   ${item.description}`), 'Se quiser, posso contar mais sobre algum deles.'),
    ))
  }

  if (profile.location) {
    fluxos.push(umFluxo(
      'localizacao',
      'Onde estou',
      ['Onde você mora?', 'Qual é a sua cidade?', 'Você trabalha remoto?', 'De onde você atende?'],
      `Moro em ${profile.location}.${profile.area ? ` Atuo com ${profile.area}.` : ''}`.trim(),
    ))
  }

  const contatos = [
    profile.email && `E-mail: ${profile.email}`,
    profile.whatsapp && `WhatsApp: ${profile.whatsapp}`,
    profile.linkedin && `LinkedIn: ${profile.linkedin}`,
    profile.github && `GitHub: ${profile.github}`,
  ].filter((item): item is string => Boolean(item))
  if (contatos.length > 0) {
    fluxos.push(umFluxo(
      'contato',
      'Como falar comigo',
      ['Contato', 'Como entrar em contato?', 'Qual é o seu e-mail?', 'Qual é o seu WhatsApp?', 'Como falar com você?', 'Como falo com você?', 'Quero falar com você', 'Como te contatar?', 'Qual é o seu LinkedIn?', 'Qual é o seu GitHub?'],
      listaComConversa('Vai ser um prazer conversar! Você pode falar comigo por aqui:', contatos.map((item) => `• ${item}`), 'Respondo assim que possível.'),
    ))
  }

  return fluxos
}

export const adicionarFluxosDoPortfolio = (
  portfolio: PortfolioDocument,
  fluxosAtuais: AssistantFlow[],
) => {
  const idsAtuais = new Set(fluxosAtuais.map((fluxo) => fluxo.id))
  const novosFluxos = criarFluxosDoPortfolio(portfolio).filter((fluxo) => !idsAtuais.has(fluxo.id))
  return {
    fluxos: [...fluxosAtuais, ...novosFluxos],
    adicionados: novosFluxos.length,
  }
}
