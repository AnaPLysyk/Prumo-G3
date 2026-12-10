import { useEffect, useRef } from 'react'
import type { ConfigDoFluxo } from './movimento-continuo-do-site'

// Cascata contínua: a foto de abertura (mão e copo) é desenhada como está até a linha de corte e, dali para baixo,
// o líquido continua em canvas 2D, com a textura se movendo para baixo, até passar do fim da tela.
// É imagem + canvas: não há simulação física em 3D.

const LARGURA_DA_FOTO = 600
const maosNaEdicao = new WeakMap<HTMLCanvasElement,{imagem:HTMLImageElement;matriz:DOMMatrix}>()
export function atingiuMaoDaCascata(tela:HTMLCanvasElement,x:number,y:number){
  const mao=maosNaEdicao.get(tela)
  if(!mao)return false
  try{
    const p=mao.matriz.inverse().transformPoint({x,y})
    const escala=mao.imagem.naturalWidth/LARGURA_DA_FOTO
    const sx=Math.floor(p.x*escala),sy=Math.floor(p.y*escala)
    if(sx<0||sy<0||sx>=mao.imagem.naturalWidth||sy>=mao.imagem.naturalHeight)return false
    const teste=tela.ownerDocument.createElement('canvas');teste.width=1;teste.height=1
    const g=teste.getContext('2d');if(!g)return false
    g.drawImage(mao.imagem,sx,sy,1,1,0,0,1,1)
    return g.getImageData(0,0,1,1).data[3]>32
  }catch{return false}
}
// Linha em que a cauda assume a largura e o caminho do protótipo aprovado (a fita antes disso segue as bordas medidas na foto).
const CAUDA_DESDE = 426
const suave = (a: number, b: number, v: number) => {
  const q = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return q * q * (3 - 2 * q)
}

type Limites = { esquerda: number; direita: number }

function lerLimites(config: ConfigDoFluxo): (linha: number) => Limites {
  const pares = Math.floor(config.limites.length / 2)
  if (pares < 2) return () => ({ esquerda: 262, direita: 338 })
  return (linha) => {
    const k = Math.max(0, Math.min(pares - 2, linha - config.limitesInicio))
    const i = Math.floor(k)
    const f = k - i
    const a = config.limites
    return {
      esquerda: a[i * 2] + (a[(i + 1) * 2] - a[i * 2]) * f,
      direita: a[i * 2 + 1] + (a[(i + 1) * 2 + 1] - a[i * 2 + 1]) * f,
    }
  }
}

