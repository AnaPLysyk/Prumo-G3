import { useState } from 'react'
import LightboxDeMidia from './LightboxDeMidia'

// Imagem ou GIF do site publicado: clicar abre a foto ampliada. No editor o clique só seleciona o elemento.
export default function FotoAmpliavel({ className, style, url, alt, modoEdicao, legenda, selecionar, selecionarPorTeclado, ...resto }: {
  className?: string
  style?: React.CSSProperties
  url: string
  alt: string
  modoEdicao: boolean
  legenda: React.ReactNode
  selecionar?: React.MouseEventHandler
  selecionarPorTeclado?: React.KeyboardEventHandler
}) {
  const [aberta, definirAberta] = useState(false)
  const ampliavel = !modoEdicao
  return (
    <figure {...resto} className={`${className ?? ''}${ampliavel ? ' site-foto--ampliavel' : ''}`} style={style}
      role={ampliavel ? 'button' : undefined} tabIndex={ampliavel ? 0 : undefined} aria-label={ampliavel ? `Ampliar foto${alt ? `: ${alt}` : ''}` : undefined}
      onClick={(evento) => { selecionar?.(evento); if (ampliavel) definirAberta(true) }}
      onKeyDown={(evento) => { selecionarPorTeclado?.(evento); if (ampliavel && (evento.key === 'Enter' || evento.key === ' ')) { evento.preventDefault(); definirAberta(true) } }}>
      <div className="site-foto-quadro"><img src={url} alt={alt} loading="lazy" decoding="async" /></div>
      <figcaption>{legenda}</figcaption>
      {aberta && <LightboxDeMidia itens={[{ url, alt }]} inicio={0} aoFechar={() => definirAberta(false)} />}
    </figure>
  )
}
