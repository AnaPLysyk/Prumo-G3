import { acoesDoComponente, rotulosDeEvento, tipoDaAcao, linkWhatsappDoSite, type AcaoMonitorada, type ComponenteMonitorado } from './contrato-monitoramento.js'
import { csvDosContatos, csvDosPedidos } from './desempenho-exportacao.js'
import { periodoSite, type ConsultaPeriodo } from './desempenho-periodo.js'
import { calcularEncaminhamento, type ItemEncaminhado } from './desempenho-pedido.js'
import type { ComponenteDoSite } from '../../compartilhado/tipos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import type { ServicoAssinaturas } from '../../plataforma/assinaturas/servico-assinaturas.js'
import { ErroPortfolioUsuario, PortfolioUsuarioService } from '../publicacao/servico-usuario.js'
import type { EventoSite, TipoEventoSite } from './desempenho-tipos.js'

export type EntradaEventoSite = {
  id: string
  visita: string
  tipo: TipoEventoSite
  pagina: string
  origem: string
  componente?: string
  itens?: ItemEncaminhado[]
  entrega?: 'entrega' | 'retirada'
  bairroEntregaId?: string
  whatsappId?: string
  duracaoMs?: number
  acao?: AcaoMonitorada
}

export type ConsultaDesempenho = ConsultaPeriodo & { endereco?: string }

export class ErroDesempenho extends Error {
  constructor(public readonly codigo: string, mensagem: string) {
    super(mensagem)
  }
}

const canalWhatsapp = (componente: ComponenteDoSite) =>
  Boolean(componente.whatsapp?.ativo && /^55[1-9]\d{9,10}$/.test(componente.whatsapp.numero.replace(/\D/g, '')))

const componenteDeClique = (componente: ComponenteDoSite, linkPadrao: string) =>
  acoesDoComponente(componente, linkPadrao).some((acao) => tipoDaAcao(acao) === 'interacao')

function componentes(lista: ComponenteDoSite[], colecoes: { id: string; itens: string[] }[] = []): ComponenteDoSite[] {
  return lista.filter((componente) => !componente.exemplo).flatMap((componente) => {
    const colecao = colecoes.find((item) => item.id === componente.colecaoId)
    return [
      colecao ? { ...componente, itens: colecao.itens } : componente,
      ...componentes(componente.filhos ?? [], colecoes),
    ]
  })
}

/** Regras de telemetria e de acesso aos indicadores; o controller só adapta HTTP. */
export class ServicoDesempenho {
  private readonly sites: PortfolioUsuarioService

  constructor(private readonly repositorio: RepositorioPlataforma, assinaturas?: ServicoAssinaturas) {
    this.sites = new PortfolioUsuarioService(repositorio, assinaturas)
  }

