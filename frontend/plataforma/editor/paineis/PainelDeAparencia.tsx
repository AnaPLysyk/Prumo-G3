import PontosDeVitrine from '../componentes-do-site/passarela-3d/PontosDeVitrine'
import ImportarVideo from '../componentes-do-site/passarela-3d/ImportarVideo'
import LinhaDoTempoVideo from './LinhaDoTempoVideo'
import {normalizarPassarela,urlModelo3D,normalizarVideoPassarela,urlVideoPassarela,videoLocalValido} from '../../../compartilhado/recursos-3d/passarela-3d'
import {FORMAS_3D,normalizarCena3D,objetoEfetivo3D,type ObjetoCena3D,type ConfigCena3D} from '../../../compartilhado/recursos-3d/cena-3d'
import { useEffect, useState, type ChangeEvent, type CSSProperties, type ReactNode } from 'react'
import TrilhoVisual from './TrilhoVisual'
import BibliotecaDeVariacoes from '../biblioteca/BibliotecaDeVariacoes'
import BibliotecaExterna from '../biblioteca/BibliotecaExterna'
import type {
  AparenciaDoSite,
  Composicao,
  EstiloDoSite,
  TipoDeFundo,
} from '../../../sites-gerados/documento-do-site/modelo-site'
import {
  todosOsComponentes,
  FONTES_DO_SITE,
  PALETAS_SUGERIDAS,
  acompanharFundo,
  avisosDeContraste,
  chaveDeFonte,
  destacaUltimaLinha,
  estiloDaSecaoComAcabamento,
  estruturaDoSite,
  corrigirContraste,
  coresDaPaleta,
  paletaDoSegmento,
  surpreender,
} from '../../../sites-gerados/documento-do-site/modelo-site'
import {
  ALINHAMENTOS_VERTICAIS,
  ALTURAS_DA_SECAO,
  APRESENTACOES_DA_SECAO,
  CONTORNOS_DO_SITE,
  DIRECOES_DE_ROLAGEM,
  DISPOSICOES_DA_SECAO,
  DIVISORES_DE_SECAO,
  ESCALAS_DE_TEXTO,
  ESTILOS_DE_BOTOES,
  ESTRUTURAS_DO_SITE,
  ESTILOS_DE_CARDS,
  HARMONIAS,
  LARGURAS_DA_PAGINA,
  PARES_DE_FONTE,
  VARIANTES_DO_CABECALHO,
  VARIANTES_DO_HERO,
  VARIANTES_DO_RODAPE,
  paletaDeCor,
  type HarmoniaDeCores,
} from '../../../sites-gerados/documento-do-site/opcoes-de-design'
import { TIPOS_COM_FORMATO, ROTULO_COMPONENTE } from '../biblioteca/catalogo-de-componentes'
import { FRAGMENTOS_PADRAO, normalizarFragmentos, type ConfigDeFragmentos } from '../../../compartilhado/recursos-3d/fragmentos-metalicos'
import { importarParticula } from '../ferramentas/importar-particula'
import { FORMAS_DE_PARTICULA,normalizarMistura,type FormaDeParticula } from '../../../compartilhado/recursos-3d/catalogo-de-particulas'
import { marcaComPadraoDaG3, normalizarMarca, MARCA_ESTATICA, type ConfigDaMarca } from '../../../compartilhado/visual/marca-fragmentavel'
import { importarImagem } from '../ferramentas/importar-imagem'
import { CampoDeImagem } from './PainelDeConteudo'
import type { Edicao } from '../EditorDeSite'
import {SeletorDeCursor,ReacaoDasParticulas,SeletorDeEfeitoDoCursor} from './SeletorDeCursor'
import GaleriaDeFormas3D from '../biblioteca/GaleriaDeFormas3D'

type Escopo = 'site' | 'secao' | 'elemento'

const ENTRADAS = [
  { valor: 'nenhuma', rotulo: 'Nenhuma', icone: '○' },
  { valor: 'suave', rotulo: 'Suave', icone: '◌' },
  { valor: 'deslizar', rotulo: 'Deslizar', icone: '⇡' },
  { valor: 'zoom', rotulo: 'Zoom', icone: '⊕' },
  { valor: 'esquerda', rotulo: 'Da esquerda', icone: '→' },
  { valor: 'direita', rotulo: 'Da direita', icone: '←' },
  { valor: 'perspectiva', rotulo: 'Perspectiva 3D', icone: '◇' },
] as const

const EFEITOS = [
  { valor: 'nenhum', rotulo: 'Nenhum', icone: '○' },
  { valor: 'elevar', rotulo: 'Elevar', icone: '↥' },
  { valor: 'ampliar', rotulo: 'Ampliar', icone: '⤢' },
  { valor: 'brilho', rotulo: 'Brilho', icone: '✦' },
] as const

const SOBREPOSICOES = ['#512476', '#2f6b3f', '#111111', '#c8602f', '#2f5aa5', '#b02f77']

interface Ladrilho { valor: TipoDeFundo; rotulo: string; estilo: CSSProperties }

// Miniaturas desenhadas em CSS: a pessoa enxerga o efeito antes de escolher.
const LADRILHOS_DE_FUNDO: Ladrilho[] = [
  { valor: 'solido', rotulo: 'Cor sólida', estilo: { background: '#ece8df' } },
  { valor: 'degrade', rotulo: 'Degradê', estilo: { background: 'linear-gradient(90deg,#4a2a70,#dd9fc0)' } },
  { valor: 'degrade-radial', rotulo: 'Radial', estilo: { background: 'radial-gradient(circle at 30% 30%,#f7d9ff,#5a3a8f)' } },
  { valor: 'imagem', rotulo: 'Fotografia', estilo: { background: 'linear-gradient(160deg,#1f4a2d,#5f9d62 60%,#16301e)' } },
  { valor: 'textura', rotulo: 'Textura', estilo: { background: 'repeating-linear-gradient(45deg,#f1e9dc 0 6px,#e6dccb 6px 7px)' } },
  { valor: 'padrao', rotulo: 'Padrões', estilo: { background: 'conic-gradient(from 45deg,#f6c9d4 0 25%,#fff 0 50%,#b9dfe6 0 75%,#fff 0)', backgroundSize: '18px 18px' } },
  { valor: 'estrelas', rotulo: 'Estrelado', estilo: { background: 'radial-gradient(1px 1px at 20% 30%,#fff 50%,transparent),radial-gradient(1px 1px at 70% 60%,#fff 50%,transparent),#080b1e' } },
  { valor: 'animado', rotulo: 'Animado', estilo: { background: 'linear-gradient(120deg,#ffd447,#ff4fd8,#6d5cff)' } },
  { valor: 'malha', rotulo: 'Malha', estilo: { background: 'repeating-linear-gradient(45deg,#d9d3c7 0 1px,transparent 1px 9px),repeating-linear-gradient(-45deg,#d9d3c7 0 1px,transparent 1px 9px),#f6f2ea' } },
  { valor: 'pontos', rotulo: 'Pontos', estilo: { background: 'radial-gradient(circle,#b9b09c 1.4px,transparent 2px) 0 0/10px 10px,#f6f2ea' } },
  { valor: 'grade', rotulo: 'Grade', estilo: { background: 'linear-gradient(#d4cebf 1px,transparent 1px) 0 0/12px 12px,linear-gradient(90deg,#d4cebf 1px,transparent 1px) 0 0/12px 12px,#f6f2ea' } },
  { valor: 'ondas', rotulo: 'Ondas', estilo: { background: 'repeating-radial-gradient(circle at 50% 130%,transparent 0 7px,#bfd6e0 8px 9px),#eef6f9' } },
  { valor: 'papel', rotulo: 'Papel', estilo: { background: 'linear-gradient(180deg,#f3ecdc,#e9e0cc)' } },
  { valor: 'granulado', rotulo: 'Granulado', estilo: { background: 'repeating-conic-gradient(#8b8576 0 25%,#a49d8b 0 50%) 0 0/3px 3px' } },
  { valor: 'aurora', rotulo: 'Aurora', estilo: { background: 'radial-gradient(60% 60% at 15% 10%,#a78bfa,transparent 70%),radial-gradient(55% 55% at 85% 20%,#34d399,transparent 70%),#0f172a' } },
  { valor: 'fluido', rotulo: 'Fluido imersivo', estilo: { background: 'linear-gradient(100deg,#160711 15%,#410b23 38%,#e09aaa 48%,#790d32 52%,#250918 63%,#160711 78%)' } },
  { valor: 'mesh', rotulo: 'Mesh', estilo: { background: 'radial-gradient(at 20% 15%,#f9a8d4,transparent 55%),radial-gradient(at 85% 10%,#93c5fd,transparent 55%),radial-gradient(at 15% 85%,#fde68a,transparent 55%),#fff' } },
  { valor: 'gif', rotulo: 'GIF', estilo: { background: 'linear-gradient(135deg,#ff8a5c,#ffd166)' } },
  { valor: 'video', rotulo: 'Vídeo', estilo: { background: 'linear-gradient(135deg,#2a3b4f,#7b97b3 60%,#17202b)' } },
]

const COMPOSICOES: ReadonlyArray<{ valor: Composicao; rotulo: string }> = [
  { valor: 'editorial', rotulo: 'Editorial' },
  { valor: 'centralizada', rotulo: 'Centralizada' },
  { valor: 'dividida', rotulo: 'Dividida' },
  { valor: 'panoramica', rotulo: 'Panorâmica' },
  { valor: 'minimalista', rotulo: 'Minimalista' },
  { valor: 'grade', rotulo: 'Grade' },
]

const ICONE_GRUPO: Record<string,string> = {"Identidade visual":"◉","Cores":"◐","Fundo":"▧","Fundo da seção":"▧","Tipografia":"Aa","Layout":"▥","Layout da seção":"▥","Este elemento":"↔","Estilo dos componentes":"▤","Bordas e sombras":"□","Espaçamento":"↔","Camadas e sobreposições":"▱","Partículas e fragmentos":"◇","Movimento":"∿","Responsividade":"▯"}

// Grupos visíveis, separados por finalidade, acessíveis pelo índice.
function Grupo({ titulo, apoio, aberto: _aberto = false, children }: { titulo: string; apoio?: string; aberto?: boolean; children: ReactNode }) {
  return <section className="grupo grupo-aberto"><h3><span className="editor-estilo-icone" aria-hidden="true">{ICONE_GRUPO[titulo]||'·'}</span>{titulo}</h3>{apoio&&<p className="grupo__apoio">{apoio}</p>}<div className="grupo__corpo">{children}</div></section>
}

function Avancado({ children }: { children: ReactNode }) {
  return (
    <details className="avancado">
      <summary>Mais opções</summary>
      <div className="grupo__corpo">{children}</div>
    </details>
  )
}

// Escolha visual com miniatura desenhada em CSS; "Do site" devolve a herança no nível da seção.
// Escolha simples, só com texto: para opções que não têm uma miniatura desenhada (largura, rolagem, altura...).
function Escolha<T extends string>({ titulo, lista, valor, aoMudar, dica }: {
  titulo: string
  lista: ReadonlyArray<{ valor: T; rotulo: string }>
  valor: T
  aoMudar: (valor: T) => void
  dica?: string
}) {
  return (
    <fieldset className="visuais escolha">
      <legend>{titulo}</legend>
      <TrilhoVisual grade rotulo={titulo} classe="aparencia-trilho">
        {lista.map((item) => (
          <div key={item.valor}>
            <button type="button" aria-pressed={valor === item.valor} onClick={() => aoMudar(item.valor)}>{item.rotulo}</button>
          </div>
        ))}
      </TrilhoVisual>
      {dica && <p className="dica">{dica}</p>}
    </fieldset>
  )
}

function Opcoes<T extends string>({ titulo, lista, valor, classe, aoMudar, herdar }: {
  titulo: string
  lista: ReadonlyArray<{ valor: T; rotulo: string }>
  valor: T | undefined
  classe: string
  aoMudar: (valor: T | undefined) => void
  herdar?: boolean
}) {
  return (
    <fieldset className="visuais">
      <legend>{titulo}</legend>
      <TrilhoVisual grade rotulo={titulo} classe="aparencia-trilho">
        {herdar && (
          <div>
            <button type="button" aria-pressed={valor === undefined} onClick={() => aoMudar(undefined)}>
              <i className="mini mini--herdar" aria-hidden="true"><b /></i>Do site
            </button>
          </div>
        )}
        {lista.map((item) => (
          <div key={item.valor}>
            <button type="button" aria-pressed={valor === item.valor} onClick={() => aoMudar(item.valor)}>
              <i className={`mini mini--${classe}-${item.valor}`} aria-hidden="true"><b /><b /><b /></i>{item.rotulo}
            </button>
          </div>
        ))}
      </TrilhoVisual>
    </fieldset>
  )
}

