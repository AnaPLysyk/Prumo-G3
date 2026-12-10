// Marca fragmentável: pega um logotipo (imagem com fundo transparente), divide em triângulos e anima
// abertura (fragmentos se aproximam e formam a marca), ruptura periódica, reconstrução e repulsão do cursor.
// Em repouso a imagem inteira é desenhada, então a silhueta original nunca se perde.

import { criarMedidorDeQuadros } from '../recursos-3d/fragmentos-metalicos'

export interface ConfigDaMarca {
  efeitoVisual?: 'fragmentacao' | 'flutuacao' | 'pulsacao' | 'revelacao'
  abertura: boolean // toca a sequência de formação ao entrar na tela
  repulsao: boolean // fragmentos fogem do cursor
  forca: number // 0 a 100
  raio: number // 40 a 300 px
  ruptura: boolean // a marca se rompe e se reconstrói de tempos em tempos
  rupturaNaRolagem?: boolean // em vez de tempos em tempos, a marca se rompe quando a página rola e volta devagar
  controlesFora?: boolean // os botões Reconstruir/Pausar ficam na faixa da seção, não sob o logotipo
  // Malha própria (opcional): 6 números por triângulo, em pixels de uma imagem com `malhaLargura` de largura.
  // Sem ela, a marca é dividida automaticamente em triângulos.
  malha?: number[]
  malhaLargura?: number
}

export const MARCA_PADRAO: Omit<ConfigDaMarca, 'malha' | 'malhaLargura'> = { abertura: true, repulsao: true, forca: 70, raio: 125, ruptura: true }

// A G3 já publicada foi salva antes de existir a ruptura na rolagem: sem o campo, ela passa a se comportar como o modelo atual
// (sem pulsar na abertura; rompe ao rolar). Quem escolher no painel (campo preenchido) manda.
// O painel usa a mesma função para mostrar o que o site realmente faz.
export function marcaComPadraoDaG3<T extends Partial<ConfigDaMarca>>(marca: T | undefined, secaoId: string | undefined) {
  if (secaoId !== 'g3-abertura') return marca
  const controlesFora=marca?.controlesFora??true
  if(marca?.rupturaNaRolagem!==undefined)return {...marca,controlesFora}
  return { ...marca, abertura: false, ruptura: false, rupturaNaRolagem: true, controlesFora }
}

export function normalizarMarca(valor: unknown): ConfigDaMarca {
  const v = (valor && typeof valor === 'object' ? valor : {}) as Partial<Record<keyof ConfigDaMarca, unknown>>
  const num = (x: unknown, a: number, b: number, p: number) => Math.max(a, Math.min(b, typeof x === 'number' && Number.isFinite(x) ? x : p))
  return {
    efeitoVisual: v.efeitoVisual === 'flutuacao' || v.efeitoVisual === 'pulsacao' || v.efeitoVisual === 'revelacao' ? v.efeitoVisual : 'fragmentacao',
    abertura: v.abertura !== false,
    repulsao: v.repulsao !== false,
    forca: num(v.forca, 0, 100, MARCA_PADRAO.forca),
    raio: Math.round(num(v.raio, 40, 300, MARCA_PADRAO.raio)),
    ruptura: v.ruptura !== false,
    ...(v.controlesFora === true ? { controlesFora: true } : {}),
    ...(v.rupturaNaRolagem === true ? { rupturaNaRolagem: true } : {}),
    ...(Array.isArray(v.malha) && v.malha.length >= 6 && v.malha.length % 6 === 0 && v.malha.length <= 12000 && v.malha.every((n) => typeof n === 'number' && Number.isFinite(n))
      ? { malha: v.malha as number[], malhaLargura: num(v.malhaLargura, 100, 8000, 1440) }
      : {}),
  }
}

