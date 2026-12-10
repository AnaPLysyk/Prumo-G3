import TrilhoVisual from './TrilhoVisual'
import type {AparenciaDoSite} from '../../../sites-gerados/documento-do-site/modelo-site'
import type {ConfigDeFragmentos} from '../../../compartilhado/recursos-3d/fragmentos-metalicos'

type Cursor=NonNullable<AparenciaDoSite['cursorDoSite']>
const cursores=[['padrao','Padrão','↖'],['mira','Mira','⊕'],['precisao','Precisão','+'],['circular','Circular','◯'],['diamante','Diamante','◇']] as const
const reacoes=[['repulsao','Afastar'],['atracao','Atrair'],['esticar','Esticar'],['orbitar','Orbitar'],['nenhum','Sem reação']] as const
export function SeletorDeCursor({valor,aoMudar}:{valor:Cursor;aoMudar:(v:Cursor)=>void}){
 return <div className="editor-interacoes"><TrilhoVisual grade classe="editor-cartoes-opcoes" rotulo="Estilo do cursor">{cursores.map(([id,nome,simbolo])=><button type="button" key={id} aria-pressed={valor===id} onClick={()=>aoMudar(id)}><span aria-hidden="true" className="cursor-amostra" data-cursor-amostra={id}>{simbolo}</span>{nome}</button>)}</TrilhoVisual><small className="dica">Passe o mouse sobre as amostras para experimentar. Links, campos e botões mantêm os cursores próprios para facilitar o uso.</small></div>
}
export function ReacaoDasParticulas({valor,aoMudar}:{valor:ConfigDeFragmentos['comportamento'];aoMudar:(v:ConfigDeFragmentos['comportamento'])=>void}){
 return <div className="editor-interacoes"><h4>Reação ao cursor</h4><TrilhoVisual grade classe="editor-cartoes-opcoes" rotulo="Reação das partículas">{reacoes.map(([id,nome])=><button type="button" key={id} aria-pressed={valor===id} onClick={()=>aoMudar(id)}><span className="cursor-reacao-amostra" data-reacao={id} aria-hidden="true"><b>↖</b>{Array.from({length:6},(_,i)=><i key={i} style={{'--angulo':i*60+'deg'} as React.CSSProperties}/>)}</span>{nome}</button>)}</TrilhoVisual></div>
}

export function SeletorDeEfeitoDoCursor({valor,aoMudar}:{valor:NonNullable<AparenciaDoSite['efeitoDoCursor']>;aoMudar:(v:NonNullable<AparenciaDoSite['efeitoDoCursor']>)=>void}){
 return <div className="editor-interacoes"><h4>Movimento do cursor</h4><TrilhoVisual grade classe="editor-cartoes-opcoes" rotulo="Movimento do cursor">{([['nenhum','Sem efeito'],['rastro','Rastro'],['elastico','Elástico']] as const).map(([id,nome])=><button type="button" key={id} aria-pressed={valor===id} onClick={()=>aoMudar(id)}><span className="cursor-movimento-amostra" data-efeito={id} aria-hidden="true"><b>↖</b>{id!=='nenhum'&&<><i/><i/><i/></>}</span>{nome}</button>)}</TrilhoVisual><small className="dica">Efeito decorativo para mouse; não altera a posição real do clique. Respeita a preferência de movimento reduzido.</small></div>
}
