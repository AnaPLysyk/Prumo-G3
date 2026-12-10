import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import {normalizarCena3D,objetoEfetivo3D,FORMAS_3D,type Forma3D,type ConfigCena3D} from '../../../compartilhado/recursos-3d/cena-3d'
// Three.js 0.159.0 já distribuído localmente pelo Prumo (licença em compartilhado/assistente).
// Carrega somente quando há uma cena, no documento correto (inclusive o iframe da prévia).
type Biblioteca3D=any
const carregamentos=new WeakMap<Document,Promise<Biblioteca3D>>()
function obterThree(doc:Document):Promise<Biblioteca3D>{
 const janela=doc.defaultView as (Window&{THREE?:Biblioteca3D})|null
 if(janela?.THREE)return Promise.resolve(janela.THREE)
 const anterior=carregamentos.get(doc);if(anterior)return anterior
 const promessa=new Promise<Biblioteca3D>((resolve,reject)=>{
  const s=doc.createElement('script');s.src='/sites-gerados/componentes/assistente-do-site/three-0.159.0.min.js';s.async=true
  s.onload=()=>janela?.THREE?resolve(janela.THREE):reject(Error('Motor 3D indisponível'))
  s.onerror=()=>reject(Error('Motor 3D indisponível'));doc.head.append(s)
 })
 carregamentos.set(doc,promessa);promessa.catch(()=>carregamentos.delete(doc));return promessa
}
function geometriaDaForma(T:Biblioteca3D,forma:Forma3D){
 const formas={cubo:()=>new T.BoxGeometry(1.5,1.5,1.5),esfera:()=>new T.SphereGeometry(.95,32,24),anel:()=>new T.TorusGeometry(.75,.28,16,48),octaedro:()=>new T.OctahedronGeometry(1),cone:()=>new T.ConeGeometry(.85,1.8,32),cilindro:()=>new T.CylinderGeometry(.75,.75,1.5,32),dodecaedro:()=>new T.DodecahedronGeometry(1)}
 return formas[forma]()
}