// O inspetor e o renderizador usam a mesma definição de movimento da marca.
export function efeitosAtivosDaMarca(config: ConfigDaMarca): string[] {
  if (config.efeitoVisual === 'flutuacao') return ['Flutuação']
  if (config.efeitoVisual === 'pulsacao') return ['Pulsação']
  if (config.efeitoVisual === 'revelacao') return ['Revelação']
  return [
    ...(config.abertura ? ['Formação'] : []),
    ...(config.repulsao ? ['Reação ao cursor'] : []),
    ...(config.rupturaNaRolagem ? ['Fragmentação na rolagem'] : config.ruptura ? ['Ruptura periódica'] : []),
  ]
}

export const MARCA_ESTATICA = { efeitoVisual: 'fragmentacao', abertura: false, repulsao: false, ruptura: false, rupturaNaRolagem: false } as const

interface Triangulo {
  p: [number, number, number, number, number, number]
  x: number; y: number // centro, em pixels da imagem original
  dx: number; dy: number; vx: number; vy: number
  giro: number; rank: number; dist: number
}

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const suave = (x: number) => { x = limitar(x, 0, 1); return x * x * (3 - 2 * x) }

// Malha de triângulos em grade com vértices levemente deslocados (aparência de cacos), mantendo só os que cobrem a marca.
// Malha pronta: usa os triângulos informados, na escala da imagem. A sequência de sorteios é a do protótipo.
function triangulosDaMalha(imagem: HTMLImageElement, malha: number[], larguraDaMalha: number): Triangulo[] {
  const escala = imagem.naturalWidth / larguraDaMalha
  let seed = 93
  const sorteio = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296 }
  const resultado: Triangulo[] = []
  for (let i = 0; i < malha.length; i += 6) {
    const p = malha.slice(i, i + 6).map((n) => n * escala) as Triangulo['p']
    const giro = (sorteio() - 0.5) * 2.8, rank = sorteio()
    sorteio() // a fase do protótipo não é usada aqui, mas consome o mesmo sorteio
    resultado.push({ p, x: (p[0] + p[2] + p[4]) / 3, y: (p[1] + p[3] + p[5]) / 3, dx: 0, dy: 0, vx: 0, vy: 0, giro, rank, dist: 0.5 + sorteio() * 0.8 })
  }
  return resultado
}

export function triangular(imagem: HTMLImageElement, config?: Pick<ConfigDaMarca, 'malha' | 'malhaLargura'>): Triangulo[] {
  if (config?.malha) return triangulosDaMalha(imagem, config.malha, config.malhaLargura ?? 1440)
  const w = imagem.naturalWidth, h = imagem.naturalHeight
  const leitura = document.createElement('canvas')
  leitura.width = w; leitura.height = h
  const g = leitura.getContext('2d', { willReadFrequently: true })
  if (!g) return []
  g.drawImage(imagem, 0, 0)
  const alfa = g.getImageData(0, 0, w, h).data // lança erro se a imagem for de outra origem
  const opaco = (x: number, y: number) => alfa[(limitar(Math.round(y), 0, h - 1) * w + limitar(Math.round(x), 0, w - 1)) * 4 + 3] > 24

  let seed = 93
  const sorteio = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296 }
  const passo = Math.max(w, h) / 46
  const colunas = Math.ceil(w / passo), linhas = Math.ceil(h / passo)
  const vertices: Array<Array<[number, number]>> = []
  for (let j = 0; j <= linhas; j++) {
    vertices[j] = []
    for (let i = 0; i <= colunas; i++) {
      const borda = i === 0 || j === 0 || i === colunas || j === linhas
      vertices[j][i] = [i * passo + (borda ? 0 : (sorteio() - 0.5) * passo * 0.6), j * passo + (borda ? 0 : (sorteio() - 0.5) * passo * 0.6)]
    }
  }
  const resultado: Triangulo[] = []
  const acrescentar = (a: [number, number], b: [number, number], c: [number, number]) => {
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3
    // Um triângulo entra se o centro ou algum vértice toca a marca: assim nenhuma borda fica sem cobertura.
    if (!(opaco(cx, cy) || opaco(a[0], a[1]) || opaco(b[0], b[1]) || opaco(c[0], c[1]))) return
    resultado.push({ p: [a[0], a[1], b[0], b[1], c[0], c[1]], x: cx, y: cy, dx: 0, dy: 0, vx: 0, vy: 0, giro: (sorteio() - 0.5) * 2.8, rank: sorteio(), dist: 0.5 + sorteio() * 0.8 })
  }
  for (let j = 0; j < linhas; j++) {
    for (let i = 0; i < colunas; i++) {
      const a = vertices[j][i], b = vertices[j][i + 1], c = vertices[j + 1][i], d = vertices[j + 1][i + 1]
      if ((i + j) % 2 === 0) { acrescentar(a, b, c); acrescentar(b, d, c) } else { acrescentar(a, b, d); acrescentar(a, d, c) }
    }
  }
  return resultado
}

