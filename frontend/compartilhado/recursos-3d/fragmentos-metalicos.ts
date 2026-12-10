import {FORMA_POR_ID,formaValida,normalizarMistura,type FormaDeParticula} from './catalogo-de-particulas'
// Fragmentos metálicos: campo de cacos 3D desenhado em Canvas 2D (mesma técnica do protótipo G3 Precision).
// Este arquivo é usado pelo editor e pelo site publicado, então o que a pessoa vê na prévia é o que é publicado.

export type ComportamentoDoCursor = 'repulsao' | 'atracao' | 'esticar' | 'orbitar' | 'nenhum'

export interface ConfigDeFragmentos {
  // 'imagem' desenha a imagem que a pessoa importou (PNG, WebP ou SVG) em vez de uma forma pronta.
  forma: FormaDeParticula
  formas?: FormaDeParticula[]
  recorteImagem?: boolean
  // Só vale com forma 'imagem': endereço data: da imagem já reduzida pelo editor.
  imagem?: string
  distribuicao: 'livre' | 'bordas' | 'centro'
  ativo: boolean
  quantidade: number // 10 a 200
  tamanhoMinimo: number // 2 a 30 px
  tamanhoMaximo: number // 6 a 60 px
  cor: string // cor do material, #rrggbb
  intensidadeMetalica: number // 0 a 100
  velocidade: number // 0 a 100
  profundidade: number // 0 a 100
  transparencia: number // 0 a 100 (quanto os fragmentos ficam transparentes)
  rotacao: number // 0 a 100 (o quanto a partícula gira enquanto flutua)
  comportamento: ComportamentoDoCursor
  raio: number // 40 a 400 px
  forca: number // 0 a 100
  protegerConteudo: boolean
  // Quantos fragmentos giram em volta do centro da área (onde fica a marca), como numa halo; os demais flutuam soltos.
  orbita: number // 0 a 100
}

export const FRAGMENTOS_PADRAO: ConfigDeFragmentos = {
  forma: 'metal',
  distribuicao: 'livre',
  ativo: false,
  quantidade: 65,
  tamanhoMinimo: 4,
  tamanhoMaximo: 22,
  cor: '#7fb9b6',
  intensidadeMetalica: 85,
  velocidade: 20,
  profundidade: 60,
  transparencia: 20,
  rotacao: 35,
  comportamento: 'repulsao',
  raio: 140,
  forca: 75,
  protegerConteudo: true,
  orbita: 0,
}

const COR_VALIDA = /^#[0-9a-f]{6}$/i
// A partícula importada viaja dentro do documento do site: só data: de imagem, e pequeno.
const ENDERECO_DE_PARTICULA = /^data:image\/(png|webp|svg\+xml)[;,]/i
const LIMITE_DA_PARTICULA = 650_000

function numero(valor: unknown, minimo: number, maximo: number, padrao: number) {
  const n = typeof valor === 'number' && Number.isFinite(valor) ? valor : padrao
  return Math.max(minimo, Math.min(maximo, n))
}

