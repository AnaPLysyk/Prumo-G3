import { useEffect, useRef, useState } from 'react'
import { ehVideo } from '../../midia/endereco-de-midia'
import { urlSegura } from '../../renderizador/fundo-e-aparencia'
import type { AnuncioDeEntrada as Configuracao } from '../../documento-do-site/modelo-site'
import './anuncio-de-entrada.css'

// Anúncio de entrada do site nativo: a mesma peça abre por cima da página publicada e serve de prévia
// no Desempenho. Nunca roda durante a edição (quem monta decide isso). O comportamento espelha a entrada
// em vídeo do protótipo aprovado: tela cheia, uma vez por visita, botão Pular e respeito a movimento reduzido.

const chaveDeFrequencia = (endereco: string, frequencia: string) => `prumo-anuncio:${endereco || 'site'}:${frequencia}`
const diaDeHoje = () => new Date().toISOString().slice(0, 10)

function jaVisto(endereco: string, frequencia: Configuracao['frequencia']): boolean {
  if (frequencia === 'sempre') return false
  try {
    if (frequencia === 'sessao') return sessionStorage.getItem(chaveDeFrequencia(endereco, frequencia)) === '1'
    return localStorage.getItem(chaveDeFrequencia(endereco, frequencia)) === diaDeHoje()
  } catch {
    return false
  }
}

function marcarVisto(endereco: string, frequencia: Configuracao['frequencia']) {
  if (frequencia === 'sempre') return
  try {
    const chave = chaveDeFrequencia(endereco, frequencia)
    if (frequencia === 'sessao') sessionStorage.setItem(chave, '1')
    else localStorage.setItem(chave, diaDeHoje())
  } catch {
    // Sem armazenamento, o anúncio volta a cada abertura: melhor mostrar do que esconder.
  }
}

const movimentoReduzido = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export default function AnuncioDeEntrada({ anuncio, endereco = '', forcar = false, aoFechar }: {
  anuncio: Configuracao
  endereco?: string
  // Prévia/teste no Desempenho: ignora frequência e movimento reduzido, não fecha sozinho e não grava visto.
  forcar?: boolean
  aoFechar?: () => void
}) {
  const midia = urlSegura(anuncio.midia)
  const video = ehVideo(anuncio.midia)
  const [visivel, definirVisivel] = useState(() => {
    if (!anuncio.ativo || !midia) return false
    if (forcar) return true
    return !jaVisto(endereco, anuncio.frequencia) && !movimentoReduzido()
  })
  const [som, definirSom] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const duracao = Math.max(5, Math.min(60, Math.round(anuncio.duracaoSegundos) || 8))
  const fechaSozinho = !forcar && anuncio.fechamento !== 'manual'
  const temBotaoFechar = forcar || anuncio.fechamento !== 'automatico'

  function fechar() {
    if (!forcar) marcarVisto(endereco, anuncio.frequencia)
    definirVisivel(false)
    aoFechar?.()
  }

  // Fecho automático ao fim da duração (só no site publicado, nunca na prévia).
  useEffect(() => {
    if (!visivel || !fechaSozinho) return
    const temporizador = window.setTimeout(fechar, duracao * 1000)
    return () => window.clearTimeout(temporizador)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visivel, fechaSozinho, duracao])

  // O vídeo começa mudo (autoplay permitido); o botão de som liga o áudio depois de um gesto.
  useEffect(() => {
    const elemento = videoRef.current
    if (!elemento) return
    elemento.muted = !som
    if (visivel) void elemento.play().catch(() => { /* autoplay bloqueado: o quadro fica parado */ })
  }, [som, visivel])

  // Esc fecha quando há botão de fecho; devolve o foco a quem estava antes.
  useEffect(() => {
    if (!visivel || !temBotaoFechar) return
    const aoTeclar = (evento: KeyboardEvent) => { if (evento.key === 'Escape') fechar() }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visivel, temBotaoFechar])

  if (!visivel || !midia) return null
  const link = anuncio.botao?.link ? urlSegura(anuncio.botao.link) : ''
  return (
    <div className="anuncio-entrada" role="dialog" aria-modal="true" aria-label={anuncio.titulo || 'Anúncio de entrada'} data-forcar={forcar ? '1' : undefined}>
      <div className="anuncio-entrada__midia" aria-hidden="true">
        {video
          ? <video ref={videoRef} src={midia} muted playsInline loop preload="auto" />
          : <img src={midia} alt="" />}
      </div>
      <div className="anuncio-entrada__veu" aria-hidden="true" />
      <div className="anuncio-entrada__conteudo">
        {anuncio.titulo && <h2 className="anuncio-entrada__titulo">{anuncio.titulo}</h2>}
        {anuncio.texto && <p className="anuncio-entrada__texto">{anuncio.texto}</p>}
        {link && anuncio.botao && <a className="anuncio-entrada__botao" href={link}>{anuncio.botao.rotulo || 'Saiba mais'}</a>}
      </div>
      <div className="anuncio-entrada__barra" aria-hidden="true"><i style={{ animationDuration: `${duracao}s` }} /></div>
      {video && (
        <button type="button" className="anuncio-entrada__som" aria-pressed={som} aria-label={som ? 'Desligar o som' : 'Ligar o som'} onClick={() => definirSom(v => !v)}>
          {som ? '🔊' : '🔇'}
        </button>
      )}
      {temBotaoFechar && (
        <button type="button" className="anuncio-entrada__pular" onClick={fechar} autoFocus={forcar}>Pular ›</button>
      )}
    </div>
  )
}