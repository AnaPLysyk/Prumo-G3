import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react'
import BibliotecaRapida from './biblioteca/BibliotecaRapida'
import PainelDeItens from './paineis/PainelDeItens'
const FluxoComercialDoSite = lazy(()=>import('./componentes-do-site/cardapio-e-pedido/FluxoComercialDoSite'))
import { PainelDeRecursos } from './paineis/PainelDeRecursos'
import { idDoCardapio } from '../../sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'
import {sincronizarColecoes} from '../../sites-gerados/documento-do-site/colecoes-do-site'
import PainelDeCamadas from './paineis/PainelDeCamadas'
import {elementoBloqueado,contemBloqueio,preservaBloqueios} from './ferramentas/bloqueio-de-camadas'
import {alinharElementos,type AcaoDeAlinhamento} from './ferramentas/alinhamento-de-elementos'
import {copiarSelecao,colarSelecao,moverSelecao,selecionadosDaPagina,deslocarSelecao,expandirGrupos,alterarGrupo,cruzaRetangulo} from './ferramentas/selecao-em-lote'
import TrilhoVisual from './paineis/TrilhoVisual'
import { sincronizarVinculos } from '../../sites-gerados/documento-do-site/componentes-vinculados'
import type {
  ComponenteDoSite,
  PaginaDoSite,
  SecaoDoSite,
  WebsiteDocument,
} from '../../sites-gerados/documento-do-site/modelo-site'
import {
  criarComponente, acompanharFundo, alterarComponenteNaArvore, atualizarConteudoDoComponente, buscarComponente, copiaDoComponenteComIdsNovos,
  inserirComponenteNaArvore, localizarComponente, moverComponenteNaArvore, removerComponenteDaArvore, todosOsComponentes,
} from '../../sites-gerados/documento-do-site/modelo-site'
import MarcaPrumo from '../../compartilhado/visual/MarcaPrumo'
import RenderizadorDeSite, { type AlvoDeTexto } from '../../sites-gerados/renderizador/RenderizadorDeSite'
import { AssinaturaNecessariaError, buscarMeuPortfolio, ConflitoDeRevisaoError, ContaSuspensaError, esperaDaTentativa, salvarMeuPortfolio, ServicoIndisponivelError, TENTATIVAS_AUTOMATICAS, type MeuPortfolio } from '../autenticacao/sessao'
import { apagarRascunho, guardarRascunho, lerRascunho, type RascunhoLocal } from './ferramentas/rascunho-local'
const ContratarParaPublicar = lazy(()=>import('../assinaturas/ContratarParaPublicar'))
import PainelDeConteudo, {PropriedadesDoElemento,ConteudoDaSecao,ConteudoGlobal} from './paineis/PainelDeConteudo'
import InspetorVisual from './paineis/InspetorVisual'
import PreviaInterativa, { type AcaoDoElemento, type AlvoDeImagem } from './paineis/PreviaInterativa'
import { escreverPessoa, lerPessoa, sincronizarAgendaComEquipe } from '../../sites-gerados/documento-do-site/equipe-e-agenda'
import { enviarMidia } from './midia/api-de-midia'
import { referenciaDaMidia } from '../../sites-gerados/midia/endereco-de-midia'
import { importarImagem } from './ferramentas/importar-imagem'
import { idNovo, type EstiloDoSite } from '../../sites-gerados/documento-do-site/modelo-site'
import { obterSiteDoPortfolio } from '../../sites-gerados/modelos/modelo-portfolio-profissional'
const PainelDeAparencia = lazy(()=>import('./paineis/PainelDeAparencia'))
const PainelDeGeracaoIA = lazy(()=>import('./ia/PainelDeGeracaoIA'))
const AparenciaDoProduto = lazy(()=>import('./componentes-do-site/cardapio-e-pedido/AparenciaDoProduto'))
import EnderecoDoSite from './paineis/EnderecoDoSite'
const PainelDePublicacao = lazy(()=>import('./paineis/PainelDePublicacao'))
import { EmuladorDeDispositivos, PERFIS, type PerfilDispositivo } from './paineis/EmuladorDeDispositivos'
import type { DestinoDeBusca } from './ferramentas/busca-global'
import './estilos/editor-de-site.css'

type AbaEditor = 'conteudo' | 'aparencia' | 'ia' | 'publicacao'
type Dispositivo = 'computador' | 'tablet' | 'celular'

// Preferências de interface independentes por projeto; o conteúdo continua no documento.
function lerPreferenciasDoProjeto(endereco:string) {
  const chave='prumo-editor-preferencias:'+encodeURIComponent(endereco)
  try {
    const v=JSON.parse(localStorage.getItem(chave)||'{}')
    const aba:AbaEditor=['conteudo','aparencia','ia','publicacao'].includes(v.aba)?v.aba:'conteudo'
    const dispositivo:Dispositivo=['computador','tablet','celular'].includes(v.dispositivo)?v.dispositivo:'computador'
    const perfil=PERFIS[dispositivo].find(p=>p.id===v.perfilId)??(dispositivo==='computador'?null:PERFIS[dispositivo][0])
    return {chave,aba,dispositivo,perfil,largura:Number(v.largura)>=300&&Number(v.largura)<=720?Number(v.largura):360,recolhida:v.recolhida===true}
  } catch {return {chave,aba:'conteudo' as AbaEditor,dispositivo:'computador' as Dispositivo,perfil:null,largura:360,recolhida:false}}
}

// Tudo o que os painéis precisam para ler e alterar o site em edição.
export interface Edicao {
  site: WebsiteDocument
  pagina?: PaginaDoSite
  secao?: SecaoDoSite
  componente?: ComponenteDoSite
  produtoId?: string
  itemIndice?: number
  selecionarItem?: (sid:string,cid:string,indice:number)=>void
  parteFluxo?: string
  abrirAjusteVisual?: (sid:string,cid:string,rotulo:string)=>void
  selecionarParteFluxo?: (sid:string,cid:string,parte:string)=>void
  selecionarProduto?: (secaoId: string, componenteId: string, produtoId: string) => void
  atualizarSite: (alterar: (atual: WebsiteDocument) => WebsiteDocument) => void
  atualizarPagina: (alterar: (atual: PaginaDoSite) => PaginaDoSite) => void
  atualizarSecao: (id: string, alterar: (atual: SecaoDoSite) => SecaoDoSite) => void
  atualizarComponente: (id: string, alterar: (atual: ComponenteDoSite) => ComponenteDoSite) => void
  selecionar: (secaoId: string, componenteId: string) => void
  localizarNaPrevia?: (secaoId:string,componenteId:string)=>void
  definirPaginaId: (id: string) => void
  // Ir para um resultado da busca global: troca de página, seleciona e rola até o alvo.
  irPara: (destino: DestinoDeBusca) => void
}

interface Props {
  portfolio: MeuPortfolio
  aoSalvar: (portfolio: MeuPortfolio) => void
  // Avisa quem está em volta se há alterações ainda não salvas (usado ao trocar de site).
  aoMudarAlteracoes?: (alterado: boolean) => void
}

interface Historico {
  anterior: WebsiteDocument[]
  atual: WebsiteDocument
  futuro: WebsiteDocument[]
}

const LIMITE_DO_HISTORICO = 40

