import { buscarMeuPortfolio, salvarMeuPortfolio } from '../../autenticacao/sessao'
import { familiaDaFonte } from '../../../sites-gerados/documento-do-site/modelo-site'
import { MODULOS_DO_PROTOTIPO, type ModuloDoPrototipo, type TemaDoPrototipo } from '../../../sites-gerados/componentes/incorporar/configuracao-do-prototipo'

// Áreas de gestão do negócio. Cada uma é uma aba do Desempenho e só existe quando o módulo correspondente está ligado
// em Conteúdo (Protótipo incorporado) — o que o dono liga ou desliga lá é o que aparece aqui.
export interface AreaDeGestao { id: string; rotulo: string; modulo?: ModuloDoPrototipo; vista?: 'barber' }

export const AREAS_DE_GESTAO: readonly AreaDeGestao[] = [
  { id: 'overview', rotulo: 'Painel do negócio' },
  { id: 'agenda', rotulo: 'Agenda', modulo: 'agenda' },
  { id: 'instant', rotulo: 'Atendimento agora', modulo: 'instant' },
  { id: 'msgs', rotulo: 'Mensagens', modulo: 'whatsapp' },
  { id: 'equipe', rotulo: 'Profissionais', modulo: 'equipe' },
  { id: 'barber', rotulo: 'Visão do profissional', modulo: 'equipe', vista: 'barber' },
  { id: 'clientes', rotulo: 'Clientes' },
  { id: 'avaliacoes', rotulo: 'Avaliações', modulo: 'avaliacoes' },
  { id: 'fidelidade', rotulo: 'Fidelidade', modulo: 'fidelidade' },
  { id: 'promo', rotulo: 'Cupons', modulo: 'descontos' },
  { id: 'campanhas', rotulo: 'Campanhas', modulo: 'campanhas' },
  { id: 'avisos', rotulo: 'Comunicados', modulo: 'avisos' },
  { id: 'anuncio', rotulo: 'Anúncio', modulo: 'anuncio' },
  { id: 'config', rotulo: 'Configurações' },
  { id: 'audit', rotulo: 'Auditoria' },
]

const SIM = /^(sim|ativo|ligado|true|1)$/i

export function modulosLigados(itens: readonly string[] | undefined): Set<ModuloDoPrototipo> {
  const ligados = new Set<ModuloDoPrototipo>(MODULOS_DO_PROTOTIPO)
  for (const linha of itens ?? []) {
    const corte = linha.indexOf('|')
    if (corte < 0) continue
    const chave = linha.slice(0, corte).trim().toLowerCase()
    if (!chave.startsWith('modulo.')) continue
    const nome = chave.slice(7) as ModuloDoPrototipo
    if (!(MODULOS_DO_PROTOTIPO as readonly string[]).includes(nome)) continue
    if (SIM.test(linha.slice(corte + 1).trim())) ligados.add(nome)
    else ligados.delete(nome)
  }
  return ligados
}

export const areasDeGestao = (itens: readonly string[] | undefined) => {
  const ligados = modulosLigados(itens)
  return AREAS_DE_GESTAO.filter((area) => !area.modulo || ligados.has(area.modulo))
}

export interface AjustesDoSite { itens: string[]; tema: TemaDoPrototipo }

// Lê do rascunho do site os mesmos ajustes que o componente usa (Conteúdo, Desempenho e Aparência).
export async function lerAjustesDoSite(endereco: string): Promise<AjustesDoSite | null> {
  const portfolio = await buscarMeuPortfolio(endereco || undefined)
  const site = portfolio?.conteudo?.website as unknown as {
    aparencia?: { corDeDestaque?: string; corDeFundo?: string; corDoTexto?: string; fonteDosTitulos?: string }
    paginas?: Array<{ secoes?: Array<{ componentes?: Array<{ tipo?: string; itens?: string[] }> }> }>
  } | undefined
  if (!site) return null
  for (const pagina of site.paginas ?? []) {
    for (const secao of pagina.secoes ?? []) {
      for (const componente of secao.componentes ?? []) {
        if (componente.tipo !== 'incorporar') continue
        const a = site.aparencia ?? {}
        return {
          itens: componente.itens ?? [],
          tema: { destaque: a.corDeDestaque, fundo: a.corDeFundo, texto: a.corDoTexto, fonteTitulos: a.fonteDosTitulos && a.fonteDosTitulos !== 'gotica' ? familiaDaFonte(a.fonteDosTitulos) : undefined },
        }
      }
    }
  }
  return null
}

const trocarLinha = (itens: readonly string[], chave: string, valor: string) => {
  const novo = `${chave} | ${valor}`
  let achou = false
  const saida = itens.map((linha) => {
    const corte = linha.indexOf('|')
    if (corte >= 0 && linha.slice(0, corte).trim().toLowerCase() === chave) { achou = true; return novo }
    return linha
  })
  return achou ? saida : [...saida, novo]
}

export interface AjusteDoAnuncio { on: boolean; secs: number; clips: number[] }

// Anúncio de entrada: liga/desliga (módulo), duração e vídeos, gravados nas linhas do componente.
export const itensComAnuncio = (itens: readonly string[], ajuste: AjusteDoAnuncio) =>
  trocarLinha(trocarLinha(trocarLinha(itens, 'modulo.anuncio', ajuste.on ? 'sim' : 'nao'), 'anuncio.duracao', String(Math.round(ajuste.secs))), 'anuncio.videos', ajuste.clips.join(', '))

// Grava no rascunho do site (nunca publica): o dono publica quando quiser.
export async function gravarItensDoIncorporado(endereco: string, itens: string[]): Promise<void> {
  const portfolio = await buscarMeuPortfolio(endereco || undefined)
  const website = portfolio?.conteudo?.website as unknown as { paginas?: Array<{ secoes?: Array<{ componentes?: Array<{ tipo?: string; itens?: string[] }> }> }> } | undefined
  if (!portfolio || !website) throw new Error('Não encontrei o site para salvar.')
  let achou = false
  for (const pagina of website.paginas ?? []) for (const secao of pagina.secoes ?? []) for (const componente of secao.componentes ?? []) {
    if (!achou && componente.tipo === 'incorporar') { componente.itens = itens; achou = true }
  }
  if (!achou) throw new Error('O site não tem mais o componente do protótipo.')
  await salvarMeuPortfolio(portfolio, website as unknown as Parameters<typeof salvarMeuPortfolio>[1], false)
}
