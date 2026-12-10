import {useState} from 'react'
import type {PontoDeVitrine} from '../../../../compartilhado/recursos-3d/passarela-3d'
export default function PontosDeVitrine({pontos,aoMudar}:{pontos:PontoDeVitrine[];aoMudar:(pontos:PontoDeVitrine[])=>void}){
 const [versao,setVersao]=useState(0)
 const alterar=(i:number,dados:Partial<PontoDeVitrine>)=>aoMudar(pontos.map((p,j)=>i===j?{...p,...dados}:p))
 return <div className="video-pontos">
  <div className="video-timeline__cabecalho"><strong>Produtos interativos</strong><button type="button" disabled={pontos.length>=6} onClick={()=>aoMudar([...pontos,{titulo:'Produto '+(pontos.length+1),link:'',x:50,y:50}])}>Adicionar ponto</button></div>
  <small className="dica">Posicione os pontos sobre o look. Use links HTTPS de produtos. As posicoes sao fixas na cena.</small>
  {pontos.map((p,i)=><div key={versao+':'+i} className="video-ponto-edicao">
   <label className="campo">Nome<input aria-label={'Nome do produto '+(i+1)} maxLength={80} defaultValue={p.titulo} onBlur={e=>alterar(i,{titulo:e.target.value})}/></label>
   <label className="campo">Link HTTPS<input aria-label={'Link do produto '+(i+1)} type="url" maxLength={512} defaultValue={p.link} onBlur={e=>alterar(i,{link:e.target.value})}/></label>
   <label>Horizontal <output>{p.x}%</output><input type="range" aria-label={'Posicao horizontal do produto '+(i+1)} min={5} max={95} value={p.x} onChange={e=>alterar(i,{x:Number(e.target.value)})}/></label>
   <label>Vertical <output>{p.y}%</output><input type="range" aria-label={'Posicao vertical do produto '+(i+1)} min={5} max={95} value={p.y} onChange={e=>alterar(i,{y:Number(e.target.value)})}/></label>
   <button type="button" onClick={()=>{setVersao(n=>n+1);aoMudar(pontos.filter((_,j)=>j!==i))}}>Remover ponto {i+1}</button>
  </div>)}
 </div>
}
