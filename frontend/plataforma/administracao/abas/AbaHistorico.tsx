import {useEffect,useMemo,useState} from 'react'
import {listarAuditoriaComercial,formatarReais,type EventoAdministrativo} from '../../assinaturas/assinatura'
import {ACOES,dataEHora,mensagemDe} from '../rotulos'

const categorias:Record<string,string>={'campanha':'Campanhas','cupom':'Cupons','comunicacao':'Comunicações','conta':'Contas','administrador':'Administradores','sessoes':'Contas','plano':'Planos','site':'Sites','cortesia':'Assinaturas','pagamento':'Pagamentos','infraestrutura':'Infraestrutura','pix':'Pagamentos','servico':'Serviços','edicao':'Autorizações'}
const categoria=(acao:string)=>acao==='conta_suspensa'||acao==='conta_reativada'?'Assinaturas':categorias[acao.split('_')[0]]??'Outras ações'
const rotulo=(acao:string)=>ACOES[acao]??acao.replaceAll('_',' ')
const nomes:Record<string,string>={nome:'Nome',email:'E-mail',descricao:'Descrição',valorCentavos:'Valor',limiteSitesPublicados:'Limite de sites',disponivel:'Disponível',periodicidade:'Periodicidade',valorCriacaoCentavos:'Valor da criação',limiteManutencao:'Limite de manutenção',servicosInclusos:'Serviços inclusos',origem:'Origem',destino:'Destino',enderecoAtual:'Endereço atual',enderecoAnterior:'Endereço anterior',usuarioId:'ID da conta',siteId:'ID do site',pagamentoId:'ID do pagamento',planoId:'ID do plano',status:'Situação',referenciaBancaria:'Referência bancária',dias:'Dias'}
const nomeCampo=(s:string)=>nomes[s]??s.replace(/([a-z])([A-Z])/g,'$1 $2').replaceAll('_',' ')
const ocultar=(s:string)=>/senha|password|secret|token|api.?key|authorization|chave|qr.?code/i.test(s)
const valor=(campo:string,v:unknown):string=>{
 if(ocultar(campo))return 'Valor protegido'
 if(v==null)return '—'
 if(campo.endsWith('Centavos')&&typeof v==='number')return formatarReais(v)
 if(typeof v==='boolean')return v?'Sim':'Não'
 if(Array.isArray(v))return v.map(x=>typeof x==='object'?'Registro':String(x)).join(', ')||'Nenhum'
 if(typeof v==='object')return 'Dados estruturados'
 return String(v)
}
const normalizar=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const dia=(iso:string)=>new Date(iso).toLocaleDateString('pt-BR')
const objeto=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
function Detalhes({evento}:{evento:EventoAdministrativo}){
 const {detalhes:d}=evento
 const antes=objeto(d.antes)?d.antes:null,depois=objeto(d.depois)?d.depois:null
 const campos=antes&&depois?[...new Set([...Object.keys(antes),...Object.keys(depois)])].filter(k=>JSON.stringify(antes[k])!==JSON.stringify(depois[k])):[]
 const extras=Object.entries(d).filter(([k])=>!['antes','depois','justificativa'].includes(k))
 return <div className="historico__detalhes">
   <dl><div><dt>ID do evento</dt><dd>{evento.id}</dd></div><div><dt>Identificador do alvo</dt><dd>{evento.alvo}</dd></div>{evento.alvoEmail&&<div><dt>E-mail do alvo</dt><dd>{evento.alvoEmail}</dd></div>}{evento.administradora&&<div><dt>E-mail da responsável</dt><dd>{evento.administradora.email}</dd></div>}
   {extras.map(([k,v])=><div key={k}><dt>{nomeCampo(k)}</dt><dd>{valor(k,v)}</dd></div>)}</dl>
   {antes&&depois&&<section><h4>Alterações registradas</h4>{campos.length?<div className="historico__mudancas">{campos.map(k=><div key={k}><strong>{nomeCampo(k)}</strong><span><small>Antes</small>{valor(k,antes[k])}</span><span><small>Depois</small>{valor(k,depois[k])}</span></div>)}</div>:<p>Sem alteração de valores registrada.</p>}</section>}
 </div>
}
export default function AbaHistorico(){
 const [eventos,setEventos]=useState<EventoAdministrativo[]|null>(null)
 const [erro,setErro]=useState('')
 const [busca,setBusca]=useState('')
 const [grupo,setGrupo]=useState('')
 const [limite,setLimite]=useState(30)
 useEffect(()=>{listarAuditoriaComercial().then(setEventos).catch(e=>setErro(mensagemDe(e,'Não foi possível carregar o histórico.')))},[])
 const grupos=useMemo(()=>Array.from(new Set((eventos??[]).map(e=>categoria(e.acao)))).sort(),[eventos])
 const filtrados=useMemo(()=>{const q=normalizar(busca.trim());return (eventos??[]).filter(e=>(!grupo||categoria(e.acao)===grupo)&&(!q||normalizar([rotulo(e.acao),e.alvo,e.alvoNome,e.alvoEmail,e.administradora?.nome,e.administradora?.email,typeof e.detalhes.justificativa==='string'?e.detalhes.justificativa:'',...Object.entries(e.detalhes).filter(([k,v])=>!ocultar(k)&&typeof v==='string').map(([,v])=>v)].join(' ')).includes(q))).sort((a,b)=>Date.parse(b.criadaEm)-Date.parse(a.criadaEm))},[eventos,busca,grupo])
 if(erro)return <p className="comercial__erro" role="alert">{erro}</p>
 if(!eventos)return <p role="status">Carregando histórico…</p>
 return <section className="historico" aria-label="Registro de auditoria">
  <header className="historico__topo">
   <div className="historico__titulo"><h3>Histórico administrativo</h3><span className="historico__total" role="status">{filtrados.length} registros encontrados</span></div>
   <div className="historico__filtros" role="search" aria-label="Filtrar histórico">
    <input type="search" aria-label="Buscar ação, pessoa ou identificação" value={busca} onChange={e=>{setBusca(e.target.value);setLimite(30)}} placeholder="Buscar ação, nome ou e-mail"/>
    <select aria-label="Categoria" value={grupo} onChange={e=>{setGrupo(e.target.value);setLimite(30)}}><option value="">Todas as categorias</option>{grupos.map(g=><option key={g}>{g}</option>)}</select>
    <button type="button" aria-label="Limpar filtros" onClick={()=>{setBusca('');setGrupo('');setLimite(30)}}>Limpar</button>
   </div>
  </header>
  {filtrados.length===0?<p className="comercial__nota">{eventos.length?'Nenhum registro corresponde aos filtros.':'Nenhuma ação administrativa registrada.'}</p>:<ul className="historico__lista" aria-label="Histórico administrativo">{filtrados.slice(0,limite).map((e,i)=>{
   const anterior=filtrados[i-1]
   const alvo=e.alvoNome||e.alvoEmail||(typeof e.detalhes.enderecoAtual==='string'?e.detalhes.enderecoAtual:typeof e.detalhes.nome==='string'?e.detalhes.nome:undefined)||'Identificador disponível nos detalhes'
   return <li key={e.id}>
    {(!anterior||dia(anterior.criadaEm)!==dia(e.criadaEm))&&<h4 className="historico__dia">{dia(e.criadaEm)}</h4>}
    <details className="historico__registro">
      <summary><span className="historico__marcador" aria-hidden="true" data-categoria={categoria(e.acao)}/><div className="historico__acao"><strong>{rotulo(e.acao)}</strong><small>{categoria(e.acao)} · {dataEHora(e.criadaEm)}</small></div><div className="historico__pessoa"><small>Responsável</small><span>{e.administradora?.nome??'Sistema'}</span></div><div className="historico__alvo"><small>Alvo</small><span>{alvo}</span></div><span className="historico__abrir" aria-hidden="true">Detalhes</span></summary>
      {typeof e.detalhes.justificativa==='string'&&<div className="historico__justificativa"><strong>Justificativa</strong><p>{e.detalhes.justificativa}</p></div>}
      <Detalhes evento={e}/>
    </details>
   </li>
  })}</ul>}
  {limite<filtrados.length&&<button type="button" onClick={()=>setLimite(n=>n+30)}>Mostrar mais registros</button>}
 </section>
}