export function CascataContinua({ imagem, config, pausado, modoEdicao = false, idEdicao }: { imagem: string; config: ConfigDoFluxo; pausado: boolean; modoEdicao?: boolean; idEdicao?: string }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const pausadoRef = useRef(pausado)
  const repintar = useRef<() => void>(() => {})
  pausadoRef.current = pausado

  useEffect(() => { if (pausado) repintar.current() }, [pausado])

  useEffect(() => {
    const canvas = tela.current
    const ctx = canvas?.getContext('2d', { alpha: true })
    if (!canvas || !ctx) return
    const janela = canvas.ownerDocument.defaultView ?? window
    const documento = canvas.ownerDocument
    const moldura = canvas.closest<HTMLElement>('.site-editor__moldura, #prumo-emulador-conteudo')
    const raiz = canvas.closest<HTMLElement>('.site-renderer')
    const rolagemAtual = () => moldura && raiz ? Math.max(0, moldura.getBoundingClientRect().top - raiz.getBoundingClientRect().top) : janela.scrollY
    const foto = new janela.Image()
    const textura = new janela.Image()
    const mao = config.imagemMao ? new janela.Image() : null
    const totalDeImagens = mao ? 3 : 2
    const corte = config.corte
    const limitesDe = lerLimites(config)
    const velocidade = Math.max(0, config.velocidade) / 100
    let W = 0, H = 0, dpr = 1, t = 0, ultimo = 0, quadro = 0, carregadas = 0, vivo = true
    // Se o aparelho for lento, as fatias ficam mais grossas (nunca voltam a ficar finas): a cascata continua fluida.
    let grossura = 1, tempoMedioDoQuadro = 16

    const movimento = (tempo: number) => ({
      angulo: 0.004 * Math.sin(tempo * 0.66) + 0.003 * Math.sin(tempo * 0.31),
      dy: 0.75 * Math.sin(tempo * 0.65),
      dx: -5 + 0.55 * Math.sin(tempo * 0.49),
    })

    // A foto e a continuação dividem o mesmo ponto de giro, por isso a geometria usa as mesmas coordenadas.
    function geometria(a: number, sx: number, tempo: number, m: ReturnType<typeof movimento>) {
      const b = limitesDe(Math.min(a, CAUDA_DESDE + 54))
      const larguraOriginal = b.direita - b.esquerda + 2
      const centroOriginal = (b.esquerda + b.direita) / 2
      const f = suave(CAUDA_DESDE, CAUDA_DESDE + 184, a)
      const percurso = Math.max(0, a - (CAUDA_DESDE + 34))
      const onda = suave(CAUDA_DESDE + 19, CAUDA_DESDE + 194, a)
      const centro = (W / 2) / sx - m.dx + (a - 105) * Math.tan(m.angulo)
      const deriva = onda * (3.2 * Math.sin(percurso * 0.009 - tempo * 1.3) + 1.5 * Math.sin(percurso * 0.025 - tempo * 2))
      const pescoco = 44 + 3.5 * Math.sin(percurso * 0.019 - tempo * 2) + 1.6 * Math.sin(percurso * 0.043 - tempo * 2.7)
      return { c: centroOriginal * (1 - f) + (centro + deriva) * f, w: larguraOriginal * (1 - f) + pescoco * f }
    }

    function gota(x: number, y: number, rx: number, ry: number, angulo: number, alpha: number) {
      ctx!.save()
      ctx!.translate(x, y)
      ctx!.rotate(angulo)
      ctx!.globalAlpha = alpha
      const g = ctx!.createRadialGradient(-rx * 0.32, -ry * 0.42, 0, 0, 0, Math.max(rx, ry) * 1.12)
      g.addColorStop(0, '#f7cbd5'); g.addColorStop(0.12, '#ce7593'); g.addColorStop(0.32, '#9b2b54'); g.addColorStop(0.61, '#590c2a'); g.addColorStop(1, '#250316')
      ctx!.fillStyle = g
      ctx!.beginPath()
      ctx!.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
      ctx!.fill()
      ctx!.restore()
    }

    // ----- Líquido da própria foto escorrendo -----
    // Máscara do líquido (cor escura e avermelhada, a partir de onde o líquido começa), fechada para incluir os reflexos.
    // A cada quadro, duas cópias da foto deslizam pela direção da corrente e se alternam (soma dos pesos = 1, sem emenda);
    // só a parte dentro da máscara é mostrada. O resultado é desenhado por cima da foto parada.
    let camada: HTMLCanvasElement | null = null
    let mascara: HTMLCanvasElement | null = null
    // Só o líquido da foto (o resto fica transparente): o que desliza nunca traz a borda do copo junto.
    let soLiquido: HTMLCanvasElement | null = null
    function prepararMovimento() {
      if (!config.movimentoInterno) return
      const nw = foto.naturalWidth, nh = Math.round((corte * nw) / LARGURA_DA_FOTO)
      const escala = nw / LARGURA_DA_FOTO
      const nova = () => { const c = documento.createElement('canvas'); c.width = nw; c.height = nh; return c }
      const origem = nova(); const go = origem.getContext('2d', { willReadFrequently: true })!
      go.drawImage(foto, 0, 0, nw, nh, 0, 0, nw, nh)
      const dados = go.getImageData(0, 0, nw, nh)
      const d = dados.data
      const linha0 = config.movimentoDesdeLinha * escala, coluna0 = config.movimentoDesdeColuna * escala
      for (let y = 0; y < nh; y++) {
        for (let x = 0; x < nw; x++) {
          const i = (y * nw + x) * 4
          const r = d[i], g = d[i + 1], b = d[i + 2]
          const brilho = 0.3 * r + 0.59 * g + 0.11 * b
          const liquido = y >= linha0 && x >= coluna0 && d[i + 3] > 200 && r > g + 10 && brilho < 120
          d[i] = d[i + 1] = d[i + 2] = 255
          d[i + 3] = liquido ? 255 : 0
        }
      }
      go.putImageData(dados, 0, 0)
      const m = nova(); const gm = m.getContext('2d', { willReadFrequently: true })!
      gm.drawImage(origem, 0, 0)
      // Fechamento (dilata e erode) para os reflexos claros ficarem dentro do líquido; sem suporte a filtro, usa a máscara crua.
      if ('filter' in gm) {
        const passar = (raio: number, limiar: number) => {
          const t = nova(); const gt = t.getContext('2d', { willReadFrequently: true })!
          gt.filter = `blur(${raio}px)`; gt.drawImage(m, 0, 0); gt.filter = 'none'
          const im = gt.getImageData(0, 0, nw, nh); const p = im.data
          for (let i = 3; i < p.length; i += 4) p[i] = p[i] > limiar ? 255 : 0
          gm.clearRect(0, 0, nw, nh); gm.putImageData(im, 0, 0)
        }
        passar(Math.max(4, nw / 90), 20)
        passar(Math.max(4, nw / 90), 235)
        // Borda suave, para o trecho em movimento se misturar com a foto parada.
        const t = nova(); const gt = t.getContext('2d')!
        gt.filter = `blur(${Math.max(1.5, nw / 400)}px)`; gt.drawImage(m, 0, 0)
        gm.clearRect(0, 0, nw, nh); gm.drawImage(t, 0, 0)
      }
      mascara = m
      const so = nova(); const gs = so.getContext('2d')!
      gs.drawImage(foto, 0, 0, nw, nh, 0, 0, nw, nh)
      gs.globalCompositeOperation = 'destination-in'
      gs.drawImage(m, 0, 0)
      soLiquido = so
      camada = nova()
    }

    function atualizarCamada(tempo: number) {
      if (!camada || !mascara || !soLiquido) return
      const nw = camada.width, nh = camada.height
      const g = camada.getContext('2d')!
      const ciclo = nw / 12 // alcance do deslize antes de reiniciar
      const fase = (((tempo * 38 * (nw / 936)) % ciclo) + ciclo) % ciclo
      const peso = Math.sin((Math.PI * fase) / ciclo) ** 2
      const direcao = [0.42, 0.91]
      g.globalCompositeOperation = 'source-over'
      g.clearRect(0, 0, nw, nh)
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha = peso
      g.drawImage(soLiquido, 0, 0, nw, nh, direcao[0] * fase, direcao[1] * fase, nw, nh)
      const outra = (fase + ciclo / 2) % ciclo
      g.globalAlpha = 1 - peso
      g.drawImage(soLiquido, 0, 0, nw, nh, direcao[0] * outra, direcao[1] * outra, nw, nh)
      g.globalAlpha = 1
      g.globalCompositeOperation = 'destination-in'
      g.drawImage(mascara, 0, 0)
      g.globalCompositeOperation = 'source-over'
    }

    function pintar(tempo: number) {
      if (carregadas < totalDeImagens || !W) return
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx!.clearRect(0, 0, W, H)
      const celular = W <= 800
      const sx = celular ? (W / LARGURA_DA_FOTO) * 1.2 : Math.min(W / LARGURA_DA_FOTO, 2.65)
      const topo = celular ? 46 : 0
      const rolagem = rolagemAtual()
      if (moldura) canvas!.style.top = rolagem + 'px'
      const m = movimento(tempo)
      const iw = foto.naturalWidth / LARGURA_DA_FOTO
      const ih = iw
      ctx!.save()
      ctx!.translate(sx * (35 + m.dx), topo - rolagem + sx * (105 + m.dy))
      ctx!.rotate(m.angulo)
      ctx!.scale(sx, sx)
      ctx!.translate(-35, -105)
      // O limite da imagem e da cascata usa a mesma transformação do desenho.
      if(modoEdicao){
        const matriz=ctx!.getTransform()
        canvas!.dataset.fluxoTransform=[matriz.a,matriz.b,matriz.c,matriz.d,matriz.e,matriz.f].join(',')
        if(mao?.naturalWidth)maosNaEdicao.set(canvas!,{imagem:mao,matriz})
        const ponto=matriz.transformPoint({x:0,y:corte})
        canvas!.dataset.fluxoLimite=String(ponto.y-(matriz.b/matriz.a)*ponto.x)
        canvas!.dataset.fluxoInclinacao=String(matriz.b/matriz.a)
      }
      if (rolagem < topo + (corte + 10) * sx) {
        ctx!.drawImage(foto, 0, 0, foto.naturalWidth, corte * ih, 0, 0, LARGURA_DA_FOTO, corte)
        if (camada) { atualizarCamada(tempo); ctx!.drawImage(camada, 0, 0, camada.width, camada.height, 0, 0, LARGURA_DA_FOTO, corte) }
        if (mao?.naturalWidth) ctx!.drawImage(mao,0,0,mao.naturalWidth,corte*mao.naturalWidth/LARGURA_DA_FOTO,0,0,LARGURA_DA_FOTO,corte)
      }
      // Fatias de 1 pixel perto da foto (onde as duas imagens se misturam) e de 3 pixels no resto: menos chamadas de desenho por quadro.
      const passo = 1 / (dpr * sx)
      const passoGrosso = grossura * passo
      const minY = Math.max(corte, Math.floor((rolagem - topo) / sx - 35))
      const maxY = (rolagem + H - topo) / sx + 35
      for (let a = minY; a < maxY; a += a < corte + 70 ? passo : passoGrosso) {
        const fatia = a < corte + 70 ? passo : passoGrosso
        const g = geometria(a, sx, tempo, m)
        const x = g.c - g.w / 2
        // A textura da cauda assume logo depois da borda do copo; a fatia da foto só serve de ponto de partida.
        const mistura = suave(corte, corte + 40, a)
        const origemY = Math.min(CAUDA_DESDE + 3, a)
        const b = limitesDe(origemY)
        const larguraDaFatia = b.direita - b.esquerda + 2
        // Primeiro a mesma fatia da foto (mantém a continuidade), depois a textura em movimento por cima.
        if (mistura < 0.999) {
          ctx!.globalAlpha = 1 - mistura
          ctx!.drawImage(foto, (b.esquerda - 1) * iw, origemY * ih, larguraDaFatia * iw, Math.max(0.8, passo * ih), x, a, g.w, fatia + 0.06)
        }
        // Textura descendo em ciclo de 280 linhas; no fim do ciclo a janela seguinte entra aos poucos, sem emenda.
        const fase = (((a * 1.15 - tempo * 64) % 280) + 280) % 280
        const entra = suave(235, 280, fase)
        const altura = fatia > passo ? 1.6 : 1.15
        ctx!.globalAlpha = mistura
        ctx!.drawImage(textura, 0, 45 + fase, 160, altura, x, a, g.w, fatia + 0.06)
        if (entra > 0) {
          ctx!.globalAlpha = mistura * entra
          ctx!.drawImage(textura, 0, Math.max(0, fase - 235), 160, altura, x, a, g.w, fatia + 0.06)
        }
      }
      ctx!.globalAlpha = 1
      if (config.gotas) {
        for (let i = 0; i < 18; i++) {
          const idade = (tempo * 0.27 + i * 0.193) % 1
          const periodo = 650
          const origem = corte - 36 + (i % 6) * 34
          const deslocamento = i > 7 ? Math.floor(Math.max(0, rolagem / sx - (corte - 26)) / periodo) * periodo : 0
          const a = origem + deslocamento + 80 * idade + 270 * idade * idade
          if (a < minY - 60 || a > maxY + 60) continue
          const g = geometria(a, sx, tempo, m)
          const lado = i % 2 ? 1 : -1
          const r = 1 + (i % 4) * 0.52
          const alpha = suave(0, 0.14, idade) * (1 - suave(0.83, 1, idade)) * 0.7
          gota(g.c + lado * (g.w * 0.55 + 7 + 22 * idade), a, r, r * (1.15 + idade * 0.8), lado * 0.08, alpha)
        }
      }
      ctx!.restore()
    }

    function medir() {
      W = (moldura && raiz?.clientWidth) || moldura?.clientWidth || janela.innerWidth
      H = moldura?.clientHeight || janela.innerHeight
      if (moldura) { canvas!.style.position = 'absolute'; canvas!.style.bottom = 'auto'; canvas!.style.width = W + 'px'; canvas!.style.height = H + 'px' }
      dpr = Math.min(janela.devicePixelRatio || 1, W <= 800 ? 1.25 : 1.5)
      canvas!.width = Math.round(W * dpr)
      canvas!.height = Math.round(H * dpr)
      pintar(t)
    }
    repintar.current = () => pintar(t)

    function laco(agora: number) {
      if (!vivo) return
      // Aba oculta ou pausa: o tempo para e nada é redesenhado (só a rolagem repinta).
      if (!pausadoRef.current && !documento.hidden) {
        const decorrido = agora - (ultimo || agora)
        tempoMedioDoQuadro = tempoMedioDoQuadro * 0.95 + Math.min(200, decorrido) * 0.05
        if (tempoMedioDoQuadro > 45 && grossura < 4) grossura = 4
        else if (tempoMedioDoQuadro > 32 && grossura < 2) grossura = 2
        t += (Math.min(40, decorrido) / 1000) * velocidade
        pintar(t)
      }
      ultimo = agora
      quadro = janela.requestAnimationFrame(laco)
    }

    const aoCarregar = () => { if(!vivo)return; carregadas += 1; if (carregadas === totalDeImagens) { try { prepararMovimento() } catch { camada = null } medir(); quadro = janela.requestAnimationFrame(laco) } }
    foto.onload = aoCarregar
    textura.onload = aoCarregar
    if(mao){mao.onload=aoCarregar;mao.onerror=aoCarregar;mao.src=config.imagemMao!}
    foto.src = imagem
    textura.src = config.texturaLiquido
    const aoRolar = () => pintar(t)
    const observador = moldura && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null
    if (moldura) { observador?.observe(moldura); if(raiz)observador?.observe(raiz); moldura.addEventListener('scroll', aoRolar, { passive: true }); medir() }
    janela.addEventListener('resize', medir)
    janela.addEventListener('scroll', aoRolar, { passive: true })
    return () => {
      vivo = false
      maosNaEdicao.delete(canvas)
      observador?.disconnect()
      moldura?.removeEventListener('scroll', aoRolar)
      janela.cancelAnimationFrame(quadro)
      janela.removeEventListener('resize', medir)
      janela.removeEventListener('scroll', aoRolar)
      repintar.current = () => {}
    }
  }, [imagem, config.texturaLiquido, config.corte, config.limites, config.limitesInicio, config.gotas, config.velocidade, config.movimentoInterno, config.movimentoDesdeColuna, config.movimentoDesdeLinha, config.imagemMao, modoEdicao])

  return <canvas ref={tela} className="site-fluxo-cascata" data-fluxo-edicao={idEdicao} aria-hidden="true" />
}

