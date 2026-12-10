import {useEffect,useRef,useState} from 'react'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {baixarGlb,normalizarPassarela,type ConfigPassarela3D} from '../../../compartilhado/recursos-3d/passarela-3d'

type Ator={raiz:T.Group;mixer?:T.AnimationMixer;clip?:T.AnimationClip;andar?:(t:number)=>void}
function material(c:string,metal=0,roughness=.6){return new T.MeshStandardMaterial({color:c,metalness:metal,roughness})}
function mesh(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,grupo:T.Object3D){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;grupo.add(o);return o
}
// Manequins editoriais originais (não são personagens fotorrealistas).
function manequim(i:number):Ator{
 const raiz=new T.Group(),corpo=new T.Group();raiz.add(corpo)
 const paleta=[['#eee1cc','#6d2030','#372728'],['#39443c','#181b1e','#b9a88e'],['#d3a37c','#f1e3cd','#68564a']][i]
 const tecido=material(paleta[0]),contraste=material(paleta[1]),calca=material(paleta[2]),pele=material('#c2a389',.1,.48),sapato=material('#302724',.12,.35)
 const elipse=(a:number,b:number,c:number)=>{const g=new T.SphereGeometry(1,24,16);g.scale(a,b,c);return g}
 // Casaco, gola, cintos e calçado; braços e pernas articulados.
 mesh(new T.CylinderGeometry(.32,.23,.73,32),tecido,0,1.64,0,corpo)
 mesh(new T.CylinderGeometry(.23,.4,.54,32),tecido,0,1.05,0,corpo)
 mesh(new T.BoxGeometry(.13,.54,.03),contraste,0,1.65,.295,corpo)
 mesh(new T.CylinderGeometry(.25,.25,.055,24),contraste,0,1.36,0,corpo)
 mesh(new T.BoxGeometry(.12,.08,.05),material('#c6a46a',.65,.25),0,1.36,.25,corpo)
 mesh(new T.CylinderGeometry(.085,.09,.17,20),pele,0,2.08,0,corpo)
 mesh(elipse(.17,.23,.16),pele,0,2.31,0,corpo)
 mesh(elipse(.18,.13,.17),contraste,0,2.43,-.025,corpo)
 const bracos:T.Group[]=[],pernas:T.Group[]=[],joelhos:T.Group[]=[]
 for(const lado of [-1,1]){
  const braco=new T.Group();braco.position.set(lado*.35,1.91,0);corpo.add(braco)
  mesh(new T.CapsuleGeometry(.095,.38,6,16),tecido,0,-.28,0,braco)
  mesh(elipse(.067,.105,.055),pele,0,-.59,.01,braco);braco.rotation.z=lado*.08;bracos.push(braco)
  const perna=new T.Group();perna.position.set(lado*.15,1.05,0);corpo.add(perna)
  mesh(new T.CapsuleGeometry(.115,.35,6,16),calca,0,-.22,0,perna)
  const joelho=new T.Group();joelho.position.y=-.48;perna.add(joelho)
  mesh(new T.CapsuleGeometry(.09,.32,6,16),calca,0,-.21,0,joelho)
  mesh(elipse(.105,.075,.18),sapato,0,-.48,.075,joelho)
  pernas.push(perna);joelhos.push(joelho)
 }
 if(i===2)corpo.scale.setScalar(.73)
 const andar=(t:number)=>{const fase=t*5.9;corpo.position.y=.02+.025*Math.sin(fase*2);for(let j=0;j<2;j++){const f=fase+j*Math.PI;pernas[j].rotation.x=Math.sin(f)*.44;joelhos[j].rotation.x=Math.max(0,-Math.sin(f))*.5;bracos[j].rotation.x=-Math.sin(f)*.34}}
 return {raiz,andar}
}
function liberar(obj:T.Object3D){
 const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),texturas=new Set<T.Texture>()
 obj.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)texturas.add(v)}}})
 geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());texturas.forEach(t=>{const src=t.source?.data;if(typeof ImageBitmap!=='undefined'&&src instanceof ImageBitmap)src.close();t.dispose()})
}
export default function Passarela3D({config,modoEdicao,semMovimento=false}:{config:Partial<ConfigPassarela3D>;modoEdicao:boolean;semMovimento?:boolean}){
 const ref=useRef<HTMLDivElement>(null),[estado,setEstado]=useState('carregando'),[falhas,setFalhas]=useState(0),[pausado,setPausado]=useState(false),[carregados,setCarregados]=useState(0),[animados,setAnimados]=useState(0),[reduzido,setReduzido]=useState(false)
 const pausa=useRef(false);pausa.current=pausado
 const c=normalizarPassarela(config),chave=JSON.stringify(c)
 useEffect(()=>{
  const el=ref.current,win=el?.ownerDocument.defaultView;if(!el||!win)return
  const abort=new AbortController(),cena=new T.Scene();let vivo=true,frame=0,renderer:T.WebGLRenderer|undefined
  let resize:ResizeObserver|undefined,observer:IntersectionObserver|undefined,visivel=true,ultimo=0,tempo=0
  let remover=()=>{},progresso=.25
  const atores:Ator[]=Array.from({length:3},(_,i)=>manequim(i))
  const reduzir=semMovimento||win.matchMedia('(prefers-reduced-motion: reduce)').matches
  setEstado('carregando');setFalhas(0);setCarregados(0);setAnimados(0);setReduzido(reduzir);setPausado(false)
  const camera=new T.PerspectiveCamera(38,1,.1,60)
  const cenaModelo=(i:number,ator:Ator)=>{const anterior=atores[i];cena.remove(anterior.raiz);liberar(anterior.raiz);atores[i]=ator;cena.add(ator.raiz)}
  const posicao=()=>{
   const r=el.getBoundingClientRect();if(!pausa.current&&!reduzir)progresso=Math.max(0,Math.min(1,(win.innerHeight-r.top)/(win.innerHeight+r.height)))
   const p=progresso
   const fase=reduzir?0:c.movimento==='rolagem'?p*9:tempo
   atores.forEach((a,i)=>{
    const prog=reduzir?.74-i*.23:((fase/9+.74-i/3)%1+1)%1
    const z=-6.5+prog*9.4
    a.raiz.position.set((i-1)*(camera.aspect<.85?1.05:1.45),.08,z)
    a.raiz.rotation.y=0
    if(!reduzir&&!pausa.current){a.andar?.(fase+i*.36);if(a.mixer&&a.clip)a.mixer.setTime((fase+i*.36)%Math.max(.1,a.clip.duration))}
   })
   camera.position.set(c.movimento==='rolagem'&&!reduzir?(p-.5)*1.25:0,2.35,(camera.aspect<.85?10:7.9)-(c.movimento==='rolagem'&&!reduzir?p*.65:0));camera.lookAt(0,1.38,-1.5)
  }
  const desenhar=()=>{if(vivo&&renderer){posicao();renderer.render(cena,camera)}}
  const animar=(agora:number)=>{frame=0;if(!vivo||!visivel||el.ownerDocument.visibilityState==='hidden')return
   if(ultimo&&!pausa.current&&!reduzir)tempo+=Math.min(50,agora-ultimo)/1000*c.velocidade/100
   ultimo=agora;desenhar();if(!reduzir)frame=win.requestAnimationFrame(animar)
  }
  const iniciar=()=>{if(!frame&&vivo&&visivel){ultimo=0;frame=win.requestAnimationFrame(animar)}}
  try{
   renderer=new T.WebGLRenderer({canvas:el.ownerDocument.createElement('canvas'),antialias:true,alpha:false})
   renderer.setPixelRatio(Math.min(win.devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
   renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1
   cena.background=new T.Color(c.fundo);cena.fog=new T.Fog(c.fundo,14,30)
   cena.add(new T.HemisphereLight(0xfff4df,0x554044,2))
   const luz=new T.DirectionalLight(c.luz,3.2);luz.position.set(4,7,4);luz.castShadow=true;luz.shadow.mapSize.set(1024,1024);luz.shadow.camera.left=-7;luz.shadow.camera.right=7;luz.shadow.camera.top=9;luz.shadow.camera.bottom=-9;cena.add(luz)
   const preenchimento=new T.DirectionalLight(0xa9bbc9,1.8);preenchimento.position.set(-5,3,-5);cena.add(preenchimento)
   const piso=material('#594c42',.2,.38);mesh(new T.BoxGeometry(12,.12,24),piso,0,-.07,-4,cena)
   const passarela=material('#9a7e66',.27,.42);mesh(new T.BoxGeometry(5.8,.08,18),passarela,0,.035,-3,cena)
   const metal=material('#b39464',.55,.28),brilho=new T.MeshStandardMaterial({color:c.luz,emissive:c.luz,emissiveIntensity:1.8})
   for(const lado of [-1,1]){mesh(new T.BoxGeometry(.035,.035,18),brilho,lado*2.84,.085,-3,cena);for(let j=0;j<4;j++)mesh(new T.BoxGeometry(.15,4.8,.25),metal,lado*4,2.4,-2-j*3,cena)}
   for(let j=0;j<4;j++){const arco=mesh(new T.TorusGeometry(3.35,.065,12,80,Math.PI),brilho,0,1.75,-2-j*3,cena);arco.rotation.z=0}
   atores.forEach(a=>cena.add(a.raiz))
   renderer.domElement.setAttribute('aria-hidden','true');el.appendChild(renderer.domElement)
   const tamanho=()=>{if(!renderer)return;const w=Math.max(1,el.clientWidth),h=Math.max(1,el.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();desenhar()}
   resize=new ResizeObserver(tamanho);resize.observe(el)
   observer=new IntersectionObserver(([e])=>{visivel=e.isIntersecting;if(visivel)iniciar();else if(frame){win.cancelAnimationFrame(frame);frame=0}});observer.observe(el)
   const visibilidade=()=>{if(el.ownerDocument.visibilityState==='visible')iniciar();else if(frame){win.cancelAnimationFrame(frame);frame=0}}
   const perdeu=(e:Event)=>{e.preventDefault();setEstado('alternativo');if(frame){win.cancelAnimationFrame(frame);frame=0}visivel=false}
   const scroll=()=>{if(c.movimento==='rolagem'&&!reduzir&&!pausa.current)desenhar()}
   renderer.domElement.addEventListener('webglcontextlost',perdeu);el.ownerDocument.addEventListener('visibilitychange',visibilidade);win.addEventListener('scroll',scroll,{passive:true})
   remover=()=>{renderer?.domElement.removeEventListener('webglcontextlost',perdeu);el.ownerDocument.removeEventListener('visibilitychange',visibilidade);win.removeEventListener('scroll',scroll)}
   tamanho();iniciar();setEstado('3d')
   const manager=new T.LoadingManager();manager.setURLModifier(url=>{if(!url.startsWith('blob:'))throw Error('Recurso externo no GLB não permitido.');return url})
   const timeout=win.setTimeout(()=>abort.abort(),15000)
   void Promise.all(c.modelos.map(async(url,i)=>{
    if(!url)return
    try{
     const bytes=await baixarGlb(url,abort.signal)
     const gltf=await new GLTFLoader(manager).parseAsync(bytes,'')
     if(!vivo){liberar(gltf.scene);return}
     const caixa=new T.Box3().setFromObject(gltf.scene),dim=caixa.getSize(new T.Vector3())
     if(!Number.isFinite(dim.y)||dim.y<.001){liberar(gltf.scene);throw Error('Modelo sem geometria válida')}
     const escala=(i===2?1.8:2.5)/dim.y,centro=caixa.getCenter(new T.Vector3()),raiz=new T.Group()
     gltf.scene.scale.multiplyScalar(escala);gltf.scene.position.set(-centro.x*escala,-caixa.min.y*escala,-centro.z*escala)
     gltf.scene.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true}})
     raiz.add(gltf.scene)
     const clip=gltf.animations.find(a=>/walk|catwalk|runway|andar/i.test(a.name))??gltf.animations[0]
     const mixer=clip?new T.AnimationMixer(gltf.scene):undefined;if(clip&&mixer)mixer.clipAction(clip).play()
     cenaModelo(i,{raiz,mixer,clip});setCarregados(n=>n+1);if(clip)setAnimados(n=>n+1);desenhar()
    }catch{if(vivo)setFalhas(n=>n+1)}
   })).finally(()=>win.clearTimeout(timeout))
  }catch{setEstado('alternativo')}
  return()=>{vivo=false;abort.abort();if(frame)win.cancelAnimationFrame(frame);resize?.disconnect();observer?.disconnect();remover();atores.forEach(a=>a.mixer?.stopAllAction());liberar(cena);renderer?.dispose();renderer?.forceContextLoss();renderer?.domElement.remove()}
 },[chave,semMovimento])
 return <div className="site-passarela" style={{background:c.fundo,height:'clamp(320px, 70vw, '+c.altura+'px)'}} data-motor-3d={estado} data-modelos-carregados={carregados} data-modelos-animados={animados}>
  <div className="site-passarela-canvas" ref={ref} role="img" aria-label="Passarela tridimensional com manequins em movimento"/>
  {estado!=='3d'&&<div className="site-passarela-estado" role="status">{estado==='carregando'?'Carregando passarela 3D…':'A cena 3D não está disponível neste navegador.'}</div>}
  {falhas>0&&<div className="site-passarela-estado site-passarela-aviso" role="status">{falhas} modelo(s) não carregaram. Manequins demonstrativos em exibição.</div>}
  {!modoEdicao&&estado==='3d'&&!reduzido&&<button type="button" className="site-passarela-pausa" onClick={()=>{setPausado(v=>!v);ref.current?.dispatchEvent(new CustomEvent('prumo:cena-interacao',{bubbles:true}))}} aria-pressed={pausado}>{pausado?'Retomar desfile':'Pausar desfile'}</button>}
 </div>
}
