import {useEffect,useRef} from 'react'
import * as echarts from 'echarts/core'
import {LineChart,BarChart,PieChart} from 'echarts/charts'
import {GridComponent,TooltipComponent,DataZoomComponent,AriaComponent} from 'echarts/components'
import {CanvasRenderer} from 'echarts/renderers'
import type {EChartsCoreOption} from 'echarts/core'

echarts.use([LineChart,BarChart,PieChart,GridComponent,TooltipComponent,DataZoomComponent,AriaComponent,CanvasRenderer])
export type PontoGrafico={rotulo:string;valor:number|null}
export default function EchartsDesempenho({pontos,tipo,rotulo,ativo,unidade='visitantes'}:{pontos:PontoGrafico[];tipo:'linha'|'barras'|'origem';rotulo:string;ativo?:number;unidade?:string}){
 const raiz=useRef<HTMLDivElement>(null),instancia=useRef<ReturnType<typeof echarts.init>|null>(null)
 useEffect(()=>{
  const el=raiz.current;if(!el)return
  const chart=echarts.init(el,undefined,{renderer:'canvas'})
  instancia.current=chart
  const observer=new ResizeObserver(()=>{if(!chart.isDisposed())chart.resize()});observer.observe(el)
  return()=>{observer.disconnect();chart.dispose();instancia.current=null}
 },[])
 useEffect(()=>{
  const el=raiz.current,chart=instancia.current;if(!el||!chart)return
  const css=getComputedStyle(el),token=(n:string)=>css.getPropertyValue('--ds-'+n).trim()
  const color=token('acento'),texto=token('texto'),suave=token('suave'),linha=token('linha')
  const reduz=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pequeno=el.clientWidth<440
  const base:EChartsCoreOption={animation:!reduz,animationDuration:450,animationDurationUpdate:250,textStyle:{fontFamily:token('fonte'),color:texto},aria:{enabled:true,description:rotulo},tooltip:{trigger:tipo==='origem'?'item':'axis',confine:true,backgroundColor:token('painel'),borderColor:linha,textStyle:{color:texto},axisPointer:{type:tipo==='barras'?'shadow':'line',lineStyle:{color:suave}},valueFormatter:(v:unknown)=>v==null?'Sem medicao':Number(v).toLocaleString('pt-BR')+' '+unidade}}
  const option:EChartsCoreOption=tipo==='origem'?{...base,color:['azul','ciano','roxo','amarelo','cinza'].map(token),series:[{name:rotulo,type:'pie',radius:['63%','87%'],center:['50%','50%'],label:{show:false},labelLine:{show:false},itemStyle:{borderColor:token('fundo'),borderWidth:2,borderRadius:3},emphasis:{scaleSize:5},data:pontos.map(p=>({name:p.rotulo,value:p.valor}))}]}:{
   ...base,grid:{left:8,right:12,top:18,bottom:pontos.length>14?38:12,containLabel:true},
   xAxis:{type:'category',data:pontos.map(p=>p.rotulo),axisLine:{lineStyle:{color:linha}},axisTick:{show:false},axisLabel:{color:suave,hideOverlap:true,fontSize:pequeno?10:12}},
   yAxis:{type:'value',min:0,minInterval:1,axisLabel:{color:suave},splitLine:{lineStyle:{color:linha,type:'dashed'}}},
   dataZoom:pontos.length>14?[{type:'inside',zoomOnMouseWheel:false,moveOnMouseWheel:false},{type:'slider',height:12,bottom:2,showDetail:false,borderColor:linha,backgroundColor:token('fundo'),fillerColor:token('selecionado'),handleStyle:{color},textStyle:{color:suave}}]:[],
   series:[tipo==='barras'?{name:rotulo,type:'bar',data:pontos.map(p=>p.valor),barMaxWidth:30,itemStyle:{color,borderRadius:[4,4,0,0]}}:{name:rotulo,type:'line',data:pontos.map(p=>p.valor),symbol:'circle',symbolSize:6,showSymbol:pontos.length<=14,lineStyle:{width:2.3,color},itemStyle:{color},areaStyle:{color:new echarts.graphic.LinearGradient(0,0,0,1,[{offset:0,color},{offset:1,color:'transparent'}]),opacity:.16}}]
  }
  chart.setOption(option,{notMerge:true})
 },[pontos,tipo,rotulo,unidade])
 useEffect(()=>{const c=instancia.current;if(!c)return;if(ativo===undefined){c.dispatchAction({type:"hideTip"});return}c.dispatchAction({type:'showTip',seriesIndex:0,dataIndex:ativo})},[ativo])
 return <div ref={raiz} className={'des-echarts'+(tipo==='origem'?' des-echarts-origem':'')} aria-hidden="true"/>
}
