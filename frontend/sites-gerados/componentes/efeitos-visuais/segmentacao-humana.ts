import {FilesetResolver,ImageSegmenter} from '@mediapipe/tasks-vision'
import simdLoader from '../../../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import simdBin from '../../../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import cpuLoader from '../../../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url'
import cpuBin from '../../../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url'

export async function criarSegmentadorHumano(doc:Document){
 const simd=await FilesetResolver.isSimdSupported()
 const segmentador=await ImageSegmenter.createFromOptions({
  wasmLoaderPath:simd?simdLoader:cpuLoader,wasmBinaryPath:simd?simdBin:cpuBin
 },{
  baseOptions:{modelAssetPath:'/compartilhado/recursos-3d/selfie_segmenter.tflite',delegate:'CPU'},
  runningMode:'IMAGE',outputConfidenceMasks:true,outputCategoryMask:false
 })
 const labels=segmentador.getLabels()
 const indice=labels.findIndex(x=>/person|human|foreground|selfie/i.test(x))
 const fundo=labels.findIndex(x=>/background/i.test(x))
 const mascara=doc.createElement('canvas')
 const ctx=mascara.getContext('2d')
 if(!ctx){segmentador.close();throw Error('Canvas indisponivel')}
 return {
  aplicar(fonte:HTMLCanvasElement,destino:CanvasRenderingContext2D,intensidade=50,suavidade=50){
   segmentador.segment(fonte,result=>{
    const masks=result.confidenceMasks
    const mask=masks?.[indice>=0?indice:masks.length>1?1:0]
    if(!mask)throw Error('Mascara indisponivel')
    const valores=mask.getAsFloat32Array(),w=mask.width,h=mask.height
    if(mascara.width!==w||mascara.height!==h){mascara.width=w;mascara.height=h}
    const img=ctx.createImageData(w,h),limiar=.75-intensidade*.005,borda=Math.max(.02,suavidade*.006)
    for(let i=0;i<valores.length;i++){
     const p=masks!.length===1&&fundo===0?1-valores[i]:valores[i]
     img.data[i*4+3]=Math.round(255*Math.max(0,Math.min(1,(p-limiar+borda/2)/borda)))
    }
    ctx.putImageData(img,0,0)
    destino.save()
    try{destino.globalCompositeOperation='destination-in';destino.imageSmoothingEnabled=true;destino.drawImage(mascara,0,0,fonte.width,fonte.height)}finally{destino.restore()}
   })
  },
  close(){segmentador.close()}
 }
}