export interface ControleDaMarca {
  reconstruir: () => void
  alternarPausa: () => boolean // devolve true se ficou pausado
  parar: () => void
}

// `area` (opcional): elemento que o canvas passa a cobrir (por exemplo a seção da abertura). Assim os pedaços
// podem voar por toda a seção, e não só dentro da caixa da imagem; a imagem continua desenhada no lugar dela.
export function iniciarMarca(canvas: HTMLCanvasElement, imagem: HTMLImageElement, config: ConfigDaMarca, semMovimento: boolean, area?: HTMLElement | null): ControleDaMarca | null {
  const documento = canvas.ownerDocument
  const janela = documento.defaultView ?? window
  const g = canvas.getContext('2d')
  if (!g || !imagem.naturalWidth) return null
  let malha: Triangulo[]
  try { malha = triangular(imagem, config) } catch { return null }

  // A ruptura é uma explosão localizada (no alto à direita da marca, como no logotipo aprovado):
  // só os triângulos perto desse ponto se soltam; o resto da marca fica inteiro.
  const xs = malha.flatMap((f) => [f.p[0], f.p[2], f.p[4]]), ys = malha.flatMap((f) => [f.p[1], f.p[3], f.p[5]])
  const esquerda = Math.min(...xs), larguraDaMarca = Math.max(...xs) - esquerda
  const topo = Math.min(...ys), alturaDaMarca = Math.max(...ys) - topo
  const centroDaExplosao = { x: esquerda + larguraDaMarca * 0.84, y: topo + alturaDaMarca * 0.19 }
  const raioDaExplosao = larguraDaMarca * 0.11

  // Posição e tamanho da imagem dentro do canvas (sem `area`, a imagem ocupa o canvas inteiro).
  let caixaDaImagem = { x: 0, y: 0, w: 1, h: 1 }
  const escala = () => caixaDaImagem.w / imagem.naturalWidth
  let tempo = semMovimento || !config.abertura ? 6 : 0
  let pausado = semMovimento, visivel = false, quadro = 0, ultimo = 0
  const medidor = criarMedidorDeQuadros()
  // Rolagem: cada movimento da página soma energia; ela some devagar e a marca volta com ela.
  let energiaDaRolagem = 0
  let cursor = { x: -9999, y: -9999, ativo: false }

  const medir = () => {
    if (area) {
      const a = area.getBoundingClientRect(), pai = (canvas.parentElement ?? canvas).getBoundingClientRect()
      const estilo = { left: `${a.left - pai.left}px`, top: `${a.top - pai.top}px`, width: `${a.width}px`, height: `${a.height}px` }
      Object.assign(canvas.style, estilo)
    }
    const posicao = imagem.getBoundingClientRect(), tela = canvas.getBoundingClientRect()
    caixaDaImagem = { x: posicao.left - tela.left, y: posicao.top - tela.top, w: posicao.width || canvas.clientWidth, h: posicao.height || canvas.clientHeight }
    // Até 2x: em telas de alta densidade (notebooks e celulares) as bordas da marca ficam nítidas, sem serrilhado.
    const d = Math.min(janela.devicePixelRatio || 1, medidor.nivel >= 1 ? 1 : 2)
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * d))
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * d))
    desenhar(0)
  }

  function desenhar(dt: number) {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (w < 2 || h < 2) return
    const d = canvas.width / w
    g!.setTransform(d, 0, 0, d, 0, 0)
    g!.imageSmoothingEnabled = true
    g!.imageSmoothingQuality = 'high'
    g!.clearRect(0, 0, w, h)
    const sc = escala()
    const caixa = canvas.getBoundingClientRect()
    const px = cursor.x - caixa.left, py = cursor.y - caixa.top
    const { x: ox, y: oy, w: iw, h: ih } = caixaDaImagem
    const cx = ox + iw / 2, cy = oy + ih / 2
    if (config.efeitoVisual && config.efeitoVisual !== 'fragmentacao') {
      const fase = semMovimento ? 0 : tempo
      const flutuar = config.efeitoVisual === 'flutuacao' && !semMovimento ? Math.sin(fase * 1.8) * Math.min(14, ih * .06) : 0
      const pulso = config.efeitoVisual === 'pulsacao' && !semMovimento ? 1 + Math.sin(fase * 2) * .035 : 1
      g!.save()
      if (config.efeitoVisual === 'revelacao' && !semMovimento) {
        g!.beginPath()
        g!.rect(ox, oy, iw * suave(fase / 1.8), ih)
        g!.clip()
      }
      g!.translate(cx, cy + flutuar)
      g!.scale(pulso, pulso)
      g!.drawImage(imagem, -iw / 2, -ih / 2, iw, ih)
      g!.restore()
      return
    }
    const abertura = config.abertura && !semMovimento ? 1 - suave(tempo / 1.38) + Math.sin(Math.PI * suave((tempo - 1.35) / 1.5)) * 0.8 : 0
    const periodo = (((tempo - 4.2) % 10) + 10) % 10
    const podeRomper = !semMovimento && medidor.nivel < 2
    const ciclo = !podeRomper ? 0
      : config.rupturaNaRolagem ? energiaDaRolagem * 0.29
      : config.ruptura && tempo > 4.2 ? Math.pow(Math.max(0, Math.sin(periodo / 10 * Math.PI)), 8) * 0.29 : 0
    const proximo = config.repulsao && cursor.ativo && px > ox - 80 && px < ox + iw + 80 && py > oy - 70 && py < oy + ih + 70
    const agitada = abertura > 0.003 || ciclo > 0.018 || proximo || malha.some((f) => Math.hypot(f.dx, f.dy) > 1.1)
    if (!agitada) { g!.drawImage(imagem, ox, oy, iw, ih); return }

    const forcaCursor = (config.forca / 70) * 1250, raio = config.raio
    for (const f of malha) {
      const xx = ox + f.x * sc, yy = oy + f.y * sc
      const ex = xx - cx, ey = yy - cy, dist = Math.hypot(ex, ey) || 1
      const peso = suave(1 - Math.hypot(f.x - centroDaExplosao.x, f.y - centroDaExplosao.y) / raioDaExplosao)
      const empurrao = abertura * f.dist + ciclo * peso * f.dist
      const sx = xx - (ox + centroDaExplosao.x * sc), sy = yy - (oy + centroDaExplosao.y * sc), sd = Math.hypot(sx, sy) || 1
      const forcaDaExplosao = ciclo * peso * f.dist * iw * 0.35
      const alvoX = ex / dist * abertura * f.dist * w * 0.37 + sx / sd * forcaDaExplosao
      const alvoY = ey / dist * abertura * f.dist * h * 0.3 + sy / sd * forcaDaExplosao
      const rx = xx + f.dx - px, ry = yy + f.dy - py, dd = Math.hypot(rx, ry) || 1
      const repulsao = proximo && dd < raio ? Math.pow(1 - dd / raio, 1.6) * forcaCursor : 0
      if (dt) {
        // Mola em direção ao alvo + empurrão do cursor: os pedaços voltam sem solavancos.
        f.vx += (alvoX - f.dx) * 15 * dt + rx / dd * repulsao * dt
        f.vy += (alvoY - f.dy) * 15 * dt + ry / dd * repulsao * dt
        const amortecimento = Math.exp(-5.5 * dt)
        f.vx *= amortecimento; f.vy *= amortecimento
        f.dx += f.vx * dt; f.dy += f.vy * dt
      }
      g!.save()
      g!.translate(xx + f.dx, yy + f.dy)
      g!.rotate(f.giro * (empurrao + Math.min(0.15, Math.hypot(f.dx, f.dy) / 350)))
      g!.scale(sc, sc)
      g!.beginPath()
      for (let j = 0; j < 6; j += 2) {
        const x = (f.p[j] - f.x) * 1.025, y = (f.p[j + 1] - f.y) * 1.025
        j ? g!.lineTo(x, y) : g!.moveTo(x, y)
      }
      g!.closePath()
      g!.clip()
      g!.drawImage(imagem, -f.x, -f.y)
      g!.restore()
    }
  }

  const passo = (agora: number) => {
    quadro = 0
    if (pausado || documento.hidden || !visivel) return
    if (ultimo && medidor.registrar(agora - ultimo)) {
      if (medidor.nivel >= 3) {
        // Aparelho sem fôlego: a marca volta inteira e fica parada (o botão "Reconstruir" ainda a anima).
        tempo = 6
        for (const f of malha) { f.dx = f.dy = f.vx = f.vy = 0 }
        desenhar(0)
        pausado = true
        return
      }
      medir() // nova resolução
    }
    const dt = ultimo ? Math.min(0.035, (agora - ultimo) / 1000) : 0.016
    ultimo = agora; tempo += dt
    energiaDaRolagem = energiaDaRolagem < 0.002 ? 0 : energiaDaRolagem * Math.exp(-dt / 2.5)
    desenhar(dt)
    quadro = janela.requestAnimationFrame(passo)
  }
  const rodar = () => { if (!quadro && !pausado && visivel && !documento.hidden) quadro = janela.requestAnimationFrame(passo) }

  // Em captura porque 'scroll' não sobe até a janela quando a rolagem acontece dentro de um elemento (rolagem lateral).
  const aoRolar = () => { if (config.rupturaNaRolagem && !semMovimento) { energiaDaRolagem = Math.min(1, energiaDaRolagem + 0.07); rodar() } }
  const aoMover = (e: PointerEvent) => { if (e.pointerType !== 'touch') cursor = { x: e.clientX, y: e.clientY, ativo: true } }
  const aoSair = () => { cursor.ativo = false }
  const aoMudarVisibilidade = () => { ultimo = 0; rodar() }
  const redimensionamento = new ResizeObserver(medir)
  const visibilidade = new IntersectionObserver((e) => {
    visivel = e[0].isIntersecting
    ultimo = 0
    if (visivel) { desenhar(0); rodar() }
  }, { rootMargin: '60px' })
  redimensionamento.observe(area ?? canvas)
  redimensionamento.observe(imagem)
  visibilidade.observe(canvas)
  janela.addEventListener('pointermove', aoMover, { passive: true })
  janela.addEventListener('scroll', aoRolar, { passive: true, capture: true })
  janela.addEventListener('blur', aoSair)
  documento.addEventListener('visibilitychange', aoMudarVisibilidade)
  medir()

  return {
    reconstruir() {
      tempo = 0; ultimo = 0; energiaDaRolagem = 0
      for (const f of malha) { f.dx = f.dy = f.vx = f.vy = 0 }
      pausado = false
      rodar()
    },
    alternarPausa() {
      pausado = !pausado
      if (pausado) { janela.cancelAnimationFrame(quadro); quadro = 0 } else { ultimo = 0; rodar() }
      return pausado
    },
    parar() {
      if (quadro) janela.cancelAnimationFrame(quadro)
      redimensionamento.disconnect(); visibilidade.disconnect()
      janela.removeEventListener('pointermove', aoMover)
      janela.removeEventListener('scroll', aoRolar, { capture: true })
      janela.removeEventListener('blur', aoSair)
      documento.removeEventListener('visibilitychange', aoMudarVisibilidade)
    },
  }
}
