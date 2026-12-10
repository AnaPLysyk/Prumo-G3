import {ehLinkWhatsapp,tipoDaAcao,type AcaoMonitorada} from '../../../backend/sites-gerados/monitoramento/contrato-monitoramento'
import {registrarDesempenho} from './desempenho-publico'

export function monitorarComponentes(raiz:HTMLElement,endereco:string,pagina:string){
 const doc=raiz.ownerDocument,win=doc.defaultView
 if(!win)return ()=>{}
 const seletor='[data-desempenho-acoes]'
 const elemento=(e:Event)=>{const n=e.target as Element|null;return n?.nodeType===1?n:null}
 const dono=(el:Element|null)=>el?.closest<HTMLElement>('[data-desempenho-componente]')??null
 const permite=(el:HTMLElement|null,acao:AcaoMonitorada)=>Boolean(el?.dataset.desempenhoAcoes?.split(' ').includes(acao))
 const enviar=(el:HTMLElement|null,acao:AcaoMonitorada,duracaoMs?:number)=>{
  if(!el||!permite(el,acao)||!el.dataset.desempenhoComponente)return
  registrarDesempenho(endereco,pagina,tipoDaAcao(acao),{componente:el.dataset.desempenhoComponente,acao,...(acao==='whatsapp_link'?{whatsappId:el.dataset.desempenhoComponente}:{}),...(duracaoMs?{duracaoMs}:{})})
 }
 const vistos=new Set<string>(),visiveis=new Set<Element>(),observados=new Set<Element>()
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const e of entries){
   const el=e.target as HTMLElement
   const visivel=e.isIntersecting&&(e.intersectionRatio>=.25||e.intersectionRect.height>=150)
   if(visivel)visiveis.add(el);else visiveis.delete(el)
   if(visivel&&doc.visibilityState==='visible'&&permite(el,'exibicao')&&!vistos.has(el.dataset.desempenhoComponente??'')){
    vistos.add(el.dataset.desempenhoComponente??'');enviar(el,'exibicao')
   }
  }
 },{threshold:[0,.05,.25,.5]}):null
 const observar=()=>{
  for(const el of observados)if(!raiz.contains(el)){observer?.unobserve(el);observados.delete(el);visiveis.delete(el)}
  for(const el of raiz.querySelectorAll<HTMLElement>(seletor))if(!observados.has(el)&&(permite(el,'exibicao')||permite(el,'video_tempo'))){observados.add(el);observer?.observe(el)}
 }
 observar()
 const mutation=new MutationObserver(observar);mutation.observe(raiz,{childList:true,subtree:true})
 const clique=(e:Event)=>{
  const alvo=elemento(e),control=alvo?.closest('a[href],button,summary')
  if(!control||control.matches(':disabled,[aria-disabled=true],button[type=submit]')||control.closest('a.site-whatsapp'))return
  const el=dono(control)
  if(control.matches('summary')){if(!control.parentElement?.hasAttribute('open'))enviar(el,'faq_abertura');return}
  if(permite(el,'marca_controle')&&control.matches('button')){enviar(el,'marca_controle');return}
  if(control.matches('a[href]')&&ehLinkWhatsapp((control as HTMLAnchorElement).href)&&permite(el,'whatsapp_link')){enviar(el,'whatsapp_link');return}
  enviar(el,'clique')
 }
 const submit=(e:Event)=>{const el=dono(elemento(e));enviar(el,'formulario_encaminhado')}
 const play=(e:Event)=>enviar(dono(elemento(e)),'video_reproducao')
 const ended=(e:Event)=>enviar(dono(elemento(e)),'video_conclusao')
 const missao=(e:Event)=>enviar(dono(elemento(e)),'missao_concluida')
 const cena=(e:Event)=>enviar(dono(elemento(e)),'cena_interacao')
 const rolagens=new Map<Element,{pos:number;ultimo:number}>()
 const scroll=(e:Event)=>{
  const el=elemento(e);if(!el||el.scrollWidth<=el.clientWidth+1)return
  const c=dono(el);if(!permite(c,'navegacao'))return
  const anterior=rolagens.get(el)??{pos:0,ultimo:0},agora=performance.now()
  if(Math.abs(el.scrollLeft-anterior.pos)>=24&&agora-anterior.ultimo>=700){enviar(c,'navegacao');rolagens.set(el,{pos:el.scrollLeft,ultimo:agora})}
 }
 const videos=new Map<HTMLVideoElement,{inicio:number;pos:number}>()
 function amostrar(){
  const agora=performance.now()
  for(const v of raiz.querySelectorAll<HTMLVideoElement>('video')){
   const el=dono(v);if(!permite(el,'video_tempo'))continue
   const anterior=videos.get(v)
   if(anterior&&!v.seeking&&v.currentTime>anterior.pos&&doc.visibilityState==='visible'&&el&&visiveis.has(el)){
    const ms=Math.floor(Math.min(30000,agora-anterior.inicio,(v.currentTime-anterior.pos)*1000/Math.max(.25,v.playbackRate)))
    if(ms>0)enviar(el,'video_tempo',ms)
   }
   if(!v.paused&&!v.ended&&!v.seeking&&doc.visibilityState==='visible'&&el&&visiveis.has(el))videos.set(v,{inicio:agora,pos:v.currentTime});else videos.delete(v)
  }
  for(const v of videos.keys())if(!raiz.contains(v))videos.delete(v)
 }
 const visibilidade=()=>{if(doc.visibilityState!=='visible')videos.clear();else{for(const el of visiveis){const c=el as HTMLElement,k=c.dataset.desempenhoComponente??'';if(permite(c,'exibicao')&&!vistos.has(k)){vistos.add(k);enviar(c,'exibicao')}}amostrar()}}
 const listeners:[string,EventListener][]=[['click',clique],['submit',submit],['play',play],['playing',amostrar],['pause',amostrar],['ended',ended],['seeking',e=>{const v=elemento(e);if(v)videos.delete(v as HTMLVideoElement)}],['scroll',scroll],['prumo:missao-concluida',missao],['prumo:cena-interacao',cena]]
 for(const [n,f] of listeners)raiz.addEventListener(n,f,true)
 doc.addEventListener('visibilitychange',visibilidade)
 win.addEventListener('pagehide',amostrar)
 const timer=win.setInterval(amostrar,15000)
 return ()=>{amostrar();win.clearInterval(timer);observer?.disconnect();mutation.disconnect();doc.removeEventListener('visibilitychange',visibilidade);win.removeEventListener('pagehide',amostrar);for(const [n,f] of listeners)raiz.removeEventListener(n,f,true)}
}
