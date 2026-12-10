import TrilhoVisual from '../../paineis/TrilhoVisual'
import type {Edicao} from '../../EditorDeSite'
import type {AparenciaDoProduto as Estilo,ProdutoDoCardapio} from '../../../../sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'
import MiniaturaDeComponente from '../../biblioteca/MiniaturaDeComponente'

const PALETAS=[{nome:'Bordô',fundo:'#391429',texto:'#f8e9da',destaque:'#f2bb91',borda:'#956378'},{nome:'Claro',fundo:'#fff5e7',texto:'#302229',destaque:'#7c395c',borda:'#d7bbbe'},{nome:'Grafite',fundo:'#1c242d',texto:'#f1f5f9',destaque:'#9cd7d5',borda:'#566875'},{nome:'Verde',fundo:'#193c32',texto:'#eef8e9',destaque:'#b4dfa8',borda:'#5b8273'}]
const CORES=[['fundo','Fundo'],['texto','Texto'],['destaque','Preço e destaque'],['borda','Borda']] as const

export default function AparenciaDoProduto({edicao,produto}:{edicao:Edicao;produto:ProdutoDoCardapio}){
 const a=produto.aparencia??{}
 const componente=edicao.componente
 if(!componente)return null
 function mudar(parcial:Partial<Estilo>|null){
  edicao.atualizarComponente(componente!.id,c=>!c.cardapio?c:{...c,cardapio:{...c.cardapio,produtos:c.cardapio.produtos.map(p=>p.id!==produto.id?p:{...p,aparencia:parcial===null?undefined:{...p.aparencia,...parcial}})}})
 }
 const slider=(chave:'raio'|'altura'|'tamanhoTitulo',nome:string,min:number,max:number,padrao:number)=><label className="campo produto-slider">{nome}<span>{a[chave]??padrao} px {a[chave]===undefined?'· padrão':''}</span><input type="range" aria-label={nome} min={min} max={max} value={a[chave]??padrao} onChange={e=>mudar({[chave]:Number(e.target.value)})}/></label>
 return <section className="editor-aparencia-produto" aria-label="Aparência individual do produto">
  <header><div><small>Aparência individual</small><h3>{produto.nome} {produto.tamanho}</h3></div><button type="button" onClick={()=>edicao.selecionarProduto?.(edicao.secao?.id??'',componente.id,'')}>Cardápio inteiro</button></header>
  <MiniaturaDeComponente c={{...componente,tipo:'produto',titulo:produto.tamanho||produto.nome,midia:produto.imagem,preco:'R$ '+(produto.precoCentavos/100).toFixed(2).replace('.',','),estilo:{...componente.estilo,corDeFundo:a.fundo,corDoTexto:a.texto,corDeDestaque:a.destaque,corDaBorda:a.borda,raioDaBorda:a.raio}}}/>
  <p className="dica">Os ajustes afetam apenas este produto. Veja a alteração na página em tempo real.</p>
  <h4>Paletas</h4><TrilhoVisual grade rotulo="Paletas" classe="produto-paletas">{PALETAS.map(({nome,...cores})=><button type="button" key={nome} aria-label={'Paleta '+nome} aria-pressed={a.fundo===cores.fundo&&a.texto===cores.texto&&a.destaque===cores.destaque&&a.borda===cores.borda} onClick={()=>mudar(cores)}><span style={{background:cores.fundo,color:cores.texto,borderColor:cores.borda}}>Aa <i style={{background:cores.destaque}}/></span>{nome}</button>)}</TrilhoVisual>
  <div className="produto-cores">{CORES.map(([chave,nome])=><label className="campo" key={chave}>{nome}<input aria-label={'Cor do produto: '+nome} type="color" value={a[chave]??(chave==='fundo'?'#391429':chave==='texto'?'#f8e9da':chave==='destaque'?'#f2bb91':'#956378')} onChange={e=>mudar({[chave]:e.target.value})}/></label>)}</div>
  <h4>Composição da foto</h4><TrilhoVisual grade rotulo="Composição da foto" classe="produto-composicoes">{(['lateral','topo','fundo'] as const).map((v,i)=><button type="button" key={v} aria-pressed={(a.foto??'lateral')===v} onClick={()=>mudar({foto:v})}><span data-layout={v} aria-hidden="true"><i/><b>Aa</b></span>{['Lateral','Superior','Fundo'][i]}</button>)}</TrilhoVisual>
  <label className="campo">Enquadramento da fotografia<select value={a.enquadramento??'cover'} onChange={e=>mudar({enquadramento:e.target.value as Estilo['enquadramento']})}><option value="cover">Preencher</option><option value="contain">Imagem inteira</option></select></label>
  <label className="campo">Tipografia do produto<select value={a.fonte??'herdada'} onChange={e=>mudar({fonte:e.target.value as Estilo['fonte']})}><option value="herdada">Herdar do site</option><option value="serifada">Serifada</option><option value="sem-serifa">Sem serifa</option></select></label>
  {slider('tamanhoTitulo','Tamanho do título do produto',16,48,32)}
  {slider('raio','Arredondamento do produto',0,40,15)}
  {slider('altura','Altura mínima do produto',160,520,210)}
  <h4>Acabamento</h4><TrilhoVisual grade rotulo="Acabamento" classe="produto-composicoes">{(['nenhum','sombra','brilho'] as const).map((v,i)=><button type="button" key={v} aria-pressed={(a.efeito??'nenhum')===v} onClick={()=>mudar({efeito:v})}><span data-efeito={v} aria-hidden="true"><b>Aa</b></span>{['Sem efeito','Sombra','Brilho'][i]}</button>)}</TrilhoVisual>
  <button type="button" className="inspetor-reset" disabled={!produto.aparencia} onClick={()=>mudar(null)}>Restaurar aparência padrão do produto</button>
 </section>
}
