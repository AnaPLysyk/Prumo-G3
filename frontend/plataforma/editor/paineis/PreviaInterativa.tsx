import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as EventoDePonteiro, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { buscarComponente, caminhoDoComponente, type ComponenteDoSite, type EstiloDoSite, type WebsiteDocument } from '../../../sites-gerados/documento-do-site/modelo-site'
import { TIPOS_QUE_ACEITAM_IMAGEM } from '../../../sites-gerados/renderizador/RenderizadorDeSite'
import './previa-interativa.css'
import {posicionarBarra} from '../ferramentas/posicao-da-barra'
import {encaixarCaixa} from '../ferramentas/guias-inteligentes'
import {selecionadosDaPagina,limitarDeslocamentoSelecao} from '../ferramentas/selecao-em-lote'

// Camada de edição por cima da prévia: barra contextual, alça de arrastar, alças de tamanho, troca de
// imagem e atalhos de teclado. O site em si (RenderizadorDeSite) só marca os elementos com data-*.

export type AcaoDoElemento = 'subir' | 'descer' | 'duplicar' | 'excluir' | 'ocultar' | 'selecionar-pai' | 'alternar-livre'

export interface AlvoDeImagem {
  secaoId: string
  componenteId: string | null
  campo: 'midia' | 'logo' | 'fundoDaSecao' | 'novaImagem'
  acao: 'trocar' | 'adicionar' | 'remover'
  // Posição em `itens` (galeria); -1 é a mídia principal e -2 significa "nova foto".
  indice: number
}

interface Props {
  moldura: RefObject<HTMLElement | null>
  site: WebsiteDocument
  paginaId?: string
  secaoId: string
  componenteId: string
  aoSelecionar: (secaoId: string, componenteId: string) => void
  aoMover: (origem: { secaoId: string; componenteId: string }, destino: { secaoId: string; indice: number }) => void
  aoAjustarEstilo: (secaoId: string, componenteId: string, parcial: Partial<EstiloDoSite>) => void
  aoAcao: (acao: AcaoDoElemento, secaoId: string, componenteId: string | null) => void
  aoImagem: (alvo: AlvoDeImagem, arquivo: File | null) => void
  aoConfigurar?:()=>void
  selecaoLote?:string[]
  bloqueado?:boolean
  ocultarBarra?:boolean
  aoDeslocarLote?:(dx:number,dy:number)=>void
}

interface Caixa { left: number; top: number; width: number; height: number }
interface Indicador extends Caixa { tracejado?: boolean }

const TIPOS_REDIMENSIONAVEIS = new Set(['imagem', 'gif', 'cartao', 'container', 'botao', 'forma', 'texto', 'produto', 'projeto', 'galeria', 'marca-animada', 'carrossel'])
const MARGEM = 8
const RESERVA_INFERIOR = 72
const TIPOS_DE_IMAGEM = 'image/png,image/jpeg,image/webp,image/gif'

const igual = (a: Caixa | null, b: Caixa | null) =>
  a === b || (a !== null && b !== null && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5)

function caixaDe(elemento: Element): Caixa {
  const retangulo = elemento.getBoundingClientRect()
  return { left: retangulo.left, top: retangulo.top, width: retangulo.width, height: retangulo.height }
}

