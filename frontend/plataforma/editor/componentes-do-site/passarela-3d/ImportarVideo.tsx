import {useEffect,useRef,useState} from 'react'
import {LIMITE_VIDEO_LOCAL,videoLocalValido} from '../../../../compartilhado/recursos-3d/passarela-3d'

const LIMITE_ORIGINAL=100*1024*1024
const LIMITE_TRECHO=8
export default function ImportarVideo({identidade,arquivoAtivo,aoImportar,aoRemover}:{identidade:string;arquivoAtivo:boolean;aoImportar:(url:string)=>void;aoRemover:()=>void}){
 const input=useRef<HTMLInputElement>(null),previa=useRef<HTMLVideoElement>(null),abortar=useRef<AbortController|null>(null)
 const [erro,setErro]=useState(''),[ocupado,setOcupado]=useState(false),[fonte,setFonte]=useState(''),[duracao,setDuracao]=useState(0),[inicio,setInicio]=useState(0),[fim,setFim]=useState(0),[progresso,setProgresso]=useState(0)
 useEffect(()=>{abortar.current?.abort();setFonte('');setDuracao(0);setErro('')},[identidade])
 useEffect(()=>()=>{if(fonte)URL.revokeObjectURL(fonte);abortar.current?.abort()},[fonte])
 const salvar=async(blob:Blob,tipo:string)=>{
  const url=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(Error('Leitura'));r.readAsDataURL(new Blob([blob],{type:tipo}))})
  if(!videoLocalValido(url))throw Error('O conteudo nao corresponde a um video MP4 ou WebM valido.')
  aoImportar(url)
 }
 const importar=async(arquivo:File)=>{
  setErro('');setFonte('');setDuracao(0)
  if(arquivo.size>LIMITE_ORIGINAL){setErro('Arquivo acima de 100 MB. Use um link HTTPS.');return}
  const tipo=/\.webm$/i.test(arquivo.name)?'video/webm':/\.mp4$/i.test(arquivo.name)?'video/mp4':''
  if(!tipo){setErro('Selecione um arquivo MP4 ou WebM.');return}
  setOcupado(true)
  try{
   if(arquivo.size>LIMITE_VIDEO_LOCAL){
    const h=new Uint8Array(await arquivo.slice(0,24).arrayBuffer()),assinatura=tipo==='video/webm'?[0x1a,0x45,0xdf,0xa3].every((n,i)=>h[i]===n):String.fromCharCode(...h.slice(4,8))==='ftyp'
    if(!assinatura)throw Error('O arquivo nao corresponde ao formato informado.')
    setFonte(URL.createObjectURL(new Blob([arquivo],{type:tipo})));setInicio(0);setFim(0)
   }else await salvar(arquivo,tipo)
  }catch(e){setErro(e instanceof Error?e.message:'Nao foi possivel ler o arquivo.')}finally{setOcupado(false)}
 }
 const compactar=async()=>{
  if(!previa.current)return
  const controller=new AbortController();abortar.current=controller
  setOcupado(true);setErro('');setProgresso(0)
  try{
   const {compactarTrechoVideo}=await import('../../ferramentas/compactar-video')
   const blob=await compactarTrechoVideo(previa.current,inicio,fim,controller.signal,setProgresso)
   if(!controller.signal.aborted){await salvar(blob,'video/webm');setFonte('')}
  }catch(e){if(!controller.signal.aborted)setErro(e instanceof Error?e.message:'Nao foi possivel compactar.')}
  finally{abortar.current=null;setOcupado(false)}
 }
 return <div className="video-importar">
  <input ref={input} type="file" accept="video/mp4,video/webm,.mp4,.webm" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void importar(f)}}/>
  <button type="button" disabled={ocupado} onClick={()=>input.current?.click()}>{ocupado?'Processando...':arquivoAtivo?'Trocar video local':'Importar do computador'}</button>
  {arquivoAtivo&&!fonte&&<button type="button" className="botao-simples" disabled={ocupado} onClick={aoRemover}>Remover arquivo</button>}
  <small className="dica">MP4 ou WebM de ate 100 MB. Arquivos maiores que 512 KB podem ser recortados e compactados em um trecho de ate 8 segundos.</small>
  {fonte&&<div className="video-importar__recorte">
   <strong>Recortar arquivo original</strong>
   <video ref={previa} src={fonte} muted playsInline controls={!ocupado} preload="metadata" onLoadedMetadata={e=>{const d=e.currentTarget.duration;if(Number.isFinite(d)&&d>0){setDuracao(d);setFim(Math.min(d,LIMITE_TRECHO))}else setErro('Video sem duracao valida.')}} onError={()=>setErro('Nao foi possivel reproduzir o arquivo.')}/>
   <label className="campo">Entrada (s)<input type="number" aria-label="Inicio do trecho importado" min={0} max={Math.max(0,duracao-.2)} step={.1} value={inicio} disabled={ocupado||!duracao} onChange={e=>{const a=Math.max(0,Math.min(duracao-.2,Number(e.target.value)||0));setInicio(a);setFim(Math.max(a+.2,Math.min(fim,a+LIMITE_TRECHO,duracao)));if(previa.current)previa.current.currentTime=a}}/></label>
   <label className="campo">Saida (s)<input type="number" aria-label="Fim do trecho importado" min={inicio+.2} max={Math.min(duracao,inicio+LIMITE_TRECHO)} step={.1} value={fim} disabled={ocupado||!duracao} onChange={e=>setFim(Math.max(inicio+.2,Math.min(duracao,inicio+LIMITE_TRECHO,Number(e.target.value)||0)))}/></label>
   <button type="button" disabled={ocupado||!duracao||fim-inicio<.2} onClick={()=>void compactar()}>Compactar e usar trecho</button>
   {ocupado&&<progress value={progresso} max={100} aria-label="Progresso da compactacao"/>}
   <button type="button" onClick={()=>{if(ocupado)abortar.current?.abort();else setFonte('')}}>{ocupado?'Cancelar compactacao':'Descartar original'}</button>
   <small>O trecho e processado sem audio e sem enviar o arquivo original a terceiros.</small>
  </div>}
  {erro&&<small role="alert">{erro}</small>}
 </div>
}
