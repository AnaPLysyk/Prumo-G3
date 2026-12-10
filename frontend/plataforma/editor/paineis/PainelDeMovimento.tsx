import { useState, type CSSProperties } from 'react'
import type { Edicao } from '../EditorDeSite'
import type { EstiloDoSite } from '../../../sites-gerados/documento-do-site/modelo-site'
import TrilhoVisual from './TrilhoVisual'
import { efeitosAtivosDaMarca, marcaComPadraoDaG3, normalizarMarca, MARCA_ESTATICA } from '../../../compartilhado/visual/marca-fragmentavel'
import MiniaturaDeComponente,{MiniaturaDeSecao} from '../biblioteca/MiniaturaDeComponente'

const entradas = [
  { valor:'nenhuma', nome:'Sem efeito', simbolo:'—' },
  { valor:'suave', nome:'Suave', simbolo:'○' },
  { valor:'deslizar', nome:'Subir', simbolo:'↑' },
  { valor:'zoom', nome:'Zoom', simbolo:'⊕' },
  { valor:'esquerda', nome:'Da esquerda', simbolo:'→' },
  { valor:'direita', nome:'Da direita', simbolo:'←' },
  { valor:'perspectiva', nome:'Perspectiva 3D', simbolo:'◇' },
] as const
const curvas = [
  { valor:'natural', nome:'Natural', curva:'M2 27 C8 27 8 3 30 3' },
  { valor:'linear', nome:'Linear', curva:'M2 27 L30 3' },
  { valor:'suave', nome:'Suavizar', curva:'M2 27 C16 27 16 3 30 3' },
] as const

