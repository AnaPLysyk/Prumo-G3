import {useRef,useState} from 'react'
import {centavosParaCampo,formatarReais,reaisParaCentavos,validarNumeroWhatsapp,type ConfigDoWhatsapp} from '../../../../sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'
import type {Edicao} from '../../EditorDeSite'
import type {ComponenteDoSite,SecaoDoSite} from '../../../../sites-gerados/documento-do-site/modelo-site'
import {elementoBloqueado} from '../../ferramentas/bloqueio-de-camadas'
import EditorDeBairros from './EditorDeBairros'

type Alvo={c:ComponenteDoSite;s:SecaoDoSite}
type No='produtos'|'personalizar'|'receber'|'entrega'|'retirada'|'resumo'|'whatsapp'
const rotulos:Record<No,string>={produtos:'Escolher produtos',personalizar:'Personalizar pedido',receber:'Como receber?',entrega:'Entrega no endereço',retirada:'Retirada na loja',resumo:'Revisar pedido',whatsapp:'Abrir WhatsApp'}

export default function MapaDoPedido({edicao,menu,zap}:{edicao:Edicao;menu?:Alvo;zap?:Alvo}){
  const ref=useRef<HTMLDialogElement>(null)
  const [no,setNo]=useState<No>('produtos')
  const c=zap?.c.whatsapp
  const bloqueado=!zap||elementoBloqueado(edicao.site,zap.c.id)
  const mudar=(parcial:Partial<ConfigDoWhatsapp>)=>{
    if(!zap||bloqueado)return
    edicao.atualizarComponente(zap.c.id,atual=>atual.whatsapp?{...atual,exemplo:false,whatsapp:{...atual.whatsapp,...parcial}}:atual)
  }
  const navegar=(alvo?:Alvo)=>{
    if(!alvo)return
    ref.current?.close()
    edicao.irPara({paginaId:edicao.pagina?.id??'',secaoId:alvo.s.id,componenteId:alvo.c.id})
  }
  const produtos=menu?.c.cardapio?.produtos.filter(p=>p.visivel&&p.disponivel).length??0
  const complementos=menu?.c.cardapio?.complementos.filter(x=>x.disponivel).length??0
  const numeroOk=Boolean(c?.ativo&&validarNumeroWhatsapp(c.numero).valido)
  const node=(id:No,descricao:string,estado:'ok'|'pendente'|'opcional'='ok')=><button type="button" className="mapa-pedido__no" data-estado={estado} aria-pressed={no===id} onClick={()=>setNo(id)}><span className="mapa-pedido__indicador" aria-hidden="true"/><strong>{rotulos[id]}</strong><small>{descricao}</small></button>
  const linha=<span className="mapa-pedido__linha" aria-hidden="true"/>
  const caixa=(chave:keyof ConfigDoWhatsapp,rotulo:string)=><label className="mapa-pedido__check"><input type="checkbox" disabled={bloqueado} checked={Boolean(c?.[chave])} onChange={e=>mudar({[chave]:e.target.checked})}/>{rotulo}</label>
  const preco=(chave:'taxaEntregaCentavos'|'entregaGratisAPartirCentavos',rotulo:string,limite:number)=><label className="campo">{rotulo}<input key={c?.[chave]} inputMode="decimal" disabled={bloqueado} defaultValue={centavosParaCampo(c?.[chave]??0)} onBlur={e=>mudar({[chave]:Math.min(limite,reaisParaCentavos(e.target.value))})}/></label>
  return <>
    <button type="button" className="mapa-pedido__abrir" onClick={()=>ref.current?.showModal()}>Abrir mapa visual do pedido</button>
    <dialog ref={ref} className="mapa-pedido" aria-labelledby="mapa-pedido-titulo">
      <header><div><h2 id="mapa-pedido-titulo">Mapa visual do pedido</h2><p>Selecione um nó para configurar a etapa. As alterações fazem parte do rascunho.</p></div><button type="button" onClick={()=>ref.current?.close()} aria-label="Fechar mapa do pedido">Fechar</button></header>
      <div className="mapa-pedido__corpo">
        <div className="mapa-pedido__grafo" aria-label="Etapas conectadas do pedido">
          {node('produtos',produtos+' produtos disponíveis',produtos?'ok':'pendente')}{linha}
          {node('personalizar',complementos+' complementos',menu?'ok':'pendente')}{linha}
          {node('receber',c?.perguntarEntrega?'Entrega ou retirada':c?.solicitarEndereco?'Endereço opcional':'Sem endereço obrigatório',c?'ok':'pendente')}{linha}
          {c?.perguntarEntrega&&<><div className="mapa-pedido__ramificacao">{node('entrega',c.bairrosEntrega?.length?c.bairrosEntrega.length+' bairros atendidos':formatarReais(c.taxaEntregaCentavos??0))}{node('retirada','Sem taxa')}</div>{linha}</>}
          {node('resumo',c?.incluirPedido?'Dados do pedido na mensagem':'Somente contato',c?'ok':'opcional')}{linha}
          {node('whatsapp',numeroOk?'Destino ativo':c?'Destino desativado ou inválido':'Componente ausente',numeroOk?'ok':'pendente')}
        </div>
        <section className="mapa-pedido__inspetor" aria-label="Configuração do nó">
          <h3>{rotulos[no]}</h3>
          {no==='produtos'||no==='personalizar'?<>
            <p>{no==='produtos'?'Gerencie categorias, disponibilidade, preços e tamanhos dos produtos.':'Gerencie adicionais, combos e limites de complementos por produto.'}</p>
            <button type="button" disabled={!menu} onClick={()=>navegar(menu)}>Abrir configuração do cardápio</button>
          </>:!c?<p>Adicione e configure um componente WhatsApp na biblioteca de contato.</p>:<>
            {bloqueado&&<p>O componente está bloqueado para edição.</p>}
            {no==='receber'&&<>{caixa('perguntarEntrega','Oferecer entrega ou retirada')}{caixa('solicitarEndereco','Solicitar endereço opcional quando não houver escolha de recebimento')}<p>A entrega exige endereço quando a escolha está ativa.</p></>}
            {no==='entrega'&&<>{preco('taxaEntregaCentavos','Taxa de entrega (R$)',1000000)}{preco('entregaGratisAPartirCentavos','Frete grátis a partir de (R$)',100000000)}<p>Zero no mínimo desativa a promoção por valor.</p><EditorDeBairros config={c} aoMudar={mudar} bloqueado={bloqueado}/></>}
            {no==='retirada'&&<p>Retirada na loja não tem taxa nem exige endereço.</p>}
            {no==='resumo'&&<>{caixa('incluirPedido','Incluir pedido na mensagem')}{caixa('incluirQuantidades','Incluir quantidades')}{caixa('incluirComplementos','Incluir complementos')}{caixa('incluirObservacoes','Incluir observações')}{caixa('incluirSubtotais','Incluir subtotais')}{caixa('incluirTotal','Incluir total')}</>}
            {no==='whatsapp'&&<><p>Destino: {numeroOk?'+'+c.numero:'não ativo'}</p>{caixa('ativo','Ativar destino')}<label className="campo">Posição no site<select disabled={bloqueado} value={c.posicao} onChange={e=>mudar({posicao:e.target.value as ConfigDoWhatsapp['posicao']})}><option value="resumo">Resumo</option><option value="secao">Seção</option></select></label><button type="button" onClick={()=>navegar(zap)}>Abrir configuração do destinatário</button></>}
          </>}
          <p className="mapa-pedido__nota">Fluxo nativo do cardápio. As conexões seguem as regras do pedido; nenhuma mensagem é enviada durante a configuração.</p>
        </section>
      </div>
    </dialog>
  </>
}
