import { createHash, randomUUID } from 'node:crypto'
import type { DestinoDoSalvamento, PortfolioUsuario } from '../../compartilhado/contratos.js'
import type { ComponenteDoSite, PortfolioDocument } from '../../compartilhado/tipos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { criarPortfolioInicial } from '../../compartilhado/banco/repositorio-plataforma.js'
import { criarPortfolioInicialEmBranco } from '../modelos-e-exemplos/semente-portfolio.js'
import modeloStudio from '../modelos-e-exemplos/modelo-studio.json' with { type: 'json' }
import { criarFluxosPrumoG3, criarIdentidadePrumoG3 } from '../modelos-e-exemplos/assistente-prumo-g3.js'
import { publicarAssistente } from '../assistente-do-site/servico-assistente.js'
import { textoEstavel } from './resumo-de-site.js'
import { sanitizarEstadoVisual } from './sanitizar-estado-visual.js'
import { normalizarEndereco, problemaDoEndereco } from './endereco-publico.js'
import type { ServicoAssinaturas } from '../../plataforma/assinaturas/servico-assinaturas.js'

// Duas barreiras: ao salvar (nada sujo entra) e ao ler (limpa também o que foi salvo antes
// do filtro existir). A cópia evita alterar o objeto guardado no repositório.
function comEstadoVisualSeguro<T extends { conteudo: PortfolioDocument }>(portfolio: T): T {
  return {
    ...portfolio,
    conteudo: {
      ...portfolio.conteudo,
      prototypeState: sanitizarEstadoVisual(portfolio.conteudo.prototypeState),
    },
  }
}

// Compara dois conteúdos sem depender da ordem das chaves (o PostgreSQL pode reordená-las).
// A dona recebe o rascunho e a informação de que ele já está (ou não) no ar; a versão publicada
// em si não precisa ir junto.
function paraADona(portfolio: PortfolioUsuario) {
  const { conteudoPublicado, ...resto } = comEstadoVisualSeguro(portfolio)
  const alteracoesNaoPublicadas = !conteudoPublicado || textoEstavel(resto.conteudo) !== textoEstavel(conteudoPublicado)
  return { ...resto, alteracoesNaoPublicadas }
}

export class ErroPortfolioUsuario extends Error {
  constructor(public readonly codigo: string, mensagem = codigo) {
    super(mensagem)
  }
}

// Elementos dentro de elementos: só estes tipos aceitam filhos, e os limites evitam páginas gigantes.
// Os mesmos números existem no editor (frontend/sites-gerados/documento-do-site/modelo-site.ts); mudar um exige mudar o outro.
const TIPOS_QUE_ACEITAM_FILHOS = ['cartao', 'container', 'colunas', 'grade']
export const LIMITE_DE_NIVEIS_DE_ELEMENTOS = 3
export const LIMITE_DE_FILHOS_POR_ELEMENTO = 50
export const LIMITE_DE_ELEMENTOS_POR_PAGINA = 300

// Devolve a mensagem do primeiro problema encontrado nos elementos aninhados, ou null se está tudo certo.
// Nível 1 = elemento da seção; nível 2 = filho; nível 3 = neto.
export function problemaNosElementosAninhados(website: PortfolioDocument['website']): string | null {
  for (const pagina of website?.paginas ?? []) {
    let totalNaPagina = 0
    const onde = (secaoTitulo: string) => `Página "${pagina.titulo}", seção "${secaoTitulo}"`

    const conferir = (lista: ComponenteDoSite[], nivel: number, secaoTitulo: string): string | null => {
      for (const elemento of lista) {
        totalNaPagina += 1
        const filhos = elemento.filhos ?? []
        if (filhos.length === 0) continue
        if (!TIPOS_QUE_ACEITAM_FILHOS.includes(elemento.tipo)) {
          return `${onde(secaoTitulo)}: o elemento do tipo "${elemento.tipo}" não aceita elementos dentro. Só cartao, container, colunas e grade têm "filhos".`
        }
        if (nivel >= LIMITE_DE_NIVEIS_DE_ELEMENTOS) {
          return `${onde(secaoTitulo)}: elementos aninhados demais. O máximo é ${LIMITE_DE_NIVEIS_DE_ELEMENTOS} níveis (elemento da seção, filho e neto).`
        }
        if (filhos.length > LIMITE_DE_FILHOS_POR_ELEMENTO) {
          return `${onde(secaoTitulo)}: um elemento pode ter no máximo ${LIMITE_DE_FILHOS_POR_ELEMENTO} filhos.`
        }
        const problema = conferir(filhos, nivel + 1, secaoTitulo)
        if (problema) return problema
      }
      return null
    }

    for (const secao of pagina.secoes) {
      const problema = conferir(secao.componentes, 1, secao.titulo)
      if (problema) return problema
    }
    if (totalNaPagina > LIMITE_DE_ELEMENTOS_POR_PAGINA) {
      return `Página "${pagina.titulo}": no máximo ${LIMITE_DE_ELEMENTOS_POR_PAGINA} elementos por página (contando os que estão dentro de outros).`
    }
  }
  return null
}

