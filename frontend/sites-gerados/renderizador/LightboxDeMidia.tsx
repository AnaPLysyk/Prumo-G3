import { useCallback, useEffect, useRef, useState, type PointerEvent as EventoDePonteiro } from 'react'
import { createPortal } from 'react-dom'
import { ehVideo } from '../midia/endereco-de-midia'

export interface ItemAmpliavel {
  url: string
  alt: string
}

// Janela que amplia foto ou vídeo ao clique: setas e teclado (← → Esc), arraste no celular, foco preso na janela
// e o vídeo toca sozinho com controles. Foto aparece inteira, sem cortar, na maior qualidade que o arquivo tem.
export default function LightboxDeMidia({ itens, inicio, aoFechar }: { itens: ItemAmpliavel[]; inicio: number; aoFechar: () => void }) {
  const [indice, definirIndice] = useState(Math.min(Math.max(inicio, 0), itens.length - 1))
  const janela = useRef<HTMLDivElement>(null)
  const botaoFechar = useRef<HTMLButtonElement>(null)
  const toque = useRef<number | null>(null)
  const total = itens.length
  const ir = useCallback((passo: number) => definirIndice((atual) => (atual + passo + total) % total), [total])

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    const rolagem = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    botaoFechar.current?.focus()
    return () => {
      document.body.style.overflow = rolagem
      anterior?.focus?.()
    }
  }, [])

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') { evento.preventDefault(); aoFechar() }
      else if (evento.key === 'ArrowRight' && total > 1) ir(1)
      else if (evento.key === 'ArrowLeft' && total > 1) ir(-1)
      else if (evento.key === 'Tab') {
        // Foco preso na janela: Tab circula entre os botões e o vídeo.
        const alvos = Array.from(janela.current?.querySelectorAll<HTMLElement>('button, video[controls]') ?? [])
        if (!alvos.length) return
        const primeiro = alvos[0]
        const ultimo = alvos[alvos.length - 1]
        if (evento.shiftKey && document.activeElement === primeiro) { evento.preventDefault(); ultimo.focus() }
        else if (!evento.shiftKey && document.activeElement === ultimo) { evento.preventDefault(); primeiro.focus() }
      }
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [aoFechar, ir, total])

  const atual = itens[indice]
  if (!atual) return null
  const aoSoltar = (evento: EventoDePonteiro) => {
    if (toque.current === null) return
    const diferenca = evento.clientX - toque.current
    toque.current = null
    if (Math.abs(diferenca) > 60 && total > 1) ir(diferenca < 0 ? 1 : -1)
  }
  const vizinhos = [itens[(indice + 1) % total], itens[(indice - 1 + total) % total]].filter((item) => item && !ehVideo(item.url))

  return createPortal(
    <div className="site-lightbox" role="dialog" aria-modal="true" aria-label={ehVideo(atual.url) ? 'Vídeo ampliado' : 'Foto ampliada'} ref={janela}
      onClick={(evento) => { if (evento.target === evento.currentTarget) aoFechar() }}
      onPointerDown={(evento) => { toque.current = evento.clientX }} onPointerUp={aoSoltar} onPointerCancel={() => { toque.current = null }}>
      <button type="button" className="site-lightbox__fechar" ref={botaoFechar} onClick={aoFechar} aria-label="Fechar">×</button>
      {total > 1 && <button type="button" className="site-lightbox__seta site-lightbox__seta--antes" onClick={() => ir(-1)} aria-label="Anterior">‹</button>}
      <figure className="site-lightbox__quadro">
        {ehVideo(atual.url)
          ? <video key={atual.url} className="site-lightbox__midia" src={atual.url} controls autoPlay playsInline preload="auto">{atual.alt}</video>
          : <img key={atual.url} className="site-lightbox__midia" src={atual.url} alt={atual.alt} decoding="async" />}
        <figcaption>
          {atual.alt && <span>{atual.alt}</span>}
          {total > 1 && <small aria-live="polite">{indice + 1} / {total}</small>}
        </figcaption>
      </figure>
      {total > 1 && <button type="button" className="site-lightbox__seta site-lightbox__seta--depois" onClick={() => ir(1)} aria-label="Próxima">›</button>}
      {vizinhos.map((item) => <link key={item.url} rel="preload" as="image" href={item.url} />)}
    </div>,
    document.body,
  )
}
