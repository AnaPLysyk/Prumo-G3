import { useState, type CSSProperties } from 'react'
import PainelDeMovimento from './PainelDeMovimento'
import PainelDeVinculos from './PainelDeVinculos'
import LinhaDoTempoDaSecao from './LinhaDoTempoDaSecao'
import TrilhoVisual from './TrilhoVisual'
import {MiniaturaDeSecao} from '../biblioteca/MiniaturaDeComponente'
import type { Edicao } from '../EditorDeSite'
import type { EstiloDoSite, FormatoDeLista } from '../../../sites-gerados/documento-do-site/modelo-site'
import { ROTULO_COMPONENTE, TIPOS_COM_FORMATO } from '../biblioteca/catalogo-de-componentes'
import { acompanharFundo, aplicarEstiloInicial, estilosDoTipo, caminhoDoComponente, TIPOS_DE_SITE } from '../../../sites-gerados/documento-do-site/modelo-site'

type Variante = { id:string; nome:string; forma:string; estilo?:Partial<EstiloDoSite>; formato?:FormatoDeLista }
const cards: Variante[] = [
 {id:'borda',nome:'Contorno fino',forma:'borda',estilo:{estiloDosCards:'borda'}},
 {id:'vidro',nome:'Vidro',forma:'vidro',estilo:{estiloDosCards:'vidro'}},
 {id:'plano',nome:'Editorial',forma:'plano',estilo:{estiloDosCards:'plano'}},
 {id:'sombra',nome:'Flutuante',forma:'sombra',estilo:{estiloDosCards:'sombra'}},
 {id:'contornado',nome:'Traço forte',forma:'contornado',estilo:{estiloDosCards:'contornado'}},
]
const botoes: Variante[] = [
 {id:'cheio',nome:'Sólido',forma:'cheio',estilo:{estiloDosBotoes:'cheio'}},
 {id:'contorno',nome:'Contorno',forma:'contorno',estilo:{estiloDosBotoes:'contorno'}},
 {id:'pilula',nome:'Pílula',forma:'pilula',estilo:{estiloDosBotoes:'pilula'}},
 {id:'quadrado',nome:'Reto',forma:'quadrado',estilo:{estiloDosBotoes:'quadrado'}},
 {id:'sublinhado',nome:'Editorial',forma:'sublinhado',estilo:{estiloDosBotoes:'sublinhado'}},
 {id:'gradiente',nome:'Gradiente',forma:'gradiente',estilo:{estiloDosBotoes:'gradiente'}},
]
const formatos: Variante[] = [
 {id:'grade',nome:'Grade',forma:'grade',formato:'grade'},
 {id:'lista',nome:'Lista',forma:'lista',formato:'lista'},
 {id:'destaque',nome:'Destaque',forma:'destaque',formato:'destaque'},
 {id:'carrossel',nome:'Carrossel',forma:'carrossel',formato:'carrossel'},
]
const bento: Variante = {id:'bento',nome:'Bento',forma:'bento',formato:'bento'}
const layoutsDeCard: Variante[] = [
 {id:'grade',nome:'Vertical',forma:'lista',formato:'grade'},
 {id:'lista',nome:'Lateral',forma:'duas',formato:'lista'},
 {id:'destaque',nome:'Editorial',forma:'destaque',formato:'destaque'},
]
const textos: Variante[] = [
 {id:'editorial',nome:'Editorial',forma:'texto-esquerda',estilo:{alinhamento:'esquerda',tamanhoDoTexto:125,textoEmDegrade:false}},
 {id:'central',nome:'Centralizado',forma:'texto-centro',estilo:{alinhamento:'centro',tamanhoDoTexto:100,textoEmDegrade:false}},
 {id:'compacto',nome:'Compacto',forma:'texto-pequeno',estilo:{alinhamento:'esquerda',tamanhoDoTexto:80,textoEmDegrade:false}},
 {id:'degrade',nome:'Gradiente',forma:'texto-degrade',estilo:{alinhamento:'esquerda',tamanhoDoTexto:120,textoEmDegrade:true}},
]
const imagens: Variante[] = [
 {id:'auto',nome:'Original',forma:'foto-auto',estilo:{proporcaoDaImagem:'auto'}},
 {id:'16/9',nome:'Panorama',forma:'foto-panoramica',estilo:{proporcaoDaImagem:'16/9'}},
 {id:'1/1',nome:'Quadrado',forma:'foto-quadrada',estilo:{proporcaoDaImagem:'1/1'}},
 {id:'3/4',nome:'Retrato',forma:'foto-retrato',estilo:{proporcaoDaImagem:'3/4'}},
]
const secoes: Variante[] = [
 {id:'empilhado',nome:'Empilhado',forma:'lista',estilo:{disposicao:'empilhado'}},
 {id:'duas-colunas',nome:'Dividido',forma:'duas',estilo:{disposicao:'duas-colunas'}},
 {id:'rotulo-e-conteudo',nome:'Editorial',forma:'editorial',estilo:{disposicao:'rotulo-e-conteudo'}},
 {id:'vitrine',nome:'Vitrine',forma:'vitrine',estilo:{disposicao:'vitrine'}},
]
function Mini({v,imagem,amostra}:{v:Variante;imagem?:string;amostra:string}) {
 return <span className="inspetor-mini" data-forma={v.forma} aria-hidden="true">
 {v.forma.startsWith('texto-') ? <span className="inspetor-mini-texto">{amostra.slice(0,24)||'Seu título'}</span> :
 v.forma.startsWith('foto-') ? <span className="inspetor-mini-foto">{imagem && <img src={imagem} alt=""/>}</span> :
 botoes.includes(v) ? <span className="inspetor-mini-botao">{amostra.slice(0,16)||'Conheça'}</span> :
 cards.includes(v) ? <span className="inspetor-mini-card">{imagem && <img src={imagem} alt=""/>}<strong>{amostra.slice(0,23)||'Título'}</strong><i/><i/></span> :
 <span className="inspetor-mini-layout"><i/><i/><i/><i/></span>}
 </span>
}
export default function InspetorVisual({edicao,aoAparencia,aoConteudo,aoDispositivo,aoReproduzir,aoReproduzirCena,somenteVisual=false}:{edicao:Edicao;somenteVisual?:boolean;aoReproduzirCena?:()=>boolean;aoReproduzir?:()=>boolean;aoAparencia?:()=>void;aoConteudo?:()=>void;aoDispositivo?:(d:'computador'|'tablet'|'celular')=>void}) {
 const {componente:c,secao:s,site}=edicao
 const [dispositivo,setDispositivo]=useState<'tablet'|'celular'>('celular')
 if(!s) {
  // Primeiro os estilos do tipo do site, depois os dos outros tipos: são só combinações de cores, fontes e blocos.
  const tipoBase=site.tipo==='branco'?'institucional':site.tipo
  const estilos=[tipoBase,...TIPOS_DE_SITE.filter(t=>t!==tipoBase)].flatMap(estilosDoTipo).filter((e,i,todos)=>todos.findIndex(x=>x.chave===e.chave)===i)
  return <section className="inspetor-visual" aria-label="Identidade do site"><div className="inspetor-identidade"><span className="inspetor-tipo">Site</span><strong>{site.nome}</strong><small>Identidade global</small></div><div className="inspetor-grupo"><h3>Experimente um estilo</h3><TrilhoVisual grade classe="inspetor-opcoes" rotulo="Estilos do site">{estilos.map(e=>{const design=aplicarEstiloInicial(site.aparencia,e,true);return <button type="button" key={e.chave} onClick={()=>edicao.atualizarSite(atual=>acompanharFundo({...atual,aparencia:aplicarEstiloInicial(atual.aparencia,e,true)}))}><span className="inspetor-mini" style={{background:design.corDeFundo,color:design.corDoTexto}}><span className="inspetor-mini-identidade"><strong style={{color:design.corDosTitulos}}>Aa</strong><span>{[design.corDeDestaque,design.corDoBotao,design.corDoCard].map((cor,i)=><i key={i} style={{background:cor}}/>)}</span></span></span><span>{e.rotulo}</span></button>})}</TrilhoVisual></div><small className="inspetor-nota">Preserva os ajustes próprios das seções e elementos.</small></section>
 }
 const a=site.aparencia
 const estilo=c?.estilo
 const nome=c ? ROTULO_COMPONENTE[c.tipo] : 'Seção'
 const imagem=c?.midia && /^(data:image\/(png|jpeg|webp|gif);|https?:\/\/|\/(?!\/))/i.test(c.midia) ? c.midia : undefined
 const vars:CSSProperties = {'--iv-fundo':estilo?.corDeFundo||s.estilo?.corDeFundo||a.corDeFundo,'--iv-texto':estilo?.corDoTexto||s.estilo?.corDoTexto||a.corDoTexto,'--iv-destaque':estilo?.corDeDestaque||s.estilo?.corDeDestaque||a.corDeDestaque,'--iv-card':estilo?.corDoCard||s.estilo?.corDoCard||a.corDoCard} as CSSProperties
 const grupos:{nome:string;opcoes:Variante[];atual?:string}[]=[]
 if(!c) grupos.push({nome:'Composição da seção',opcoes:secoes,atual:s.estilo?.disposicao})
 else {
  if(['cartao','produto','projeto','experiencia','depoimento','container','preco','grade','catalogo'].includes(c.tipo))grupos.push({nome:'Acabamento',opcoes:cards,atual:estilo?.estiloDosCards??s.estilo?.estiloDosCards??a.estiloDosCards})
  if(['botao','contato','link'].includes(c.tipo))grupos.push({nome:'Estilo do botão',opcoes:botoes,atual:estilo?.estiloDosBotoes??s.estilo?.estiloDosBotoes??a.estiloDosBotoes})
  if(['cartao','produto','projeto'].includes(c.tipo) && imagem)grupos.push({nome:'Layout do card',opcoes:layoutsDeCard,atual:c.formato})
  if(TIPOS_COM_FORMATO.has(c.tipo))grupos.push({nome:'Organização dos itens',opcoes:c.tipo==='grade'?[...formatos,bento]:formatos,atual:c.formato??'grade'})
  if(['titulo','texto'].includes(c.tipo))grupos.push({nome:'Tipografia expressiva',opcoes:textos,atual:textos.find(v=>Object.entries(v.estilo??{}).every(([k,val])=>estilo?.[k as keyof EstiloDoSite]===val))?.id})
  if(['imagem','gif','galeria','carrossel'].includes(c.tipo)||(['cartao','produto','projeto'].includes(c.tipo)&&imagem))grupos.push({nome:'Proporção da mídia',opcoes:imagens,atual:estilo?.proporcaoDaImagem??'auto'})
 }
 const caminho = c ? caminhoDoComponente(s.componentes,c.id) : []
 const pai = caminho.length>1 ? caminho[caminho.length-2] : undefined
 const dentroDoBento = pai?.tipo==='grade' && pai.formato==='bento'
 const alterarEstilo = (campo:keyof EstiloDoSite,valor:number|undefined) => { if(c) edicao.atualizarComponente(c.id,atual=>({...atual,estilo:{...atual.estilo,[campo]:valor}})) }
 const largura = dispositivo==='celular'?'larguraCelular':'larguraTablet'
 const tamanho = dispositivo==='celular'?'textoCelular':'textoTablet'
 function aplicar(v:Variante) {
  if(c) edicao.atualizarComponente(c.id,atual=>({...atual,...(v.formato?{formato:v.formato}:{}),...(v.estilo?{estilo:{...atual.estilo,...v.estilo}}:{})}))
  else if(s) edicao.atualizarSecao(s.id,atual=>({...atual,estilo:{...atual.estilo,apresentacao:'comum',...v.estilo}}))
 }
 return <section className="inspetor-visual" aria-label="Inspetor visual" data-inspetor-cid={c?.id} data-inspetor-sid={s.id}>
  <div className="inspetor-caminho"><button type="button" onClick={()=>edicao.selecionar('','')}>Site</button><span>›</span><button type="button" onClick={()=>edicao.selecionar(s.id,'')}>{s.titulo||'Seção'}</button>{c&&<><span>›</span><strong>{nome}</strong></>}</div>
  <div className="inspetor-identidade"><span className="inspetor-tipo">{nome}</span><strong>{c?(c.titulo||nome):(s.titulo||nome)}</strong><small>Selecionado na página</small></div>
  {(aoAparencia||aoConteudo)&&<div className="inspetor-atalhos">{aoConteudo&&<button type="button" onClick={aoConteudo}>Editar conteúdo</button>}{aoAparencia&&<button type="button" onClick={aoAparencia}>Ajustar aparência →</button>}</div>}
  {!somenteVisual && dentroDoBento && <div className="inspetor-grupo"><h3>Dimensão no Bento</h3><div className="inspetor-dimensoes"><label>Colunas<select aria-label="Colunas ocupadas" value={estilo?.colunasOcupadas??''} onChange={e=>alterarEstilo('colunasOcupadas',e.target.value?Number(e.target.value):undefined)}><option value="">Automático</option>{[1,2,3,4].map(n=><option key={n}>{n}</option>)}</select></label><label>Linhas<select aria-label="Linhas ocupadas" value={estilo?.linhasOcupadas??''} onChange={e=>alterarEstilo('linhasOcupadas',e.target.value?Number(e.target.value):undefined)}><option value="">Automático</option>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label></div></div>}
  {grupos.map(g=><div className="inspetor-grupo" key={g.nome}><h3>{g.nome}</h3><TrilhoVisual grade rotulo={g.nome} classe="inspetor-opcoes" style={vars}>{g.opcoes.map(v=><button type="button" key={v.id} aria-pressed={g.atual===v.id} onClick={()=>aplicar(v)}>{!c?<MiniaturaDeSecao secao={{...s,estilo:{...s.estilo,...v.estilo}}}/>:<Mini v={v} imagem={imagem} amostra={c?.titulo||''}/>}<span>{v.nome}</span></button>)}</TrilhoVisual></div>)}
  {!somenteVisual&&<>
  <PainelDeMovimento key={'movimento-'+(c?.id??s.id)} edicao={edicao} aoReproduzir={aoReproduzir}/>
  <PainelDeVinculos key={'vinculos-'+(c?.id??s.id)} edicao={edicao}/>
  <LinhaDoTempoDaSecao key={'cena-'+s.id} edicao={edicao} aoReproduzir={aoReproduzirCena}/>
  {c && <details className="inspetor-responsivo"><summary>Ajustes por dispositivo</summary><div className="inspetor-dispositivos" role="group" aria-label="Dispositivo para ajustes">{(['tablet','celular'] as const).map(d=><button type="button" key={d} aria-pressed={dispositivo===d} onClick={()=>{setDispositivo(d);aoDispositivo?.(d)}}>{d==='tablet'?'Tablet · 601–1024 px':'Celular · até 600 px'}</button>)}</div><div className="inspetor-dimensoes"><label>Largura (%)<input aria-label={'Largura '+dispositivo} type="number" min={10} max={100} placeholder="Automática" value={estilo?.[largura]??''} onChange={e=>alterarEstilo(largura,e.target.value?Math.min(100,Math.max(10,Number(e.target.value))):undefined)}/></label>{['titulo','texto','botao','link','contato'].includes(c.tipo)&&<label>Texto (%)<input aria-label={'Texto '+dispositivo} type="number" min={50} max={250} placeholder="Herdado" value={estilo?.[tamanho]??''} onChange={e=>alterarEstilo(tamanho,e.target.value?Math.min(250,Math.max(50,Number(e.target.value))):undefined)}/></label>}</div><button className="inspetor-reset" type="button" onClick={()=>edicao.atualizarComponente(c.id,atual=>({...atual,estilo:{...atual.estilo,[largura]:undefined,[tamanho]:undefined}}))}>Restaurar padrão deste dispositivo</button>{aoDispositivo&&<button type="button" className="inspetor-reset" onClick={()=>aoDispositivo('computador')}>Voltar à prévia de computador</button>}</details>}
  </>}
 </section>
}
