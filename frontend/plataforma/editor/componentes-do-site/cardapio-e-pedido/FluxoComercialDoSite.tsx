import {useState} from 'react'
import {todosOsComponentes} from '../../../../sites-gerados/documento-do-site/modelo-site'
import {adicionarAoPedido,alternarComplemento,formatarReais,montarMensagem,montarLinkWhatsapp,mudarQuantidade,pedidoValido,podeMarcarComplemento,totalDoPedido,taxaPendente,validarNumeroWhatsapp,PEDIDO_VAZIO,type Pedido} from '../../../../sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'
import type {Edicao} from '../../EditorDeSite'
import MapaDoPedido from './MapaDoPedido'

export default function FluxoComercialDoSite({edicao}:{edicao:Edicao}){
  const [bruto,setPedido]=useState<Pedido>(PEDIDO_VAZIO)
  const [produtoId,setProduto]=useState('')
  const lista=(edicao.pagina?.secoes??[]).flatMap(s=>todosOsComponentes(s.componentes).map(c=>({c,s})))
  const menu=lista.find(x=>x.c.tipo==='cardapio'&&x.c.cardapio)
  const zap=lista.find(x=>x.c.id===edicao.componente?.id&&x.c.tipo==='whatsapp')??lista.find(x=>x.c.tipo==='whatsapp'&&x.c.whatsapp?.ativo&&x.c.whatsapp.posicao==='resumo')??lista.find(x=>x.c.tipo==='whatsapp'&&x.c.whatsapp?.ativo)??lista.find(x=>x.c.tipo==='whatsapp')
  const cardapio=menu?.c.cardapio
  const config=zap?.c.whatsapp
  const produtos=cardapio?.produtos.filter(p=>p.visivel&&p.disponivel)??[]
  const produto=produtos.find(p=>p.id===produtoId)??produtos[0]
  const pedido=cardapio?pedidoValido(cardapio,bruto):PEDIDO_VAZIO
  const numeroOk=Boolean(config&&validarNumeroWhatsapp(config.numero).valido&&config.ativo)
  const pronto=Boolean(config&&numeroOk&&(!cardapio||!config.incluirPedido||pedido.itens.length)&&montarLinkWhatsapp(config,cardapio??null,pedido))
  const navegar=(alvo:typeof menu)=>{if(alvo)edicao.irPara({paginaId:edicao.pagina?.id??'',secaoId:alvo.s.id,componenteId:alvo.c.id})}
  return <section className="editor-fluxo-comercial" aria-label="Fluxo do pedido">
    <strong>Fluxo do pedido</strong>
    <p>Configure as etapas e teste a mensagem antes de publicar.</p>
    <MapaDoPedido edicao={edicao} menu={menu} zap={zap}/>
    <ol className="editor-fluxo-etapas">
      <li><button type="button" disabled={!menu} onClick={()=>navegar(menu)}><span>1</span><div>Cardápio<small>{produtos.length} produtos disponíveis</small></div></button></li>
      <li><button type="button" disabled={!menu} onClick={()=>navegar(menu)}><span>2</span><div>Personalização<small>{cardapio?.complementos.filter(c=>c.disponivel).length??0} complementos</small></div></button></li>
      <li><button type="button" disabled={!zap} onClick={()=>navegar(zap)}><span>3</span><div>Recebimento<small>{config?.perguntarEntrega?'Entrega ou retirada':config?.solicitarEndereco?'Endereço opcional':'Sem endereço obrigatório'}</small></div></button></li>
      <li><button type="button" disabled={!zap} onClick={()=>navegar(zap)}><span>4</span><div>WhatsApp<small>{numeroOk?'Destino configurado':zap?'Configure e ative o número':'Adicione WhatsApp na biblioteca'}</small></div></button></li>
    </ol>
    <details className="detalhes">
      <summary>Simular pedido e mensagem</summary>
      <small>Ambiente de teste: não envia mensagens nem cria pedidos reais.</small>
      {cardapio&&<><label className="campo">Produto de teste<select value={produto?.id??''} onChange={e=>setProduto(e.target.value)}>{produtos.map(p=><option key={p.id} value={p.id}>{p.nome} {p.tamanho} — {formatarReais(p.precoCentavos)}</option>)}</select></label>
      <button type="button" disabled={!produto} onClick={()=>produto&&setPedido(adicionarAoPedido(pedido,produto,Math.max(0,...pedido.itens.map(i=>i.id))+1,cardapio.produtos))}>Adicionar ao pedido de teste</button>
      {pedido.itens.map(i=><div className="editor-fluxo-item" key={i.id}><strong>{cardapio.produtos.find(p=>p.id===i.produtoId)?.nome} {cardapio.produtos.find(p=>p.id===i.produtoId)?.tamanho}</strong>
        <div className="editor-fluxo-quantidade"><button type="button" aria-label="Diminuir quantidade de teste" onClick={()=>setPedido(mudarQuantidade(pedido,cardapio,i.id,-1))}>−</button><span>{i.quantidade}</span><button type="button" aria-label="Aumentar quantidade de teste" onClick={()=>setPedido(mudarQuantidade(pedido,cardapio,i.id,1))}>+</button><button type="button" onClick={()=>setPedido({...pedido,itens:pedido.itens.filter(x=>x.id!==i.id)})}>Remover</button></div>
        {(i.copos?.length?i.copos.map((c,j)=>({ids:c.complementoIds,j})): [{ids:i.complementoIds,j:undefined}]).map(({ids,j})=><fieldset key={j??'avulso'} className="formatos"><legend>{j===undefined?'Complementos':'Copo '+(j+1)}</legend>{cardapio.complementos.filter(c=>c.disponivel).map(c=><label className="marcar" key={c.id}><input type="checkbox" checked={ids.includes(c.id)} disabled={!podeMarcarComplemento(cardapio,i,c.id,j)} onChange={e=>setPedido(alternarComplemento(pedido,cardapio,i.id,c.id,e.target.checked,j))}/>{c.nome} · {c.precoCentavos?formatarReais(c.precoCentavos):'Incluso'}</label>)}</fieldset>)}
      </div>)}
      {config?.perguntarEntrega&&<label className="campo">Recebimento de teste<select value={pedido.entrega??'entrega'} onChange={e=>setPedido({...pedido,entrega:e.target.value as Pedido['entrega']})}><option value="entrega">Entrega</option><option value="retirada">Retirada</option></select></label>}
      {config?.perguntarEntrega&&pedido.entrega!=='retirada'&&Boolean(config.bairrosEntrega?.length)&&<label className="campo">Bairro de teste<select value={config.bairrosEntrega?.some(b=>b.id===pedido.bairroEntregaId)?pedido.bairroEntregaId:''} onChange={e=>setPedido({...pedido,bairroEntregaId:e.target.value})}><option value="">Selecione o bairro</option>{config.bairrosEntrega?.map(b=><option key={b.id} value={b.id}>{b.nome} · {formatarReais(b.taxaCentavos)}</option>)}</select></label>}
      {config?.perguntarEntrega&&pedido.entrega!=='retirada'?<label className="campo">Endereço de teste<input value={pedido.enderecoDeEntrega??''} onChange={e=>setPedido({...pedido,enderecoDeEntrega:e.target.value})} placeholder="Rua Exemplo, 123"/></label>:!config?.perguntarEntrega&&config?.solicitarEndereco?<label className="campo">Endereço opcional de teste<input value={pedido.endereco??''} onChange={e=>setPedido({...pedido,endereco:e.target.value})}/></label>:null}
      <label className="campo">Observações de teste<textarea value={pedido.observacoes} onChange={e=>setPedido({...pedido,observacoes:e.target.value})}/></label>
      <div className="editor-fluxo-total"><span>{config&&taxaPendente(config,pedido)?'Subtotal de teste (sem entrega)':'Total de teste'}</span><strong>{formatarReais(totalDoPedido(cardapio,pedido,config))}</strong></div></>}
      {config&&<><strong>Prévia da mensagem</strong><pre className="editor-fluxo-mensagem" aria-label="Prévia da mensagem WhatsApp">{montarMensagem(config,cardapio??null,pedido)||'Mensagem vazia'}</pre></>}
      <p role="status">{pronto?'Pedido de teste pronto para enviar. Nenhuma mensagem foi enviada.':!numeroOk?'Configure um WhatsApp ativo com número válido.':'Complete o pedido e o recebimento para liberar o envio.'}</p>
      <button type="button" onClick={()=>setPedido(PEDIDO_VAZIO)}>Limpar simulação</button>
    </details>
  </section>
}
