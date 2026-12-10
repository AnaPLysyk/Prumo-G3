import { useEffect, useState, type FormEvent } from 'react'
import { buscarRegrasComerciais, salvarRegrasComerciais, type RegraComunicacaoComercial } from '../../assinaturas/assinatura'
import { mensagemDe } from '../rotulos'
const rotulos:Record<RegraComunicacaoComercial['evento'],string>={'boas-vindas':'Boas-vindas','trial-vencendo':'Fim do período gratuito','assinatura-vencendo':'Renovação próxima','assinatura-vencida':'Cobrança após vencimento','pagamento-confirmado':'Pagamento confirmado'}
const exemplo:Record<string,string>={nome:'Cliente G3',plano:'Profissional',dias:'3',vencimento:'20/12/2026',valor:'R$ 29,90'}
const previa=(s:string)=>s.replace(/\{\{(\w+)\}\}/g,(_,v:string)=>exemplo[v]??'—')
export default function AbaComunicacoes(){
  const [regras,setRegras]=useState<RegraComunicacaoComercial[]|null>(null)
  const [indice,setIndice]=useState(0)
  const [diasTexto,setDiasTexto]=useState('')
  const [erro,setErro]=useState('')
  const [status,setStatus]=useState('')
  const [salvando,setSalvando]=useState(false)
  useEffect(()=>{buscarRegrasComerciais().then(r=>{setRegras(r);setDiasTexto(r[0]?.dias.join(', ')??'')}).catch(e=>setErro(mensagemDe(e,'Falha ao carregar as comunicações.')))},[])
  if(!regras)return <p role={erro?'alert':'status'}>{erro||'Carregando…'}</p>
  const r=regras[indice]
  const comDias=r.evento==='trial-vencendo'||r.evento==='assinatura-vencendo'||r.evento==='assinatura-vencida'
  const diasValidos=diasTexto.trim()===''||(/^\s*\d+(\s*,\s*\d+)*\s*$/.test(diasTexto)&&diasTexto.split(',').every(d=>Number(d)>=1&&Number(d)<=30))
  const atualizar=(v:Partial<RegraComunicacaoComercial>)=>{setRegras(l=>l?.map((x,i)=>i===indice?{...x,...v}:x)??null);setStatus('')}
  function selecionar(i:number){setIndice(i);setDiasTexto(regras?.[i].dias.join(', ')??'');setStatus('')}
  async function salvar(e:FormEvent){e.preventDefault();if(!regras||!diasValidos)return;setSalvando(true);setErro('');setStatus('')
    try{const salvas=await salvarRegrasComerciais(regras);setRegras(salvas);setDiasTexto(salvas[indice].dias.join(', '));setStatus('Comunicações salvas.')}catch(e){setErro(mensagemDe(e,'Não foi possível salvar.'))}finally{setSalvando(false)}}
  return <section className="comunicacoes-admin" aria-label="Régua de comunicação">
    <header className="planos-admin__topo"><h3>Comunicações</h3><span className="comercial__nota">Mensagens por evento</span><span className="admin-status" data-estado="Ativo">{regras.filter(x=>x.email||x.painel).length} de {regras.length} configuradas</span></header>
    <div className="comunicacoes-admin__lista" role="group" aria-label="Eventos">
      {regras.map((x,i)=><button type="button" key={x.evento} aria-pressed={indice===i} disabled={salvando||!diasValidos} onClick={()=>selecionar(i)}><strong>{rotulos[x.evento]}</strong><small>{x.email?'E-mail':''}{x.email&&x.painel?' · ':''}{x.painel?'Painel':''}{!x.email&&!x.painel?'Desativado':''}</small></button>)}
    </div>
    <form className="campanhas-admin__editor" onSubmit={salvar}>
      <div className="campanhas-admin__campos">
        <h4 className="admin-form-titulo">{rotulos[r.evento]}</h4>
        <label className="comercial__marcar"><input type="checkbox" checked={r.email} onChange={e=>atualizar({email:e.target.checked})}/> Enviar e-mail automático</label>
        <label className="comercial__marcar"><input type="checkbox" checked={r.painel} onChange={e=>atualizar({painel:e.target.checked})}/> Mostrar em Minha assinatura</label>
        {comDias&&<label>Dias {r.evento==='assinatura-vencida'?'após':'antes do'} vencimento<input value={diasTexto} aria-invalid={!diasValidos} placeholder="1, 3, 7" onChange={e=>{const v=e.target.value;setDiasTexto(v);if(v.trim()===''||/^\s*\d+(\s*,\s*\d+)*\s*$/.test(v))atualizar({dias:v.trim()===''?[]:v.split(',').map(Number)})}}/><small>Separe por vírgulas; de 1 a 30 dias.</small></label>}
        <label>Assunto / título<input value={r.assunto} maxLength={120} required onChange={e=>atualizar({assunto:e.target.value})}/></label>
        <label>Mensagem<textarea aria-label="Mensagem" rows={6} value={r.mensagem} maxLength={1500} required onChange={e=>atualizar({mensagem:e.target.value})}/></label>
        <div className="admin-variaveis"><span className="comercial__nota">Inserir variável na mensagem</span><div>{Object.keys(exemplo).map(v=><button type="button" key={v} disabled={salvando||r.mensagem.length+v.length+5>1500} onClick={()=>atualizar({mensagem:r.mensagem+(r.mensagem?' ':'')+'{{'+v+'}}'})}>{v}</button>)}</div><small>Campos sem valor para o evento serão exibidos como —.</small></div>
        <p className="comercial__nota">Boas-vindas por e-mail apenas para novas contas. Cobranças de vencimento são limitadas ao ciclo configurado e não são enviadas enquanto há Pix aguardando conferência. Nenhum disparo imediato ao salvar.</p>
        <button type="submit" disabled={salvando||!diasValidos}>Salvar comunicações</button>
        {erro&&<p role="alert">{erro}</p>}{status&&<p role="status">{status}</p>}
      </div>
      <div className="campanhas-admin__previa"><header className="admin-previa-topo"><h4>Prévia da mensagem</h4><span className="comercial__nota">Dados ilustrativos</span></header><div className="admin-previa-canais"><span data-ativo={r.email}>E-mail</span><span data-ativo={r.painel}>Minha assinatura</span></div><div className="aviso-comercial" aria-label="Prévia da comunicação"><strong>{previa(r.assunto)}</strong><p>{previa(r.mensagem)}</p></div></div>
    </form>
  </section>
}
