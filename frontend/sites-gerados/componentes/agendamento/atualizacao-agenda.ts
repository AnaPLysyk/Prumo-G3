import {useEffect,useRef} from 'react'
// Consulta sequencial, suspensa em abas ocultas e durante mutações.
export function useAtualizacaoAgenda(ativa:boolean,chave:string,atualizar:(signal:AbortSignal)=>Promise<void>,intervalo=3000){
 const callback=useRef(atualizar)
 callback.current=atualizar
 useEffect(()=>{
  if(!ativa)return
  let encerrado=false,ocupado=false
  let timer:ReturnType<typeof setTimeout>|undefined
  let ctrl:AbortController|undefined
  const consultar=async()=>{
   if(encerrado||ocupado)return
   if(timer)clearTimeout(timer)
   if(document.visibilityState==='hidden')return
   ocupado=true;ctrl=new AbortController()
   try{await callback.current(ctrl.signal)}catch{/* Falha temporária: próxima consulta, sem apagar dados. */}
   finally{ocupado=false;if(!encerrado)timer=setTimeout(()=>void consultar(),intervalo)}
  }
  const visibilidade=()=>{if(document.visibilityState==='visible')void consultar();else{if(timer)clearTimeout(timer);ctrl?.abort()}}
  document.addEventListener('visibilitychange',visibilidade)
  void consultar()
  return()=>{encerrado=true;if(timer)clearTimeout(timer);ctrl?.abort();document.removeEventListener('visibilitychange',visibilidade)}
 },[ativa,chave,intervalo])
}
