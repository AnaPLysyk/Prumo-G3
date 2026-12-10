import { useEffect, useRef, useState } from 'react'
import { montarConfiguracaoDoPrototipo, type TemaDoPrototipo } from '../../../sites-gerados/componentes/incorporar/configuracao-do-prototipo'
import type { AreaDeGestao } from './gestao-por-modulo'

interface Props { area: AreaDeGestao; itens: readonly string[]; tema: TemaDoPrototipo }

// Uma área de gestão (agenda, mensagens, fidelidade…) numa aba própria do Desempenho. Mostra só aquela tela, sem barra
// nem menu do protótipo, já com as regras, módulos e identidade do site. Os dados são simulados: nada envia mensagem real.
export default function GestaoPorModulo({ area, itens, tema }: Props) {
  const quadro = useRef<HTMLIFrameElement>(null)
  const [pronto, definirPronto] = useState(false)
  const [relogio, definirRelogio] = useState('')
  const configuracao = JSON.stringify(montarConfiguracaoDoPrototipo(itens, tema))
  const enviar = (mensagem: unknown) => { try { quadro.current?.contentWindow?.postMessage(mensagem, '*') } catch { /* ainda carregando */ } }
  const aplicar = () => {
    enviar(JSON.parse(configuracao))
    if (area.vista) enviar({ tipo: 'prumo-gestao', vista: area.vista })
  }
  useEffect(() => {
    const ouvir = (evento: MessageEvent) => {
      if (evento.source !== quadro.current?.contentWindow) return
      const tipo = evento.data?.tipo
      if (tipo === 'prumo-pronto') aplicar()
      else if (tipo === 'prumo-aplicado') definirPronto(true)
      else if (tipo === 'prumo-relogio' && typeof evento.data.texto === 'string') definirRelogio(evento.data.texto.slice(0, 8))
    }
    window.addEventListener('message', ouvir)
    return () => window.removeEventListener('message', ouvir)
  })
  useEffect(aplicar, [configuracao])
  useEffect(() => {
    const limite = window.setTimeout(() => definirPronto(true), 6000)
    return () => window.clearTimeout(limite)
  }, [])
  const destino = area.vista ? '/prototipos/gunzel-barber.html?vista=gestao' : `/prototipos/gunzel-barber.html?vista=gestao&pagina=${encodeURIComponent(area.id)}`
  return (
    <section className="des-gestao" aria-label={area.rotulo}>
      <div className="des-gestao__barra">
        <h2 className="comercial__secao">{area.rotulo}</h2>
        <div role="group" aria-label="Simulação de horário" className="des-gestao__vistas">
          {relogio && <span className="des-gestao__relogio" aria-label={`Horário simulado ${relogio}`}>{relogio}</span>}
          <button type="button" onClick={() => enviar({ tipo: 'prumo-gestao', acao: 'adv5' })}>+5 min</button>
          <button type="button" onClick={() => enviar({ tipo: 'prumo-gestao', acao: 'adv30' })}>+30 min</button>
          <button type="button" onClick={() => enviar({ tipo: 'prumo-gestao', acao: 'reset' })}>Reiniciar</button>
        </div>
      </div>
      <p className="comercial__nota des-muted">Dados de demonstração: nada aqui envia mensagem real nem altera o site publicado.</p>
      <iframe key={area.id} ref={quadro} className="des-gestao__quadro" title={area.rotulo} src={destino} allow="fullscreen" onLoad={aplicar}
        style={{ opacity: pronto ? 1 : 0, transition: 'opacity .2s ease' }} sandbox="allow-scripts allow-forms allow-popups allow-modals" />
    </section>
  )
}
