import fixWebmDuration from 'fix-webm-duration'
import {LIMITE_VIDEO_LOCAL} from '../../../compartilhado/recursos-3d/passarela-3d'

export const LIMITE_VIDEO_ORIGINAL=100*1024*1024
export const LIMITE_TRECHO=8
export async function compactarTrechoVideo(video:HTMLVideoElement,inicio:number,fim:number,signal:AbortSignal,progresso:(p:number)=>void):Promise<Blob>{
 const doc=video.ownerDocument,win=doc.defaultView
 if(!win||typeof MediaRecorder==='undefined'||!HTMLCanvasElement.prototype.captureStream)throw Error('Este navegador nao suporta compactacao. Use um link HTTPS.')
 if(!Number.isFinite(video.duration)||inicio<0||fim>video.duration+.02||fim-inicio<.2||fim-inicio>LIMITE_TRECHO+.01)throw Error('Selecione um trecho de 0,2 a 8 segundos.')
 if(signal.aborted)throw Error('Operacao cancelada.')
 const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
 if(!mime)throw Error('Exportacao WebM indisponivel neste navegador.')
 video.pause();video.muted=true;video.playbackRate=1
 if(Math.abs(video.currentTime-inicio)>.02||video.readyState<2){
  await new Promise<void>((resolve,reject)=>{
   const finalizar=(erro?:Error)=>{win.clearTimeout(timer);video.removeEventListener('seeked',pronto);video.removeEventListener('loadeddata',pronto);signal.removeEventListener('abort',cancelar);erro?reject(erro):resolve()}
   const pronto=()=>{if(!video.seeking&&video.readyState>=2)finalizar()}
   const cancelar=()=>finalizar(Error('Operacao cancelada.'))
   const timer=win.setTimeout(()=>finalizar(Error('Nao foi possivel acessar o trecho.')),8000)
   video.addEventListener('seeked',pronto);video.addEventListener('loadeddata',pronto);signal.addEventListener('abort',cancelar,{once:true});video.currentTime=inicio;pronto()
  })
 }
 if(signal.aborted)throw Error('Operacao cancelada.')
 const canvas=doc.createElement('canvas'),escala=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight))
 canvas.width=Math.max(2,Math.floor(video.videoWidth*escala/2)*2);canvas.height=Math.max(2,Math.floor(video.videoHeight*escala/2)*2)
 const ctx=canvas.getContext('2d')
 if(!ctx)throw Error('Canvas indisponivel.')
 ctx.drawImage(video,0,0,canvas.width,canvas.height)
 const stream=canvas.captureStream(20)
 const duracao=fim-inicio,bitrate=Math.min(1200000,Math.floor(LIMITE_VIDEO_LOCAL*8*.68/duracao))
 try{
  const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:bitrate})
  const partes:Blob[]=[]
  let raf=0,timer=0,bytes=0,encerrado=false,motivo:Error|undefined,tempo=0
  const blob=await new Promise<Blob>((resolve,reject)=>{
   const limpar=()=>{win.cancelAnimationFrame(raf);win.clearTimeout(timer);video.pause();signal.removeEventListener('abort',cancelar);video.removeEventListener('ended',finalizarVideo)}
   const parar=(erro?:Error)=>{if(encerrado)return;encerrado=true;motivo=erro;limpar();if(recorder.state!=='inactive')recorder.stop();else reject(erro??Error('Gravador indisponivel.'))}
   const cancelar=()=>parar(Error('Operacao cancelada.'))
   const finalizarVideo=()=>parar()
   recorder.ondataavailable=e=>{if(e.data.size){partes.push(e.data);bytes+=e.data.size;if(bytes>LIMITE_VIDEO_LOCAL)parar(Error('Trecho ficou grande demais. Reduza a duracao.'))}}
   recorder.onerror=()=>parar(Error('Falha ao compactar video.'))
   recorder.onstop=()=>{limpar();if(motivo)reject(motivo);else resolve(new Blob(partes,{type:'video/webm'}))}
   const desenhar=()=>{
    if(encerrado)return
    try{ctx.drawImage(video,0,0,canvas.width,canvas.height);progresso(Math.min(99,Math.max(0,(video.currentTime-inicio)/duracao*100)));if(video.currentTime>=fim-.02||video.ended){parar();return}raf=win.requestAnimationFrame(desenhar)}catch{parar(Error('Falha ao processar quadro.'))}
   }
   signal.addEventListener('abort',cancelar,{once:true});video.addEventListener('ended',finalizarVideo,{once:true})
   timer=win.setTimeout(()=>parar(Error('Compactacao interrompida por tempo limite.')),Math.ceil((duracao+12)*1000))
   try{recorder.start(200);tempo=win.performance.now();void video.play().then(()=>{raf=win.requestAnimationFrame(desenhar)}).catch(()=>parar(Error('Nao foi possivel reproduzir o trecho.')))}catch{parar(Error('Nao foi possivel iniciar a compactacao.'))}
  })
  if(signal.aborted)throw Error('Operacao cancelada.')
  const corrigido=await fixWebmDuration(blob,Math.min(duracao*1000,Math.max(200,win.performance.now()-tempo)),{logger:false})
  if(!corrigido.size||corrigido.size>LIMITE_VIDEO_LOCAL)throw Error('Trecho ficou grande demais. Reduza a duracao.')
  progresso(100);return corrigido
 }finally{stream.getTracks().forEach(t=>t.stop());video.pause()}
}