export async function miniaturasCena3D(doc:Document,cor:string):Promise<Partial<Record<Forma3D,string>>>{
 const T=await obterThree(doc)
 let renderer:Biblioteca3D,material:Biblioteca3D
 const imagens:Partial<Record<Forma3D,string>>={}
 try{
  renderer=new T.WebGLRenderer({canvas:doc.createElement('canvas'),alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(144,104,false);renderer.setClearColor(0x000000,0)
  const cena=new T.Scene(),camera=new T.PerspectiveCamera(38,144/104,.1,100)
  camera.position.z=4.5
  cena.add(new T.AmbientLight(0xffffff,.8))
  const luz=new T.DirectionalLight(0xffffff,2);luz.position.set(3,4,5);cena.add(luz)
  const preenchimento=new T.DirectionalLight(0xb9dfff,1);preenchimento.position.set(-4,-1,2);cena.add(preenchimento)
  material=new T.MeshStandardMaterial({color:normalizarCena3D({cor}).cor,metalness:.15,roughness:.32})
  for(const forma of FORMAS_3D){
   const geometria=geometriaDaForma(T,forma),mesh=new T.Mesh(geometria,material)
   try{mesh.rotation.set(.32,.5,.08);cena.add(mesh);renderer.render(cena,camera);imagens[forma]=renderer.domElement.toDataURL('image/png')}
   finally{cena.remove(mesh);geometria.dispose()}
  }
  return imagens
 }finally{material?.dispose();renderer?.dispose();renderer?.forceContextLoss()}
}
const PassarelaVideo=lazy(()=>import('./PassarelaVideo'))
const Passarela3D=lazy(()=>import('./Passarela3D'))
export default function Cena3D(props:Parameters<typeof CenaGeometrica>[0]){
 if(props.config?.passarela?.video){const c=props.config.passarela;return <Suspense fallback={<div role="status">Carregando video...</div>}>{c.videoSecundario?<div className="site-vitrine-modelos" style={{background:c.video!.fundoTransparente?'transparent':c.fundo}}><PassarelaVideo config={{...c,video:{...c.video!,fundoTransparente:true}}} semMovimento={props.semMovimento} modoEdicao={props.modoEdicao}/><PassarelaVideo secundario config={{...c,video:{...c.videoSecundario,fundoTransparente:true}}} semMovimento={props.semMovimento} modoEdicao={props.modoEdicao}/></div>:<PassarelaVideo config={c} semMovimento={props.semMovimento} modoEdicao={props.modoEdicao}/>}</Suspense>}
 if(props.config?.passarela)return <Suspense fallback={<div className="site-passarela-estado" role="status">Carregando passarela 3D...</div>}><Passarela3D config={props.config.passarela} modoEdicao={props.modoEdicao} semMovimento={props.semMovimento}/></Suspense>
 return <CenaGeometrica {...props}/>
}
function CenaGeometrica({config,modoEdicao,semMovimento=false,aoSelecionarObjeto}:{config?:Partial<ConfigCena3D>;modoEdicao:boolean;semMovimento?:boolean;aoSelecionarObjeto?:(indice:number)=>void}){
 const ref=useRef<HTMLDivElement>(null)
 const selecionarRef=useRef(aoSelecionarObjeto);selecionarRef.current=aoSelecionarObjeto
 const c=normalizarCena3D(config),chave=JSON.stringify(c)
 const [estado,setEstado]=useState<'carregando'|'3d'|'alternativo'>('carregando')
 useEffect(()=>{
  const el=ref.current,doc=el?.ownerDocument,janela=doc?.defaultView
  if(!el||!doc||!janela)return
  let cancelado=false,limpar=()=>{}
  setEstado('carregando')
  void obterThree(doc).then(T=>{
   if(cancelado)return
   let renderer:Biblioteca3D
   const recursos:Biblioteca3D[]=[]
   try{
    renderer=new T.WebGLRenderer({alpha:true,antialias:true})
    renderer.setPixelRatio(Math.min(janela.devicePixelRatio||1,1.5))
    renderer.setClearColor(0x000000,0)
    const cena=new T.Scene(),grupo=new T.Group(),camera=new T.PerspectiveCamera(40,1,.1,100)
    camera.position.set(0,0,c.distancia+Math.max(0,c.quantidade-1)*.7)
    for(let i=0;i<c.quantidade;i++){
     const o=objetoEfetivo3D(c,i)
     const geometria=geometriaDaForma(T,o.forma);recursos.push(geometria)
     const material=new T.MeshStandardMaterial({color:o.cor,metalness:o.metal/100,roughness:Math.max(.05,o.rugosidade/100)});recursos.push(material)
     const mesh=new T.Mesh(geometria,material)
     mesh.position.set(o.x,o.y,o.z);mesh.scale.setScalar(o.escala);mesh.rotation.y=o.giro*Math.PI/180
     mesh.userData.indiceObjeto=i
     grupo.add(mesh)
    }
    grupo.rotation.set(c.inclinacao*Math.PI/180,c.giro*Math.PI/180,0)
    cena.add(grupo,new T.AmbientLight(0xffffff,.4))
    const luz=new T.DirectionalLight(0xffffff,1+c.luz/35);luz.position.set(3,4,5);cena.add(luz)
    const preenchimento=new T.DirectionalLight(0xb9dfff,1);preenchimento.position.set(-4,-1,2);cena.add(preenchimento)
    el.appendChild(renderer.domElement);renderer.domElement.setAttribute('aria-hidden','true')
    let frame=0,visivel=true,pressionado=false,x=0,y=0,anterior=0
    const reduzir=semMovimento||janela.matchMedia('(prefers-reduced-motion: reduce)').matches
    const desenhar=()=>{if(!cancelado)renderer.render(cena,camera)}
    const tamanho=()=>{const w=Math.max(1,el.clientWidth),h=Math.max(1,el.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();desenhar()}
    const animar=(agora:number)=>{frame=0;if(cancelado||!visivel||reduzir||!c.velocidade)return;if(anterior&&!pressionado)grupo.rotation.y+=Math.min(50,agora-anterior)*c.velocidade*.000025;anterior=agora;desenhar();frame=janela.requestAnimationFrame(animar)}
    const iniciar=()=>{if(!frame&&!reduzir&&c.velocidade&&visivel){anterior=0;frame=janela.requestAnimationFrame(animar)}}
    const resize=new ResizeObserver(tamanho);resize.observe(el)
    const intersecao=new IntersectionObserver(([e])=>{visivel=e.isIntersecting;if(visivel)iniciar();else if(frame){janela.cancelAnimationFrame(frame);frame=0}});intersecao.observe(el)
    const selecionar=(e:MouseEvent)=>{
     if(!modoEdicao||!selecionarRef.current||e.shiftKey||e.ctrlKey||e.metaKey)return
     const r=renderer.domElement.getBoundingClientRect();if(!r.width||!r.height)return
     const raio=new T.Raycaster();raio.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera)
     const hit=raio.intersectObjects(grupo.children,false)[0]
     if(hit){e.stopPropagation();selecionarRef.current(hit.object.userData.indiceObjeto)}
    }
    el.addEventListener('click',selecionar)
    const down=(e:PointerEvent)=>{if(modoEdicao||!c.interativo)return;el.dispatchEvent(new CustomEvent("prumo:cena-interacao",{bubbles:true}));pressionado=true;x=e.clientX;y=e.clientY;el.setPointerCapture(e.pointerId)}
    const move=(e:PointerEvent)=>{if(!pressionado)return;grupo.rotation.y+=(e.clientX-x)*.012;grupo.rotation.x+=(e.clientY-y)*.012;x=e.clientX;y=e.clientY;desenhar()}
    const up=()=>{pressionado=false}
    const key=(e:KeyboardEvent)=>{if(modoEdicao||!c.interativo||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();el.dispatchEvent(new CustomEvent('prumo:cena-interacao',{bubbles:true}));grupo.rotation.y+=e.key==='ArrowLeft'?-.15:e.key==='ArrowRight'?.15:0;grupo.rotation.x+=e.key==='ArrowUp'?-.15:e.key==='ArrowDown'?.15:0;desenhar()}
    const perdeuContexto=(evento:Event)=>{evento.preventDefault();if(!cancelado){limpar();limpar=()=>{};setEstado('alternativo')}}
    renderer.domElement.addEventListener('webglcontextlost',perdeuContexto)
    el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('keydown',key)
    limpar=()=>{el.removeEventListener('click',selecionar);renderer.domElement.removeEventListener('webglcontextlost',perdeuContexto);if(frame)janela.cancelAnimationFrame(frame);resize.disconnect();intersecao.disconnect();el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);el.removeEventListener('keydown',key);recursos.forEach(r=>r.dispose());renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()}
    tamanho();iniciar();setEstado('3d')
   }catch{recursos.forEach(r=>r.dispose());renderer?.dispose();renderer?.domElement?.remove();setEstado('alternativo')}
  }).catch(()=>{if(!cancelado)setEstado('alternativo')})
  return()=>{cancelado=true;limpar()}
 },[chave,modoEdicao,semMovimento])
 return <div className="site-cena-3d" data-motor-3d={estado} data-forma-3d={c.forma} ref={ref} tabIndex={!modoEdicao&&c.interativo?0:undefined} aria-label={'Cena 3D: '+c.forma+(!modoEdicao&&c.interativo?' — use as setas para girar':'')} style={{touchAction:!modoEdicao&&c.interativo?'pan-y':'auto'}}>
 {estado!=='3d'&&<div className="site-cena-3d__alternativa" aria-hidden="true" style={{color:c.cor}}>{c.forma==='esfera'?'●':c.forma==='anel'?'◎':c.forma==='cone'?'▲':c.forma==='cilindro'?'▮':'⬢'}</div>}
 </div>
}
