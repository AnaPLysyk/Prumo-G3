import TrilhoVisual from '../paineis/TrilhoVisual'
import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {FORMAS_3D,type Forma3D} from '../../../compartilhado/recursos-3d/cena-3d'
import {miniaturasCena3D} from '../../../sites-gerados/componentes/efeitos-visuais/Cena3D'
const nomes:Record<Forma3D,string>={cubo:'Cubo',esfera:'Esfera',anel:'Anel',octaedro:'Octaedro',cone:'Cone',cilindro:'Cilindro',dodecaedro:'Dodecaedro'}
export default function GaleriaDeFormas3D({cor,valor,aoMudar}:{cor:string;valor:Forma3D;aoMudar:(v:Forma3D)=>void}){
 const ref=useRef<HTMLDivElement>(null)
 const [imagens,setImagens]=useState<Partial<Record<Forma3D,string>>>({})
 const [modo,setModo]=useState('alternativo')
 useEffect(()=>{
  let cancelado=false
  const doc=ref.current?.ownerDocument
  setImagens({});setModo('alternativo')
  const timer=setTimeout(()=>{
   if(doc)void miniaturasCena3D(doc,cor).then(imgs=>{if(!cancelado){setImagens(imgs);setModo(Object.keys(imgs).length===7?'3d':'alternativo')}}).catch(()=>{})
  },250)
  return()=>{cancelado=true;clearTimeout(timer)}
 },[cor])
 return <div ref={ref}><TrilhoVisual grade atributos={{"data-miniaturas-3d":modo}} classe="editor-cartoes-opcoes" rotulo="Galeria de formas 3D">{FORMAS_3D.map(f=><button key={f} type="button" aria-pressed={valor===f} onClick={()=>aoMudar(f)}><span className="forma3d-amostra" aria-hidden="true" data-forma3d={f} style={{'--forma-cor':cor} as CSSProperties}>{imagens[f]?<img src={imagens[f]} alt=""/>:<i/>}</span>{nomes[f]}</button>)}</TrilhoVisual></div>
}