// Aceita qualquer valor vindo do site salvo e devolve uma configuração segura e completa.
export function normalizarFragmentos(valor: unknown): ConfigDeFragmentos {
  const v = (valor && typeof valor === 'object' ? valor : {}) as Partial<Record<keyof ConfigDeFragmentos, unknown>>
  const minimo = numero(v.tamanhoMinimo, 2, 30, FRAGMENTOS_PADRAO.tamanhoMinimo)
  const maximo = Math.max(minimo + 2, numero(v.tamanhoMaximo, 6, 60, FRAGMENTOS_PADRAO.tamanhoMaximo))
  return {
    forma: formaValida(v.forma)?v.forma:'metal',
    ...(normalizarMistura(v.formas).length?{formas:normalizarMistura(v.formas)}:{}),
    recorteImagem:v.recorteImagem===true,
    // Só entra imagem com data: de imagem dentro do tamanho: endereço externo ou arquivo gigante são descartados.
    // Forma 'imagem' sem imagem válida não desenha nada; o editor mostra o campo para importar.
    ...(typeof v.imagem === 'string' && ENDERECO_DE_PARTICULA.test(v.imagem) && v.imagem.length <= LIMITE_DA_PARTICULA
      ? { imagem: v.imagem }
      : {}),
    distribuicao: v.distribuicao==='bordas'||v.distribuicao==='centro'?v.distribuicao:'livre',
    ativo: v.ativo === true,
    quantidade: Math.round(numero(v.quantidade, 10, 200, FRAGMENTOS_PADRAO.quantidade)),
    tamanhoMinimo: minimo,
    tamanhoMaximo: maximo,
    cor: typeof v.cor === 'string' && COR_VALIDA.test(v.cor) ? v.cor : FRAGMENTOS_PADRAO.cor,
    intensidadeMetalica: numero(v.intensidadeMetalica, 0, 100, FRAGMENTOS_PADRAO.intensidadeMetalica),
    velocidade: numero(v.velocidade, 0, 100, FRAGMENTOS_PADRAO.velocidade),
    profundidade: numero(v.profundidade, 0, 100, FRAGMENTOS_PADRAO.profundidade),
    transparencia: numero(v.transparencia, 0, 100, FRAGMENTOS_PADRAO.transparencia),
    rotacao: numero(v.rotacao, 0, 100, FRAGMENTOS_PADRAO.rotacao),
    comportamento: v.comportamento === 'atracao' || v.comportamento === 'esticar' || v.comportamento === 'orbitar' || v.comportamento === 'nenhum' ? v.comportamento : 'repulsao',
    raio: Math.round(numero(v.raio, 40, 400, FRAGMENTOS_PADRAO.raio)),
    forca: numero(v.forca, 0, 100, FRAGMENTOS_PADRAO.forca),
    protegerConteudo: v.protegerConteudo !== false,
    orbita: Math.round(numero(v.orbita, 0, 100, FRAGMENTOS_PADRAO.orbita)),
  }
}

interface Fragmento {
  u: number; v: number // posição base, de 0 a 1
  x: number; y: number; vx: number; vy: number // deslocamento causado pelo cursor
  r: number; a: number; b: number; c: number; giro: number; fase: number; fundo: number; fina: boolean
}

// Gerador determinístico: o mesmo site desenha o mesmo campo no editor e na publicação.
function sorteio(semente: number) {
  let s = semente >>> 0
  return () => { s = (1664525 * s + 1013904223) >>> 0; return s / 4294967296 }
}

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

function rgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function criarFragmentos(config: ConfigDeFragmentos): Fragmento[] {
  const sorte = sorteio(93)
  return Array.from({ length: config.quantidade }, () => ({
    u: sorte(), v: sorte(), x: 0, y: 0, vx: 0, vy: 0,
    r: config.tamanhoMinimo + Math.pow(sorte(), 2.3) * (config.tamanhoMaximo - config.tamanhoMinimo),
    a: sorte() * 6.28, b: sorte() * 6.28, c: sorte() * 6.28, giro: (sorte() - 0.5) * 0.5,
    fase: sorte() * 6.28, fundo: 0.35 + sorte() * 0.65, fina: sorte() < 0.3,
  }))
}

