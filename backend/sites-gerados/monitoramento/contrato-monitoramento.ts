import type {ComponenteDoSite,TipoDeComponente} from '../../compartilhado/tipos.js'

export const rotulosDeEvento = {
 clique:'Cliques',whatsapp_link:'Cliques no WhatsApp',exibicao:'Exibições no campo visível',navegacao:'Navegações na galeria',
 video_reproducao:'Inícios e retomadas de vídeo',video_conclusao:'Reproduções concluídas',
 video_tempo:'Tempo de reprodução visível',formulario_encaminhado:'Formulários encaminhados ao e-mail',
 faq_abertura:'Perguntas abertas',missao_concluida:'Conclusões de missão no navegador',
 cena_interacao:'Interações na cena 3D',marca_controle:'Controles da marca acionados'
} as const
export type AcaoMonitorada=keyof typeof rotulosDeEvento
const exibir=['exibicao'] as const
const clique=['clique','whatsapp_link'] as const
// Exhaustivo: adicionar um tipo novo exige uma decisão explícita de instrumentação.
export const catalogoMonitoramento={
 titulo:[],texto:[],imagem:exibir,gif:exibir,video:['exibicao','video_reproducao','video_conclusao','video_tempo'],
 botao:clique,link:clique,icone:[],forma:[],cartao:['exibicao','clique','whatsapp_link'],container:[],colunas:[],grade:[],
 galeria:['exibicao','navegacao'],carrossel:['exibicao','navegacao'],tabela:exibir,grafico:exibir,lista:exibir,
 divisor:[],formulario:['formulario_encaminhado'],produto:['exibicao','clique','whatsapp_link'],preco:exibir,catalogo:exibir,
 projeto:['exibicao','clique','whatsapp_link'],experiencia:['exibicao','clique','whatsapp_link'],'linha-do-tempo':exibir,contato:clique,
 depoimento:exibir,equipe:['exibicao','clique'],mapa:['exibicao','clique'],'cta-fixo':clique,planos:exibir,
 faq:['faq_abertura'],indicadores:exibir,'marca-animada':['marca_controle'],cardapio:['exibicao','clique'],
 whatsapp:[],fluxo:[],missoes:['missao_concluida'],'cena-3d':['exibicao','cena_interacao'],incorporar:exibir,qr:clique
} as const satisfies Record<TipoDeComponente,readonly AcaoMonitorada[]>
type ComponenteObservavel=Pick<ComponenteDoSite,"tipo"|"exemplo"|"decorativa"|"link"|"midia"|"itens"|"titulo"|"texto"|"preco"|"marca"|"cena3d"> & {whatsapp?:{ativo:boolean};cardapio?:{produtos:{visivel:boolean}[]}}
export function linkWhatsappDoSite(numero?:string){
 const d=(numero??'').replace(/\D/g,'')
 return d.length>=10&&d.length<=15?'https://wa.me/'+(d.length<=11?'55'+d:d):''
}
export function ehLinkWhatsapp(link:string){
 try{const u=new URL(link);return u.protocol==='https:'&&(u.hostname==='wa.me'&&/^\/\d{8,15}$/.test(u.pathname)||u.hostname==='api.whatsapp.com'&&u.pathname==='/send'&&/^\d{8,15}$/.test(u.searchParams.get('phone')??''))}catch{return false}
}
const linkValido=(v?:string)=>/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)[^\s"'<>\\]*$/i.test(v?.trim()??'')
export function acoesDoComponente(c:ComponenteObservavel,linkPadrao=''):AcaoMonitorada[]{

 if(c.exemplo||c.decorativa)return []
 const a:readonly AcaoMonitorada[]=catalogoMonitoramento[c.tipo]??[]
 const destino=linkValido(c.link)?c.link.trim():["botao","contato","cta-fixo"].includes(c.tipo)?linkPadrao:""
 const link=Boolean(destino)
 const midia=Boolean(c.midia?.trim())
 const itens=Boolean(c.itens?.some(i=>i.trim()))
 return a.filter(acao=>{
  if(acao==='whatsapp_link')return (c.tipo!=='cta-fixo'||Boolean(c.titulo?.trim()))&&ehLinkWhatsapp(destino)
  if(acao==='clique'){
   if(c.whatsapp?.ativo)return false
   if(c.tipo==='cardapio')return Boolean(c.cardapio?.produtos.some(p=>p.visivel))
   if(c.tipo==='equipe')return c.itens?.some(i=>linkValido(i.split('|')[2]))??false
   if(c.tipo==='mapa')return Boolean(c.texto?.trim()||destino.startsWith('https://'))
   if(c.tipo==='cta-fixo'&&!c.titulo?.trim())return false
   return link&&!ehLinkWhatsapp(destino)
  }
  if(acao==='formulario_encaminhado')return /^mailto:/i.test(c.link?.trim()??'')
  if(acao==='faq_abertura'||acao==='missao_concluida')return itens
  if(acao==='cena_interacao')return c.cena3d?.interativo!==false
  if(acao==='marca_controle')return midia&&Boolean(c.marca?.controlesFora)
  if(acao==='navegacao')return Number(midia)+(c.itens?.filter(i=>i.trim()).length??0)>1
  if(c.tipo==='video'||c.tipo==='imagem'||c.tipo==='gif')return midia
  if(c.tipo==='galeria'||c.tipo==='carrossel')return midia||itens
  return Boolean(c.titulo?.trim()||c.texto?.trim()||itens||midia||c.preco?.trim()||c.cardapio?.produtos.length||c.tipo==='cena-3d')
 })
}
export function tipoDaAcao(a:AcaoMonitorada){return a==='whatsapp_link'?'whatsapp':a==='exibicao'||a==='video_tempo'?'observacao':'interacao'}
export type ComponenteMonitorado={paginaId:string;paginaNome:string;id:string;nome:string;tipo:TipoDeComponente;acoes:AcaoMonitorada[]}
export type MedicaoComponente={paginaId:string;componenteId:string;acao:AcaoMonitorada;quantidade:number;duracaoMs:number}