export default function PainelDeMovimento({edicao,aoReproduzir}:{edicao:Edicao;aoReproduzir?:()=>boolean}) {
  const {site,secao,componente}=edicao
  const [aviso,setAviso]=useState('')
  if (!secao) return null
  const local = componente ? componente.estilo : secao.estilo
  const entrada = local?.animacaoDeEntrada ?? (componente ? 'nenhuma' : site.aparencia.animacaoDeEntrada ?? 'nenhuma')
  const marca = componente?.tipo === 'marca-animada' ? normalizarMarca(marcaComPadraoDaG3(componente.marca, secao.id)) : undefined
  const efeitosDaMarca = marca ? efeitosAtivosDaMarca(marca) : []
  const duracao = local?.duracaoLocalMs ?? (componente ? secao.estilo?.duracaoLocalMs : undefined) ?? site.aparencia.duracaoDaAnimacao ?? 600
  const atraso = local?.atrasoLocalMs ?? 0
  const gatilho=local?.gatilhoLocal??'elemento'
  const intensidade = local?.intensidadeLocal ?? (componente ? secao.estilo?.intensidadeLocal : undefined) ?? site.aparencia.intensidadeDoMovimento ?? 50
  const curva = local?.curvaLocal ?? 'natural'
  const desligado = site.aparencia.movimento === 'nenhum'
  const atualizar = (valores: Partial<EstiloDoSite>) => {
    setAviso('')
    if (componente) edicao.atualizarComponente(componente.id,atual=>({...atual,estilo:{...atual.estilo,...valores}}))
    else edicao.atualizarSecao(secao.id,atual=>({...atual,estilo:{...atual.estilo,...valores}}))
  }
  const escolherEntrada = (valor: NonNullable<EstiloDoSite['animacaoDeEntrada']>) => {
    if (componente?.tipo === 'marca-animada' && valor === 'nenhuma') {
      setAviso('')
      edicao.atualizarComponente(componente.id, atual => ({ ...atual, estilo: { ...atual.estilo, animacaoDeEntrada: 'nenhuma', efeitoAoPassar: 'nenhum' }, marca: { ...marcaComPadraoDaG3(atual.marca, secao.id), ...MARCA_ESTATICA } }))
    } else atualizar({ animacaoDeEntrada: valor })
  }
  const reproduzir = () => setAviso(aoReproduzir?.() ? '' : 'Prévia indisponível: confira a seleção e as preferências de movimento.')
  return <details className="inspetor-movimento" open>
    <summary>Estúdio de movimento</summary>
    {marca && <div className="movimento-linha-topo"><small>{efeitosDaMarca.length ? 'Efeitos da marca: '+efeitosDaMarca.join(' · ') : 'Marca sem animação própria'}</small>{entrada !== 'nenhuma' && efeitosDaMarca.length > 0 && <button type="button" onClick={()=>atualizar({animacaoDeEntrada:'nenhuma'})}>Retirar só a entrada</button>}</div>}
    <TrilhoVisual grade classe="movimento-opcoes" rotulo="Entrada do elemento">
      {entradas.map(e=><button type="button" key={e.valor} aria-pressed={entrada===e.valor && (e.valor!=='nenhuma'||efeitosDaMarca.length===0)} onClick={()=>escolherEntrada(e.valor)}>
        <span className="movimento-amostra" data-entrada={e.valor} aria-hidden="true"><span className="movimento-objeto">{componente?<MiniaturaDeComponente c={componente}/>:<MiniaturaDeSecao secao={secao}/>}</span></span>{e.nome}
      </button>)}
    </TrilhoVisual>
    {marca && efeitosDaMarca.length > 0 && <small>Sem efeito desativa também a animação própria desta marca, sem alterar a imagem nem o fundo.</small>}
    {entrada !== 'nenhuma' && <>
      <label className="cena-gatilho">Gatilho<select aria-label="Gatilho da entrada" value={gatilho} onChange={e=>atualizar({gatilhoLocal:e.target.value as EstiloDoSite['gatilhoLocal']})}><option value="elemento">Ao aparecer</option>{componente&&<option value="secao">Junto da seção</option>}<option value="rolagem">Progresso da rolagem</option></select></label>
      {gatilho==='rolagem'?<><div className="movimento-linha-topo"><span>Rolagem</span><button type="button" aria-label="Aplicar e visualizar — Reproduzir na prévia" onClick={reproduzir} disabled={desligado || !aoReproduzir}>▷ Aplicar e visualizar</button></div><small>Confira a resposta à rolagem na prévia da publicação.</small></>:<><div className="movimento-linha-topo"><span>Entrada</span><button type="button" aria-label="Aplicar e visualizar — Reproduzir na prévia" onClick={reproduzir} disabled={desligado || !aoReproduzir}>▷ Aplicar e visualizar</button></div>
      <div className="movimento-linha" role="img" aria-label={`Atraso ${atraso} milissegundos; duração ${duracao} milissegundos`} style={{'--atraso':atraso/(atraso+duracao)*100+'%','--duracao':duracao/(atraso+duracao)*100+'%'} as CSSProperties}><i/><b/></div>
      <div className="movimento-linha-topo"><span>0 ms</span><span>{atraso+duracao} ms</span></div>
      <div className="inspetor-dimensoes">
        <label>Duração (ms)<input aria-label="Duração da entrada" type="number" min={200} max={1500} step={50} value={duracao} onChange={e=>atualizar({duracaoLocalMs:Math.min(1500,Math.max(200,Math.round(Number(e.target.value))))})}/></label>
        <label>Atraso (ms)<input aria-label="Atraso da entrada" type="number" min={0} max={1500} step={50} value={atraso} onChange={e=>atualizar({atrasoLocalMs:Math.min(1500,Math.max(0,Math.round(Number(e.target.value))))})}/></label>
      </div>
      </>}
      <label className="movimento-intensidade">Intensidade <output>{intensidade}%</output><input aria-label="Intensidade da entrada" type="range" min={0} max={100} value={intensidade} onChange={e=>atualizar({intensidadeLocal:Number(e.target.value)})}/></label>
      <div className="movimento-curvas" role="group" aria-label="Curva da entrada">{curvas.map(c=><button type="button" key={c.valor} aria-pressed={curva===c.valor} onClick={()=>atualizar({curvaLocal:c.valor})}><svg viewBox="0 0 32 30" aria-hidden="true"><path d={c.curva} fill="none" stroke="currentColor" strokeWidth="2"/></svg>{c.nome}</button>)}</div>
      <button className="inspetor-reset" type="button" onClick={()=>atualizar({duracaoLocalMs:undefined,atrasoLocalMs:undefined,intensidadeLocal:undefined,curvaLocal:undefined})}>Restaurar tempo padrão</button>
      {desligado&&<small>Movimento desativado nas configurações do site.</small>}
      {aviso&&<small role="status">{aviso}</small>}
    </>}
  </details>
}
