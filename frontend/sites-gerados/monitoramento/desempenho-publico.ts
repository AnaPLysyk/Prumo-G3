import type {AcaoMonitorada} from '../../../backend/sites-gerados/monitoramento/contrato-monitoramento'
// A telemetria pode ser importada pelo renderizador tamb?m em testes Node.
import {api} from '../../compartilhado/chamadas-ao-servidor/origem-da-api'

const visitas = new Map<string,string>()
const ultimos = new Map<string,{hora:number;id:string}>()
function origem(){
 try { const host=new URL(document.referrer).hostname.toLowerCase();if(host===location.hostname)return 'Direto / desconhecido';if(/(^|\.)whatsapp\.(com|net)$/.test(host)||host==='wa.me')return 'WhatsApp';if(/(^|\.)(instagram|facebook|linkedin|tiktok)\.com$/.test(host))return 'Redes sociais';if(/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com)$/.test(host))return 'Busca';return 'Outros' }catch{return 'Direto / desconhecido'}
}
// A galeria /exemplos mostra o site de outra pessoa dentro de um quadro. Isso é vitrine, não visita:
// contar essa abertura inflaria o Desempenho do dono do site. Vale para qualquer janela dentro da galeria.
export function ehPreviaDaGaleria(janela: { top: { location: { pathname: string } } | null } | undefined) {
 try {
  const caminho = janela?.top?.location.pathname.replace(/\/+$/, '')
  return caminho === '/exemplos'
 } catch { return false }
}

export function registrarDesempenho(endereco:string,pagina:string,tipo:'acesso'|'interacao'|'pedido'|'whatsapp'|'permanencia'|'observacao',dados:{componente?:string;itens?:{produtoId:string;quantidade:number;complementoIds?:string[];copos?:{produtoId:string;complementoIds:string[]}[]}[];entrega?:'entrega'|'retirada';bairroEntregaId?:string;whatsappId?:string;duracaoMs?:number;acao?:AcaoMonitorada}={}){
 if(!endereco||!pagina||!crypto.randomUUID)return
 if(typeof window!=='undefined'&&ehPreviaDaGaleria(window))return
 try{
  let visita=visitas.get(endereco)
  if(!visita){try{visita=sessionStorage.getItem('prumo_visita_'+endereco)||undefined}catch{};if(!visita)visita=crypto.randomUUID();visitas.set(endereco,visita);try{sessionStorage.setItem('prumo_visita_'+endereco,visita)}catch{}}
  const chave=JSON.stringify([endereco,pagina,tipo,dados]), agora=Date.now()
  const encaminhamento=tipo==='pedido'||tipo==='whatsapp'
  const anterior=ultimos.get(chave)
  if(encaminhamento&&anterior&&agora-anterior.hora<3000)return anterior.id
  const id=crypto.randomUUID()
  if(encaminhamento){for(const [k,v] of ultimos)if(agora-v.hora>3000)ultimos.delete(k);ultimos.set(chave,{hora:agora,id})}
  void fetch(api('/sites/'+encodeURIComponent(endereco)+'/eventos'),{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',keepalive:true,body:JSON.stringify({id,visita,tipo,pagina,origem:origem(),...dados})}).catch(()=>{})
  return id
 }catch{/* telemetria não interfere na página pública */}
}

// Referencia opaca para correlacao futura; nunca comprova envio ou identifica o visitante.
export function linkComReferenciaPrumo(link:string,id:string){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return link
 try{const u=new URL(link);if(u.protocol!=='https:'||u.hostname!=='wa.me')return link;u.searchParams.set('text',(u.searchParams.get('text')??'')+'\n\nReferencia Prumo: '+id);return u.toString()}catch{return link}
}

// Mede somente intervalos visiveis observados. Nao mede atencao, nem tenta identificar pessoas.
export function acompanharPermanencia(doc:Document,endereco:string,pagina:string){
 const janela=doc.defaultView
 if(!janela)return ()=>{}
 let inicio:number|null=doc.visibilityState==='visible'?performance.now():null
 function flush(){
  if(inicio===null)return
  const agora=performance.now(),duracaoMs=Math.min(30000,Math.floor(agora-inicio))
  inicio=agora
  if(duracaoMs>0)registrarDesempenho(endereco,pagina,'permanencia',{duracaoMs})
 }
 function visibilidade(){flush();inicio=doc.visibilityState==='visible'?performance.now():null}
 function esconder(){flush();inicio=null}
 function mostrar(){inicio=doc.visibilityState==='visible'?performance.now():null}
 doc.addEventListener('visibilitychange',visibilidade)
 janela.addEventListener('pagehide',esconder)
 janela.addEventListener('pageshow',mostrar)
 const timer=janela.setInterval(()=>{if(doc.visibilityState==='visible')flush();else esconder()},15000)
 return ()=>{esconder();janela.clearInterval(timer);doc.removeEventListener('visibilitychange',visibilidade);janela.removeEventListener('pagehide',esconder);janela.removeEventListener('pageshow',mostrar)}
}
