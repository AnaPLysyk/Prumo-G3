import {centavosParaCampo,idDoCardapio,reaisParaCentavos,type ConfigDoWhatsapp} from '../../../../sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'

export default function EditorDeBairros({config,aoMudar,bloqueado=false}:{config:ConfigDoWhatsapp;aoMudar:(parcial:Partial<ConfigDoWhatsapp>)=>void;bloqueado?:boolean}){
  const bairros=config.bairrosEntrega??[]
  const atualizar=(id:string,parcial:Partial<(typeof bairros)[number]>)=>aoMudar({bairrosEntrega:bairros.map(b=>b.id===id?{...b,...parcial}:b)})
  return <fieldset className="formatos editor-bairros" disabled={bloqueado}>
    <legend>Bairros atendidos</legend>
    <p className="dica">Sem bairros cadastrados, vale a taxa fixa. Com bairros cadastrados, o cliente deve escolher um deles para pedir entrega. A promoção de frete grátis vale também para os bairros.</p>
    {bairros.map((b,i)=><div className="editor-bairros__linha" key={b.id}>
      <label className="campo">Bairro {i+1}<input maxLength={100} defaultValue={b.nome} key={b.nome} onBlur={e=>{const nome=e.target.value.trim();if(nome)atualizar(b.id,{nome});else e.target.value=b.nome}}/></label>
      <label className="campo">Taxa do bairro {i+1} (R$)<input inputMode="decimal" defaultValue={centavosParaCampo(b.taxaCentavos)} key={b.taxaCentavos} onBlur={e=>atualizar(b.id,{taxaCentavos:Math.min(1000000,reaisParaCentavos(e.target.value))})}/></label>
      <button type="button" onClick={()=>aoMudar({bairrosEntrega:bairros.filter(x=>x.id!==b.id)})} aria-label={'Remover bairro '+(i+1)}>Remover</button>
    </div>)}
    <button type="button" disabled={bairros.length>=100} onClick={()=>aoMudar({bairrosEntrega:[...bairros,{id:idDoCardapio('bairro'),nome:'Novo bairro '+(bairros.length+1),taxaCentavos:config.taxaEntregaCentavos??0}]})}>Adicionar bairro</button>
  </fieldset>
}