  async registrarEvento(endereco: string, entrada: EntradaEventoSite, agora = new Date()): Promise<'registrado' | 'ignorado'> {
    let portfolio
    try {
      portfolio = await this.sites.buscarPublicado(endereco)
    } catch (erro) {
      if (erro instanceof ErroPortfolioUsuario) throw new ErroDesempenho('SITE_INDISPONIVEL', 'Site indisponível.')
      throw erro
    }
    const website = portfolio.conteudo.website
    const pagina = website?.paginas.find((item) => item.id === entrada.pagina && item.visivel !== false)
    if (!pagina) throw new ErroDesempenho('PAGINA_INVALIDA', 'Página inválida.')
    const componentesDaPagina = pagina.secoes
      .filter((secao) => secao.visivel)
      .flatMap((secao) => componentes(secao.componentes, website?.colecoes))
    const linkPadrao = linkWhatsappDoSite(website?.whatsapp)
    let rotulo = pagina.titulo || 'Página'
    let detalhe: EventoSite['detalhe']
    let canalId: string | undefined
    let acao: AcaoMonitorada | undefined
    let componenteId: string | undefined

    const exigeTempo = entrada.tipo === 'permanencia' || (entrada.tipo === 'observacao' && entrada.acao === 'video_tempo')
    if (exigeTempo !== Boolean(entrada.duracaoMs)) throw new ErroDesempenho('TEMPO_INVALIDO', 'Tempo invalido.')

    if (entrada.tipo === 'interacao' || entrada.tipo === 'observacao') {
      const componente = componentesDaPagina.find((item) => item.id === entrada.componente)
      if (!componente) throw new ErroDesempenho('COMPONENTE_INVALIDO', 'Componente invalido.')
      acao = entrada.acao ?? (entrada.tipo === 'interacao' ? 'clique' : undefined)
      if (!acao || tipoDaAcao(acao) !== entrada.tipo || !acoesDoComponente(componente, linkPadrao).includes(acao)) {
        // Clientes antigos podiam enviar clique de qualquer elemento; o evento continua descartado sem erro.
        if (!entrada.acao && entrada.tipo === 'interacao') return 'ignorado'
        throw new ErroDesempenho('ACAO_INVALIDA', 'Acao nao suportada pelo componente publicado.')
      }
      componenteId = componente.id
      rotulo = acao === 'clique'
        ? componente.titulo || componente.tipo
        : (componente.titulo || componente.tipo) + ' - ' + rotulosDeEvento[acao]
    } else if (entrada.acao && !(entrada.tipo === 'whatsapp' && entrada.acao === 'whatsapp_link')) {
      throw new ErroDesempenho('ACAO_INVALIDA', 'Acao invalida.')
    }

    if (entrada.tipo === 'whatsapp') {
      const canal = componentesDaPagina.find((componente) =>
        componente.id === entrada.whatsappId &&
        (entrada.acao === 'whatsapp_link'
          ? acoesDoComponente(componente, linkPadrao).includes('whatsapp_link')
          : canalWhatsapp(componente)))
      if (!canal) throw new ErroDesempenho('CANAL_INVALIDO', 'Canal WhatsApp invalido.')
      canalId = canal.id
      if (entrada.acao === 'whatsapp_link') {
        acao = entrada.acao
        componenteId = canal.id
      }
      rotulo = 'WhatsApp aberto'
    }

    if (entrada.tipo === 'pedido') {
      const cardapios = componentesDaPagina.filter((componente) => componente.cardapio && (!entrada.componente || componente.id === entrada.componente))
      const canais = componentesDaPagina.filter((componente) => componente.whatsapp?.ativo && componente.whatsapp.incluirPedido && (!entrada.whatsappId || componente.id === entrada.whatsappId))
      if (cardapios.length === 1 && canais.length === 1) {
        detalhe = calcularEncaminhamento(cardapios[0].cardapio!, canais[0].whatsapp!, {
          itens: entrada.itens ?? [],
          entrega: entrada.entrega,
          bairroEntregaId: entrada.bairroEntregaId,
        }) ?? undefined
      }
      if (!detalhe) throw new ErroDesempenho('PEDIDO_INVALIDO', 'Pedido invalido ou ambiguo.')
      canalId = canais[0].id
      rotulo = 'Pedido encaminhado'
    }

    await this.repositorio.registrarEventoSite({
      id: entrada.id,
      portfolioId: portfolio.id,
      visita: entrada.visita,
      tipo: entrada.tipo,
      rotulo: rotulo.slice(0, 160),
      origem: entrada.origem,
      criadoEm: agora.toISOString(),
      detalhe,
      canalId,
      duracaoMs: entrada.duracaoMs,
      componenteId,
      paginaId: componenteId ? pagina.id : undefined,
      acao,
    })
    return 'registrado'
  }