export default function PreviaInterativa(props: Props) {
  const { moldura, site, paginaId, secaoId, componenteId } = props
  const propriedades = useRef(props)
  propriedades.current = props

  const pagina = site.paginas.find((item) => item.id === paginaId) ?? site.paginas[0]
  const secao = pagina?.secoes.find((item) => item.id === secaoId)
  const componente: ComponenteDoSite | undefined = secao ? buscarComponente(secao.componentes, componenteId) : undefined
  const livre = Boolean(componente?.estilo?.posicaoLivre)

  const [alvo, definirAlvo] = useState<Caixa | null>(null)
  const [limites, definirLimites] = useState<Caixa | null>(null)
  const [tamanhoDaBarra, definirTamanhoDaBarra] = useState({ largura: 380, altura: 40 })
  const [indicador, definirIndicador] = useState<Indicador | null>(null)
  const [guias, definirGuias] = useState<{ x?: number; y?: number; caixa: Caixa } | null>(null)
  const [aviso, definirAviso] = useState('')
  const barra = useRef<HTMLDivElement>(null)
  const entradaDeArquivo = useRef<HTMLInputElement>(null)
  const alvoDaImagem = useRef<AlvoDeImagem | null>(null)
  const arrastando = useRef(false)

  const elementoSelecionado = useCallback(() => {
    const raiz = moldura.current
    if (!raiz) return null
    if (componenteId) return raiz.querySelector<HTMLElement>(`[data-cid="${CSS.escape(componenteId)}"]`)
    if (secaoId) return raiz.querySelector<HTMLElement>(`section[id="${CSS.escape(secaoId)}"]`)
    return null
  }, [moldura, componenteId, secaoId])

  const medir = useCallback(() => {
    const raiz = moldura.current
    if (!raiz || arrastando.current) return
    const elemento = elementoSelecionado()
    const visual = elemento?.querySelector<HTMLElement>(':scope > .site-marca') ?? elemento
    const novoAlvo = visual ? caixaDe(visual) : null
    const novosLimites = caixaDe(raiz)
    definirAlvo((atual) => igual(atual, novoAlvo) ? atual : novoAlvo)
    definirLimites((atual) => igual(atual, novosLimites) ? atual : novosLimites)
  }, [moldura, elementoSelecionado])

  // Mede depois de cada desenho: o elemento pode ter mudado de lugar ou de tamanho.
  useLayoutEffect(() => { medir() })

  useLayoutEffect(() => {
    const el = barra.current
    if (!el) return
    const largura = el.offsetWidth
    const altura = el.offsetHeight
    definirTamanhoDaBarra((atual) => atual.largura === largura && atual.altura === altura ? atual : { largura, altura })
  })

  useEffect(() => {
    const raiz = moldura.current
    if (!raiz) return
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir)
    observador?.observe(raiz)
    raiz.addEventListener('scroll', medir, { passive: true })
    const janela = raiz.ownerDocument.defaultView ?? window
    janela.addEventListener('resize', medir)
    janela.addEventListener('scroll', medir, { capture: true, passive: true })
    return () => {
      observador?.disconnect()
      raiz.removeEventListener('scroll', medir)
      janela.removeEventListener('resize', medir)
      janela.removeEventListener('scroll', medir, { capture: true })
    }
  }, [moldura, medir])

  useEffect(() => {
    if (!aviso) return
    const temporizador = window.setTimeout(() => definirAviso(''), 4500)
    return () => window.clearTimeout(temporizador)
  }, [aviso])

  function pedirImagem(imagem: AlvoDeImagem) {
    alvoDaImagem.current = imagem
    const entrada = entradaDeArquivo.current
    if (!entrada) return
    entrada.multiple = imagem.acao === 'adicionar'
    entrada.click()
  }

  async function aoEscolherArquivos(arquivos: File[]) {
    const imagem = alvoDaImagem.current
    alvoDaImagem.current = null
    if (!imagem) return
    for (const arquivo of arquivos) propriedades.current.aoImagem(imagem, arquivo)
  }

  function avisarSobreposicao(elementoId: string) {
    window.setTimeout(() => {
      const raiz = moldura.current
      const elemento = raiz?.querySelector<HTMLElement>(`[data-cid="${CSS.escape(elementoId)}"]`)
      if (!raiz || !elemento) return
      const meu = elemento.getBoundingClientRect()
      const irmaos = Array.from(elemento.parentElement?.children ?? []).filter((irmao) => irmao !== elemento && irmao.hasAttribute('data-cid'))
      const sobre = irmaos.some((irmao) => {
        const outro = irmao.getBoundingClientRect()
        const largura = Math.min(meu.right, outro.right) - Math.max(meu.left, outro.left)
        const altura = Math.min(meu.bottom, outro.bottom) - Math.max(meu.top, outro.top)
        return largura > 12 && altura > 12
      })
      if (sobre) definirAviso('Este elemento ficou sobre outro. Mova ou diminua para não cobrir o conteúdo.')
    }, 120)
  }

  // ---------- eventos delegados na prévia: clique em imagem, soltar arquivo, teclado e foco ----------
  useEffect(() => {
    const raiz = moldura.current
    if (!raiz) return

    const aoClicar = (evento: MouseEvent) => {
      const origem = evento.target as HTMLElement | null
      if (!origem?.closest) return
      const logo = origem.closest<HTMLElement>('[data-logo-acao]')
      if (logo) {
        evento.preventDefault()
        pedirImagem({ secaoId: '', componenteId: null, campo: 'logo', acao: 'trocar', indice: -1 })
        return
      }
      const botao = origem.closest<HTMLElement>('[data-acao-imagem]')
      const elemento = origem.closest<HTMLElement>('[data-cid]')
      if (botao && elemento) {
        evento.preventDefault()
        evento.stopPropagation()
        const acao = botao.dataset.acaoImagem as AlvoDeImagem['acao']
        const indice = Number(botao.dataset.indice ?? -1)
        const base = { secaoId: elemento.dataset.sid ?? '', componenteId: elemento.dataset.cid ?? null, campo: 'midia' as const, indice }
        if (acao === 'remover') propriedades.current.aoImagem({ ...base, acao }, null)
        else pedirImagem({ ...base, acao })
        return
      }
      const vazio = origem.closest<HTMLElement>('[data-vazio-imagem]')
      if (vazio && elemento) {
        evento.preventDefault()
        pedirImagem({ secaoId: elemento.dataset.sid ?? '', componenteId: elemento.dataset.cid ?? null, campo: 'midia', acao: 'trocar', indice: -1 })
      }
    }

    const marcarSoltura = (elemento: Element | null) => {
      raiz.querySelectorAll('.is-soltando').forEach((item) => item.classList.remove('is-soltando'))
      elemento?.classList.add('is-soltando')
    }
    const alvoDeSoltura = (origem: EventTarget | null) => {
      const el = origem as HTMLElement | null
      return el?.closest?.('[data-aceita-imagem]') ?? el?.closest?.('[data-logo-acao]') ?? el?.closest?.('[data-acao-fundo-secao]') ?? null
    }
    const aoArrastarSobre = (evento: DragEvent) => {
      if (!evento.dataTransfer?.types.includes('Files')) return
      const destino = alvoDeSoltura(evento.target)
      if (!destino) return marcarSoltura(null)
      evento.preventDefault()
      marcarSoltura(destino)
    }
    const aoSoltar = (evento: DragEvent) => {
      const destino = alvoDeSoltura(evento.target) as HTMLElement | null
      marcarSoltura(null)
      const arquivos = Array.from(evento.dataTransfer?.files ?? []).filter((arquivo) => arquivo.type.startsWith('image/'))
      if (!destino || !arquivos.length) return
      evento.preventDefault()
      if (destino.hasAttribute('data-acao-fundo-secao')) {
        propriedades.current.aoImagem({ secaoId: destino.dataset.acaoFundoSecao ?? '', componenteId: null, campo: 'fundoDaSecao', acao: 'trocar', indice: -1 }, arquivos[0])
        return
      }
      if (destino.hasAttribute('data-logo-acao')) {
        propriedades.current.aoImagem({ secaoId: '', componenteId: null, campo: 'logo', acao: 'trocar', indice: -1 }, arquivos[0])
        return
      }
      const tipo = destino.dataset.tipoElemento
      const galeria = tipo === 'galeria' || tipo === 'carrossel'
      const base = { secaoId: destino.dataset.sid ?? '', componenteId: destino.dataset.cid ?? null, campo: 'midia' as const }
      if (galeria) arquivos.forEach((arquivo) => propriedades.current.aoImagem({ ...base, acao: 'adicionar', indice: -2 }, arquivo))
      else propriedades.current.aoImagem({ ...base, acao: 'trocar', indice: -1 }, arquivos[0])
    }

    const aoPressionar = (evento: KeyboardEvent) => {
      const elemento = evento.target as HTMLElement | null
      if (!elemento?.hasAttribute?.('data-cid') || elemento.isContentEditable) return
      const setas = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
      if (!setas.includes(evento.key)) return
      evento.preventDefault()
      const sid = elemento.dataset.sid ?? ''
      const cid = elemento.dataset.cid ?? ''
      const anterior = evento.key === 'ArrowUp' || evento.key === 'ArrowLeft'
      if (evento.altKey) {
        propriedades.current.aoAcao(anterior ? 'subir' : 'descer', sid, cid)
        window.setTimeout(() => raiz.querySelector<HTMLElement>(`[data-cid="${CSS.escape(cid)}"]`)?.focus(), 80)
        return
      }
      const secaoAtual = propriedades.current.site.paginas.flatMap((item) => item.secoes).find((item) => item.id === sid)
      const atual = secaoAtual ? buscarComponente(secaoAtual.componentes, cid) : undefined
      if (atual?.estilo?.posicaoLivre) {
        const passo = evento.shiftKey ? 10 : 1
        const dx = evento.key === 'ArrowLeft' ? -passo : evento.key === 'ArrowRight' ? passo : 0
        const dy = evento.key === 'ArrowUp' ? -passo : evento.key === 'ArrowDown' ? passo : 0
        const limitar = (valor: number) => Math.max(-800, Math.min(800, valor))
        propriedades.current.aoAjustarEstilo(sid, cid, {
          deslocamentoX: limitar((atual.estilo.deslocamentoX ?? 0) + dx),
          deslocamentoY: limitar((atual.estilo.deslocamentoY ?? 0) + dy),
        })
        avisarSobreposicao(cid)
        return
      }
      // Sem posição livre, as setas escolhem o elemento anterior ou o próximo.
      const todos = Array.from(raiz.querySelectorAll<HTMLElement>('[data-cid]'))
      const posicao = todos.indexOf(elemento)
      todos[posicao + (anterior ? -1 : 1)]?.focus()
    }

    const aoFocar = (evento: FocusEvent) => {
      const elemento = evento.target as HTMLElement | null
      if (!elemento?.hasAttribute?.('data-cid')) return
      const { secaoId: sid, componenteId: cid } = propriedades.current
      if (elemento.dataset.cid !== cid) propriedades.current.aoSelecionar(elemento.dataset.sid ?? sid, elemento.dataset.cid ?? '')
    }

    raiz.addEventListener('click', aoClicar)
    raiz.addEventListener('dragover', aoArrastarSobre)
    raiz.addEventListener('dragleave', () => marcarSoltura(null))
    raiz.addEventListener('drop', aoSoltar)
    raiz.addEventListener('keydown', aoPressionar)
    raiz.addEventListener('focusin', aoFocar)
    return () => {
      raiz.removeEventListener('click', aoClicar)
      raiz.removeEventListener('dragover', aoArrastarSobre)
      raiz.removeEventListener('drop', aoSoltar)
      raiz.removeEventListener('keydown', aoPressionar)
      raiz.removeEventListener('focusin', aoFocar)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moldura])

  // ---------- arrastar pela alça: reordena (também entre seções) ou, em posição livre, move ----------
  function destinoSobre(x: number, y: number, ignorar: string) {
    const raiz = moldura.current
    if (!raiz) return null
    const secoes = Array.from(raiz.querySelectorAll<HTMLElement>('section[data-sid]'))
    if (!secoes.length) return null
    let escolhida = secoes.find((item) => { const r = item.getBoundingClientRect(); return y >= r.top && y <= r.bottom })
    if (!escolhida) {
      escolhida = secoes.reduce((melhor, item) => {
        const r = item.getBoundingClientRect()
        const distancia = Math.min(Math.abs(y - r.top), Math.abs(y - r.bottom))
        const rm = melhor.getBoundingClientRect()
        return distancia < Math.min(Math.abs(y - rm.top), Math.abs(y - rm.bottom)) ? item : melhor
      }, secoes[0])
    }
    const caixaDeElementos = escolhida.querySelector<HTMLElement>('.site-renderer__componentes')
    if (!caixaDeElementos) return null
    const area = caixaDeElementos.getBoundingClientRect()
    const filhos = Array.from(caixaDeElementos.children).filter((item) => item.hasAttribute('data-cid') && item.getAttribute('data-cid') !== ignorar) as HTMLElement[]
    let indice = filhos.length
    for (let posicao = 0; posicao < filhos.length; posicao += 1) {
      const r = filhos[posicao].getBoundingClientRect()
      if (y < r.top || (y <= r.bottom && x < r.left + r.width / 2)) { indice = posicao; break }
    }
    let marca: Indicador
    if (!filhos.length) {
      marca = { left: area.left, top: area.top, width: area.width, height: Math.max(area.height, 48), tracejado: true }
    } else {
      const referencia = filhos[Math.min(indice, filhos.length - 1)].getBoundingClientRect()
      const depois = indice >= filhos.length
      const larga = referencia.width >= area.width * 0.7
      marca = larga
        ? { left: referencia.left, top: (depois ? referencia.bottom : referencia.top) - 2, width: referencia.width, height: 4 }
        : { left: (depois ? referencia.right : referencia.left) - 2, top: referencia.top, width: 4, height: referencia.height }
    }
    return { secaoId: escolhida.dataset.sid ?? '', indice, marca }
  }

  function aoComecarArrasto(evento: EventoDePonteiro<HTMLButtonElement>) {
    const elemento = elementoSelecionado()
    if (!elemento || !componente || !secao) return
    evento.preventDefault()
    const alca = evento.currentTarget
    alca.setPointerCapture(evento.pointerId)
    arrastando.current = true
    const inicioX = evento.clientX
    const inicioY = evento.clientY
    const dx0 = componente.estilo?.deslocamentoX ?? 0
    const dy0 = componente.estilo?.deslocamentoY ?? 0
    const caixaInicial = caixaDe(elemento)
    const secaoEl = elemento.closest<HTMLElement>('section')
    const caixaDaSecao = secaoEl ? caixaDe(secaoEl) : caixaInicial
    let ultimo: { secaoId: string; indice: number } | null = null
    let nx = dx0
    let ny = dy0
    const cid = componente.id
    const sid = secao.id
    const paginaAtual=props.site.paginas.find(p=>p.id===props.paginaId)
    const ids=props.selecaoLote??[]
    const raiz=moldura.current
    if(paginaAtual&&raiz&&props.aoDeslocarLote&&ids.length>1&&ids.includes(cid)){
      const grupo=selecionadosDaPagina(paginaAtual,ids).flatMap(({componente:c})=>{
        const el=raiz.querySelector<HTMLElement>('[data-cid="'+CSS.escape(c.id)+'"]')
        return el?[{el,c,classe:el.classList.contains('site-livre'),x:el.style.getPropertyValue('--dx'),y:el.style.getPropertyValue('--dy')}]:[]
      })
      let delta={dx:0,dy:0}
      const moverGrupo=(e:PointerEvent)=>{
        delta=limitarDeslocamentoSelecao(paginaAtual,ids,e.clientX-inicioX,e.clientY-inicioY)
        for(const {el,c} of grupo){
          el.classList.add('site-livre')
          el.style.setProperty('--dx',((c.estilo?.posicaoLivre?c.estilo.deslocamentoX??0:0)+delta.dx)+'px')
          el.style.setProperty('--dy',((c.estilo?.posicaoLivre?c.estilo.deslocamentoY??0:0)+delta.dy)+'px')
        }
        definirAlvo(caixaDe(elemento))
      }
      const soltarGrupo=(e:PointerEvent)=>{
        alca.removeEventListener('pointermove',moverGrupo)
        alca.removeEventListener('pointerup',soltarGrupo)
        alca.removeEventListener('pointercancel',soltarGrupo)
        for(const {el,classe,x,y} of grupo){el.classList.toggle('site-livre',classe);if(x)el.style.setProperty('--dx',x);else el.style.removeProperty('--dx');if(y)el.style.setProperty('--dy',y);else el.style.removeProperty('--dy')}
        arrastando.current=false
        if(e.type==='pointerup')props.aoDeslocarLote?.(delta.dx,delta.dy)
        window.setTimeout(medir,60)
      }
      alca.addEventListener('pointermove',moverGrupo)
      alca.addEventListener('pointerup',soltarGrupo)
      alca.addEventListener('pointercancel',soltarGrupo)
      return
    }
    const modoLivre = Boolean(componente.estilo?.posicaoLivre)
    const referencias=[caixaDaSecao,...Array.from(secaoEl?.querySelectorAll<HTMLElement>('[data-cid]')??[]).filter(el=>el!==elemento&&!el.contains(elemento)&&!elemento.contains(el)&&el.getBoundingClientRect().width>0).map(caixaDe)]

    const mover = (e: PointerEvent) => {
      if (modoLivre) {
        nx = dx0 + (e.clientX - inicioX)
        ny = dy0 + (e.clientY - inicioY)
        // Alt desativa temporariamente o encaixe. Bordas e centros reais são referências.
        let guiaX:number|undefined,guiaY:number|undefined
        if(!e.altKey){
          const encaixe=encaixarCaixa(caixaInicial,referencias,nx-dx0,ny-dy0)
          nx=dx0+encaixe.dx;ny=dy0+encaixe.dy;guiaX=encaixe.x;guiaY=encaixe.y
        }
        nx = Math.round(Math.max(-800, Math.min(800, nx)))
        ny = Math.round(Math.max(-800, Math.min(800, ny)))
        elemento.classList.add('site-livre')
        elemento.style.setProperty('--dx', `${nx}px`)
        elemento.style.setProperty('--dy', `${ny}px`)
        definirGuias({ x: guiaX, y: guiaY, caixa: caixaDaSecao })
        definirAlvo(caixaDe(elemento))
      } else {
        const destino = destinoSobre(e.clientX, e.clientY, cid)
        if (destino) { ultimo = { secaoId: destino.secaoId, indice: destino.indice }; definirIndicador(destino.marca) }
      }
    }
    const soltar = () => {
      alca.removeEventListener('pointermove', mover as EventListener)
      alca.removeEventListener('pointerup', soltar)
      alca.removeEventListener('pointercancel', soltar)
      arrastando.current = false
      definirIndicador(null)
      definirGuias(null)
      if (modoLivre) {
        propriedades.current.aoAjustarEstilo(sid, cid, { posicaoLivre: true, deslocamentoX: nx, deslocamentoY: ny })
        avisarSobreposicao(cid)
      } else if (ultimo) {
        propriedades.current.aoMover({ secaoId: sid, componenteId: cid }, ultimo)
      }
      window.setTimeout(medir, 60)
    }
    alca.addEventListener('pointermove', mover as EventListener)
    alca.addEventListener('pointerup', soltar)
    alca.addEventListener('pointercancel', soltar)
  }

  // ---------- alças de tamanho: largura em % da linha e altura em px ----------
  function aoComecarTamanho(evento: EventoDePonteiro<HTMLButtonElement>, eixo: 'largura' | 'altura' | 'ambos') {
    const elemento = elementoSelecionado()
    if (!elemento || !componente || !secao) return
    evento.preventDefault()
    evento.stopPropagation()
    evento.currentTarget.setPointerCapture(evento.pointerId)
    arrastando.current = true
    const inicioX = evento.clientX
    const inicioY = evento.clientY
    const marca = componente.tipo === 'marca-animada' ? elemento.querySelector<HTMLElement>(':scope > .site-marca') : null
    const medidas = (marca ?? elemento).getBoundingClientRect()
    const larguraDaLinha = marca ? (elemento.closest('section')?.clientWidth || elemento.clientWidth || medidas.width) : (elemento.parentElement?.clientWidth || medidas.width)
    let largura = componente.estilo?.larguraPercentual ?? 0
    let altura = componente.estilo?.altura ?? 0
    const cid = componente.id
    const sid = secao.id
    const alca = evento.currentTarget

    const mover = (e: PointerEvent) => {
      if (eixo !== 'altura') {
        largura = Math.round(Math.max(10, Math.min(100, ((medidas.width + (e.clientX - inicioX)) / larguraDaLinha) * 100)))
        elemento.classList.add('site-largura')
        elemento.style.setProperty('--w', String(largura))
      }
      if (marca && eixo === 'altura') {
        largura = Math.round(Math.max(10, Math.min(100, ((medidas.height + e.clientY - inicioY) * medidas.width / Math.max(1, medidas.height) / larguraDaLinha) * 100)))
        elemento.classList.add('site-largura')
        elemento.style.setProperty('--w', String(largura))
      }
      if (!marca && eixo !== 'largura') {
        altura = Math.round(Math.max(24, Math.min(900, medidas.height + (e.clientY - inicioY))))
        elemento.classList.add('site-altura')
        elemento.style.setProperty('--h', `${altura}px`)
      }
      definirAlvo(caixaDe(marca ?? elemento))
    }
    const soltar = () => {
      alca.removeEventListener('pointermove', mover as EventListener)
      alca.removeEventListener('pointerup', soltar)
      alca.removeEventListener('pointercancel', soltar)
      arrastando.current = false
      const parcial: Partial<EstiloDoSite> = {}
      if ((marca || eixo !== 'altura') && largura) parcial.larguraPercentual = largura
      if (!marca && eixo !== 'largura' && altura) parcial.altura = altura
      propriedades.current.aoAjustarEstilo(sid, cid, parcial)
      avisarSobreposicao(cid)
      window.setTimeout(medir, 60)
    }
    alca.addEventListener('pointermove', mover as EventListener)
    alca.addEventListener('pointerup', soltar)
    alca.addEventListener('pointercancel', soltar)
  }

  if (typeof document === 'undefined') return null

  // ---------- posição da barra: acima do elemento; se faltar espaço, abaixo; sempre dentro da prévia ----------
  const obstaculos = Array.from(document.querySelectorAll('.barra-conta,.site-editor__selecao-lote')).filter(el=>el.getClientRects().length>0).map(caixaDe)
  const estiloDaBarra = alvo && limites && (secao || componente) ? posicionarBarra(alvo,limites,tamanhoDaBarra,obstaculos) : null

  const aceitaImagem = Boolean(componente && TIPOS_QUE_ACEITAM_IMAGEM.has(componente.tipo))
  const temMidia = Boolean(componente?.midia || componente?.itens.some((item) => item.trim()))
  const redimensionavel = Boolean(componente && TIPOS_REDIMENSIONAVEIS.has(componente.tipo))
  const botao = (rotulo: string, simbolo: string, aoClicar: () => void, pressionado?: boolean) => (
    <button type="button" aria-label={rotulo} title={rotulo} aria-pressed={pressionado} onClick={aoClicar}>{simbolo}</button>
  )

  return createPortal(
    <>
      <input ref={entradaDeArquivo} className="pi-arquivo" type="file" accept={TIPOS_DE_IMAGEM} tabIndex={-1} aria-hidden="true"
        onChange={(evento) => { const arquivos = Array.from(evento.target.files ?? []); evento.target.value = ''; void aoEscolherArquivos(arquivos) }} />

      {!props.ocultarBarra && estiloDaBarra && secao && (
        <div ref={barra} className="pi-barra" role="toolbar" aria-label={componente ? 'Ações do elemento selecionado' : 'Ações da seção selecionada'} style={estiloDaBarra}>
          {props.aoConfigurar&&botao("Configurar elemento ou seção","⚙",props.aoConfigurar)}
          {componente && props.bloqueado ? <span>Elemento bloqueado · desbloqueie em Camadas</span> : componente ? (
            <>
              {botao(caminhoDoComponente(secao.componentes, componente.id).length > 1 ? 'Selecionar o elemento que contém este' : 'Selecionar a seção deste elemento', '↰', () => props.aoAcao('selecionar-pai', secao.id, componente.id))}
              {botao('Mover para antes', '↑', () => props.aoAcao('subir', secao.id, componente.id))}
              {botao('Mover para depois', '↓', () => props.aoAcao('descer', secao.id, componente.id))}
              {botao(livre ? 'Voltar ao fluxo da página' : 'Mover livremente', '✥', () => props.aoAcao('alternar-livre', secao.id, componente.id), livre)}
              {botao('Duplicar elemento', '⧉', () => props.aoAcao('duplicar', secao.id, componente.id))}
              {aceitaImagem && <button type="button" className="pi-texto" onClick={() => pedirImagem({ secaoId: secao.id, componenteId: componente.id, campo: 'midia', acao: 'trocar', indice: -1 })}>Trocar imagem</button>}
              {aceitaImagem && <button type="button" className="pi-texto" onClick={()=>pedirImagem({secaoId:secao.id,componenteId:componente.id,campo:componente.tipo==='galeria'||componente.tipo==='carrossel'?'midia':'novaImagem',acao:'adicionar',indice:-2})}>Adicionar outra imagem</button>}
              {aceitaImagem && temMidia && componente?.tipo !== 'galeria' && componente?.tipo !== 'carrossel' && <button type="button" className="pi-texto" onClick={() => props.aoImagem({ secaoId: secao.id, componenteId: componente.id, campo: 'midia', acao: 'remover', indice: -1 }, null)}>Remover imagem</button>}
              {botao('Excluir elemento', '×', () => props.aoAcao('excluir', secao.id, componente.id))}
            </>
          ) : (
            <>
              <button type="button" className="pi-texto" onClick={() => pedirImagem({ secaoId: secao.id, componenteId: null, campo: 'fundoDaSecao', acao: 'trocar', indice: -1 })}>Trocar imagem de fundo</button>
              {secao.estilo?.imagemDeFundo && <button type="button" className="pi-texto" onClick={() => props.aoImagem({ secaoId: secao.id, componenteId: null, campo: 'fundoDaSecao', acao: 'remover', indice: -1 }, null)}>Remover fundo</button>}
              {botao('Mover seção para cima', '↑', () => props.aoAcao('subir', secao.id, null))}
              {botao('Mover seção para baixo', '↓', () => props.aoAcao('descer', secao.id, null))}
              {botao('Duplicar seção', '⧉', () => props.aoAcao('duplicar', secao.id, null))}
              {botao('Ocultar seção', '◌', () => props.aoAcao('ocultar', secao.id, null))}
              {botao('Excluir seção', '×', () => props.aoAcao('excluir', secao.id, null))}
            </>
          )}
        </div>
      )}

      {!props.ocultarBarra && alvo && componente && !props.bloqueado && limites && alvo.top + alvo.height > limites.top && alvo.top < limites.top + limites.height && (
        <button
          type="button"
          className="pi-alca-mover"
          aria-label={livre ? 'Arrastar para posicionar livremente' : 'Arrastar para mudar de lugar'}
          title={livre ? 'Arraste para posicionar' : 'Arraste para mudar de lugar'}
          style={{ left: Math.max(limites.left + 2, alvo.left + 4), top: Math.max(limites.top + 2, alvo.top + 4) }}
          onPointerDown={aoComecarArrasto}
        >⠿</button>
      )}

      {!props.ocultarBarra && alvo && componente && !props.bloqueado && redimensionavel && limites && alvo.top + alvo.height > limites.top + 4 && alvo.top < limites.top + limites.height - RESERVA_INFERIOR && (() => {
        // As alças ficam sempre dentro da área visível: se o elemento passa da borda, elas encostam na borda.
        const base = Math.min(alvo.top + alvo.height, limites.top + limites.height - 20)
        const direita = Math.min(alvo.left + alvo.width, limites.left + limites.width - 4)
        const meioY = Math.max(limites.top + 16, Math.min(alvo.top + alvo.height / 2, base - 20))
        const meioX = Math.max(limites.left + 16, Math.min(alvo.left + alvo.width / 2, direita - 20))
        return (
          <>
            <button type="button" className="pi-alca pi-alca--largura" aria-label="Redimensionar a largura" style={{ left: direita - 6, top: meioY - 14 }} onPointerDown={(e) => aoComecarTamanho(e, 'largura')} />
            <button type="button" className="pi-alca pi-alca--altura" aria-label="Redimensionar a altura" style={{ left: meioX - 14, top: base - 6 }} onPointerDown={(e) => aoComecarTamanho(e, 'altura')} />
            <button type="button" className="pi-alca pi-alca--canto" aria-label="Redimensionar largura e altura" style={{ left: direita - 8, top: base - 8 }} onPointerDown={(e) => aoComecarTamanho(e, 'ambos')} />
          </>
        )
      })()}

      {indicador && <div className={`pi-indicador${indicador.tracejado ? ' pi-indicador--vazio' : ''}`} style={indicador} aria-hidden="true" />}
      {guias?.x !== undefined && <div className="pi-guia pi-guia--vertical" style={{ left: guias.x, top: guias.caixa.top, height: guias.caixa.height }} aria-hidden="true" />}
      {guias?.y !== undefined && <div className="pi-guia pi-guia--horizontal" style={{ top: guias.y, left: guias.caixa.left, width: guias.caixa.width }} aria-hidden="true" />}
      {aviso && limites && <p className="pi-aviso" role="status" style={{ left: limites.left + limites.width / 2, top: limites.top + MARGEM }}>{aviso}</p>}
    </>,
    moldura.current?.ownerDocument.body ?? document.body,
  )
}
