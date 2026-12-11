import { useEffect, useRef, useState } from 'react'
import { montarConfiguracaoDoPrototipo, type TemaDoPrototipo } from '../../../sites-gerados/componentes/incorporar/configuracao-do-prototipo'
import { comFotosEmMiniatura } from '../../../sites-gerados/componentes/incorporar/fotos-para-o-prototipo'
import { gravarItensDoIncorporado, itensComAnuncio, type AjusteDoAnuncio, type AreaDeGestao } from './gestao-por-modulo'

interface Props { area: AreaDeGestao; itens: readonly string[]; tema: TemaDoPrototipo; endereco: string; aoGravar: (itens: string[]) => void }

// Uma área de gestão (agenda, mensagens, fidelidade…) numa aba própria do Desempenho. Mostra só aquela tela, sem barra
// nem menu do protótipo, já com as regras, módulos e identidade do site. Os dados são simulados: nada envia mensagem real.
export default function GestaoPorModulo({ area, itens, tema, endereco, aoGravar }: Props) {
  const quadro = useRef<HTMLIFrameElement>(null)
  const [pronto, definirPronto] = useState(false)
  const [relogio, definirRelogio] = useState('')
  const [pendente, definirPendente] = useState<AjusteDoAnuncio | null>(null)
  const [situacao, definirSituacao] = useState<'' | 'gravando' | 'gravado' | 'erro'>('')
  const [mensagemDeErro, definirMensagemDeErro] = useState('')
  const configuracao = JSON.stringify(montarConfiguracaoDoPrototipo(itens, tema))
  const enviarComFotos = () => { void comFotosEmMiniatura(JSON.parse(configuracao)).then((mensagem) => enviar(mensagem)) }
  const enviar = (mensagem: unknown) => { try { quadro.current?.contentWindow?.postMessage(mensagem, '*') } catch { /* ainda carregando */ } }
  const aplicar = () => {
    enviarComFotos()
    if (area.vista) enviar({ tipo: 'prumo-gestao', vista: area.vista })
  }
  useEffect(() => {
    const ouvir = (evento: MessageEvent) => {
      if (evento.source !== quadro.current?.contentWindow) return
      const tipo = evento.data?.tipo
      if (tipo === 'prumo-pronto') aplicar()
      else if (tipo === 'prumo-aplicado') definirPronto(true)
      else if (tipo === 'prumo-anuncio' && area.id === 'anuncio') {
        const { on, secs, clips } = evento.data as { on: unknown; secs: unknown; clips: unknown }
        if (typeof on === 'boolean' && typeof secs === 'number' && Array.isArray(clips)) { definirPendente({ on, secs, clips: clips.filter((n): n is number => Number.isInteger(n)) }); definirSituacao('') }
      } else if (tipo === 'prumo-relogio' && typeof evento.data.texto === 'string') definirRelogio(evento.data.texto.slice(0, 8))
    }
    window.addEventListener('message', ouvir)
    return () => window.removeEventListener('message', ouvir)
  })
  useEffect(aplicar, [configuracao])
  useEffect(() => {
    const limite = window.setTimeout(() => definirPronto(true), 6000)
    return () => window.clearTimeout(limite)
  }, [])
  const gravar = async () => {
    if (!pendente) return
    definirSituacao('gravando')
    try {
      const novos = itensComAnuncio(itens, pendente)
      await gravarItensDoIncorporado(endereco, novos)
      aoGravar(novos)
      definirPendente(null)
      definirSituacao('gravado')
    } catch (falha) {
      definirMensagemDeErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.')
      definirSituacao('erro')
    }
  }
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
      {area.id === 'anuncio' && (
        <div className="des-gestao__salvar" role="group" aria-label="Salvar o anúncio no site">
          <button type="button" className="des-gestao__principal" disabled={!pendente || situacao === 'gravando'} onClick={gravar}>{situacao === 'gravando' ? 'Salvando…' : 'Salvar no rascunho do site'}</button>
          {pendente && <span className="des-muted">Alterações ainda não salvas.</span>}
          {situacao === 'gravado' && <span role="status">Salvo no rascunho. Publique o site para valer para quem visita.</span>}
          {situacao === 'erro' && <span role="alert">{mensagemDeErro}</span>}
        </div>
      )}
      <p className="comercial__nota des-muted">Dados de demonstração: nada aqui envia mensagem real nem altera o site publicado.</p>
      <iframe key={area.id} ref={quadro} className="des-gestao__quadro" title={area.rotulo} src={destino} allow="fullscreen" onLoad={aplicar}
        style={{ opacity: pronto ? 1 : 0, transition: 'opacity .2s ease' }} sandbox="allow-scripts allow-forms allow-popups allow-modals" />
    </section>
  )
}