const EH_VIDEO = /\.(mp4|webm)(\?.*)?$/i

// Mídia (GIF, imagem ou vídeo) que atravessa as seções sem reiniciar: fica numa camada única da página.
export function CamadaDeMidia({ midia, config, pausado, semMovimento, idEdicao }: { midia: string; config: ConfigDoFluxo; pausado: boolean; semMovimento: boolean; idEdicao?: string }) {
  const camada = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const parado = pausado || semMovimento
  const estatica = config.imagemEstatica || ''
  const ehVideo = EH_VIDEO.test(midia)

  useEffect(() => {
    const el = video.current
    if (!el) return
    el.playbackRate = Math.max(0.1, Math.min(4, config.velocidade / 100))
    if (parado) el.pause()
    else void el.play().catch(() => {})
  }, [parado, config.velocidade])

  useEffect(() => {
    const el = camada.current
    if (!el || parado || (!config.movimentoPorRolagem && !config.movimentoPorCursor)) return
    let cursorX = 0, cursorY = 0, quadro = 0
    const atualizar = () => {
      quadro = 0
      const y = -window.scrollY * (config.movimentoPorRolagem / 100) * 0.4 + cursorY
      el.style.setProperty('--fluxo-dx', `${cursorX.toFixed(1)}px`)
      el.style.setProperty('--fluxo-dy', `${y.toFixed(1)}px`)
    }
    const agendar = () => { if (!quadro) quadro = requestAnimationFrame(atualizar) }
    const aoMoverCursor = (e: PointerEvent) => {
      const forca = config.movimentoPorCursor / 100
      cursorX = (e.clientX / window.innerWidth - 0.5) * 60 * forca
      cursorY = (e.clientY / window.innerHeight - 0.5) * 40 * forca
      agendar()
    }
    atualizar()
    window.addEventListener('scroll', agendar, { passive: true })
    window.addEventListener('pointermove', aoMoverCursor, { passive: true })
    return () => {
      cancelAnimationFrame(quadro)
      window.removeEventListener('scroll', agendar)
      window.removeEventListener('pointermove', aoMoverCursor)
      el.style.removeProperty('--fluxo-dx')
      el.style.removeProperty('--fluxo-dy')
    }
  }, [parado, config.movimentoPorRolagem, config.movimentoPorCursor])

  // Pausado sem alternativa estática: a camada some em vez de continuar se mexendo.
  const escondida = parado && !ehVideo && !estatica
  return (
    <div
      ref={camada}
      className="site-fluxo-midia"
      data-fluxo-edicao={idEdicao}
      data-camada={config.camada}
      data-comportamento={config.comportamento}
      aria-hidden="true"
      style={{
        left: `${config.posicaoHorizontal}%`,
        width: `${config.largura}%`,
        opacity: escondida ? 0 : config.opacidade / 100,
      }}
    >
      {ehVideo
        ? <video ref={video} src={midia} autoPlay={!parado} muted loop playsInline preload="metadata" poster={estatica || undefined} />
        : <img src={parado && estatica ? estatica : midia} alt="" loading="lazy" decoding="async" />}
    </div>
  )
}
