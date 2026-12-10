import { useEffect, useState, type FormEvent } from 'react'
import { listarCuponsComerciais, salvarCupomComercial, listarPlanosComerciais, formatarReais, type CupomComercial, type Plano } from '../../assinaturas/assinatura'
import { mensagemDe } from '../rotulos'

const novo: CupomComercial = { codigo:'', ativo:false, tipo:'percentual', valor:10, planoId:'', inicio:'', fim:'', primeiraCompra:true }
const dataLocal = (iso:string) => { if(!iso)return '';const d=new Date(iso);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16) }
const iso=(s:string)=>s?new Date(s).toISOString():''
const desconto=(c:CupomComercial)=>c.tipo==='percentual'?c.valor+'%':formatarReais(c.valor)
const estadoCupom=(c:CupomComercial)=>!c.ativo?'Desativado':c.inicio&&Date.parse(c.inicio)>Date.now()?'Agendado':c.fim&&Date.parse(c.fim)<=Date.now()?'Expirado':'Ativo'
export default function AbaCupons(){
  const [lista,setLista]=useState<CupomComercial[]|null>(null)
  const [planos,setPlanos]=useState<Plano[]>([])
  const [dados,setDados]=useState<CupomComercial|null>(null)
  const [existente,setExistente]=useState(false)
  const [busca,setBusca]=useState('')
  const [filtro,setFiltro]=useState('todos')
  const filtrados=lista?.filter(c=>(filtro==='todos'||estadoCupom(c)===filtro)&&c.codigo.toLowerCase().includes(busca.trim().toLowerCase()))
  const [erro,setErro]=useState('')
  const [sucesso,setSucesso]=useState('')
  const [salvando,setSalvando]=useState(false)
  useEffect(()=>{Promise.all([listarCuponsComerciais(),listarPlanosComerciais()]).then(([c,p])=>{setLista(c);setPlanos(p.filter(x=>x.valorCentavos>0))}).catch(e=>setErro(mensagemDe(e,'Falha ao consultar cupons.')))},[])
  function abrir(c:CupomComercial,editar:boolean){setDados({...c});setExistente(editar);setErro('');setSucesso('')}
  const alterar=<K extends keyof CupomComercial,>(k:K,v:CupomComercial[K])=>setDados(d=>d?{...d,[k]:v}:d)
  async function salvar(e:FormEvent){
    e.preventDefault();if(!dados)return
    if(!existente && lista?.some(c=>c.codigo===dados.codigo.trim().toUpperCase())){setErro('Já existe um cupom com este código. Edite o registro existente.');return}
    setSalvando(true);setErro('');setSucesso('')
    try{const salvo=await salvarCupomComercial(dados);setLista(l=>[...(l??[]).filter(c=>c.codigo!==salvo.codigo),salvo].sort((a,b)=>a.codigo.localeCompare(b.codigo)));setDados(null);setSucesso('Cupom salvo.')}
    catch(e){setErro(mensagemDe(e,'Não foi possível salvar.'))}finally{setSalvando(false)}
  }
  return <section className="cupons-admin" aria-label="Gestão de cupons">
    <header className="planos-admin__topo"><h3>Cupons</h3><span className="comercial__nota">{lista?.length??0} cadastrados</span><span className="admin-status" data-estado="Ativo">{lista?.filter(c=>estadoCupom(c)==='Ativo').length??0} ativos</span><div className="cupons-admin__filtros"><input type="search" aria-label="Buscar cupom" placeholder="Buscar código" value={busca} onChange={e=>setBusca(e.target.value)}/><select aria-label="Filtrar situação" value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="todos">Todas as situações</option>{['Ativo','Agendado','Expirado','Desativado'].map(s=><option key={s}>{s}</option>)}</select></div><button type="button" disabled={salvando||!lista} onClick={()=>abrir(novo,false)}>+ Novo cupom</button></header>
    {erro&&<p role="alert" className="comercial__erro">{erro}</p>}{sucesso&&<p role="status">{sucesso}</p>}
    {!lista&&!erro&&<p>Carregando…</p>}
    {lista?.length===0&&<p className="comercial__nota">Nenhum cupom cadastrado.</p>}
    {!!lista?.length&&<div className="cupons-admin__tabela" role="table" aria-label="Cupons cadastrados">
      <div className="cupons-admin__linha cupons-admin__colunas" role="row">{['Código','Desconto','Plano','Aplicação','Situação','Ação'].map(t=><span key={t} role="columnheader">{t}</span>)}</div>
      {filtrados?.map(c=><div key={c.codigo} className="cupons-admin__linha" role="row"><strong role="cell">{c.codigo}</strong><span role="cell" className="cupom-desconto">{desconto(c)}</span><span role="cell">{c.planoId?(planos.find(p=>p.id===c.planoId)?.nome??c.planoId):'Todos os planos'}</span><small role="cell">{c.primeiraCompra?'Primeira compra':'Qualquer cobrança'}</small><span role="cell"><span className="admin-status" data-estado={estadoCupom(c)}>{estadoCupom(c)}</span></span><span role="cell"><button type="button" disabled={salvando} onClick={()=>abrir(c,true)}>Editar</button></span></div>)}
    </div>}
    {!!lista?.length&&!filtrados?.length&&<p className="admin-vazio">Nenhum cupom corresponde aos filtros.</p>}
    {dados&&<form className="campanhas-admin__campos cupons-admin__form" onSubmit={salvar}><h4 className="admin-form-titulo">{existente?'Editar cupom':'Novo cupom'}</h4>
      <label>Código<input value={dados.codigo} onChange={e=>alterar('codigo',e.target.value.toUpperCase())} readOnly={existente} required pattern="[A-Z0-9_-]{3,32}" maxLength={32}/></label>
      <div className="campanhas-admin__datas"><label>Tipo<select value={dados.tipo} onChange={e=>setDados(d=>d?{...d,tipo:e.target.value as CupomComercial['tipo'],valor:e.target.value==='fixo'?1000:10}:d)}><option value="percentual">Percentual</option><option value="fixo">Valor fixo</option></select></label>
      <label>{dados.tipo==='fixo'?'Desconto em R$':'Desconto em %'}<input type="number" min={dados.tipo==='fixo'?0.01:1} max={dados.tipo==='fixo'?100000:99} step={dados.tipo==='fixo'?0.01:1} value={dados.tipo==='fixo'?dados.valor/100:dados.valor} onChange={e=>alterar('valor',Math.round(Number(e.target.value)*(dados.tipo==='fixo'?100:1)))} required/></label></div>
      <label>Plano elegível<select value={dados.planoId} onChange={e=>alterar('planoId',e.target.value)}><option value="">Todos os planos pagos</option>{planos.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      <div className="campanhas-admin__datas"><label>Início<input type="datetime-local" value={dataLocal(dados.inicio)} onChange={e=>alterar('inicio',iso(e.target.value))}/></label><label>Fim<input type="datetime-local" value={dataLocal(dados.fim)} onChange={e=>alterar('fim',iso(e.target.value))}/></label></div>
      <label className="comercial__marcar"><input type="checkbox" checked={dados.primeiraCompra} onChange={e=>alterar('primeiraCompra',e.target.checked)}/> Somente primeira compra confirmada da conta</label>
      <label className="comercial__marcar"><input type="checkbox" checked={dados.ativo} onChange={e=>alterar('ativo',e.target.checked)}/> Ativar cupom</label>
      <p className="comercial__nota">O desconto vale apenas para a cobrança em que o cupom é aplicado. Não altera mensalidades futuras. Cupons não acumulam e não podem zerar o Pix.</p>
      <div className="cupons-admin__acoes"><button type="submit" disabled={salvando}>Salvar cupom</button><button type="button" disabled={salvando} onClick={()=>setDados(null)}>Cancelar</button></div>
    </form>}
  </section>
}
