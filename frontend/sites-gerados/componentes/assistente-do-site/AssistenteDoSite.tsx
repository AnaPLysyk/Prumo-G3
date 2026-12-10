import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api } from '../../../plataforma/autenticacao/sessao'
import { OrbitasDoPrumo } from '../../../compartilhado/visual/MarcaPrumo'

// Assistente do site publicado: um ícone no canto escolhido pela dona do site e um chat simples.
// Os dados (nome, ícone, posição, boas-vindas) vêm da versão publicada; as respostas vêm da API pública.

export interface IdentidadeDoAssistente {
  name?: string
  avatarUrl?: string
  welcomeMessage?: string
  suggestions?: string[]
  visible?: boolean
  position?: 'inferior-direita' | 'inferior-esquerda' | 'superior-direita' | 'superior-esquerda'
  positionX?: number
  positionY?: number
}

export interface AssistentePublicado {
  enabled?: boolean
  identity?: IdentidadeDoAssistente
  flows?: unknown[]
  contexts?: unknown[]
}

interface Mensagem { de: 'visitante' | 'assistente'; texto: string }

// Só aparece quando a dona ativou, não escondeu e publicou algo que o assistente possa responder.
export function assistenteDeveAparecer(assistente?: AssistentePublicado) {
  if (!assistente || assistente.enabled === false || assistente.identity?.visible === false) return false
  return Boolean(assistente.identity) && (Boolean(assistente.flows?.length) || Boolean(assistente.contexts?.length))
}

interface RenderizadorDeRobos {
  criar: (host: HTMLElement, indice: number, modo?: string, areaOlhar?: HTMLElement) => HTMLElement | null
}

let carregamentoRobos: Promise<void> | undefined
function carregarScriptVisual(src: string) {
  return new Promise<void>((resolve,reject) => {
    const script = document.createElement('script')
    script.src = src
    script.onload = () => resolve()
    script.onerror = () => { script.remove(); reject(new Error('Falha ao carregar avatar 3D')) }
    document.head.appendChild(script)
  })
}
function carregarRobos3d() {
  carregamentoRobos ??= (async () => {
    if (!(window as typeof window & { THREE?: unknown }).THREE) await carregarScriptVisual('/sites-gerados/componentes/assistente-do-site/three-0.159.0.min.js')
    if (!(window as typeof window & { PrumoRobos?: RenderizadorDeRobos }).PrumoRobos) await carregarScriptVisual('/sites-gerados/componentes/assistente-do-site/robos-3d-prumo.js')
  })().catch(erro => { carregamentoRobos = undefined; throw erro })
  return carregamentoRobos
}

