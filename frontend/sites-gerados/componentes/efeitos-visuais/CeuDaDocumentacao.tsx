import { useEffect, useRef } from 'react'

// Mesmo campo estelar do site público do Prumo QA, com ciclo de vida React.
export function CeuDaDocumentacao({ claro, pausado }: { claro:boolean; pausado:boolean }) {
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const cv=ref.current, win=cv?.ownerDocument.defaultView
    if(!cv||!win)return
    const ctx=cv.getContext('2d');if(!ctx)return
    const ruido=(s:number)=>{const x=Math.sin(s)*43758.5453;return x-Math.floor(x)}
    const estrelas=Array.from({length:320},(_,i)=>({x:ruido(i*12.9898+1),y:ruido(i*78.233+2),z:.15+ruido(i*3.17)**2*.85,f:ruido(i*9.71)*6.28,cor:ruido(i*5.3)}))
    const nebulas=[{x:.78,y:.16,cor:'96,72,210',a:.20},{x:.16,y:.82,cor:'24,128,176',a:.16},{x:.52,y:.52,cor:'140,64,170',a:.08},{x:.94,y:.78,cor:'40,90,200',a:.12}]
    const reduzido=win.matchMedia('(prefers-reduced-motion: reduce)')
    let raf=0, alvoX=.5,alvoY=.35,brilhoX=.5,brilhoY=.35
    const pintar=(tempo:number)=>{
      const W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return
      const d=Math.min(win.devicePixelRatio||1,1.5),t=pausado||reduzido.matches?0:tempo
      if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
      ctx.setTransform(d,0,0,d,0,0)
      const fundo=ctx.createLinearGradient(0,0,0,H);fundo.addColorStop(0,claro?'#f4f7fd':'#02040c');fundo.addColorStop(1,claro?'#e3eaf7':'#060c1f');ctx.fillStyle=fundo;ctx.fillRect(0,0,W,H)
      for(const n of nebulas){const x=(n.x+Math.sin(t*.00003+n.x*9)*.03)*W,y=(n.y+Math.cos(t*.000025+n.y*7)*.03)*H,r=Math.max(W,H)*.55,a=claro?n.a*.7:n.a;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+n.cor+','+a+')');g.addColorStop(.45,'rgba('+n.cor+','+a*.35+')');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
      brilhoX+=(alvoX-brilhoX)*.075;brilhoY+=(alvoY-brilhoY)*.075
      for(const s of estrelas){
        const x=(((s.x*W-t*.006*s.z)%W+W)%W)-(brilhoX-.5)*s.z*34,y=s.y*H-(brilhoY-.5)*s.z*22,b=.25+.75*Math.abs(Math.sin(t*.0011*(.4+s.z)+s.f)),r=.35+s.z*1.35
        const cor=claro?(s.cor>.82?'110,80,200':s.cor>.65?'40,100,190':'30,50,90'):(s.cor>.82?'190,170,255':s.cor>.65?'150,205,255':'235,242,255')
        ctx.fillStyle='rgba('+cor+','+b*(claro?.65:.9)+')'
        if(s.z>.82){ctx.shadowColor=claro?'rgba(60,110,200,.6)':'rgba(160,200,255,.9)';ctx.shadowBlur=8}
        ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0
      }
      const halo=ctx.createRadialGradient(brilhoX*W,brilhoY*H,0,brilhoX*W,brilhoY*H,320),hc=claro?'43,98,184':'120,175,255'
      halo.addColorStop(0,'rgba('+hc+','+(claro?.16:.14)+')');halo.addColorStop(1,'rgba('+hc+',0)');ctx.fillStyle=halo;ctx.fillRect(0,0,W,H)
    }
    const loop=(t:number)=>{if(!cv.ownerDocument.hidden)pintar(t);if(!pausado&&!reduzido.matches)raf=win.requestAnimationFrame(loop)}
    const redimensionar=()=>pintar(0)
    const mover=(e:PointerEvent)=>{const r=cv.getBoundingClientRect();if(r.width&&r.height){alvoX=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));alvoY=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}}
    const atualizar=()=>{win.cancelAnimationFrame(raf);loop(0)}
    const obs=new ResizeObserver(redimensionar);obs.observe(cv)
    win.addEventListener('pointermove',mover,{passive:true});reduzido.addEventListener('change',atualizar);loop(0)
    return()=>{obs.disconnect();win.cancelAnimationFrame(raf);win.removeEventListener('pointermove',mover);reduzido.removeEventListener('change',atualizar)}
  },[claro,pausado])
  return <div className="docs-ceu" aria-hidden="true"><canvas ref={ref}/></div>
}
