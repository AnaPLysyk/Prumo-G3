import type {ConfigDoCardapio,ConfigDoWhatsapp} from '../../compartilhado/tipos.js'
export type ItemEncaminhado={produtoId:string;quantidade:number;complementoIds?:string[];copos?:{produtoId:string;complementoIds:string[]}[]}
export type DadosPedido={itens:ItemEncaminhado[];entrega?:'entrega'|'retirada';bairroEntregaId?:string}
export type DetalhePedido={itens:{nome:string;quantidade:number;complementos?:string[];valorCentavos?:number}[];subtotalCentavos:number;taxaCentavos?:number;totalCentavos?:number;recebimento?:'entrega'|'retirada'}
export function calcularEncaminhamento(cardapio:ConfigDoCardapio,config:ConfigDoWhatsapp,dados:DadosPedido):DetalhePedido|null{
 if(!config.ativo||!config.incluirPedido||!dados.itens.length||!/^55[1-9]\d{9,10}$/.test(config.numero.replace(/\D/g,'')))return null
 const itens:DetalhePedido['itens']=[]
 const produto=(id:string)=>cardapio.produtos.find(p=>p.id===id)
 const extras=(ids:string[],p:NonNullable<ReturnType<typeof produto>>)=>{
  if(new Set(ids).size!==ids.length||p.semComplementos&&ids.length)return null
  const escolhidos=ids.map(id=>cardapio.complementos.find(c=>c.id===id&&c.disponivel))
  if(escolhidos.some(c=>!c)||p.complementosInclusos!==undefined&&escolhidos.filter(c=>c?.precoCentavos===0).length>p.complementosInclusos)return null
  return escolhidos.map(c=>c!)
 }
 for(const item of dados.itens){
  const p=produto(item.produtoId)
  if(!p||!p.disponivel||!p.visivel||!Number.isInteger(item.quantidade)||item.quantidade<1||item.quantidade>p.quantidadeMaxima)return null
  const ids=item.complementoIds??[],copos=item.copos??[],combo=p.coposDoCombo??[]
  let valor=p.precoCentavos;const nomes:string[]=[]
  if(combo.length){
   if(ids.length||copos.length!==combo.length||copos.some((c,i)=>c.produtoId!==combo[i]))return null
   for(const [i,copo] of copos.entries()){const cp=produto(copo.produtoId);if(!cp)return null;const lista=extras(copo.complementoIds,cp);if(!lista)return null;valor+=lista.reduce((n,c)=>n+c.precoCentavos,0);nomes.push(...lista.map(c=>'Copo '+(i+1)+': '+c.nome))}
  }else{if(copos.length)return null;const lista=extras(ids,p);if(!lista)return null;valor+=lista.reduce((n,c)=>n+c.precoCentavos,0);nomes.push(...lista.map(c=>c.nome))}
  itens.push({nome:[p.nome,p.tamanho].filter(Boolean).join(' ').slice(0,160),quantidade:item.quantidade,complementos:nomes,valorCentavos:valor*item.quantidade})
 }
 const subtotalCentavos=itens.reduce((n,i)=>n+(i.valorCentavos??0),0)
 const recebimento=config.perguntarEntrega?(dados.entrega??'entrega'):undefined
 let taxaCentavos=0
 if(recebimento==='entrega'){
  const bairro=config.bairrosEntrega?.find(b=>b.id===dados.bairroEntregaId)
  if(config.bairrosEntrega?.length&&!bairro)return null
  if(!(config.entregaGratisAPartirCentavos&&subtotalCentavos>=config.entregaGratisAPartirCentavos))taxaCentavos=Math.max(0,Math.min(1000000,Math.round(bairro?.taxaCentavos??config.taxaEntregaCentavos??0)))
 }
 return {itens,subtotalCentavos,taxaCentavos,totalCentavos:subtotalCentavos+taxaCentavos,recebimento}
}
