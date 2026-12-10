import {useEffect,useRef,useState} from 'react'
import {normalizarPassarela,recortarCorVideo,type ConfigPassarela3D} from '../../../compartilhado/recursos-3d/passarela-3d'

export default function PassarelaVideo({config,semMovimento=false,modoEdicao,secundario=false}:{config:Partial<ConfigPassarela3D>;semMovimento?:boolean;modoEdicao:boolean;secundario?:boolean}){
 const c=normalizarPassarela(config),v=c.video!,chave=JSON.stringify([v.url,v.inicio,v.fim,v.recorte,v.intensidade,v.suavidade,v.qualidade,c.movimento,c.velocidade,v.reproduzirUmaVez,v.revelarMarcaNoFim,v.composicaoCinematografica])
 const profundidade=useRef(v.profundidade);profundidade.current=v.profundidade
 const sombra=useRef(v.sombra??0);sombra.current=v.sombra??0
 const palco=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null),canvas=useRef<HTMLCanvasElement>(null)
 const [ia,setIa]=useState('inativa'),[erro,setErro]=useState(''),[pausa,setPausa]=useState(false),[reduzido,setReduzido]=useState(false)
 useEffect(()=>{
  const el=palco.current,m=video.current,tela=canvas.current,win=el?.ownerDocument.defaultView
  if(!el||!m||!tela||!win||!v.url)return
  let frame=0,visivel=false,vivo=true,pronto=false,concluido=false
  const umaVez=v.reproduzirUmaVez===true&&c.movimento==='automatico'
  el.dataset.introEstado=umaVez?'aguardando':'continua'
  let segmentador:Awaited<ReturnType<typeof import('./segmentacao-humana').criarSegmentadorHumano>>|undefined,carregandoIA=false,ultimoIA=-Infinity
  const fonteIA=el.ownerDocument.createElement('canvas'),ctxIA=fonteIA.getContext('2d')
  setIa(v.recorte==='ia'?'aguardando':'inativa')
  const reduzir=semMovimento||win.matchMedia('(prefers-reduced-motion: reduce)').matches
  setReduzido(reduzir)
  const ctx=tela.getContext('2d',{willReadFrequently:v.recorte!=='nenhum'})
  setErro('')
  const parar=()=>{m.pause();if(frame)win.cancelAnimationFrame(frame);frame=0}
  const limites=()=>[Math.min(v.inicio,Math.max(0,m.duration-.1)),Math.min(v.fim,m.duration)] as const
  const desenho=()=>{
   if(!vivo||!ctx||m.readyState<2)return
   if(v.recorte==='ia'&&segmentador){const agora=win.performance.now();if(agora-ultimoIA<100)return;ultimoIA=agora}
   if(!m.videoWidth||!m.videoHeight)return
   const limite=v.qualidade==='economica'?384:v.qualidade==='alta'&&v.recorte!=='ia'?960:640
   const escala=Math.min(1,limite/Math.max(m.videoWidth,m.videoHeight)),w=Math.max(1,Math.round(m.videoWidth*escala)),h=Math.max(1,Math.round(m.videoHeight*escala))
   if(tela.width!==w||tela.height!==h){tela.width=w;tela.height=h}
   try{
    ctx.clearRect(0,0,w,h);ctx.drawImage(m,0,0,w,h)
    if(v.recorte==='ia'){
     if(!segmentador||!ctxIA){ctx.clearRect(0,0,w,h);return}
     if(fonteIA.width!==w||fonteIA.height!==h){fonteIA.width=w;fonteIA.height=h}ctxIA.drawImage(m,0,0,w,h)
     segmentador.aplicar(fonteIA,ctx,v.intensidade,v.suavidade)
     setIa('pronta')
    }else if(v.recorte!=='nenhum'){
     const img=ctx.getImageData(0,0,w,h)
     recortarCorVideo(img.data,v.recorte,v.intensidade,v.suavidade)
     ctx.putImageData(img,0,0)
     // Sombra de contato acompanha a silhueta real em vez de deslocar a pessoa inteira.
     if(v.composicaoCinematografica&&v.fundoTransparente&&sombra.current>0){
      let min=w,max=-1,base=-1
      for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3)if(img.data[(y*w+x)*4+3]>210){min=Math.min(min,x);max=Math.max(max,x);base=y}
      if(max>min&&base>0){
       const rx=(max-min)*.45,ry=Math.max(4,rx*.09)
       ctx.save();ctx.globalCompositeOperation='destination-over';ctx.translate((min+max)/2,Math.min(h-1,base));ctx.scale(rx,ry)
       const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(0,0,0,'+(sombra.current*.006)+')');g.addColorStop(1,'rgba(0,0,0,0)')
       ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
      }
     }
    }
   }catch{el.dataset.introEstado='erro';setErro('Nao foi possivel processar o video. Verifique o CORS da hospedagem.');parar();vivo=false}
  }
  const scroll=()=>{if(!pronto||!visivel||pausa||reduzir||c.movimento!=='rolagem')return
   const r=el.getBoundingClientRect(),p=Math.min(1,Math.max(0,(win.innerHeight-r.top)/(win.innerHeight+r.height))),[a,b]=limites()
   if(Math.abs(m.currentTime-(a+p*Math.max(0,b-a-.03)))>.06)m.currentTime=a+p*Math.max(0,b-a-.03)
  }
  let ultimoQuadro=-1
  const tick=()=>{frame=0;if(!vivo||!visivel||pausa||reduzir||el.ownerDocument.hidden)return
   const [a,b]=limites();if(umaVez&&m.currentTime>=Math.max(a,b-.045)){concluir();return}if(m.currentTime>=b||m.currentTime<a)m.currentTime=a
   if(m.currentTime!==ultimoQuadro){ultimoQuadro=m.currentTime;desenho()}if(vivo)frame=win.requestAnimationFrame(tick)
  }
  const concluir=()=>{if(!vivo||concluido)return;concluido=true;parar();const [a,b]=limites();const fim=Math.max(a,b-.05);if(Math.abs(m.currentTime-fim)>.015)m.currentTime=fim;else{desenho();el.dataset.introEstado='final'}}
  const iniciar=()=>{if(concluido||!vivo||!pronto||!visivel||pausa||reduzir||el.ownerDocument.hidden){parar();return}if(umaVez)el.dataset.introEstado='reproduzindo'
   if(c.movimento==='rolagem'){m.pause();scroll();desenho()}else{m.playbackRate=c.velocidade/100;void m.play().catch(()=>{if(vivo){el.dataset.introEstado='erro';setErro('Reproducao automatica indisponivel.');parar();}});if(!frame)frame=win.requestAnimationFrame(tick)}
  }
  const metadata=()=>{if(!Number.isFinite(m.duration)||m.duration<=0){el.dataset.introEstado='erro';setErro('Video sem duracao valida.');return}pronto=true;const [a,b]=limites();if(umaVez&&reduzir){concluir();return}if(m.currentTime<a||m.currentTime>=b)m.currentTime=a;iniciar()}
  const desenharBusca=()=>{desenho();if(concluido&&vivo)el.dataset.introEstado='final'}
  const reiniciar=()=>{if(umaVez){concluir();return}if(vivo&&pronto&&!pausa&&!reduzir&&visivel&&c.movimento==='automatico'){m.currentTime=limites()[0];iniciar()}}
  const falha=()=>{if(vivo){el.dataset.introEstado='erro';setErro('Video indisponivel. Confira o link e a permissao CORS.');parar()}}
  const limparProfundidade=()=>{el.style.setProperty('--video-x','0px');el.style.setProperty('--video-y','0px')}
  const mover=(e:PointerEvent)=>{if(reduzir||pausa||!visivel||!profundidade.current||e.pointerType==='touch'||v.composicaoCinematografica)return;const r=el.getBoundingClientRect(),forca=profundidade.current*.28;el.style.setProperty('--video-x',((e.clientX-r.left)/Math.max(1,r.width)-.5)*forca+'px');el.style.setProperty('--video-y',((e.clientY-r.top)/Math.max(1,r.height)-.5)*forca+'px')}
  limparProfundidade();el.addEventListener('pointermove',mover);el.addEventListener('pointerleave',limparProfundidade)
  const carregarIA=()=>{if(v.recorte!=='ia'||segmentador||carregandoIA||!vivo)return;carregandoIA=true;setIa('carregando');void import('./segmentacao-humana').then(mod=>mod.criarSegmentadorHumano(el.ownerDocument)).then(s=>{if(!vivo){s.close();return}segmentador=s;ultimoIA=-Infinity;desenho()}).catch(()=>{if(vivo){setIa('falha');setErro('Recorte por IA indisponivel neste navegador. Use chroma key ou video transparente.');parar()}})}
  const observer=new IntersectionObserver(([e])=>{visivel=e.isIntersecting;if(visivel)carregarIA();iniciar()});observer.observe(el)
  m.addEventListener('loadedmetadata',metadata);m.addEventListener('loadeddata',desenho);m.addEventListener('seeked',desenharBusca);m.addEventListener('error',falha);m.addEventListener('ended',reiniciar)
  win.addEventListener('scroll',scroll,{passive:true});el.ownerDocument.addEventListener('visibilitychange',iniciar)
  if(m.error)falha();else if(m.readyState>=1)metadata()
  return()=>{vivo=false;parar();segmentador?.close();observer.disconnect();limparProfundidade();el.removeEventListener('pointermove',mover);el.removeEventListener('pointerleave',limparProfundidade);win.removeEventListener('scroll',scroll);el.ownerDocument.removeEventListener('visibilitychange',iniciar);m.removeEventListener('loadedmetadata',metadata);m.removeEventListener('loadeddata',desenho);m.removeEventListener('seeked',desenharBusca);m.removeEventListener('error',falha);m.removeEventListener('ended',reiniciar)}
 },[chave,semMovimento,pausa])
 return <div ref={palco} className={'site-passarela'+(secundario?' site-passarela--secundaria':'')} data-motor-video="true" data-segmentacao-ia={ia} style={{background:v.fundoTransparente?'transparent':c.fundo,height:c.telaCheia?'100svh':'clamp(320px, 70vw, '+c.altura+'px)'}}>
  {v.url?<><video ref={video} key={v.url} src={v.url} crossOrigin="anonymous" muted playsInline preload="metadata" style={{position:'absolute',width:1,height:1,opacity:0}} aria-hidden="true"/><canvas ref={canvas} role="img" aria-label="Modelo humano em video" style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:v.ajuste??'contain',transform:'translate(calc('+v.x+'% + var(--video-x, 0px)), calc('+v.y+'% + var(--video-y, 0px))) scale('+v.escala/100+')',transition:'transform 100ms linear',filter:v.sombra&&!v.composicaoCinematografica?'drop-shadow(0 '+(v.sombra*.14)+'px '+(v.sombra*.25)+'px rgba(0,0,0,'+(v.sombra*.006)+'))':undefined}}/></>:<div className={'site-passarela-estado'+(secundario?' site-passarela-aviso':'')} role="status">Adicione um video de moda no Estudio 3D.</div>}
  {v.recorte==='ia'&&(ia==='aguardando'||ia==='carregando')&&v.url&&<div className="site-passarela-estado site-passarela-aviso" role="status">Preparando recorte por IA...</div>}
  {erro&&<div className="site-passarela-estado site-passarela-aviso" role="status">{erro}</div>}
  {v.url&&v.pontos?.map((p,i)=>p.titulo&&(modoEdicao||p.link)&&<span key={i} className="site-vitrine-ponto" style={{left:p.x+'%',top:p.y+'%'}}>{modoEdicao?<span title={p.titulo} aria-label={p.titulo}>{i+1}</span>:<a href={p.link} target="_blank" rel="noopener noreferrer" aria-label={p.titulo} title={p.titulo}>{i+1}<span>{p.titulo}</span></a>}</span>)}
  {v.url&&!semMovimento&&!reduzido&&!modoEdicao&&(!v.reproduzirUmaVez||c.movimento!=='automatico'||(v.fim-v.inicio)/(c.velocidade/100)>5)&&<button className="site-passarela-pausa" type="button" aria-pressed={pausa} onClick={()=>setPausa(p=>!p)}>{pausa?'Retomar video':'Pausar video'}</button>}
 </div>
}
