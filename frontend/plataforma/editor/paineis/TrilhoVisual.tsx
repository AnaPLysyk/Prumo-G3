import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type KeyboardEvent } from 'react'

// As opções continuam no DOM: busca, foco, seleção e controles internos são preservados.
export default function TrilhoVisual({rotulo,classe,style,children,lista=false,grade=false,atributos}:{rotulo:string;classe?:string;style?:CSSProperties;children:ReactNode;lista?:boolean;grade?:boolean;atributos?:Record<`data-${string}`,string>}) {
  const trilho=useRef<HTMLElement|null>(null)
  const [limites,setLimites]=useState({inicio:true,fim:true})
  useEffect(()=>{
    const el=trilho.current
    if(!el)return
    const medir=()=>{const inicio=el.scrollLeft<=1,fim=el.scrollLeft+el.clientWidth>=el.scrollWidth-1;setLimites(a=>a.inicio===inicio&&a.fim===fim?a:{inicio,fim})}
    medir()
    el.addEventListener('scroll',medir,{passive:true})
    const obs=new ResizeObserver(medir)
    obs.observe(el)
    for(const filho of el.children)obs.observe(filho)
    return()=>{obs.disconnect();el.removeEventListener('scroll',medir)}
  },[children])
  const mover=(sentido:number)=>{const el=trilho.current; if(el)el.scrollBy({left:sentido*(grade?el.clientWidth:Math.max(80,el.clientWidth*.8)),behavior:el.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
  const navegar=(e:KeyboardEvent<HTMLElement>)=>{
    if(!(e.target instanceof HTMLElement)||e.target.matches('input,select,textarea')||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return
    const opcoes=Array.from(e.currentTarget.children)
    const atual=opcoes.findIndex(el=>el.contains(e.target as HTMLElement))
    if(atual<0)return
    const linhas=grade&&opcoes.length>2?2:1
    const passo=e.key==='ArrowLeft'?-linhas:e.key==='ArrowRight'?linhas:e.key==='ArrowUp'?-1:1
    if(e.key==='ArrowUp'&&(linhas===1||atual%linhas===0))return
    if(e.key==='ArrowDown'&&(linhas===1||atual%linhas===linhas-1))return
    const focavel=(item:Element|undefined)=>item?.matches('button:not(:disabled),a[href]')?item:item?.querySelector('button:not(:disabled),a[href]')
    const botao=e.key==='Home'?opcoes.map(focavel).find(Boolean):e.key==='End'?[...opcoes].reverse().map(focavel).find(Boolean):focavel(opcoes[atual+passo])
    if(botao instanceof HTMLElement){e.preventDefault();botao.focus()}
  }
  const Tag=lista?'ul':'div'
  return <div className={grade?'trilho-grade trilho-compacto':'trilho-visual'}>
    <button type="button" className="trilho-seta" aria-label={'Anterior: '+rotulo} disabled={limites.inicio} onClick={()=>mover(-1)}>‹</button>
    <Tag {...atributos} ref={(el: HTMLDivElement | HTMLUListElement | null)=>{trilho.current=el}} className={classe} style={style} role={lista?'list':'group'} aria-label={rotulo} onKeyDown={navegar}>{children}</Tag>
    <button type="button" className="trilho-seta" aria-label={'Próximo: '+rotulo} disabled={limites.fim} onClick={()=>mover(1)}>›</button>
  </div>
}
