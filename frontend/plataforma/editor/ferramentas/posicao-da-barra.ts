type Caixa = {left:number;top:number;width:number;height:number}
type Tamanho = {largura:number;altura:number}
const MARGEM=8
export function posicionarBarra(alvo:Caixa,limites:Caixa,tamanho:Tamanho,obstaculos:Caixa[]=[]){
 const esquerda=limites.left+MARGEM,direita=limites.left+limites.width-MARGEM
 let topo=limites.top+MARGEM,base=limites.top+limites.height-72
 for(const o of obstaculos){
  if(o.left>=direita||o.left+o.width<=esquerda||o.top>=limites.top+limites.height||o.top+o.height<=limites.top)continue
  if(o.top<limites.top+limites.height/2)topo=Math.max(topo,o.top+o.height+MARGEM)
  else base=Math.min(base,o.top-MARGEM)
 }
 if(alvo.top+alvo.height<=limites.top||alvo.top>=limites.top+limites.height||direita<=esquerda||base-topo<34)return null
 const largura=Math.min(tamanho.largura,direita-esquerda),altura=Math.min(tamanho.altura,base-topo)
 const left=Math.max(esquerda,Math.min(alvo.left,direita-largura))
 const y=Math.max(topo,Math.min(alvo.top,base-altura))
 const candidatos=[
  {left,top:alvo.top-altura-MARGEM},
  {left,top:alvo.top+alvo.height+MARGEM},
  {left:alvo.left-largura-MARGEM,top:y},
  {left:alvo.left+alvo.width+MARGEM,top:y},
 ]
 const pos=candidatos.find(p=>p.left>=esquerda&&p.left+largura<=direita+.5&&p.top>=topo&&p.top+altura<=base+.5)
 // Elementos que ocupam toda a prévia não têm margem externa: use a borda segura.
 return {...(pos??{left,top:topo}),maxWidth:direita-esquerda,maxHeight:base-topo}
}
