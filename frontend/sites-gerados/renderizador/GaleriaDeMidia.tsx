import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ehVideo } from '../midia/endereco-de-midia'
import LightboxDeMidia from './LightboxDeMidia'

export interface FotoDaGaleria {
  url: string
  indice: number
}

// Galeria e carrossel: foto ou vídeo da biblioteca. No site publicado, clicar abre a mídia ampliada;
// no editor, o clique seleciona o elemento e os botões trocam ou removem cada foto.
export default function GaleriaDeMidia({ className, style, rotulo, fotos, modoEdicao, decorativa, textoAlternativo, selecionar, selecionarPorTeclado, animada = false, ...resto }: {
  className?: string
  style?: React.CSSProperties
  rotulo: string
  fotos: FotoDaGaleria[]
  modoEdicao: boolean
  decorativa?: boolean
  textoAlternativo: string
  selecionar?: React.MouseEventHandler
  selecionarPorTeclado?: React.KeyboardEventHandler
  // Formato quebra-cabeça: no site publicado, duas fotos trocam de lugar de tempos em tempos (parado no editor e com movimento reduzido).
  animada?: boolean
}) {
  const [ampliada, definirAmpliada] = useState<number | null>(null)
  const [ordem, definirOrdem] = useState<number[]>([])
  const raiz = useRef<HTMLDivElement>(null)
  const antes = useRef<Map<number, DOMRect>>(new Map())
  const posicoes = fotos.map((_, posicao) => posicao)
  const sequencia = ordem.length === fotos.length && ordem.every((p) => p < fotos.length) ? ordem : posicoes
  const movimentar = animada && !modoEdicao && fotos.length > 3
  useEffect(() => {
    if (!movimentar || typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const relogio = window.setInterval(() => {
      const quadros = raiz.current?.querySelectorAll<HTMLElement>('figure[data-posicao]')
      quadros?.forEach((quadro) => antes.current.set(Number(quadro.dataset.posicao), quadro.getBoundingClientRect()))
      definirOrdem((atual) => {
        const lista = atual.length === fotos.length ? [...atual] : posicoes
        const a = Math.floor(Math.random() * lista.length)
        let b = Math.floor(Math.random() * lista.length)
        if (b === a) b = (a + 1) % lista.length
        ;[lista[a], lista[b]] = [lista[b], lista[a]]
        return lista
      })
    }, 2600)
    return () => window.clearInterval(relogio)
  }, [movimentar, fotos.length])
  // Animação por posição anterior (FLIP): cada quadro parte de onde estava e desliza até o novo lugar.
  useLayoutEffect(() => {
    if (!movimentar || !antes.current.size) return
    raiz.current?.querySelectorAll<HTMLElement>('figure[data-posicao]').forEach((quadro) => {
      const antigo = antes.current.get(Number(quadro.dataset.posicao))
      if (!antigo) return
      const novo = quadro.getBoundingClientRect()
      const dx = antigo.left - novo.left, dy = antigo.top - novo.top
      if (!dx && !dy) return
      quadro.style.transition = 'none'
      quadro.style.transform = `translate(${dx}px, ${dy}px)`
      quadro.getBoundingClientRect()
      quadro.style.transition = 'transform 1s cubic-bezier(.65,0,.2,1)'
      quadro.style.transform = ''
    })
    antes.current.clear()
  }, [sequencia])
  const alt = (indice: number) => (decorativa ? '' : `${textoAlternativo} ${indice + 1}`)
  const itens = fotos.map((foto, posicao) => ({ url: foto.url, alt: alt(posicao) }))
  return (
    <div {...resto} ref={raiz} className={className} style={style} aria-label={rotulo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
      {sequencia.map((posicaoOriginal, lugar) => {
        const posicao = posicaoOriginal, foto = fotos[posicaoOriginal]
        void lugar
        const video = ehVideo(foto.url)
        const abrir = () => { if (!modoEdicao) definirAmpliada(posicao) }
        return (
          <figure key={`${posicao}-${foto.url.slice(-24)}`} data-posicao={posicao} data-item-edicao={modoEdicao ? foto.indice : undefined}
            className={modoEdicao ? undefined : 'site-foto--ampliavel'}
            role={modoEdicao ? undefined : 'button'} tabIndex={modoEdicao ? undefined : 0}
            aria-label={modoEdicao ? undefined : `${video ? 'Assistir vídeo' : 'Ampliar foto'} ${posicao + 1}`}
            onClick={abrir} onKeyDown={(evento) => { if (!modoEdicao && (evento.key === 'Enter' || evento.key === ' ')) { evento.preventDefault(); abrir() } }}>
            <div className="site-foto-quadro">
              {video
                ? <><video src={foto.url} muted playsInline preload="metadata" aria-hidden="true" tabIndex={-1} /><span className="site-foto-play" aria-hidden="true">▶</span></>
                : <img src={foto.url} alt={alt(posicao)} loading="lazy" decoding="async" />}
            </div>
            {modoEdicao && (
              <span className="site-foto-acoes">
                <button type="button" data-acao-imagem="trocar" data-indice={foto.indice} aria-label={`Trocar ${video ? 'vídeo' : 'imagem'} ${posicao + 1}`}>Trocar</button>
                <button type="button" data-acao-imagem="remover" data-indice={foto.indice} aria-label={`Remover ${video ? 'vídeo' : 'imagem'} ${posicao + 1}`}>×</button>
              </span>
            )}
          </figure>
        )
      })}
      {modoEdicao && <button type="button" className="site-midia-vazia site-midia-adicionar" data-acao-imagem="adicionar" data-indice="-2">{fotos.length ? '＋ Adicionar imagem' : 'Clique para adicionar imagem'}</button>}
      {ampliada !== null && <LightboxDeMidia itens={itens} inicio={ampliada} aoFechar={() => definirAmpliada(null)} />}
    </div>
  )
}