export const LIMITE_DE_SITES_POR_CONTA = 5

const TIPOS_DE_SITE = ['portfolio', 'produto', 'cardapio', 'loja', 'software', 'apresentacao', 'projeto', 'servicos', 'institucional', 'branco']

export interface ExemploDeSite {
  endereco: string
  titulo: string
  tipo: string | null
  destaque: boolean
  // Identifica o dono sem expor o id da conta: a galeria mostra um cartão por site, então este campo só identifica quem publicou.
  dono: string
  atualizadoEm: string
}

// O título do exemplo é o nome que a dona deu ao próprio site, não o nome do cadastro.
// Textos que a própria plataforma gera passam como estão; qualquer outro é justificativa de administradora.
const motivoParaADona = (motivo: string) =>
  motivo === 'Período gratuito ou assinatura vencidos' || motivo.startsWith('Conta ') ? motivo : 'Suspenso pela administração'

function dadosDoEditor(estadoDoEditor?: string): { nome?: string; tipo?: string } {
  if (!estadoDoEditor) return {}
  try {
    const estado = JSON.parse(estadoDoEditor)
    return {
      nome: typeof estado?.identity?.name === 'string' ? estado.identity.name : undefined,
      tipo: typeof estado?.tipo === 'string' ? estado.tipo : undefined,
    }
  } catch {
    return {}
  }
}

export class PortfolioUsuarioService {
  // Com `assinaturas`, publicar exige autorização (assinatura ou cortesia). Sem ele, não há esse controle
  // (usado pelo assistente, que só atualiza sites já publicados, e por ambientes de teste).
  constructor(
    private readonly repositorio: RepositorioPlataforma,
    private readonly assinaturas?: ServicoAssinaturas,
  ) {}

  async definirEmExemplos(usuarioId: string, mostrar: boolean, endereco?: string) {
    try {
      await this.repositorio.definirEmExemplos(usuarioId, mostrar, endereco)
    } catch (error: any) {
      if (error.message === 'PORTFOLIO_NAO_ENCONTRADO') {
        throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
      }
      throw error
    }
    return { mostrar }
  }

  async listarExemplos(): Promise<ExemploDeSite[]> {
    // Todo site publicado entra na galeria, a menos que o dono tenha desmarcado "Em exemplos".
    let linhas = await this.repositorio.listarExemplos()
    if (this.assinaturas) {
      // Site suspenso (trial vencido ou suspensão manual) também sai da galeria.
      // As contas são conferidas todas ao mesmo tempo, uma vez por dono, em vez de uma depois da outra.
      const donos = [...new Set(linhas.map((linha) => linha.usuarioId))]
      const [sitesSuspensos, suspensoPorUsuario] = await Promise.all([
        this.assinaturas.enderecosDeSitesSuspensos(),
        Promise.all(donos.map(async (dono) => [dono, await this.assinaturas!.siteSuspenso(dono)] as const)).then((pares) => new Map(pares)),
      ])
      linhas = linhas.filter((linha) => !sitesSuspensos.has(linha.endereco) && !suspensoPorUsuario.get(linha.usuarioId))
    }
    return linhas.map((linha) => {
      const { nome, tipo } = dadosDoEditor(linha.estadoDoEditor)
      const nomeDoSite = linha.nomeDoSite?.trim() || nome?.trim()
      const tipoDoSite = linha.tipoDoSite || tipo
      const titulo = (nomeDoSite || linha.nomeDoPerfil?.trim() || 'Site sem nome').slice(0, 80)
      return {
        endereco: linha.endereco,
        titulo,
        // Sem documento de site, quem tem perfil é o portfólio no formato original (o da Ana): vira "Portfólio".
        tipo: tipoDoSite && TIPOS_DE_SITE.includes(tipoDoSite) ? tipoDoSite : linha.nomeDoPerfil?.trim() ? 'portfolio' : null,
        destaque: linha.ehAdministradora,
        dono: createHash('sha256').update(linha.usuarioId).digest('hex').slice(0, 12),
        atualizadoEm: linha.atualizadoEm,
      }
    })
  }

