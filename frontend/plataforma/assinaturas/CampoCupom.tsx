import { useEffect, useRef, useState } from 'react'
import { formatarReais, simularCupom, type SimulacaoCupom } from './assinatura'

export default function CampoCupom({planoId,cupom,aoAlterar,desabilitado=false}:{planoId:string;cupom:SimulacaoCupom|null;aoAlterar:(v:SimulacaoCupom|null)=>void;desabilitado?:boolean}){
  const [codigo,setCodigo]=useState('')
  const [erro,setErro]=useState('')
  const [ocupado,setOcupado]=useState(false)
  const revisao=useRef(0)
  useEffect(()=>()=>{revisao.current++},[])
  async function aplicar(){
    const tentativa=++revisao.current
    setOcupado(true);setErro('');aoAlterar(null)
    try{const resultado=await simularCupom(planoId,codigo.trim());if(tentativa===revisao.current)aoAlterar(resultado)}
    catch(e){if(tentativa===revisao.current)setErro(e instanceof Error?e.message:'Não foi possível validar o cupom.')}
    finally{if(tentativa===revisao.current)setOcupado(false)}
  }
  function limpar(){revisao.current++;setOcupado(false);setCodigo('');setErro('');aoAlterar(null)}
  return <div className="campo-cupom">
    <label>Cupom de desconto<input value={codigo} maxLength={32} disabled={desabilitado||ocupado||!!cupom} onChange={e=>{setCodigo(e.target.value.toUpperCase());setErro('')}} placeholder="Código promocional"/></label>
    <div className="campo-cupom__acoes">
      {cupom?<button type="button" disabled={desabilitado} onClick={limpar}>Remover cupom</button>:<button type="button" disabled={desabilitado||ocupado||!codigo.trim()} onClick={aplicar}>{ocupado?'Validando…':'Aplicar cupom'}</button>}
    </div>
    {erro&&<small role="alert">{erro}</small>}
    {cupom&&<div className="campo-cupom__resumo" role="status"><span>Valor do plano: {formatarReais(cupom.valorOriginalCentavos)}</span><span>Desconto: − {formatarReais(cupom.descontoCentavos)}</span><strong>Total desta cobrança: {formatarReais(cupom.totalCentavos)}</strong><small>As próximas cobranças seguem o valor normal do plano, salvo nova promoção válida.</small></div>}
  </div>
}
