import {useState,useEffect} from 'react'
import {lerDesafios,concluirMissao,progressoMissoes,nivelDaJornada,respostaCorreta,chaveDeProgresso,validarProgresso,type Desafio} from './missoes'
export default function JornadaDeMissoes({itens,endereco,componenteId}:{itens:string[];endereco?:string;componenteId:string}){
 const missoes=lerDesafios(itens)
 const chave=endereco?chaveDeProgresso(endereco,componenteId,itens):''
 const [concluidas,setConcluidas]=useState<number[]>(()=>{try{return chave?validarProgresso(JSON.parse(localStorage.getItem(chave)??'[]'),missoes):[]}catch{return []}})
 const [respostas,setRespostas]=useState<Record<number,string>>({})
 const [feedback,setFeedback]=useState<Record<number,string>>({})
 useEffect(()=>{if(chave)try{localStorage.setItem(chave,JSON.stringify(concluidas))}catch{/* armazenamento opcional */}},[chave,concluidas])
 const resumo=progressoMissoes(missoes,concluidas)
 function evento(el:HTMLElement){el.dispatchEvent(new CustomEvent("prumo:missao-concluida",{bubbles:true}))}
 function responder(m:Desafio,el:HTMLElement){
  if(concluidas.includes(m.id))return
  if(!respostaCorreta(m,respostas[m.id]??'')){setFeedback(f=>({...f,[m.id]:'Ainda não. Tente novamente.'}));return}
  evento(el);setConcluidas(a=>concluirMissao(missoes,a,m.id));setFeedback(f=>({...f,[m.id]:'Resposta correta!'}))
 }
 if(!missoes.length)return null
 return <div className="site-missoes">
 <div className="site-missoes__resumo" role="status" aria-live="polite"><strong>{resumo.pontos} XP</strong><span>{resumo.feitas} de {resumo.total} missões</span><span>Nível: {nivelDaJornada(resumo.pontos,resumo.maximo)}</span></div>
 <progress aria-label="Progresso das missões" value={resumo.pontos} max={resumo.maximo}/>
 <ul className="site-missoes__lista">{missoes.map(m=><li key={m.id}>
 {m.pergunta?<div className="site-desafio"><strong>{m.titulo} · {m.pontos} XP</strong><p>{m.pergunta}</p>
 {concluidas.includes(m.id)?<span>Concluída</span>:<form onSubmit={e=>{e.preventDefault();responder(m,e.currentTarget)}}>
 {m.opcoes?<fieldset><legend>Escolha uma resposta</legend>{m.opcoes.map(o=><label key={o}><input type="radio" name={'desafio-'+componenteId+'-'+m.id} checked={respostas[m.id]===o} onChange={()=>setRespostas(a=>({...a,[m.id]:o}))}/>{o}</label>)}</fieldset>:<input aria-label={'Resposta: '+m.titulo} value={respostas[m.id]??''} maxLength={500} onChange={e=>setRespostas(a=>({...a,[m.id]:e.target.value}))}/>}
 <button type="submit" disabled={!respostas[m.id]?.trim()}>Responder {m.titulo}</button></form>}
 {feedback[m.id]&&<small role="status">{feedback[m.id]}</small>}</div>:<button type="button" disabled={concluidas.includes(m.id)} aria-label={'Concluir '+m.titulo} onClick={e=>{if(concluidas.includes(m.id))return;evento(e.currentTarget);setConcluidas(a=>concluirMissao(missoes,a,m.id))}}><span>{m.titulo}</span><strong>{concluidas.includes(m.id)?'Concluída':'+'+m.pontos+' XP'}</strong></button>}
 </li>)}</ul>
 {resumo.conquista&&<div role="status" className="site-missoes__conquista">Conquista desbloqueada!</div>}
 {resumo.feitas>0&&<button type="button" className="site-missoes__reiniciar" onClick={()=>{setConcluidas([]);setRespostas({});setFeedback({})}}>Reiniciar jornada</button>}
 </div>
}
