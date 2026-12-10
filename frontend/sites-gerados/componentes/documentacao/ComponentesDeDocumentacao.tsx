import { useEffect, useRef, useState, type ReactNode } from 'react'

export type PassoVisual = { id: string; descricao: ReactNode; imagem: ReactNode; src: string; alt: string }

// O conteúdo continua sendo os elementos nativos da seção. A imagem fixa é apenas uma representação visual.
export function PalcoDeRolagem({ passos }: { passos: PassoVisual[] }) {
  const [ativo, setAtivo] = useState(0)
  const palco = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = palco.current
    const win = el?.ownerDocument.defaultView
    if (!el || !win) return
    let quadro = 0
    const atualizar = () => {
      quadro = 0
      const alvo = win.innerHeight * .5
      const elementos = [...el.querySelectorAll<HTMLElement>('[data-passo-visual]')]
      let escolhido = 0, distancia = Infinity
      for (const [i, item] of elementos.entries()) {
        const r = item.getBoundingClientRect()
        const d = Math.abs(r.top + r.height / 2 - alvo)
        if (d < distancia) { distancia = d; escolhido = i }
      }
      setAtivo(escolhido)
    }
    const agendar = () => { if (!quadro) quadro = win.requestAnimationFrame(atualizar) }
    win.addEventListener('scroll', agendar, { passive: true })
    win.addEventListener('resize', agendar)
    agendar()
    return () => {
      win.removeEventListener('scroll', agendar)
      win.removeEventListener('resize', agendar)
      if (quadro) win.cancelAnimationFrame(quadro)
    }
  }, [passos.length])
  const atual = passos[Math.min(ativo, passos.length - 1)]
  if (!atual) return null
  return <div ref={palco} className="docs-palco" data-passo-ativo={atual.id}>
    <div className="docs-palco__tela" aria-hidden="true">
      {passos.map(p => <img key={p.id} src={p.src} alt="" className={p.id === atual.id ? 'is-ativa' : ''} loading="lazy" />)}
    </div>
    <ol className="docs-palco__passos">
      {passos.map(p => <li key={p.id} data-passo-visual={p.id} className={p.id === atual.id ? 'is-ativo' : ''}>
        {p.descricao}<div className="docs-palco__inline">{p.imagem}</div>
      </li>)}
    </ol>
  </div>
}

export type OpcaoDownload = { id: string; sistema: string; rotulo: string; arquivo: string; formato: string; link: ReactNode; instrucao: ReactNode; hash: string }
function IconeSistema({ sistema }: { sistema:string }) {
  return <svg width="36" height="36" viewBox="0 0 32 32" fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {sistema==='Windows'?<path d="M3 5l12-2v12H3zm15-2 11-2v14H18zM3 18h12v12L3 28zm15 0h11v14l-11-2z" fill="currentColor" stroke="none"/>:sistema==='macOS'?<><rect x="5" y="5" width="22" height="17" rx="2"/><path d="M2 26h28l-3-4H5zM13 25h6"/></>:<><rect x="3" y="5" width="26" height="22" rx="3"/><path d="m8 12 5 5-5 5m9 0h7"/></>}
  </svg>
}
export function SeletorDeDownloads({ opcoes, versao, data, titulo, atalhos, seguranca, historico, ajuda }: { opcoes: OpcaoDownload[]; versao?:string; data?:string; titulo?:ReactNode; atalhos?:ReactNode; seguranca?:ReactNode; historico?:ReactNode; ajuda?:ReactNode }) {
  const [id, setId] = useState(opcoes[0]?.id)
  const [aviso, setAviso] = useState('')
  const atual = opcoes.find(o => o.id === id) ?? opcoes[0]
  if (!atual) return null
  const copiar = async (el: HTMLButtonElement) => {
    try {
      const clipboard=el.ownerDocument.defaultView?.navigator.clipboard
      if(!clipboard)throw Error('Clipboard indisponivel')
      await clipboard.writeText(atual.hash)
      setAviso('SHA-256 copiado.')
    } catch { setAviso('Selecione e copie o código manualmente.') }
  }
  return <div className="docs-download">
    <div className="docs-download__cabeca">
      <div><span className="docs-download__rotulo">PRUMO QA · DOWNLOAD</span>{titulo || <h1>Baixar Prumo QA</h1>}<p>Escolha seu sistema e baixe o instalador.</p></div>
      <div className="docs-download__versao"><strong>{versao}</strong><span>{data}</span></div>
    </div>
    <div className="docs-download__opcoes" role="group" aria-label="Escolha seu sistema">
      {[...new Set(opcoes.map(o => o.sistema))].map(sistema => <div key={sistema} className={'docs-download__sistema'+(atual.sistema===sistema?' is-ativo':'')}>
        <IconeSistema sistema={sistema}/><strong>{sistema}</strong>
        <div className="docs-download__variantes">{opcoes.filter(o => o.sistema === sistema).map(o =>
          <button key={o.id} type="button" aria-pressed={o.id === atual.id} onClick={() => { setId(o.id); setAviso('') }}>{o.rotulo}<small>{o.formato}</small></button>
        )}</div>
      </div>)}
    </div>
    <div className="docs-download__painel">
      <div className="docs-download__alvo"><div><strong>{atual.sistema} · {atual.rotulo}</strong><code>{atual.arquivo}</code></div>{atual.link}</div>
      <div className="docs-download__alerta"><strong>O sistema avisou que o aplicativo não é seguro ou bloqueou a abertura?</strong> O instalador ainda não tem assinatura digital, então o aviso é esperado. Confira o SHA-256 antes de abrir e não desative as proteções do sistema. {ajuda ? <>Passo a passo: {ajuda}</> : null}</div>
      <div className="docs-download__acoes">{atalhos}</div>
      {atual.hash && <details key={atual.id}><summary>Verificar SHA-256</summary><code className="docs-download__hash">{atual.hash}</code><button type="button" onClick={e=>void copiar(e.currentTarget)}>Copiar SHA-256</button><p role="status">{aviso}</p></details>}
      <details className="docs-download__detalhes"><summary>Instalação e segurança</summary>{atual.instrucao}{seguranca}</details>
    </div>
    {historico&&<details className="docs-download__historico"><summary>Histórico de versões</summary>{historico}</details>}
  </div>
}

