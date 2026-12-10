import type {CSSProperties} from 'react'
import type {ComponenteDoSite,SecaoDoSite,EstiloDoSite} from '../../../sites-gerados/documento-do-site/modelo-site'

const curto=(s:string|undefined,alternativa:string,n=36)=>(s?.trim()||alternativa).slice(0,n)
const fotoSegura=(s:string|undefined)=>s&&(/^(?:data:image\/(?:png|jpeg|webp|gif);base64,|\/(?:(?:assets|media)\/[^\s"<>\\]+|favicon\.ico(?:\?[^\s"<>\\]*)?))/i.test(s))?s:undefined
function Foto({src}:{src?:string}){
 const imagem=fotoSegura(src)
 return <span className="mini-foto">{imagem?<img src={imagem} alt="" loading="lazy" decoding="async"/>:<svg viewBox="0 0 100 55" aria-hidden="true"><defs/><path fill="#a9d9df" d="M0 0h100v55H0z"/><circle cx="72" cy="15" r="8" fill="#f8dc9e"/><path d="M0 47 27 13l24 28 18-23 31 37H0" fill="#337f88"/><path d="m0 55 34-24 23 24 21-15 22 15" fill="#18535e"/></svg>}</span>
}
function Linhas(){return <span className="mini-linhas"><i/><i/><i/></span>}
function estilo(s?:EstiloDoSite):CSSProperties{
 return {background:s?.tipoDeFundo==='degrade'&&s.inicioDoDegrade&&s.fimDoDegrade?'linear-gradient(135deg,'+s.inicioDoDegrade+','+s.fimDoDegrade+')':s?.corDeFundo,
 color:s?.corDoTexto,borderColor:s?.corDaBorda,borderRadius:Math.min(18,s?.raioDaBorda??8),textAlign:s?.alinhamento==='centro'?'center':s?.alinhamento==='direita'?'right':'left','--mini-acento':s?.corDeDestaque??s?.corDoBotao??'#086570','--mini-titulo':s?.corDosTitulos??s?.corDoTexto??'inherit'} as CSSProperties
}
export default function MiniaturaDeComponente({c,compacta=false}:{c:ComponenteDoSite;compacta?:boolean}){
 const s=c.estilo,titulo=curto(c.titulo,'Seu título'),texto=curto(c.texto,'Uma descrição para apresentar sua ideia.',64)
 const itens=c.itens?.filter(i=>!i.startsWith('data:')).slice(0,3)??[]
 const botao=(rotulo:string)=> <span className="mini-botao" data-formato={s?.estiloDosBotoes??'solido'} style={{borderRadius:Math.min(20,s?.raioDaBorda??5)}}>{rotulo}</span>
 const cards=(n=2)=> <span className="mini-cards" data-formato={c.formato}>{Array.from({length:n},(_,i)=><span key={i}><Foto src={i===0?c.midia:undefined}/><b>{curto(itens[i]?.split('|')[0],['Item 01','Item 02','Item 03'][i],19)}</b><i/></span>)}</span>
 let corpo
 switch(c.tipo){
 case 'titulo':corpo=<strong className="mini-heading" style={{fontSize:Math.min(22,Math.max(12,(s?.tamanhoDoTexto??100)*.13)),fontFamily:s?.fonte==='garamond'?'Georgia, serif':undefined}}>{titulo}</strong>;break
 case 'texto':corpo=<><span className="mini-copy">{texto}</span><Linhas/></>;break
 case 'botao':case 'link':case 'contato':case 'cta-fixo':case 'whatsapp':corpo=<>{c.tipo==='cta-fixo'&&<Linhas/>}{c.tipo==='link'?<span className="mini-link">{curto(c.titulo,'Saiba mais')} ↗</span>:botao(c.tipo==='whatsapp'?'WhatsApp ↗':curto(c.titulo,'Saiba mais'))}</>;break
 case 'imagem':case 'gif':case 'video':corpo=<span className="mini-media" data-proporcao={s?.proporcaoDaImagem} data-filtro={s?.filtroDaImagem}><Foto src={c.midia}/>{c.tipo!=='imagem'&&<b className="mini-play">{c.tipo==='video'?'▶':'GIF'}</b>}</span>;break
 case 'galeria':case 'carrossel':corpo=cards(3);break
 case 'produto':corpo=<span className="mini-produto"><Foto src={c.midia}/><span><b>{curto(c.titulo,'Produto',20)}</b><i>{curto(c.preco,'R$ 29,90')}</i>{botao('Adicionar +')}</span></span>;break
 case 'cardapio':corpo=<><strong className="mini-heading">Cardápio</strong><span className="mini-tags"><i>Açaí</i><i>Combos</i></span>{c.cardapio?.produtos.length?<span className="mini-cards">{c.cardapio.produtos.slice(0,2).map(p=><span key={p.id}><Foto src={p.imagem}/><b>{curto(p.nome,'Produto',18)}</b><i>{(p.precoCentavos/100).toFixed(2).replace('.',',')}</i></span>)}</span>:cards()}</>;break
 case 'catalogo':case 'grade':case 'colunas':case 'equipe':case 'planos':corpo=<><b>{curto(c.titulo,'Destaques',24)}</b>{cards(c.tipo==='planos'?3:2)}</>;break
 case 'cartao':case 'container':case 'projeto':case 'depoimento':corpo=<span className="mini-bloco" data-estilo={s?.estiloDosCards}><b>{titulo}</b>{c.midia&&<Foto src={c.midia}/>}<span className="mini-copy">{texto}</span><Linhas/></span>;break
 case 'preco':corpo=<><b>{curto(c.titulo,'Plano')}</b><strong className="mini-heading">{curto(c.preco,'R$ 29,90')}</strong>{botao('Contratar')}</>;break
 case 'grafico':case 'indicadores':corpo=<><b>{curto(c.titulo,'Resultados',25)}</b><span className="mini-grafico">{[35,68,50,90,78].map((h,i)=><i key={i} style={{height:h+'%'}}/>)}</span></>;break
 case 'tabela':corpo=<span className="mini-tabela">{Array.from({length:9},(_,i)=><i key={i}/>)}</span>;break
 case 'formulario':corpo=<><b>Contato</b><span className="mini-input">Seu nome</span><span className="mini-input">E-mail</span>{botao('Enviar')}</>;break
 case 'lista':case 'faq':case 'linha-do-tempo':case 'experiencia':corpo=<><b>{curto(c.titulo,'Informações',25)}</b><span className="mini-lista">{(itens.length?itens:['Primeiro item','Segundo item','Terceiro item']).map((v,i)=><span key={i}><i/>{curto(v,'Item',23)}</span>)}</span></>;break
 case 'mapa':corpo=<><span className="mini-mapa"><i>●</i></span><b>{curto(c.titulo,'Localização',24)}</b></>;break
 case 'cena-3d':case 'marca-animada':case 'fluxo':case 'forma':corpo=<span className="mini-arte" data-tipo={c.tipo}><i/><i/><i/></span>;break
 case 'missoes':corpo=<><b>Conquistas</b><span className="mini-progress"><i/></span><span className="mini-tags"><i>✓ Missão 1</i><i>+ XP</i></span><Linhas/></>;break
 case 'divisor':corpo=<span className="mini-divisor"/>;break
 case 'icone':corpo=<strong className="mini-heading">{curto(c.titulo,'✦',4)}</strong>;break
 default:corpo=<><b>{titulo}</b><Linhas/></>
 }
 return <span aria-hidden="true" className={'mini-preview'+(compacta?' mini-preview--compacta':'')} data-preview-tipo={c.tipo} style={estilo(s)}>{corpo}</span>
}
export function MiniaturaDeSecao({secao}:{secao:SecaoDoSite}){
 return <span aria-hidden="true" className="mini-preview mini-secao" style={estilo(secao.estilo)}><strong>{curto(secao.titulo,'Nova seção',28)}</strong><span className="mini-secao-grid" data-disposicao={secao.estilo?.disposicao}>{secao.componentes.slice(0,4).map(c=><MiniaturaDeComponente key={c.id} c={c} compacta/>)}</span>{!secao.componentes.length&&<Linhas/>}</span>
}
