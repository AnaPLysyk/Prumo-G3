import { todosOsComponentes, type ComponenteDoSite, type TipoDeComponente, type WebsiteDocument } from '../../../sites-gerados/documento-do-site/modelo-site'
import { CATEGORIAS_DE_COMPONENTES, ROTULO_COMPONENTE } from '../biblioteca/catalogo-de-componentes'
import { APELIDOS, correspondeBusca, normalizarBusca } from './busca-do-editor'

// Alvo dentro do site: a busca resolve "nome → lugar", e o editor sabe o que abrir com isso.
// É a mesma forma que uma geração por IA vai produzir depois (endereço + tipo de coisa).
export type CamadaAlvo = 'fundo' | 'particulas'
export interface DestinoDeBusca {
  paginaId: string
  secaoId?: string
  componenteId?: string
  produtoId?: string
  itemIndice?: number
  camada?: CamadaAlvo
}
export type GrupoDeBusca = 'pagina' | 'secao' | 'elemento' | 'camada'
export interface ResultadoDeBusca {
  chave: string
  grupo: GrupoDeBusca
  rotulo: string
  detalhe: string
  forca: number
  destino: DestinoDeBusca
}

const CATEGORIA_DO_TIPO: Partial<Record<TipoDeComponente, string>> = {}
for (const categoria of CATEGORIAS_DE_COMPONENTES) for (const tipo of categoria.tipos) CATEGORIA_DO_TIPO[tipo] = categoria.rotulo

const ORDEM: Record<GrupoDeBusca, number> = { pagina: 0, secao: 1, elemento: 2, camada: 3 }
const LIMITE_POR_GRUPO: Record<GrupoDeBusca, number> = { pagina: 6, secao: 10, elemento: 16, camada: 12 }

// As camadas não têm nome próprio: quem procura "fundo" ou "partículas" quer a camada,
// então os sinônimos dela entram na correspondência junto com o nome da seção.
const TERMOS_DA_CAMADA: Record<CamadaAlvo, string> = {
  fundo: 'fundo cor degradê background transparência sobreposição plano parede',
  particulas: 'partículas fragmentos confete decoração efeito pizza hambúrguer estrelas flutuantes',
}
const ROTULO_DA_CAMADA: Record<CamadaAlvo, string> = { fundo: 'Fundo', particulas: 'Partículas' }

// Título exato vale mais que título que começa igual, que vale mais que texto do corpo.
function forca(rotulo: string, consulta: string) {
  const c = normalizarBusca(consulta)
  const r = normalizarBusca(rotulo)
  if (!c) return 0
  if (r === c) return 5
  if (r.startsWith(c)) return 4
  if (r.includes(c)) return 3
  return c.split(/\s+/).filter(Boolean).every((parte) => r.includes(parte)) ? 2 : 1
}

function textoDoCardapio(c: ComponenteDoSite) {
  const menu = c.cardapio
  if (!menu) return ''
  const linhas = [
    ...(menu.categorias ?? []).map((item) => item.nome),
    ...(menu.produtos ?? []).flatMap((item) => [item.nome, item.descricao]),
    ...(menu.complementos ?? []).map((item) => item.nome),
  ]
  return linhas.filter(Boolean).join(' ')
}

function textoDoElemento(c: ComponenteDoSite) {
  return [
    c.titulo, c.texto, c.subtitulo ?? '', c.preco, c.itens?.join(' ') ?? '', textoDoCardapio(c),
    ROTULO_COMPONENTE[c.tipo], APELIDOS[c.tipo] ?? '', CATEGORIA_DO_TIPO[c.tipo] ?? '',
  ].filter(Boolean).join(' ')
}

function nomeDoElemento(c: ComponenteDoSite) {
  return c.titulo.trim() || c.texto.trim().slice(0, 60) || c.itens?.[0]?.slice(0, 60) || ROTULO_COMPONENTE[c.tipo]
}