  async buscarMetadadosPublicados(endereco: string) {
    const portfolio = await this.repositorio.buscarMetadadosPortfolioPublicado(endereco)
    if (!portfolio) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    if (this.assinaturas && await this.assinaturas.siteDoPortfolioSuspenso(portfolio)) throw new ErroPortfolioUsuario('SITE_SUSPENSO')
    return portfolio
  }

  async buscarPublicado(endereco: string) {
    // O repositório já devolve a versão publicada no lugar do rascunho.
    const portfolio = await this.repositorio.buscarPortfolioPublicado(endereco)
    if (!portfolio) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    // Portaria conferida a cada visita pela data: trial vencido ou suspensão manual derrubam o acesso
    // público (página, API, assistente e contato), sem apagar conteúdo nem endereço.
    if (this.assinaturas && (await this.assinaturas.siteDoPortfolioSuspenso(portfolio))) {
      throw new ErroPortfolioUsuario('SITE_SUSPENSO')
    }
    return comEstadoVisualSeguro(portfolio)
  }

  // Sem endereço, vale o site principal (o mais antigo) da conta.
  async buscarProprio(usuarioId: string, endereco?: string) {
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId, endereco)
    if (!portfolio) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    return { ...paraADona(portfolio), enderecosAnteriores: await this.repositorio.listarAliases(portfolio.id) }
  }

  // Consulta de disponibilidade do endereço público: normaliza, valida e confere sites e aliases.
  async consultarEndereco(usuarioId: string, desejado: string, enderecoAtual?: string) {
    const endereco = normalizarEndereco(desejado)
    const problema = problemaDoEndereco(endereco)
    if (problema) return { endereco, disponivel: false, problema }
    const atual = await this.repositorio.buscarPortfolioPorUsuario(usuarioId, enderecoAtual)
    if (atual?.endereco === endereco) return { endereco, disponivel: true, problema: null }
    const disponivel = await this.repositorio.enderecoDisponivel(endereco, atual?.id)
    return { endereco, disponivel, problema: disponivel ? null : 'Este endereço já está em uso. Escolha outro.' }
  }

  // Personaliza o endereço público. O id interno do site não muda; o endereço antigo vira alias do
  // mesmo dono e continua funcionando. Site já publicado exige confirmação explícita da troca.
  async alterarEndereco(usuarioId: string, novoEndereco: string, confirmacao: boolean, enderecoAtual?: string) {
    const endereco = normalizarEndereco(novoEndereco)
    const problema = problemaDoEndereco(endereco)
    if (problema) throw new ErroPortfolioUsuario('ENDERECO_INVALIDO', problema)
    const atual = await this.repositorio.buscarPortfolioPorUsuario(usuarioId, enderecoAtual)
    if (!atual) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    if (atual.publicado && !confirmacao) {
      throw new ErroPortfolioUsuario('CONFIRMACAO_NECESSARIA', 'O site já está publicado. Confirme a troca de endereço para continuar.')
    }
    try {
      const salvo = await this.repositorio.renomearEndereco(usuarioId, enderecoAtual, endereco)
      return { ...paraADona(salvo), enderecosAnteriores: await this.repositorio.listarAliases(salvo.id) }
    } catch (erro: any) {
      if (erro.message === 'ENDERECO_EM_USO') throw new ErroPortfolioUsuario('ENDERECO_EM_USO', 'Este endereço já está em uso. Escolha outro.')
      throw erro
    }
  }

  // Resumo de cada site da conta para o seletor "Meus sites": sem o conteúdo completo.
  async listarDaConta(usuarioId: string) {
    const portfolios = await this.repositorio.listarResumosDoUsuario(usuarioId)
    const motivos = await this.assinaturas?.motivosDaSuspensaoDosSites(usuarioId,portfolios.filter(p=>p.publicado).map(p=>p.id))
    return portfolios.map(({id,...site})=>{const motivo=motivos?.get(id);return {...site,suspenso:Boolean(motivo),motivoDaSuspensao:motivo?motivoParaADona(motivo):undefined}})
  }

  // Todo site novo nasce em branco e como rascunho; o dono escolhe o tipo e o nome no editor.
  async criarSite(usuarioId: string, studio = false) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario) throw new ErroPortfolioUsuario('SITE_NAO_PERMITIDO')
    if (studio && usuario.papel !== 'administradora') throw new ErroPortfolioUsuario('SITE_NAO_PERMITIDO')
    const conteudo = criarPortfolioInicialEmBranco()
    if (studio) {
      conteudo.website = structuredClone(modeloStudio) as PortfolioDocument['website']
      const identidade = criarIdentidadePrumoG3()
      conteudo.assistant = { ...conteudo.assistant, greeting: identidade.welcomeMessage, suggestions: identidade.suggestions, identity: identidade, contexts: [], flows: criarFluxosPrumoG3(), testCases: [], enabled: true, usePortfolioKnowledge: false }
      conteudo.assistant.published = publicarAssistente(conteudo)
    }
    const portfolio = criarPortfolioInicial(usuarioId, `${studio ? 'prumo-g3-studio' : 'site'}-${randomUUID().slice(0, 8)}`, conteudo)
    // A administradora cria sites livremente, sem o limite das contas comuns.
    const limite = usuario.papel === 'administradora' ? Number.POSITIVE_INFINITY : LIMITE_DE_SITES_POR_CONTA
    try {
      // O repositório confere o limite e cria na mesma operação, para pedidos simultâneos não o ultrapassarem.
      await this.repositorio.criarPortfolio(portfolio, limite)
    } catch (erro: any) {
      if (erro.message === 'LIMITE_DE_SITES') throw new ErroPortfolioUsuario('LIMITE_DE_SITES')
      throw erro
    }
    return paraADona(portfolio)
  }

  // A conta sempre fica com pelo menos um site, e o site da administradora nunca é apagado.
  async excluirSite(usuarioId: string, endereco: string) {
    const atuais = await this.repositorio.listarPortfoliosDoUsuario(usuarioId)
    if (!atuais.some((item) => item.endereco === endereco)) throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
    if (atuais.length <= 1) throw new ErroPortfolioUsuario('ULTIMO_SITE')
    await this.repositorio.excluirPortfolio(usuarioId, endereco)
  }

  // publicar=false grava só o rascunho; publicar=true também atualiza a versão que o visitante vê.
  async salvar(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    publicar: boolean,
    endereco?: string,
  ) {
    if (!publicar) return this.gravar(usuarioId, revisaoEsperada, conteudo, 'rascunho', endereco)

    // A agenda persistente atual é identificada pelo site, não pelo componente.
    // Não aceitar uma publicação que torne todas as reservas indisponíveis.
    const agendas = conteudo.website?.paginas.flatMap(p => p.secoes)
      .filter(s => s.visivel !== false)
      .flatMap(s => s.componentes)
      .filter(c => c.tipo === 'formulario' && c.agendamento?.demonstrativo === false) ?? []
    if (agendas.length > 1) {
      throw new ErroPortfolioUsuario('ELEMENTOS_INVALIDOS', 'O site aceita somente uma agenda integrada visível. Desative ou oculte as outras agendas antes de publicar. O rascunho pode ser salvo normalmente.')
    }

    // Rascunhos nunca são bloqueados; só a publicação precisa de autorização, conferida aqui no servidor.
    // autorizacaoParaPublicar também inaugura o período gratuito na primeira publicação da conta.
    let limiteDePublicados: number | undefined
    if (this.assinaturas) {
      // Conta suspensa pela administração não "publica com sucesso" para depois continuar fora do ar: a pessoa é avisada.
      if (await this.assinaturas.contaSuspensa(usuarioId)) throw new ErroPortfolioUsuario('CONTA_SUSPENSA')
      const autorizacao = await this.assinaturas.autorizacaoParaPublicar(usuarioId)
      if (autorizacao.limiteDeSitesPublicados === 0) throw new ErroPortfolioUsuario('ASSINATURA_NECESSARIA')
      const recursos = await this.assinaturas.recursosParaPublicar(usuarioId, autorizacao.origem)
      const bloquear = (recurso: string): never => { throw new ErroPortfolioUsuario('RECURSO_NAO_INCLUSO', 'Seu plano não inclui publicação de '+recurso+'. Salve o rascunho ou solicite a liberação ao Comercial.') }
      if (!recursos.efeitos && conteudo.website?.aparencia.fragmentos?.ativo) bloquear('partículas')
      const conferir = (elementos: ComponenteDoSite[]): void => {
        for (const elemento of elementos) {
          if (elemento.tipo === 'cardapio' && !recursos.cardapio) throw new ErroPortfolioUsuario('RECURSO_NAO_INCLUSO', 'Seu plano não inclui publicação de cardápio. Salve o rascunho ou solicite a liberação ao Comercial.')
          if (elemento.tipo === 'whatsapp' && !recursos.whatsapp) throw new ErroPortfolioUsuario('RECURSO_NAO_INCLUSO', 'Seu plano não inclui publicação do componente WhatsApp. Salve o rascunho ou solicite a liberação ao Comercial.')
          if (elemento.tipo === 'missoes' && !recursos.gamificacao) bloquear('gamificação')
          if (elemento.tipo === 'cena-3d' && !recursos.cena3d) bloquear('cenas 3D')
          if (!recursos.efeitos && (elemento.tipo === 'fluxo' || elemento.tipo === 'marca-animada' || elemento.estilo?.fragmentos?.ativo)) bloquear('efeitos avançados')
          conferir(elemento.filhos ?? [])
        }
      }
      for (const pagina of conteudo.website?.paginas ?? []) for (const secao of pagina.secoes) { if (!recursos.efeitos && secao.estilo?.fragmentos?.ativo) bloquear('partículas'); conferir(secao.componentes) }
      limiteDePublicados = autorizacao.limiteDeSitesPublicados ?? undefined
    }
    return this.gravar(usuarioId, revisaoEsperada, conteudo, 'publicar', endereco, limiteDePublicados)
  }

  // Tira o site do ar. O rascunho continua intacto e a mesma URL volta ao publicar de novo.
  async despublicar(usuarioId: string, revisaoEsperada: number, endereco?: string) {
    const atual = await this.buscarProprio(usuarioId, endereco)
    return this.gravar(usuarioId, revisaoEsperada, atual.conteudo, 'despublicar', endereco)
  }

  // Publicar o assistente leva só a parte do assistente para a versão pública do site.
  async salvarAssistentePublicado(usuarioId: string, revisaoEsperada: number, conteudo: PortfolioDocument, endereco?: string) {
    return this.gravar(usuarioId, revisaoEsperada, conteudo, 'assistente', endereco)
  }

  private async gravar(
    usuarioId: string,
    revisaoEsperada: number,
    conteudo: PortfolioDocument,
    destino: DestinoDoSalvamento,
    endereco?: string,
    limiteDePublicados?: number,
  ) {
    const problema = problemaNosElementosAninhados(conteudo.website)
    if (problema) throw new ErroPortfolioUsuario('ELEMENTOS_INVALIDOS', problema)
    try {
      const salvo = await this.repositorio.salvarPortfolio(
        usuarioId,
        revisaoEsperada,
        { ...conteudo, prototypeState: sanitizarEstadoVisual(conteudo.prototypeState) },
        destino,
        endereco,
        limiteDePublicados,
      )
      return paraADona(salvo)
    } catch (error: any) {
      if (error.message === 'CONFLITO_REVISAO') {
        throw new ErroPortfolioUsuario('CONFLITO_REVISAO')
      }
      if (error.message === 'LIMITE_DE_PUBLICACAO') {
        throw new ErroPortfolioUsuario('LIMITE_DE_PUBLICACAO')
      }
      if (error.message === 'PORTFOLIO_NAO_ENCONTRADO') {
        throw new ErroPortfolioUsuario('PORTFOLIO_NAO_ENCONTRADO')
      }
      throw error
    }
  }
}
