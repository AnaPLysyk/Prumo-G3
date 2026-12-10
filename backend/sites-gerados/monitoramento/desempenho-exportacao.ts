import type {ResumoEventoSite} from './desempenho-tipos.js'

// Protege o arquivo contra formulas executadas pelo Excel e separadores dentro de nomes.
function celula(valor:unknown){
 const texto=String(valor??'')
 return '"'+(/^[\s]*[=+@\-\t\r]/.test(texto)?"'"+texto:texto).replace(/"/g,'""')+'"'
}
export function csvDosPedidos(registros:ResumoEventoSite['registros']){
 const dinheiro=(v:number|undefined)=>v===undefined?'':(v/100).toFixed(2).replace('.',',')
 const linhas=[['Registro','Data e hora (Brasilia)','Itens','Complementos','Subtotal (R$)','Entrega (R$)','Total estimado (R$)','Recebimento','Canal','Telefone do remetente','Situacao do telefone']]
 for(const r of registros){
  const d=r.detalhe
  linhas.push([r.id,new Date(r.criadoEm).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),d.itens.map(i=>i.quantidade+' x '+i.nome).join(' | '),d.itens.flatMap(i=>i.complementos??[]).join(' | '),dinheiro(d.subtotalCentavos),dinheiro(d.taxaCentavos),dinheiro(d.totalCentavos),d.recebimento??'','WhatsApp','','Nao disponivel via link'])
 }
 return '\uFEFF'+linhas.map(l=>l.map(celula).join(';')).join('\r\n')+'\r\n'
}

export function csvDosContatos(site:string,contatos:ResumoEventoSite['contatos']){
 const linhas=[['Site','Referencia','Data e hora (Brasilia)','Tipo','Origem','Canal de origem','Telefone do remetente','Situacao']]
 for(const c of contatos)linhas.push([site,c.id,new Date(c.criadoEm).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),c.tipo==='pedido'?'Pedido':'Contato',c.origem,c.canalId??'','','Encaminhado / sem confirmacao de mensagem'])
 return '\uFEFF'+linhas.map(l=>l.map(celula).join(';')).join('\r\n')+'\r\n'
}
