import {useEffect,useRef,useState} from 'react'
import type {CSSProperties} from 'react'
export default function FundoVideoSecao({url,semMovimento,edicao,ajuste,posicao,estilo,secaoId}:{url:string;semMovimento:boolean;edicao:boolean;ajuste?:string;posicao?:string;estilo:CSSProperties;secaoId:string}){
 const ref=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null)
 const [pausado,setPausado]=useState(false)
 useEffect(()=>{
  const el=ref.current,v=video.current,pai=el?.parentElement,w=el?.ownerDocument.defaultView
  if(!el||!v||!pai||!w)return
  const media=w.matchMedia('(prefers-reduced-motion: reduce)')
  let visivel=true
  const permitido=()=>!semMovimento&&!media.matches&&!pausado
  const atualizar=()=>{if(visivel&&permitido())void v.play().catch(()=>{});else v.pause()}
  const io=new w.IntersectionObserver(es=>{visivel=es[0]?.isIntersecting??false;atualizar()},{threshold:.05})
  io.observe(pai);media.addEventListener('change',atualizar);atualizar()
  const mover=(e:PointerEvent)=>{if(!permitido()||edicao||e.pointerType==='touch')return;const r=pai.getBoundingClientRect();el.style.setProperty('--video-x',((e.clientX-r.left)/Math.max(1,r.width)-.5)*16+'px');el.style.setProperty('--video-y',((e.clientY-r.top)/Math.max(1,r.height)-.5)*10+'px')}
  const sair=()=>{el.style.removeProperty('--video-x');el.style.removeProperty('--video-y')}
  pai.addEventListener('pointermove',mover);pai.addEventListener('pointerleave',sair)
  return()=>{io.disconnect();media.removeEventListener('change',atualizar);pai.removeEventListener('pointermove',mover);pai.removeEventListener('pointerleave',sair);v.pause();sair()}
 },[url,semMovimento,edicao,pausado])
 return <><div ref={ref} className="site-secao-fundo site-secao-fundo--filme" aria-hidden="true" data-acao-fundo-secao={edicao?secaoId:undefined} style={estilo}><video ref={video} src={url} muted loop playsInline preload="metadata" tabIndex={-1} style={{objectFit:ajuste==='conter'?'contain':'cover',objectPosition:posicao==='topo'?'center top':posicao==='base'?'center bottom':'center'}}/></div>{!edicao&&!semMovimento&&<button type="button" className="site-filme-controle" onClick={()=>setPausado(v=>!v)} aria-label={pausado?'Reproduzir vídeo de fundo':'Pausar vídeo de fundo'}>{pausado?'▶':'Ⅱ'}</button>}</>
}
