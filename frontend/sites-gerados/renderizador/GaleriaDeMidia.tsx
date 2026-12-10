import { useState } from 'react'
import { ehVideo } from '../midia/endereco-de-midia'
import LightboxDeMidia from './LightboxDeMidia'

export interface FotoDaGaleria {
  url: string
  indice: number
}

// Galeria e carrossel: foto ou vídeo da biblioteca. No site publicado, clicar abre a mídia ampliada;
// no editor, o clique seleciona o elemento e os botões trocam ou removem cada foto.
export default function GaleriaDeMidia({ className, style, rotulo, fotos, modoEdicao, decorativa, textoAlternativo, selecionar, selecionarPorTeclado, ...resto }: {
  className?: string
  style?: React.CSSProperties
  rotulo: string
  fotos: FotoDaGaleria[]
  modoEdicao: boolean
  decorativa?: boolean
  textoAlternativo: string
  selecionar?: React.MouseEventHandler
  selecionarPorTeclado?: React.KeyboardEventHandler
}) {
  const [ampliada, definirAmpliada] = useState<number | null>(null)
  const alt = (indice: number) => (decorativa ? '' : `${textoAlternativo} ${indice + 1}`)
  const itens = fotos.map((foto, posicao) => ({ url: foto.url, alt: alt(posicao) }))
  return (
    <div {...resto} className={className} style={style} aria-label={rotulo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
      {fotos.map((foto, posicao) => {
        const video = ehVideo(foto.url)
        const abrir = () => { if (!modoEdicao) definirAmpliada(posicao) }
        return (
          <figure key={`${posicao}-${foto.url.slice(-24)}`} data-item-edicao={modoEdicao ? foto.indice : undefined}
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
