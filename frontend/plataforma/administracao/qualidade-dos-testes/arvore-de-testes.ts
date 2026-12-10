// Lógica pura da tela "Qualidade dos testes": tipos do JSON, filtros e busca. Sem React, para ser testada em Node.
// O JSON vem de GET /api/v1/admin/documentacao-testes (gerado por npm run docs:testes).

export type Status = 'aprovado' | 'falhou' | 'pulado' | 'nao-executado'
export type Categoria = 'feature' | 'steps' | 'spec' | 'teste' | 'pom' | 'util' | 'fixture' | 'config'

export interface Passo { palavra: string; texto: string }
export interface Prova { arquivo: string; caso: string; arquivoExiste: boolean; casoExiste: boolean; status: Status }
export interface Cenario { id: string; ids: string[]; titulo: string; tags: string[]; linha: number; passos: Passo[]; provas: Prova[]; porque: string; origem: string; status: Status }
export interface Feature {
  caminho: string; id: string; titulo: string; tipo: string; camada: string; grupo: string; modulo: string; objetivo: string
  historia: { como: string; quero: string; para: string }; tags: string[]; contexto: Passo[]; cenarios: Cenario[]; steps: string[]
  revisao: { redundancias: string[]; fracos: string[]; lacunas: string[] }; historico: string[]; status: Status
}
export interface Caso { nome: string; linha: number; fim: number; assercoes: number; desativado: string; status: Status }
export interface Arquivo {
  caminho: string; categoria: Categoria; tipo: string; camada: string; grupo: string; modulo: string; linguagem: string
  linhas: number; fonte: string; casos: Caso[]; passos: { palavra: string; padrao: string; linha: number }[]
  assercoes: number; rotas: string[]; imports: { pom: string[]; utils: string[]; fixtures: string[] }
  desativados: { linha: number; motivo: string }[]; status: Status; relacionados: string[]
}
export interface No { id: string; nome: string; nivel: 'tipo' | 'camada' | 'modulo' | 'feature' | 'cenario'; filhos: No[]; referencia?: string; status?: Status }
export interface Rastro { feature: string; caminhoDaFeature: string; requisito: string; cenario: string; titulo: string; codigo: { arquivo: string; caso: string; status: Status }[]; status: Status }
export interface Falha { arquivo: string; nome: string; mensagem: string; anexos: { nome: string; caminho: string }[] }
export interface DocumentacaoDeTestes {
  geradoEm: string
  resumo: { features: number; cenarios: number; arquivosDeTeste: number; casos: number; assercoes: number; rotasCitadas: number; aprovados: number; falhas: number; pulados: number; naoExecutados: number }
  execucao: { unitarios: { geradoEm: string; casos: number } | null; playwright: { geradoEm: string; casos: number } | null; falhas: Falha[] }
  arvore: No[]; features: Feature[]; arquivos: Arquivo[]
  regras: { feature: string; cenario: string; modulo: string; regra: string }[]
  cobertura: { tipo: string; camada: string; modulo: string; features: number; cenarios: number; arquivos: number; casos: number; assercoes: number; rotas: number; aprovados: number; falhas: number }[]
  comparacao: { testesSemFeature: string[]; provasSemArquivo: string[]; provasSemCaso: string[]; featuresSemProva: string[]; cenariosSemIdentificador: string[] }
  duplicidades: { rotasEmMuitosArquivos: string[]; casosComMesmoNome: string[]; identificadoresRepetidos: string[] }
  desativados: { arquivo: string; linha: number; motivo: string }[]
  rastreabilidade: Rastro[]
}

export interface Filtros { busca: string; tipo: string; camada: string; modulo: string; status: string; tag: string }
export const SEM_FILTROS: Filtros = { busca: '', tipo: '', camada: '', modulo: '', status: '', tag: '' }