// O editor usa a identidade do Prumo e o mesmo tema escolhido na tela inicial; os sites criados não herdam nada disso.
function temaInicial(): 'claro' | 'escuro' {
  try {
    const salvo = localStorage.getItem('prumo-tema')
    if (salvo === 'claro' || salvo === 'escuro') return salvo
  } catch {
    // Sem armazenamento, segue a preferência do navegador.
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro'
}

const NUMERO_DA_ABA: Record<AbaEditor, string> = { conteudo: '01', aparencia: '02', ia: '03', publicacao: '04' }
// Ícones das abas (traço simples, herdam a cor do texto).
const ICONE_DA_ABA: Record<AbaEditor, string> = {
  conteudo: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  aparencia: 'M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-1.5-1.2-1.7-1.2-3 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3zM7.5 11a1 1 0 1 0 0-.1M10 7.5a1 1 0 1 0 0-.1M15 7.5a1 1 0 1 0 0-.1',
  ia: 'M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 10h8M8 13h5',
  publicacao: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
}

function siteDoPortfolio(portfolio: MeuPortfolio) {
  return obterSiteDoPortfolio(portfolio.endereco, portfolio.conteudo ?? {})
}

export default function EditorDeSite({ portfolio, aoSalvar, aoMudarAlteracoes }: Props) {
  // Rascunho guardado neste aparelho: se foi feito sobre a revisão que está no servidor, volta sozinho;
  // se o site mudou desde então, só volta quando a pessoa pedir (banner abaixo), para nunca atropelar o servidor.
  const [rascunhoGuardado] = useState<RascunhoLocal | null>(() => {
    const rascunho = lerRascunho(portfolio.endereco)
    return rascunho && rascunho.texto !== JSON.stringify(siteDoPortfolio(portfolio)) ? rascunho : null
  })
  const rascunhoAtual = rascunhoGuardado?.revisaoBase === portfolio.revisao
  const [historico, setHistorico] = useState<Historico>(() => ({
    anterior: [],
    atual: rascunhoGuardado && rascunhoAtual ? (JSON.parse(rascunhoGuardado.texto) as WebsiteDocument) : siteDoPortfolio(portfolio),
    futuro: [],
  }))
  const site = historico.atual
  const [preferenciasDaTela]=useState(()=>lerPreferenciasDoProjeto(portfolio.endereco))
  const [aba, setAbaAtual] = useState<AbaEditor>(preferenciasDaTela.aba)
  const setAba = (nova: AbaEditor) => { setAbaAtual(nova) }
  const [tema] = useState<'claro' | 'escuro'>(temaInicial)
  const [dispositivo, setDispositivoAtual] = useState<Dispositivo>(preferenciasDaTela.dispositivo)
  const [perfil, setPerfil] = useState<PerfilDispositivo | null>(preferenciasDaTela.perfil)
  const [menuDispositivo, setMenuDispositivo] = useState<Dispositivo | null>(null)
  const setDispositivo = (novo: Dispositivo, escolhido: PerfilDispositivo | null = novo === 'computador' ? null : PERFIS[novo][novo === 'celular' ? 1 : 0]) => {
    setDispositivoAtual(novo); setPerfil(escolhido); setMenuDispositivo(null)
  }
  const [previsualizandoPublicacao, setPrevisualizandoPublicacao] = useState(false)
  const [larguraLateral,setLarguraLateral]=useState(preferenciasDaTela.largura)
  const [lateralRecolhida,setLateralRecolhida]=useState(preferenciasDaTela.recolhida)
  const [configurarNoCanvas,setConfigurarNoCanvas]=useState(false)
  const [configurarSiteInteiro,setConfigurarSiteInteiro]=useState(false)
  const arrasteLateral=useRef<{x:number;largura:number}|null>(null)
  const limitarLateral=(valor:number)=>Math.max(300,Math.min(720,window.innerWidth-380,valor))
  const ajustarLateral=(valor:number)=>setLarguraLateral(limitarLateral(valor))
  useEffect(()=>{try{localStorage.setItem(preferenciasDaTela.chave,JSON.stringify({aba,dispositivo,perfilId:perfil?.id,largura:larguraLateral,recolhida:lateralRecolhida}))}catch{/* preferências opcionais */}},[preferenciasDaTela.chave,aba,dispositivo,perfil,larguraLateral,lateralRecolhida])
  const recolherLateral=()=>setLateralRecolhida(v=>!v)
  const [modoCompacto, setModoCompacto] = useState<'dividida' | 'edicao' | 'previa'>('dividida')
  const escolherModoCompacto = (modo: 'dividida' | 'edicao' | 'previa') => {
    setModoCompacto(modo)
    setLateralRecolhida(false)
  }

  const [paginaId, definirPaginaId] = useState(site.paginas.find((item) => item.inicial)?.id ?? site.paginas[0]?.id ?? '')
  const [secaoId, setSecaoId] = useState('')
  const [regiaoConteudo,setRegiaoConteudo]=useState<'cabecalho'|'rodape'|null>(null)
  const [componenteId, setComponenteId] = useState('')
  const [itemAlvo,setItemAlvo]=useState<{cid:string;indice:number}>()
  const [parteFluxo,setParteFluxo]=useState<{cid:string;parte:string}>()
  const [produtoAlvo, setProdutoAlvo] = useState<{ componenteId: string; produtoId: string }>()
  const produtoSelecionado = produtoAlvo?.componenteId === componenteId ? produtoAlvo : undefined
  useEffect(() => { setProdutoAlvo(undefined) }, [previsualizandoPublicacao])
  function selecionarItem(sid:string,cid:string,indice:number) {
    if(elementoBloqueado(site,cid))return
    setItemAlvo({cid,indice});setParteFluxo(undefined);setSecaoId(sid);setComponenteId(cid);setProdutoAlvo(undefined);setSelecaoLote([]);setCamada(null);setLateralRecolhida(false);setConfigurarNoCanvas(false);setAba('conteudo')
  }
  function selecionarProduto(sid: string, cid: string, pid: string) {
    if (elementoBloqueado(site, cid)) return
    setItemAlvo(undefined);setSecaoId(sid); setComponenteId(cid); setSelecaoLote([]); setCamada(null)
    setProdutoAlvo(pid ? { componenteId: cid, produtoId: pid } : undefined)
    setLateralRecolhida(false); setConfigurarNoCanvas(false)
    if (pid) setAba('conteudo')
  }
  function acaoProduto(sid: string, cid: string, pid: string, acao: 'duplicar' | 'subir' | 'descer' | 'editar' | 'similares') {
    if (elementoBloqueado(site, cid)) return
    const origem = pagina?.secoes.find(s => s.id === sid)
    const menu = origem && buscarComponente(origem.componentes, cid)?.cardapio
    const produto = menu?.produtos.find(p => p.id === pid)
    if (!menu || !produto) return
    if (acao === 'editar' || acao === 'similares') {
      selecionarProduto(sid, cid, pid)
      if (acao === 'similares') requestAnimationFrame(() => { const busca = document.getElementById('buscar-produtos-cardapio'); busca?.scrollIntoView({block:'nearest'}); busca?.focus() })
      return
    }
    const novoId = acao === 'duplicar' ? idDoCardapio('prod') : pid
    edicao.atualizarComponente(cid, c => {
      if (!c.cardapio) return c
      const produtos = [...c.cardapio.produtos]
      const pos = produtos.findIndex(p => p.id === pid)
      if (pos < 0) return c
      if (acao === 'duplicar') {
        if (produtos.length >= 200) return c
        produtos.splice(pos + 1, 0, { ...produtos[pos], id: novoId, nome: (produtos[pos].nome.slice(0, 110) + ' (cópia)'), coposDoCombo: produtos[pos].coposDoCombo?.slice() })
      } else {
        const pares = produtos.filter(p => p.categoriaId === produto.categoriaId)
        const vizinho = pares[pares.findIndex(p => p.id === pid) + (acao === 'subir' ? -1 : 1)]
        if (!vizinho) return c
        const destino = produtos.findIndex(p => p.id === vizinho.id)
        ;[produtos[pos], produtos[destino]] = [produtos[destino], produtos[pos]]
      }
      return { ...c, exemplo: false, cardapio: { ...c.cardapio, produtos } }
    })
    selecionarProduto(sid, cid, acao === 'duplicar' && menu.produtos.length >= 200 ? pid : novoId)
  }
  const [selecaoLote,setSelecaoLote]=useState<string[]>([])
  const [modoRetangulo,setModoRetangulo]=useState(false)
  const [copiaLote,setCopiaLote]=useState<ComponenteDoSite[]>([])
  const marcadorCopia=useRef('')
  useEffect(()=>setSelecaoLote([]),[paginaId,previsualizandoPublicacao,aba])
  const [camada,setCamada]=useState<'fundo'|'particulas'|null>(null)
  function selecionarCamada(id:string,tipo:'fundo'|'particulas'){setSelecaoLote([]);setSecaoId(id);setComponenteId('');setCamada(tipo);setLateralRecolhida(false);setAba('aparencia');setConfigurarNoCanvas(false)}
  // A prévia do iframe troca de página no mesmo commit, mas o quadro pode precisar de um quadro a
  // mais para o elemento existir; por isso a rolagem tenta algumas vezes antes de desistir.
  function rolarAteDestino(secaoAlvo:string,componenteAlvo:string) {
    const achar = () => {
      const area = moldura.current
      if (!area) return null
      const seletor = componenteAlvo ? '[data-cid]' : secaoAlvo ? '[data-sid]' : '.site-renderer'
      return Array.from(area.querySelectorAll<HTMLElement>(seletor))
        .find((n) => componenteAlvo ? n.dataset.cid === componenteAlvo : secaoAlvo ? n.dataset.sid === secaoAlvo : true) ?? null
    }
    let tentativas = 0
    const tentar = () => {
      const alvo = achar()
      if (alvo) { alvo.scrollIntoView({ block: componenteAlvo || secaoAlvo ? 'center' : 'start', inline: 'nearest' }); return }
      if (++tentativas > 30) return
      requestAnimationFrame(tentar)
    }
    tentar()
  }
  // Resultado da busca global: abre a página certa, seleciona o alvo e mostra o painel correspondente.
  function irParaDestino(destino:DestinoDeBusca) {
    setSelecaoLote([])
    setItemAlvo(destino.componenteId && destino.itemIndice!==undefined?{cid:destino.componenteId,indice:destino.itemIndice}:undefined)
    setProdutoAlvo(destino.produtoId && destino.componenteId ? { componenteId: destino.componenteId, produtoId: destino.produtoId } : undefined)
    if (destino.paginaId && destino.paginaId !== paginaId) definirPaginaId(destino.paginaId)
    setLateralRecolhida(false)
    setConfigurarNoCanvas(false)
    if (destino.camada) {
      setSecaoId(destino.secaoId ?? '')
      setComponenteId('')
      setCamada(destino.camada)
      setAba('aparencia')
      rolarAteDestino(destino.secaoId ?? '', '')
      return
    }
    setCamada(null)
    setSecaoId(destino.secaoId ?? '')
    setComponenteId(destino.componenteId ?? '')
    setAba('conteudo')
    rolarAteDestino(destino.secaoId ?? '', destino.componenteId ?? '')
  }
  useEffect(()=>setConfigurarNoCanvas(false),[aba,previsualizandoPublicacao])
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [iaCarregada, setIaCarregada] = useState(false)
  // O quadro do Assistente é pesado; após a primeira abertura, fica montado para preservar o estado.
  const [iaPreaquecida, setIaPreaquecida] = useState(false)
  const [iaChave, setIaChave] = useState(0)
  // Enquanto um fluxo está aberto no quadro do Assistente, o quadro ocupa a tela inteira (o fluxo é o protagonista).
  const [fluxoAberto, setFluxoAberto] = useState(false)
  const quadroAssistente = useRef<HTMLIFrameElement>(null)
  const iaRevisao = useRef<number | null>(null)
  const revisaoAtual = useRef(portfolio.revisao)
  revisaoAtual.current = portfolio.revisao
  const [mensagem, setMensagem] = useState('')
  const [contratando, setContratando] = useState(false)
  // Instantâneo do que está salvo: serve para avisar sobre alterações não salvas.
  const [textoSalvo, setTextoSalvo] = useState(() => JSON.stringify(siteDoPortfolio(portfolio)))
  // Rascunho de uma revisão antiga esperando a decisão da pessoa; rascunho recuperado já aplicado avisa uma vez.
  const [rascunhoDeOutraRevisao, setRascunhoDeOutraRevisao] = useState<RascunhoLocal | null>(rascunhoGuardado && !rascunhoAtual ? rascunhoGuardado : null)
  const [recuperado, setRecuperado] = useState<string | null>(rascunhoGuardado && rascunhoAtual ? rascunhoGuardado.guardadoEm : null)
  // Falha de conexão ao salvar: guarda o que tentou e conta as tentativas automáticas.
  const [semConexao, setSemConexao] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  // O servidor tem uma versão mais nova do site; a pessoa escolhe entre a dele e a dela.
  const [conflito, setConflito] = useState<MeuPortfolio | null>(null)
  const moldura = useRef<HTMLDivElement>(null)
  const dialogoCanvas = useRef<HTMLDivElement>(null)
  useEffect(()=>{if(!configurarNoCanvas)return;const anterior=document.activeElement as HTMLElement|null;dialogoCanvas.current?.querySelector<HTMLButtonElement>('header button')?.focus();return()=>{if(anterior?.isConnected)anterior.focus({preventScroll:true})}},[configurarNoCanvas])
  function editarNoSite(){
    setAba('conteudo')
    const alvo=moldura.current?.querySelector<HTMLElement>(componenteId?'[data-cid="'+CSS.escape(componenteId)+'"]':'section[id="'+CSS.escape(secaoId)+'"]')
    const campo=alvo?.querySelector<HTMLElement>('.site-editavel[contenteditable]')
    if(campo){setConfigurarNoCanvas(false);campo.scrollIntoView({block:'center',inline:'nearest'});campo.focus({preventScroll:true})}
    else{setConfigurarSiteInteiro(false);requestAnimationFrame(()=>setConfigurarNoCanvas(true))}
  }
  const painelLateral = useRef<HTMLDivElement>(null)
  const abrirMovimento=()=>{
    setLateralRecolhida(false)
    setAba('aparencia')
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const grupo=painelLateral.current?.querySelector<HTMLDetailsElement>('.inspetor-movimento')
      if(grupo){grupo.open=true;grupo.scrollIntoView({block:'nearest'})}
    }))
  }
  const movimentoEmPrevia = useRef<Animation | null>(null)
  const cenaEmPrevia=useRef<Animation[]>([])
  useEffect(() => () => { movimentoEmPrevia.current?.cancel(); movimentoEmPrevia.current = null; cenaEmPrevia.current.forEach(a=>a.cancel());cenaEmPrevia.current=[] }, [secaoId, componenteId, perfil, aba])
  function reproduzirCena() {
    cenaEmPrevia.current.forEach(a=>a.cancel())
    cenaEmPrevia.current=[]
    const area=moldura.current
    const secaoEl=Array.from(area?.querySelectorAll<HTMLElement>('.site-renderer__secao[data-sid]')??[]).find(el=>el.dataset.sid===secaoId)
    const janela=secaoEl?.ownerDocument.defaultView
    if(!secaoEl||!janela||site.aparencia.movimento==='nenhum'||janela.matchMedia('(prefers-reduced-motion: reduce)').matches)return false
    secaoEl.scrollIntoView({block:'start',inline:'nearest'})
    for(const alvo of secaoEl.querySelectorAll<HTMLElement>('[data-cid].site-revelar:not([data-gatilho="rolagem"])')){
      const css=janela.getComputedStyle(alvo)
      const a=alvo.animate([{opacity:0,transform:css.getPropertyValue('--site-entrada-transform').trim()||'none'},{opacity:css.opacity,transform:css.transform}],{duration:parseFloat(css.getPropertyValue('--site-anim-duracao'))||600,delay:parseFloat(css.getPropertyValue('--site-anim-atraso'))||0,easing:css.getPropertyValue('--site-anim-curva').trim()||'ease',fill:'backwards'})
      cenaEmPrevia.current.push(a)
      const media=janela.matchMedia('(prefers-reduced-motion: reduce)')
      const cancelar=()=>{if(media.matches)a.cancel()}
      media.addEventListener('change',cancelar)
      const limpar=()=>media.removeEventListener('change',cancelar)
      a.finished.then(limpar,limpar)
    }
    return cenaEmPrevia.current.length>0
  }
  function reproduzirMovimento() {
    movimentoEmPrevia.current?.cancel()
    const area = moldura.current
    const alvo = area && Array.from(area.querySelectorAll<HTMLElement>(componenteId ? '[data-cid]' : '[data-sid]')).find(el => (componenteId ? el.dataset.cid === componenteId : el.dataset.sid === secaoId))
    const janela = alvo?.ownerDocument.defaultView
    if (!alvo || !janela || site.aparencia.movimento === 'nenhum' || janela.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof alvo.animate !== 'function' || !alvo.classList.contains('site-revelar')) return false
    const css = janela.getComputedStyle(alvo)
    const transform = css.getPropertyValue('--site-entrada-transform').trim() || 'none'
    const duracao = parseFloat(css.getPropertyValue('--site-anim-duracao')) || 600
    const atraso = parseFloat(css.getPropertyValue('--site-anim-atraso')) || 0
    const easing = css.getPropertyValue('--site-anim-curva').trim() || 'cubic-bezier(.2,.7,.2,1)'
    alvo.scrollIntoView({block:'nearest',inline:'nearest'})
    const animacao = alvo.animate([{opacity:0,transform},{opacity:css.opacity,transform:css.transform}],{duration:duracao,delay:atraso,easing,fill:'backwards'})
    movimentoEmPrevia.current = animacao
    const preferencia = janela.matchMedia('(prefers-reduced-motion: reduce)')
    const respeitarPreferencia = () => { if (preferencia.matches) animacao.cancel() }
    preferencia.addEventListener('change', respeitarPreferencia)
    const limpar = () => preferencia.removeEventListener('change', respeitarPreferencia)
    animacao.finished.then(limpar,limpar)
    return true
  }
  useEffect(() => { if (aba !== 'ia') painelLateral.current?.scrollTo({top:0}) }, [secaoId, componenteId, aba])

  // Avisos informativos somem sozinhos. Erro com "Tentar de novo" e avisos que pedem decisão ficam até serem resolvidos.
  useEffect(() => {
    if (!mensagem) return
    const espera = window.setTimeout(() => setMensagem(''), 6000)
    return () => window.clearTimeout(espera)
  }, [mensagem])
  useEffect(() => {
    if (!recuperado) return
    const espera = window.setTimeout(() => setRecuperado(null), 9000)
    return () => window.clearTimeout(espera)
  }, [recuperado])
  useEffect(() => {
    if (!erro || semConexao) return
    const espera = window.setTimeout(() => setErro(''), 9000)
    return () => window.clearTimeout(espera)
  }, [erro, semConexao])

  // A aba IA salva por conta própria (no iframe). Recebe a nova revisão e o conteúdo para não gerar conflito ao salvar o site.
  useEffect(() => {
    function receber(evento: MessageEvent) {
      // Mensagens de outros quadros/abas da mesma origem não são do assistente deste site.
      if (evento.origin !== window.location.origin || !quadroAssistente.current || evento.source !== quadroAssistente.current.contentWindow) return
      const dados = evento.data as { tipo?: string; revisao?: number; conteudo?: MeuPortfolio['conteudo']; alteracoesNaoPublicadas?: boolean } | null
      if (evento.origin === window.location.origin && (evento.data as { tipo?: string } | null)?.tipo === 'editor-de-fluxo') {
        setFluxoAberto(Boolean((evento.data as { aberto?: boolean }).aberto))
        return
      }
      if (evento.origin !== window.location.origin || dados?.tipo !== 'assistente-salvo' || !dados.conteudo || typeof dados.revisao !== 'number') return
      iaRevisao.current = dados.revisao
      aoSalvar({ ...portfolio, revisao: dados.revisao, conteudo: dados.conteudo, alteracoesNaoPublicadas: dados.alteracoesNaoPublicadas ?? portfolio.alteracoesNaoPublicadas })
    }
    window.addEventListener('message', receber)
    return () => window.removeEventListener('message', receber)
  }, [portfolio, aoSalvar])

  // O quadro legado da IA é pesado. Só carregá-lo na primeira abertura da aba,
  // mantendo-o montado depois disso para preservar o estado de trabalho.

  // Ao abrir a aba, o quadro é recarregado só se o site foi salvo depois que ele carregou (senão estaria com a revisão antiga
  // e geraria conflito ao salvar). Salvamentos feitos pelo próprio quadro não contam.
  useEffect(() => {
    if (aba !== 'ia') return
    // Só compara a revisão quando se entra na aba.
    setIaPreaquecida(true)
    if (iaRevisao.current === null) iaRevisao.current = revisaoAtual.current
    else if (iaRevisao.current !== revisaoAtual.current) {
      iaRevisao.current = revisaoAtual.current
      setIaCarregada(false)
      setFluxoAberto(false)
      setIaChave((chave) => chave + 1)
    }
  }, [aba])

  useEffect(() => {
    document.documentElement.classList.toggle('modo-previa-publicacao', previsualizandoPublicacao)
    return () => document.documentElement.classList.remove('modo-previa-publicacao')
  }, [previsualizandoPublicacao])

  const pagina = site.paginas.find((item) => item.id === paginaId) ?? site.paginas[0]
  const secao = pagina?.secoes.find((item) => item.id === secaoId)
  const componente = secao ? buscarComponente(secao.componentes, componenteId) : undefined
  const idsBrutos=selecaoLote.length?selecaoLote:componenteId?[componenteId]:[]
  const idsAtuais=pagina?expandirGrupos(pagina,idsBrutos):idsBrutos
  const selecionados=pagina?selecionadosDaPagina(pagina,idsAtuais):[]
  function selecionarIds(ids:string[]){
    if(!pagina)return
    const novos=expandirGrupos(pagina,ids)
    const primeiro=selecionadosDaPagina(pagina,novos)[0]
    setSelecaoLote(novos);setCamada(null);setSecaoId(primeiro?.secaoId??'');setComponenteId(primeiro?.componente.id??'')
  }
  function agruparOuSeparar(separar=false){
    if(!pagina||!selecionados.length)return
    const nova=alterarGrupo(pagina,idsAtuais,separar?undefined:idNovo('grupo'))
    if(nova!==pagina)atualizarSite(atual=>({...atual,paginas:atual.paginas.map(p=>p.id===pagina.id?nova:p)}))
  }
  function selecionarTudo(){
    if(!pagina)return
    const elementos=pagina.secoes.filter(s=>s.visivel!==false).flatMap(s=>s.componentes.map(c=>({id:c.id,sid:s.id})))
    if(!elementos.length)return
    setCamada(null);setSelecaoLote(elementos.map(c=>c.id));setSecaoId(elementos[0].sid);setComponenteId(elementos[0].id)
  }
  function copiarLote(evento?:ClipboardEvent){
    if(!pagina||!selecionados.length)return
    const copia=copiarSelecao(pagina,idsAtuais)
    setCopiaLote(copia);marcadorCopia.current=idNovo('copia')
    if(evento?.clipboardData){
      evento.preventDefault()
      evento.clipboardData.setData('application/x-prumo-selecao',marcadorCopia.current)
      evento.clipboardData.setData('text/plain',copia.map(c=>c.texto||c.titulo||'').join('\n'))
    }
    setMensagem(copia.length+' elemento(s) copiado(s).')
  }
  function colarLote(originais:ComponenteDoSite[]=copiaLote){
    if(!pagina||!originais.length)return
    const destino=secao?.id??pagina.secoes[0]?.id
    if(!destino){setMensagem('Adicione uma seção antes de colar.');return}
    const resultado=colarSelecao(pagina,destino,originais)
    if(!resultado){setMensagem('Não foi possível colar: limite de elementos da página ou seção.');return}
    atualizarSite(atual=>({...atual,paginas:atual.paginas.map(p=>p.id===pagina.id?resultado.pagina:p)}))
    setCamada(null);setSecaoId(destino);setComponenteId(resultado.ids[0]);setSelecaoLote(resultado.ids)
    setMensagem(resultado.ids.length+' elemento(s) colado(s).')
  }
  const selecaoBloqueada=selecionados.some(({componente:c})=>elementoBloqueado(site,c.id)||contemBloqueio(c))
  function alternarBloqueio(id:string){
    atualizarSite(atual=>({...atual,paginas:atual.paginas.map(p=>({...p,secoes:p.secoes.map(s=>({...s,componentes:alterarComponenteNaArvore(s.componentes,id,c=>({...c,bloqueadoEdicao:!c.bloqueadoEdicao}))}))}))}),id)
  }
  function alinharLote(acao:AcaoDeAlinhamento){
    if(selecaoBloqueada)return
    if(!pagina||dispositivo!=='computador')return
    const raiz=moldura.current
    if(!raiz)return
    const renderer=raiz.querySelector<HTMLElement>('.site-renderer')
    const escala=renderer&&renderer.offsetWidth?renderer.getBoundingClientRect().width/renderer.offsetWidth:1
    const caixas=selecionados.flatMap(({componente:c})=>{
      const el=raiz.querySelector<HTMLElement>('[data-cid="'+CSS.escape(c.id)+'"]')
      if(!el)return []
      const r=el.getBoundingClientRect()
      return [{id:c.id,left:r.left,right:r.right,top:r.top,bottom:r.bottom}]
    })
    const nova=alinharElementos(pagina,idsAtuais,caixas,acao,escala)
    if(!nova){setMensagem('Escolha elementos da mesma seção, com espaço suficiente para alinhar.');return}
    atualizarSite(atual=>({...atual,paginas:atual.paginas.map(p=>p.id===pagina.id?nova:p)}))
    setMensagem('Seleção alinhada.')
  }
  function deslocarLote(dx:number,dy:number){
    if(selecaoBloqueada)return
    if(!pagina||selecionados.length<2||dispositivo!=='computador')return
    const nova=deslocarSelecao(pagina,idsAtuais,dx,dy)
    if(nova!==pagina)atualizarSite(atual=>({...atual,paginas:atual.paginas.map(p=>p.id===pagina.id?nova:p)}))
  }
  // Os eventos ficam na superfície de edição, inclusive dentro do iframe responsivo.
  useEffect(()=>{
    const raiz=moldura.current
    if(!raiz||aba==='ia'||previsualizandoPublicacao)return
    raiz.tabIndex=-1
    const campo=(alvo:EventTarget|null)=>Boolean((alvo as Element|null)?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])'))
    const prepararClique=(e:MouseEvent)=>{
      const el=(e.target as Element|null)?.closest?.('[data-cid]')
      if(!el||!(e.shiftKey||e.ctrlKey||e.metaKey))return
      if(campo(e.target)&&campo(raiz.ownerDocument.activeElement)&&el.contains(raiz.ownerDocument.activeElement))return
      e.preventDefault()
    }
    const selecionarRegiao=(e:MouseEvent)=>{
      const alvo=e.target as Element|null
      const regiao=alvo?.closest?.('[data-regiao-editavel]')
      if(!regiao||alvo?.closest('input,select,textarea,[contenteditable],[data-cid],[data-logo-acao]')||modoRetangulo||e.shiftKey||e.ctrlKey||e.metaKey)return
      e.preventDefault();e.stopImmediatePropagation()
      setSelecaoLote([]);setComponenteId('');setSecaoId('');setCamada(null);setLateralRecolhida(false);setConfigurarNoCanvas(false)
      if(aba==='conteudo'){setRegiaoConteudo(regiao.getAttribute('data-regiao-editavel')==='rodape'?'rodape':'cabecalho');return}
      setAba('aparencia')
      const rotulo=regiao.getAttribute('data-regiao-editavel')==='rodape'?'Rodapé':'Cabeçalho'
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        const legenda=Array.from(document.querySelectorAll('.site-editor__lateral legend')).find(el=>el.textContent?.trim()===rotulo)
        legenda?.scrollIntoView({block:'center',inline:'nearest'})
      }))
    }
    const clique=(e:MouseEvent)=>{
      const item=(e.target as Element|null)?.closest<HTMLElement>('[data-item-edicao]')
      const dono=item?.closest<HTMLElement>('[data-cid]')
      if(item&&dono&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!(e.target as Element)?.closest('[data-acao-imagem]')){
        const cid=dono.dataset.cid??'',sid=dono.dataset.sid??'',indice=Number(item.dataset.itemEdicao)
        if(cid&&!elementoBloqueado(site,cid)&&Number.isInteger(indice)) requestAnimationFrame(()=>selecionarItem(sid,cid,indice))
      }
      const el=(e.target as Element|null)?.closest?.('[data-cid]')
      if(!el||!(e.shiftKey||e.ctrlKey||e.metaKey))return
      if(campo(e.target)&&campo(raiz.ownerDocument.activeElement)&&el.contains(raiz.ownerDocument.activeElement))return
      const cid=el.getAttribute('data-cid')??'',sid=el.getAttribute('data-sid')??''
      if(!cid)return
      e.preventDefault();e.stopImmediatePropagation()
      const bloco=pagina?expandirGrupos(pagina,[cid]):[cid]
      const novos=idsAtuais.includes(cid)?idsAtuais.filter(id=>!bloco.includes(id)):[...new Set([...idsAtuais,...bloco])]
      setSelecaoLote(novos);setCamada(null)
      const primeiro=pagina&&selecionadosDaPagina(pagina,novos)[0]
      setSecaoId(primeiro?.secaoId??sid);setComponenteId(primeiro?.componente.id??'')
      raiz.focus({preventScroll:true})
    }
    const teclado=(e:KeyboardEvent)=>{
      if(campo(e.target))return
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='a'){e.preventDefault();e.stopImmediatePropagation();selecionarTudo()}
      if(selecionados.length>1&&dispositivo==='computador'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
        e.preventDefault();e.stopImmediatePropagation()
        const passo=e.shiftKey?10:1
        deslocarLote(e.key==='ArrowLeft'?-passo:e.key==='ArrowRight'?passo:0,e.key==='ArrowUp'?-passo:e.key==='ArrowDown'?passo:0)
      }
      if(e.key==='Escape'&&selecaoLote.length){e.preventDefault();setSelecaoLote([]);setComponenteId('');setSecaoId('')}
    }
    const copiar=(e:ClipboardEvent)=>{if(!campo(e.target)&&selecionados.length){e.stopImmediatePropagation();copiarLote(e)}}
    const colar=(e:ClipboardEvent)=>{
      if(campo(e.target)||!e.clipboardData)return
      const marca=e.clipboardData.getData('application/x-prumo-selecao')
      const texto=e.clipboardData.getData('text/plain')
      const arquivos=Array.from(e.clipboardData.files).filter(f=>f.type.startsWith('image/')).slice(0,10)
      if(arquivos.length){e.preventDefault();e.stopImmediatePropagation();void Promise.all(arquivos.map(async f=>({...criarComponente('imagem'),midia:await importarImagem(f),titulo:'',exemplo:false}))).then(colarLote).catch(falha=>setErro(falha instanceof Error?falha.message:'Não foi possível colar a imagem.'));return}
      if(marca&&marca===marcadorCopia.current&&copiaLote.length){e.preventDefault();e.stopImmediatePropagation();colarLote();return}
      if(!texto.trim())return
      e.preventDefault();e.stopImmediatePropagation()
      if(texto.length>8000){setMensagem('O texto é muito longo para um único elemento. Divida em partes.');return}
      colarLote([{...criarComponente('texto'),titulo:'',texto,exemplo:false}])
    }
    let retangulo:HTMLDivElement|null=null
    let inicio:{x:number;y:number;id:number}|null=null
    let bloquearClique=false
    const removerRetangulo=()=>{retangulo?.remove();retangulo=null;inicio=null}
    const iniciarRetangulo=(e:PointerEvent)=>{
      if(!modoRetangulo||e.button!==0)return
      e.preventDefault();e.stopImmediatePropagation()
      inicio={x:e.clientX,y:e.clientY,id:e.pointerId}
      raiz.setPointerCapture(e.pointerId)
      retangulo=raiz.ownerDocument.createElement('div');retangulo.className='prumo-retangulo-selecao'
      Object.assign(retangulo.style,{position:'fixed',pointerEvents:'none',border:'1px solid #328bdc',background:'#328bdc22',zIndex:'2147483640',left:e.clientX+'px',top:e.clientY+'px',width:'0px',height:'0px'})
      raiz.ownerDocument.body.append(retangulo)
    }
    const moverRetangulo=(e:PointerEvent)=>{
      if(!inicio||!retangulo)return
      e.preventDefault();e.stopImmediatePropagation()
      Object.assign(retangulo.style,{left:Math.min(inicio.x,e.clientX)+'px',top:Math.min(inicio.y,e.clientY)+'px',width:Math.abs(e.clientX-inicio.x)+'px',height:Math.abs(e.clientY-inicio.y)+'px'})
    }
    const terminarRetangulo=(e:PointerEvent)=>{
      if(!inicio)return
      e.preventDefault();e.stopImmediatePropagation()
      if(e.type==='pointerup'){
        const area={left:Math.min(inicio.x,e.clientX),top:Math.min(inicio.y,e.clientY),right:Math.max(inicio.x,e.clientX),bottom:Math.max(inicio.y,e.clientY)}
        const ids=Array.from(raiz.querySelectorAll<HTMLElement>('[data-cid]')).filter(el=>cruzaRetangulo(area,el.getBoundingClientRect())).map(el=>el.dataset.cid??'').filter(Boolean)
        selecionarIds(ids);bloquearClique=true
      }
      removerRetangulo();raiz.focus({preventScroll:true})
    }
    const impedirClique=(e:MouseEvent)=>{if(bloquearClique){bloquearClique=false;e.preventDefault();e.stopImmediatePropagation()}}
    raiz.addEventListener('pointerdown',iniciarRetangulo,true)
    raiz.addEventListener('pointermove',moverRetangulo,true)
    raiz.addEventListener('pointerup',terminarRetangulo,true)
    raiz.addEventListener('pointercancel',terminarRetangulo,true)
    raiz.addEventListener('click',impedirClique,true)
    raiz.addEventListener('mousedown',prepararClique,true)
    raiz.addEventListener('click',selecionarRegiao,true)
    raiz.addEventListener('click',clique,true)
    raiz.addEventListener('keydown',teclado,true)
    raiz.addEventListener('copy',copiar,true)
    raiz.addEventListener('paste',colar,true)
    return()=>{removerRetangulo();raiz.removeEventListener('pointerdown',iniciarRetangulo,true);raiz.removeEventListener('pointermove',moverRetangulo,true);raiz.removeEventListener('pointerup',terminarRetangulo,true);raiz.removeEventListener('pointercancel',terminarRetangulo,true);raiz.removeEventListener('click',impedirClique,true);raiz.removeEventListener('mousedown',prepararClique,true);raiz.removeEventListener('click',selecionarRegiao,true);raiz.removeEventListener('click',clique,true);raiz.removeEventListener('keydown',teclado,true);raiz.removeEventListener('copy',copiar,true);raiz.removeEventListener('paste',colar,true)}
  },[pagina,site,perfil,aba,previsualizandoPublicacao,componenteId,secaoId,selecaoLote,copiaLote,dispositivo,modoRetangulo])
  useEffect(()=>{
    const raiz=moldura.current
    if(!raiz)return
    const aplicar=()=>{raiz.querySelectorAll('[data-cid]').forEach(el=>{if(!previsualizandoPublicacao&&selecaoLote.includes(el.getAttribute('data-cid')??''))el.setAttribute('data-selecao-lote','true');else el.removeAttribute('data-selecao-lote')})}
    aplicar();const quadro=requestAnimationFrame(aplicar);return()=>cancelAnimationFrame(quadro)
  },[site,paginaId,selecaoLote,perfil,aba,previsualizandoPublicacao])
  useEffect(()=>{
    const raiz=moldura.current
    if(!raiz)return
    const aplicar=()=>{raiz.querySelectorAll('[data-item-edicao]').forEach(el=>{const ativo=!previsualizandoPublicacao&&itemAlvo?.cid===componenteId&&el.closest('[data-cid]')?.getAttribute('data-cid')===componenteId&&Number(el.getAttribute('data-item-edicao'))===itemAlvo.indice;el.classList.toggle('item-editor-selecionado',Boolean(ativo))})}
    aplicar();const quadro=requestAnimationFrame(aplicar);return()=>cancelAnimationFrame(quadro)
  },[site,itemAlvo,componenteId,perfil,aba,previsualizandoPublicacao])
  const alterado = JSON.stringify(site) !== textoSalvo
  // Cópia local temporária enquanto houver alteração não salva; some quando tudo está salvo.
  useEffect(() => {
    if (alterado) {
      const espera = window.setTimeout(() => guardarRascunho(portfolio.endereco, portfolio.revisao, JSON.stringify(site)), 500)
      return () => window.clearTimeout(espera)
    }
    if (!rascunhoDeOutraRevisao) apagarRascunho(portfolio.endereco)
  }, [alterado, site, portfolio.endereco, portfolio.revisao, rascunhoDeOutraRevisao])

  // Reconexão automática com espera crescente. Só regrava o RASCUNHO (nunca publica sozinho): a gravação
  // usa a revisão esperada, então repetir é seguro — se a primeira tentativa já tinha chegado, vem conflito
  // e a conferência abaixo reconhece que o servidor já tem exatamente esta versão.
  useEffect(() => {
    if (!semConexao || salvando || tentativa === 0 || tentativa > TENTATIVAS_AUTOMATICAS) return
    const espera = window.setTimeout(() => { void gravar(false, true) }, esperaDaTentativa(tentativa))
    return () => window.clearTimeout(espera)
  }, [semConexao, salvando, tentativa])

  function atualizarSite(alterar: (atual: WebsiteDocument) => WebsiteDocument, alternandoBloqueio?:string) {
    setHistorico((estado) => {
      const proximo = sincronizarAgendaComEquipe(sincronizarColecoes(estado.atual,sincronizarVinculos(estado.atual, alterar(estado.atual))))
      if (proximo === estado.atual || !preservaBloqueios(estado.atual,proximo,alternandoBloqueio)) return estado
      return { anterior: [...estado.anterior.slice(-(LIMITE_DO_HISTORICO - 1)), estado.atual], atual: proximo, futuro: [] }
    })
    setMensagem('')
  }

  function desfazer() {
    setHistorico((estado) => estado.anterior.length === 0 ? estado : {
      anterior: estado.anterior.slice(0, -1),
      atual: estado.anterior[estado.anterior.length - 1],
      futuro: [estado.atual, ...estado.futuro],
    })
  }

  function refazer() {
    setHistorico((estado) => estado.futuro.length === 0 ? estado : {
      anterior: [...estado.anterior, estado.atual],
      atual: estado.futuro[0],
      futuro: estado.futuro.slice(1),
    })
  }

  useEffect(() => {
    function aoPressionar(evento: KeyboardEvent) {
      if (!(evento.ctrlKey || evento.metaKey) || evento.altKey || evento.key.toLowerCase() !== 'z') return
      const alvo = evento.target
      if (alvo instanceof HTMLElement && (alvo.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(alvo.tagName))) return
      evento.preventDefault()
      if (evento.shiftKey) refazer()
      else desfazer()
    }
    window.addEventListener('keydown', aoPressionar)
    return () => window.removeEventListener('keydown', aoPressionar)
  }, [])

  useEffect(() => {
    aoMudarAlteracoes?.(alterado)
  }, [alterado])

  useEffect(() => {
    if (!alterado) return
    const avisar = (evento: BeforeUnloadEvent) => { evento.preventDefault() }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [alterado])

  // Esc limpa a seleção (quando não se está digitando em um campo ou texto da prévia).
  useEffect(() => {
    function aoSair(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') return
      const alvo = evento.target
      if (alvo instanceof HTMLElement && (alvo.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(alvo.tagName))) return
      setSelecaoLote([])
      setSecaoId('')
      setComponenteId('')
    }
    window.addEventListener('keydown', aoSair)
    return () => window.removeEventListener('keydown', aoSair)
  }, [])

  // Ao escolher um elemento (por exemplo, ao adicioná-lo), a prévia rola até ele.
  useEffect(() => {
    if (!componenteId) return
    const alvo = moldura.current?.querySelector(`[data-cid="${CSS.escape(componenteId)}"]`)
    const produto = produtoSelecionado && alvo?.querySelector(`[data-produto="${CSS.escape(produtoSelecionado.produtoId)}"]`)
    ;(produto || alvo)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [componenteId, produtoSelecionado?.produtoId])

  // Ao escolher uma seção na lista, a prévia rola até ela.
  useEffect(() => {
    if (!secaoId) return
    moldura.current?.querySelector(`[id="${CSS.escape(secaoId)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [secaoId])

  const edicao: Edicao = {
    site,
    pagina,
    secao,
    componente,
    produtoId: produtoSelecionado?.produtoId,
    itemIndice: itemAlvo?.cid===componenteId?itemAlvo.indice:undefined,
    selecionarItem,
    abrirAjusteVisual: (sid,cid,rotulo)=>{
      if(cid&&elementoBloqueado(site,cid))return
      setParteFluxo(undefined);setItemAlvo(undefined);setProdutoAlvo(undefined);setSelecaoLote([]);setCamada(null)
      setSecaoId(sid);setComponenteId(cid);setAba('aparencia');setLateralRecolhida(false);setConfigurarNoCanvas(false)
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        const raiz=painelLateral.current
        const alvo=Array.from(raiz?.querySelectorAll<HTMLElement>('.aparencia legend,.aparencia .grupo>h3')??[]).find(el=>el.textContent?.trim()===rotulo||el.textContent?.trim().endsWith(rotulo))
        alvo?.scrollIntoView({block:'center',inline:'nearest'})
      }))
    },
    parteFluxo: parteFluxo?.cid===componenteId?parteFluxo.parte:undefined,
    selecionarParteFluxo: (sid,cid,parte)=>{
      if(elementoBloqueado(site,cid))return
      setParteFluxo({cid,parte});setItemAlvo(undefined);setProdutoAlvo(undefined);setSelecaoLote([]);setCamada(null)
      setSecaoId(sid);setComponenteId(cid);setAba(parte.startsWith('3d-')?'aparencia':'conteudo');setLateralRecolhida(false);setConfigurarNoCanvas(false)
    },
    selecionarProduto,
    atualizarSite,
    atualizarPagina: (alterar) => atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((item) => item.id === pagina?.id ? alterar(item) : item),
    })),
    atualizarSecao: (id, alterar) => atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((item) => item.id !== pagina?.id ? item : {
        ...item,
        secoes: item.secoes.map((itemSecao) => itemSecao.id === id ? alterar(itemSecao) : itemSecao),
      }),
    })),
    atualizarComponente: (id, alterar) => {
      if (!secao) return
      atualizarSite((atual) => ({
        ...atual,
        paginas: atual.paginas.map((item) => item.id !== pagina?.id ? item : {
          ...item,
          secoes: item.secoes.map((itemSecao) => itemSecao.id !== secao.id ? itemSecao : {
            ...itemSecao,
            componentes: alterarComponenteNaArvore(itemSecao.componentes, id, alterar),
          }),
        }),
      }))
    },
    selecionar: (novaSecao, novoComponente) => { setParteFluxo(undefined);setItemAlvo(undefined);setProdutoAlvo(undefined); const ids=pagina&&novoComponente?expandirGrupos(pagina,[novoComponente]):[];setSelecaoLote(ids.length>1?ids:[]); setCamada(null); setSecaoId(novaSecao); setComponenteId(novoComponente) },
    localizarNaPrevia: (novaSecao,novoComponente)=> {
      setParteFluxo(undefined);setItemAlvo(undefined);setProdutoAlvo(undefined);setSelecaoLote([]);setCamada(null);setSecaoId(novaSecao);setComponenteId(novoComponente)
      requestAnimationFrame(()=>{const el=Array.from(moldura.current?.querySelectorAll<HTMLElement>(novoComponente?'[data-cid]':'[data-sid]')??[]).find(n=>novoComponente?n.dataset.cid===novoComponente:n.dataset.sid===novaSecao);el?.scrollIntoView({block:'center',inline:'nearest'})})
    },
    definirPaginaId,
    irPara: irParaDestino,
  }

  // Cancelar descarta o que não foi salvo e volta ao último documento salvo, depois de confirmar.
  function cancelarAlteracoes() {
    if (!alterado) return
    if (!window.confirm('Descartar as alterações que ainda não foram salvas?')) return
    setHistorico({ anterior: [], atual: JSON.parse(textoSalvo) as WebsiteDocument, futuro: [] })
    setSecaoId('')
    setComponenteId('')
    setErro('')
    setMensagem('')
  }

  // Texto escrito direto na prévia: entra no histórico (desfazer/refazer) como qualquer outra alteração.
  function editarTexto(alvo: AlvoDeTexto, valor: string) {
    const rodapes={rodapeEsquerda:['esquerda',80],rodapeDireita:['direita',80],rodapeLema:['lema',120],rodapeComplemento:['complemento',40],rodapeAviso:['aviso',80]} as const
    const campoRodape=rodapes[alvo.campo as keyof typeof rodapes]
    if(campoRodape){const [chave,max]=campoRodape;atualizarSite(atual=>({...atual,rodape:{esquerda:'',direita:'',...atual.rodape,[chave]:valor.slice(0,max)}}));return}
    if(alvo.campo==='legendaDoSite'){atualizarSite(atual=>({...atual,legenda:valor.slice(0,80)}));return}
    if(alvo.campo==='chamadaDoSite'){atualizarSite(atual=>atual.chamada?{...atual,chamada:{...atual.chamada,texto:valor.slice(0,60)}}:atual);return}
    const limite = alvo.campo === 'nomeDoSite' || alvo.campo === 'tituloDaSecao' ? 120
      : alvo.campo === 'sobretituloDaSecao' || alvo.campo === 'chamadaDeRolagem' ? 80
      : alvo.campo === 'titulo' ? 160 : alvo.campo === 'texto' ? 10000 : alvo.campo === 'subtitulo' ? 300
      : alvo.campo === 'preco' ? 80 : 500
    // O corte não pode ser silencioso: quem colou um texto grande precisa saber que parte ficou de fora.
    // atualizarSite limpa a mensagem, por isso o aviso é definido depois da atualização.
    const avisarCorte = () => { if (valor.length > limite) setMensagem(`Este campo aceita até ${limite} caracteres. O texto foi reduzido.`) }
    if (alvo.campo === 'nomeDoSite') {
      atualizarSite((atual) => ({ ...atual, nome: valor.slice(0, 120) }))
      avisarCorte()
      return
    }
    atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((itemPagina) => itemPagina.id !== pagina?.id ? itemPagina : {
        ...itemPagina,
        secoes: itemPagina.secoes.map((itemSecao) => {
          if (itemSecao.id !== alvo.secaoId) return itemSecao
          const camposAcabamento = { rotuloNumerado: 40, rotuloSuperior: 60, barraInferior: 80, faixaEsquerda: 60, faixaDireita: 60 } as const
          const campoAcabamento = alvo.campo as keyof typeof camposAcabamento
          if (Object.prototype.hasOwnProperty.call(camposAcabamento, campoAcabamento)) return { ...itemSecao, estilo: { ...itemSecao.estilo, [campoAcabamento]: valor.slice(0, camposAcabamento[campoAcabamento]) } }
          if (alvo.campo === 'tituloDaSecao') return { ...itemSecao, titulo: valor.slice(0, 120) }
          if (alvo.campo === 'rotuloDoMenu') return {...itemSecao,rotuloDoMenu:valor.slice(0,40)}
           if (alvo.campo === 'sobretituloDaSecao') return { ...itemSecao, sobretitulo: valor.slice(0, 80) }
           if (alvo.campo === 'chamadaDeRolagem') {
             const atual=itemSecao.chamadaDeRolagem??(itemSecao.id==='acai-da-thais-inicio'?{texto:'Deslize para escolher',link:'#cardapio'}:{texto:'',link:''})
             return { ...itemSecao, chamadaDeRolagem: { ...atual, texto: valor.slice(0, 80) } }
           }
          return {
            ...itemSecao,
            componentes: alterarComponenteNaArvore(itemSecao.componentes, alvo.componenteId ?? '', (itemComponente) => {
              // Escrever na prévia tira o elemento da condição de "exemplo".
              // (A busca vale para elementos dentro de cartões, colunas etc.)
              if (alvo.campo === 'titulo') return atualizarConteudoDoComponente(itemComponente, { titulo: valor.slice(0, 160) })
              if (alvo.campo === 'texto') return atualizarConteudoDoComponente(itemComponente, { texto: valor.slice(0, 10000) })
              if (alvo.campo === 'subtitulo') return atualizarConteudoDoComponente(itemComponente, { subtitulo: valor.slice(0, 300) })
              if (alvo.campo === 'preco') return atualizarConteudoDoComponente(itemComponente, { preco: valor.slice(0, 80) })
              if (alvo.campo === 'abas') {
                try {
                  const novasAbas = JSON.parse(valor)
                  if (Array.isArray(novasAbas)) return atualizarConteudoDoComponente(itemComponente, { abas: novasAbas })
                } catch { /* JSON inválido, ignora */ }
                return itemComponente
              }
              if (alvo.campo === 'link') return atualizarConteudoDoComponente(itemComponente, { link: valor.slice(0, 2048) })
              const itens = [...itemComponente.itens]
              if (alvo.indice !== undefined && alvo.indice < itens.length) itens[alvo.indice] = valor.slice(0, 500)
              return atualizarConteudoDoComponente(itemComponente, { itens })
            }),
          }
        }),
      }),
    }))
    avisarCorte()
  }


  // ---------- ações feitas direto na prévia: mover, ajustar, trocar imagem e botões da barra contextual ----------
  function moverComponente(origem: { secaoId: string; componenteId: string }, destino: { secaoId: string; indice: number }) {
    if(elementoBloqueado(site,origem.componenteId)||selecaoBloqueada)return
    if(pagina&&selecaoLote.length>1&&selecaoLote.includes(origem.componenteId)){
      const ids=selecionadosDaPagina(pagina,selecaoLote).map(x=>x.componente.id)
      const nova=moverSelecao(pagina,ids,destino.secaoId,destino.indice)
      if(nova===pagina){setMensagem('Não foi possível mover o grupo. Confira o limite da seção.');return}
      atualizarSite(atual=>({...atual,paginas:atual.paginas.map(p=>p.id===pagina.id?nova:p)}))
      setSecaoId(destino.secaoId);setComponenteId(ids[0]);setSelecaoLote(ids)
      return
    }
    atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((itemPagina) => {
        if (itemPagina.id !== pagina?.id) return itemPagina
        // O elemento pode estar dentro de outro (cartão, colunas...); arrastado na prévia, ele sai de lá e vai para a seção.
        const lugar = localizarComponente(itemPagina.secoes.find((item) => item.id === origem.secaoId)?.componentes ?? [], origem.componenteId)
        const elemento = buscarComponente(itemPagina.secoes.find((item) => item.id === origem.secaoId)?.componentes ?? [], origem.componenteId)
        if (!elemento || !lugar) return itemPagina
        const semElemento = itemPagina.secoes.map((item) => item.id === origem.secaoId
          ? { ...item, componentes: removerComponenteDaArvore(item.componentes, elemento.id) }
          : item)
        const secoesNovas = semElemento.map((item) => item.id === destino.secaoId
          ? { ...item, componentes: inserirComponenteNaArvore(item.componentes, null, destino.indice, elemento) }
          : item)
        if (origem.secaoId === destino.secaoId && lugar.paiId === null && lugar.indice === destino.indice) return itemPagina
        return { ...itemPagina, secoes: secoesNovas }
      }),
    }))
    setSecaoId(destino.secaoId)
    setComponenteId(origem.componenteId)
  }

  function ajustarEstilo(idDaSecao: string, idDoComponente: string, parcial: Partial<EstiloDoSite>) {
    atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((itemPagina) => itemPagina.id !== pagina?.id ? itemPagina : {
        ...itemPagina,
        secoes: itemPagina.secoes.map((item) => item.id !== idDaSecao ? item : {
          ...item,
          componentes: alterarComponenteNaArvore(item.componentes, idDoComponente, (filho) => ({ ...filho, estilo: { ...filho.estilo, ...parcial } })),
        }),
      }),
    }))
  }

  function acaoDoElemento(acao: AcaoDoElemento, idDaSecao: string, idDoComponente: string | null) {
    if (acao === 'selecionar-pai') {
      // Dentro de um cartão, colunas etc., o "pai" é esse elemento; direto na seção, é a própria seção.
      const paiId = idDoComponente && secao ? localizarComponente(secao.componentes, idDoComponente)?.paiId : null
      setSecaoId(idDaSecao)
      setComponenteId(paiId ?? '')
      return
    }
    if (!idDoComponente) {
      edicao.atualizarPagina((atualPagina) => {
        const indice = atualPagina.secoes.findIndex((item) => item.id === idDaSecao)
        const secoes = [...atualPagina.secoes]
        if (indice < 0) return atualPagina
        if (acao === 'subir' || acao === 'descer') {
          const destino = indice + (acao === 'subir' ? -1 : 1)
          if (destino < 0 || destino >= secoes.length) return atualPagina
          ;[secoes[indice], secoes[destino]] = [secoes[destino], secoes[indice]]
        } else if (acao === 'duplicar') {
          const original = secoes[indice]
          secoes.splice(indice + 1, 0, {
            ...structuredClone(original),
            id: idNovo('secao'),
            componentes: original.componentes.map(copiaDoComponenteComIdsNovos),
          })
        } else if (acao === 'excluir') secoes.splice(indice, 1)
        else if (acao === 'ocultar') secoes[indice] = { ...secoes[indice], visivel: false }
        return { ...atualPagina, secoes }
      })
      if (acao === 'excluir' || acao === 'ocultar') { setSecaoId(''); setComponenteId('') }
      return
    }
    if (acao === 'alternar-livre') {
      const atual = secao ? buscarComponente(secao.componentes, idDoComponente)?.estilo?.posicaoLivre : undefined
      ajustarEstilo(idDaSecao, idDoComponente, atual ? { posicaoLivre: false, deslocamentoX: 0, deslocamentoY: 0 } : { posicaoLivre: true, deslocamentoX: 0, deslocamentoY: 0 })
      return
    }
    const secoes = pagina?.secoes ?? []
    const posicaoDaSecao = secoes.findIndex((item) => item.id === idDaSecao)
    const lista = secoes[posicaoDaSecao]?.componentes ?? []
    // O elemento pode estar dentro de outro: os irmãos dele são os filhos do pai, não a seção toda.
    const lugar = localizarComponente(lista, idDoComponente)
    if (!lugar) return
    const { paiId, irmaos, indice: posicao } = lugar
    if (acao === 'subir' || acao === 'descer') {
      const destino = posicao + (acao === 'subir' ? -1 : 1)
      if (destino >= 0 && destino < irmaos.length) {
        if (paiId) edicao.atualizarSecao(idDaSecao, (atual) => ({ ...atual, componentes: moverComponenteNaArvore(atual.componentes, idDoComponente, paiId, destino) }))
        else moverComponente({ secaoId: idDaSecao, componenteId: idDoComponente }, { secaoId: idDaSecao, indice: destino })
        return
      }
      // Na ponta da seção, o elemento passa para a seção vizinha (dentro de um cartão ele fica onde está).
      const vizinha = secoes[posicaoDaSecao + (acao === 'subir' ? -1 : 1)]
      if (vizinha && !paiId) moverComponente({ secaoId: idDaSecao, componenteId: idDoComponente }, { secaoId: vizinha.id, indice: acao === 'subir' ? vizinha.componentes.length : 0 })
      return
    }
    if (acao === 'duplicar') {
      const original = irmaos[posicao]
      const copia = { ...copiaDoComponenteComIdsNovos(original), titulo: original.titulo ? `${original.titulo} (cópia)` : '' }
      edicao.atualizarSecao(idDaSecao, (atual) => ({ ...atual, componentes: inserirComponenteNaArvore(atual.componentes, paiId, posicao + 1, copia) }))
      setComponenteId(copia.id)
      return
    }
    if (acao === 'excluir') {
      edicao.atualizarSecao(idDaSecao, (atual) => ({ ...atual, componentes: removerComponenteDaArvore(atual.componentes, idDoComponente) }))
      setComponenteId('')
    }
  }

  async function trocarImagem(alvo: AlvoDeImagem, arquivo: File | null) {
    if (!arquivo && alvo.acao !== 'remover') return
    let endereco = ''
    if (arquivo) {
      try {
        // Foto de pessoa da equipe vai inteira para o banco (a linha da equipe guarda só o endereço); o resto segue reduzido.
        const daEquipe = alvo.campo === 'midia' && alvo.indice >= 0 && site.paginas.some((p) => p.secoes.some((sec) => todosOsComponentes(sec.componentes).some((c) => c.id === alvo.componenteId && c.tipo === 'equipe')))
        endereco = daEquipe ? referenciaDaMidia((await enviarMidia(arquivo)).midia) : await importarImagem(arquivo)
        setErro('')
      } catch (falha) {
        setErro(falha instanceof Error ? falha.message : 'Não foi possível importar a imagem.')
        return
      }
    }
    if(alvo.campo==='novaImagem'){
      if(!endereco)return
      const novo={...criarComponente('imagem'),midia:endereco,titulo:'',exemplo:false}
      atualizarSite(atual=>({...atual,paginas:atual.paginas.map(p=>p.id!==pagina?.id?p:{...p,secoes:p.secoes.map(s=>s.id!==alvo.secaoId?s:{...s,componentes:s.componentes.length<100&&p.secoes.reduce((n,x)=>n+todosOsComponentes(x.componentes).length,0)<300?[...s.componentes,novo]:s.componentes})})}))
      setSelecaoLote([]);setSecaoId(alvo.secaoId);setComponenteId(novo.id)
      return
    }
    if (alvo.campo === 'logo') {
      atualizarSite((atual) => ({ ...atual, logo: endereco }))
      return
    }
    // Fundo próprio da seção: a foto vira o fundo dela (ou volta a herdar o do site se for removida).
    if (alvo.campo === 'fundoDaSecao') {
      atualizarSite((atual) => {
        const trocado: WebsiteDocument = {
          ...atual,
          paginas: atual.paginas.map((itemPagina) => itemPagina.id !== pagina?.id ? itemPagina : {
            ...itemPagina,
            secoes: itemPagina.secoes.map((item) => {
              if (item.id !== alvo.secaoId) return item
              if (!endereco) {
                const { tipoDeFundo, imagemDeFundo, corSobreposta, opacidadeSobreposta, ...resto } = item.estilo ?? {}
                void tipoDeFundo; void imagemDeFundo; void corSobreposta; void opacidadeSobreposta
                return { ...item, estilo: resto }
              }
              return { ...item, estilo: { ...item.estilo, tipoDeFundo: 'imagem', imagemDeFundo: endereco } }
            }),
          }),
        }
        // Foto nova pode deixar o texto ilegível: o texto da seção acompanha sozinho.
        return acompanharFundo(trocado)
      })
      return
    }
    atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((itemPagina) => itemPagina.id !== pagina?.id ? itemPagina : {
        ...itemPagina,
        secoes: itemPagina.secoes.map((item) => item.id !== alvo.secaoId ? item : {
          ...item,
          componentes: alterarComponenteNaArvore(item.componentes, alvo.componenteId ?? '', (filho) => {
            if (alvo.acao === 'adicionar') {
              if (!endereco) return filho
              return atualizarConteudoDoComponente(filho, { itens: [...filho.itens, endereco] })
            }
            if (filho.tipo === 'equipe' && alvo.indice >= 0) {
              // Foto de uma pessoa da equipe: só a 4ª coluna da linha dela muda.
              return atualizarConteudoDoComponente(filho, { itens: filho.itens.map((valor, posicao) => posicao === alvo.indice ? escreverPessoa({ ...lerPessoa(valor), foto: alvo.acao === 'remover' ? '' : endereco }) : valor) })
            }
            if (alvo.acao === 'remover') {
              return alvo.indice >= 0
                ? { ...filho, itens: filho.itens.filter((_, posicao) => posicao !== alvo.indice) }
                : { ...filho, midia: '' }
            }
            if (alvo.indice >= 0) {
              const itens = filho.itens.map((valor, posicao) => posicao === alvo.indice ? endereco : valor)
              return atualizarConteudoDoComponente(filho, { itens })
            }
            return atualizarConteudoDoComponente(filho, { midia: endereco })
          }),
        }),
      }),
    }))
  }

  // Salvar grava só o rascunho; Publicar grava e também atualiza o site que os visitantes veem.
  // Devolve o site salvo, ou null quando não foi possível salvar (quem chama decide o que fazer).
  async function gravar(publicar: boolean, automatico = false): Promise<MeuPortfolio | null> {
    setSalvando(true)
    setErro('')
    if (!automatico) setMensagem('')
    try {
      const atualizado = await salvarMeuPortfolio(portfolio, site, publicar)
      aoSalvar(atualizado)
      // Elementos que ainda são exemplo não vão ao ar: sem conteúdo próprio, a página pública fica em branco.
      const temConteudoProprio = site.paginas.some((itemPagina) => itemPagina.secoes.some((itemSecao) =>
        itemSecao.visivel !== false && todosOsComponentes(itemSecao.componentes, false).length > 0))
      adotarComoSalvo(atualizado, site)
      setMensagem(automatico
        ? 'Conexão restabelecida: seu rascunho foi salvo. Para publicar, clique em Publicar.'
        : publicar
          ? `Alterações salvas e publicadas.${temConteudoProprio ? '' : ' Atenção: o site ainda não tem conteúdo próprio, então a página pública aparece vazia. Escreva ou importe algo nos elementos de exemplo.'}`
          : 'Rascunho salvo. O site publicado não mudou.')
      return atualizado
    } catch (falha) {
      if (falha instanceof AssinaturaNecessariaError) { await salvarRascunhoEOferecerPlano(); return null }
      if (falha instanceof ContaSuspensaError) { await salvarRascunhoDeContaSuspensa(falha.message); return null }
      if (falha instanceof ServicoIndisponivelError) {
        // Grava a cópia local agora, sem esperar o temporizador: a mensagem abaixo só é verdade se ela existir.
        guardarRascunho(portfolio.endereco, portfolio.revisao, JSON.stringify(site))
        setSemConexao(true)
        setTentativa((atual) => atual + 1)
        setErro(publicar
          ? 'O serviço está temporariamente indisponível, então nada foi publicado. Suas alterações estão guardadas neste aparelho e o rascunho será salvo assim que a conexão voltar; depois clique em Publicar.'
          : 'O serviço está temporariamente indisponível. Suas alterações estão guardadas neste aparelho e a tela tentará salvar de novo sozinha.')
        return null
      }
      if (falha instanceof ConflitoDeRevisaoError) { await tratarConflito(); return null }
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar as alterações.')
      return null
    } finally {
      setSalvando(false)
    }
  }

  // Tudo que o servidor confirmou vira a nova base: some a cópia local, o aviso de falha e o conflito.
  function adotarComoSalvo(servidor: MeuPortfolio, doc: WebsiteDocument) {
    const salvo = servidor.conteudo.website ?? doc
    setHistorico({ anterior: [], atual: salvo, futuro: [] })
    setTextoSalvo(JSON.stringify(salvo))
    apagarRascunho(servidor.endereco)
    setRascunhoDeOutraRevisao(null)
    setRecuperado(null)
    setSemConexao(false)
    setTentativa(0)
    setConflito(null)
  }

  // A revisão mudou: confere o que o servidor tem. Se já for exatamente a edição (resposta perdida numa
  // tentativa anterior), está tudo salvo. Se for outra coisa, a pessoa decide; nada é sobrescrito sozinho.
  async function tratarConflito() {
    try {
      const servidor = await buscarMeuPortfolio(portfolio.endereco)
      if (!servidor) return setErro('Não foi possível conferir a versão salva no servidor. Entre novamente e tente de novo.')
      if (JSON.stringify(servidor.conteudo.website) === JSON.stringify(site)) {
        aoSalvar(servidor)
        adotarComoSalvo(servidor, site)
        setMensagem('Suas alterações já estavam salvas no servidor.')
        return
      }
      setSemConexao(false)
      setTentativa(0)
      setConflito(servidor)
    } catch (falha) {
      if (falha instanceof ServicoIndisponivelError) {
        setSemConexao(true)
        setTentativa((atual) => atual + 1)
        setErro('O serviço está temporariamente indisponível. Suas alterações estão guardadas neste aparelho.')
        return
      }
      throw falha
    }
  }

  // Conflito resolvido a favor do servidor: a edição local é descartada de propósito, por escolha da pessoa.
  function usarVersaoDoServidor() {
    if (!conflito) return
    aoSalvar(conflito)
    adotarComoSalvo(conflito, site)
    setMensagem('Você está vendo a versão mais recente do servidor. Suas alterações locais foram descartadas.')
  }

  // Conflito resolvido a favor da edição local: regrava como rascunho em cima da revisão atual do servidor.
  async function sobrescreverComMinhaVersao() {
    if (!conflito) return
    setSalvando(true)
    try {
      const atualizado = await salvarMeuPortfolio(conflito, site, false)
      aoSalvar(atualizado)
      adotarComoSalvo(atualizado, site)
      setMensagem('Sua versão foi salva no lugar da que estava no servidor (como rascunho).')
    } catch (falha) {
      if (falha instanceof ConflitoDeRevisaoError) return await tratarConflito()
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar as alterações.')
    } finally {
      setSalvando(false)
    }
  }

  function restaurarRascunhoAntigo() {
    if (!rascunhoDeOutraRevisao) return
    setHistorico({ anterior: [], atual: JSON.parse(rascunhoDeOutraRevisao.texto) as WebsiteDocument, futuro: [] })
    setRascunhoDeOutraRevisao(null)
  }

  function descartarRascunhoAntigo() {
    apagarRascunho(portfolio.endereco)
    setRascunhoDeOutraRevisao(null)
  }

  // Conta suspensa: o rascunho é salvo e a pessoa entende o motivo, sem ser levada a contratar plano (não resolveria).
  async function salvarRascunhoDeContaSuspensa(mensagemDaApi: string) {
    try {
      const rascunho = await salvarMeuPortfolio(portfolio, site, false)
      aoSalvar(rascunho)
      adotarComoSalvo(rascunho, site)
      setErro(`Rascunho salvo. ${mensagemDaApi}`)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o rascunho.')
    }
  }

  // Sem assinatura a API recusa publicar e não grava nada: aqui o rascunho é preservado e a pessoa vê como contratar.
  async function salvarRascunhoEOferecerPlano() {
    try {
      const rascunho = await salvarMeuPortfolio(portfolio, site, false)
      aoSalvar(rascunho)
      adotarComoSalvo(rascunho, site)
      setMensagem('Rascunho salvo. Para publicar, contrate um plano ou peça a liberação à administração.')
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o rascunho.')
    }
    setContratando(true)
  }

  const nadaParaPublicar = portfolio.publicado && !portfolio.alteracoesNaoPublicadas && !alterado
  const situacaoDoSite = !portfolio.publicado
    ? 'Rascunho · ainda não publicado'
    : portfolio.alteracoesNaoPublicadas || alterado ? 'Rascunho com alterações não publicadas' : 'Publicado'

  const dispositivos = [
    { modo: 'computador', rotulo: 'Computador', icone: '▭' },
    { modo: 'tablet', rotulo: 'Tablet', icone: '◫' },
    { modo: 'celular', rotulo: 'Celular', icone: '▯' },
  ] as const

  const conteudoDaPrevia = <>
    <RenderizadorDeSite
      key={previsualizandoPublicacao ? 'publicacao' : 'edicao'}
      site={site}
      modoEdicao={!previsualizandoPublicacao}
      paginaId={previsualizandoPublicacao ? undefined : pagina?.id}
      secaoSelecionada={previsualizandoPublicacao ? undefined : secaoId}
      componenteSelecionado={previsualizandoPublicacao ? undefined : componenteId}
      aoSelecionarCamada={previsualizandoPublicacao ? undefined : selecionarCamada}
      aoSelecionarSecao={previsualizandoPublicacao ? undefined : (id) => { edicao.selecionar(id, ''); setRegiaoConteudo(null); setLateralRecolhida(false); setConfigurarNoCanvas(false); if(aba!=='aparencia')setAba('conteudo') }}
      aoSelecionarComponente={previsualizandoPublicacao ? undefined : (idDaSecao, idDoComponente) => { edicao.selecionar(idDaSecao, idDoComponente); setRegiaoConteudo(null); setLateralRecolhida(false); setConfigurarNoCanvas(false); if(aba!=='aparencia')setAba('conteudo') }}
      aoSelecionarParteFluxo={previsualizandoPublicacao ? undefined : edicao.selecionarParteFluxo}
      produtoSelecionado={previsualizandoPublicacao ? undefined : produtoSelecionado}
      aoSelecionarProduto={previsualizandoPublicacao ? undefined : selecionarProduto}
      aoAcaoProduto={previsualizandoPublicacao ? undefined : acaoProduto}
      aoEditarTexto={previsualizandoPublicacao ? undefined : editarTexto}
    />
  </>
  const ferramentasDaEdicao = !previsualizandoPublicacao && <PreviaInterativa
    ocultarBarra={Boolean(produtoSelecionado || itemAlvo?.cid===componenteId)}
    moldura={moldura}
    site={site}
    paginaId={pagina?.id}
    secaoId={secaoId}
    componenteId={componenteId}
    aoSelecionar={(idDaSecao, idDoComponente) => edicao.selecionar(idDaSecao, idDoComponente)}
    selecaoLote={selecionados.length>1?selecionados.map(x=>x.componente.id):[]}
    bloqueado={selecaoBloqueada}
    aoDeslocarLote={dispositivo==='computador'&&!selecaoBloqueada?deslocarLote:undefined}
    aoMover={moverComponente}
    aoAjustarEstilo={ajustarEstilo}
    aoAcao={acaoDoElemento}
    aoImagem={(alvo, arquivo) => { void trocarImagem(alvo, arquivo) }}
    aoConfigurar={()=>{setConfigurarSiteInteiro(false);setConfigurarNoCanvas(v=>!v)}}
  />
  return (
    <main className={`site-editor site-editor--${dispositivo}${aba === 'ia' ? ' site-editor--ia' : ''}${previsualizandoPublicacao ? ' site-editor--previsualizacao' : ''}`} data-modo-compacto={modoCompacto} data-tema={tema} data-lateral={lateralRecolhida && aba !== 'ia' ? 'recolhida' : 'aberta'} style={{'--largura-lateral':larguraLateral+'px',} as CSSProperties}>
      {/* Sem este atalho, quem usa só o teclado passa por todos os links da prévia antes de chegar ao painel. */}
      {aba !== 'ia' && !previsualizandoPublicacao && <a className="site-editor__pular" href="#painel-de-edicao" onClick={(evento) => { evento.preventDefault(); document.getElementById('painel-de-edicao')?.focus() }}>Ir para o painel de edição</a>}
      {aba !== 'ia' && !previsualizandoPublicacao && (
        <nav className="site-editor__modo-compacto" aria-label="Espaço de trabalho">
          <button type="button" aria-pressed={modoCompacto === 'edicao' && !lateralRecolhida} onClick={() => escolherModoCompacto('edicao')}>Editar</button>
          <button type="button" aria-pressed={modoCompacto === 'dividida' && !lateralRecolhida} onClick={() => escolherModoCompacto('dividida')}>Dividir</button>
          <button type="button" aria-pressed={modoCompacto === 'previa' || lateralRecolhida} onClick={() => escolherModoCompacto('previa')}>Canvas</button>
        </nav>
      )}

      {aba !== 'ia' && (
        <section className="site-editor__previa" aria-label="Prévia do site">
          {perfil ? <EmuladorDeDispositivos perfil={perfil} moldura={moldura}>
            {conteudoDaPrevia}{ferramentasDaEdicao}
          </EmuladorDeDispositivos> : <>
            <div className="site-editor__moldura" ref={moldura}>{conteudoDaPrevia}</div>
            {ferramentasDaEdicao}
          </>}
          {configurarNoCanvas && !previsualizandoPublicacao && <div ref={dialogoCanvas} className="site-editor__config-canvas" role="dialog" aria-label="Configurações no site" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setConfigurarNoCanvas(false)}}}><header><strong>{configurarSiteInteiro?'Site e páginas':componente?.titulo || secao?.titulo || "Configurações do site"}</strong><button type="button" aria-label="Fechar configurações" onClick={()=>setConfigurarNoCanvas(false)}>×</button></header><PainelDeConteudo edicao={configurarSiteInteiro?{...edicao,componente:undefined,selecionar:(sid,cid)=>{if(cid)setConfigurarSiteInteiro(false);edicao.selecionar(sid,cid)},localizarNaPrevia:(sid,cid)=>{if(cid)setConfigurarSiteInteiro(false);(edicao.localizarNaPrevia??edicao.selecionar)(sid,cid)}}:edicao} aoErrar={setErro}/></div>}
          <div className="site-editor__ferramentas" role="toolbar" aria-label="Ferramentas da prévia">
            {!previsualizandoPublicacao && <button type="button" className="site-editor__alternar-lateral" aria-label={lateralRecolhida ? "Expandir painel" : "Recolher painel"} aria-expanded={!lateralRecolhida} onClick={recolherLateral} title={lateralRecolhida?"Expandir painel":"Recolher painel"}>{lateralRecolhida?"‹":"›"}</button>}
            {!previsualizandoPublicacao && <button type="button" aria-label="Configurações do site e páginas" title="Configurações do site e páginas" onClick={()=>{setConfigurarSiteInteiro(true);setConfigurarNoCanvas(v=>!v)}}>⚙</button>}
            {!previsualizandoPublicacao && (
              <div role="group" aria-label="Histórico de alterações">
                <button type="button" onClick={desfazer} disabled={!historico.anterior.length} title="Desfazer (Ctrl+Z)" aria-label="Desfazer">↶</button>
                <button type="button" onClick={refazer} disabled={!historico.futuro.length} title="Refazer (Ctrl+Shift+Z)" aria-label="Refazer">↷</button>
              </div>
            )}
            <div role="group" aria-label="Modo de visualização">
              <button
                type="button"
                aria-label={previsualizandoPublicacao ? 'Voltar à edição' : 'Ver prévia da publicação'}
                title={previsualizandoPublicacao ? 'Voltar à edição' : 'Ver prévia da publicação'}
                onClick={() => setPrevisualizandoPublicacao(!previsualizandoPublicacao)}
              >{previsualizandoPublicacao ? '✎' : '◉'}</button>
            </div>
            <div role="group" aria-label="Tamanho da prévia">
              {perfil && <span className="site-editor__resolucao">{perfil.largura} × {perfil.altura}</span>}
              {dispositivos.map((item) => (
                <div key={item.modo} className="site-editor__dispositivo" onMouseEnter={() => setMenuDispositivo(item.modo)} onMouseLeave={() => setMenuDispositivo(null)} onBlur={(evento) => { if (!evento.currentTarget.contains(evento.relatedTarget)) setMenuDispositivo(null) }} onKeyDown={(evento) => { if (evento.key === 'Escape') setMenuDispositivo(null) }}>
                  <button type="button" aria-pressed={dispositivo === item.modo} aria-expanded={menuDispositivo === item.modo} aria-label={item.rotulo} title={item.rotulo} onFocus={() => setMenuDispositivo(item.modo)} onClick={() => { setDispositivo(item.modo); setMenuDispositivo(item.modo) }}>{item.icone}</button>
                  {menuDispositivo === item.modo && <div className="site-editor__perfis" role="group" aria-label={`Tamanhos de ${item.rotulo}`}>
                    {item.modo === 'computador' && <button type="button" onClick={() => setDispositivo('computador', null)}>Ajustar à área</button>}
                    {PERFIS[item.modo].map((opcao) => <button type="button" key={opcao.id} aria-pressed={perfil?.id === opcao.id} onClick={() => setDispositivo(item.modo, opcao)}><span>{opcao.nome}</span><small>{opcao.largura} × {opcao.altura}</small></button>)}
                  </div>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {aba !== 'ia' && !previsualizandoPublicacao && !lateralRecolhida && <div className="site-editor__divisor" role="separator" aria-label="Redimensionar painel lateral" aria-orientation="vertical" aria-valuemin={300} aria-valuemax={720} aria-valuenow={larguraLateral} tabIndex={0}
        onPointerDown={e=>{if(e.button!==0)return; e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);arrasteLateral.current={x:e.clientX,largura:e.currentTarget.nextElementSibling?.getBoundingClientRect().width??larguraLateral}}}
        onPointerMove={e=>{const a=arrasteLateral.current;if(a)ajustarLateral(a.largura+a.x-e.clientX)}}
        onPointerUp={()=>{arrasteLateral.current=null}} onPointerCancel={()=>{arrasteLateral.current=null}} onLostPointerCapture={()=>{arrasteLateral.current=null}}
        onDoubleClick={recolherLateral}
        onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();ajustarLateral(larguraLateral+(e.key==='ArrowLeft'?20:-20))}else if(e.key==='Enter'){e.preventDefault();recolherLateral()}}}
        title="Arraste para redimensionar; clique duplo para recolher"><span aria-hidden="true">‹›</span></div>}
      <aside id="painel-de-edicao" tabIndex={-1} className="site-editor__lateral" aria-label="Área de edição">
        <header className="site-editor__cabecalho">
          <MarcaPrumo compacta />
          <div>
            <small>MEU SITE</small>
            <h1>{site.nome || 'Seu site'}</h1>
            {salvando
              ? <p className="site-editor__situacao" role="status" data-estado-salvamento="salvando">Salvando…</p>
              : semConexao
                ? <p className="site-editor__pendente" role="status" data-estado-salvamento="falha">● Falha ao salvar · guardado neste aparelho</p>
                : alterado
                  ? <p className="site-editor__pendente" role="status" data-estado-salvamento="pendente">● Alterações não salvas</p>
                  : <p className="site-editor__situacao" data-estado-salvamento="salvo">{situacaoDoSite}</p>}
          </div>
        </header>

        <EnderecoDoSite portfolio={portfolio} temAlteracoesNaoSalvas={alterado} salvarRascunho={() => gravar(false)} aoAlterado={aoSalvar} />

        <nav className="site-editor__abas" aria-label="Áreas do editor">
          {(['conteudo', 'aparencia', 'ia', 'publicacao'] as const).map((item) => (
            <button key={item} type="button" aria-pressed={aba === item} onClick={() => setAba(item)}>
              <svg className="site-editor__aba-icone" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={ICONE_DA_ABA[item]} /></svg>
              <span className="site-editor__aba-numero" aria-hidden="true">{NUMERO_DA_ABA[item]}</span> {item === 'conteudo' ? 'Conteúdo' : item === 'aparencia' ? 'Aparência' : item === 'ia' ? 'Assistente' : 'Publicação'}
            </button>
          ))}
        </nav>
        {aba==='ia'&&<details className="editor-ferramenta-geracao"><summary>Criar site com IA</summary><Suspense fallback={<p role="status">Carregando opcoes...</p>}><PainelDeGeracaoIA edicao={edicao} aoInserir={()=>setAba('conteudo')}/></Suspense></details>}
        {aba==='aparencia'&&<button type="button" className="editor-busca-global" aria-label="Buscar ou criar recurso" onClick={()=>{setCamada(null);setAba('conteudo');requestAnimationFrame(()=>requestAnimationFrame(()=>document.getElementById('busca-universal-editor')?.focus()))}}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg> Buscar ou criar</button>}

        {aba!=='ia'&&!previsualizandoPublicacao&&<>
          {!previsualizandoPublicacao&&<div className="site-editor__selecao-lote" role="group" aria-label="Operações de seleção">
            <button type="button" title="Selecionar todos os elementos (Ctrl+A)" aria-label="Selecionar todos os elementos" onClick={()=>{selecionarTudo();moldura.current?.focus({preventScroll:true})}}>□</button>
            <button type="button" aria-label="Copiar seleção" title="Copiar seleção (Ctrl+C)" disabled={!selecionados.length} onClick={()=>copiarLote()}>▣</button>
            <button type="button" aria-label="Colar seleção" title="Colar seleção (Ctrl+V)" disabled={!copiaLote.length} onClick={()=>colarLote()}>▤</button>
            <button type="button" aria-label="Seleção por retângulo" title="Arraste um retângulo sobre os elementos" aria-pressed={modoRetangulo} onClick={()=>setModoRetangulo(v=>!v)}>▧</button>
            {selecionados.length>1&&!selecaoBloqueada&&<button type="button" aria-label="Agrupar seleção" onClick={()=>agruparOuSeparar()}>Agrupar</button>}
            {!selecaoBloqueada&&selecionados.some(x=>x.componente.grupoEdicao)&&<button type="button" aria-label="Desagrupar seleção" onClick={()=>agruparOuSeparar(true)}>Desagrupar</button>}
            {selecaoLote.length>0&&<><span role="status">{selecionados.length} selecionado(s)</span><button type="button" aria-label="Limpar seleção" onClick={()=>{setSelecaoLote([]);setComponenteId('');setSecaoId('')}}>×</button></>}
            {!selecaoBloqueada&&selecionados.length>1&&dispositivo==='computador'&&new Set(selecionados.map(s=>s.secaoId)).size===1&&<select aria-label="Alinhar e distribuir seleção" value="" onChange={e=>{if(e.target.value)alinharLote(e.target.value as AcaoDeAlinhamento)}}><option value="">Alinhar…</option><option value="esquerda">À esquerda</option><option value="centro-x">Centro horizontal</option><option value="direita">À direita</option><option value="topo">Ao topo</option><option value="centro-y">Centro vertical</option><option value="base">À base</option>{selecionados.length>2&&<><option value="distribuir-x">Distribuir horizontal</option><option value="distribuir-y">Distribuir vertical</option></>}</select>}
            {!selecaoBloqueada&&selecaoLote.length>1&&<select aria-label="Mover seleção para seção" value="" onChange={e=>{if(e.target.value)moverComponente({secaoId,componenteId},{secaoId:e.target.value,indice:pagina?.secoes.find(s=>s.id===e.target.value)?.componentes.length??0})}}><option value="">Mover para…</option>{pagina?.secoes.map(s=><option key={s.id} value={s.id}>{s.titulo||'Seção'}</option>)}</select>}
          </div>}
          <PainelDeCamadas edicao={edicao} aoBloquear={alternarBloqueio}/>
        </>}
        <div ref={painelLateral} className="site-editor__corpo-lateral">
          <section className="site-editor__painel" aria-label={aba === 'conteudo' ? 'Conteúdo' : aba === 'aparencia' ? 'Aparência' : aba==='publicacao'?'Publicação':'Inteligência artificial'}>
            {!previsualizandoPublicacao&&!configurarNoCanvas&&(aba==='conteudo'||aba==='aparencia')&&<p className="dica" role="status">{componente?(componente.titulo||'Elemento selecionado')+' · '+(aba==='conteudo'?'Edite os dados do elemento abaixo. Use Aparência para os estilos.':'Ajuste o visual do elemento selecionado.'):secao?(secao.titulo||'Seção selecionada')+' · Selecione um elemento na prévia ou nas camadas.':'Clique em um elemento da página para editar. Conteúdo altera os dados; Aparência altera o visual.'}</p>}
            {aba==='conteudo'&&!camada&&!configurarNoCanvas&&!previsualizandoPublicacao&&!secao&&!componente&&site.paginas.some(p=>p.secoes.length>0)&&<ConteudoGlobal edicao={edicao} regiao={regiaoConteudo} aoSelecionar={setRegiaoConteudo} aoErrar={setErro}/>}
            {aba==='conteudo'&&!camada&&!configurarNoCanvas&&!previsualizandoPublicacao&&secao&&!componente&&<ConteudoDaSecao edicao={edicao}/>}
            {aba==='conteudo'&&!camada&&!configurarNoCanvas&&!previsualizandoPublicacao&&componente&&!elementoBloqueado(site,componente.id)&&<PropriedadesDoElemento key={'conteudo:'+componente.id} compacto edicao={edicao} componente={componente} aoErrar={setErro}/>}
            {aba === 'aparencia' && !camada && !configurarNoCanvas && !previsualizandoPublicacao && componente?.tipo==='cardapio' && !elementoBloqueado(site,componente.id) && componente.cardapio?.produtos.filter(p=>p.id===edicao.produtoId).map(p=><Suspense fallback={<p role="status">Carregando opcoes...</p>}><AparenciaDoProduto key={p.id} edicao={edicao} produto={p}/></Suspense>)}
            {aba !== 'ia' && !previsualizandoPublicacao && componente && ['cardapio','whatsapp'].includes(componente.tipo) && !camada && !configurarNoCanvas && <Suspense fallback={<p role="status">Carregando opcoes...</p>}><FluxoComercialDoSite key={paginaId} edicao={edicao}/></Suspense>}
            {aba !== 'ia' && componente && ['cardapio','whatsapp'].includes(componente.tipo) && !camada && !configurarNoCanvas && !elementoBloqueado(site, componente.id) && <div className="editor-produtos-cardapio" aria-label="Produtos do elemento selecionado"><PainelDeRecursos key={componente.id} edicao={edicao} componente={componente} aoErrar={setErro}/></div>}
            {aba==='conteudo'&&!previsualizandoPublicacao&&componente?.tipo==='missoes'&&!camada&&!configurarNoCanvas&&!elementoBloqueado(site,componente.id)&&<PainelDeRecursos key={'missoes:'+componente.id} edicao={edicao} componente={componente} aoErrar={setErro}/>}
            {aba === 'conteudo' && !previsualizandoPublicacao && componente?.tipo==='fluxo' && !camada && !configurarNoCanvas && !elementoBloqueado(site, componente.id) && <section aria-label="Composicao do movimento continuo"><PainelDeRecursos key={componente.id} edicao={edicao} componente={componente} aoErrar={setErro}/></section>}
            {aba === 'conteudo' && !previsualizandoPublicacao && componente && !camada && !configurarNoCanvas && !elementoBloqueado(site, componente.id) && <PainelDeItens key={'itens:'+componente.id} edicao={edicao} aoErrar={setErro}/>}
            {aba !== 'ia' && aba !== 'publicacao' && !camada && (secaoId || aba === 'aparencia') && <InspetorVisual somenteVisual={aba==='conteudo'} edicao={edicao} aoReproduzir={reproduzirMovimento} aoReproduzirCena={reproduzirCena} aoDispositivo={d=>setDispositivo(d)} aoAparencia={aba === 'conteudo' ? () => setAba('aparencia') : undefined} aoConteudo={aba === 'aparencia' ? editarNoSite : undefined} />}
            {aba === 'conteudo' && <><div className="editor-paginas-visuais"><select aria-label="Página atual" value={pagina?.id??''} onChange={e=>{edicao.definirPaginaId(e.target.value);edicao.selecionar('','')}}>{site.paginas.map(p=><option key={p.id} value={p.id}>{p.titulo||'Página'}</option>)}</select><button type="button" aria-label="Gerenciar páginas e seções" onClick={()=>{setConfigurarSiteInteiro(true);setConfigurarNoCanvas(v=>!v)}}>☷</button></div>{Boolean(pagina?.secoes.length)&&<div className="editor-navegar-secoes"><TrilhoVisual rotulo="Seções desta página" classe="editor-trilho-secoes">{pagina?.secoes.map(s=><button type="button" key={s.id} aria-pressed={secaoId===s.id} onClick={()=>edicao.localizarNaPrevia?.(s.id,'')} title={s.titulo||'Seção'}>{s.titulo||'Seção'}</button>)}</TrilhoVisual></div>}{!configurarNoCanvas&&site.tipo==='branco'&&site.paginas.every(p=>p.secoes.length===0)&&<PainelDeConteudo somenteModelos edicao={edicao} aoErrar={setErro}/>}<BibliotecaRapida edicao={edicao} aoConteudo={()=>setAba('conteudo')} aoMovimento={abrirMovimento}/></>}
            {aba === 'aparencia' && <><div className="editor-camadas"><h3>Camadas</h3><TrilhoVisual rotulo="Camadas do site" classe="editor-trilho-secoes"><button type="button" aria-pressed={camada==='fundo'&&!secao} onClick={()=>selecionarCamada('','fundo')}>Fundo do site</button><button type="button" aria-pressed={camada==='particulas'&&!secao} onClick={()=>selecionarCamada('','particulas')}>Partículas do site</button>{secao&&<><button type="button" aria-pressed={camada==='fundo'} onClick={()=>selecionarCamada(secao.id,'fundo')}>Fundo da seção</button><button type="button" aria-pressed={camada==='particulas'} onClick={()=>selecionarCamada(secao.id,'particulas')}>Partículas da seção</button></>}</TrilhoVisual>{camada&&<><label className="campo">Editar camada de<select aria-label="Alvo da camada visual" value={secao?.id??''} onChange={e=>{const id=e.target.value;selecionarCamada(id,camada);rolarAteDestino(id,'')}}><option value="">Site inteiro</option>{pagina?.secoes.map(s=><option key={s.id} value={s.id}>{s.titulo||'Seção'}</option>)}</select></label><button type="button" className="inspetor-reset" onClick={()=>setCamada(null)}>Todos os ajustes</button></>}{pagina?.secoes.flatMap(s=>todosOsComponentes(s.componentes).filter(c=>c.tipo==='marca-animada').map(c=><button key={c.id} type="button" className="inspetor-reset" aria-pressed={componenteId===c.id&&!camada} onClick={()=>{edicao.abrirAjusteVisual?.(s.id,c.id,'Este elemento');rolarAteDestino(s.id,c.id)}}>Editar marca animada · {s.titulo||'Seção'}</button>))}</div><Suspense fallback={<p role="status">Carregando opcoes...</p>}><PainelDeAparencia edicao={edicao} aoErrar={setErro} camada={camada}/></Suspense></>}
            {aba === 'publicacao' && <Suspense fallback={<p role="status">Carregando publicação...</p>}><PainelDePublicacao portfolio={portfolio} salvarRascunho={() => gravar(false)} aoAlterado={aoSalvar} /></Suspense>}
            {(aba === 'ia' || iaPreaquecida) && (
              <div className={`site-editor__ia${aba === 'ia' ? '' : ' site-editor__ia--escondida'}${fluxoAberto && aba === 'ia' ? ' site-editor__ia--tela-cheia' : ''}`}>
                {!iaCarregada && (
                  <div className="site-editor__ia-carregando" role="status">
                    <span className="site-editor__ia-giro" aria-hidden="true" />
                    <strong>Carregando o Assistente…</strong>
                    <small>Fluxos, personagens e conversas já estão a caminho.</small>
                  </div>
                )}
                <iframe
                  key={iaChave}
                  ref={quadroAssistente}
                  title="Configurações do Assistente do site"
                  src={`/prototipo.html?portfolio=${encodeURIComponent(portfolio.endereco)}&modo=ia`}
                  className={iaCarregada ? 'pronto' : undefined}
                  onLoad={() => setIaCarregada(true)}
                />
              </div>
            )}
          </section>
        </div>

        <footer className="site-editor__rodape">
          <button type="button" className="site-editor__cancelar" onClick={cancelarAlteracoes} disabled={!alterado}>
            <span aria-hidden="true">✕</span> Cancelar
          </button>
          <button type="button" className="site-editor__salvar" onClick={() => gravar(false)} disabled={salvando || !alterado} aria-label="Salvar rascunho">
            <span aria-hidden="true">✓</span> Salvar
          </button>
          <button type="button" className="site-editor__botao-principal" onClick={() => gravar(true)} disabled={salvando || nadaParaPublicar} aria-label={salvando ? 'Salvando' : 'Publicar'}>
            <span aria-hidden="true">↗</span> {salvando ? 'Salvando…' : 'Publicar'}
          </button>
        </footer>
      </aside>
      {contratando && (
        <Suspense fallback={<p role="status">Carregando opcoes...</p>}><ContratarParaPublicar
          publicando={salvando}
          aoFechar={() => setContratando(false)}
          aoTentarPublicarNovamente={() => { setContratando(false); void gravar(true) }}
        /></Suspense>
      )}
            {/* Avisos em balão: flutuam sobre o editor (não ocupam espaço no painel); os informativos somem sozinhos. */}
        <div className="site-editor__avisos">
            {mensagem && <p className="site-editor__mensagem" role="status">{mensagem}</p>}
            {recuperado && <p className="site-editor__mensagem" role="status">Recuperamos alterações que não tinham sido salvas ({new Date(recuperado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}). Clique em Salvar para guardá-las no servidor.</p>}
            {erro && (
              <p className="site-editor__erro" role="alert">
                {erro}
                {semConexao && <> <button type="button" className="site-editor__tentar-de-novo" onClick={() => void gravar(false, true)} disabled={salvando}>Tentar de novo</button></>}
              </p>
            )}
            {rascunhoDeOutraRevisao && (
              <div className="site-editor__aviso" role="alert">
                <p>Há alterações guardadas neste aparelho ({new Date(rascunhoDeOutraRevisao.guardadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}), mas o site mudou no servidor depois delas. Restaurar coloca essas alterações na tela; o servidor só muda se você salvar.</p>
                <button type="button" onClick={restaurarRascunhoAntigo}>Restaurar alterações</button> <button type="button" onClick={descartarRascunhoAntigo}>Descartar</button>
              </div>
            )}
            {conflito && (
              <div className="site-editor__aviso" role="alert">
                <p>Este site foi salvo em outro lugar (revisão {conflito.revisao}) depois que você começou a editar. Suas alterações continuam guardadas neste aparelho. Escolha qual versão manter.</p>
                <button type="button" onClick={usarVersaoDoServidor} disabled={salvando}>Usar a versão do servidor</button> <button type="button" onClick={() => void sobrescreverComMinhaVersao()} disabled={salvando}>Manter a minha versão</button>
              </div>
            )}
        </div>
    </main>
  )
}