  async consultarProprio(usuarioId: string, consulta: ConsultaDesempenho) {
    const intervalo = periodoSite(consulta)
    if (!intervalo || !consulta.endereco) throw new ErroDesempenho('FILTRO_INVALIDO', 'Selecione site e período válidos.')
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId, consulta.endereco)
    if (!portfolio) throw new ErroDesempenho('SITE_NAO_ENCONTRADO', 'Site não encontrado.')
    const documento = portfolio.publicado ? portfolio.conteudoPublicado?.website : undefined
    const paginas = documento?.paginas
      .filter((pagina) => pagina.visivel !== false)
      .map((pagina) => pagina.secoes.filter((secao) => secao.visivel).flatMap((secao) => componentes(secao.componentes, documento.colecoes))) ?? []
    const todosOsComponentes = paginas.flat()
    const resumo = await this.repositorio.resumoEventoSite([portfolio.id], intervalo, true)
    const linkPadrao = linkWhatsappDoSite(documento?.whatsapp)
    const monitorados: ComponenteMonitorado[] = documento?.paginas
      .filter((pagina) => pagina.visivel !== false)
      .flatMap((pagina) => pagina.secoes
        .filter((secao) => secao.visivel)
        .flatMap((secao) => componentes(secao.componentes, documento.colecoes))
        .map((componente) => ({
          paginaId: pagina.id,
          paginaNome: pagina.titulo || pagina.slug || pagina.id,
          id: componente.id,
          nome: componente.titulo || componente.tipo,
          tipo: componente.tipo,
          acoes: acoesDoComponente(componente, linkPadrao),
        }))
        .filter((componente) => componente.acoes.length)) ?? []
    const chaves = new Set(monitorados.flatMap((componente) => componente.acoes.map((acao) => JSON.stringify([componente.paginaId, componente.id, acao]))))
    return {
      ...resumo,
      medicoes: resumo.medicoes.filter((medicao) => chaves.has(JSON.stringify([medicao.paginaId, medicao.componenteId, medicao.acao]))),
      monitorados,
      publicado: portfolio.publicado,
      tipo: documento?.tipo ?? portfolio.conteudo.website?.tipo ?? '',
      temWhatsapp: todosOsComponentes.some(canalWhatsapp) || monitorados.some((componente) => componente.acoes.includes('whatsapp_link')),
      temPedidos: paginas.some((lista) => lista.some((componente) => componente.cardapio) && lista.some((componente) => canalWhatsapp(componente) && componente.whatsapp?.incluirPedido)),
      temInteracoes: todosOsComponentes.some((componente) => componenteDeClique(componente, linkPadrao)),
    }
  }

  async exportarPedidos(usuarioId: string, consulta: ConsultaDesempenho) {
    const { resumo } = await this.resumoParaExportacao(usuarioId, consulta)
    if (resumo.registros.length > 10000) throw new ErroDesempenho('EXPORTACAO_GRANDE', 'Reduza o periodo para exportar ate 10 mil registros.')
    return csvDosPedidos(resumo.registros)
  }

  async exportarContatos(usuarioId: string, consulta: ConsultaDesempenho) {
    const { resumo, endereco } = await this.resumoParaExportacao(usuarioId, consulta)
    if (resumo.contatos.length > 10000) throw new ErroDesempenho('EXPORTACAO_GRANDE', 'Reduza o periodo para exportar ate 10 mil registros.')
    return csvDosContatos(endereco, resumo.contatos)
  }

  private async resumoParaExportacao(usuarioId: string, consulta: ConsultaDesempenho) {
    const intervalo = periodoSite(consulta)
    if (!intervalo || !consulta.endereco) throw new ErroDesempenho('FILTRO_INVALIDO', 'Selecione site e periodo validos.')
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId, consulta.endereco)
    if (!portfolio) throw new ErroDesempenho('SITE_NAO_ENCONTRADO', 'Site nao encontrado.')
    const resumo = await this.repositorio.resumoEventoSite([portfolio.id], intervalo, true, 10001)
    return { resumo, endereco: portfolio.endereco }
  }

  async consultarAdministracao(consulta: ConsultaDesempenho) {
    const intervalo = periodoSite(consulta)
    if (!intervalo) throw new ErroDesempenho('FILTRO_INVALIDO', 'Período inválido.')
    const sites = await this.repositorio.listarSitesAdministrativos()
    const selecionados = consulta.endereco ? sites.filter((site) => site.endereco === consulta.endereco) : sites
    return {
      ...await this.repositorio.resumoEventoSite(selecionados.map((site) => site.id), intervalo, false),
      sites: sites.map((site) => ({ endereco: site.endereco, nome: site.nome, tipo: site.tipo, publicado: site.publicado })),
      totalSites: sites.length,
      publicados: sites.filter((site) => site.publicado).length,
    }
  }
}