type EstadoDemo = { ativo: boolean; pausado: boolean; livre: boolean; concluido: boolean; indice: number; total: number; pronto: boolean; buscando: number | null }
type CapituloDemo = { nome:string; indice:number }
const estadoInicial: EstadoDemo = {ativo:false,pausado:false,livre:true,concluido:false,indice:0,total:0,pronto:false,buscando:null}
const origemDemo = '/sites-gerados/demonstracoes/prumo-qa/index.html'
type VozDaDemonstracao = { id:string; nome:string }
function hashDaNarracao(texto:string){let h=0x811c9dc5;for(let i=0;i<texto.length;i++){h^=texto.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16).padStart(8,'0')}
const vozesPortugues = (win:Window) => (win.speechSynthesis?.getVoices()??[]).filter(v=>/^pt(?:-|_|$)/i.test(v.lang)).sort((a,b)=>Number(/^pt-BR/i.test(b.lang))-Number(/^pt-BR/i.test(a.lang)))
function IconePlayer({tipo}:{tipo:string}){
 const d:Record<string,string>={play:'M8 5l12 7-12 7z',pause:'M9 5H6v14h3z M18 5h-3v14h3z',restart:'M3 12a9 9 0 1 1 3 6.7M3 4v8h8',back:'M6 5v14 M19 5L8 12l11 7z',next:'M18 5v14 M5 5l11 7-11 7z',sound:'M3 9h4l5-4v14l-5-4H3z M15 8a6 6 0 0 1 0 8 M18 5a10 10 0 0 1 0 14',mute:'M3 9h4l5-4v14l-5-4H3z M16 9l5 6 M21 9l-5 6',settings:'M4 7h16M4 12h16M4 17h16 M8 5v4 M15 10v4 M10 15v4',full:'M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5',robot:'M6 7h12v12H6z M12 3v4 M9 12v2 M15 12v2 M3 11v5 M21 11v5',hand:'M8 12V5a2 2 0 0 1 4 0v6l3-1 4 2v5l-3 4H9l-5-7a2 2 0 0 1 3-2l1 1',caption:'M3 5h18v14H3z M10 10H7v4h3 M17 10h-3v4h3'}
 return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d[tipo]||d.play}/></svg>
}
export function DemonstracaoPrumoQa({ tema }: { tema: 'original' | 'claro' }) {
  const quadro = useRef<HTMLIFrameElement>(null)
  const player=useRef<HTMLDivElement>(null)
  const [estado, setEstado] = useState(estadoInicial)
  const [capitulos,setCapitulos]=useState<CapituloDemo[]>([])
  const [tentativa,setTentativa]=useState(0)
  const [demorou,setDemorou]=useState(false)
  const [legenda, setLegenda] = useState('')
  const [narra, setNarra] = useState(true)
  const [mostrarLegenda,setMostrarLegenda]=useState(true)
  const [aviso, setAviso] = useState('')
  const [erro,setErro]=useState('')
  const [destino,setDestino]=useState<number|null>(null)
  const destinoRef=useRef<number|null>(null)
  const [previa,setPrevia]=useState<number|null>(null)
  const previaRef=useRef<number|null>(null)
  const falaAtual = useRef('')
  const falaPausada = useRef(false)
  const falaFinalizada = useRef(false)
  const voz = useRef(true)
  const audio = useRef<HTMLAudioElement>(null)
  const [vozesDisponiveis,setVozesDisponiveis]=useState<VozDaDemonstracao[]>([])
  const [vozEscolhida,setVozEscolhida]=useState('natural')
  const [volume,setVolume]=useState(100)
  const [velocidade,setVelocidade]=useState(1)
  const preferencias=useRef({voz:vozEscolhida,volume,velocidade})
  const ultimaFala=useRef<{texto:string;chave:string;indice:number}|null>(null)
  const geracao=useRef(0)
  const estadoAtual=useRef(estadoInicial)
  const temaAtual=useRef(tema);temaAtual.current=tema
  const enviar = (tipo: string, extra: Record<string, unknown> = {}) => {quadro.current?.contentWindow?.postMessage({prumoDemo:1,tipo,...extra},'*')}
  const configurar=()=>{enviar('tema',{valor:temaAtual.current==='claro'?'claro':'escuro'});enviar('som',{ligado:true});enviar('velocidade',{valor:preferencias.current.velocidade})}
  const calar=()=>{geracao.current++;falaAtual.current='';falaPausada.current=false;falaFinalizada.current=false;const a=audio.current;if(a){a.onended=a.onerror=null;a.pause();a.removeAttribute('src');a.load()}quadro.current?.ownerDocument.defaultView?.speechSynthesis?.cancel()}
  const pausarAudio=()=>{falaPausada.current=true;audio.current?.pause();quadro.current?.ownerDocument.defaultView?.speechSynthesis?.pause()}
  const retomarAudio=()=>{if(!falaPausada.current)return;falaPausada.current=false;if(falaFinalizada.current)return;const a=audio.current;if(a?.getAttribute('src'))void a.play().catch(()=>setAviso('Não foi possível retomar o áudio.'));else quadro.current?.ownerDocument.defaultView?.speechSynthesis?.resume()}
  const narrar=(f:{texto:string;chave:string;indice:number},concluir=true)=>{
    calar();const seq=geracao.current;falaAtual.current=f.indice+':'+f.texto
    const win=quadro.current?.ownerDocument.defaultView
    if(!win)return
    const fim=()=>{if(seq!==geracao.current)return;falaFinalizada.current=true;if(concluir)enviar('fala-fim',{indice:f.indice})}
    const indisponivel=()=>{if(seq===geracao.current&&concluir)enviar('fala-indisponivel',{indice:f.indice})}
    const sintetizar=()=>{
    if(seq!==geracao.current)return
    const a=audio.current;if(a){a.onended=a.onerror=null;a.pause();a.removeAttribute('src');a.load()}
    const synth=win.speechSynthesis, Voz=win.SpeechSynthesisUtterance
    if(!synth||!Voz){setAviso('Este navegador não oferece narração. Acompanhe pela legenda.');indisponivel();return}
    const disponiveis=vozesPortugues(win), v=disponiveis.find(v=>v.voiceURI===preferencias.current.voz)??disponiveis.find(v=>/natural|neural|online|google/i.test(v.name))??disponiveis.find(v=>!/Maria/i.test(v.name))
    // Nunca reproduzir gravações do roteiro anterior: texto e legenda são a mesma fonte.
    if(!v){setAviso('Voz natural indisponível neste navegador. Use a legenda ou outra voz em português.');indisponivel();return}
    const u=new Voz(f.texto);u.voice=v;u.lang=v?.lang??'pt-BR';u.volume=voz.current?preferencias.current.volume/100:0;u.rate=preferencias.current.velocidade
    u.onend=fim;u.onerror=()=>{if(seq===geracao.current){setAviso('Não foi possível reproduzir a voz. Confira as vozes em português do navegador.');indisponivel()}}
    setAviso('');try{synth.speak(u)}catch{setAviso('Narração indisponível. Acompanhe pela legenda.');indisponivel()}
    }
    const a=audio.current
    if(preferencias.current.voz!=='natural'||!a){sintetizar();return}
    let falhou=false
    const fallback=()=>{if(falhou||seq!==geracao.current)return;falhou=true;sintetizar()}
    a.volume=preferencias.current.volume/100;a.muted=!voz.current;a.playbackRate=preferencias.current.velocidade;a.onended=fim;a.onerror=fallback
    setAviso('');a.src='/sites-gerados/demonstracoes/prumo-qa/midia/narracao-cadu/'+hashDaNarracao(f.texto)+'.mp3';a.load();a.play().catch(fallback)
  }
  useEffect(() => {
    const win = quadro.current?.ownerDocument.defaultView
    if (!win) return
    const atualizarVozes=()=>setVozesDisponiveis(vozesPortugues(win).map(v=>({id:v.voiceURI,nome:v.name})))
    atualizarVozes();win.speechSynthesis?.addEventListener('voiceschanged',atualizarVozes)
    const receber = (ev: MessageEvent) => {
      if(ev.source !== quadro.current?.contentWindow || ev.origin !== 'null' || ev.data?.prumoDemo !== 1 || ev.data?.tipo !== 'estado') return
      const m = ev.data, e = m.estado
      if(!e || !Number.isInteger(e.indice) || !Number.isInteger(e.total) || e.total < 1 || e.total > 10000 || e.indice < 0 || e.indice > e.total) return
      const novo:EstadoDemo={ativo:e.ativo===true,pausado:e.pausado===true,livre:e.livre===true,concluido:e.concluido===true,indice:e.indice,total:e.total,pronto:e.pronto===true,buscando:Number.isInteger(e.buscando)?e.buscando:null}
      if(novo.pronto&&!estadoAtual.current.pronto)configurar()
      estadoAtual.current=novo;setEstado(novo)
      if(Array.isArray(m.capitulos))setCapitulos(m.capitulos.filter((c:CapituloDemo)=>typeof c?.nome==='string'&&Number.isInteger(c.indice)&&c.indice>=0&&c.indice<e.total).slice(0,100))
      if(Array.isArray(e.falhas)&&e.falhas.length){setErro(String(e.falhas.at(-1)).slice(0,500));destinoRef.current=null;setDestino(null)}
      if(destinoRef.current!==null&&novo.pronto&&novo.buscando===null&&novo.indice===destinoRef.current){destinoRef.current=null;setDestino(null)}
      if(novo.livre){if(falaAtual.current)calar();setAviso('')}
      setLegenda(typeof m.texto==='string'&&m.texto?m.texto.slice(0,2500):typeof m.legenda==='string'?m.legenda.slice(0,2500):'')
      if(ultimaFala.current?.indice!==e.indice)ultimaFala.current=null
      const texto=typeof m.fala==='string'?m.fala.slice(0,2500):''
      if(texto)ultimaFala.current={texto,chave:typeof m.chave==='string'?m.chave.slice(0,4000):texto,indice:e.indice}
      if(novo.livre||novo.buscando!==null||destinoRef.current!==null){if(falaAtual.current)calar();return}
      if(novo.pausado||!novo.ativo){if(falaAtual.current&&!falaPausada.current)pausarAudio();return}
      const f=ultimaFala.current
      if(f&&f.indice===e.indice){if(falaAtual.current!==f.indice+':'+f.texto)narrar(f);else if(falaPausada.current)retomarAudio()}
    }
    win.addEventListener('message',receber)
    return ()=>{win.removeEventListener('message',receber);win.speechSynthesis?.removeEventListener('voiceschanged',atualizarVozes);calar();win.speechSynthesis?.cancel()}
  },[])
  useEffect(()=>{enviar('tema',{valor:tema==='claro'?'claro':'escuro'})},[tema])
  const atualizarAudio=(novaVoz:string,novoVolume:number,novaVelocidade:number)=>{preferencias.current={voz:novaVoz,volume:novoVolume,velocidade:novaVelocidade};setVozEscolhida(novaVoz);setVolume(novoVolume);setVelocidade(novaVelocidade);if(audio.current){audio.current.volume=novoVolume/100;audio.current.playbackRate=novaVelocidade}enviar('velocidade',{valor:novaVelocidade})}
  const alternarVoz=()=>{const ativa=!narra;voz.current=ativa;setNarra(ativa);setAviso('');if(audio.current?.getAttribute('src'))audio.current.muted=!ativa;else if(!ativa){quadro.current?.ownerDocument.defaultView?.speechSynthesis?.cancel();falaFinalizada.current=true;enviar('fala-indisponivel',{indice:estadoAtual.current.indice})}}
  const pronto=estado.pronto&&estado.total>0
  const buscando=destino!==null||estado.buscando!==null
  const tocando=estado.ativo&&!estado.pausado&&!buscando
  useEffect(()=>{if(pronto)return;const win=quadro.current?.ownerDocument.defaultView;if(!win)return;const id=win.setTimeout(()=>setDemorou(true),18000);return()=>win.clearTimeout(id)},[pronto,tentativa])
  const limparBusca=()=>{destinoRef.current=null;setDestino(null);previaRef.current=null;setPrevia(null)}
  const tentarNovamente=()=>{calar();limparBusca();estadoAtual.current=estadoInicial;setEstado(estadoInicial);setDemorou(false);setAviso('');setErro('');setLegenda('');setTentativa(v=>v+1)}
  const ir=(n:number,livre=estado.livre,tocar=!livre)=>{if(!pronto)return;const i=Math.max(0,Math.min(estado.total-1,Math.round(n)));previaRef.current=null;setPrevia(null);calar();setErro('');setAviso('');destinoRef.current=i;setDestino(i);enviar('ir-direto',{indice:i,livre,tocar})}
  const confirmarPrevia=()=>{const n=previaRef.current;if(n!==null){previaRef.current=null;setPrevia(null);if(n!==estadoAtual.current.indice)ir(n)}}
  const alternarReproducao=()=>{if(buscando)return;if(tocando){pausarAudio();enviar('pausar-direto')}else if(estado.pausado&&!estado.livre){enviar('retomar-direto')}else ir(estado.indice,false,true)}
  const capAtual=[...capitulos].reverse().find(c=>c.indice<=Math.min(previa??destino??estado.indice,estado.total-1))
  const fullscreen=async()=>{const el=player.current;if(!el)return;try{const doc=el.ownerDocument;if(doc.fullscreenElement)await doc.exitFullscreen();else await el.requestFullscreen()}catch{setAviso('Use F11 para ampliar a janela do navegador.')}}
  return <div ref={player} className="docs-demo" data-pronto={pronto?'sim':'nao'} data-buscando={buscando?'sim':'nao'}>
    <div className="docs-demo__janela"><iframe key={tentativa} ref={quadro} title="Demonstração interativa do Prumo QA" src={origemDemo}
      sandbox="allow-scripts allow-forms" allow="microphone 'none'; camera 'none'; geolocation 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'"
      referrerPolicy="no-referrer" onLoad={configurar}/>
    {!pronto&&<div className="docs-demo__carregamento" role="status"><strong>{erro?'Não foi possível concluir a etapa.':buscando?'Abrindo a etapa '+((destino??estado.buscando??0)+1)+'…':demorou?'A demonstração está demorando para responder.':'Carregando a demonstração…'}</strong><span>{erro?erro:buscando?'Abrindo a seção selecionada.':demorou?'Tente novamente.':'Preparando os dados fictícios.'}</span>{(demorou||erro||buscando)&&<button type="button" onClick={tentarNovamente}>{buscando?'Cancelar e voltar ao início':'Tentar novamente'}</button>}</div>}
    </div>
    <audio ref={audio} preload="none" aria-hidden="true" />
    <div className="docs-demo__player">
      {!estado.livre&&mostrarLegenda&&(legenda||aviso)&&<p role="status" className="docs-demo__legenda">{legenda||aviso}{legenda&&aviso&&<small> · {aviso}</small>}</p>}
      {erro&&<p className="docs-demo__legenda" role="status">{erro}</p>}
      <div className="docs-demo__linha-tempo">
        <input type="range" aria-label="Progresso da apresentação" min={0} max={Math.max(0,estado.total-1)} value={previa??destino??Math.min(estado.indice,Math.max(0,estado.total-1))} disabled={!pronto} onChange={e=>{const n=Number(e.target.value);previaRef.current=n;setPrevia(n)}} onPointerUp={confirmarPrevia} onKeyUp={e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown','Enter'].includes(e.key))confirmarPrevia()}} onBlur={confirmarPrevia}/>
        <span>{pronto?'Etapa '+((previa??destino??Math.min(estado.indice,estado.total-1))+1)+' de '+estado.total:'Carregando…'}</span>
      </div>
      <div className="docs-demo__controles" role="group" aria-label="Controles da demonstração">
        <div className="docs-demo__modo"><button type="button" disabled={!pronto} aria-pressed={!estado.livre} onClick={()=>{if(estado.livre)ir(estado.indice,false,true);else if(estado.pausado)alternarReproducao()}}><IconePlayer tipo="robot"/>Guia robô</button><button type="button" disabled={!pronto} aria-pressed={estado.livre} onClick={()=>{calar();limparBusca();setErro('');setAviso('');enviar('modo-direto',{livre:true})}}><IconePlayer tipo="hand"/>Eu sozinho</button></div>
        <button type="button" title="Etapa anterior" aria-label="Etapa anterior" disabled={!pronto||(previa??destino??estado.indice)===0} onClick={()=>ir((previa??destino??estado.indice)-1)}><IconePlayer tipo="back"/></button>
        <button className="docs-demo__play" type="button" title={tocando?'Pausar':'Reproduzir'} aria-label={tocando?'Pausar':'Reproduzir'} disabled={!pronto} onClick={alternarReproducao}><IconePlayer tipo={tocando?'pause':'play'}/></button>
        <button type="button" title="Próxima etapa" aria-label="Próxima etapa" disabled={!pronto||(previa??destino??estado.indice)>=estado.total-1} onClick={()=>ir((previa??destino??estado.indice)+1)}><IconePlayer tipo="next"/></button>
        <button type="button" title="Reiniciar" aria-label="Reiniciar" disabled={!pronto} onClick={()=>ir(0,estado.livre,!estado.livre)}><IconePlayer tipo="restart"/></button>
        <button type="button" aria-label={narra?'Desligar voz':'Ativar voz'} title={narra?'Desligar voz':'Ativar voz'} aria-pressed={narra} disabled={!pronto} onClick={alternarVoz}><IconePlayer tipo={narra?'sound':'mute'}/></button>
        <input className="docs-demo__volume" aria-label="Volume da voz" title={'Volume '+volume+'%'} type="range" min={0} max={100} value={volume} onChange={e=>atualizarAudio(vozEscolhida,Number(e.target.value),velocidade)}/>
        <select className="docs-demo__capitulo" aria-label="Selecionar capítulo" value={capAtual?.indice??''} disabled={!pronto||!capitulos.length} onChange={e=>ir(Number(e.target.value))}>{!capitulos.length&&<option value="">Carregando</option>}{capitulos.map(c=><option key={c.indice} value={c.indice}>{c.nome}</option>)}</select>
        <div className="docs-demo__direita">
          <button type="button" aria-label="Legendas" title="Legendas" aria-pressed={mostrarLegenda} onClick={()=>setMostrarLegenda(v=>!v)}><IconePlayer tipo="caption"/></button>
          <details className="docs-demo__config"><summary title="Configurações" aria-label="Configurações da reprodução"><IconePlayer tipo="settings"/></summary><div className="docs-demo__audio">

            <label>Voz (próxima fala)<select aria-label="Voz da narração" value={vozEscolhida} onChange={e=>{atualizarAudio(e.target.value,volume,velocidade);}}><option value="natural">Cadu · Português brasileiro</option><option value="">Português (navegador)</option>{vozesDisponiveis.map(v=><option key={v.id} value={v.id}>{v.nome}</option>)}</select></label>
            <label>Velocidade<select aria-label="Velocidade da voz" value={velocidade} onChange={e=>atualizarAudio(vozEscolhida,volume,Number(e.target.value))}>{[.75,1,1.25,1.5,2].map(v=><option key={v} value={v}>{v}×</option>)}</select></label>
            <button type="button" disabled={!pronto||estado.livre||!ultimaFala.current} onClick={()=>{const f=ultimaFala.current;if(f){if(estado.pausado){ir(estado.indice,false,true)}else narrar(f,tocando)}}}>Repetir fala atual</button>
          </div></details>
          <button type="button" title="Tela cheia" aria-label="Tela cheia" onClick={()=>void fullscreen()}><IconePlayer tipo="full"/></button>
        </div>
      </div>
    </div>
  </div>
}
