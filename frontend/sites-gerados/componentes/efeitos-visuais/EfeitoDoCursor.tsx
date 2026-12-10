import {useEffect,useRef,useState} from 'react'
import type {AparenciaDoSite} from '../../documento-do-site/modelo-site'
export default function EfeitoDoCursor({efeito,cor,semMovimento=false}:{efeito:AparenciaDoSite['efeitoDoCursor'];cor:string;semMovimento?:boolean}){
 const ref=useRef<HTMLDivElement>(null)
 const [movimentoReduzido,setMovimentoReduzido]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 useEffect(()=>{
  if(typeof window==='undefined')return
  const preferencia=window.matchMedia('(prefers-reduced-motion: reduce)')
  const atualizar=()=>setMovimentoReduzido(preferencia.matches)
  atualizar();preferencia.addEventListener('change',atualizar)
  return()=>preferencia.removeEventListener('change',atualizar)
 },[])
 useEffect(()=>{
  const el=ref.current,raiz=el?.parentElement,janela=el?.ownerDocument.defaultView
  if(!el||!raiz||!janela||semMovimento||movimentoReduzido||!efeito||efeito==='nenhum')return
  const reduzir=janela.matchMedia('(prefers-reduced-motion: reduce)'),ponteiro=janela.matchMedia('(any-pointer: fine)')
  const pontos=Array.from(el.querySelectorAll<HTMLElement>('i'))
  let frame=0,ativo=false,x=0,y=0,ultimo=0
  const pos=pontos.map(()=>({x:0,y:0}))
  const parar=()=>{ativo=false;el.dataset.ativo='false';if(frame)janela.cancelAnimationFrame(frame);frame=0;ultimo=0}
  const desenhar=(t:number)=>{
   frame=0
   if(!ativo||reduzir.matches||!ponteiro.matches)return
   const dt=ultimo?Math.min(50,t-ultimo):16;ultimo=t
   for(let i=0;i<pos.length;i++){
    const alvo=i?pos[i-1]:{x,y},p=pos[i],k=efeito==='elastico'?.14:.36
    const suavizar=1-Math.pow(1-k,dt/16)
    p.x+=(alvo.x-p.x)*suavizar;p.y+=(alvo.y-p.y)*suavizar
    pontos[i].style.transform='translate3d('+p.x+'px,'+p.y+'px,0) translate(-50%,-50%)'
   }
   if(pos.some((p,i)=>Math.hypot(p.x-(i?pos[i-1].x:x),p.y-(i?pos[i-1].y:y))>.3))frame=janela.requestAnimationFrame(desenhar)
  }
  const mover=(e:PointerEvent)=>{
   if(e.pointerType==='touch'||reduzir.matches||!ponteiro.matches){parar();return}
   const alvo=e.target as Element
   if(alvo.closest?.('a,button,input,select,textarea,[contenteditable=true],[role=button]')){parar();return}
   const b=raiz.getBoundingClientRect();x=e.clientX-b.left;y=e.clientY-b.top
   if(!ativo){for(const p of pos){p.x=x;p.y=y};ativo=true;el.dataset.ativo='true'}
   if(!frame){ultimo=0;frame=janela.requestAnimationFrame(desenhar)}
  }
  raiz.addEventListener('pointermove',mover,{passive:true});raiz.addEventListener('pointerleave',parar)
  janela.addEventListener('blur',parar);janela.addEventListener('scroll',parar,true)
  reduzir.addEventListener('change',parar);ponteiro.addEventListener('change',parar)
  return()=>{parar();raiz.removeEventListener('pointermove',mover);raiz.removeEventListener('pointerleave',parar);janela.removeEventListener('blur',parar);janela.removeEventListener('scroll',parar,true);reduzir.removeEventListener('change',parar);ponteiro.removeEventListener('change',parar)}
 },[efeito,semMovimento,movimentoReduzido])
 if(!efeito||efeito==='nenhum'||semMovimento||movimentoReduzido)return null
 return <div ref={ref} className="site-efeito-cursor" data-efeito={efeito} data-ativo="false" aria-hidden="true" style={{color:cor}}>{Array.from({length:efeito==='rastro'?7:1},(_,i)=><i key={i} style={{opacity:1-i*.12,width:Math.max(4,14-i*1.6),height:Math.max(4,14-i*1.6)}}/>)}</div>
}