// Cada caco é um tetraedro girando; cada face recebe um reflexo diferente (escuro, cor do material, brilho).
function desenharFragmento(g: CanvasRenderingContext2D, p: Fragmento, x: number, y: number, t: number, config: ConfigDeFragmentos, alfa: number, particula: HTMLImageElement | null) {
  if(config.forma==='imagem'){
    // A imagem importada gira no próprio centro e guarda a proporção original: nada de esticar.
    if (!particula || !particula.naturalWidth || !particula.naturalHeight) return
    const lado = Math.max(6, p.r * 2)
    const razao = particula.naturalWidth / particula.naturalHeight
    const largura = razao >= 1 ? lado : lado * razao
    const altura = razao >= 1 ? lado / razao : lado
    g.save();g.translate(x,y);g.rotate(p.a + t * ((Number.isFinite(config.rotacao) ? config.rotacao : 35) / 100) * 2.4);g.globalAlpha=alfa
    if(config.recorteImagem){
      const w=particula.naturalWidth/3,h=particula.naturalHeight/3
      const col=Math.min(2,Math.floor(p.u*3)),lin=Math.min(2,Math.floor(p.v*3))
      g.drawImage(particula,col*w,lin*h,w,h,-largura/2,-altura/2,largura,altura)
    }else g.drawImage(particula,-largura/2,-altura/2,largura,altura)
    g.restore();return
  }
  if(config.forma!=='metal'){
    g.save();g.translate(x,y);g.rotate(p.a+t*config.rotacao/100);g.globalAlpha=alfa;g.fillStyle=config.cor;g.strokeStyle=config.cor
    const r=p.r*.8
    const lados:Partial<Record<FormaDeParticula,number>>={quadrado:4,triangulo:3,losango:4,hexagono:6,estrela:10,brilho:8}
    const n=lados[config.forma]
    if(n){
      g.beginPath()
      for(let i=0;i<n;i++){
        const raio=(config.forma==='estrela'||config.forma==='brilho')&&i%2?r*.4:r
        const a=i*2*Math.PI/n-Math.PI/2+(config.forma==='quadrado'?Math.PI/4:0)
        const px=Math.cos(a)*raio,py=Math.sin(a)*raio
        if(i)g.lineTo(px,py);else g.moveTo(px,py)
      }
      g.closePath();g.fill()
    }else if(config.forma==='circulo'||config.forma==='anel'||config.forma==='bolha'){
      g.beginPath();g.arc(0,0,r,0,Math.PI*2)
      if(config.forma==='circulo')g.fill();else {g.lineWidth=Math.max(1,r*.16);g.stroke();if(config.forma==='bolha'){g.globalAlpha*=.24;g.fill()}}
    }else if(config.forma==='pixel'||config.forma==='confete'){
      g.fillRect(-r,-r*.35,2*r,config.forma==='pixel'?r*1.5:r*.7)
    }else{
      g.font=Math.max(10,p.r*1.85)+'px "Segoe UI Emoji", "Noto Color Emoji", sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(FORMA_POR_ID[config.forma].icone,0,0)
    }
    g.restore();return
  }
  const ax = p.a + t * p.giro, ay = p.b + t * 0.24, az = p.c + t * 0.14
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
  const vertices = p.fina
    ? [[-0.36, -1.25, -0.1], [0.47, -0.25, -0.18], [-0.2, 1.2, -0.2], [0.02, -0.05, 0.62]]
    : [[-0.7, -0.45, -0.15], [0.9, -0.15, -0.18], [-0.2, 1, -0.2], [-0.12, -0.05, 0.65]]
  const girados = vertices.map(([a, b, c]) => {
    const d = b * ca - c * sa, e = b * sa + c * ca
    const f = a * cb + e * sb, h = -a * sb + e * cb
    return [f * cc - d * sc, f * sc + d * cc, h]
  })
  const faces = [[0, 1, 2], [0, 3, 1], [1, 3, 2], [2, 3, 0]]
    .map((ids) => ({ ids, z: ids.reduce((s, i) => s + girados[i][2], 0) / 3 }))
    .sort((m, n) => m.z - n.z)
  const metal = config.intensidadeMetalica / 100
  const base = rgb(config.cor)
  const escuro = base.map((c) => Math.round(c * 0.28))
  const claro = base.map((c) => Math.round(c + (255 - c) * (0.55 + metal * 0.35)))
  const profundidade = config.profundidade / 100
  g.save()
  g.translate(x, y)
  g.globalAlpha = alfa
  for (const face of faces) {
    const [A, B, C] = face.ids.map((i) => girados[i])
    const nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1])
    const ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2])
    const nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
    const norma = Math.hypot(nx, ny, nz) || 1
    // Quanto maior a intensidade metálica, mais o contraste entre faces escuras e faces espelhadas.
    const k = limitar(((nx * 0.34 - ny * 0.64 + nz * 0.69) / norma) * (0.35 + metal * 0.65) + 0.5, 0, 1)
    const mix = (de: number[], para: number[], u: number) => de.map((c, i) => Math.round(c + (para[i] - c) * u))
    const cor = k < 0.65 ? mix(escuro, base, k / 0.65) : mix(base, claro, (k - 0.65) / 0.35)
    const pontos = face.ids.map((i) => {
      const [a, b, z] = girados[i]
      const perspectiva = 1 + z * 0.11 * (0.4 + profundidade)
      return [a * p.r * perspectiva, b * p.r * perspectiva]
    })
    const grad = g.createLinearGradient(-p.r, -p.r, p.r, p.r)
    grad.addColorStop(0, `rgb(${cor.map((c) => Math.min(255, c + 32)).join(',')})`)
    grad.addColorStop(0.48, `rgb(${cor.join(',')})`)
    grad.addColorStop(1, `rgb(${cor.map((c) => Math.max(0, c - 23)).join(',')})`)
    g.beginPath()
    pontos.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)))
    g.closePath()
    g.fillStyle = grad
    g.fill()
    g.strokeStyle = `rgba(${claro.join(',')},0.26)`
    g.lineWidth = 0.45
    g.stroke()
  }
  g.restore()
}