// Busca em todas as páginas do site: páginas, seções, elementos (em qualquer nível) e camadas.
export function buscarNoSite(site: WebsiteDocument, consulta: string): ResultadoDeBusca[] {
  const termo = consulta.trim()
  if (normalizarBusca(termo).length < 2) return []
  const achados: ResultadoDeBusca[] = []
  const paginas = site.paginas ?? []

  for (const pagina of paginas) {
    const nome = pagina.titulo.trim() || 'Página'
    if (correspondeBusca(termo, nome, pagina.slug, 'página pagina')) {
      achados.push({
        chave: 'p:' + pagina.id, grupo: 'pagina', rotulo: nome,
        detalhe: 'Página · ' + pagina.secoes.length + ' seções',
        forca: forca(nome, termo), destino: { paginaId: pagina.id },
      })
    }
    for (const secao of pagina.secoes) {
      const nomeDaSecao = secao.titulo.trim() || 'Seção sem título'
      if (correspondeBusca(termo, nomeDaSecao, secao.sobretitulo ?? '', secao.rotuloDoMenu ?? '', 'seção secao')) {
        achados.push({
          chave: 's:' + pagina.id + ':' + secao.id, grupo: 'secao', rotulo: nomeDaSecao,
          detalhe: 'Seção · ' + nome, forca: forca(nomeDaSecao, termo),
          destino: { paginaId: pagina.id, secaoId: secao.id },
        })
      }
      for (const camada of ['fundo', 'particulas'] as CamadaAlvo[]) {
        const rotulo = ROTULO_DA_CAMADA[camada] + ' · ' + nomeDaSecao
        if (!correspondeBusca(termo, rotulo, nomeDaSecao, TERMOS_DA_CAMADA[camada])) continue
        achados.push({
          chave: 'c:' + pagina.id + ':' + secao.id + ':' + camada, grupo: 'camada', rotulo,
          detalhe: 'Camada da seção · ' + nome, forca: forca(nomeDaSecao, termo) + 1,
          destino: { paginaId: pagina.id, secaoId: secao.id, camada },
        })
      }
      for (const elemento of todosOsComponentes(secao.componentes)) {
        for (const produto of elemento.cardapio?.produtos ?? []) {
          const rotulo = [produto.nome, produto.tamanho].filter(Boolean).join(' ')
          if (!correspondeBusca(termo, rotulo, produto.descricao, 'copo')) continue
          achados.push({ chave: 'produto:' + elemento.id + ':' + produto.id, grupo: 'elemento', rotulo, detalhe: 'Produto · ' + nomeDaSecao, forca: forca(rotulo, termo) + 1, destino: { paginaId: pagina.id, secaoId: secao.id, componenteId: elemento.id, produtoId: produto.id } })
        }
        for (const [indice,valor] of (elemento.itens??[]).entries()) {
          if (!valor.trim() || ['galeria','carrossel'].includes(elemento.tipo) || !correspondeBusca(termo, valor)) continue
          const rotulo = valor.slice(0,100)
          achados.push({chave:'item:'+elemento.id+':'+indice,grupo:'elemento',rotulo,detalhe:'Item · '+nomeDaSecao,forca:forca(rotulo,termo)+1,destino:{paginaId:pagina.id,secaoId:secao.id,componenteId:elemento.id,itemIndice:indice}})
        }
        if (!correspondeBusca(termo, textoDoElemento(elemento))) continue
        const rotulo = nomeDoElemento(elemento)
        achados.push({
          chave: 'e:' + pagina.id + ':' + secao.id + ':' + elemento.id, grupo: 'elemento', rotulo,
          detalhe: ROTULO_COMPONENTE[elemento.tipo] + ' · ' + nomeDaSecao,
          forca: forca(rotulo, termo), destino: { paginaId: pagina.id, secaoId: secao.id, componenteId: elemento.id },
        })
      }
    }
  }

  // Camadas do site inteiro: fundo e partículas do site moram fora de qualquer seção,
  // então o destino não troca de página — só abre a camada global.
  for (const camada of ['fundo', 'particulas'] as CamadaAlvo[]) {
    const rotulo = ROTULO_DA_CAMADA[camada] + ' do site'
    if (!correspondeBusca(termo, rotulo, TERMOS_DA_CAMADA[camada], 'site global inteiro')) continue
    achados.push({
      chave: 'c:site:' + camada, grupo: 'camada', rotulo, detalhe: 'Camada · site inteiro',
      forca: forca(rotulo, termo) + 1, destino: { paginaId: '', camada },
    })
  }

  const vistas = new Set<string>()
  const unicas = achados.filter((r) => !vistas.has(r.chave) && (vistas.add(r.chave), true))
  unicas.sort((a, b) => b.forca - a.forca || ORDEM[a.grupo] - ORDEM[b.grupo] || a.rotulo.localeCompare(b.rotulo))
  const porGrupo: Record<GrupoDeBusca, number> = { pagina: 0, secao: 0, elemento: 0, camada: 0 }
  return unicas.filter((r) => porGrupo[r.grupo] < LIMITE_POR_GRUPO[r.grupo] && (++porGrupo[r.grupo], true))
}