function Robo3DDoAssistente({ indice, nome }: { indice: number; nome: string }) {
  const host = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const elemento = host.current
    if (!elemento || elemento.dataset.roboPronto === 'true') return
    let ativo = true
    void carregarRobos3d().then(() => {
      if (!ativo || !elemento.isConnected || elemento.dataset.roboPronto === 'true') return
      const robos = (window as typeof window & { PrumoRobos?: RenderizadorDeRobos }).PrumoRobos
      if (robos?.criar(elemento, indice, 'lista', elemento)) {
        elemento.dataset.roboPronto = 'true'
        elemento.style.backgroundImage = 'none'
      }
    }).catch(() => {})
    return () => { ativo = false }
  }, [indice])

  return <span ref={host} className="assistente-robo-3d" role="img" aria-label={nome} style={{ backgroundImage: 'url(/portfolio-social.png)', backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' }} />
}

function IconeDoAssistente({ url, nome }: { url: string; nome: string }) {
  if (!url) return <img src="/portfolio-social.png" alt="Robô Sannsa" />
  const robo3d = /^prumo-3d:(\d+)$/.exec(url)
  if (robo3d) return <Robo3DDoAssistente indice={Number(robo3d[1])} nome={nome} />
  if (url === 'prumo-orbita') return (
    <span className="assistente-prumo-orbita" role="img" aria-label={nome}>
      <OrbitasDoPrumo className="orbitas-do-prumo" />
      <img src="/sites-gerados/componentes/assistente-do-site/prumo-orquestrador.png" alt="" />
    </span>
  )
  const ehVideo = /^data:video\//.test(url) || /\.(mp4|webm)(\?|$)/i.test(url)
  return ehVideo
    ? <video src={url} muted loop autoPlay playsInline aria-hidden="true" />
    : <img src={url} alt={nome} />
}

// Avatar redondo ao lado das mensagens: usa a imagem escolhida; ícones animados (3D/órbita) usam o padrão.
function AvatarPequeno({ url }: { url: string }) {
  const simples = url && !/^prumo-3d:\d+$/.test(url) && url !== 'prumo-orbita' && !/^data:video\//.test(url) && !/\.(mp4|webm)(\?|$)/i.test(url)
  return <span className="assistente-do-site__avatar" aria-hidden="true"><img src={simples ? url : '/portfolio-social.png'} alt="" /></span>
}

// Transforma endereços http(s) do texto em links clicáveis.
function comLinks(texto: string) {
  return texto.split(/(https?:\/\/[^\s]+)/g).map((parte, indice) =>
    /^https?:\/\//.test(parte)
      ? <a key={indice} href={parte} target="_blank" rel="noopener noreferrer">{parte}</a>
      : parte,
  )
}

export default function AssistenteDoSite({ endereco, assistente }: { endereco: string; assistente: AssistentePublicado }) {
  const identidade = assistente.identity ?? {}
  const nome = identidade.name || 'Assistente'
  const posicaoLivre = Number.isFinite(identidade.positionX) && Number.isFinite(identidade.positionY)
  const avatarEspecial = /^prumo-3d:\d+$/.test(identidade.avatarUrl || '') || identidade.avatarUrl === 'prumo-orbita'
  // O copo de açaí é só a silhueta do objeto: sem moldura redonda, com brilho em volta para indicar que é o assistente.
  const iconeEmFormaDeObjeto = /avatar-acai\.svg/.test(identidade.avatarUrl || '')
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [mensagens, setMensagens] = useState<Mensagem[]>([
    { de: 'assistente', texto: identidade.welcomeMessage || 'Olá! Como posso ajudar?' },
  ])
  const [ultimo, setUltimo] = useState<{ flowId?: string; blockId?: string }>({})

  async function perguntar(pergunta: string) {
    const limpa = pergunta.trim()
    if (!limpa || enviando) return
    setMensagens((atuais) => [...atuais, { de: 'visitante', texto: limpa }])
    setTexto('')
    setEnviando(true)
    try {
      const resposta = await fetch(api(`/sites/${encodeURIComponent(endereco)}/assistant/messages`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: limpa, ...(ultimo.blockId ? { recentBlockId: ultimo.blockId } : {}) }),
      })
      if (!resposta.ok) throw new Error('indisponivel')
      const dados = await resposta.json() as { reply: string; flowId?: string; blockId?: string }
      setUltimo({ flowId: dados.flowId, blockId: dados.blockId })
      setMensagens((atuais) => [...atuais, { de: 'assistente', texto: dados.reply }])
    } catch {
      setMensagens((atuais) => [...atuais, { de: 'assistente', texto: 'Não consegui responder agora. Tente de novo em instantes.' }])
    } finally {
      setEnviando(false)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void perguntar(texto)
  }

  return (
    <div
      className={`assistente-do-site assistente-do-site--${identidade.position || 'inferior-direita'}${posicaoLivre ? ' assistente-do-site--livre' : ''}`}
      style={posicaoLivre ? { left: `${identidade.positionX}%`, top: `${identidade.positionY}%` } : undefined}
    >
      {aberto && (
        <section className="assistente-do-site__chat" aria-label={`Chat com ${nome}`}>
          <header>
            <AvatarPequeno url={identidade.avatarUrl || ''} />
            <span className="assistente-do-site__titulo"><strong>{nome}</strong><small>Responde na hora</small></span>
            <button type="button" onClick={() => setAberto(false)} aria-label="Fechar chat">✕</button>
          </header>
          <div className="assistente-do-site__mensagens" role="log" aria-live="polite">
            {mensagens.map((mensagem, indice) => (
              <div key={indice} className={`assistente-do-site__linha assistente-do-site__linha--${mensagem.de}`}>
                {mensagem.de === 'assistente' && <AvatarPequeno url={identidade.avatarUrl || ''} />}
                <p className={`assistente-do-site__mensagem assistente-do-site__mensagem--${mensagem.de}`}>{comLinks(mensagem.texto)}</p>
              </div>
            ))}
            {enviando && (
              <div className="assistente-do-site__linha assistente-do-site__linha--assistente">
                <AvatarPequeno url={identidade.avatarUrl || ''} />
                <p className="assistente-do-site__digitando" aria-label="Digitando"><span /><span /><span /></p>
              </div>
            )}
          </div>
          {mensagens.length === 1 && Boolean(identidade.suggestions?.length) && (
            <div className="assistente-do-site__sugestoes">
              {identidade.suggestions!.slice(0, 4).map((sugestao) => (
                <button key={sugestao} type="button" onClick={() => void perguntar(sugestao)}>{sugestao}</button>
              ))}
            </div>
          )}
          <form onSubmit={enviar}>
            <input value={texto} onChange={(evento) => setTexto(evento.target.value)} placeholder="Escreva sua pergunta" aria-label="Sua pergunta" maxLength={1000} />
            <button type="submit" disabled={enviando || !texto.trim()}>Enviar</button>
          </form>
        </section>
      )}
      <button type="button" className={`assistente-do-site__icone${avatarEspecial ? ' assistente-do-site__icone--3d' : ''}${iconeEmFormaDeObjeto ? ' assistente-do-site__icone--objeto' : ''}`} onClick={() => setAberto((valor) => !valor)} aria-label={aberto ? `Fechar ${nome}` : `Abrir ${nome}`} aria-expanded={aberto}>
        <IconeDoAssistente url={identidade.avatarUrl || ''} nome={nome} />
      </button>
    </div>
  )
}
