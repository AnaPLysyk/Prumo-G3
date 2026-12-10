import { useEffect, useRef } from 'react'
import { montarConfiguracaoDoPrototipo, type TemaDoPrototipo } from '../componentes/incorporar/configuracao-do-prototipo'

interface Props {
  destino: string
  titulo: string
  itens: readonly string[] | undefined
  tema: TemaDoPrototipo
}

// Página do próprio serviço dentro do site. Os ajustes do editor (Conteúdo, Aparência e Desempenho) chegam por mensagem.
export function PrototipoIncorporado({ destino, titulo, itens, tema }: Props) {
  const quadro = useRef<HTMLIFrameElement>(null)
  const configuracao = JSON.stringify(montarConfiguracaoDoPrototipo(itens, tema))
  // O protótipo roda isolado (origem opaca): a mensagem só leva dados públicos do site, por isso o destino é '*'.
  const enviar = () => {
    try { quadro.current?.contentWindow?.postMessage(JSON.parse(configuracao), '*') } catch { /* quadro ainda não existe */ }
  }
  useEffect(() => {
    const ouvir = (evento: MessageEvent) => {
      if (evento.source !== quadro.current?.contentWindow) return
      if (evento.data?.tipo === 'prumo-pronto') enviar()
    }
    window.addEventListener('message', ouvir)
    return () => window.removeEventListener('message', ouvir)
  })
  useEffect(enviar, [configuracao])
  return <iframe ref={quadro} className="site-incorporado" src={destino} title={titulo} loading="lazy" onLoad={enviar}
    allow="autoplay; fullscreen" allowFullScreen sandbox="allow-scripts allow-forms allow-popups allow-modals" />
}
