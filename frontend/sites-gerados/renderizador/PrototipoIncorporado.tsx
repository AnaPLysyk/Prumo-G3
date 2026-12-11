import { useEffect, useRef, useState } from 'react'
import { montarConfiguracaoDoPrototipo, type TemaDoPrototipo } from '../componentes/incorporar/configuracao-do-prototipo'
import { comFotosEmMiniatura } from '../componentes/incorporar/fotos-para-o-prototipo'

interface Props {
  destino: string
  titulo: string
  itens: readonly string[] | undefined
  tema: TemaDoPrototipo
  // Na edição do site o anúncio de entrada não toca: só quem visita o site publicado o vê.
  edicao?: boolean
}

// Página do próprio serviço dentro do site. Os ajustes do editor (Conteúdo, Aparência e Desempenho) chegam por mensagem.
// O quadro só aparece depois que o protótipo aplica esses ajustes: até lá o fundo já é o do site, para a tela não
// piscar do protótipo padrão para o site configurado (nem ao recarregar com F5).
export function PrototipoIncorporado({ destino, titulo, itens, tema, edicao = false }: Props) {
  const quadro = useRef<HTMLIFrameElement>(null)
  const [pronto, definirPronto] = useState(false)
  const [entrada, definirEntrada] = useState(false)
  const [altura, definirAltura] = useState<number | null>(null)
  const configuracao = JSON.stringify(montarConfiguracaoDoPrototipo(itens, tema))
  // O protótipo roda isolado (origem opaca): a mensagem só leva dados públicos do site, por isso o destino é '*'.
  const enviar = () => {
    void comFotosEmMiniatura(JSON.parse(configuracao)).then((mensagem) => {
      try { quadro.current?.contentWindow?.postMessage(mensagem, '*') } catch { /* quadro ainda não existe */ }
    })
  }
  useEffect(() => {
    const ouvir = (evento: MessageEvent) => {
      if (evento.source !== quadro.current?.contentWindow) return
      if (evento.data?.tipo === 'prumo-pronto') enviar()
      if (evento.data?.tipo === 'prumo-aplicado') definirPronto(true)
      if (evento.data?.tipo === 'prumo-entrada') {
        const ativa = evento.data.ativa === true
        if (ativa) definirAltura(quadro.current?.offsetHeight ?? null)
        definirEntrada(ativa)
      }
    }
    window.addEventListener('message', ouvir)
    return () => window.removeEventListener('message', ouvir)
  })
  useEffect(enviar, [configuracao])
  // Enquanto o anúncio de entrada toca, o quadro cobre a tela inteira (sem rolagem e sem faixa em branco); ao terminar, volta ao lugar.
  useEffect(() => {
    if (!entrada) return
    const raiz = document.documentElement
    const anterior = raiz.style.overflow
    raiz.style.overflow = 'hidden'
    return () => { raiz.style.overflow = anterior }
  }, [entrada])
  // Se o protótipo não responder (script bloqueado, rede lenta), mostra assim mesmo depois de um tempo.
  useEffect(() => {
    const limite = window.setTimeout(() => definirPronto(true), 6000)
    return () => window.clearTimeout(limite)
  }, [destino])
  return (
    <div className="site-incorporado-moldura" style={{ position: 'relative',  background: tema.fundo || '#0b0a09', ...(entrada && altura ? { height: altura } : {}) }} data-pronto={pronto ? '1' : '0'} data-entrada={entrada ? '1' : '0'}>
      {!pronto && <span className="site-incorporado__carregando" role="status" aria-label="Carregando o site" />}
      <iframe ref={quadro} className={entrada ? 'site-incorporado site-incorporado--entrada' : 'site-incorporado'} src={edicao ? `${destino}${destino.includes('?') ? '&' : '?'}edicao=1` : destino} title={titulo} onLoad={enviar}
        style={{ opacity: pronto ? 1 : 0, transition: 'opacity .25s ease' }}
        allow="autoplay; fullscreen" allowFullScreen sandbox="allow-scripts allow-forms allow-popups allow-modals" />
    </div>
  )
}
