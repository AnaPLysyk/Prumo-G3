import {useEffect,useRef,useState} from 'react'
import type {VideoPassarela} from '../../../compartilhado/recursos-3d/passarela-3d'

const tempo=(s:number)=>s.toFixed(1).replace('.',',')+' s'
export default function LinhaDoTempoVideo({video,aoMudar}:{video:VideoPassarela;aoMudar:(dados:Partial<VideoPassarela>)=>void}){
 const ref=useRef<HTMLVideoElement>(null)
 const [duracao,setDuracao]=useState(0),[quadros,setQuadros]=useState<string[]>([]),[erro,setErro]=useState('')
 useEffect(()=>{
  setDuracao(0);setQuadros([]);setErro('')
  const m=ref.current;if(!m||!video.url)return
  const doc=m.ownerDocument,win=doc.defaultView;if(!win)return
  let vivo=true
  const falha=()=>{if(vivo)setErro('Não foi possível obter a duração do vídeo. Confira o endereço e o CORS.')}
  const preparar=async()=>{
   if(!Number.isFinite(m.duration)||m.duration<=0){falha();return}
   const d=Math.min(600,m.duration);setDuracao(d)
   const c=doc.createElement('canvas');c.width=96;c.height=54
   const ctx=c.getContext('2d');if(!ctx)return
   const imagens:string[]=[]
   for(let i=0;i<5&&vivo;i++){
    const t=Math.min(Math.max(0,d-.04),d*(i+.5)/5)
    const ok=await new Promise<boolean>(resolve=>{
     let timer=0
     const terminar=(ok:boolean)=>{win.clearTimeout(timer);m.removeEventListener('seeked',concluiu);resolve(ok)}
     const concluiu=()=>terminar(true)
     m.addEventListener('seeked',concluiu,{once:true});timer=win.setTimeout(()=>terminar(false),1800)
     try{m.currentTime=t}catch{terminar(false)}
    })
    if(!vivo||!ok)break
    try{ctx.drawImage(m,0,0,96,54);imagens.push(c.toDataURL('image/jpeg',.65));setQuadros([...imagens])}catch{break}
   }
  }
  m.addEventListener('loadedmetadata',preparar,{once:true});m.addEventListener('error',falha)
  if(m.readyState>=1){m.removeEventListener('loadedmetadata',preparar);void preparar()}
  return()=>{vivo=false;m.removeEventListener('loadedmetadata',preparar);m.removeEventListener('error',falha)}
 },[video.url])
 if(!video.url)return null
 const max=duracao||Math.max(10,video.fim),a=Math.min(video.inicio,Math.max(0,max-.1)),b=Math.min(max,Math.max(a+.1,video.fim))
 return <div className="video-timeline" aria-label="Linha do tempo do vídeo">
  <video key={video.url} ref={ref} src={video.url} crossOrigin="anonymous" preload="metadata" muted playsInline hidden/>
  <div className="video-timeline__cabecalho"><strong>Recorte do vídeo</strong><output>{tempo(Math.max(0,b-a))}</output></div>
  <div className="video-timeline__faixa" aria-hidden="true">
   {Array.from({length:5},(_,i)=><span key={i}>{quadros[i]&&<img src={quadros[i]} alt=""/>}</span>)}
   <i style={{left:a/max*100+'%',width:(b-a)/max*100+'%'}}/>
  </div>
  <label>Entrada <output>{tempo(a)}</output><input aria-label="Marcador de entrada do vídeo" type="range" min={0} max={Math.max(0,b-.1)} step={.1} value={a} onChange={e=>aoMudar({inicio:Number(e.target.value)})}/></label>
  <label>Saída <output>{tempo(b)}</output><input aria-label="Marcador de saída do vídeo" type="range" min={Math.min(max,a+.1)} max={max} step={.1} value={b} onChange={e=>aoMudar({fim:Number(e.target.value)})}/></label>
  <div className="video-timeline__cabecalho"><small>0 s – {duracao?tempo(duracao):'carregando duração'}</small><button type="button" className="botao-simples" disabled={!duracao||duracao<.1} onClick={()=>aoMudar({inicio:0,fim:duracao})}>Usar trecho inteiro</button></div>
  {erro&&<small role="status">{erro}</small>}
 </div>
}