// Mede quanto tempo cada quadro leva e sobe o nível de economia quando o aparelho não acompanha.
// Nível 0 = normal; 1 = menos fragmentos e resolução 1x; 2 = ainda menos e sem a ruptura da marca;
// 3 = para de animar e deixa um quadro parado. O nível só sobe: aparelho que engasgou não volta a pesar.
export function criarMedidorDeQuadros() {
  let media = 16, quadros = 0, nivel = 0
  return {
    get nivel() { return nivel },
    // Devolve true quando o nível mudou.
    registrar(milissegundos: number) {
      media = media * 0.9 + Math.min(200, milissegundos) * 0.1
      quadros += 1
      if (quadros < 10) return false // os primeiros quadros incluem decodificação de imagem
      const limites = [40, 70, 130]
      if (nivel >= limites.length || media <= limites[nivel]) return false
      nivel += 1
      media = 16; quadros = 0
      return true
    },
  }
}

const SELETOR_PROTEGIDO = 'h1,h2,h3,h4,p,li,a,button,input,textarea,select,img,video,figure,table,label,nav,.site-renderer__marca'

interface OpcoesDoCampo {
  // Preferência de movimento reduzido: desenha um quadro estático e não anima.
  semMovimento: boolean
}

// Liga o campo a um canvas posicionado dentro de `area`. Devolve a função que desliga tudo.
export function iniciarFragmentos(canvas: HTMLCanvasElement, area: HTMLElement, config: ConfigDeFragmentos, opcoes: OpcoesDoCampo) {
  const g = canvas.getContext('2d')
  if (!g) return () => {}
  const fragmentos = criarFragmentos(config)
  const mistura=normalizarMistura(config.formas)
  const variantes=mistura.map(forma=>({...config,forma}))
  // Partícula importada: o data: já é o arquivo, então nada tainta o canvas (o hit-test por pixel continua).
  // Se a imagem não carregar, o campo simplesmente fica sem partículas: nenhum quadro quebra.
  let particula: HTMLImageElement | null = null
  let desligado = false
  if ((config.forma === 'imagem' || config.formas?.includes('imagem')) && config.imagem) {
    const imagem = new Image()
    imagem.onload = () => { if (desligado) return; particula = imagem; desenhar(0) }
    imagem.onerror = () => { if (!desligado) particula = null }
    imagem.src = config.imagem
  }
  let largura = 1, altura = 1, escalaDaTela = 1
  let visivel = false, quadro = 0, ultimo = 0, tempo = opcoes.semMovimento ? 5 : 0
  let cursor = { x: -9999, y: -9999, ativo: false }
  let protegidas: DOMRect[] = []
  let proximaLeitura = 0
  let parado = false
  const medidor = criarMedidorDeQuadros()

  const medir = () => {
    largura = area.clientWidth; altura = area.clientHeight
    // Limita a resolução: telas muito densas não ganham nada com mais pixels aqui.
    // Páginas longas também: no máximo ~4 milhões de pixels por canvas.
    escalaDaTela = Math.min(window.devicePixelRatio || 1, medidor.nivel >= 1 ? 1 : 1.65, Math.sqrt(4_000_000 / Math.max(1, largura * altura)))
    canvas.width = Math.max(1, Math.round(largura * escalaDaTela))
    canvas.height = Math.max(1, Math.round(altura * escalaDaTela))
    desenhar(0)
  }

  const lerAreasProtegidas = () => {
    protegidas = config.protegerConteudo
      ? Array.from(area.querySelectorAll(SELETOR_PROTEGIDO)).filter((el) => !el.closest('.site-marca') && !el.querySelector('.site-marca')).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
      : []
  }

  function desenhar(dt: number) {
    if (largura < 2 || altura < 2) return
    g!.setTransform(escalaDaTela, 0, 0, escalaDaTela, 0, 0)
    g!.clearRect(0, 0, largura, altura)
    const caixa = area.getBoundingClientRect()
    const agora = performance.now()
    if (agora > proximaLeitura) { lerAreasProtegidas(); proximaLeitura = agora + 400 }
    const celular = largura < 701
    const economia = [1, 0.5, 0.25, 0.25][medidor.nivel]
    const total = Math.ceil((celular ? Math.ceil(fragmentos.length * 0.58) : fragmentos.length) * economia)
    const ritmo = config.velocidade / 20
    const t = tempo
    const px = cursor.x - caixa.left, py = cursor.y - caixa.top
    const sinal = config.comportamento === 'atracao' ? -1 : 1
    const forca = config.comportamento === 'nenhum' || config.comportamento === 'esticar' ? 0 : config.forca / 75 * 1800
    for (let i = 0; i < total; i++) {
      const p = fragmentos[i]
      let x0 = p.u * largura + Math.sin(t * 0.19 * ritmo + p.fase) * 26
      let y0 = p.v * altura + Math.cos(t * 0.23 * ritmo + p.fase) * 22
      if(config.distribuicao==='centro'){x0=largura*.25+x0*.5;y0=altura*.25+y0*.5}
      else if(config.distribuicao==='bordas'){if(p.u<.5)x0*=.3;else x0=largura*.7+x0*.3}
      const naOrbita = i < config.orbita
      if (naOrbita) {
        // Halo em volta da marca: elipse lenta, sempre do mesmo lado do logotipo.
        const angulo = p.fase + t * 0.042 * ritmo
        x0 = largura * 0.5 + Math.cos(angulo) * largura * (0.28 + 0.2 * p.u)
        y0 = altura * (celular ? 0.37 : 0.4) + Math.sin(angulo) * altura * (0.18 + 0.17 * p.v)
      }
      if (dt) {
        // Campo magnético: empurra (ou puxa) dentro do raio; a mola devolve o fragmento sem solavancos.
        const dx = x0 + p.x - px, dy = y0 + p.y - py, d = Math.hypot(dx, dy) || 1
        const empurrao = cursor.ativo && d < config.raio ? Math.pow(1 - d / config.raio, 1.65) * forca * p.fundo * sinal : 0
        const orbitar = config.comportamento === 'orbitar'
        p.vx += ((orbitar ? -dy : dx) / d * empurrao - p.x * 0.9) * dt
        p.vy += ((orbitar ? dx : dy) / d * empurrao - p.y * 0.9) * dt
        const amortecimento = Math.exp(-3.5 * dt)
        p.vx *= amortecimento; p.vy *= amortecimento
        p.x += p.vx * dt; p.y += p.vy * dt
      }
      const sx = x0 + p.x, sy = y0 + p.y
      // Texto, botões e imagens ficam livres: o fragmento não é desenhado em cima deles.
      if (protegidas.some((b) => sx > b.left - caixa.left - 12 && sx < b.right - caixa.left + 12 && sy > b.top - caixa.top - 12 && sy < b.bottom - caixa.top + 12)) continue
      let alfa = (1 - config.transparencia / 100) * (0.55 + p.fundo * 0.45)
      // Com órbita ligada, a parte de baixo (títulos e textos) fica limpa.
      if (config.orbita > 0 && sy > altura * 0.64) alfa *= 0.13
      const desenho=()=>desenharFragmento(g!, p, sx, sy, t * ritmo, variantes.length?variantes[i%variantes.length]:config, alfa, particula)
      const distancia=Math.hypot(sx-px,sy-py)
      if(!opcoes.semMovimento&&config.comportamento==='esticar'&&cursor.ativo&&distancia<config.raio&&config.forca>0){
        const alongar=1+Math.pow(1-distancia/config.raio,1.5)*config.forca/100*1.8
        const angulo=Math.atan2(sy-py,sx-px)
        g!.save();g!.translate(sx,sy);g!.rotate(angulo);g!.scale(alongar,1/Math.sqrt(alongar));g!.rotate(-angulo);g!.translate(-sx,-sy);desenho();g!.restore()
      }else desenho()
    }
  }

  const passo = (agora: number) => {
    quadro = 0
    if (!visivel || document.hidden || opcoes.semMovimento || parado) return
    if (ultimo && medidor.registrar(agora - ultimo)) {
      if (medidor.nivel >= 3) { parado = true; desenhar(0); return }
      medir() // nova resolução
    }
    const dt = ultimo ? Math.min(0.035, (agora - ultimo) / 1000) : 0.016
    ultimo = agora; tempo += dt
    desenhar(dt)
    quadro = requestAnimationFrame(passo)
  }
  const rodar = () => { if (!quadro && visivel && !document.hidden && !opcoes.semMovimento && !parado) quadro = requestAnimationFrame(passo) }

  const aoMoverCursor = (e: PointerEvent) => { if (e.pointerType !== 'touch') cursor = { x: e.clientX, y: e.clientY, ativo: true } }
  const aoSairDoCursor = () => { cursor.ativo = false }
  const aoMudarVisibilidade = () => { ultimo = 0; rodar() }

  const observadorDeTamanho = new ResizeObserver(medir)
  const observadorDeVisibilidade = new IntersectionObserver((entradas) => {
    visivel = entradas[0].isIntersecting
    ultimo = 0
    if (visivel) { desenhar(0); rodar() }
  }, { rootMargin: '60px' })
  observadorDeTamanho.observe(area)
  observadorDeVisibilidade.observe(area)
  window.addEventListener('pointermove', aoMoverCursor, { passive: true })
  window.addEventListener('blur', aoSairDoCursor)
  document.documentElement.addEventListener('pointerleave', aoSairDoCursor)
  document.addEventListener('visibilitychange', aoMudarVisibilidade)
  medir()

  return () => {
    desligado = true
    particula = null
    if (quadro) cancelAnimationFrame(quadro)
    observadorDeTamanho.disconnect()
    observadorDeVisibilidade.disconnect()
    window.removeEventListener('pointermove', aoMoverCursor)
    window.removeEventListener('blur', aoSairDoCursor)
    document.documentElement.removeEventListener('pointerleave', aoSairDoCursor)
    document.removeEventListener('visibilitychange', aoMudarVisibilidade)
  }
}