export const rotuloDoStatus: Record<Status, string> = { aprovado: 'Aprovado', falhou: 'Falhou', pulado: 'Pulado', 'nao-executado': 'Não executado' }

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export interface ResultadoDoFiltro {
  // Funcionalidade -> índices dos cenários que passam no filtro. Ausente = não aparece.
  features: Map<string, Set<number>>
  arquivosSemFeature: string[]
}

export function aplicarFiltros(doc: DocumentacaoDeTestes, filtros: Filtros): ResultadoDoFiltro {
  const arquivoDe = new Map(doc.arquivos.map((a) => [a.caminho, a]))
  const busca = semAcento(filtros.busca.trim())
  const features = new Map<string, Set<number>>()
  for (const f of doc.features) {
    if (filtros.tipo && f.tipo !== filtros.tipo) continue
    if (filtros.camada && f.camada !== filtros.camada) continue
    if (filtros.modulo && `${f.grupo}/${f.modulo}` !== filtros.modulo) continue
    // Busca global: casa com o cabeçalho da funcionalidade (e então mostra todos os cenários) ou com o texto de cada cenário.
    const cabecalho = semAcento([f.id, f.titulo, f.objetivo, f.historia.quero, ...f.steps].join(' '))
    const visiveis = new Set<number>()
    f.cenarios.forEach((c, i) => {
      if (filtros.status && c.status !== filtros.status) return
      if (filtros.tag && ![...f.tags, ...c.tags].includes(filtros.tag)) return
      const texto = semAcento([c.id, c.titulo, c.porque, ...c.passos.map((p) => p.texto), ...c.provas.map((p) => `${p.arquivo} ${p.caso}`)].join(' '))
      if (!busca || cabecalho.includes(busca) || texto.includes(busca)) visiveis.add(i)
    })
    if (visiveis.size) features.set(f.caminho, visiveis)
  }
  const sobre = Boolean(filtros.status || filtros.tag || filtros.tipo || filtros.camada || filtros.modulo)
  const arquivosSemFeature = sobre ? [] : doc.comparacao.testesSemFeature.filter((c) => !busca || semAcento(c + ' ' + (arquivoDe.get(c)?.casos.map((k) => k.nome).join(' ') ?? '')).includes(busca))
  return { features, arquivosSemFeature }
}

// Poda a árvore do backend: só ficam os nós que têm alguma funcionalidade visível.
export function podarArvore(nos: No[], visiveis: Map<string, Set<number>>): No[] {
  const resultado: No[] = []
  for (const no of nos) {
    if (no.nivel === 'feature') {
      const cenarios = visiveis.get(no.id)
      if (!cenarios) continue
      resultado.push({ ...no, filhos: no.filhos.filter((_, i) => cenarios.has(i)) })
    } else {
      const filhos = podarArvore(no.filhos, visiveis)
      if (filhos.length) resultado.push({ ...no, filhos })
    }
  }
  return resultado
}

// Valores disponíveis nos filtros (lista de módulos acompanha tipo e camada já escolhidos).
export function opcoesDosFiltros(doc: DocumentacaoDeTestes, filtros: Filtros) {
  const ordenar = (s: Iterable<string>) => [...new Set(s)].sort((a, b) => a.localeCompare(b, 'pt'))
  const base = doc.features.filter((f) => (!filtros.tipo || f.tipo === filtros.tipo) && (!filtros.camada || f.camada === filtros.camada))
  return {
    tipos: ordenar(doc.features.map((f) => f.tipo)),
    camadas: ordenar(doc.features.filter((f) => !filtros.tipo || f.tipo === filtros.tipo).map((f) => f.camada)),
    modulos: ordenar(base.map((f) => `${f.grupo}/${f.modulo}`)),
    tags: ordenar(doc.features.flatMap((f) => [...f.tags, ...f.cenarios.flatMap((c) => c.tags)]).filter((t) => !/^@(FEAT|CT)-/i.test(t))),
  }
}

export const contarCenarios = (visiveis: Map<string, Set<number>>) => [...visiveis.values()].reduce((n, s) => n + s.size, 0)
