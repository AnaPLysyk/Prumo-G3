import { useEffect, useRef } from 'react'

type Props = { cor?: string; escala?: number; pausado: boolean; local?: boolean }

// A fita e os reflexos são desenhados em tempo real. O canvas só ocupa o viewport,
// mesmo em páginas longas, e não bloqueia os controles do site.
export default function FluidoImersivo({ cor, escala, pausado, local = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    const win = canvas?.ownerDocument.defaultView
    if (!canvas || !ctx || !win) return
    const raiz = canvas.closest<HTMLElement>(local ? '.site-renderer__secao' : '.site-renderer')
    const moldura = canvas.closest<HTMLElement>('.site-editor__moldura')
    if (!raiz) return
    const corBase = /^#[0-9a-f]{6}$/i.test(cor ?? '') ? cor! : '#720d36'
    const rgb = [1, 3, 5].map(i => parseInt(corBase.slice(i, i + 2), 16))
    const tom = (luz: number) => 'rgb(' + rgb.map(c => Math.round(luz < 1 ? c * luz : c + (255 - c) * (luz - 1))).join(',') + ')'
    const espessura = Math.max(.4, Math.min(3, (Number(escala) || 100) / 100))
    const reduzido = win.matchMedia('(prefers-reduced-motion: reduce)')
    let quadro = 0, ultimo = -100, ativo = true
    let largura = 0, altura = 0
    function desenhar(ms: number) {
      if (!ativo || !canvas || !ctx || !raiz || !win) return
      const alturaVisivel = Math.min(raiz.clientHeight, moldura?.clientHeight || win.innerHeight)
      if (alturaVisivel > 0 && canvas.style.height !== alturaVisivel + 'px') canvas.style.height = alturaVisivel + 'px'
      const box = canvas.getBoundingClientRect()
      const base = canvas.parentElement?.getBoundingClientRect().top ?? raiz.getBoundingClientRect().top
      const scroll = Math.max(0, box.top - base)
      const w = box.width, h = box.height
      if (!w || !h) return
      const dpr = Math.min(1.5, win.devicePixelRatio || 1)
      if (w !== largura || h !== altura) {
        largura = w; altura = h
        canvas.width = Math.max(1, Math.round(w * dpr))
        canvas.height = Math.max(1, Math.round(h * dpr))
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const t = pausado || reduzido.matches ? 0 : ms / 1000
      const mobile = w < 600
      const origem = w * (mobile ? .93 : .86)
      const raio = Math.min(w * .04, 42) * espessura
      const centro = (y: number) => origem + Math.min(w * .055, 55) * Math.sin(y * .003) + Math.sin(y * .013 - t * 1.8) * raio * .12
      const larguraDoJato = (y: number) => raio * (.65 + .12 * Math.sin(y * .014 - t * 2.7) + .06 * Math.sin(y * .035 - t * 4))
      const inicio = Math.max(0, 130 - scroll)
      // O perfil arredondado e as luzes de estúdio dão volume ao esmalte viscoso.
      if (inicio < h) {
        ctx.globalAlpha = mobile ? .66 : .92
        for (let y = inicio; y < h; y += 2) {
          const p = y + scroll, x = centro(p), r = larguraDoJato(p)
          const onda = Math.sin(p * .026 - t * 4)
          const g = ctx.createLinearGradient(x-r, y, x+r, y)
          g.addColorStop(0, tom(.12))
          g.addColorStop(.10, tom(.48))
          g.addColorStop(.24, tom(1.20))
          g.addColorStop(.30 + onda*.025, tom(1.82))
          g.addColorStop(.37, tom(1.16))
          g.addColorStop(.57, tom(.86))
          g.addColorStop(.80, tom(.35))
          g.addColorStop(.94, tom(1.26))
          g.addColorStop(1, tom(.18))
          ctx.fillStyle = g
          ctx.fillRect(x-r, y, r*2, 2.1)
        }
        ctx.globalAlpha = .75
        for (let i = 0; i < 13; i++) {
          const p = scroll + ((i * 113 + t * 85) % (h + 100)) - 45
          if (p < 160) continue
          const y = p - scroll
          const x = centro(p) + raio * (i % 2 ? -1 : 1) * (1.5 + (i % 4) * .45)
          const r = 2 + i % 5
          const g = ctx.createRadialGradient(x-r*.3,y-r*.5,0,x,y,r*1.6)
          g.addColorStop(0, tom(1.9)); g.addColorStop(.32,tom(1.2)); g.addColorStop(1,tom(.25))
          ctx.fillStyle = g
          ctx.beginPath();ctx.ellipse(x,y,r,r*1.45,0,0,Math.PI*2);ctx.fill()
        }
        ctx.globalAlpha = 1
      }
      // Frasco inclinado, gargalo alinhado ao ponto inicial da fita.
      if (scroll < 170) {
        ctx.save(); ctx.translate(centro(130), 130-scroll); ctx.rotate(-.62)
        const vidro = ctx.createLinearGradient(-45,0,45,0)
        vidro.addColorStop(0,tom(.28));vidro.addColorStop(.12,tom(1.35));vidro.addColorStop(.28,tom(.75));vidro.addColorStop(.75,tom(.35));vidro.addColorStop(.92,tom(1.5));vidro.addColorStop(1,tom(.3))
        ctx.fillStyle = vidro;ctx.beginPath();ctx.roundRect(-43,-120,86,94,12);ctx.fill()
        ctx.strokeStyle = tom(1.6);ctx.lineWidth = 1.4;ctx.stroke()
        ctx.fillStyle = vidro;ctx.fillRect(-16,-30,32,28)
        ctx.fillStyle = tom(.18);ctx.beginPath();ctx.ellipse(0,0,16,6,0,0,Math.PI*2);ctx.fill()
        ctx.fillStyle = tom(1.65);ctx.font = '11px Georgia';ctx.textAlign='center';ctx.fillText('NAIL',0,-78);ctx.fillText('LACQUER',0,-64)
        ctx.restore()
      }
    }
    function loop(ms: number) {
      if (!ativo || !win) return
      if (!win.document.hidden && ms - ultimo >= 32) { desenhar(ms); ultimo=ms }
      quadro = win.requestAnimationFrame(loop)
    }
    const atualizar = () => { win.cancelAnimationFrame(quadro); desenhar(0); if (!pausado && !reduzido.matches) quadro = win.requestAnimationFrame(loop) }
    const observer = new ResizeObserver(() => desenhar(ultimo > 0 ? ultimo : 0))
    observer.observe(canvas)
    reduzido.addEventListener('change', atualizar)
    win.addEventListener('scroll', atualizarEstatico, true)
    function atualizarEstatico() { if (pausado || reduzido.matches) desenhar(0) }
    atualizar()
    return () => { ativo=false;win.cancelAnimationFrame(quadro);observer.disconnect();reduzido.removeEventListener('change',atualizar);win.removeEventListener('scroll',atualizarEstatico,true) }
  }, [cor, escala, pausado, local])
  return <div className={local ? "site-fluido-imersivo site-fluido-imersivo--local" : "site-fluido-imersivo"} aria-hidden="true"><canvas ref={ref} /></div>
}
