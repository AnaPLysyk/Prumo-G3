import { useEffect, useRef, useState } from 'react'

type Vista = 'owner' | 'barber' | 'wa'
const VISTAS: Array<{ id: Vista; rotulo: string }> = [{ id: 'owner', rotulo: 'Proprietário' }, { id: 'barber', rotulo: 'Profissional' }, { id: 'wa', rotulo: 'Mensagens (WhatsApp)' }]

// Gestão da barbearia dentro do Desempenho: o painel do proprietário e do profissional e as mensagens, sem a barra do protótipo.
// A troca de tela e a simulação de horário são botões do próprio Prumo, que falam com o painel por mensagem.
export default function GestaoDoSite() {
  const quadro = useRef<HTMLIFrameElement>(null)
  const [vista, definirVista] = useState<Vista>('owner')
  const [relogio, definirRelogio] = useState('')
  const enviar = (mensagem: { vista?: Vista; acao?: 'adv5' | 'adv30' | 'reset' }) => {
    try { quadro.current?.contentWindow?.postMessage({ tipo: 'prumo-gestao', ...mensagem }, '*') } catch { /* o painel ainda está carregando */ }
  }
  useEffect(() => {
    const ouvir = (evento: MessageEvent) => {
      if (evento.source !== quadro.current?.contentWindow) return
      if (evento.data?.tipo === 'prumo-relogio' && typeof evento.data.texto === 'string') definirRelogio(evento.data.texto.slice(0, 8))
    }
    window.addEventListener('message', ouvir)
    return () => window.removeEventListener('message', ouvir)
  }, [])
  return (
    <section className="des-gestao" aria-label="Gestão da barbearia">
      <div className="des-gestao__barra">
        <div role="group" aria-label="Painel" className="des-gestao__vistas">
          {VISTAS.map((item) => (
            <button key={item.id} type="button" aria-pressed={vista === item.id} onClick={() => { definirVista(item.id); enviar({ vista: item.id }) }}>{item.rotulo}</button>
          ))}
        </div>
        <div role="group" aria-label="Simulação de horário" className="des-gestao__vistas">
          {relogio && <span className="des-gestao__relogio" aria-label={`Horário simulado ${relogio}`}>{relogio}</span>}
          <button type="button" onClick={() => enviar({ acao: 'adv5' })}>+5 min</button>
          <button type="button" onClick={() => enviar({ acao: 'adv30' })}>+30 min</button>
          <button type="button" onClick={() => enviar({ acao: 'reset' })}>Reiniciar</button>
        </div>
      </div>
      <p className="comercial__nota des-muted">Agenda, equipe, clientes, fidelidade, campanhas, descontos, avisos e mensagens. Dados simulados: nada aqui envia mensagem real nem muda o site publicado.</p>
      <iframe ref={quadro} className="des-gestao__quadro" title="Gestão da barbearia (protótipo)" src="/prototipos/gunzel-barber.html?vista=gestao" allow="fullscreen"
        onLoad={() => enviar({ vista })} sandbox="allow-scripts allow-forms allow-popups allow-modals" />
    </section>
  )
}
