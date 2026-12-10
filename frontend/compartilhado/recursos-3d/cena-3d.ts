import {normalizarPassarela,type ConfigPassarela3D} from './passarela-3d'
export const FORMAS_3D=['cubo','esfera','anel','octaedro','cone','cilindro','dodecaedro'] as const
export type Forma3D=typeof FORMAS_3D[number]
export interface ObjetoCena3D{forma?:Forma3D;cor?:string;metal?:number;rugosidade?:number;x?:number;y?:number;z?:number;escala?:number;giro?:number}
export interface ConfigCena3D{passarela?:ConfigPassarela3D;objetos?:ObjetoCena3D[];forma:Forma3D;cor:string;quantidade:number;metal:number;rugosidade:number;velocidade:number;inclinacao:number;giro:number;luz:number;distancia:number;interativo:boolean}
const limitar=(v:unknown,min:number,max:number,padrao:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):padrao
export function normalizarObjeto3D(v:ObjetoCena3D|null|undefined):ObjetoCena3D{
 const o:ObjetoCena3D={}
 if(FORMAS_3D.includes(v?.forma as Forma3D))o.forma=v!.forma
 if(/^#[0-9a-f]{6}$/i.test(v?.cor??''))o.cor=v!.cor
 for(const [k,min,max] of [['metal',0,100],['rugosidade',0,100],['x',-4,4],['y',-4,4],['z',-4,4],['escala',.2,2],['giro',-180,180]] as const){
  if(typeof v?.[k]==='number'&&Number.isFinite(v[k]))o[k]=limitar(v[k],min,max,0)
 }
 return o
}
export function objetoEfetivo3D(c:ConfigCena3D,i:number){
 const a=i*Math.PI*2/c.quantidade,multiplo=c.quantidade>1
 return {forma:c.forma,cor:c.cor,metal:c.metal,rugosidade:c.rugosidade,x:multiplo?Math.cos(a)*1.45:0,y:multiplo?Math.sin(a)*.7:0,z:multiplo?Math.sin(a)*1.1:0,escala:multiplo?.72:1,giro:0,...c.objetos?.[i]}
}
export function normalizarCena3D(v:Partial<ConfigCena3D>|undefined):ConfigCena3D{
 return {forma:FORMAS_3D.includes(v?.forma as Forma3D)?v!.forma!:'cubo',cor:/^#[0-9a-f]{6}$/i.test(v?.cor??'')?v!.cor!:'#005862',quantidade:Math.round(limitar(v?.quantidade,1,5,1)),metal:limitar(v?.metal,0,100,35),rugosidade:limitar(v?.rugosidade,0,100,35),velocidade:limitar(v?.velocidade,0,100,20),inclinacao:limitar(v?.inclinacao,-180,180,20),giro:limitar(v?.giro,-180,180,35),luz:limitar(v?.luz,10,100,70),distancia:limitar(v?.distancia,4,12,6),interativo:v?.interativo!==false,...(v?.passarela?{passarela:normalizarPassarela(v.passarela)}:{}),...(Array.isArray(v?.objetos)?{objetos:v.objetos.slice(0,5).map(normalizarObjeto3D)}:{})}
}