function Cor({ rotulo, valor, aoMudar }: { rotulo: string; valor: string; aoMudar: (valor: string) => void }) {
  return (
    <label className="cor" data-valor={/^#[0-9a-f]{6}$/i.test(valor) ? valor : undefined}>
      <input type="color" value={/^#[0-9a-f]{6}$/i.test(valor) ? valor : '#000000'} onChange={(evento) => aoMudar(evento.target.value)} />
      <span>{rotulo}</span>
    </label>
  )
}

function Deslizante({ rotulo, valor, minimo, maximo, passo = 1, formato, desabilitado, aoMudar }: {
  rotulo: string
  valor: number
  minimo: number
  maximo: number
  passo?: number
  formato?: (valor: number) => string
  desabilitado?: boolean
  aoMudar: (valor: number) => void
}) {
  return (
    <label className="deslizante">
      <span>{rotulo}<output>{formato ? formato(valor) : valor}</output></span>
      <input type="range" aria-label={rotulo} min={minimo} max={maximo} step={passo} value={valor} disabled={desabilitado} onChange={(evento) => aoMudar(Number(evento.target.value))} />
    </label>
  )
}

export default function PainelDeAparencia({ edicao, aoErrar, camada=null }: { edicao: Edicao; aoErrar: (mensagem: string) => void; camada?: "fundo"|"particulas"|null }) {
  const [editarSegundaCamada,setEditarSegundaCamada]=useState(false)
  const { site, secao, componente } = edicao
  const a = site.aparencia
  const estruturaAtual = estruturaDoSite(a, site.paginas.flatMap((pagina) => pagina.secoes))
  const escopo: Escopo = componente ? 'elemento' : secao ? 'secao' : 'site'
  const local: EstiloDoSite | undefined = componente?.estilo ?? (componente ? undefined : secao?.estilo)
  const [enderecoDaMidia, definirEnderecoDaMidia] = useState('')
  const [corBase, definirCorBase] = useState('#3868ec')
  const [harmonia, definirHarmonia] = useState<HarmoniaDeCores>('analogas')
  const [todasAsPaletas, definirTodasAsPaletas] = useState(false)
  useEffect(()=>{if(!edicao.parteFluxo?.startsWith('3d-'))return;const alvo=document.querySelector<HTMLElement>('[data-parte-fluxo="'+edicao.parteFluxo+'"]');alvo?.closest('.editor-composicao')?.querySelector('.composicao-cabecalho')?.scrollIntoView({block:'start',inline:'nearest'});alvo?.focus({preventScroll:true})},[edicao.parteFluxo,componente?.id])
  const selecionada3d=edicao.parteFluxo?.startsWith('3d-')&&(!edicao.parteFluxo.startsWith('3d-objeto-')||Number(edicao.parteFluxo.slice(10))<normalizarCena3D(componente?.cena3d).quantidade)?edicao.parteFluxo:'3d-geometria'
  const parte3d=(id:string)=>({'data-parte-fluxo':id,tabIndex:-1,hidden:selecionada3d!==id,'aria-current':selecionada3d===id?'true' as const:undefined})

  // Ao trocar o fundo (cor, degradê, foto, sobreposição) o texto acompanha se ficar ilegível.
  const CAMPOS_DE_FUNDO: ReadonlyArray<keyof AparenciaDoSite> = ['tipoDeFundo', 'corDeFundo', 'imagemDeFundo', 'inicioDoDegrade', 'fimDoDegrade', 'corSobreposta', 'opacidadeSobreposta']
  function mudarSite<K extends keyof AparenciaDoSite>(campo: K, valor: AparenciaDoSite[K]) {
    edicao.atualizarSite((atual) => {
      const proximo = { ...atual, aparencia: { ...atual.aparencia, [campo]: valor } }
      return CAMPOS_DE_FUNDO.includes(campo) ? acompanharFundo(proximo) : proximo
    })
  }
  // Paleta nova: aplica as cores e, se o fundo escureceu, o texto clareia junto.
  function aplicarCores(cores: Partial<AparenciaDoSite>) {
    edicao.atualizarSite((atual) => acompanharFundo({ ...atual, aparencia: { ...atual.aparencia, ...cores } }))
  }

  // Nos níveis seção e elemento só o estilo local muda; no nível do site muda a identidade inteira.
  function mudarEstilo<K extends keyof EstiloDoSite>(campo: K, valor: EstiloDoSite[K]) {
    if (componente) {
      edicao.atualizarComponente(componente.id, (atual) => ({ ...atual, ...(atual.tipo === 'divisor' ? { exemplo: false } : {}), estilo: { ...atual.estilo, [campo]: valor } }))
    } else if (secao) {
      edicao.atualizarSecao(secao.id, (atual) => ({ ...atual, estilo: { ...atual.estilo, [campo]: valor } }))
    } else {
      mudarSite(campo as keyof AparenciaDoSite, valor as never)
    }
  }

  const acabamentoDaSecao = secao ? estiloDaSecaoComAcabamento(secao) : undefined
  const efetivo = <K extends keyof EstiloDoSite>(campo: K, padrao: NonNullable<EstiloDoSite[K]>): NonNullable<EstiloDoSite[K]> =>
    (local?.[campo] ?? padrao) as NonNullable<EstiloDoSite[K]>

  // Campos de movimento (animação de entrada, efeito ao passar, flutuação, paralaxe...) são opcionais no
  // documento do site; leio e gravo por nome para o painel não depender de quando cada tipo foi declarado.
  const movimentoDoSite = a as unknown as Record<string, unknown>
  const movimentoLocal = (local ?? {}) as Record<string, unknown>
  const valorDeMovimento = (campo: string, padrao: string | number | boolean) =>
    ((escopo === 'site' ? movimentoDoSite : movimentoLocal)[campo] ?? padrao) as string | number | boolean
  function mudarMovimento(campo: string, valor: string | number | boolean | object) {
    if (escopo === 'site') {
      edicao.atualizarSite((atual) => ({ ...atual, aparencia: { ...atual.aparencia, [campo]: valor } }))
    } else if (componente) {
      edicao.atualizarComponente(componente.id, (atual) => ({ ...atual, estilo: { ...atual.estilo, [campo]: valor } }))
    } else if (secao) {
      edicao.atualizarSecao(secao.id, (atual) => ({ ...atual, estilo: { ...atual.estilo, [campo]: valor } }))
    }
  }

  // Partículas e fragmentos: valem para o site inteiro ou para a seção escolhida (não para um elemento).
  const fragmentos = normalizarFragmentos(escopo === 'site' ? a.fragmentos : local?.fragmentos)
  const mudarFragmentos = (alteracao: Partial<ConfigDeFragmentos>) => mudarMovimento('fragmentos', { ...fragmentos, ...alteracao })
  const [buscaParticula,setBuscaParticula]=useState('')
  const [categoriaParticula,setCategoriaParticula]=useState('')
  const mistura=normalizarMistura(fragmentos.formas)
  const misturando=mistura.length>0
  function escolherForma(forma:FormaDeParticula){
    if(!misturando){mudarFragmentos({forma,formas:undefined,ativo:true});return}
    const novas=mistura.includes(forma)?mistura.filter(f=>f!==forma):[...mistura,forma].slice(0,12)
    mudarFragmentos({forma:novas[0]??forma,formas:novas.length?novas:undefined,ativo:true})
  }
  const normal=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  const formas=FORMAS_DE_PARTICULA.filter(f=>(!categoriaParticula||f.categoria===categoriaParticula)&&normal(f.nome+' '+f.categoria).includes(normal(buscaParticula)))
  const formasVisuais = <div className="catalogo-particulas">
    <input type="search" aria-label="Buscar partículas" placeholder="Buscar partículas…" value={buscaParticula} onChange={e=>setBuscaParticula(e.target.value)}/>
    <select aria-label="Categoria de partículas" value={categoriaParticula} onChange={e=>setCategoriaParticula(e.target.value)}><option value="">Todas as categorias</option>{[...new Set(FORMAS_DE_PARTICULA.map(f=>f.categoria))].map(c=><option key={c}>{c}</option>)}</select>
    <label className="marcar"><input type="checkbox" checked={misturando} onChange={e=>mudarFragmentos({formas:e.target.checked?[fragmentos.forma]:undefined,ativo:true})}/> Misturar formas (até 12)</label>
    <small>{formas.length} opções{misturando?' · '+mistura.length+' selecionadas':''}</small>
    <TrilhoVisual grade rotulo="Forma das partículas" classe="inspetor-opcoes">{formas.map(f=><button type="button" key={f.valor} aria-pressed={misturando?mistura.includes(f.valor):fragmentos.forma===f.valor} onClick={()=>escolherForma(f.valor)}><span className="mini-particula" aria-hidden="true">{f.icone}</span><span>{f.nome}</span></button>)}</TrilhoVisual>
    {!formas.length&&<small>Nenhuma partícula encontrada.</small>}
    <button type="button" className="inspetor-reset" onClick={()=>mudarFragmentos({forma:'imagem',formas:misturando?normalizarMistura([...mistura.filter(f=>f!=='imagem').slice(0,11),'imagem']):undefined,ativo:true})}>Importar ou escolher imagem</button>
  </div>
  const distribuicaoVisual = <TrilhoVisual grade rotulo="Distribuição das partículas" classe="inspetor-opcoes">{([{valor:'livre',nome:'Tela toda'},{valor:'bordas',nome:'Laterais'},{valor:'centro',nome:'Centro'}] as const).map(d=><button type="button" key={d.valor} aria-pressed={fragmentos.distribuicao===d.valor} onClick={()=>mudarFragmentos({distribuicao:d.valor,orbita:0})}><span className="mini-distribuicao" data-distribuicao={d.valor} aria-hidden="true">· · ·<br/>· · ·</span><span>{d.nome}</span></button>)}</TrilhoVisual>
  async function importarArquivoDeParticula(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!arquivo) return
    try {
      const endereco = await importarParticula(arquivo)
      mudarFragmentos({ forma: 'imagem', formas:misturando?normalizarMistura([...mistura.filter(f=>f!=='imagem').slice(0,11),'imagem']):undefined, imagem: endereco, ativo: true })
      aoErrar('')
    } catch (falha) {
      aoErrar(falha instanceof Error ? falha.message : 'Não foi possível importar o arquivo.')
    }
  }
  // Partícula própria: a imagem importada é a forma. PNG/WebP/SVG, reduzidos e guardados no próprio site.
  const imagensDoProjeto=Array.from(new Map([
    {nome:'Fundo do site',imagem:a.imagemDeFundo},
    ...site.paginas.flatMap(p=>p.secoes.flatMap(s=>[
      {nome:s.titulo+' · Fundo',imagem:s.estilo?.imagemDeFundo},
      ...todosOsComponentes(s.componentes).flatMap(c=>[
        {nome:c.titulo||ROTULO_COMPONENTE[c.tipo],imagem:c.midia},
        {nome:(c.titulo||ROTULO_COMPONENTE[c.tipo])+' · Fundo',imagem:c.estilo?.imagemDeFundo}
      ])
    ]))
  ].filter((i):i is {nome:string;imagem:string}=>typeof i.imagem==='string'&&/^data:image\/(png|webp|jpeg);base64,/i.test(i.imagem)).map(i=>[i.imagem,i])).values()).slice(0,50)
  async function usarImagemDoProjeto(endereco:string){
    try{
      const blob=await (await fetch(endereco)).blob()
      const imagem=await importarParticula(new File([blob],'particula-do-site',{type:blob.type}))
      mudarFragmentos({forma:'imagem',formas:misturando?normalizarMistura([...mistura.filter(f=>f!=='imagem').slice(0,11),'imagem']):undefined,imagem,ativo:true})
      aoErrar('')
    }catch(falha){aoErrar(falha instanceof Error?falha.message:'Não foi possível reutilizar esta imagem.')}
  }
  const controlesDaParticula = fragmentos.forma !== 'imagem' && !mistura.includes('imagem') ? null : <div className="particula-propria">
    <label className="campo">Imagem da partícula
      <input type="file" accept="image/png,image/webp,image/svg+xml,image/jpeg" aria-label="Importar imagem de partícula" onChange={importarArquivoDeParticula} />
    </label>
    <BibliotecaExterna aoImportar={async f=>{const imagem=await importarParticula(f);mudarFragmentos({forma:'imagem',formas:misturando?normalizarMistura([...mistura.filter(f=>f!=='imagem').slice(0,11),'imagem']):undefined,imagem,ativo:true})}}/>
    {imagensDoProjeto.length>0&&<><h4>Imagens deste site</h4><TrilhoVisual grade rotulo="Imagens deste site para partículas" classe="inspetor-opcoes">{imagensDoProjeto.map((i,n)=><button type="button" key={n} aria-label={'Usar imagem: '+i.nome} onClick={()=>void usarImagemDoProjeto(i.imagem)}><img className="mini-particula" src={i.imagem} alt="" style={{objectFit:'contain'}}/><span>{i.nome}</span></button>)}</TrilhoVisual></>}
    <label className="marcar"><input type="checkbox" checked={fragmentos.recorteImagem===true} onChange={e=>mudarFragmentos({recorteImagem:e.target.checked})}/> Fragmentar imagem em pequenos recortes</label>
    {fragmentos.imagem
      ? <div className="particula-atual">
        <img src={fragmentos.imagem} alt="Partícula em uso" className="particula-amostra" />
        <button type="button" className="inspetor-reset" onClick={() => mudarFragmentos({ forma: 'metal', formas:undefined, imagem: undefined, recorteImagem:false })}>Remover imagem</button>
      </div>
      : <small className="dica">PNG, WebP ou SVG com fundo transparente funciona melhor. JPEG também é aceito. A imagem é reduzida e salva junto do site.</small>}
    <Deslizante rotulo="Rotação" valor={fragmentos.rotacao} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarFragmentos({ rotacao: v })}/>
  </div>

  function mudarFundoDaCamada(alteracao:Partial<EstiloDoSite>){
    if(secao)edicao.atualizarSecao(secao.id,atual=>({...atual,estilo:{...atual.estilo,...alteracao}}))
    else edicao.atualizarSite(atual=>acompanharFundo({...atual,aparencia:{...atual.aparencia,...alteracao} as AparenciaDoSite}))
  }

  async function importarFundo(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!arquivo) return
    try {
      const endereco = await importarImagem(arquivo, 'fundo')
      edicao.atualizarSite((atual) => acompanharFundo({
        ...atual,
        aparencia: {
          ...atual.aparencia,
          imagemDeFundo: endereco,
          tipoDeFundo: arquivo.type === 'image/gif' ? 'gif' : 'imagem',
        },
      }))
      aoErrar('')
    } catch (falha) {
      aoErrar(falha instanceof Error ? falha.message : 'Não foi possível importar o arquivo.')
    }
  }

  const paletaDoSite = paletaDoSegmento(site.tipo, site.segmento)
  const paletas = paletaDoSite
    ? [{ chave: 'segmento', rotulo: 'Sugerida para o seu segmento', clima: '', cores: paletaDoSite }, ...PALETAS_SUGERIDAS]
    : PALETAS_SUGERIDAS
  const fundoComMidia = a.tipoDeFundo === 'imagem' || a.tipoDeFundo === 'gif' || a.tipoDeFundo === 'video'
  const fundoComDegrade = a.tipoDeFundo === 'degrade' || a.tipoDeFundo === 'degrade-radial' || a.tipoDeFundo === 'animado'
  const fundoEmPadrao = ['malha', 'pontos', 'grade', 'ondas', 'papel', 'granulado', 'aurora', 'mesh', 'fluido'].includes(a.tipoDeFundo)
  const midiaImportada = a.imagemDeFundo.startsWith('data:')

  if(camada==='fundo')return <div className="aparencia camada-direta" aria-label="Ajustes do fundo">
    <Grupo titulo={secao?'Fundo da seção':'Fundo do site'}>
      <small>{secao?.titulo||site.nome}</small>
      <TrilhoVisual grade rotulo="Tipo de fundo da camada" classe="inspetor-opcoes">{([{tipo:'solido',nome:'Cor'},{tipo:'degrade',nome:'Degradê'},{tipo:'degrade-radial',nome:'Radial'}] as const).map(f=><button type="button" key={f.tipo} aria-pressed={(secao?local?.tipoDeFundo:a.tipoDeFundo)===f.tipo} onClick={()=>mudarFundoDaCamada({tipoDeFundo:f.tipo})}><span className="mini-fundo" data-tipo={f.tipo}/>{f.nome}</button>)}</TrilhoVisual>
      <div className="cores"><Cor rotulo="Cor do fundo selecionado" valor={efetivo('corDeFundo',a.corDeFundo)} aoMudar={v=>mudarFundoDaCamada({tipoDeFundo:'solido',corDeFundo:v})}/></div>
      <div className="cores cores--amostras">{['#005862','#242425','#ffffff','#080c14','#cbe4df','#60378e'].map(cor=><button key={cor} type="button" className="camada-amostra-cor" style={{background:cor}} aria-label={'Aplicar fundo '+cor} onClick={()=>mudarFundoDaCamada({tipoDeFundo:'solido',corDeFundo:cor})}/>)}</div>
      {(secao?local?.tipoDeFundo:a.tipoDeFundo)?.startsWith('degrade')&&<div className="cores"><Cor rotulo="Início" valor={efetivo('inicioDoDegrade',a.inicioDoDegrade)} aoMudar={v=>mudarFundoDaCamada({inicioDoDegrade:v})}/><Cor rotulo="Fim" valor={efetivo('fimDoDegrade',a.fimDoDegrade)} aoMudar={v=>mudarFundoDaCamada({fimDoDegrade:v})}/></div>}
      <Cor rotulo="Cor da sobreposição" valor={efetivo('corSobreposta',a.corSobreposta)} aoMudar={v=>mudarFundoDaCamada({corSobreposta:v})}/>
      <Deslizante rotulo="Opacidade da sobreposição" valor={Math.round(efetivo('opacidadeSobreposta',a.opacidadeSobreposta)*100)} minimo={0} maximo={100} aoMudar={v=>mudarFundoDaCamada({opacidadeSobreposta:v/100})}/>
      {secao&&<button type="button" className="inspetor-reset" onClick={()=>mudarFundoDaCamada({tipoDeFundo:undefined,corDeFundo:undefined,opacidadeSobreposta:undefined})}>Herdar fundo do site</button>}
    </Grupo></div>
  if(camada==='particulas')return <div className="aparencia camada-direta" aria-label="Ajustes das partículas"><Grupo titulo={secao?'Partículas da seção':'Partículas do site'}>
    <small className="dica">{secao ? 'Editando partículas de: '+secao.titulo : 'Editando partículas globais. As partículas próprias de cada seção são independentes; escolha a seção no seletor acima.'}</small>
    <label className="marcar"><input type="checkbox" checked={fragmentos.ativo} onChange={e=>mudarFragmentos({ativo:e.target.checked})}/> Ativar partículas</label>
    <h4>Forma</h4>{formasVisuais}{controlesDaParticula}<h4>Distribuição</h4>{distribuicaoVisual}
    <Cor rotulo="Cor" valor={fragmentos.cor} aoMudar={v=>mudarFragmentos({cor:v})}/>
    <Deslizante rotulo="Quantidade" valor={fragmentos.quantidade} minimo={10} maximo={200} passo={5} aoMudar={v=>mudarFragmentos({quantidade:v})}/>
    <Deslizante rotulo="Tamanho máximo" valor={fragmentos.tamanhoMaximo} minimo={6} maximo={60} aoMudar={v=>mudarFragmentos({tamanhoMaximo:v})}/>
    <Deslizante rotulo="Transparência" valor={fragmentos.transparencia} minimo={0} maximo={100} aoMudar={v=>mudarFragmentos({transparencia:v})}/>
    <Deslizante rotulo="Velocidade" valor={fragmentos.velocidade} minimo={0} maximo={100} aoMudar={v=>mudarFragmentos({velocidade:v})}/>
    <ReacaoDasParticulas valor={fragmentos.comportamento} aoMudar={v=>mudarFragmentos({comportamento:v})}/>
    {fragmentos.comportamento!=='nenhum'&&<><Deslizante rotulo="Intensidade da força" valor={fragmentos.forca} minimo={0} maximo={100} aoMudar={v=>mudarFragmentos({forca:v})}/><Deslizante rotulo="Raio de interação" valor={fragmentos.raio} minimo={40} maximo={400} passo={10} aoMudar={v=>mudarFragmentos({raio:v})}/></>}

    <label className="marcar"><input type="checkbox" checked={fragmentos.protegerConteudo} onChange={e=>mudarFragmentos({protegerConteudo:e.target.checked})}/> Proteger conteúdo</label>
    <button type="button" className="inspetor-reset" onClick={()=>mudarFragmentos({...FRAGMENTOS_PADRAO,formas:undefined,imagem:undefined,recorteImagem:false,ativo:true})}>Restaurar padrão</button>
    </Grupo></div>
  return (
    <div className="aparencia">

      <div className="escopo" role="group" aria-label="Aplicar em">
        <button type="button" aria-pressed={escopo === 'site'} onClick={() => edicao.selecionar('', '')}>Site inteiro</button>
        <button type="button" aria-pressed={escopo === 'secao'} disabled={!edicao.pagina?.secoes.length} onClick={() => edicao.selecionar(secao?.id ?? edicao.pagina?.secoes[0]?.id ?? '', '')}>Seção</button>
        <button type="button" aria-pressed={escopo === 'elemento'} disabled={!secao?.componentes.length} onClick={() => edicao.selecionar(secao?.id ?? '', componente?.id ?? secao?.componentes[0]?.id ?? '')}>Elemento</button>
      </div>
      <nav className="aparencia-indice" aria-label="Grupos de aparência">{['Cores','Tipografia',escopo==='site'?'Layout':escopo==='secao'?'Layout da seção':'Este elemento','Bordas e sombras','Espaçamento',...(escopo!=='elemento'?['Partículas e fragmentos']:[]),...(escopo==='site'?['Cursor e interação']:[]),'Movimento'].map(t=><button key={t} type="button" onClick={e=>{const raiz=e.currentTarget.closest('.aparencia');Array.from(raiz?.querySelectorAll('.grupo>h3')??[]).find(h=>h.textContent?.endsWith(t))?.scrollIntoView({block:'start',behavior:'auto'})}}>{t}</button>)}</nav>
      <BibliotecaDeVariacoes key={escopo} edicao={edicao} modo="aparencia"/>
      <div className="editor-amostra-atual" aria-label="Estilo atual"><span className="editor-amostra-cores">{[a.corDeFundo,a.corDoTexto,a.corDeDestaque,a.corDoBotao,a.corDoCard].map((cor,i)=><i key={i} style={{background:cor}}/>)}</span><span className="editor-amostra-fonte">Aa</span><small>{secao?.titulo || "Site inteiro"}</small></div>
      <div className="editor-alvo">
        <label className="campo">Seção<select aria-label="Seção para estilizar" value={secao?.id ?? ""} onChange={e => edicao.selecionar(e.target.value, "")}><option value="">Site inteiro</option>{edicao.pagina?.secoes.map(s => <option key={s.id} value={s.id}>{s.titulo || "Sem nome"}</option>)}</select></label>
        {secao && <label className="campo">Elemento<select aria-label="Elemento para estilizar" value={componente?.id ?? ""} onChange={e => edicao.selecionar(secao.id, e.target.value)}><option value="">Seção inteira</option>{todosOsComponentes(secao.componentes).map(c => <option key={c.id} value={c.id}>{c.titulo || ROTULO_COMPONENTE[c.tipo]}</option>)}</select></label>}
      </div>
      {avisosDeContraste(site).length > 0 && (
        <div className="aviso-contraste" role="alert">
          <strong>Texto difícil de ler</strong>
          <ul>
            {avisosDeContraste(site).slice(0, 3).map((aviso) => (
              <li key={`${aviso.alvo}-${aviso.oQue}`}>{aviso.onde}: {aviso.oQue === 'texto' ? 'texto' : 'títulos'} com contraste {aviso.razao.toFixed(1).replace('.', ',')}:1 (mínimo {aviso.minimo.toString().replace('.', ',')}:1)</li>
            ))}
          </ul>
          <button type="button" className="botao-destaque" onClick={() => edicao.atualizarSite((atual) => corrigirContraste(atual))}>Corrigir automaticamente</button>
          <small className="dica">Ajusta a cor do texto e, se houver foto de fundo, escurece ou clareia a sobreposição.</small>
        </div>
      )}

      {escopo === 'site' && (
        <Grupo titulo="Identidade visual" apoio="Paletas prontas, cor base e sugestão automática">
          <div className="duas-colunas">
            <button type="button" className="botao-destaque" onClick={() => aplicarCores(surpreender())}>✦ Surpreenda-me</button>
            <small className="dica">Combina paleta, fontes, hero, cards e botões de forma coerente.</small>
          </div>
          <fieldset className="visuais">
            <legend>Paleta a partir de uma cor</legend>
            <div className="gerador">
              <input type="color" aria-label="Cor base da paleta" value={corBase} onChange={(evento) => definirCorBase(evento.target.value)} />
              <select aria-label="Harmonia" value={harmonia} onChange={(evento) => definirHarmonia(evento.target.value as HarmoniaDeCores)}>
                {HARMONIAS.map((item) => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}
              </select>
              <button type="button" onClick={() => aplicarCores(coresDaPaleta(paletaDeCor(corBase, harmonia)))}>Aplicar</button>
            </div>
          </fieldset>
          <TrilhoVisual grade lista classe="paletas" rotulo="Paletas sugeridas">
            {(todasAsPaletas ? paletas : paletas.slice(0, 8)).map((paleta) => (
              <li key={paleta.chave}>
                <button type="button" title={`Aplicar paleta: ${paleta.rotulo}`} onClick={() => aplicarCores(coresDaPaleta(paleta.cores))}>
                  <span className="paleta__amostras">{paleta.cores.map((cor, posicao) => <i key={`${posicao}-${cor}`} style={{ background: cor }} />)}</span>
                  <span className="paleta__nome">{paleta.rotulo}{paleta.clima ? <small> · {paleta.clima}</small> : null}</span>
                </button>
              </li>
            ))}
          </TrilhoVisual>
          <button type="button" className="botao-simples" aria-expanded={todasAsPaletas} onClick={() => definirTodasAsPaletas(!todasAsPaletas)}>
            {todasAsPaletas ? 'Mostrar menos paletas' : `Ver todas as ${paletas.length} paletas`}
          </button>
        </Grupo>
      )}

      {escopo === 'elemento' && componente && (
        <Grupo titulo="Este elemento" apoio="Alinhamento, tamanho e efeitos do tipo selecionado" aberto>
          <div className="alternar" role="group" aria-label="Alinhamento">
            {([['esquerda', 'Esquerda'], ['centro', 'Centro'], ['direita', 'Direita']] as const).map(([valor, rotulo]) => (
              <button key={valor} type="button" aria-pressed={componente.estilo?.alinhamento === valor} onClick={() => mudarEstilo('alinhamento', componente.estilo?.alinhamento === valor ? undefined : valor)}>{rotulo}</button>
            ))}
          </div>
          <Deslizante rotulo="Tamanho do texto" valor={componente.estilo?.tamanhoDoTexto ?? 100} minimo={50} maximo={250} passo={5} formato={(v) => `${v}%`} aoMudar={(v) => mudarEstilo('tamanhoDoTexto', v)} />
          {componente.tipo==='cena-3d'&&(()=>{
            const c=normalizarCena3D(componente.cena3d)
            const mudar=<K extends keyof ConfigCena3D>(k:K,v:ConfigCena3D[K])=>edicao.atualizarComponente(componente.id,a=>({...a,cena3d:{...c,[k]:v}}))
            const controles=(itens:ReadonlyArray<readonly [Exclude<keyof ConfigCena3D,'forma'|'cor'|'interativo'|'objetos'|'passarela'>,string,number,number,string]>)=>itens.map(([k,n,min,max,unidade])=><Deslizante key={k} rotulo={n} valor={c[k]} minimo={min} maximo={max} formato={v=>String(v)+unidade} aoMudar={v=>mudar(k,v)}/>)
            const escolher=(id:string)=>edicao.selecionarParteFluxo?.(secao?.id??'',componente.id,id)
            const passarela=c.passarela
            return <section className="estudio-3d editor-composicao" aria-label="Estúdio 3D">
              <header className="composicao-cabecalho"><span className="composicao-marca" aria-hidden="true">⬡</span><div><h4>Estúdio 3D</h4><p>Edite a cena ou selecione um objeto individual.</p></div></header>
              <label className="campo">Tipo de cena<select aria-label="Tipo de cena 3D" value={passarela?'passarela':'formas'} onChange={e=>mudar('passarela',e.target.value==='passarela'?normalizarPassarela(undefined):undefined)}><option value="formas">Objetos geométricos</option><option value="passarela">Passarela animada</option></select></label>
              {passarela?<fieldset><legend>Passarela em tempo real</legend>
                <label className="campo">Fonte visual<select aria-label="Fonte visual da passarela" value={passarela.video?'video':'glb'} onChange={e=>mudar('passarela',{...passarela,video:e.target.value==='video'?normalizarVideoPassarela():undefined})}><option value="glb">Modelos 3D</option><option value="video">Modelo humano em video</option></select></label>
                {passarela.video?(()=>{
                  const segunda=editarSegundaCamada&&!!passarela.videoSecundario
                  const v=segunda?passarela.videoSecundario!:passarela.video
                  const alterar=(dados:Partial<typeof v>)=>mudar('passarela',{...passarela,[segunda?'videoSecundario':'video']:normalizarVideoPassarela({...v,...dados})})
                  return <><div className="video-timeline__cabecalho"><label>Modelo ativo <select aria-label="Camada de video" value={segunda?'secundaria':'principal'} onChange={e=>setEditarSegundaCamada(e.target.value==='secundaria')}><option value="principal">Principal</option>{passarela.videoSecundario&&<option value="secundaria">Segundo modelo</option>}</select></label>{passarela.videoSecundario?<button type="button" onClick={()=>{setEditarSegundaCamada(false);mudar('passarela',{...passarela,videoSecundario:undefined})}}>Remover segundo</button>:<button type="button" onClick={()=>{mudar('passarela',{...passarela,videoSecundario:normalizarVideoPassarela({x:25,escala:85,fundoTransparente:true})});setEditarSegundaCamada(true)}}>Adicionar segundo modelo</button>}</div><label className="campo">Video MP4 ou WebM (HTTPS)<input aria-label="Video da passarela" type="url" defaultValue={videoLocalValido(v.url)?'':v.url} key={(segunda?'2':'1')+(videoLocalValido(v.url)?'arquivo':v.url)} onChange={e=>e.target.setCustomValidity('')} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}} onBlur={e=>{const s=e.target.value.trim();if(!s&&videoLocalValido(v.url))return;if(s&&(!s.startsWith('https://')||!urlVideoPassarela(s))){e.target.setCustomValidity('Use um link HTTPS direto para MP4 ou WebM.');e.target.reportValidity();return}alterar({url:s})}}/></label>
                  <ImportarVideo identidade={segunda?'2':'1'} arquivoAtivo={videoLocalValido(v.url)} aoImportar={url=>alterar({url,inicio:0,fim:10})} aoRemover={()=>alterar({url:''})}/>
                  <LinhaDoTempoVideo video={v} aoMudar={alterar}/>
                  <label className="marcar"><input type="checkbox" checked={v.reproduzirUmaVez===true} onChange={e=>alterar({reproduzirUmaVez:e.target.checked})}/> Entrada cinematográfica (uma vez, manter pose final)</label>
                  <label className="marcar"><input type="checkbox" checked={v.composicaoCinematografica===true} onChange={e=>alterar({composicaoCinematografica:e.target.checked,...(e.target.checked?{textoCamada:"atras"}:{})})}/> Composição cinematográfica lateral</label>
                  {v.reproduzirUmaVez&&<><small className="dica">Use Desfile contínuo e um trecho de até 5 segundos para uma entrada sem botão de pausa. A preferência por movimento reduzido mostra a pose final.</small><label className="marcar"><input type="checkbox" checked={v.revelarMarcaNoFim===true} onChange={e=>alterar({revelarMarcaNoFim:e.target.checked})}/> Revelar texto da vitrine no final</label></>}
                  <PontosDeVitrine key={segunda?'2':'1'} pontos={v.pontos??[]} aoMudar={pontos=>alterar({pontos})}/>
                  <small className="dica">Use um video hospedado com permissao CORS e fundo verde, azul ou transparencia WebM. A remocao por cor nao funciona em qualquer fundo.</small>
                  <label className="campo">Inicio do trecho (s)<input aria-label="Inicio do video" type="number" min={0} max={599} step={.1} value={v.inicio} onChange={e=>alterar({inicio:Number(e.target.value),fim:Math.max(v.fim,Number(e.target.value)+.1)})}/></label>
                  <label className="campo">Fim do trecho (s)<input aria-label="Fim do video" type="number" min={v.inicio+.1} max={600} step={.1} value={v.fim} onChange={e=>alterar({fim:Number(e.target.value)})}/></label>
                  <label className="campo">Remover fundo<select aria-label="Remover fundo do video" value={v.recorte} onChange={e=>alterar({recorte:e.target.value as typeof v.recorte})}><option value="nenhum">Original / transparente</option><option value="verde">Chroma key verde</option><option value="azul">Chroma key azul</option><option value="ia">IA - recortar pessoa (experimental)</option></select></label>
                  {v.recorte==='ia'&&<small className="dica">Processamento no navegador. Funciona melhor com pessoa bem visivel; pode perder detalhes finos.</small>}
                  {v.recorte!=='nenhum'&&<><Deslizante rotulo="Intensidade do recorte" valor={v.intensidade??50} minimo={0} maximo={100} formato={n=>n+'%'} aoMudar={intensidade=>alterar({intensidade})}/><Deslizante rotulo="Suavidade das bordas" valor={v.suavidade??50} minimo={0} maximo={100} formato={n=>n+'%'} aoMudar={suavidade=>alterar({suavidade})}/></>}
                  <label className="marcar"><input type="checkbox" checked={v.fundoTransparente===true} onChange={e=>alterar({fundoTransparente:e.target.checked})}/> Usar fundo da seção</label>
                  {!segunda&&<label className="campo">Camada do texto<select aria-label="Camada do texto da vitrine" value={v.textoCamada??'fora'} onChange={e=>alterar({textoCamada:e.target.value as typeof v.textoCamada})}><option value="fora">Abaixo do video</option><option value="frente">Na frente do modelo</option><option value="atras">Atras do modelo</option></select></label>}
                  <Deslizante rotulo="Sombra do modelo" valor={v.sombra??0} minimo={0} maximo={100} formato={n=>n+'%'} aoMudar={sombra=>alterar({sombra})}/>
                  <Deslizante rotulo="Profundidade ao mover o cursor" valor={v.profundidade??0} minimo={0} maximo={100} formato={n=>n+'%'} aoMudar={profundidade=>alterar({profundidade})}/>
                  <label className="campo">Qualidade do video<select aria-label="Qualidade do video" value={v.qualidade??'equilibrada'} onChange={e=>alterar({qualidade:e.target.value as typeof v.qualidade})}><option value="economica">Economica</option><option value="equilibrada">Equilibrada</option><option value="alta">Alta</option></select></label>
                  <label className="campo">Enquadramento<select aria-label="Enquadramento do video" value={v.ajuste??'contain'} onChange={e=>alterar({ajuste:e.target.value as typeof v.ajuste})}><option value="contain">Exibir modelo inteiro</option><option value="cover">Preencher a cena</option></select></label>
                  <label className="marcar"><input type="checkbox" checked={passarela.telaCheia===true} onChange={e=>mudar('passarela',{...passarela,telaCheia:e.target.checked})}/> Ocupar a altura da tela</label>
                  <Deslizante rotulo="Escala do modelo" valor={v.escala} minimo={50} maximo={200} formato={n=>n+'%'} aoMudar={escala=>alterar({escala})}/>
                  <Deslizante rotulo="Posicao horizontal" valor={v.x} minimo={-50} maximo={50} formato={n=>n+'%'} aoMudar={x=>alterar({x})}/>
                  <Deslizante rotulo="Posicao vertical" valor={v.y} minimo={-50} maximo={50} formato={n=>n+'%'} aoMudar={y=>alterar({y})}/></>
                })():<>
                <button type="button" onClick={()=>mudar('passarela',{...passarela,modelos:['/compartilhado/recursos-3d/vestido-editorial.glb','/compartilhado/recursos-3d/alfaiataria-masculina.glb',passarela.modelos[2]??'']})}>Usar acervo de moda 3D</button>
                <small className="dica">Vestido e alfaiataria com caminhada animada (Microsoft Rocketbox, MIT). Modelo infantil permanece demonstrativo até importar um GLB.</small>
                <small className="dica">Três manequins demonstrativos. Substitua cada um por um GLB 2.0 com texturas incorporadas e animação de caminhada (até 12 MB por modelo).</small>
                {['Feminino','Masculino','Infantil'].map((nome,i)=><label className="campo" key={i}>{nome} — modelo GLB
                  <input aria-label={nome+' modelo GLB'} type="text" inputMode="url" defaultValue={passarela.modelos[i]??''} key={passarela.modelos[i]??''} placeholder="https://.../modelo.glb" onChange={e=>e.target.setCustomValidity('')} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}} onBlur={e=>{const valor=e.target.value.trim(),url=urlModelo3D(valor);if(valor&&!url){e.target.setCustomValidity('Use uma URL HTTPS de arquivo .glb.');e.target.reportValidity();return}e.target.setCustomValidity('');if(url===(passarela.modelos[i]??''))return;const modelos=Array.from({length:3},(_,j)=>j===i?url:passarela.modelos[j]??'');mudar('passarela',{...passarela,modelos})}}/>
                </label>)}
                </>}
                <label className="campo">Movimento<select aria-label="Movimento da passarela" value={passarela.movimento} onChange={e=>mudar('passarela',{...passarela,movimento:e.target.value as 'automatico'|'rolagem'})}><option value="automatico">Desfile contínuo</option><option value="rolagem">Câmera e caminhada pela rolagem</option></select></label>
                <Deslizante rotulo="Ritmo do desfile" valor={passarela.velocidade} minimo={20} maximo={160} formato={v=>v+'%'} aoMudar={velocidade=>mudar('passarela',{...passarela,velocidade})}/>
                <Deslizante rotulo="Altura da passarela" valor={passarela.altura} minimo={320} maximo={1000} formato={v=>v+'px'} aoMudar={altura=>mudar('passarela',{...passarela,altura})}/>
                <label className="campo estudio-3d__cor">Fundo da passarela<input type="color" aria-label="Fundo da passarela" value={passarela.fundo} onChange={e=>mudar('passarela',{...passarela,fundo:e.target.value})}/></label>
                <label className="campo estudio-3d__cor">Iluminação da passarela<input type="color" aria-label="Iluminação da passarela" value={passarela.luz} onChange={e=>mudar('passarela',{...passarela,luz:e.target.value})}/></label>
              </fieldset>:<>
              <div className="composicao-secao-titulo">Cena</div>
              <TrilhoVisual grade classe="composicao-opcoes" rotulo="Ajustes da cena 3D">{[['3d-geometria','Geometria','◇','Forma e quantidade'],['3d-material','Material','◐','Cor e superfície'],['3d-camera','Câmera e luz','☼','Visão e iluminação'],['3d-movimento','Movimento','↻','Rotação e interação']].map(([id,n,icone,apoio])=><button type="button" key={id} aria-label={'Editar '+n} aria-pressed={selecionada3d===id} onClick={()=>escolher(id)}><span className="composicao-miniatura" aria-hidden="true">{icone}</span><strong>{n}</strong><small>{apoio}</small></button>)}</TrilhoVisual>
              <div className="composicao-secao-titulo">Objetos <span>{c.quantidade}</span></div>
              <TrilhoVisual grade classe="composicao-objetos" rotulo="Objetos da cena 3D">{Array.from({length:c.quantidade},(_,i)=>{const o=objetoEfetivo3D(c,i),id='3d-objeto-'+i;return <button key={id} type="button" aria-label={'Editar objeto '+(i+1)} aria-pressed={selecionada3d===id} onClick={()=>escolher(id)}><span className="composicao-objeto-forma" style={{color:o.cor}} aria-hidden="true">{({cubo:'⬢',esfera:'●',anel:'◎',octaedro:'◆',cone:'▲',cilindro:'▮',dodecaedro:'⬟'})[o.forma]}</span><strong>{i+1}</strong><small>{o.forma}</small></button>})}</TrilhoVisual>
              <fieldset {...parte3d('3d-geometria')}><legend>1. Geometria</legend>
                <GaleriaDeFormas3D cor={c.cor} valor={c.forma} aoMudar={v=>mudar('forma',v)}/>
                <label className="campo">Forma 3D<select aria-label="Forma 3D" value={c.forma} onChange={e=>mudar('forma',e.target.value as ConfigCena3D['forma'])}>{FORMAS_3D.map(f=><option key={f}>{f}</option>)}</select></label>
                {controles([['quantidade','Quantidade de objetos',1,5,'']])}
              </fieldset>
              <fieldset {...parte3d('3d-material')}><legend>2. Material</legend>
                <label className="campo estudio-3d__cor">Cor do objeto 3D<input aria-label="Cor do objeto 3D" type="color" value={c.cor} onChange={e=>mudar('cor',e.target.value)}/><output>{c.cor.toUpperCase()}</output></label>
                {controles([['metal','Metalização',0,100,'%'],['rugosidade','Rugosidade',0,100,'%']])}
              </fieldset>
              <fieldset {...parte3d('3d-camera')}><legend>3. Iluminação e câmera</legend>
                {controles([['luz','Intensidade da luz',10,100,'%'],['distancia','Distância da câmera',4,12,''],['inclinacao','Inclinação 3D',-180,180,'°'],['giro','Giro 3D',-180,180,'°']])}
              </fieldset>
              <fieldset {...parte3d('3d-movimento')}><legend>4. Movimento e interação</legend>
                {controles([['velocidade','Velocidade 3D',0,100,'%']])}
                <label className="marcar"><input type="checkbox" checked={c.interativo} onChange={e=>mudar('interativo',e.target.checked)}/> Permitir visitante girar objeto</label>
                <small className="dica">A velocidade zero mantém a cena parada. A rotação manual depende da opção acima.</small>
              </fieldset>
              {Array.from({length:c.quantidade},(_,i)=>{
                const o=objetoEfetivo3D(c,i)
                const alterar=<K extends keyof ObjetoCena3D>(k:K,v:ObjetoCena3D[K])=>mudar('objetos',Array.from({length:c.quantidade},(_,j)=>j===i?{...c.objetos?.[j],[k]:v}:c.objetos?.[j]??{}))
                return <fieldset key={i} {...parte3d('3d-objeto-'+i)}><legend>Objeto 3D {i+1}</legend>
                  <label className="campo">Forma individual<select aria-label={'Forma do objeto '+(i+1)} value={o.forma} onChange={e=>alterar('forma',e.target.value as ObjetoCena3D['forma'])}>{FORMAS_3D.map(f=><option key={f}>{f}</option>)}</select></label>
                  <label className="campo estudio-3d__cor">Cor individual<input type="color" aria-label={'Cor do objeto '+(i+1)} value={o.cor} onChange={e=>alterar('cor',e.target.value)}/><output>{o.cor.toUpperCase()}</output></label>
                  {([['metal','Metalização',0,100,1],['rugosidade','Rugosidade',0,100,1],['x','Posição X',-4,4,.1],['y','Posição Y',-4,4,.1],['z','Posição Z',-4,4,.1],['escala','Escala',.2,2,.1],['giro','Giro',-180,180,1]] as const).map(([k,n,min,max,passo])=><Deslizante key={k} rotulo={n+' do objeto '+(i+1)} valor={o[k]} minimo={min} maximo={max} passo={passo} formato={v=>k==='metal'||k==='rugosidade'?Math.round(v)+'%':k==='giro'?Math.round(v)+'°':Number(v.toFixed(2)).toLocaleString('pt-BR')} aoMudar={v=>alterar(k,v)}/>)}
                  <button type="button" onClick={()=>mudar('objetos',Array.from({length:c.quantidade},(_,j)=>j===i?{}:c.objetos?.[j]??{}))}>Restaurar objeto {i+1}</button>
                </fieldset>
              })}
              </>}
              <button className="estudio-3d__restaurar" type="button" onClick={()=>edicao.atualizarComponente(componente.id,a=>({...a,cena3d:normalizarCena3D(undefined)}))}>Restaurar cena 3D</button>
            </section>
          })()}
          {componente.tipo === 'marca-animada' && (() => {
            const marca = normalizarMarca(marcaComPadraoDaG3(componente.marca, secao?.id))
            const mudarMarca = (alteracao: Partial<ConfigDaMarca>) =>
              edicao.atualizarComponente(componente.id, (atual) => ({ ...atual, marca: { ...marcaComPadraoDaG3(atual.marca, secao?.id), ...alteracao } }))
            const presets: {nome:string;icone:string;apoio:string;config:Partial<ConfigDaMarca>}[] = [
              {nome:'Estática',icone:'▣',apoio:'Sem movimento',config:MARCA_ESTATICA},
              {nome:'Formação',icone:'◈',apoio:'Monta ao entrar',config:{efeitoVisual:'fragmentacao',abertura:true,repulsao:false,ruptura:false,rupturaNaRolagem:false}},
              {nome:'Interativa',icone:'⌖',apoio:'Reage ao cursor',config:{efeitoVisual:'fragmentacao',abertura:false,repulsao:true,ruptura:false,rupturaNaRolagem:false,forca:70,raio:125}},
              {nome:'Explosão',icone:'✳',apoio:'Ruptura periódica',config:{efeitoVisual:'fragmentacao',abertura:true,repulsao:false,ruptura:true,rupturaNaRolagem:false}},
              {nome:'Rolagem',icone:'↕',apoio:'Reage ao scroll',config:{efeitoVisual:'fragmentacao',abertura:false,repulsao:false,ruptura:false,rupturaNaRolagem:true}},
              {nome:'Imersiva',icone:'✦',apoio:'Formação e interação',config:{efeitoVisual:'fragmentacao',abertura:true,repulsao:true,ruptura:false,rupturaNaRolagem:true,forca:85,raio:180}},
              {nome:'Flutuação',icone:'↑',apoio:'Movimento suave',config:{efeitoVisual:'flutuacao',abertura:false,repulsao:false,ruptura:false,rupturaNaRolagem:false}},
              {nome:'Pulsação',icone:'◎',apoio:'Expande e contrai',config:{efeitoVisual:'pulsacao',abertura:false,repulsao:false,ruptura:false,rupturaNaRolagem:false}},
              {nome:'Revelação',icone:'▥',apoio:'Revela da esquerda',config:{efeitoVisual:'revelacao',abertura:true,repulsao:false,ruptura:false,rupturaNaRolagem:false}},
            ]
            const trocarMarca = (midia:string) => edicao.atualizarComponente(componente.id, atual=>({...atual,midia,exemplo:false,marca:{...marcaComPadraoDaG3(atual.marca,secao?.id),malha:undefined,malhaLargura:undefined}}))
            const importarMalha=async(arquivo:File|undefined)=>{
              if(!arquivo)return
              try{
                if(arquivo.size>500000)throw new Error('Arquivo muito grande.')
                const dados=JSON.parse(await arquivo.text())
                if(!Array.isArray(dados.malha)||dados.malha.length<6||dados.malha.length>12000||dados.malha.length%6!==0||!dados.malha.every((n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=16000)||typeof dados.malhaLargura!=='number'||!Number.isFinite(dados.malhaLargura)||dados.malhaLargura<100||dados.malhaLargura>8000)throw new Error('Malha inválida. Use triângulos (seis números cada) e largura entre 100 e 8000.')
                mudarMarca({malha:dados.malha,malhaLargura:dados.malhaLargura})
                aoErrar('')
              }catch(e){aoErrar(e instanceof Error?e.message:'Não foi possível importar a malha.')}
            }
            const exportarMalha=()=>{
              if(!marca.malha)return
              const url=URL.createObjectURL(new Blob([JSON.stringify({malha:marca.malha,malhaLargura:marca.malhaLargura})],{type:'application/json'}))
              const link=document.createElement('a');link.href=url;link.download='malha-da-marca.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
            }
            return (
              <section className="editor-composicao" aria-label="Composição da marca animada">
                <header className="composicao-cabecalho"><span className="composicao-marca" aria-hidden="true">◇</span><div><h4>Marca animada</h4><p>Reutilize o efeito em qualquer logotipo.</p></div></header>
                <fieldset className="conteudo-ajuste"><legend>Estilo da animação</legend>
                  <TrilhoVisual grade rotulo="Estilos da marca animada" classe="composicao-opcoes">{presets.map(p=><button key={p.nome} type="button" aria-label={'Efeito '+p.nome} aria-pressed={Object.entries(p.config).every(([k,v])=> (marca[k as keyof ConfigDaMarca]??false)===v)} onClick={()=>mudarMarca(p.config)}><span className="composicao-miniatura" aria-hidden="true">{p.icone}</span><strong>{p.nome}</strong><small>{p.apoio}</small></button>)}</TrilhoVisual>
                  <small className="dica">Escolha um efeito ou combine os controles abaixo. A alteração aparece no próprio site.</small>
                </fieldset>
                <fieldset className="conteudo-ajuste"><legend>Trocar logotipo</legend>
                  <CampoDeImagem perfil="logotipo" rotulo="Imagem da marca" valor={componente.midia} aoMudar={trocarMarca} aoErrar={aoErrar}/>
                  <BibliotecaExterna aoImportar={async arquivo=>trocarMarca(await importarImagem(arquivo,'logotipo'))}/>
                  <Deslizante rotulo="Largura da marca" valor={componente.estilo?.larguraPercentual??72} minimo={10} maximo={100} formato={v=>v+'%'} aoMudar={v=>mudarEstilo('larguraPercentual',v)}/>
                </fieldset>
                {marca.efeitoVisual === 'fragmentacao' && <><fieldset className="conteudo-ajuste"><legend>Fragmentação</legend><p className="dica">{marca.malha?marca.malha.length/6+' triângulos personalizados':'Malha automática a partir da imagem'}</p>
                  <label className="botao-arquivo">Importar malha JSON<input type="file" aria-label="Importar malha da marca" accept=".json,application/json" onChange={e=>{const arquivo=e.target.files?.[0];e.target.value='';void importarMalha(arquivo)}}/></label>
                  {marca.malha&&<><button type="button" onClick={exportarMalha}>Exportar malha</button><button type="button" onClick={()=>mudarMarca({malha:undefined,malhaLargura:undefined})}>Usar malha automática</button></>}
                </fieldset>
                <label className="marcar"><input type="checkbox" checked={marca.abertura} onChange={(evento) => mudarMarca({ abertura: evento.target.checked })} /> Sequência de formação ao entrar na tela</label>
                <label className="marcar"><input type="checkbox" checked={marca.ruptura && !marca.rupturaNaRolagem} onChange={(evento) => mudarMarca({ ruptura: evento.target.checked, rupturaNaRolagem: false })} /> Rompe sozinha, de tempos em tempos</label>
                <label className="marcar"><input type="checkbox" checked={Boolean(marca.rupturaNaRolagem)} onChange={(evento) => mudarMarca({ rupturaNaRolagem: evento.target.checked, ruptura: false })} /> Rompe ao rolar a página e se reconstrói devagar</label>
                <label className="marcar"><input type="checkbox" checked={Boolean(marca.controlesFora)} onChange={(evento) => mudarMarca({ controlesFora: evento.target.checked })} /> Mostrar os botões Reconstruir e Pausar abaixo da imagem, não sobre ela</label>
                <label className="marcar"><input type="checkbox" checked={marca.repulsao} onChange={(evento) => mudarMarca({ repulsao: evento.target.checked })} /> Fragmentos fogem do cursor (só com mouse)</label>
                {marca.repulsao && (
                  <>
                    <Deslizante rotulo="Força da repulsão" valor={marca.forca} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarMarca({ forca: v })} />
                    <Deslizante rotulo="Raio da repulsão" valor={marca.raio} minimo={40} maximo={300} passo={5} formato={(v) => `${v} px`} aoMudar={(v) => mudarMarca({ raio: v })} />
                  </>
                )}</>}
              </section>
            )
          })()}
          {['imagem', 'gif', 'galeria', 'carrossel', 'produto', 'projeto', 'cartao'].includes(componente.tipo) && (
            <div className="duas-colunas">
              <label className="campo">Filtro da imagem
                <select value={componente.estilo?.filtroDaImagem ?? 'nenhum'} onChange={(evento) => mudarEstilo('filtroDaImagem', evento.target.value as EstiloDoSite['filtroDaImagem'])}>
                  <option value="nenhum">Nenhum</option><option value="cinza">Escala de cinza</option><option value="sepia">Sépia</option><option value="desfoque">Desfoque</option>
                </select>
              </label>
              <label className="campo">Proporção
                <select value={componente.estilo?.proporcaoDaImagem ?? 'auto'} onChange={(evento) => mudarEstilo('proporcaoDaImagem', evento.target.value as EstiloDoSite['proporcaoDaImagem'])}>
                  <option value="auto">Original</option><option value="1/1">Quadrada</option><option value="4/3">4:3</option><option value="16/9">16:9</option><option value="3/4">Retrato 3:4</option>
                </select>
              </label>
            </div>
          )}
          {['imagem','gif','galeria','carrossel'].includes(componente.tipo)&&<div className="foto-ajustes" aria-label="Enquadramento da fotografia">
            <h4>Recorte e rotação</h4>
            <label className="campo">Encaixe da imagem<select aria-label="Encaixe da imagem" value={componente.estilo?.ajusteImagem??'cover'} onChange={e=>mudarEstilo('ajusteImagem',e.target.value as 'cover'|'contain')}><option value="cover">Preencher e recortar</option><option value="contain">Mostrar imagem inteira</option></select></label>
            <Deslizante rotulo="Foco horizontal da imagem" valor={componente.estilo?.focoImagemX??50} minimo={0} maximo={100} formato={v=>v+'%'} aoMudar={v=>mudarEstilo('focoImagemX',v)}/>
            <Deslizante rotulo="Foco vertical da imagem" valor={componente.estilo?.focoImagemY??50} minimo={0} maximo={100} formato={v=>v+'%'} aoMudar={v=>mudarEstilo('focoImagemY',v)}/>
            <Deslizante rotulo="Zoom da imagem" valor={componente.estilo?.zoomImagem??100} minimo={100} maximo={300} formato={v=>v+'%'} aoMudar={v=>mudarEstilo('zoomImagem',v)}/>
            <Deslizante rotulo="Rotação da imagem" valor={componente.estilo?.rotacaoImagem??0} minimo={-180} maximo={180} formato={v=>v+'°'} aoMudar={v=>mudarEstilo('rotacaoImagem',v)}/>
            <div className="duas-colunas"><button type="button" onClick={()=>mudarEstilo('rotacaoImagem',((componente.estilo?.rotacaoImagem??0)+90+180)%360-180)}>Girar 90°</button><button type="button" onClick={()=>edicao.atualizarComponente(componente.id,c=>({...c,estilo:{...c.estilo,focoImagemX:50,focoImagemY:50,zoomImagem:100,rotacaoImagem:0,ajusteImagem:'cover',proporcaoDaImagem:'auto'}}))}>Restaurar imagem</button></div>
          </div>}
          {componente.tipo === 'titulo' && (
            <label className="marcar"><input type="checkbox" checked={destacaUltimaLinha(componente)} onChange={(evento) => mudarEstilo('destacarUltimaLinha', evento.target.checked)} /> Destacar a última linha com a cor de destaque (cada linha do título fica separada)</label>
          )}
          {['titulo', 'texto', 'preco', 'icone'].includes(componente.tipo) && (
            <label className="marcar"><input type="checkbox" checked={Boolean(componente.estilo?.textoEmDegrade)} onChange={(evento) => mudarEstilo('textoEmDegrade', evento.target.checked)} /> Gradiente no texto</label>
          )}
        </Grupo>
      )}

      <Grupo titulo="Cores" apoio="Fundo, texto, destaque, botões e bordas">
        <div className="cores">
          <Cor rotulo="Fundo" valor={efetivo('corDeFundo', a.corDeFundo)} aoMudar={(v) => mudarEstilo('corDeFundo', v)} />
          <Cor rotulo="Texto" valor={efetivo('corDoTexto', a.corDoTexto)} aoMudar={(v) => mudarEstilo('corDoTexto', v)} />
          <Cor rotulo="Títulos" valor={efetivo('corDosTitulos', a.corDosTitulos)} aoMudar={(v) => mudarEstilo('corDosTitulos', v)} />
          <Cor rotulo="Destaque" valor={efetivo('corDeDestaque', a.corDeDestaque)} aoMudar={(v) => mudarEstilo('corDeDestaque', v)} />
          <Cor rotulo="Botões" valor={efetivo('corDoBotao', a.corDoBotao)} aoMudar={(v) => mudarEstilo('corDoBotao', v)} />
          <Cor rotulo="Links" valor={efetivo('corDoLink', a.corDoLink)} aoMudar={(v) => mudarEstilo('corDoLink', v)} />
          <Cor rotulo="Bordas" valor={efetivo('corDaBorda', a.corDaBorda)} aoMudar={(v) => mudarEstilo('corDaBorda', v)} />
          <Cor rotulo="Cards" valor={efetivo('corDoCard', a.corDoCard)} aoMudar={(v) => mudarEstilo('corDoCard', v)} />
        </div>
      </Grupo>

      {escopo === 'site' && (
        <Grupo titulo="Fundo" apoio="Cor, degradê, padrões e fotografia">
          <TrilhoVisual grade lista classe="ladrilhos" rotulo="Tipo de fundo">
            {LADRILHOS_DE_FUNDO.map((ladrilho) => (
              <li key={ladrilho.valor}>
                <button type="button" aria-pressed={a.tipoDeFundo === ladrilho.valor} onClick={() => mudarSite('tipoDeFundo', ladrilho.valor)}>
                  <span style={ladrilho.estilo} aria-hidden="true" />
                  {ladrilho.rotulo}
                </button>
              </li>
            ))}
            <li>
              <label className="ladrilho-arquivo">
                <span aria-hidden="true">⇪</span>
                Importar arquivo
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={importarFundo} />
              </label>
            </li>
          </TrilhoVisual>
          {fundoComDegrade && (
            <>
              <div className="cores">
                <Cor rotulo="Início" valor={a.inicioDoDegrade} aoMudar={(v) => mudarSite('inicioDoDegrade', v)} />
                <Cor rotulo="Fim" valor={a.fimDoDegrade} aoMudar={(v) => mudarSite('fimDoDegrade', v)} />
              </div>
              {a.tipoDeFundo === 'degrade' && <Deslizante rotulo="Direção do degradê" valor={a.anguloDoDegrade} minimo={0} maximo={360} passo={15} formato={(v) => `${v}°`} aoMudar={(v) => mudarSite('anguloDoDegrade', v)} />}
            </>
          )}
          {fundoEmPadrao && (
            <>
              <div className="cores"><Cor rotulo={a.tipoDeFundo === 'fluido' ? 'Cor do líquido' : 'Cor do desenho'} valor={a.corDoPadrao ?? a.corDeDestaque} aoMudar={(v) => mudarSite('corDoPadrao', v)} /></div>
              <Deslizante rotulo={a.tipoDeFundo === 'fluido' ? 'Espessura do fluxo' : 'Escala do padrão'} valor={a.escalaDoFundo ?? 100} minimo={40} maximo={300} passo={10} formato={(v) => `${v}%`} aoMudar={(v) => mudarSite('escalaDoFundo', v)} />
            </>
          )}
          {fundoComMidia && (
            <>
              {midiaImportada
                ? <div className="campo__linha"><img className="campo__miniatura" src={a.imagemDeFundo} alt="" /><small>Arquivo importado</small><button type="button" onClick={() => mudarSite('imagemDeFundo', '')}>Remover</button></div>
                : <div className="campo__linha">
                  <input type="url" aria-label="Endereço da mídia de fundo" placeholder={a.tipoDeFundo === 'video' ? 'https://… .mp4 ou .webm' : 'https://… ou importe um arquivo'} value={a.imagemDeFundo || enderecoDaMidia} onChange={(evento) => { definirEnderecoDaMidia(evento.target.value); mudarSite('imagemDeFundo', evento.target.value) }} />
                </div>}
              <div className="duas-colunas">
                <label className="campo">Posição
                  <select value={a.posicaoDoFundo} onChange={(evento) => mudarSite('posicaoDoFundo', evento.target.value as AparenciaDoSite['posicaoDoFundo'])}>
                    <option value="centro">Centro</option><option value="topo">Topo</option><option value="base">Base</option>
                  </select>
                </label>
                <label className="campo">Enquadramento
                  <select value={a.ajusteDoFundo} onChange={(evento) => mudarSite('ajusteDoFundo', evento.target.value as AparenciaDoSite['ajusteDoFundo'])}>
                    <option value="cobrir">Preencher</option><option value="conter">Mostrar inteira</option>
                  </select>
                </label>
              </div>
            </>
          )}
          <div className="sobreposicao">
            <span className="sobreposicao__titulo">Cor da sobreposição <output>{a.corSobreposta.toUpperCase()}</output></span>
            <div className="amostras" role="group" aria-label="Cores de sobreposição">
              {SOBREPOSICOES.map((cor) => (
                <button key={cor} type="button" aria-label={`Sobrepor ${cor}`} aria-pressed={a.corSobreposta.toLowerCase() === cor} style={{ background: cor }} onClick={() => mudarSite('corSobreposta', cor)} />
              ))}
              <input type="color" aria-label="Outra cor de sobreposição" value={a.corSobreposta} onChange={(evento) => mudarSite('corSobreposta', evento.target.value)} />
            </div>
            <Deslizante rotulo="Opacidade" valor={Math.round(a.opacidadeSobreposta * 100)} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarSite('opacidadeSobreposta', v / 100)} />
            <div className="alternar" role="group" aria-label="Tipo de sobreposição">
              <button type="button" aria-pressed={a.sobreposicao === 'uniforme'} onClick={() => mudarSite('sobreposicao', 'uniforme')}>Cor uniforme</button>
              <button type="button" aria-pressed={a.sobreposicao === 'degrade'} onClick={() => mudarSite('sobreposicao', 'degrade')}>Degradê</button>
            </div>
            {a.sobreposicao === 'degrade' && (
              <div className="cores">
                <Cor rotulo="Cor final" valor={a.corFinalDaSobreposicao} aoMudar={(v) => mudarSite('corFinalDaSobreposicao', v)} />
                <Deslizante rotulo="Direção" valor={a.anguloDoDegrade} minimo={0} maximo={360} passo={15} formato={(v) => `${v}°`} aoMudar={(v) => mudarSite('anguloDoDegrade', v)} />
              </div>
            )}
          </div>
        </Grupo>
      )}

      <Grupo titulo="Tipografia" apoio="Pares de fonte, tamanho, peso e caixa">
        {escopo === 'site' && (
          <fieldset className="visuais">
            <legend>Pares de fonte prontos</legend>
            <TrilhoVisual grade lista rotulo="Pares de fonte prontos" classe="pares">
              {PARES_DE_FONTE.map((par) => (
                <li key={par.chave}>
                  <button type="button" aria-pressed={chaveDeFonte(a.fonteDosTitulos) === par.titulos && chaveDeFonte(a.fonte) === par.texto} onClick={() => edicao.atualizarSite((atual) => ({ ...atual, aparencia: { ...atual.aparencia, fonteDosTitulos: par.titulos, fonte: par.texto } }))}>
                    <span className="par__aa" aria-hidden="true" style={{ fontFamily: FONTES_DO_SITE.find((f) => f.chave === par.titulos)?.css }}>Aa</span>
                    <span className="par__nome">{par.rotulo}</span>
                  </button>
                </li>
              ))}
            </TrilhoVisual>
          </fieldset>
        )}
        <label className="campo">{escopo === 'site' ? 'Fonte dos textos' : 'Fonte'}
          <select value={chaveDeFonte(efetivo('fonte', a.fonte))} onChange={(evento) => mudarEstilo('fonte', evento.target.value)}>
            {FONTES_DO_SITE.map((fonte) => <option key={fonte.chave} value={fonte.chave}>{fonte.rotulo}</option>)}
          </select>
        </label>
        {escopo === 'site' && (
          <>
            <label className="campo">Fonte dos títulos
              <select value={chaveDeFonte(a.fonteDosTitulos)} onChange={(evento) => mudarSite('fonteDosTitulos', evento.target.value)}>
                {FONTES_DO_SITE.map((fonte) => <option key={fonte.chave} value={fonte.chave}>{fonte.rotulo}</option>)}
              </select>
            </label>
            <div className="alternar" role="group" aria-label="Tamanho do texto">
              {ESCALAS_DE_TEXTO.map((item) => (
                <button key={item.valor} type="button" aria-pressed={(a.escalaDeTexto ?? 'media') === item.valor} onClick={() => mudarSite('escalaDeTexto', item.valor)}>{item.rotulo}</button>
              ))}
            </div>
            <Avancado>
              <div className="duas-colunas">
                <label className="campo">Peso dos títulos
                  <select value={a.pesoDosTitulos ?? 700} onChange={(evento) => mudarSite('pesoDosTitulos', Number(evento.target.value))}>
                    {[300, 400, 500, 600, 700, 800, 900].map((peso) => <option key={peso} value={peso}>{peso}</option>)}
                  </select>
                </label>
                <label className="campo">Peso do texto
                  <select value={a.pesoDoTexto ?? 400} onChange={(evento) => mudarSite('pesoDoTexto', Number(evento.target.value))}>
                    {[300, 400, 500, 600, 700].map((peso) => <option key={peso} value={peso}>{peso}</option>)}
                  </select>
                </label>
              </div>
              <Deslizante rotulo="Espaço entre letras dos títulos" valor={a.espacoEntreLetras ?? -2} minimo={-5} maximo={15} formato={(v) => `${v / 100} em`} aoMudar={(v) => mudarSite('espacoEntreLetras', v)} />
              <Deslizante rotulo="Altura da linha" valor={a.alturaDaLinha ?? 160} minimo={110} maximo={220} passo={5} formato={(v) => `${(v / 100).toFixed(2)}`} aoMudar={(v) => mudarSite('alturaDaLinha', v)} />
              <div className="duas-colunas">
                <label className="marcar"><input type="checkbox" checked={a.caixaDosTitulos === 'maiusculas'} onChange={(evento) => mudarSite('caixaDosTitulos', evento.target.checked ? 'maiusculas' : 'normal')} /> Títulos em maiúsculas</label>
                <label className="marcar"><input type="checkbox" checked={a.caixaDoTexto === 'maiusculas'} onChange={(evento) => mudarSite('caixaDoTexto', evento.target.checked ? 'maiusculas' : 'normal')} /> Texto em maiúsculas</label>
              </div>
            </Avancado>
          </>
        )}
      </Grupo>

      {escopo === 'site' && (
        <Grupo titulo="Layout">
          <ul className="composicoes" aria-label="Composição da página">
            {COMPOSICOES.map((item) => (
              <li key={item.valor}>
                <button type="button" aria-pressed={a.composicao === item.valor} onClick={() => mudarSite('composicao', item.valor)}>
                  <i className={`composicao composicao--${item.valor}`} aria-hidden="true"><b /><b /><b /></i>
                  {item.rotulo}
                </button>
              </li>
            ))}
          </ul>
          <Escolha titulo="Largura da página" lista={LARGURAS_DA_PAGINA} valor={a.larguraDaPagina ?? 'contida'} aoMudar={(v) => mudarSite('larguraDaPagina', v)} dica="Tela cheia leva fundos e cabeçalho até as bordas; o conteúdo respeita a largura abaixo." />
          <Escolha titulo="Rolagem da página" lista={DIRECOES_DE_ROLAGEM} valor={a.direcaoDeRolagem ?? 'vertical'} aoMudar={(v) => mudarSite('direcaoDeRolagem', v)} dica="Para o lado: cada seção vira uma página da largura da tela (roda do mouse, setas e toque passam de uma para a outra)." />
          <Escolha titulo="Linhas e bordas" lista={CONTORNOS_DO_SITE} valor={a.contornos ?? 'padrao'} aoMudar={(v) => mudarSite('contornos', v)} />
          <label className="marcar"><input type="checkbox" checked={Boolean(a.fundoUniforme)} onChange={(evento) => mudarSite('fundoUniforme', evento.target.checked)} /> Fundo único (sem faixa alternada entre seções)</label>
          <label className="marcar"><input type="checkbox" checked={Boolean(a.titulosEmItalico)} onChange={(evento) => mudarSite('titulosEmItalico', evento.target.checked)} /> Títulos em itálico</label>
          <Deslizante rotulo="Largura do conteúdo" valor={a.larguraMaxima} minimo={640} maximo={2000} passo={40} formato={(v) => `${v}px`} aoMudar={(v) => mudarSite('larguraMaxima', v)} />
          <Opcoes titulo="Hero (abertura)" lista={VARIANTES_DO_HERO} valor={a.varianteDoHero} classe="hero" aoMudar={(v) => mudarSite('varianteDoHero', v)} />
          <Opcoes titulo="Cabeçalho" lista={VARIANTES_DO_CABECALHO} valor={a.varianteDoCabecalho} classe="cab" aoMudar={(v) => mudarSite('varianteDoCabecalho', v)} />
          <Opcoes titulo="Divisor entre seções" lista={DIVISORES_DE_SECAO} valor={a.divisorDeSecao} classe="div" aoMudar={(v) => mudarSite('divisorDeSecao', v)} />
          <Opcoes titulo="Rodapé" lista={VARIANTES_DO_RODAPE} valor={a.varianteDoRodape} classe="rod" aoMudar={(v) => mudarSite('varianteDoRodape', v)} />
          <Escolha titulo="Estrutura do cabeçalho e do rodapé" lista={ESTRUTURAS_DO_SITE} valor={estruturaAtual} aoMudar={(v) => mudarSite('estruturaDoSite', v)} dica={ESTRUTURAS_DO_SITE.find((item) => item.valor === estruturaAtual)?.dica} />
        </Grupo>
      )}
      {escopo === 'secao' && secao && (() => {
        const e = secao.estilo ?? {}
        const tipo = e.tipoDeFundo
        // Fundo próprio da seção: foto, cor ou degradê só aqui; "Do site" volta a herdar.
        const mudarFundo = (parcial: Partial<EstiloDoSite>) => edicao.atualizarSite((atual) => acompanharFundo({
          ...atual,
          paginas: atual.paginas.map((pagina) => ({
            ...pagina,
            secoes: pagina.secoes.map((item) => item.id !== secao.id ? item : { ...item, estilo: { ...item.estilo, ...parcial } }),
          })),
        }))
        const herdar = () => mudarFundo({ tipoDeFundo: undefined, imagemDeFundo: undefined, inicioDoDegrade: undefined, fimDoDegrade: undefined, corSobreposta: undefined, opacidadeSobreposta: undefined, posicaoDoFundo: undefined, ajusteDoFundo: undefined })
        const opcoes = LADRILHOS_DE_FUNDO.filter((ladrilho) => ['solido', 'degrade', 'degrade-radial', 'imagem', 'video', 'malha', 'pontos', 'aurora', 'mesh', 'fluido'].includes(ladrilho.valor))
        async function importarFundoDaSecao(evento: ChangeEvent<HTMLInputElement>) {
          const arquivo = evento.target.files?.[0]
          evento.target.value = ''
          if (!arquivo) return
          try {
            mudarFundo({ tipoDeFundo: arquivo.type === 'image/gif' ? 'gif' : 'imagem', imagemDeFundo: await importarImagem(arquivo, 'fundo') })
            aoErrar('')
          } catch (falha) {
            aoErrar(falha instanceof Error ? falha.message : 'Não foi possível importar o arquivo.')
          }
        }
        return (
          <Grupo titulo="Fundo da seção" apoio="Foto, cor ou degradê só nesta seção" aberto>
            <TrilhoVisual grade lista classe="ladrilhos" rotulo="Fundo da seção">
              <li>
                <button type="button" aria-pressed={!tipo} onClick={herdar}><span className="ladrilho-herdar" aria-hidden="true">↺</span>Do site</button>
              </li>
              {opcoes.map((ladrilho) => (
                <li key={ladrilho.valor}>
                  <button type="button" aria-pressed={tipo === ladrilho.valor} onClick={() => mudarFundo({ tipoDeFundo: ladrilho.valor })}>
                    <span style={ladrilho.estilo} aria-hidden="true" />{ladrilho.rotulo}
                  </button>
                </li>
              ))}
              <li>
                <label className="ladrilho-arquivo">
                  <span aria-hidden="true">⇪</span>Importar foto
                  <input type="file" aria-label="Importar foto de fundo da seção" accept="image/png,image/jpeg,image/webp,image/gif" onChange={importarFundoDaSecao} />
                </label>
              </li>
            </TrilhoVisual>
            {tipo === 'solido' && <div className="cores"><Cor rotulo="Cor do fundo" valor={e.corDeFundo ?? a.corDeFundo} aoMudar={(v) => mudarFundo({ corDeFundo: v })} /></div>}
            {(tipo === 'degrade' || tipo === 'degrade-radial') && (
              <div className="cores">
                <Cor rotulo="Início" valor={e.inicioDoDegrade ?? a.inicioDoDegrade} aoMudar={(v) => mudarFundo({ inicioDoDegrade: v })} />
                <Cor rotulo="Fim" valor={e.fimDoDegrade ?? a.fimDoDegrade} aoMudar={(v) => mudarFundo({ fimDoDegrade: v })} />
              </div>
            )}
            {tipo === 'video' && <label className="campo">Vídeo de fundo da seção (MP4 ou WebM)<input type="url" aria-label="Endereço do vídeo de fundo da seção" value={e.imagemDeFundo??''} onChange={evento=>mudarFundo({imagemDeFundo:evento.target.value})}/><small>Reprodução silenciosa; movimento reduzido respeitado.</small></label>}
            {tipo === 'imagem' && (
              <>
                <input type="url" aria-label="Endereço da foto de fundo da seção" placeholder="https://… ou importe uma foto" value={(e.imagemDeFundo ?? '').startsWith('data:') ? '' : (e.imagemDeFundo ?? '')} onChange={(evento) => mudarFundo({ imagemDeFundo: evento.target.value })} />
                {(e.imagemDeFundo ?? '').startsWith('data:') && <p className="dica">Foto importada.</p>}
              </>
            )}
            {tipo && (
              <div className="sobreposicao">
                <span className="sobreposicao__titulo">Camada de cor por cima <output>{(e.corSobreposta ?? '#000000').toUpperCase()}</output></span>
                <div className="amostras" role="group" aria-label="Cores de sobreposição da seção">
                  {SOBREPOSICOES.map((cor) => (
                    <button key={cor} type="button" aria-label={`Sobrepor na seção ${cor}`} aria-pressed={(e.corSobreposta ?? '#000000').toLowerCase() === cor} style={{ background: cor }} onClick={() => mudarFundo({ corSobreposta: cor })} />
                  ))}
                  <input type="color" aria-label="Outra cor de sobreposição da seção" value={e.corSobreposta ?? '#000000'} onChange={(evento) => mudarFundo({ corSobreposta: evento.target.value })} />
                </div>
                <Deslizante rotulo="Intensidade da camada" valor={Math.round((e.opacidadeSobreposta ?? 0) * 100)} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarFundo({ opacidadeSobreposta: v / 100 })} />
              </div>
            )}
          </Grupo>
        )
      })()}

      {escopo === 'secao' && (
        <Grupo titulo="Layout da seção" apoio="Sobrescreve o site só nesta seção" aberto>
          {secao?.componentes[0]?.tipo === 'titulo' && <Opcoes titulo="Hero desta seção" herdar lista={VARIANTES_DO_HERO} valor={secao.estilo?.varianteDoHero} classe="hero" aoMudar={(v) => mudarEstilo('varianteDoHero', v)} />}
          <Opcoes titulo="Divisor abaixo da seção" herdar lista={DIVISORES_DE_SECAO} valor={secao?.estilo?.divisorDeSecao} classe="div" aoMudar={(v) => mudarEstilo('divisorDeSecao', v)} />
          <Escolha titulo="Altura da seção" lista={ALTURAS_DA_SECAO} valor={secao?.estilo?.alturaDaSecao ?? 'auto'} aoMudar={(v) => mudarEstilo('alturaDaSecao', v)} />
          <Escolha titulo="Alinhamento vertical" lista={ALINHAMENTOS_VERTICAIS} valor={secao?.estilo?.alinhamentoVertical ?? 'centro'} aoMudar={(v) => mudarEstilo('alinhamentoVertical', v)} />
          <Escolha titulo="Disposição dos elementos" lista={DISPOSICOES_DA_SECAO} valor={secao?.estilo?.disposicao ?? 'empilhado'} aoMudar={(v) => mudarEstilo('disposicao', v)} dica="Título ao lado põe o nome da seção como rótulo; vitrine alterna imagem e texto nos produtos." />
          <Opcoes titulo="Acabamento da seção" lista={APRESENTACOES_DA_SECAO} valor={acabamentoDaSecao?.apresentacao ?? 'comum'} classe="secao" aoMudar={(v) => mudarEstilo('apresentacao', v)} />
          <div className="duas-colunas">
            <label className="campo">Altura mínima (computador, px)
              <input type="number" min={0} max={4000} step={10} placeholder="Automática" value={acabamentoDaSecao?.alturaMinima || ''} onChange={(evento) => mudarEstilo('alturaMinima', Number(evento.target.value) || 0)} />
            </label>
            <label className="campo">Altura mínima (celular, px)
              <input type="number" min={0} max={4000} step={10} placeholder="Automática" value={acabamentoDaSecao?.alturaMinimaNoCelular || ''} onChange={(evento) => mudarEstilo('alturaMinimaNoCelular', Number(evento.target.value) || 0)} />
            </label>
          </div>
          <label className="marcar"><input type="checkbox" checked={secao?.noMenu !== false} onChange={(evento) => secao && edicao.atualizarSecao(secao.id, (atual) => ({ ...atual, noMenu: evento.target.checked }))} />Mostrar no menu do cabeçalho</label>
        </Grupo>
      )}

      {escopo !== 'elemento' && (
        <Grupo titulo="Estilo dos componentes" apoio="Cards e botões">
          <Opcoes titulo="Cards" herdar={escopo === 'secao'} lista={ESTILOS_DE_CARDS} valor={escopo === 'secao' ? secao?.estilo?.estiloDosCards : a.estiloDosCards} classe="card" aoMudar={(v) => mudarEstilo('estiloDosCards', v)} />
          <Opcoes titulo="Botões" herdar={escopo === 'secao'} lista={ESTILOS_DE_BOTOES} valor={escopo === 'secao' ? secao?.estilo?.estiloDosBotoes : a.estiloDosBotoes} classe="bot" aoMudar={(v) => mudarEstilo('estiloDosBotoes', v)} />
        </Grupo>
      )}

      <Grupo titulo="Bordas e sombras">
        <Deslizante rotulo="Arredondamento" valor={efetivo('raioDaBorda', a.raioDaBorda)} minimo={0} maximo={40} formato={(v) => `${v}px`} aoMudar={(v) => mudarEstilo('raioDaBorda', v)} />
        <label className="campo">Sombra
          <select value={efetivo('sombra', a.sombra)} onChange={(evento) => mudarEstilo('sombra', evento.target.value as EstiloDoSite['sombra'])}>
            <option value="nenhuma">Sem sombra</option><option value="suave">Suave</option><option value="forte">Marcada</option>
          </select>
        </label>
      </Grupo>

      <Grupo titulo="Espaçamento">
        <Deslizante rotulo={escopo === 'site' ? 'Entre seções' : 'Espaço interno'} valor={efetivo('espacamento', a.espacamento)} minimo={0} maximo={120} passo={4} formato={(v) => `${v}px`} aoMudar={(v) => mudarEstilo('espacamento', v)} />
      </Grupo>

      {escopo !== 'site' && (
        <Grupo titulo="Camadas e sobreposições">
          <Deslizante rotulo="Opacidade" valor={Math.round(efetivo('opacidade', 1) * 100)} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarEstilo('opacidade', v / 100)} />
          <Deslizante rotulo="Ordem da camada" valor={efetivo('camada', 0)} minimo={0} maximo={20} aoMudar={(v) => mudarEstilo('camada', v)} />
        </Grupo>
      )}

      {escopo !== 'elemento' && (
        <Grupo titulo="Partículas e fragmentos">{formasVisuais}{controlesDaParticula}{distribuicaoVisual}
          <p className="dica">Formas, símbolos e imagens que flutuam no fundo. Combine partículas, ajuste a reação ao cursor e proteja o conteúdo.</p>
          <label className="marcar"><input type="checkbox" checked={fragmentos.ativo} onChange={(evento) => mudarFragmentos({ ativo: evento.target.checked })} /> Ativar partículas e fragmentos</label>
          {fragmentos.ativo && (
            <>
              <div className="cores"><Cor rotulo="Cor do material" valor={fragmentos.cor} aoMudar={(v) => mudarFragmentos({ cor: v })} /></div>
              <Deslizante rotulo="Quantidade" valor={fragmentos.quantidade} minimo={10} maximo={200} passo={5} aoMudar={(v) => mudarFragmentos({ quantidade: v })} />
              <Deslizante rotulo="Tamanho mínimo" valor={fragmentos.tamanhoMinimo} minimo={2} maximo={30} formato={(v) => `${v} px`} aoMudar={(v) => mudarFragmentos({ tamanhoMinimo: v })} />
              <Deslizante rotulo="Tamanho máximo" valor={fragmentos.tamanhoMaximo} minimo={6} maximo={60} formato={(v) => `${v} px`} aoMudar={(v) => mudarFragmentos({ tamanhoMaximo: v })} />
              <Deslizante rotulo="Intensidade metálica" valor={fragmentos.intensidadeMetalica} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarFragmentos({ intensidadeMetalica: v })} />
              <Deslizante rotulo="Profundidade" valor={fragmentos.profundidade} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarFragmentos({ profundidade: v })} />
              <Deslizante rotulo="Transparência" valor={fragmentos.transparencia} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarFragmentos({ transparencia: v })} />
              <Deslizante rotulo="Velocidade" valor={fragmentos.velocidade} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarFragmentos({ velocidade: v })} />
              <ReacaoDasParticulas valor={fragmentos.comportamento} aoMudar={v=>mudarFragmentos({comportamento:v})}/>
              {fragmentos.comportamento !== 'nenhum' && (
                <>
                  <Deslizante rotulo="Intensidade da força" valor={fragmentos.forca} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarFragmentos({ forca: v })} />
                  <Deslizante rotulo="Raio de interação" valor={fragmentos.raio} minimo={40} maximo={400} passo={10} formato={(v) => `${v} px`} aoMudar={(v) => mudarFragmentos({ raio: v })} />
                </>
              )}
              <Deslizante rotulo="Órbita em volta da marca" valor={fragmentos.orbita} minimo={0} maximo={100} formato={(v) => `${v} fragmentos`} aoMudar={(v) => mudarFragmentos({ orbita: v })} />
              <label className="marcar"><input type="checkbox" checked={fragmentos.protegerConteudo} onChange={(evento) => mudarFragmentos({ protegerConteudo: evento.target.checked })} /> Proteger textos e imagens</label>
              <button type="button" className="secundario" onClick={() => mudarMovimento('fragmentos', { ...FRAGMENTOS_PADRAO, formas:undefined, imagem:undefined, recorteImagem:false, ativo: true })}>Restaurar padrão</button>
            </>
          )}
        </Grupo>
      )}

      {escopo==='site'&&<Grupo titulo="Cursor e interação" apoio="Escolha o ponteiro do visitante. Ajuste a reação do fundo no grupo de partículas."><SeletorDeCursor valor={a.cursorDoSite??'padrao'} aoMudar={v=>mudarSite('cursorDoSite',v)}/><SeletorDeEfeitoDoCursor valor={a.efeitoDoCursor??'nenhum'} aoMudar={v=>mudarSite('efeitoDoCursor',v)}/></Grupo>}
      <Grupo titulo="Movimento">
        <fieldset className="opcoes">
          <legend>Animação de entrada</legend>
          {ENTRADAS.map((item) => (
            <button key={item.valor} type="button" aria-pressed={valorDeMovimento('animacaoDeEntrada', 'nenhuma') === item.valor} onClick={() => mudarMovimento('animacaoDeEntrada', item.valor)}>
              <span className="movimento-amostra" data-entrada={item.valor} aria-hidden="true"><i/><b>{item.icone}</b></span>{item.rotulo}
            </button>
          ))}
        </fieldset>
        <fieldset className="opcoes">
          <legend>Ao passar o mouse</legend>
          {EFEITOS.map((item) => (
            <button key={item.valor} type="button" aria-pressed={valorDeMovimento('efeitoAoPassar', 'nenhum') === item.valor} onClick={() => mudarMovimento('efeitoAoPassar', item.valor)}>
              <span className="movimento-amostra" data-hover={item.valor} aria-hidden="true"><i/><b>{item.icone}</b></span>{item.rotulo}
            </button>
          ))}
        </fieldset>
        {escopo === 'site' && (
          <>
            <Deslizante rotulo="Duração da animação" valor={Number(valorDeMovimento('duracaoDaAnimacao', 600))} minimo={200} maximo={1500} passo={50} formato={(v) => `${v} ms`} aoMudar={(v) => mudarMovimento('duracaoDaAnimacao', v)} />
            <Deslizante rotulo="Intensidade do movimento" valor={Number(valorDeMovimento('intensidadeDoMovimento', 50))} minimo={0} maximo={100} formato={(v) => `${v}%`} aoMudar={(v) => mudarMovimento('intensidadeDoMovimento', v)} />
            <label className="marcar"><input type="checkbox" checked={Boolean(valorDeMovimento('flutuacao', false))} onChange={(evento) => mudarMovimento('flutuacao', evento.target.checked)} /> Elementos flutuando suavemente</label>
            <label className="marcar"><input type="checkbox" checked={Boolean(valorDeMovimento('paralaxe', false))} onChange={(evento) => mudarMovimento('paralaxe', evento.target.checked)} /> Efeito de paralaxe no fundo</label>
            <label className="campo">Animações do site
              <select value={a.movimento} onChange={(evento) => mudarSite('movimento', evento.target.value as AparenciaDoSite['movimento'])}>
                <option value="suave">Ligadas</option><option value="nenhum">Desligadas</option>
              </select>
            </label>
          </>
        )}
        <p className="dica">Quem usa “reduzir movimento” no aparelho nunca vê animações, qualquer que seja a escolha.</p>
      </Grupo>

      {escopo === 'elemento' && componente && TIPOS_COM_FORMATO.has(componente.tipo) && (
        <p className="dica">Escolha o formato no inspetor visual acima.</p>
      )}

      {escopo === 'site' && (
        <>
          <Grupo titulo="Responsividade">
            <p className="dica">Quantas colunas os blocos usam em cada aparelho. Use os botões da prévia para conferir.</p>
            <Deslizante rotulo="Celular" valor={a.colunasCelular} minimo={1} maximo={2} aoMudar={(v) => mudarSite('colunasCelular', v)} />
            <Deslizante rotulo="Tablet" valor={a.colunasTablet} minimo={1} maximo={4} aoMudar={(v) => mudarSite('colunasTablet', v)} />
            <Deslizante rotulo="Computador" valor={a.colunasComputador} minimo={1} maximo={6} aoMudar={(v) => mudarSite('colunasComputador', v)} />
          </Grupo>
        </>
      )}
    </div>
  )
}
