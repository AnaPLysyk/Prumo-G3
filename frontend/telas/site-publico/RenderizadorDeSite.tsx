import AgendaReal from './AgendaReal'
import {acoesDoComponente} from '../../../backend/site-publico/contrato-monitoramento'
import {monitorarComponentes} from './monitoramento-componentes'
import { registrarDesempenho, acompanharPermanencia } from './desempenho-publico'
import EfeitoDoCursor from './EfeitoDoCursor'
import {resolverColecao} from '../../compartilhado/colecoes-do-site'
import { cloneElement, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type ReactElement, type ReactNode } from 'react'
import { iniciarMarca, marcaComPadraoDaG3, normalizarMarca, efeitosAtivosDaMarca, type ControleDaMarca } from '../../compartilhado/marca-fragmentavel'
import JornadaDeMissoes from './JornadaDeMissoes'
import Cena3D from './Cena3D'
import AgendaDemo from './AgendaDemo'
import FluidoImersivo from './FluidoImersivo'
import FundoVideoSecao from './FundoVideoSecao'
import { iniciarFragmentos, normalizarFragmentos, type ConfigDeFragmentos } from '../../compartilhado/fragmentos-metalicos'
import { DINAMISMO_NEUTRO, ESCALAS_DE_TEXTO_FATOR, complementoEAvisoDoRodape, destacaUltimaLinha, estiloDaSecaoComAcabamento, estruturaDoSite, familiaDaFonte, TIPOS_QUE_ACEITAM_FILHOS, todosOsComponentes } from '../../compartilhado/modelo-site'
import { luminancia } from '../../compartilhado/opcoes-de-design'
import type {
  AparenciaDoSite,
  ComponenteDoSite,
  EstiloDoSite,
  SecaoDoSite,
  WebsiteDocument,
} from '../../compartilhado/modelo-site'
import { fluxoNormalizado } from '../../compartilhado/fluxo'
import { PEDIDO_VAZIO, pedidoValido, validarNumeroWhatsapp, type ConfigDoCardapio, type ConfigDoWhatsapp, type Pedido } from '../../compartilhado/pedido'
import { CamadaDeMidia, CascataContinua, atingiuMaoDaCascata } from './FluxoContinuo'
import { BotaoWhatsapp, CardapioInterativo, focarDadosEntrega, type ContextoDoPedido } from './PedidoNoSite'
import './renderizador-de-site.css'
import './portal-documentacao.css'
import { CeuDaDocumentacao } from './CeuDaDocumentacao'
import { FormularioSuporteQa } from './FormularioSuporteQa'
import { DemonstracaoPrumoQa, PalcoDeRolagem, SeletorDeDownloads, type PassoVisual, type OpcaoDownload } from './ComponentesDeDocumentacao'

interface Props {
  site: WebsiteDocument
  enderecoPublico?:string
  modoEdicao?: boolean
  // Na edição, a página mostrada é escolhida pelo editor; no site publicado, pela navegação.
  paginaId?: string
  secaoSelecionada?: string
  componenteSelecionado?: string
  aoSelecionarSecao?: (id: string) => void
  aoSelecionarCamada?: (id: string, camada: 'fundo' | 'particulas') => void
  aoSelecionarComponente?: (secaoId: string, componenteId: string) => void
  aoSelecionarParteFluxo?: (secaoId:string,componenteId:string,parte:string)=>void
  produtoSelecionado?: { componenteId: string; produtoId: string }
  aoSelecionarProduto?: (secaoId: string, componenteId: string, produtoId: string) => void
  aoAcaoProduto?: (secaoId: string, componenteId: string, produtoId: string, acao: 'duplicar' | 'subir' | 'descer' | 'editar' | 'similares') => void
  // Só na edição: recebe o texto digitado direto na prévia.
  aoEditarTexto?: EditarTexto
}

const EMOJI_POR_SEGMENTO: Record<string, string> = {
  acai: '🍇', sorveteria: '🍦', pizzaria: '🍕', hamburgueria: '🍔', cafeteria: '☕', restaurante: '🍽️',
  padaria: '🥐', moda: '👗', acessorios: '👜', cosmeticos: '💄', eletronicos: '🎧', artesanato: '🧶',
  decoracao: '🪴', saas: '⚡', beleza: '💅', fotografia: '📷', design: '🎨',
}
const EMOJI_POR_TIPO: Record<string, string> = {
  cardapio: '🍴', loja: '🛍️', software: '⚡', servicos: '✨', produto: '📦', projeto: '🧩',
  portfolio: '🎨', institucional: '🏢', apresentacao: '🎤',
}

const COR_PADRAO = '#ffffff'
const COR_TEXTO_PADRAO = '#3c4147'
const COR_VALIDA = /^#[0-9a-f]{6}$/i
const URL_VALIDA = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)[^\s"'<>\\]*$/i

// Só imagens raster importadas: SVG pode carregar script e fica de fora.
const IMAGEM_IMPORTADA = /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i

function corSegura(valor: unknown, padrao: string) {
  return typeof valor === 'string' && COR_VALIDA.test(valor) ? valor : padrao
}

// A marca em duas linhas respeita a ordem do nome cadastrado, inclusive MVP Açaí.
function linhasDaMarca(nome: string): [string, string] {
  const palavras = nome.trim().split(/\s+/)
  return [palavras[0] ?? '', palavras.slice(1).join(' ')]
}

function urlSegura(valor: unknown) {
  if (typeof valor !== 'string') return ''
  const limpa = valor.trim()
  return URL_VALIDA.test(limpa) || IMAGEM_IMPORTADA.test(limpa) ? limpa : ''
}

function sombraCss(sombra: string | undefined) {
  if (sombra === 'forte') return '0 16px 40px rgb(0 0 0 / 18%)'
  if (sombra === 'suave') return '0 8px 24px rgb(0 0 0 / 9%)'
  return 'none'
}

function estiloLocal(estilo: EstiloDoSite | undefined, aparencia: AparenciaDoSite): CSSProperties {
  return {
    backgroundColor: estilo?.corDeFundo && corSegura(estilo.corDeFundo, '') || undefined,
    color: estilo?.corDoTexto && corSegura(estilo.corDoTexto, '') || undefined,
    borderColor: estilo?.corDaBorda && corSegura(estilo.corDaBorda, '') || undefined,
    boxShadow: estilo?.sombra === undefined ? undefined : sombraCss(estilo.sombra),
    padding: estilo?.espacamento === undefined ? undefined : `${Math.max(0, Math.min(120, estilo.espacamento))}px`,
    opacity: estilo?.opacidade === undefined ? undefined : Math.max(0, Math.min(1, estilo.opacidade)),
    position: estilo?.camada === undefined ? undefined : 'relative',
    zIndex: estilo?.camada === undefined ? undefined : Math.max(0, Math.min(20, estilo.camada)),
    borderRadius: estilo?.raioDaBorda === undefined ? undefined : `${Math.max(0, Math.min(64, estilo.raioDaBorda))}px`,
    fontFamily: estilo?.fonte ? familiaDaFonte(estilo.fonte) : undefined,
    // Só redefine a variável quando este elemento (ou seção) tem valor próprio; senão herda o do pai.
    // Antes, qualquer ajuste (ex.: tamanho do texto) refazia todas as cores a partir do site e apagava as da seção.
    ['--site-anim-duracao' as string]: estilo?.duracaoLocalMs === undefined ? undefined : `${limitar(estilo.duracaoLocalMs,200,1500)}ms`,
    ['--site-anim-intensidade' as string]: estilo?.intensidadeLocal === undefined ? undefined : String(limitar(estilo.intensidadeLocal,0,100)),
    ['--site-anim-atraso' as string]: `${limitar(estilo?.atrasoLocalMs ?? 0,0,1500)}ms`,
    ['--site-anim-curva' as string]: estilo?.curvaLocal === 'linear' ? 'linear' : estilo?.curvaLocal === 'suave' ? 'ease-in-out' : 'cubic-bezier(.2,.7,.2,1)',
    ['--site-local-text' as string]: estilo?.corDoTexto ? corSegura(estilo.corDoTexto, aparencia.corDoTexto) : undefined,
    ['--site-local-link' as string]: estilo?.corDoLink ? corSegura(estilo.corDoLink, aparencia.corDoLink) : undefined,
    ['--site-local-bg' as string]: estilo?.corDeFundo ? corSegura(estilo.corDeFundo, aparencia.corDeFundo) : undefined,
    ['--site-heading' as string]: estilo?.corDosTitulos ? corSegura(estilo.corDosTitulos, aparencia.corDosTitulos) : undefined,
    ['--site-accent' as string]: estilo?.corDeDestaque ? corSegura(estilo.corDeDestaque, aparencia.corDeDestaque) : undefined,
    ['--site-button' as string]: estilo?.corDoBotao ? corSegura(estilo.corDoBotao, aparencia.corDoBotao) : undefined,
    // Botão com cor própria: preenchimento nessa cor e texto escuro ou claro conforme o contraste.
    ['--bt-fill' as string]: estilo?.corDoBotao ? corSegura(estilo.corDoBotao, aparencia.corDoBotao) : undefined,
    ['--bt-ink' as string]: estilo?.corDoBotao ? (luminancia(corSegura(estilo.corDoBotao, aparencia.corDoBotao)) > 0.45 ? '#1f1f1f' : '#ffffff') : undefined,
    ['--site-link' as string]: estilo?.corDoLink ? corSegura(estilo.corDoLink, aparencia.corDoLink) : undefined,
    ['--site-border' as string]: estilo?.corDaBorda ? corSegura(estilo.corDaBorda, aparencia.corDaBorda) : undefined,
    ['--site-card' as string]: estilo?.corDoCard ? corSegura(estilo.corDoCard, aparencia.corDoCard) : undefined,
    ['--site-shadow' as string]: estilo?.sombra === undefined ? undefined : sombraCss(estilo.sombra),
  }
}

// Textos e alturas do acabamento da seção viajam como variáveis CSS: o CSS desenha, o documento decide o conteúdo.
function variaveisDoAcabamento(estilo: EstiloDoSite | undefined): CSSProperties {
  return {
    ['--secao-rotulo-numerado' as string]: estilo?.rotuloNumerado ? JSON.stringify(estilo.rotuloNumerado) : undefined,
    ['--secao-rotulo-superior' as string]: estilo?.rotuloSuperior ? JSON.stringify(estilo.rotuloSuperior) : undefined,
    ['--secao-faixa-esquerda' as string]: estilo?.faixaEsquerda ? JSON.stringify(estilo.faixaEsquerda) : undefined,
    ['--secao-faixa-direita' as string]: estilo?.faixaDireita ? JSON.stringify(estilo.faixaDireita) : undefined,
    ['--secao-altura-minima' as string]: estilo?.alturaMinima ? `${Math.max(0, Math.min(4000, estilo.alturaMinima))}px` : undefined,
    ['--secao-altura-minima-celular' as string]: estilo?.alturaMinimaNoCelular ? `${Math.max(0, Math.min(4000, estilo.alturaMinimaNoCelular))}px` : undefined,
  }
}

function camadaDeFundo(aparencia: AparenciaDoSite) {
  const fundo = corSegura(aparencia.corDeFundo, COR_PADRAO)
  const destaque = corSegura(aparencia.corDeDestaque, '#555b62')
  const inicio = corSegura(aparencia.inicioDoDegrade, fundo)
  const fim = corSegura(aparencia.fimDoDegrade, fundo)
  const angulo = Math.max(0, Math.min(360, Number(aparencia.anguloDoDegrade ?? 135)))
  const midia = urlSegura(aparencia.imagemDeFundo)
  const posicao = aparencia.posicaoDoFundo === 'topo' ? 'center top'
    : aparencia.posicaoDoFundo === 'base' ? 'center bottom' : 'center'
  const tamanho = aparencia.ajusteDoFundo === 'conter' ? 'contain' : 'cover'
  const tipo = aparencia.tipoDeFundo

  if (tipo === 'degrade') return { background: `linear-gradient(${angulo}deg, ${inicio}, ${fim})` }
  if (tipo === 'degrade-radial') {
    return { background: `radial-gradient(circle at var(--site-radial-x, 20%) var(--site-radial-y, 10%), ${inicio}, ${fim} 75%)` }
  }
  if ((tipo === 'imagem' || tipo === 'gif') && midia) {
    return {
      background: fundo,
      backgroundImage: `url("${midia}")`,
      backgroundRepeat: 'no-repeat',
      backgroundSize: tamanho,
      backgroundPosition: aparencia.paralaxe ? 'center calc(50% + var(--site-paralaxe-y, 0px))' : posicao,
    }
  }
  if (tipo === 'textura') {
    return {
      background: `repeating-linear-gradient(45deg, ${fundo} 0 14px, color-mix(in srgb, ${destaque} 18%, ${fundo}) 15px 16px)`,
    }
  }
  if (tipo === 'padrao') {
    return {
      background: `conic-gradient(from 45deg at 50% 50%, color-mix(in srgb, ${destaque} 16%, ${fundo}) 0 25%, ${fundo} 0 50%, color-mix(in srgb, ${destaque} 16%, ${fundo}) 0 75%, ${fundo} 0)`,
      backgroundSize: '48px 48px',
    }
  }
  if (tipo === 'estrelas') {
    // Céu do portfólio aprovado: névoa de três luzes (rosa + dois azuis) sobre o degradê vertical,
    // com os pontos do campo de estrelas por cima. A cor dos pontos é a "cor do padrão" e o tamanho do
    // campo é a "escala do fundo" — os mesmos campos de Aparência que decidem o céu dos outros modelos.
    if (aparencia.estruturaDoSite === 'portfolio-profissional') {
      const azul = corSegura(aparencia.corDoPadrao, '#76aef4')
      const rosa = corSegura(aparencia.corDeDestaque, '#ffc9dc')
      const ponto = (forca: number) => `color-mix(in srgb, ${azul} ${forca}%, transparent)`
      const escala = Math.max(40, Math.min(300, Number(aparencia.escalaDoFundo ?? 100))) / 100
      const passo = `${Math.round(320 * escala)}px ${Math.round(320 * escala)}px`
      const neblina = `radial-gradient(circle at 12% 14%, color-mix(in srgb, ${rosa} 12%, transparent), transparent 224px), radial-gradient(circle at 84% 10%, color-mix(in srgb, ${azul} 16%, transparent), transparent 320px), radial-gradient(circle at 78% 76%, color-mix(in srgb, color-mix(in srgb, ${azul} 62%, #ffffff) 12%, transparent), transparent 256px), linear-gradient(180deg, ${fundo} 0%, ${inicio} 45%, ${fim} 100%)`
      return {
        backgroundColor: fundo,
        backgroundImage: `radial-gradient(1.5px 1.5px at 14% 21%, ${ponto(55)} 50%, transparent), radial-gradient(1px 1px at 61% 9%, ${ponto(45)} 50%, transparent), radial-gradient(1.5px 1.5px at 88% 63%, ${ponto(50)} 50%, transparent), radial-gradient(1px 1px at 37% 82%, ${ponto(38)} 50%, transparent), radial-gradient(1px 1px at 6% 47%, ${ponto(30)} 50%, transparent), ${neblina}`,
        backgroundSize: `${passo}, ${passo}, ${passo}, ${passo}, ${passo}, auto, auto, auto, auto`,
      }
    }
    // As estrelas seguem o documento: cor de fundo, degradê e cor do padrão decidem o céu.
    // Céu claro com pontos escuros e céu escuro com pontos claros saem dos mesmos campos.
    const cor = corSegura(aparencia.corDoPadrao, '#ffffff')
    const estrela = (forca: number) => `color-mix(in srgb, ${cor} ${forca}%, transparent)`
    const escala = Math.max(40, Math.min(300, Number(aparencia.escalaDoFundo ?? 100))) / 100
    const passo = `${Math.round(260 * escala)}px ${Math.round(260 * escala)}px`
    return {
      backgroundColor: fundo,
      backgroundImage: `radial-gradient(1.5px 1.5px at 12% 18%, ${estrela(60)} 50%, transparent), radial-gradient(1px 1px at 70% 30%, ${estrela(45)} 50%, transparent), radial-gradient(1.5px 1.5px at 40% 75%, ${estrela(60)} 50%, transparent), radial-gradient(1px 1px at 88% 82%, ${estrela(40)} 50%, transparent), radial-gradient(1px 1px at 25% 52%, ${estrela(30)} 50%, transparent), linear-gradient(160deg, ${inicio}, ${fim})`,
      backgroundSize: `${passo}, ${passo}, ${passo}, ${passo}, ${passo}, auto`,
    }
  }
  if (tipo === 'animado') {
    return {
      background: `linear-gradient(120deg, ${inicio}, ${destaque}, ${fim}, ${inicio})`,
      backgroundSize: '300% 300%',
    }
  }
  return camadaDePadrao(aparencia, fundo, destaque, inicio, fim)
}

// Ruído desenhado por nós (SVG fixo como imagem de fundo: não executa script e não vem da pessoa).
const RUIDO = (opacidade: number) => `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${opacidade} 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`

// Fundos em padrão feitos só de CSS: a cor do desenho e a escala são ajustáveis.
function camadaDePadrao(aparencia: AparenciaDoSite, fundo: string, destaque: string, inicio: string, fim: string): CSSProperties {
  const cor = corSegura(aparencia.corDoPadrao, destaque)
  const escala = Math.max(40, Math.min(300, Number(aparencia.escalaDoFundo ?? 100))) / 100
  const traco = `color-mix(in srgb, ${cor} 24%, transparent)`
  const passo = (base: number) => `${Math.round(base * escala)}px`
  switch (aparencia.tipoDeFundo) {
    case 'malha':
      return { backgroundColor: fundo, backgroundImage: `repeating-linear-gradient(45deg, ${traco} 0 1px, transparent 1px ${passo(26)}), repeating-linear-gradient(-45deg, ${traco} 0 1px, transparent 1px ${passo(26)})` }
    case 'pontos':
      return { backgroundColor: fundo, backgroundImage: `radial-gradient(circle, ${traco} 1.6px, transparent 2.2px)`, backgroundSize: `${passo(22)} ${passo(22)}` }
    case 'grade':
      return { backgroundColor: fundo, backgroundImage: `linear-gradient(${traco} 1px, transparent 1px), linear-gradient(90deg, ${traco} 1px, transparent 1px)`, backgroundSize: `${passo(34)} ${passo(34)}` }
    case 'ondas':
      return { backgroundColor: fundo, backgroundImage: `repeating-radial-gradient(circle at 50% 130%, transparent 0 ${passo(16)}, ${traco} ${passo(17)} ${passo(18)})` }
    case 'papel':
      return { backgroundColor: fundo, backgroundImage: `${RUIDO(0.1)}, linear-gradient(180deg, color-mix(in srgb, ${cor} 5%, transparent), transparent)`, backgroundSize: `${passo(160)} ${passo(160)}, auto` }
    case 'granulado':
      return { backgroundColor: fundo, backgroundImage: `${RUIDO(0.2)}, linear-gradient(135deg, ${inicio}, ${fim})`, backgroundSize: `${passo(160)} ${passo(160)}, auto` }
    case 'aurora':
      return { backgroundColor: fundo, backgroundImage: `radial-gradient(60% 55% at 12% 8%, color-mix(in srgb, ${cor} 34%, transparent), transparent 70%), radial-gradient(55% 50% at 88% 14%, color-mix(in srgb, ${corSegura(aparencia.corDoBotao, destaque)} 28%, transparent), transparent 70%), radial-gradient(60% 55% at 50% 100%, color-mix(in srgb, ${fim} 80%, transparent), transparent 70%)` }
    case 'mesh':
      return { backgroundColor: fundo, backgroundImage: `radial-gradient(at 18% 12%, color-mix(in srgb, ${cor} 40%, transparent) 0, transparent 52%), radial-gradient(at 82% 8%, color-mix(in srgb, ${corSegura(aparencia.corDoBotao, destaque)} 32%, transparent) 0, transparent 50%), radial-gradient(at 8% 78%, color-mix(in srgb, ${fim} 90%, transparent) 0, transparent 55%), radial-gradient(at 92% 86%, color-mix(in srgb, ${cor} 26%, transparent) 0, transparent 52%)` }
    default:
      return { background: fundo }
  }
}

// Canvas de fragmentos metálicos. Ocupa o elemento pai (site ou seção) e nunca recebe clique.
function CampoDeFragmentos({ config, semMovimento }: { config: unknown; semMovimento: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const normalizada = normalizarFragmentos(config)
  // A partícula importada pode ter centenas de milhares de caracteres: ela vai num ref,
  // não no comparador. A chave só marca que a imagem mudou, sem reimprimir o conteúdo dela.
  const configAtual = useRef<ConfigDeFragmentos>(normalizada)
  configAtual.current = normalizada
  const chave = JSON.stringify({ ...normalizada, imagem: normalizada.imagem ? normalizada.imagem.length : 0 })
  const reduzido = semMovimento || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const canvas = tela.current
    const area = canvas?.parentElement
    if (!canvas || !area) return
    return iniciarFragmentos(canvas, area, configAtual.current, { semMovimento: reduzido })
  }, [chave, reduzido])
  return <canvas ref={tela} className="site-fragmentos" aria-hidden="true" data-fragmentos="1" />
}

// Logotipo que se fragmenta e se reconstrói. A imagem comum continua no HTML (leitor de tela, falha do canvas, modo edição).
function MarcaAnimada({ url, nome, config, semMovimento, controlesFora }: { url: string; nome: string; config: unknown; semMovimento: boolean; controlesFora?: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const imagem = useRef<HTMLImageElement>(null)
  const controle = useRef<ControleDaMarca | null>(null)
  const [animada, setAnimada] = useState(false)
  const [pausada, setPausada] = useState(false)
  const marca = normalizarMarca(config)
  const ativa = efeitosAtivosDaMarca(marca).length > 0
  const chave = JSON.stringify(marca)
  const reduzido = semMovimento || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const img = imagem.current
    const canvas = tela.current
    if (!ativa || !img || !canvas) { setAnimada(false); setPausada(false); return }
    let ativo = true
    const ligar = () => {
      if (!ativo) return
      controle.current?.parar()
      controle.current = iniciarMarca(canvas, img, JSON.parse(chave), reduzido, canvas.closest<HTMLElement>('section'))
      setAnimada(Boolean(controle.current))
    }
    if (img.complete && img.naturalWidth) ligar(); else img.addEventListener('load', ligar, { once: true })
    return () => { ativo = false; img.removeEventListener('load', ligar); controle.current?.parar(); controle.current = null }
  }, [url, chave, reduzido, ativa])
  const controles = ativa && animada && !reduzido ? (
    <div className="site-marca__controles">
      <button type="button" onClick={(evento) => { evento.stopPropagation(); controle.current?.reconstruir(); setPausada(false) }}>↻ Reconstruir marca</button>
      <button type="button" aria-pressed={pausada} onClick={(evento) => { evento.stopPropagation(); setPausada(Boolean(controle.current?.alternarPausa())) }}>{pausada ? '▷ Continuar' : 'Ⅱ Pausar'}</button>
    </div>
  ) : null
  // No G3 os controles vivem na faixa inferior do hero (irmãos da marca), não sob o logotipo.
  if (controlesFora) {
    return (
      <>
        <div className="site-marca" data-animada={ativa && animada ? '1' : undefined}>
          <img ref={imagem} className="site-marca__imagem" src={url} alt={nome} crossOrigin={url.startsWith('http') ? 'anonymous' : undefined} />
          {ativa && <canvas ref={tela} className="site-marca__canvas" aria-hidden="true" />}
        </div>
        {controles}
      </>
    )
  }
  return (
    <div className="site-marca" data-animada={ativa && animada ? '1' : undefined}>
      <img ref={imagem} className="site-marca__imagem" src={url} alt={nome} crossOrigin={url.startsWith('http') ? 'anonymous' : undefined} />
      {ativa && <canvas ref={tela} className="site-marca__canvas" aria-hidden="true" />}
      {controles}
    </div>
  )
}

function fragmentosAtivos(config: unknown) {
  return normalizarFragmentos(config).ativo
}

// A seção só tem fundo próprio quando a pessoa escolheu um tipo de fundo para ela.
function fundoDaSecao(estilo: EstiloDoSite | undefined, aparencia: AparenciaDoSite) {
  if (!estilo?.tipoDeFundo) return null
  const propria: AparenciaDoSite = {
    ...aparencia,
    tipoDeFundo: estilo.tipoDeFundo,
    corDeFundo: estilo.corDeFundo ?? aparencia.corDeFundo,
    imagemDeFundo: estilo.imagemDeFundo ?? '',
    inicioDoDegrade: estilo.inicioDoDegrade ?? aparencia.inicioDoDegrade,
    fimDoDegrade: estilo.fimDoDegrade ?? aparencia.fimDoDegrade,
    posicaoDoFundo: estilo.posicaoDoFundo ?? 'centro',
    ajusteDoFundo: estilo.ajusteDoFundo ?? 'cobrir',
    corSobreposta: estilo.corSobreposta ?? '#000000',
    corFinalDaSobreposicao: estilo.corSobreposta ?? '#000000',
    sobreposicao: 'uniforme',
    opacidadeSobreposta: estilo.opacidadeSobreposta ?? 0,
    paralaxe: false,
  }
  return { fundo: camadaDeFundo(propria), sobreposicao: propria.opacidadeSobreposta > 0 ? camadaDeSobreposicao(propria) : null }
}

function camadaDeSobreposicao(aparencia: AparenciaDoSite): CSSProperties {
  const inicio = corSegura(aparencia.corSobreposta, '#000000')
  const fim = corSegura(aparencia.corFinalDaSobreposicao, inicio)
  const angulo = Math.max(0, Math.min(360, Number(aparencia.anguloDoDegrade ?? 135)))
  return {
    background: aparencia.sobreposicao === 'degrade' ? `linear-gradient(${angulo}deg, ${inicio}, ${fim})` : inicio,
    opacity: Math.max(0, Math.min(1, aparencia.opacidadeSobreposta)),
  }
}

function estiloDaPagina(aparencia: AparenciaDoSite): CSSProperties {
  return {
    ...camadaDeFundo(aparencia),
    color: corSegura(aparencia.corDoTexto, COR_TEXTO_PADRAO),
    fontFamily: familiaDaFonte(aparencia.fonte),
    ['--site-heading-font' as string]: familiaDaFonte(aparencia.fonteDosTitulos || aparencia.fonte),
    ['--site-escala' as string]: String(ESCALAS_DE_TEXTO_FATOR[aparencia.escalaDeTexto ?? 'media'] ?? 1),
    ['--site-peso-titulos' as string]: String(Math.max(300, Math.min(900, Number(aparencia.pesoDosTitulos ?? 700)))),
    ['--site-peso-texto' as string]: String(Math.max(300, Math.min(700, Number(aparencia.pesoDoTexto ?? 400)))),
    ['--site-tracking' as string]: `${Math.max(-5, Math.min(15, Number(aparencia.espacoEntreLetras ?? -2))) / 100}em`,
    ['--site-linha' as string]: String(Math.max(110, Math.min(220, Number(aparencia.alturaDaLinha ?? 160))) / 100),
    ['--site-texto' as string]: corSegura(aparencia.corDoTexto, COR_TEXTO_PADRAO),
    ['--site-bg' as string]: corSegura(aparencia.corDeFundo, COR_PADRAO),
    ['--site-heading' as string]: corSegura(aparencia.corDosTitulos, COR_TEXTO_PADRAO),
    ['--site-accent' as string]: corSegura(aparencia.corDeDestaque, '#555b62'),
    ['--site-button' as string]: corSegura(aparencia.corDoBotao, aparencia.corDeDestaque),
    ['--site-link' as string]: corSegura(aparencia.corDoLink, aparencia.corDeDestaque),
    ['--site-border' as string]: corSegura(aparencia.corDaBorda, '#d8dfe2'),
    ['--site-card' as string]: corSegura(aparencia.corDoCard, '#ffffff'),
    ['--site-shadow' as string]: sombraCss(aparencia.sombra),
    ['--site-content-width' as string]: `${Math.max(320, Math.min(2400, aparencia.larguraMaxima))}px`,
    ['--site-section-gap' as string]: `${Math.max(0, Math.min(120, aparencia.espacamento))}px`,
    ['--site-radius' as string]: `${Math.max(0, Math.min(64, aparencia.raioDaBorda))}px`,
    ['--site-anim-duracao' as string]: `${Math.max(200, Math.min(1500, Number(aparencia.duracaoDaAnimacao ?? DINAMISMO_NEUTRO.duracaoDaAnimacao)))}ms`,
    ['--site-anim-intensidade' as string]: String(Math.max(0, Math.min(100, Number(aparencia.intensidadeDoMovimento ?? DINAMISMO_NEUTRO.intensidadeDoMovimento)))),
    ['--site-grid-mobile' as string]: String(Math.max(1, Math.min(2, aparencia.colunasCelular))),
    ['--site-grid-tablet' as string]: String(Math.max(1, Math.min(4, aparencia.colunasTablet))),
    ['--site-grid-desktop' as string]: String(Math.max(1, Math.min(6, aparencia.colunasComputador))),
  }
}

export type CampoEditavel = 'legendaDoSite' | 'chamadaDoSite' | 'rodapeEsquerda' | 'rodapeDireita' | 'rodapeLema' | 'rodapeComplemento' | 'rodapeAviso' | 'rotuloDoMenu' | 'nomeDoSite' | 'tituloDaSecao' | 'sobretituloDaSecao' | 'chamadaDeRolagem' | 'rotuloNumerado' | 'rotuloSuperior' | 'barraInferior' | 'faixaEsquerda' | 'faixaDireita' | 'titulo' | 'texto' | 'preco' | 'item' | 'subtitulo'
export interface AlvoDeTexto {
  secaoId: string
  componenteId: string | null
  campo: CampoEditavel
  // Posição do item em `itens`, quando o campo é 'item'.
  indice?: number
}
export type EditarTexto = (alvo: AlvoDeTexto, valor: string) => void

// Elementos que aceitam foto: clicar em "adicionar imagem" ou soltar um arquivo sobre eles troca a mídia.
export const TIPOS_QUE_ACEITAM_IMAGEM = new Set(['imagem', 'gif', 'marca-animada', 'galeria', 'carrossel', 'produto', 'projeto', 'cartao', 'container', 'depoimento'])

// Valores de estilo livre sempre dentro dos limites do contrato da API.
function limitar(valor: unknown, minimo: number, maximo: number) {
  const numero = Number(valor)
  return Number.isFinite(numero) ? Math.max(minimo, Math.min(maximo, numero)) : 0
}

// Posição e tamanho livres viram variáveis CSS; no celular o CSS ignora tudo e o elemento volta ao fluxo.
function dadosDeLayoutLivre(estilo: EstiloDoSite | undefined) {
  const classes: string[] = []
  const variaveis: Record<string, string> = {}
  if (estilo?.posicaoLivre) {
    classes.push('site-livre')
    variaveis['--dx'] = `${limitar(estilo.deslocamentoX, -800, 800)}px`
    variaveis['--dy'] = `${limitar(estilo.deslocamentoY, -800, 800)}px`
  }
  if (estilo?.larguraPercentual) {
    classes.push('site-largura')
    variaveis['--w'] = String(limitar(estilo.larguraPercentual, 10, 100))
  }
  if (estilo?.larguraTablet !== undefined) { classes.push('site-largura-tablet'); variaveis['--w-tablet'] = String(limitar(estilo.larguraTablet, 10, 100)) }
  if (estilo?.larguraCelular !== undefined) { classes.push('site-largura-celular'); variaveis['--w-celular'] = String(limitar(estilo.larguraCelular, 10, 100)) }
  if (estilo?.textoTablet !== undefined) { classes.push('site-texto-tablet'); variaveis['--tam-tablet'] = String(limitar(estilo.textoTablet, 50, 250) / 100) }
  if (estilo?.textoCelular !== undefined) { classes.push('site-texto-celular'); variaveis['--tam-celular'] = String(limitar(estilo.textoCelular, 50, 250) / 100) }
  if (estilo?.colunasOcupadas !== undefined) variaveis['--bento-colunas'] = String(Math.round(limitar(estilo.colunasOcupadas, 1, 4)))
  if (estilo?.linhasOcupadas !== undefined) variaveis['--bento-linhas'] = String(Math.round(limitar(estilo.linhasOcupadas, 1, 3)))
  if (estilo?.altura) {
    classes.push('site-altura')
    variaveis['--h'] = `${limitar(estilo.altura, 0, 900)}px`
  }
  if (estilo?.alinhamento) classes.push(`site-alinha--${estilo.alinhamento}`)
  if (estilo?.tamanhoDoTexto) {
    classes.push('site-tam')
    variaveis['--tam'] = String(limitar(estilo.tamanhoDoTexto, 50, 250) / 100)
  }
  if (estilo?.filtroDaImagem && estilo.filtroDaImagem !== 'nenhum') classes.push(`site-filtro--${estilo.filtroDaImagem}`)
  if (estilo?.proporcaoDaImagem && estilo.proporcaoDaImagem !== 'auto') {
    classes.push('site-proporcao')
    variaveis['--prop'] = estilo.proporcaoDaImagem
  }
  if(estilo&&(estilo.focoImagemX!==undefined||estilo.focoImagemY!==undefined||estilo.zoomImagem!==undefined||estilo.rotacaoImagem!==undefined||estilo.ajusteImagem!==undefined)){
    classes.push('site-enquadramento')
    variaveis['--foto-x']=limitar(estilo.focoImagemX??50,0,100)+'%'
    variaveis['--foto-y']=limitar(estilo.focoImagemY??50,0,100)+'%'
    variaveis['--foto-zoom']=String(limitar(estilo.zoomImagem??100,100,300)/100)
    variaveis['--foto-rotacao']=limitar(estilo.rotacaoImagem??0,-180,180)+'deg'
    variaveis['--foto-ajuste']=estilo.ajusteImagem==='contain'?'contain':'cover'
  }
  if (estilo?.textoEmDegrade) classes.push('site-texto-degrade')
  return { classes, variaveis }
}

// Texto digitado vira sempre texto puro: sem HTML colado, sem quebras onde não fazem sentido.
function textoPuro(bruto: string, multilinha: boolean, semBarra: boolean) {
  let texto = bruto.replace(/\u00a0/g, ' ').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  texto = multilinha ? texto.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim() : texto.replace(/\s+/g, ' ').trim()
  return semBarra ? texto.replace(/\|/g, '/') : texto
}

// O que a pessoa digitou, não o que o CSS mostra: innerText devolve o texto já transformado (maiúsculas de
// rótulo, espaçamento), então um selo pintado em caixa alta seria salvo em caixa alta para sempre.
// Aqui percorremos os nós preservando as quebras que o modo plaintext-only cria (<br> e blocos novos).
function textoDigitado(no: HTMLElement): string {
  let saida = ''
  const percorrer = (filho: Node) => {
    if (filho.nodeType === 3) {
      saida += filho.nodeValue ?? ''
      return
    }
    if (!(filho instanceof (filho.ownerDocument?.defaultView?.HTMLElement ?? HTMLElement))) return
    if (filho.tagName === 'BR') {
      saida += '\n'
      return
    }
    const bloco = /^(DIV|P|LI|H[1-6])$/.test(filho.tagName)
    if (bloco && saida && !saida.endsWith('\n')) saida += '\n'
    for (const neto of filho.childNodes) percorrer(neto)
    if (bloco && saida && !saida.endsWith('\n')) saida += '\n'
  }
  for (const filho of no.childNodes) percorrer(filho)
  return saida
}

// Na prévia o texto se edita no próprio lugar: clique, escreva, Enter ou clique fora confirma, Esc cancela.
// Projeto (repositório): a situação do código é uma escolha, não um texto livre. O site público lê o texto
// ("público", "privado") para decidir a cor do selo, então os valores abaixo precisam continuar com essas palavras.
const SITUACOES_DO_PROJETO = ['repositório público', 'código privado', 'sem repositório vinculado'] as const

// A descrição tem duas partes separadas por uma linha em branco: "Sobre o projeto" e "O que eu uso aqui".
// A posição decide o papel; um texto antigo só com quebras simples de linha continua sendo lido por parágrafos.
export function partesDaDescricaoDoProjeto(texto: string): [string, string] {
  let partes = texto.split(/\n{2,}/).map((parte) => parte.trim())
  if (partes.length === 1 && partes[0].includes('\n')) partes = partes[0].split('\n').map((parte) => parte.trim())
  return [partes[0] ?? '', partes.slice(1).filter(Boolean).join(' ')]
}

function Editavel({ valor, aoConfirmar, placeholder, multilinha = false, bloco = false, semBarra = false }: {
  valor: string
  aoConfirmar?: (valor: string) => void
  placeholder: string
  multilinha?: boolean
  bloco?: boolean
  semBarra?: boolean
}) {
  if (!aoConfirmar) return <>{valor}</>
  return (
    <span
      className={`site-editavel${bloco ? ' site-editavel--bloco' : ''}`}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck
      data-placeholder={placeholder}
      onKeyDown={(evento) => {
        const alvo = evento.currentTarget
        if (evento.key === 'Escape') {
          evento.preventDefault()
          alvo.innerText = valor
          alvo.blur()
        } else if (evento.key === 'Enter' && !multilinha) {
          evento.preventDefault()
          alvo.blur()
        }
        evento.stopPropagation()
      }}
      onPaste={(evento) => {
        evento.preventDefault()
        const colado = evento.clipboardData.getData('text/plain')
        evento.currentTarget.ownerDocument.execCommand('insertText', false, multilinha ? colado : colado.replace(/\s*\n\s*/g, ' '))
      }}
      onBlur={(evento) => {
        const alvo = evento.currentTarget
        const novo = textoPuro(textoDigitado(alvo), multilinha, semBarra)
        if (novo !== valor) aoConfirmar(novo)
        else alvo.innerText = valor
      }}
    >{valor}</span>
  )
}

// Troca uma célula de uma linha "a | b | c" sem mexer nas outras.
// Imagem decorativa não tem texto alternativo; as demais usam o texto escrito ou, na falta dele, o título.
function textoAlternativo(componente: ComponenteDoSite) {
  return componente.decorativa ? '' : (componente.alt?.trim() || componente.titulo.trim())
}

function iniciais(nome: string) {
  return nome.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]?.toUpperCase() ?? '').join('') || '·'
}

function trocarCelula(linha: string, coluna: number, valor: string) {
  const partes = linha.split('|').map((parte) => parte.trim())
  while (partes.length <= coluna) partes.push('')
  partes[coluna] = valor
  return partes.join(' | ').replace(/(\s\|\s)+$/, '')
}

function soTemMidiaVazia(secao: SecaoDoSite) {
  if (secao.componentes.length === 0) return false
  return secao.componentes.every((componente) => {
    if (['imagem', 'gif', 'video'].includes(componente.tipo)) return !urlSegura(componente.midia)
    if (['galeria', 'carrossel'].includes(componente.tipo)) return ![componente.midia, ...componente.itens].some(urlSegura)
    return false
  })
}

function aoClicarNaSecao(
  evento: MouseEvent<HTMLElement>,
  secao: SecaoDoSite,
  modoEdicao: boolean,
  callback?: (id: string) => void,
) {
  if (!modoEdicao) return
  evento.preventDefault()
  callback?.(secao.id)
}

type Entrada = NonNullable<EstiloDoSite['animacaoDeEntrada']>
type Efeito = NonNullable<EstiloDoSite['efeitoAoPassar']>

function efeitoEfetivo(aparencia: AparenciaDoSite, secao?: EstiloDoSite, componente?: EstiloDoSite): Efeito {
  return componente?.efeitoAoPassar ?? secao?.efeitoAoPassar ?? aparencia.efeitoAoPassar ?? DINAMISMO_NEUTRO.efeitoAoPassar
}

// Entrada ao rolar: a seção usa a regra dela ou a do site; o elemento só anima por conta própria se tiver regra própria.
// Hero com bloco colorido (texto claro) ou leve (texto escuro): define a cor do cabeçalho que fica sobre ele.
function heroEscuro(variante: string | undefined, composicao: string | undefined) {
  if (variante) return variante !== 'minimalista' && variante !== 'editorial'
  return composicao !== 'editorial' && composicao !== 'minimalista'
}

function classeDeEntrada(entrada: Entrada | undefined) {
  return entrada && entrada !== 'nenhuma' ? ` site-revelar site-entrada--${entrada}` : ''
}

// Linha de contato do portfólio: o handle sai do próprio endereço (GitHub vira @usuário,
// wa.me vira o número formatado, mailto vira o e-mail); a pessoa só escreve o rótulo.
function alcanceDoLink(link: string): string {
  if (link.startsWith('mailto:')) return link.slice(7)
  const whatsapp = link.match(/wa\.me\/(\d{10,15})/)
  if (whatsapp) {
    const numero = whatsapp[1].match(/^55(\d{2})(\d{4,5})(\d{4})$/)
    return numero ? `+55 (${numero[1]}) ${numero[2]}-${numero[3]}` : `+${whatsapp[1]}`
  }
  try {
    const url = new URL(link)
    const partes = url.pathname.split('/').filter(Boolean)
    if (url.hostname.includes('github.com') && partes[0]) return `@${partes[0]}`
    if (url.hostname.includes('linkedin.com') && partes[0] === 'in' && partes[1]) return partes[1]
    return partes[partes.length - 1] ?? url.hostname
  } catch {
    return link
  }
}

function renderizarComponente({
  componente,
  enderecoPublico,
  aparencia,
  modoEdicao,
  selecionado,
  aoSelecionar,
  emoji,
  estiloDaSecao,
  linkPadrao,
  tituloPrincipal,
  aoEditar,
  secaoId,
  pedido,
  desenharFilhos,
  produtoSelecionado,
  aoSelecionarProduto,
  aoAcaoProduto,
  aoSelecionarObjeto3D,
  primeiro,
}: {
  // Desenha os elementos que estão dentro deste (cartão, container, colunas, grade); cada um volta a passar por Componente.
  desenharFilhos: (filhos: ComponenteDoSite[]) => ReactNode
  pedido: ContextoDoPedido
  secaoId: string
  // Primeiro elemento da seção: a trajetória do portfólio abre o primeiro marco, como no site aprovado.
  primeiro?: boolean
  aoSelecionarObjeto3D?: (indice:number)=>void
  produtoSelecionado?: string
  aoSelecionarProduto?: (id: string) => void
  aoAcaoProduto?: (id: string, acao: 'duplicar' | 'subir' | 'descer' | 'editar' | 'similares') => void
  componente: ComponenteDoSite
  enderecoPublico?:string
  aparencia: AparenciaDoSite
  modoEdicao: boolean
  selecionado: boolean
  aoSelecionar?: () => void
  emoji: string
  estiloDaSecao?: EstiloDoSite
  linkPadrao: string
  tituloPrincipal: boolean
  aoEditar?: (campo: CampoEditavel, valor: string, indice?: number) => void
}) {
  const texto = componente.texto.trim()
  const titulo = componente.titulo.trim()
  const ehChamada = componente.tipo === 'botao' || componente.tipo === 'contato'
  // Botão sem endereço leva ao WhatsApp do site, quando ele existe.
  const link = urlSegura(componente.link) || (ehChamada ? linkPadrao : '')
  const media = urlSegura(componente.midia)
  const estilo = estiloLocal(componente.estilo, aparencia)
  const formato = componente.formato ?? 'grade'
  const classe = `site-componente site-componente--${componente.tipo} site-formato--${formato} site-hover--${efeitoEfetivo(aparencia, estiloDaSecao, componente.estilo)}${classeDeEntrada(componente.estilo?.animacaoDeEntrada)}${selecionado ? ' is-selecionado' : ''}`
  const itens = componente.itens.filter((item) => item.trim())
  // Elemento de exemplo ainda não editado não aparece no site publicado, nem o que está dentro dele.
  const filhosAVer = TIPOS_QUE_ACEITAM_FILHOS.has(componente.tipo)
    ? (componente.filhos ?? []).filter((filho) => modoEdicao || !filho.exemplo)
    : []

  const editar = (campo: CampoEditavel, indice?: number) =>
    aoEditar ? (valor: string) => aoEditar(campo, valor, indice) : undefined
  const editarCelula = (indice: number, coluna: number) => aoEditar
    ? (valor: string) => aoEditar('item', trocarCelula(componente.itens[indice] ?? '', coluna, valor), indice)
    : undefined
  // Itens com a posição original, para editar a linha certa mesmo com linhas vazias no meio.
  // Na edição, linhas em branco continuam aparecendo: são o que sobra de um exemplo parcialmente editado
  // e a pessoa precisa de um campo para escrever nelas. No site publicado e na prévia da publicação, ficam escondidas.
  const linhas = componente.itens.map((texto, indice) => ({ texto, indice })).filter((linha) => modoEdicao || linha.texto.trim())

  // Poucos itens não devem deixar colunas vazias nem um cartão sozinho na segunda linha:
  // com menos itens que colunas, a grade encolhe; 4 itens em 3 colunas viram 2 × 2.
  const colunasParaItens = (total: number): CSSProperties => {
    const desktop = Math.max(1, Math.min(6, aparencia.colunasComputador))
    const tablet = Math.max(1, Math.min(4, aparencia.colunasTablet))
    const noDesktop = total > 0 && total < desktop ? total : total === 4 && desktop === 3 ? 2 : desktop
    const noTablet = total > 0 && total < tablet ? total : tablet
    return { ['--site-grid-desktop' as string]: String(noDesktop), ['--site-grid-tablet' as string]: String(noTablet) }
  }

  // Sem filhos nada é desenhado: o elemento continua exatamente como era antes de existir aninhamento.
  const blocoDeFilhos = filhosAVer.length === 0 ? null : (
    <div
      className={`site-filhos site-filhos--${componente.tipo}`}
      style={componente.tipo === 'colunas'
        ? { ['--site-grid-desktop' as string]: String(Math.min(filhosAVer.length, 4)), ['--site-grid-tablet' as string]: String(Math.min(filhosAVer.length, 2)) }
        : componente.tipo === 'grade' ? colunasParaItens(filhosAVer.length) : undefined}
    >
      {desenharFilhos(filhosAVer)}
    </div>
  )

  function selecionar(evento: MouseEvent<HTMLElement>) {
    if (!modoEdicao) return
    evento.preventDefault()
    evento.stopPropagation()
    aoSelecionar?.()
  }

  if (componente.tipo === 'cardapio') {
    if (!componente.cardapio) return null
    return (
      <CardapioInterativo
        cardapio={componente.cardapio}
        titulo={componente.titulo}
        subtitulo={componente.subtitulo}
        texto={componente.texto}
        className={classe}
        style={estilo}
        modoEdicao={modoEdicao}
        contexto={{ ...pedido, cardapio: componente.cardapio }}
        seguro={urlSegura}
        aoClicar={selecionar}
        produtoSelecionado={produtoSelecionado}
        aoSelecionarProduto={aoSelecionarProduto}
        aoAcaoProduto={aoAcaoProduto}
        editarTitulo={modoEdicao ? <h2><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título do cardápio" /></h2> : undefined}
        editarAviso={modoEdicao ? <Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Aviso no cardápio" multilinha /> : undefined}
      />
    )
  }
  if (componente.tipo === 'whatsapp') {
    const config = componente.whatsapp
    if (!config) return null
    // Dentro do resumo do pedido o botão é desenhado pelo cardápio; aqui só aparece na edição.
    if (!modoEdicao && config.posicao === 'resumo' && pedido.cardapio) return null
    return <BotaoWhatsapp cardapioId={pedido.cardapioId} whatsappId={componente.id} config={config} cardapio={pedido.cardapio} pedido={pedido.pedido} modoEdicao={modoEdicao} className={classe} style={estilo} aoClicar={selecionar} aoCompletarPedido={pedido.cardapio ? e => focarDadosEntrega(e.currentTarget.ownerDocument.getElementById(pedido.idDoResumo ?? 'meu-pedido')) : undefined} />
  }
  if (componente.tipo === 'fluxo') {
    // O fluxo configurado é desenhado na camada da página; somente o vazio ocupa espaço no editor.
    if (!modoEdicao || (media && fluxoNormalizado(componente.fluxo).ativo)) return null
    return <div className={`${classe} site-midia-vazia`} role="img" aria-label="Movimento contínuo" onClick={selecionar}>{media ? <img src={media} alt="" style={{ maxHeight: 220 }} /> : null}<p>Movimento contínuo: aparece atrás de toda a página no site publicado.</p></div>
  }
  if (componente.tipo === 'divisor') return <hr className={classe} style={estilo} onClick={selecionar} />
  if (componente.tipo === 'titulo') {
    // Uma página tem um único h1: o título de abertura. Os demais títulos são h2.
    const Nivel = tituloPrincipal ? 'h1' : 'h2'
    const linhasDoTitulo = componente.titulo.split('\n')
    if (destacaUltimaLinha(componente) && linhasDoTitulo.length > 1) {
      return <Nivel className={classe} style={estilo} data-destaque-ultima-linha="1" onClick={selecionar}><span className="site-titulo-formatado" aria-hidden={modoEdicao ? true : undefined}>{linhasDoTitulo.slice(0, -1).map((linha, posicao) => <span key={posicao}>{linha}</span>)}<em>{linhasDoTitulo[linhasDoTitulo.length - 1]}</em></span>{modoEdicao && <Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Escreva o título" bloco multilinha />}</Nivel>
    }
    return <Nivel className={classe} style={estilo} onClick={selecionar}><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Escreva o título" bloco /></Nivel>
  }
  if (componente.tipo === 'texto') return <p className={classe} style={estilo} onClick={selecionar}><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Clique para escrever" multilinha bloco /></p>
  if (componente.tipo === 'imagem' || componente.tipo === 'gif') {
    if (!media && !modoEdicao) return null
    return media
      ? <figure className={classe} style={estilo} onClick={selecionar}><div className="site-foto-quadro"><img src={media} alt={textoAlternativo(componente)} loading="lazy" /></div><figcaption><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Legenda" /></figcaption></figure>
      : <div className={`${classe} site-midia-vazia`} role="img" aria-label="Imagem ainda não configurada" data-vazio-imagem="1" onClick={selecionar}>Clique para adicionar imagem</div>
  }
  if (componente.tipo === 'marca-animada') {
    if (!media && !modoEdicao) return null
    if (!media) return <div className={`${classe} site-midia-vazia`} role="img" aria-label="Logotipo ainda não configurado" data-vazio-imagem="1" onClick={selecionar}>Clique para adicionar o logotipo</div>
    // Editor e publicação compartilham a mesma animação; apenas a seleção é exclusiva da edição.
    return <div className={classe} style={estilo} onClick={selecionar}><MarcaAnimada url={media} nome={titulo || 'Logotipo'} config={marcaComPadraoDaG3(componente.marca, secaoId)} semMovimento={aparencia.movimento === 'nenhum'} controlesFora={componente.marca?.controlesFora ?? secaoId === 'g3-abertura'} /></div>
  }
  if (componente.tipo === 'galeria' || componente.tipo === 'carrossel') {
    // Cada foto lembra de onde veio (mídia principal ou item da lista) para trocar ou remover a certa.
    const fotos = [
      ...(media ? [{ url: media, indice: -1 }] : []),
      ...componente.itens.map((item, indice) => ({ url: urlSegura(item), indice })).filter((foto) => foto.url),
    ]
    if (!fotos.length && !modoEdicao) return null
    return (
      <div className={classe} style={estilo} aria-label={titulo || 'Galeria de imagens'} onClick={selecionar}>
        {fotos.map((foto, index) => (
          <figure key={`${index}-${foto.url.slice(-24)}`} data-item-edicao={modoEdicao ? foto.indice : undefined}>
            <div className="site-foto-quadro"><img src={foto.url} alt={componente.decorativa ? '' : `${componente.alt || titulo || 'Imagem'} ${index + 1}`} loading="lazy" /></div>
            {modoEdicao && (
              <span className="site-foto-acoes">
                <button type="button" data-acao-imagem="trocar" data-indice={foto.indice} aria-label={`Trocar imagem ${index + 1}`}>Trocar</button>
                <button type="button" data-acao-imagem="remover" data-indice={foto.indice} aria-label={`Remover imagem ${index + 1}`}>×</button>
              </span>
            )}
          </figure>
        ))}
        {modoEdicao && <button type="button" className="site-midia-vazia site-midia-adicionar" data-acao-imagem="adicionar" data-indice="-2">{fotos.length ? '＋ Adicionar imagem' : 'Clique para adicionar imagem'}</button>}
      </div>
    )
  }
  if (componente.tipo === 'video') {
    if (!media && !modoEdicao) return null
    return media
      ? <video className={classe} style={estilo} src={media} controls preload="metadata" onClick={selecionar}>{titulo}</video>
      : <div className={`${classe} site-midia-vazia`} onClick={selecionar}>Adicionar vídeo</div>
  }
  if (componente.tipo === 'tabela') {
    if (!linhas.length && !titulo && !modoEdicao) return null
    return (
      <div className={classe} style={estilo} onClick={selecionar}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título da tabela" /></h3>}
        <table>
          <tbody>{linhas.length === 0
            ? modoEdicao ? <tr><td>Use “Itens” no painel para adicionar linhas</td></tr> : null
            : linhas.map((linha) => (
              <tr key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined}>
                {linha.texto.split('|').map((celula, coluna) => (
                  <td key={coluna}><Editavel valor={celula.trim()} aoConfirmar={editarCelula(linha.indice, coluna)} placeholder="—" semBarra /></td>
                ))}
              </tr>
            ))}</tbody>
        </table>
      </div>
    )
  }
  if (componente.tipo === 'catalogo') {
    const produtos = linhas.map((linha) => ({ indice: linha.indice, partes: linha.texto.split('|').map((parte) => parte.trim()) }))
    if (!produtos.length && componente.preco) produtos.push({ indice: -1, partes: [titulo, componente.preco, texto] })
    if (!produtos.length && !titulo && !modoEdicao) return null
    return (
      <div className={classe} style={estilo} onClick={selecionar}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título do catálogo" /></h3>}
        <div className="site-catalogo" style={colunasParaItens(produtos.length)}>
          {(produtos.length ? produtos : modoEdicao ? [{ indice: -1, partes: ['Produto', 'Preço', 'Descrição'] }] : []).map((produto, posicao) => {
            const editavel = produto.indice >= 0
            return (
              <article key={`${posicao}-${produto.indice}`} data-item-edicao={modoEdicao && produto.indice >= 0 ? produto.indice : undefined}>
                <div className="site-foto" aria-hidden="true" data-variante={posicao % 4}><span>{emoji}</span></div>
                <h4><Editavel valor={produto.partes[0] ?? ''} aoConfirmar={editavel ? editarCelula(produto.indice, 0) : undefined} placeholder="Nome" semBarra /></h4>
                {(produto.partes[1] || editavel) && <strong><Editavel valor={produto.partes[1] ?? ''} aoConfirmar={editavel ? editarCelula(produto.indice, 1) : undefined} placeholder="Preço" semBarra /></strong>}
                {(produto.partes[2] || editavel) && <p><Editavel valor={produto.partes[2] ?? ''} aoConfirmar={editavel ? editarCelula(produto.indice, 2) : undefined} placeholder="Descrição" semBarra /></p>}
              </article>
            )
          })}
        </div>
      </div>
    )
  }
  if (componente.tipo === 'grafico') {
    if (!itens.length && !titulo && !modoEdicao) return null
    return (
      <figure className={`${classe} site-grafico`} style={estilo} aria-label={titulo || 'Gráfico'} onClick={selecionar}>
        {titulo && <figcaption>{titulo}</figcaption>}
        {(linhas.filter(l=>l.texto.trim()).length ? linhas.filter(l=>l.texto.trim()) : modoEdicao ? [{texto:'Exemplo | 50',indice:-1}] : []).map(({texto:linha,indice}) => {
          const [rotulo, valorTexto] = linha.split('|').map((parte) => parte.trim())
          const valor = Math.max(0, Math.min(100, Number(valorTexto) || 0))
          return <div className="site-grafico__linha" key={`${indice}-${rotulo}`} data-item-edicao={modoEdicao && indice>=0?indice:undefined}>
            <span>{rotulo || 'Item'}</span><meter min="0" max="100" value={valor}>{valor}%</meter><output>{valor}%</output>
          </div>
        })}
      </figure>
    )
  }
  if (componente.tipo === 'linha-do-tempo') {
    if (!linhas.length && !titulo && !modoEdicao) return null
    return <div className={classe} style={estilo} onClick={selecionar}>
      {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título" /></h3>}
      <ol className="site-timeline">{linhas.length === 0
        ? modoEdicao ? <li>Use “Itens” no painel para adicionar marcos</li> : null
        : linhas.map((linha) => <li key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined}><Editavel valor={linha.texto} aoConfirmar={editar('item', linha.indice)} placeholder="Marco" /></li>)}</ol>
    </div>
  }
  if (componente.tipo === 'lista' || componente.tipo === 'grade' || componente.tipo === 'colunas') {
    if (!linhas.length && !titulo && !modoEdicao && !blocoDeFilhos) return null
    const vazio = <p className="site-renderer__vazio">Use “Itens” no painel para adicionar itens</p>
    return (
      <div className={classe} style={estilo} onClick={selecionar}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título" /></h3>}
        {linhas.length === 0 ? modoEdicao && !blocoDeFilhos ? vazio : null : componente.tipo === 'lista'
          ? <ul>{linhas.map((linha) => <li key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined}><Editavel valor={linha.texto} aoConfirmar={editar('item', linha.indice)} placeholder="Item" /></li>)}</ul>
          : <div className="site-grade" style={colunasParaItens(linhas.length)}>{linhas.map((linha) => <article key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined}><Editavel valor={linha.texto} aoConfirmar={editar('item', linha.indice)} placeholder="Item" /></article>)}</div>}
        {blocoDeFilhos}
      </div>
    )
  }
  if (componente.tipo === 'preco') {
    if (!componente.preco && !texto && !modoEdicao) return null
    return (
      <div className={classe} style={estilo} onClick={selecionar}>
        <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Nome do plano" /></h3>
        <strong>{modoEdicao ? <Editavel valor={componente.preco} aoConfirmar={editar('preco')} placeholder="R$ 0,00" /> : (componente.preco || texto)}</strong>
      </div>
    )
  }
  if(componente.tipo==='formulario'&&componente.agendamento?.demonstrativo===false)return <div className={classe} style={estilo} onClick={selecionar}><h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Agendamento"/></h3><AgendaReal config={componente.agendamento} endereco={enderecoPublico} edicao={modoEdicao}/></div>
  if(componente.tipo==='formulario'&&componente.agendamento?.demonstrativo===true)return <div className={classe} style={estilo} onClick={selecionar}><h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Agendamento"/></h3>{texto&&<p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Descrição"/></p>}<AgendaDemo config={componente.agendamento} id={(enderecoPublico||'previa')+':'+componente.id} edicao={modoEdicao}/></div>
  if (componente.tipo === 'formulario') {
    const campos = linhas.filter(l=>l.texto.trim()).length ? linhas.filter(l=>l.texto.trim()) : ['Nome', 'E-mail', 'Mensagem'].map((texto,indice)=>({texto,indice:-1-indice}))
    const nomeDoCampo = (campo:string,indice:number)=>campos.filter(c=>c.texto===campo).length>1?campo+'-'+indice:campo
    if (!modoEdicao && !link.toLowerCase().startsWith('mailto:')) {
      return <div className={classe} style={estilo} role="status">
        <h3>{titulo || 'Formulário de contato'}</h3>
        <p>Este formulário ainda não tem um endereço de e-mail de destino.</p>
      </div>
    }

    function enviarFormulario(evento: FormEvent<HTMLFormElement>) {
      evento.preventDefault()
      if (!link.toLowerCase().startsWith('mailto:')) return
      const dados = new FormData(evento.currentTarget)
      const corpo = campos.map(({texto:campo,indice}) => `${campo}: ${String(dados.get(nomeDoCampo(campo,indice)) ?? '')}`).join('\n')
      const separador = link.includes('?') ? '&' : '?'
      window.location.href = `${link}${separador}subject=${encodeURIComponent(titulo || 'Contato pelo site')}&body=${encodeURIComponent(corpo)}`
    }
    return (
      <form className={`${classe} site-formulario`} style={estilo} onClick={selecionar} onSubmit={enviarFormulario}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título do formulário" /></h3>}
        {campos.map(({texto:campo,indice}) => <label key={indice} data-item-edicao={modoEdicao&&indice>=0?indice:undefined}>{campo}
          {campo.toLowerCase().includes('mensagem')
            ? <textarea name={nomeDoCampo(campo,indice)} required readOnly={modoEdicao} />
            : <input
              name={nomeDoCampo(campo,indice)}
              type={campo.toLowerCase().replace(/[-\s]/g, '').includes('email') ? 'email' : 'text'}
              required
              readOnly={modoEdicao}
            />}
        </label>)}
        <button type={modoEdicao ? 'button' : 'submit'}>{texto || 'Enviar'}</button>
      </form>
    )
  }
  if (componente.tipo === 'depoimento') {
    if (!modoEdicao && !texto && !titulo) return null
    const nota = Math.max(0, Math.min(5, Math.round(Number(componente.nota ?? 0))))
    return (
      <figure className={classe} style={estilo} onClick={selecionar}>
        {media
          ? <img className="site-depoimento__foto" src={media} alt={componente.decorativa ? '' : (componente.alt?.trim() || `Foto de ${titulo}`)} loading="lazy" />
          : <span className="site-avatar" aria-hidden="true" data-vazio-imagem={modoEdicao ? '1' : undefined} title={modoEdicao ? 'Clique para adicionar a foto' : undefined}>{iniciais(titulo)}</span>}
        {nota > 0 && <span className="site-estrelas" role="img" aria-label={`Nota ${nota} de 5`}>{'★'.repeat(nota)}{'☆'.repeat(5 - nota)}</span>}
        <blockquote><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Escreva o depoimento" multilinha bloco /></blockquote>
        <figcaption>
          <strong><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Nome" /></strong>
          {(componente.subtitulo || modoEdicao) && <span><Editavel valor={componente.subtitulo ?? ''} aoConfirmar={editar('subtitulo')} placeholder="Cargo ou empresa" /></span>}
        </figcaption>
      </figure>
    )
  }
  if (componente.tipo === 'equipe') {
    if (!linhas.length && !titulo && !modoEdicao) return null
    return (
      <div className={classe} style={estilo} onClick={selecionar}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título" /></h3>}
        <ul className="site-equipe">
          {linhas.map((linha) => {
            const [nome = '', funcao = '', endereco = '', foto = ''] = linha.texto.split('|').map((parte) => parte.trim())
            const fotoSegura = /^https:\/\//i.test(foto) ? urlSegura(foto) : ''
            const perfil = urlSegura(endereco)
            return (
              <li key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined}>
                {fotoSegura ? <img src={fotoSegura} alt={`Foto de ${nome}`} loading="lazy" /> : <span className="site-avatar" aria-hidden="true">{iniciais(nome)}</span>}
                <strong><Editavel valor={nome} aoConfirmar={editarCelula(linha.indice, 0)} placeholder="Nome" /></strong>
                <span><Editavel valor={funcao} aoConfirmar={editarCelula(linha.indice, 1)} placeholder="Função" /></span>
                {perfil && <a href={modoEdicao ? undefined : perfil} target="_blank" rel="noopener noreferrer" onClick={selecionar}>Perfil</a>}
              </li>
            )
          })}
        </ul>
      </div>
    )
  }
  if (componente.tipo === 'mapa') {
    if (!modoEdicao && !texto && !titulo) return null
    // Sem link próprio, o botão abre a busca do endereço no mapa; nada de iframe de terceiros.
    const destino = link.startsWith('https://') ? link
      : texto ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(texto)}` : ''
    return (
      <div className={classe} style={estilo} onClick={selecionar}>
        <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Nome do local" /></h3>
        <p className="site-mapa__endereco"><span aria-hidden="true">📍</span> <Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Endereço" multilinha bloco /></p>
        {(componente.subtitulo || modoEdicao) && <p className="site-mapa__horarios"><span aria-hidden="true">🕒</span> <Editavel valor={componente.subtitulo ?? ''} aoConfirmar={editar('subtitulo')} placeholder="Horários de atendimento" /></p>}
        {destino && <a className="site-mapa__botao" href={modoEdicao ? undefined : destino} target="_blank" rel="noopener noreferrer" onClick={selecionar}>Como chegar</a>}
      </div>
    )
  }
  if (componente.tipo === 'cta-fixo') {
    const destino = link || linkPadrao
    if (!modoEdicao && !(titulo && destino)) return null
    return (
      <aside className={`${classe}${modoEdicao ? '' : ' site-cta-fixo--publicado'}`} style={estilo} onClick={selecionar} aria-label="Chamada fixa">
        {(texto || modoEdicao) && <p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Frase de apoio" /></p>}
        {modoEdicao
          ? <span className="site-cta-fixo__botao"><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Texto do botão" /></span>
          : <a className="site-cta-fixo__botao" href={destino} target={destino.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">{titulo}</a>}
        {modoEdicao && <small>Fica fixa no rodapé do site publicado.</small>}
      </aside>
    )
  }
  if (componente.tipo === 'planos') {
    if (!linhas.length && !titulo && !modoEdicao) return null
    return (
      <div className={classe} style={estilo} onClick={selecionar}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título" /></h3>}
        <div className="site-planos">
          {linhas.map((linha) => {
            const destaque = linha.texto.trim().startsWith('*')
            const [nome = '', valor = '', detalhes = ''] = linha.texto.replace(/^\s*\*\s*/, '').split('|').map((parte) => parte.trim())
            const marca = destaque ? '* ' : ''
            return (
              <article key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined} className={destaque ? 'is-destaque' : undefined}>
                {destaque && <span className="site-planos__selo">Mais escolhido</span>}
                <h4><Editavel valor={nome} aoConfirmar={aoEditar ? (v) => aoEditar('item', marca + trocarCelula(linha.texto.replace(/^\s*\*\s*/, ''), 0, v), linha.indice) : undefined} placeholder="Plano" /></h4>
                <strong><Editavel valor={valor} aoConfirmar={aoEditar ? (v) => aoEditar('item', marca + trocarCelula(linha.texto.replace(/^\s*\*\s*/, ''), 1, v), linha.indice) : undefined} placeholder="R$ 0" /></strong>
                {(detalhes || modoEdicao) && <p><Editavel valor={detalhes} aoConfirmar={aoEditar ? (v) => aoEditar('item', marca + trocarCelula(linha.texto.replace(/^\s*\*\s*/, ''), 2, v), linha.indice) : undefined} placeholder="Detalhes" /></p>}
              </article>
            )
          })}
        </div>
      </div>
    )
  }
  if(componente.tipo==='cena-3d'&&['frente','atras'].includes(componente.cena3d?.passarela?.video?.textoCamada??'')){
    const v=componente.cena3d!.passarela!.video!,fundo=componente.cena3d!.passarela!.fundo
    return <figure className={classe+' site-vitrine-camadas'} data-texto-camada={v.textoCamada} data-composicao-cinematografica={v.composicaoCinematografica?'sim':undefined} data-revelar-marca={v.revelarMarcaNoFim&&v.reproduzirUmaVez?'sim':undefined} data-vitrine-edicao={modoEdicao?'sim':undefined} style={{...estilo,background:v.fundoTransparente?'transparent':fundo}} onClick={selecionar}>
      <div className="site-vitrine-camadas__video"><Cena3D config={componente.cena3d} modoEdicao={modoEdicao} semMovimento={aparencia.movimento==='nenhum'} aoSelecionarObjeto={aoSelecionarObjeto3D}/></div>
      <div className="site-vitrine-camadas__texto">{(titulo||modoEdicao)&&<figcaption><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Titulo da vitrine"/></figcaption>}{(texto||modoEdicao)&&<p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Legenda da vitrine"/></p>}</div>
    </figure>
  }
  if(componente.tipo==='cena-3d')return <figure className={classe} style={estilo} onClick={selecionar}>
    <Cena3D config={componente.cena3d} modoEdicao={modoEdicao} semMovimento={aparencia.movimento==='nenhum'} aoSelecionarObjeto={aoSelecionarObjeto3D}/>
    {(titulo||modoEdicao)&&<figcaption><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título da cena"/></figcaption>}
    {(texto||modoEdicao)&&<p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Legenda da cena"/></p>}
  </figure>
  if (componente.tipo === 'missoes') {
    return (
      <div className={classe} style={estilo} onClick={selecionar}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título da jornada" /></h3>}
        {(texto || modoEdicao) && <p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Instruções" multilinha /></p>}
        {modoEdicao ? <ul className="site-missoes__lista">{linhas.map(l=>{
          const [nome='',pontos='',pergunta='',resposta='',...opcoes]=l.texto.split('|').map(p=>p.trim())
          return <li key={l.indice} data-item-edicao={l.indice} className="site-missoes__edicao"><span><Editavel valor={nome} aoConfirmar={editarCelula(l.indice,0)} placeholder="Missão" /></span><span><Editavel valor={pontos} aoConfirmar={editarCelula(l.indice,1)} placeholder="100" /> XP</span>{pergunta&&<div className="site-desafio"><Editavel valor={pergunta} aoConfirmar={editarCelula(l.indice,2)} placeholder="Pergunta"/><Editavel valor={resposta} aoConfirmar={editarCelula(l.indice,3)} placeholder="Resposta correta"/>{opcoes.map((o,i)=><Editavel key={i} valor={o} aoConfirmar={editarCelula(l.indice,i+4)} placeholder="Outra opção"/>)}</div>}</li>
        })}</ul> : <JornadaDeMissoes key={JSON.stringify([enderecoPublico,componente.id,componente.itens])} itens={componente.itens} endereco={enderecoPublico} componenteId={componente.id}/>}
      </div>
    )
  }
  if (componente.tipo === 'faq') {
    if (!linhas.length && !titulo && !modoEdicao) return null
    return (
      <div className={classe} style={estilo} onClick={selecionar}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título" /></h3>}
        <div className="site-faq">
          {linhas.map((linha) => {
            const [pergunta = '', resposta = ''] = linha.texto.split('|').map((parte) => parte.trim())
            // Na edição tudo fica aberto para poder escrever; no site publicado abre e fecha.
            return modoEdicao
              ? <div key={linha.indice} data-item-edicao={linha.indice} className="site-faq__item"><strong><Editavel valor={pergunta} aoConfirmar={editarCelula(linha.indice, 0)} placeholder="Pergunta" /></strong><p><Editavel valor={resposta} aoConfirmar={editarCelula(linha.indice, 1)} placeholder="Resposta" multilinha bloco /></p></div>
              : <details key={linha.indice} className="site-faq__item"><summary>{pergunta}</summary><p>{resposta}</p></details>
          })}
        </div>
      </div>
    )
  }
  if (componente.tipo === 'indicadores') {
    if (!linhas.length && !titulo && !modoEdicao) return null
    return (
      <div className={classe} style={estilo} onClick={selecionar}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título" /></h3>}
        <ul className="site-indicadores">
          {linhas.map((linha) => {
            const [numero = '', rotulo = ''] = linha.texto.split('|').map((parte) => parte.trim())
            return <li key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined}><strong><Editavel valor={numero} aoConfirmar={editarCelula(linha.indice, 0)} placeholder="0" /></strong><span><Editavel valor={rotulo} aoConfirmar={editarCelula(linha.indice, 1)} placeholder="Descrição" /></span></li>
          })}
        </ul>
      </div>
    )
  }
  if (componente.tipo === 'botao' || componente.tipo === 'link' || componente.tipo === 'contato') {
    const label = titulo || texto || 'Saiba mais'
    // Na edição o rótulo é digitável; por isso o botão vira um bloco simples, sem href nem submit.
    if (modoEdicao) {
      return <div className={classe} style={estilo} onClick={selecionar}><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Texto do botão" /></div>
    }
    if (link) {
      // Contato do portfólio: rótulo à esquerda, handle do endereço à direita (como no site aprovado).
      if (componente.tipo === 'link' && estiloDaSecao?.apresentacao === 'contato-de-portfolio') {
        return <a className={classe} style={estilo} href={link} target={link.startsWith('http') ? '_blank' : undefined} rel="noreferrer" onClick={selecionar}><strong>{label}</strong><span>{alcanceDoLink(link)} ↗</span></a>
      }
      return <a className={classe} style={estilo} href={modoEdicao ? undefined : link} target={/^https?:/i.test(link) ? "_blank" : undefined} rel="noopener noreferrer" onClick={selecionar}>{label}</a>
    }
    return <button className={classe} style={estilo} type="button" onClick={selecionar}>{label}</button>
  }
  if (componente.tipo === 'icone' || componente.tipo === 'forma') {
    return <div className={classe} style={estilo} onClick={selecionar}><span aria-hidden={modoEdicao ? undefined : 'true'}>{modoEdicao ? <Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="◇" /> : (titulo || '◇')}</span>{(texto || modoEdicao) && <p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Legenda" multilinha /></p>}</div>
  }

  // Portfólio aprovado: repositórios e trajetória abrem e fecham no site publicado (na edição
  // continuam cartões abertos para escrever). O desenho vem do acabamento da seção, não do id.
  if (!modoEdicao && componente.tipo === 'projeto' && estiloDaSecao?.apresentacao === 'lista-de-projetos' && !componente.formato) {
    const partes = partesDaDescricaoDoProjeto(componente.texto)
    const selo = componente.preco.trim() || (link ? 'repositório público' : 'sem repositório vinculado')
    const estado = /públic/i.test(selo) ? 'publico' : link ? 'vinculado' : /privad/i.test(selo) ? 'privado' : 'sem-link'
    // Repositório ainda sem conteúdo não entra na numeração: aparece com "--", como no site aprovado.
    const vazio = !link && !texto && itens.length === 0
    const rotuloDoLink = (() => {
      try {
        const endereco = new URL(link)
        if (endereco.hostname.includes('github.com')) {
          const slug = endereco.pathname.replace(/^\/+|\/+$/g, '').toLowerCase()
          if (slug) return `${slug} ↗`
        }
      } catch { /* endereço inválido cai no rótulo padrão */ }
      return 'Abrir no GitHub ↗'
    })()
    return (
      <details className={classe} style={estilo} data-estado={estado} data-vazio={vazio ? '1' : undefined}>
        <summary>
          <span className="portfolio-repo__indice" aria-hidden="true">{vazio ? '--' : '00'}</span>
          <span className="portfolio-repo__principal"><strong>{titulo}</strong>{(componente.subtitulo ?? '').trim() && <span>{componente.subtitulo}</span>}</span>
          <span className="portfolio-repo__selo">{selo}</span>
          <span className="portfolio-repo__mais" aria-hidden="true">+</span>
        </summary>
        <div className="portfolio-repo__corpo">
          {partes.some(Boolean) && (
            <div className="portfolio-repo__explica">
              {partes.map((parte, posicao) => parte && (
                <div key={posicao}><small>{posicao === 0 ? 'Sobre o projeto' : 'O que eu uso aqui'}</small><p>{parte}</p></div>
              ))}
            </div>
          )}
          <div className="portfolio-repo__base">
            {itens.length > 0 && <span className="portfolio-repo__stack">{itens.join(' · ')}</span>}
            {link
              ? <a href={link} target="_blank" rel="noreferrer">{rotuloDoLink}</a>
              : <span className="portfolio-repo__sem-link">{estado === 'privado' ? 'Código privado' : 'Link não vinculado'}</span>}
          </div>
        </div>
      </details>
    )
  }
  if (!modoEdicao && componente.tipo === 'experiencia' && estiloDaSecao?.apresentacao === 'trajetoria-profissional') {
    return (
      <details className={classe} style={estilo} open={primeiro ? true : undefined}>
        <summary>
          <span className="portfolio-linha__periodo">{componente.preco}</span>
          <span className="portfolio-linha__ponto" aria-hidden="true" />
          <span className="portfolio-linha__principal">
            {(componente.subtitulo ?? '').trim() && <small>{componente.subtitulo}</small>}
            <strong>{titulo}</strong>
            {texto && <em>{texto}</em>}
          </span>
          <span className="portfolio-linha__mais" aria-hidden="true">+</span>
        </summary>
        {itens.length > 0 && (
          <div className="portfolio-linha__painel">
            {itens.map((paragrafo, posicao) => (
              <p key={posicao} className={posicao === itens.length - 1 && itens.length > 1 ? 'portfolio-linha__crescimento' : undefined}>{paragrafo}</p>
            ))}
          </div>
        )}
      </details>
    )
  }

  // Na vitrine a imagem fica de um lado e todo o texto do outro, num bloco só (que se centraliza na vertical).
  const formatoIndividual = Boolean(componente.formato && ['cartao','produto','projeto'].includes(componente.tipo))
  const emVitrine = formatoIndividual || ((estiloDaSecao?.disposicao === 'vitrine' || estiloDaSecao?.disposicao === 'cinema') && (componente.tipo === 'produto' || componente.tipo === 'projeto'))
  const conteudoDoCartao = (
    <>
      {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder={componente.tipo === 'projeto' ? 'Nome do projeto' : 'Título'} /></h3>}
      {(componente.subtitulo || (modoEdicao && ['experiencia', 'equipe', 'depoimento', 'mapa', 'cartao', 'projeto'].includes(componente.tipo))) && !media && (
        <small className="site-componente__subtitulo"><Editavel valor={componente.subtitulo ?? ''} aoConfirmar={editar('subtitulo')} placeholder={componente.tipo === 'projeto' ? 'Resumo em uma linha' : componente.tipo === 'cartao' ? 'Rótulo pequeno (opcional)' : 'Empresa, função ou local'} /></small>
      )}
      {modoEdicao && componente.tipo === 'projeto'
        ? <DescricaoDoProjeto texto={componente.texto} aoConfirmar={editar('texto')} />
        : (texto || modoEdicao) && <p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Clique para escrever" multilinha bloco /></p>}
      {modoEdicao && componente.tipo === 'projeto'
        ? <SituacaoDoProjeto valor={componente.preco} aoConfirmar={editar('preco')} />
        : (componente.preco || (modoEdicao && componente.tipo === 'produto')) && <strong><Editavel valor={componente.preco} aoConfirmar={editar('preco')} placeholder="R$ 0,00" /></strong>}
      {linhas.length > 0 && <ul>{linhas.map((linha) => <li key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined}><Editavel valor={linha.texto} aoConfirmar={editar('item', linha.indice)} placeholder="Item" /></li>)}</ul>}
      {link && <a href={modoEdicao ? undefined : link} onClick={selecionar}>Ver mais</a>}
    </>
  )
  return (
    <article className={classe} style={estilo} onClick={selecionar}>
      {media
        ? componente.subtitulo?.trim()
          ? <figure className="site-produto__midia"><img src={media} alt={textoAlternativo(componente)} loading="lazy" /><figcaption><Editavel valor={componente.subtitulo} aoConfirmar={editar('subtitulo')} placeholder="Legenda da imagem" /></figcaption></figure>
          : <img src={media} alt={textoAlternativo(componente)} loading="lazy" />
        : (componente.tipo === 'produto' || componente.tipo === 'projeto') && <div className="site-foto" aria-hidden={modoEdicao ? undefined : 'true'} data-vazio-imagem={modoEdicao ? '1' : undefined} title={modoEdicao ? 'Clique para adicionar imagem' : undefined}><span>{emoji}</span>{modoEdicao && <em>Clique para adicionar imagem</em>}</div>}
      {emVitrine ? <div className="site-produto__texto">{conteudoDoCartao}</div> : conteudoDoCartao}
      {blocoDeFilhos}
    </article>
  )
}

// Edição do projeto: a situação do código é uma escolha entre três opções (nada de "R$" nem texto livre).
function SituacaoDoProjeto({ valor, aoConfirmar }: { valor: string; aoConfirmar?: (valor: string) => void }) {
  // Um texto antigo fora das opções não se perde: aparece como mais uma opção.
  const opcoes = (SITUACOES_DO_PROJETO as readonly string[]).includes(valor) || !valor ? [...SITUACOES_DO_PROJETO] : [valor, ...SITUACOES_DO_PROJETO]
  return (
    <label className="site-projeto__situacao">
      <span>Código</span>
      <select value={valor || SITUACOES_DO_PROJETO[0]} onChange={(evento) => aoConfirmar?.(evento.target.value)} aria-label="Situação do código">
        {opcoes.map((opcao) => <option key={opcao} value={opcao}>{opcao.charAt(0).toUpperCase() + opcao.slice(1)}</option>)}
      </select>
    </label>
  )
}

// Edição do projeto: dois campos com nome em vez de um texto com "linha em branco no meio".
function DescricaoDoProjeto({ texto, aoConfirmar }: { texto: string; aoConfirmar?: (valor: string) => void }) {
  const [sobre, uso] = partesDaDescricaoDoProjeto(texto)
  const juntar = (novoSobre: string, novoUso: string) => (novoSobre || novoUso ? `${novoSobre}\n\n${novoUso}`.trim() : '')
  return (
    <div className="site-projeto__descricao">
      <div><small>Sobre o projeto</small><p><Editavel valor={sobre} aoConfirmar={aoConfirmar && ((valor) => aoConfirmar(juntar(valor.trim(), uso)))} placeholder="O que é o projeto e por que ele existe" multilinha bloco /></p></div>
      <div><small>O que eu uso aqui</small><p><Editavel valor={uso} aoConfirmar={aoConfirmar && ((valor) => aoConfirmar(juntar(sobre, valor.trim())))} placeholder="Tecnologias, ferramentas e decisões técnicas" multilinha bloco /></p></div>
    </div>
  )
}

type PropsDoComponente = Parameters<typeof renderizarComponente>[0]

// Acrescenta ao elemento já desenhado o que vale no site publicado e na prévia: posição/tamanho livres,
// e, só na edição, os dados que a prévia interativa usa para selecionar, arrastar e trocar imagens.
function Componente(props: PropsDoComponente) {
  const no = renderizarComponente(props) as ReactElement<{ className?: string; style?: CSSProperties }> | null
  if (!no) return null
  const { classes, variaveis } = dadosDeLayoutLivre(props.componente.estilo)
  const extra: Record<string, unknown> = {
    className: `${no.props.className ?? ''}${classes.length ? ` ${classes.join(' ')}` : ''}`,
    style: { ...no.props.style, ...variaveis },
    'data-gatilho': props.componente.estilo?.gatilhoLocal,
    'data-card-local': props.componente.estilo?.estiloDosCards,
    'data-card-formato': ['cartao','produto','projeto'].includes(props.componente.tipo) ? props.componente.formato : undefined,
    'data-botao-local': props.componente.estilo?.estiloDosBotoes,
  }
  if (props.componente.tipo === 'titulo') extra.id = 'titulo-' + props.componente.id
  if (!props.modoEdicao && props.enderecoPublico) {extra['data-desempenho-componente']=props.componente.id;const acoes=acoesDoComponente(props.componente,props.linkPadrao);if(acoes.length)extra['data-desempenho-acoes']=acoes.join(' ')}
  if (props.modoEdicao) {
    extra['data-cid'] = props.componente.id
    if(props.componente.bloqueadoEdicao)extra['data-bloqueado-edicao']='true'
    extra['data-sid'] = props.secaoId
    extra['data-tipo-elemento'] = props.componente.tipo
    if (props.componente.exemplo) extra['data-exemplo'] = '1'
    extra.tabIndex = 0
    if (TIPOS_QUE_ACEITAM_IMAGEM.has(props.componente.tipo)) extra['data-aceita-imagem'] = '1'
  }
  return cloneElement(no, extra)
}

export default function RenderizadorDeSite({
  site,
  enderecoPublico,
  modoEdicao = false,
  paginaId,
  secaoSelecionada,
  componenteSelecionado,
  aoSelecionarSecao,
  aoSelecionarCamada,
  aoSelecionarComponente,
  aoSelecionarParteFluxo,
  produtoSelecionado,
  aoSelecionarProduto,
  aoAcaoProduto,
  aoEditarTexto,
}: Props) {
  const aparencia = site.aparencia
  const [paginaEscolhida, setPaginaEscolhida] = useState('')
  const documentacao = site.tipo === 'institucional' && site.segmento === 'documentacao'
  const [buscaDocs, setBuscaDocs] = useState('')
  const [temaDocs, setTemaDocs] = useState<'original' | 'claro'>('original')
  const abrirPagina = (id: string) => { setPaginaEscolhida(id); raiz.current?.ownerDocument.defaultView?.scrollTo(0,0) }
  const paginasVisiveis = site.paginas.filter((item) => item.visivel !== false)
  const idDaPagina = modoEdicao ? paginaId : paginaEscolhida
  const pagina = site.paginas.find((item) => item.id === idDaPagina)
    ?? paginasVisiveis.find((item) => item.inicial)
    ?? paginasVisiveis[0]
    ?? site.paginas[0]
  // No site publicado, seção que só tem mídia ainda não enviada não aparece como título solto.
  // Texto de modelo ainda não editado (exemplo) aparece só no editor: o site publicado nunca mostra placeholders.
  const componentesDaSecao = (secao: SecaoDoSite) => modoEdicao ? secao.componentes : secao.componentes.filter((componente) => !componente.exemplo)
  const secoes = pagina?.secoes.filter((secao) => secao.visivel
    && (modoEdicao || secao.componentes.length === 0 || (componentesDaSecao(secao).length > 0 && !soTemMidiaVazia({ ...secao, componentes: componentesDaSecao(secao) })))) ?? []
  const estrutura = estruturaDoSite(aparencia, secoes)
  const lojaDeCardapio = estrutura === 'loja-de-cardapio'
  // O primeiro título de componente da página é o h1; sem ele, a página fica sem h1 em vez de ter vários.
  // "Em qualquer nível" e "na ordem da página": o elemento vem antes dos filhos, como no HTML.
  const componentesComFilhos = (secao: SecaoDoSite) => todosOsComponentes(secao.componentes, modoEdicao)
  const idDoTituloPrincipal = secoes.flatMap(componentesComFilhos).find((componente) => componente.tipo === 'titulo')?.id
  const titulosDoCapitulo = documentacao && pagina?.slug.startsWith('documentacao-') ? secoes.flatMap(componentesComFilhos).filter(c => c.tipo === 'titulo' && c.id !== idDoTituloPrincipal && c.titulo.trim()) : []
  const temCtaFixo = !modoEdicao && secoes.some((secao) => componentesComFilhos(secao).some((componente) => componente.tipo === 'cta-fixo' && componente.titulo.trim()))
  const digitos = (site.whatsapp ?? '').replace(/\D/g, '')
  const numeroDoWhatsapp = digitos.length >= 10 && digitos.length <= 15 ? (digitos.length <= 11 ? `55${digitos}` : digitos) : ''
  const emoji = EMOJI_POR_SEGMENTO[site.segmento] ?? EMOJI_POR_TIPO[site.tipo] ?? '✦'
  const linkGlobal = numeroDoWhatsapp ? `https://wa.me/${numeroDoWhatsapp}` : ''
  // Rodapé do cardápio: lema da abertura e WhatsApp da loja (o mesmo número do botão de pedido).
  const aberturaDaLoja = secoes.find((secao) => estiloDaSecaoComAcabamento(secao)?.apresentacao === 'abertura-de-loja')
  const lemaDaLoja = site.rodape?.lema ?? aberturaDaLoja?.componentes.find((componente) => componente.tipo === 'texto')?.texto ?? ''
  const { complemento: complementoDoRodape, aviso: avisoDoRodape } = complementoEAvisoDoRodape(site)
  const editarGlobal=(campo:CampoEditavel,secaoId='')=>modoEdicao&&aoEditarTexto?(valor:string)=>aoEditarTexto({campo,secaoId,componenteId:null},valor):undefined
  const [marcaLinha1, marcaLinha2] = linhasDaMarca(site.nome)
  const numeroDaLoja = secoes.flatMap(componentesComFilhos).find((componente) => componente.tipo === 'whatsapp' && componente.whatsapp?.ativo)?.whatsapp?.numero ?? ''
  const lojaValida = numeroDaLoja ? validarNumeroWhatsapp(numeroDaLoja) : null
  const whatsappDaLoja = lojaValida?.valido
    ? { link: `https://wa.me/${lojaValida.numero}`, texto: lojaValida.numero.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3') }
    : null
  const linkPadrao = lojaDeCardapio ? (whatsappDaLoja?.link ?? linkGlobal) : linkGlobal
  const heroEscuroDaPagina = componentesDaSecao(secoes[0] ?? { id: '', titulo: '', visivel: true, componentes: [] })[0]?.tipo === 'titulo'
    && heroEscuro(secoes[0].estilo?.varianteDoHero ?? aparencia.varianteDoHero, aparencia.composicao)
  const menuDePaginas = site.paginas.filter((item) => item.visivel !== false && item.noMenu !== false)

  // Cada cardápio tem seu pedido; duplicar o componente não compartilha o carrinho.
  const componentesDaPagina = secoes.flatMap(componentesComFilhos)
  const cardapiosDaPagina = componentesDaPagina.filter(c=>c.tipo==='cardapio'&&c.cardapio)
  const whatsappDoResumo: ConfigDoWhatsapp | null = componentesDaPagina.find(c=>c.tipo==='whatsapp'&&c.whatsapp?.ativo&&c.whatsapp.posicao==='resumo')?.whatsapp ?? null
  const whatsappDoPedido = whatsappDoResumo ?? componentesDaPagina.find(c=>c.tipo==='whatsapp'&&c.whatsapp?.ativo)?.whatsapp ?? null
  const [pedidosPorCardapio, definirPedidos] = useState<Record<string,Pedido>>({})
  const [ativosPorPagina, definirAtivos] = useState<Record<string,string>>({})
  const chavePagina = JSON.stringify([pagina?.id])
  const cardapioAtivo = cardapiosDaPagina.find(c=>c.id===ativosPorPagina[chavePagina]) ?? cardapiosDaPagina[0]
  const cardapioDaPagina: ConfigDoCardapio | null = cardapioAtivo?.cardapio ?? null
  const rotuloDoPedido = (cardapioDaPagina?.tituloDoPedido?.trim() || 'Meu pedido.').replace(/[.!?]+$/,'') || 'Meu pedido'
  const idDoResumo = (id?:string) => id && id!==cardapiosDaPagina[0]?.id ? 'meu-pedido-'+encodeURIComponent(id) : 'meu-pedido'
  function contextoPara(c?:ComponenteDoSite):ContextoDoPedido {
    const cardapio=c?.cardapio ?? null
    const chave=JSON.stringify([pagina?.id,c?.id])
    return {
      cardapio,
      cardapioId:c?.id,
      whatsappResumoId:componentesDaPagina.find(x=>x.tipo==='whatsapp'&&x.whatsapp===whatsappDoResumo)?.id,
      pedido:cardapio?pedidoValido(cardapio,pedidosPorCardapio[chave]??PEDIDO_VAZIO):PEDIDO_VAZIO,
      aoMudarPedido:proximo=>{
        if(!c||modoEdicao)return
        definirPedidos(atuais=>({...atuais,[chave]:proximo}))
        definirAtivos(atuais=>({...atuais,[chavePagina]:c.id}))
      },
      whatsappDoResumo:modoEdicao?null:whatsappDoResumo,
      whatsappDoPedido:modoEdicao?null:whatsappDoPedido,
      idDoResumo:idDoResumo(c?.id),
      mostrarDoca:c?.id===cardapioAtivo?.id,
    }
  }
  const contextoDoPedido = contextoPara(cardapioAtivo)
  // Um elemento da seção e, recursivamente, os que estão dentro dele: todos usam o mesmo desenho e a mesma seleção.
  const bloqueadosDaPagina=new Set<string>()
  if(modoEdicao){const visitar=(lista:ComponenteDoSite[],herdado=false)=>{for(const c of lista){const b=herdado||c.bloqueadoEdicao===true;if(b)bloqueadosDaPagina.add(c.id);visitar(c.filhos??[],b)}};for(const s of secoes)visitar(s.componentes)}
  const desenharComponente = (secao: SecaoDoSite, componente: ComponenteDoSite, indice = 0): ReactElement => (
    <Componente
      key={componente.id}
      secaoId={secao.id}
      componente={resolverColecao(site,componente)}
      enderecoPublico={enderecoPublico}
      aparencia={aparencia}
      modoEdicao={modoEdicao}
      selecionado={modoEdicao && componenteSelecionado === componente.id}
      aoSelecionar={() => aoSelecionarComponente?.(secao.id, componente.id)}
      aoSelecionarObjeto3D={modoEdicao&&!bloqueadosDaPagina.has(componente.id)&&aoSelecionarParteFluxo?i=>aoSelecionarParteFluxo(secao.id,componente.id,'3d-objeto-'+i):undefined}
      produtoSelecionado={modoEdicao && produtoSelecionado?.componenteId === componente.id ? produtoSelecionado.produtoId : undefined}
      aoSelecionarProduto={modoEdicao && !bloqueadosDaPagina.has(componente.id) && aoSelecionarProduto ? id => aoSelecionarProduto(secao.id, componente.id, id) : undefined}
      aoAcaoProduto={modoEdicao && !bloqueadosDaPagina.has(componente.id) && aoAcaoProduto ? (id, acao) => aoAcaoProduto(secao.id, componente.id, id, acao) : undefined}
      emoji={emoji}
      estiloDaSecao={secao.estilo}
      linkPadrao={linkPadrao}
      pedido={componente.tipo==='cardapio'?contextoPara(componente):contextoDoPedido}
      tituloPrincipal={componente.id === idDoTituloPrincipal}
      primeiro={indice === 0}
      aoEditar={modoEdicao && aoEditarTexto && !bloqueadosDaPagina.has(componente.id) ? (campo, valor, indice) => aoEditarTexto({ secaoId: secao.id, componenteId: componente.id, campo, indice }, valor) : undefined}
      desenharFilhos={(filhos) => filhos.map((filho) => desenharComponente(secao, filho))}
    />
  )
  // Camada de movimento que atravessa o site inteiro (só no site publicado e na prévia da publicação).
  const fluxosDaPagina = componentesDaPagina.filter(componente=>componente.tipo==='fluxo'&&(modoEdicao||!componente.exemplo)&&urlSegura(componente.midia)&&fluxoNormalizado(componente.fluxo).ativo)
  const configDoFluxo = fluxosDaPagina.length>0
  const [movimentoPausado, definirMovimentoPausado] = useState(false)

  // Movimento só existe no site publicado (e na paralaxe da prévia); com "reduzir movimento" nada se move.
  const raiz = useRef<HTMLDivElement>(null)
  const ultimaPaginaDeDesempenho=useRef('')
  useEffect(()=>{if(modoEdicao||!enderecoPublico||!pagina?.id)return;const chave=enderecoPublico+':'+pagina.id;if(ultimaPaginaDeDesempenho.current===chave)return;ultimaPaginaDeDesempenho.current=chave;registrarDesempenho(enderecoPublico,pagina.id,'acesso')},[modoEdicao,enderecoPublico,pagina?.id])
  useEffect(()=>{if(modoEdicao||!enderecoPublico||!pagina?.id||!raiz.current)return;return acompanharPermanencia(raiz.current.ownerDocument,enderecoPublico,pagina.id)},[modoEdicao,enderecoPublico,pagina?.id])
  useEffect(()=>{if(modoEdicao||!enderecoPublico||!pagina?.id||!raiz.current)return;return monitorarComponentes(raiz.current,enderecoPublico,pagina.id)},[modoEdicao,enderecoPublico,pagina?.id])
  const semMovimento = aparencia.movimento === 'nenhum'
    || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const entradaDoSite = aparencia.animacaoDeEntrada ?? DINAMISMO_NEUTRO.animacaoDeEntrada
  const [anima] = useState(() => !modoEdicao && !semMovimento && typeof IntersectionObserver !== 'undefined')
  const idDaPaginaAtiva = pagina?.id

  useEffect(() => {
    const elemento = raiz.current
    if (!elemento || !anima) return
    const janela=elemento.ownerDocument.defaultView
    if(!janela)return
    const cenas=new Map<Element,Element[]>()
    const observador = new janela.IntersectionObserver((entradas) => {
      entradas.forEach((entrada) => {
        if (!entrada.isIntersecting) return
        if(entrada.target.classList.contains('site-revelar'))entrada.target.classList.add('is-visivel')
        for(const alvo of cenas.get(entrada.target)??[])alvo.classList.add('is-visivel')
        observador.unobserve(entrada.target)
      })
    }, { threshold: 0 })
    elemento.querySelectorAll('.site-revelar').forEach(alvo=>{
      const secao=alvo.getAttribute('data-gatilho')==='secao'?alvo.closest('.site-renderer__secao'):null
      if(secao && secao!==alvo){cenas.set(secao,[...(cenas.get(secao)??[]),alvo]);observador.observe(secao)}
      else observador.observe(alvo)
    })
    const revelarFoco = (evento: FocusEvent) => { let alvo = (evento.target as Element | null)?.closest('.site-revelar'); while(alvo && elemento.contains(alvo)) { alvo.classList.add('is-visivel'); if(!cenas.has(alvo))observador.unobserve(alvo); alvo = alvo.parentElement?.closest('.site-revelar') ?? null } }
    elemento.addEventListener('focusin', revelarFoco)
    return () => {
      observador.disconnect()
      elemento.removeEventListener('focusin', revelarFoco)
      elemento.querySelectorAll('.site-revelar.is-visivel').forEach((alvo) => alvo.classList.remove('is-visivel'))
    }
  }, [anima, idDaPaginaAtiva, site])

  // Tipografia do portfólio aprovado: as mesmas famílias do site no ar, carregadas uma vez por documento.
  // Sem rede o CSS cai nas fontes de reserva e o desenho continua legível.
  useEffect(() => {
    const doc = raiz.current?.ownerDocument ?? document
    if (estrutura !== 'portfolio-profissional' || doc.getElementById('fontes-portfolio-profissional')) return
    const folha = doc.createElement('link')
    folha.id = 'fontes-portfolio-profissional'
    folha.rel = 'stylesheet'
    folha.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap'
    doc.head.appendChild(folha)
  }, [estrutura])

  // Botão colocado em posição livre nunca pode cobrir texto no site publicado: se ao medir ele
  // cair sobre um texto vizinho, volta para o lugar normal da seção (na edição a pessoa vê e decide).
  useLayoutEffect(() => {
    const elemento = raiz.current
    if (!elemento || modoEdicao) return
    const conferir = () => {
      elemento.querySelectorAll<HTMLElement>('.site-livre.site-componente--botao, .site-livre.site-componente--contato, .site-livre.site-componente--link').forEach((botao) => {
        botao.classList.remove('site-livre--encaixado')
        const caixa = botao.getBoundingClientRect()
        const textos = botao.parentElement?.querySelectorAll<HTMLElement>('.site-componente--titulo, .site-componente--texto, .site-componente--lista li, .site-componente--cartao p') ?? []
        const cobre = Array.from(textos).some((texto) => {
          if (texto === botao || texto.contains(botao)) return false
          const t = texto.getBoundingClientRect()
          return Math.min(caixa.right, t.right) - Math.max(caixa.left, t.left) > 2 && Math.min(caixa.bottom, t.bottom) - Math.max(caixa.top, t.top) > 2
        })
        if (cobre) botao.classList.add('site-livre--encaixado')
      })
    }
    conferir()
    const janela = elemento.ownerDocument.defaultView ?? window
    janela.addEventListener('resize', conferir)
    return () => janela.removeEventListener('resize', conferir)
  }, [modoEdicao, site, idDaPaginaAtiva])

  useEffect(() => {
    const elemento = raiz.current
    if (!elemento || !aparencia.paralaxe || semMovimento) return
    const fator = 0.18 * (Math.max(0, Math.min(100, Number(aparencia.intensidadeDoMovimento ?? 50))) / 50)
    let quadro = 0
    const atualizar = () => {
      quadro = 0
      const y = Math.max(-120, Math.min(120, -elemento.getBoundingClientRect().top * fator))
      elemento.style.setProperty('--site-paralaxe-y', `${y.toFixed(1)}px`)
    }
    const aoRolar = () => { if (!quadro) quadro = requestAnimationFrame(atualizar) }
    atualizar()
    const doc = elemento.ownerDocument
    doc.addEventListener('scroll', aoRolar, { capture: true, passive: true })
    return () => {
      doc.removeEventListener('scroll', aoRolar, { capture: true })
      cancelAnimationFrame(quadro)
      elemento.style.removeProperty('--site-paralaxe-y')
    }
  }, [aparencia.paralaxe, aparencia.intensidadeDoMovimento, semMovimento])

  // Rolagem para o lado: cada seção é uma "página" da largura da tela. No site publicado a roda do mouse e as
  // setas do teclado passam de uma para a outra; na edição só a rolagem normal e os pontos funcionam.
  const rolagemLateral = aparencia.direcaoDeRolagem === 'horizontal'
  const trilho = useRef<HTMLElement>(null)
  const [secaoAtiva, setSecaoAtiva] = useState(0)

  function irParaIndice(indice: number) {
    const faixa = trilho.current
    if (!faixa) return
    const alvo = Math.max(0, Math.min(faixa.children.length - 1, indice))
    const secao = faixa.children[alvo] as HTMLElement | undefined
    if (!secao) return
    // Só desloca para o lado: scrollIntoView também moveria na vertical por causa da animação de entrada da seção.
    const esquerda = secao.getBoundingClientRect().left - faixa.getBoundingClientRect().left + faixa.scrollLeft
    faixa.scrollTo({ left: esquerda, top: 0, behavior: semMovimento ? 'auto' : 'smooth' })
  }

  function irParaSecaoDoMenu(evento: MouseEvent<HTMLAnchorElement>, id: string) {
    if (!rolagemLateral || modoEdicao) return
    evento.preventDefault()
    const indice = secoes.findIndex((secao) => secao.id === id)
    if (indice >= 0) irParaIndice(indice)
  }

  useEffect(() => {
    const faixa = trilho.current
    if (!rolagemLateral || !faixa) return
    const marcarAtiva = () => setSecaoAtiva(Math.round(faixa.scrollLeft / Math.max(1, faixa.clientWidth)))
    marcarAtiva()
    faixa.addEventListener('scroll', marcarAtiva, { passive: true })
    return () => faixa.removeEventListener('scroll', marcarAtiva)
  }, [rolagemLateral, idDaPaginaAtiva, site])

  useEffect(() => {
    const faixa = trilho.current
    if (!rolagemLateral || modoEdicao || !faixa) return
    let travado = false
    const passar = (sentido: number) => {
      if (travado) return
      travado = true
      irParaIndice(Math.round(faixa.scrollLeft / Math.max(1, faixa.clientWidth)) + sentido)
      window.setTimeout(() => { travado = false }, 650)
    }
    const aoGirarRoda = (evento: WheelEvent) => {
      if (Math.abs(evento.deltaY) <= Math.abs(evento.deltaX)) return
      // Seção mais alta que a tela rola para baixo primeiro; só no fim a roda passa para a próxima.
      const secao = (evento.target as HTMLElement | null)?.closest<HTMLElement>('.site-renderer__secao')
      if (secao && secao.scrollHeight > secao.clientHeight + 1) {
        const noTopo = secao.scrollTop <= 0
        const noFim = secao.scrollTop + secao.clientHeight >= secao.scrollHeight - 1
        if ((evento.deltaY < 0 && !noTopo) || (evento.deltaY > 0 && !noFim)) return
      }
      evento.preventDefault()
      passar(evento.deltaY > 0 ? 1 : -1)
    }
    const aoApertarTecla = (evento: KeyboardEvent) => {
      const alvo = evento.target
      if (alvo instanceof (faixa.ownerDocument.defaultView?.HTMLElement ?? HTMLElement) && (alvo.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(alvo.tagName))) return
      if (evento.key === 'ArrowRight' || evento.key === 'PageDown') { evento.preventDefault(); passar(1) }
      else if (evento.key === 'ArrowLeft' || evento.key === 'PageUp') { evento.preventDefault(); passar(-1) }
      else if (evento.key === 'Home') { evento.preventDefault(); irParaIndice(0) }
      else if (evento.key === 'End') { evento.preventDefault(); irParaIndice(Number.MAX_SAFE_INTEGER) }
    }
    faixa.addEventListener('wheel', aoGirarRoda, { passive: false })
    const janela = faixa.ownerDocument.defaultView ?? window
    janela.addEventListener('keydown', aoApertarTecla)
    return () => {
      faixa.removeEventListener('wheel', aoGirarRoda)
      janela.removeEventListener('keydown', aoApertarTecla)
    }
  }, [rolagemLateral, modoEdicao, idDaPaginaAtiva, site])

  return (
    <div
      ref={raiz}
      data-documentacao={documentacao ? '1' : undefined}
      data-tema-docs={documentacao ? temaDocs : undefined}
      data-pagina-docs={documentacao ? pagina?.slug : undefined}
      onClick={!modoEdicao ? evento => {
        const alvo = evento.target as HTMLElement
        const link = alvo.closest?.('a')?.getAttribute('href')
        if (!link?.startsWith('#pagina-')) return
        const destino = paginasVisiveis.find(p => p.slug === link.slice(8))
        if (destino) { evento.preventDefault(); abrirPagina(destino.id) }
      } : undefined}
      data-desempenho-site={!modoEdicao?enderecoPublico:undefined}
      data-desempenho-pagina={!modoEdicao?pagina?.id:undefined}
      onClickCapture={modoEdicao&&aoSelecionarCamada ? (evento)=>{
        const alvo=evento.target as HTMLElement
        if(!alvo.closest||alvo.closest('[data-cid],a,button,input,textarea,select,[contenteditable],header,footer'))return
        const secao=alvo.closest<HTMLElement>('.site-renderer__secao')
        // A cascata pertence ao documento, mas e desenhada atras das secoes.
        // Detectar o pixel da composicao antes de selecionar o fundo.
        const camadasFluxo=Array.from(evento.currentTarget.querySelectorAll<HTMLElement>('[data-fluxo-edicao]')).reverse().sort((a,b)=>Number(b.dataset.camada==='frente')-Number(a.dataset.camada==='frente'))
        for(const camadaFluxo of camadasFluxo){
          const componenteDoFluxo=fluxosDaPagina.find(c=>c.id===camadaFluxo.dataset.fluxoEdicao)
          if(!componenteDoFluxo||!aoSelecionarComponente||bloqueadosDaPagina.has(componenteDoFluxo.id))continue
          const origem=secoes.find(s=>componentesComFilhos(s).some(c=>c.id===componenteDoFluxo.id))
          if(!origem)continue
          if(camadaFluxo.tagName!=='CANVAS'){
            const b=camadaFluxo.getBoundingClientRect()
            if(Number(camadaFluxo.style.opacity)>0&&evento.clientX>=b.left&&evento.clientX<b.right&&evento.clientY>=b.top&&evento.clientY<b.bottom){
              evento.stopPropagation();evento.preventDefault()
              if(aoSelecionarParteFluxo)aoSelecionarParteFluxo(origem.id,componenteDoFluxo.id,'midia')
              else aoSelecionarComponente(origem.id,componenteDoFluxo.id)
              return
            }
            continue
          }
          const tela=camadaFluxo as HTMLCanvasElement
          const b=tela.getBoundingClientRect()
          if(tela&&b&&b.width>0&&b.height>0&&evento.clientX>=b.left&&evento.clientX<b.right&&evento.clientY>=b.top&&evento.clientY<b.bottom){
            let atingiu=false
            try{
              const x=Math.floor((evento.clientX-b.left)*tela.width/b.width), y=Math.floor((evento.clientY-b.top)*tela.height/b.height)
              atingiu=(tela.getContext('2d')?.getImageData(x,y,1,1).data[3]??0)>32
            }catch{/* A composicao continua acessivel pelas camadas. */}
            if(atingiu){
              evento.stopPropagation();evento.preventDefault()
              const x=(evento.clientX-b.left)*tela.width/b.width, y=(evento.clientY-b.top)*tela.height/b.height
              const limite=Number(tela.dataset.fluxoLimite)+Number(tela.dataset.fluxoInclinacao)*x
              if(aoSelecionarParteFluxo&&Number.isFinite(limite))aoSelecionarParteFluxo(origem.id,componenteDoFluxo.id,y<limite?(atingiuMaoDaCascata(tela,x,y)?'mao':'origem'):'textura')
              else aoSelecionarComponente(origem.id,componenteDoFluxo.id)
              return
            }
          }
        }
        const telas=Array.from(evento.currentTarget.querySelectorAll<HTMLCanvasElement>('canvas.site-fragmentos')).filter(c=>c.parentElement===evento.currentTarget||c.parentElement===secao).reverse()
        for(const tela of telas){
          const b=tela.getBoundingClientRect()
          if(!b.width||!b.height||evento.clientX<b.left||evento.clientX>=b.right||evento.clientY<b.top||evento.clientY>=b.bottom)continue
          try{
            const x=Math.floor((evento.clientX-b.left)*tela.width/b.width),y=Math.floor((evento.clientY-b.top)*tela.height/b.height)
            const ctx=tela.getContext('2d')
            if(ctx&&ctx.getImageData(x,y,1,1).data[3]>20){evento.stopPropagation();evento.preventDefault();aoSelecionarCamada(tela.parentElement===secao?secao?.id??'':'','particulas');return}
          }catch{/* fallback: seleção explícita pelo painel de camadas */}
        }
        evento.stopPropagation();evento.preventDefault();aoSelecionarCamada(secao?.id??'','fundo')
      }:undefined}
      className={`site-renderer site-renderer--${aparencia.composicao ?? 'minimalista'}${modoEdicao ? ' site-renderer--edicao' : ''}${aparencia.movimento === 'nenhum' ? ' site-renderer--sem-movimento' : ''}${anima ? ' site-renderer--anima' : ''}${aparencia.flutuacao && !semMovimento ? ' site-renderer--flutua' : ''}${aparencia.paralaxe && !semMovimento ? ' site-renderer--paralaxe' : ''}${temCtaFixo ? ' site-tem-cta' : ''}`}
      data-cursor={aparencia.cursorDoSite??'padrao'}
      data-tipo-site={site.tipo}
      data-estrutura={estrutura !== 'padrao' ? estrutura : undefined}
      data-fundo={aparencia.tipoDeFundo}
      data-cabecalho={aparencia.varianteDoCabecalho}
      data-rodape={aparencia.varianteDoRodape}
      data-escala={aparencia.escalaDeTexto && aparencia.escalaDeTexto !== 'media' ? aparencia.escalaDeTexto : undefined}
      data-peso-titulos={aparencia.pesoDosTitulos ? '1' : undefined}
      data-peso-texto={aparencia.pesoDoTexto ? '1' : undefined}
      data-tracking={aparencia.espacoEntreLetras !== undefined ? '1' : undefined}
      data-linha={aparencia.alturaDaLinha ? '1' : undefined}
      data-caixa-titulos={aparencia.caixaDosTitulos === 'maiusculas' ? 'maiusculas' : undefined}
      data-caixa-texto={aparencia.caixaDoTexto === 'maiusculas' ? 'maiusculas' : undefined}
      data-hero-escuro={heroEscuroDaPagina ? '1' : undefined}
      data-movimento={configDoFluxo && !semMovimento ? '1' : undefined}
      data-editorial={aparencia.estiloEditorial ? '1' : undefined}
      data-fundo-uniforme={aparencia.fundoUniforme ? '1' : undefined}
      data-titulos-italico={aparencia.titulosEmItalico ? '1' : undefined}
      data-largura={aparencia.larguraDaPagina === 'total' ? 'total' : undefined}
      data-rolagem={rolagemLateral ? 'horizontal' : undefined}
      data-contornos={aparencia.contornos && aparencia.contornos !== 'padrao' ? aparencia.contornos : undefined}
      style={{ ...estiloDaPagina(aparencia), ['--site-marca-linha-1' as string]: JSON.stringify(marcaLinha1), ['--site-marca-linha-2' as string]: JSON.stringify(marcaLinha2) }}
    >
      {documentacao && <CeuDaDocumentacao claro={temaDocs==='claro'} pausado={semMovimento||movimentoPausado}/>}
      <EfeitoDoCursor efeito={aparencia.efeitoDoCursor} cor={aparencia.corDeDestaque} semMovimento={semMovimento||movimentoPausado}/>
      {!modoEdicao && secoes.length > 0 && (
        <a className="site-pular" href={`#${lojaDeCardapio && secoes.some((secao) => secao.id === 'cardapio') ? 'cardapio' : secoes[0].id}`}>
          {lojaDeCardapio ? 'Ir para o cardápio' : 'Pular para o conteúdo'}
        </a>
      )}
      {aparencia.tipoDeFundo === 'fluido' && <FluidoImersivo cor={aparencia.corDoPadrao || aparencia.corDeDestaque} escala={aparencia.escalaDoFundo} pausado={semMovimento || movimentoPausado} />}
      {aparencia.tipoDeFundo === 'video' && urlSegura(aparencia.imagemDeFundo) && (
        <video
          className="site-renderer__video-fundo"
          src={urlSegura(aparencia.imagemDeFundo)}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          tabIndex={-1}
          style={{
            objectFit: aparencia.ajusteDoFundo === 'conter' ? 'contain' : 'cover',
            objectPosition: aparencia.posicaoDoFundo === 'topo' ? 'center top'
              : aparencia.posicaoDoFundo === 'base' ? 'center bottom' : 'center',
          }}
        />
      )}
      {fragmentosAtivos(aparencia.fragmentos) && <CampoDeFragmentos config={aparencia.fragmentos} semMovimento={semMovimento} />}
      {aparencia.opacidadeSobreposta > 0 && (
        <div className="site-renderer__overlay" aria-hidden="true" style={camadaDeSobreposicao(aparencia)} />
      )}
      {fluxosDaPagina.map(componente=>{
        const config=fluxoNormalizado(componente.fluxo),idEdicao=modoEdicao?componente.id:undefined
        return config.modo==='cascata'
          ? <CascataContinua key={componente.id} idEdicao={idEdicao} imagem={urlSegura(componente.midia)} config={{...config,imagemMao:urlSegura(config.imagemMao)}} pausado={movimentoPausado||semMovimento} modoEdicao={modoEdicao}/>
          : <CamadaDeMidia key={componente.id} idEdicao={idEdicao} midia={urlSegura(componente.midia)} config={config} pausado={movimentoPausado} semMovimento={semMovimento}/>
      })}
      <div className="site-renderer__conteudo">
        {(modoEdicao || site.nome || urlSegura(site.logo) || secoes.length > 1 || menuDePaginas.length > 1) && (
          <header className="site-renderer__topo" data-regiao-editavel={modoEdicao?"cabecalho":undefined}>
            {(modoEdicao || site.nome || urlSegura(site.logo)) && (
              <a href="#site-inicio" className="site-renderer__marca" onClick={(evento) => { if (modoEdicao) evento.preventDefault() }}>
                {urlSegura(site.logo)
                  ? <img src={urlSegura(site.logo)} alt={site.nome ? `Logotipo de ${site.nome}` : 'Logotipo'} data-logo-acao={modoEdicao ? 'trocar' : undefined} title={modoEdicao ? 'Clique para trocar o logotipo' : undefined} />
                  : modoEdicao && <span className="site-renderer__logo-vazio" role="button" tabIndex={0} data-logo-acao="trocar">＋ Logo</span>}
                {lojaDeCardapio && !modoEdicao
                  ? <span className="acai-thais__marca">{marcaLinha1}<small>{marcaLinha2}</small></span>
                  : <Editavel valor={site.nome} aoConfirmar={modoEdicao && aoEditarTexto ? (valor) => aoEditarTexto({ secaoId: '', componenteId: null, campo: 'nomeDoSite' }, valor) : undefined} placeholder="Nome do seu site" />}
                {(site.legenda?.trim() || (modoEdicao && !lojaDeCardapio)) && <small className="site-renderer__legenda"><Editavel valor={site.legenda??''} aoConfirmar={editarGlobal('legendaDoSite')} placeholder="Legenda da marca" /></small>}
              </a>
            )}
            <nav aria-label="Navegação do site">
              {menuDePaginas.length > 1
                ? menuDePaginas.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.slug}`}
                    aria-current={item.id === pagina?.id ? 'page' : undefined}
                    onClick={(evento) => {
                      evento.preventDefault()
                      if (!modoEdicao) abrirPagina(item.id)
                    }}
                  >{item.titulo}</a>
                ))
                : secoes.filter((secao) => secao.noMenu !== false).map((secao) => <a key={secao.id} href={`#${secao.id}`} onClick={(evento) => irParaSecaoDoMenu(evento, secao.id)}><Editavel valor={secao.rotuloDoMenu || secao.titulo} aoConfirmar={editarGlobal('rotuloDoMenu',secao.id)} placeholder="Nome do menu" /></a>)}
              {lojaDeCardapio && cardapioDaPagina && <a data-link-pedido href={`#${idDoResumo(cardapioAtivo?.id)}`} onClick={(evento) => irParaSecaoDoMenu(evento, idDoResumo(cardapioAtivo?.id))}>{rotuloDoPedido}</a>}
            </nav>
            {documentacao && <button className="docs-tema" type="button" aria-label="Alternar tema do manual" onClick={() => setTemaDocs(t => t === 'original' ? 'claro' : 'original')}>{temaDocs === 'original' ? '☀' : '☾'}</button>}
            {site.chamada?.texto && urlSegura(site.chamada.link) && (
              <a className="site-renderer__chamada" href={modoEdicao ? undefined : urlSegura(site.chamada.link)} target={/^https?:/i.test(urlSegura(site.chamada.link)) ? "_blank" : undefined} rel="noopener noreferrer" onClick={(evento) => { if (modoEdicao) evento.preventDefault() }}><Editavel valor={site.chamada.texto} aoConfirmar={editarGlobal('chamadaDoSite')} placeholder="Texto do botão" /></a>
            )}
          </header>
        )}
        {pagina && <main id="site-inicio" className="site-renderer__pagina" ref={trilho}>
          {documentacao && !modoEdicao && (pagina.slug === 'manual' || pagina.slug.startsWith('documentacao-')) && <aside className="docs-navegacao" style={{gridRow: "1 / span " + Math.max(1, secoes.length)}} aria-label="Navegação do manual">
            <label>Buscar no manual<input type="search" value={buscaDocs} onChange={e => setBuscaDocs(e.target.value)} placeholder="Buscar assunto" /></label>
            {(() => {
              const manual = site.paginas.find(p => p.slug === 'manual');
              const termos = buscaDocs.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu,'');
              const normal = (v: string) => v.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu,'');
              const grupos = manual?.secoes.filter(s => s.componentes.some(c => c.link.startsWith('#pagina-documentacao-'))) ?? [];
              return grupos.map(grupo => {
                const destinos = grupo.componentes.filter(c => c.link.startsWith('#pagina-documentacao-')).map(c => paginasVisiveis.find(p => p.slug === c.link.slice(8))).filter((p): p is NonNullable<typeof p> => Boolean(p)).filter(p => !termos || normal(p.titulo + ' ' + p.secoes.flatMap(s => s.componentes).map(c => c.titulo + ' ' + c.texto + ' ' + c.itens.join(' ')).join(' ')).includes(termos));
                return destinos.length > 0 && <details key={grupo.id} open={Boolean(termos) || pagina.slug === 'manual' || destinos.some(p => p.id === pagina.id)}><summary>{grupo.titulo}</summary>{destinos.map(p => <a key={p.id} href={'#pagina-' + p.slug} aria-current={p.id === pagina.id ? 'page' : undefined}>{p.titulo}</a>)}</details>
              });
            })()}
          </aside>}
          {documentacao && !modoEdicao && titulosDoCapitulo.length > 0 && <aside className="docs-sumario" aria-label="Sumário do capítulo" style={{gridRow: "1 / span " + Math.max(1, secoes.length)}}>
            <details open><summary>Neste capítulo</summary><nav aria-label="Tópicos do capítulo">{titulosDoCapitulo.map(c => <a key={c.id} href={"#titulo-" + c.id} onClick={evento => { evento.preventDefault(); raiz.current?.ownerDocument.getElementById("titulo-" + c.id)?.scrollIntoView({block:"start",behavior:"auto"}) }}>{c.titulo}</a>)}</nav></details>
          </aside>}
          {secoes.map((secao) => {
            const itensDaSecao = componentesDaSecao(secao)
            // Composição visual dos elementos nativos, sem duplicar seus dados.
            const palco: PassoVisual[] = []
            const idsDoPalco = new Set<string>()
            const downloads: OpcaoDownload[] = []
            const idsDosDownloads = new Set<string>()
            if (documentacao && !modoEdicao && secao.id === 'inicio-s2') {
              itensDaSecao.forEach((c, i) => {
                const imagem = itensDaSecao[i+1]
                if (c.tipo !== 'texto' || !/^0[1-9] · /.test(c.texto) || imagem?.tipo !== 'imagem' || !urlSegura(imagem.midia)) return
                palco.push({id:c.id,descricao:desenharComponente(secao,c,i),imagem:desenharComponente(secao,imagem,i+1),src:urlSegura(imagem.midia),alt:imagem.titulo})
                idsDoPalco.add(c.id); idsDoPalco.add(imagem.id)
              })
            }
            if (documentacao && !modoEdicao && pagina?.slug === 'downloads') {
              itensDaSecao.forEach((c,i)=>{
                if(c.tipo !== 'link' || !/^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\/[^/]+\/[^/]+\.(?:exe|dmg|AppImage|deb)$/i.test(c.link)) return
                const arquivo=c.link.split('/').pop() ?? ''
                const formato=arquivo.split('.').pop() ?? ''
                const sistema=formato.toLowerCase()==='exe'?'Windows':formato.toLowerCase()==='dmg'?'macOS':'Linux'
                const rotulo=sistema==='Windows'?'Windows 10/11':sistema==='macOS'?(arquivo.includes('arm64')?'Apple Silicon':'Intel'):(formato==='AppImage'?'AppImage':'Debian / Ubuntu')
                const instrucao=itensDaSecao[i+1], hash=itensDaSecao[i+2], nome=itensDaSecao[i-1], grupo=itensDaSecao[i-2]
                if(!instrucao || instrucao.tipo!=='texto' || !hash || !/^[a-f0-9]{64}$/i.test(hash.texto.trim()) || nome?.tipo!=='texto') return
                downloads.push({id:c.id,sistema,rotulo,arquivo,formato,link:desenharComponente(secao,c,i),instrucao:desenharComponente(secao,instrucao,i+1),hash:hash.texto.trim()})
                for(const item of [nome,c,instrucao,hash])idsDosDownloads.add(item.id)
                if(grupo?.tipo==='texto' && ['Windows','macOS','Linux'].includes(grupo.texto.trim()))idsDosDownloads.add(grupo.id)
              })
            }

            const fundoProprio = fundoDaSecao(secao.estilo, aparencia)
            const acabamento = estiloDaSecaoComAcabamento(secao)
            // Cabeçalho editorial do portfólio: rótulo + título à esquerda e a introdução (ou o perfil
            // do GitHub, ou os links de contato) à direita. Só vale para a estrutura do portfólio.
            const apresentacaoDoPortfolio = estrutura === 'portfolio-profissional' ? acabamento?.apresentacao : undefined
            const cabecaDoPortfolio = apresentacaoDoPortfolio === 'grade-de-competencias' || apresentacaoDoPortfolio === 'lista-de-projetos'
              || apresentacaoDoPortfolio === 'trajetoria-profissional' || apresentacaoDoPortfolio === 'contato-de-portfolio'
            const contatoDoPortfolio = apresentacaoDoPortfolio === 'contato-de-portfolio'
            const indiceDoTituloDeContato = contatoDoPortfolio ? itensDaSecao.findIndex((componente) => componente.tipo === 'titulo') : -1
            const primeiroDaSecao = itensDaSecao[0]
            const introducaoNaDireita = cabecaDoPortfolio && !contatoDoPortfolio && primeiroDaSecao
              && (apresentacaoDoPortfolio === 'lista-de-projetos' ? primeiroDaSecao.tipo === 'link' : primeiroDaSecao.tipo === 'texto')
              ? primeiroDaSecao
              : undefined
            const itensDoCorpo = contatoDoPortfolio
              ? itensDaSecao.filter((_, indice) => indice !== indiceDoTituloDeContato)
              : introducaoNaDireita ? itensDaSecao.slice(1) : itensDaSecao
            return (
            <section
              key={secao.id}
              id={secao.id}
              data-sid={modoEdicao ? secao.id : undefined}
              data-gatilho={secao.estilo?.gatilhoLocal}
              data-hero={itensDaSecao[0]?.tipo === 'titulo' ? (secao.estilo?.varianteDoHero ?? aparencia.varianteDoHero) : undefined}
              data-cards={secao.estilo?.estiloDosCards ?? aparencia.estiloDosCards}
              data-botoes={secao.estilo?.estiloDosBotoes ?? aparencia.estiloDosBotoes}
              data-divisor={secao.estilo?.divisorDeSecao ?? aparencia.divisorDeSecao}
              data-altura={secao.estilo?.alturaDaSecao === 'tela' ? 'tela' : undefined}
              data-alinha-v={secao.estilo?.alinhamentoVertical}
              data-disposicao={secao.estilo?.disposicao && secao.estilo.disposicao !== 'empilhado' ? secao.estilo.disposicao : undefined}
              data-apresentacao={acabamento?.apresentacao && acabamento.apresentacao !== 'comum' ? acabamento.apresentacao : undefined}
              data-rotulo-numerado={acabamento?.rotuloNumerado ? '1' : undefined}
              data-rotulo-superior={acabamento?.rotuloSuperior ? '1' : undefined}
              data-altura-minima={acabamento?.alturaMinima ? '1' : undefined}
              data-altura-minima-celular={acabamento?.alturaMinimaNoCelular ? '1' : undefined}
              className={`site-renderer__secao${fundoProprio ? ' site-renderer__secao--fundo-proprio' : ''}${fragmentosAtivos(secao.estilo?.fragmentos) ? ' site-renderer__secao--fragmentos' : ''}${itensDaSecao[0]?.tipo === 'titulo' ? ' site-renderer__secao--hero' : ''}${itensDaSecao[0]?.tipo === 'titulo' && (secao.estilo?.varianteDoHero ?? aparencia.varianteDoHero) !== 'cartao' && heroEscuro(secao.estilo?.varianteDoHero ?? aparencia.varianteDoHero, aparencia.composicao) ? ' site-renderer__secao--hero-escuro' : ''}${classeDeEntrada(secao.estilo?.animacaoDeEntrada ?? entradaDoSite)}${modoEdicao && secaoSelecionada === secao.id ? ' is-selecionada' : ''}`}
              style={{ ...estiloLocal(secao.estilo, aparencia), ...variaveisDoAcabamento(acabamento) }}
              onClick={(evento) => aoClicarNaSecao(evento, secao, modoEdicao, aoSelecionarSecao)}
            >
              {fundoProprio && (secao.estilo?.tipoDeFundo==="video" && urlSegura(secao.estilo.imagemDeFundo) ? <FundoVideoSecao url={urlSegura(secao.estilo.imagemDeFundo)} secaoId={secao.id} estilo={fundoProprio.fundo} ajuste={secao.estilo.ajusteDoFundo} posicao={secao.estilo.posicaoDoFundo} semMovimento={semMovimento} edicao={modoEdicao}/> : <div className="site-secao-fundo" aria-hidden="true" data-acao-fundo-secao={modoEdicao ? secao.id : undefined} style={fundoProprio.fundo} />)}
              {secao.estilo?.tipoDeFundo === 'fluido' && <FluidoImersivo local cor={secao.estilo.corDeDestaque ?? aparencia.corDoPadrao ?? aparencia.corDeDestaque} escala={aparencia.escalaDoFundo} pausado={semMovimento || movimentoPausado} />}
              {secao.estilo?.tipoDeFundo === 'fluido' && <FluidoImersivo cor={secao.estilo.corDeDestaque || aparencia.corDoPadrao || aparencia.corDeDestaque} escala={aparencia.escalaDoFundo} pausado={semMovimento || movimentoPausado} />}
              {fundoProprio?.sobreposicao && <div className="site-secao-sobreposicao" aria-hidden="true" style={fundoProprio.sobreposicao} />}
              {fragmentosAtivos(secao.estilo?.fragmentos) && <CampoDeFragmentos config={secao.estilo?.fragmentos} semMovimento={semMovimento} />}
              {cabecaDoPortfolio ? (
                <div className={`portfolio-cabeca portfolio-cabeca--${apresentacaoDoPortfolio}`}>
                  <div className="portfolio-cabeca__titulos">
                    {secao.sobretitulo && <span className="site-renderer__sobretitulo">{secao.sobretitulo}</span>}
                    {apresentacaoDoPortfolio === 'lista-de-projetos' && (
                      <svg className="portfolio-cabeca__github" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .7a11.3 11.3 0 0 0-3.57 22.03c.56.1.77-.24.77-.54v-2.1c-3.14.68-3.8-1.33-3.8-1.33-.51-1.31-1.25-1.66-1.25-1.66-1.03-.7.08-.69.08-.69 1.13.08 1.73 1.17 1.73 1.17 1.01 1.73 2.65 1.23 3.3.94.1-.73.4-1.23.72-1.51-2.51-.29-5.15-1.26-5.15-5.59 0-1.24.44-2.25 1.16-3.04-.12-.29-.5-1.44.11-2.99 0 0 .95-.3 3.11 1.16A10.8 10.8 0 0 1 12 6.16c.96 0 1.92.13 2.82.38 2.16-1.46 3.1-1.16 3.1-1.16.62 1.55.24 2.7.12 2.99.72.79 1.16 1.8 1.16 3.04 0 4.34-2.65 5.3-5.17 5.58.41.35.77 1.04.77 2.09v3.1c0 .3.2.65.78.54A11.3 11.3 0 0 0 12 .7Z"/></svg>
                    )}
                    {contatoDoPortfolio
                      ? indiceDoTituloDeContato >= 0 && desenharComponente(secao, itensDaSecao[indiceDoTituloDeContato], indiceDoTituloDeContato)
                      : (secao.titulo || modoEdicao) && <h2><Editavel valor={secao.titulo} aoConfirmar={modoEdicao && aoEditarTexto ? (valor) => aoEditarTexto({ secaoId: secao.id, componenteId: null, campo: 'tituloDaSecao' }, valor) : undefined} placeholder="Título da seção" bloco /></h2>}
                  </div>
                  {(introducaoNaDireita || contatoDoPortfolio) && (
                    <div className="portfolio-cabeca__lado">
                      {introducaoNaDireita && desenharComponente(secao, introducaoNaDireita)}
                      {contatoDoPortfolio && itensDoCorpo.map((componente, indice) => desenharComponente(secao, componente, indice))}
                    </div>
                  )}
                </div>
              ) : (acabamento?.rotuloNumerado || ((secao.titulo || modoEdicao) && (itensDaSecao[0]?.tipo !== 'cardapio' && (itensDaSecao[0]?.tipo !== 'titulo' || (secao.estilo?.disposicao && secao.estilo.disposicao !== 'a-direita'))))) && <h2><Editavel valor={acabamento?.rotuloNumerado || secao.titulo} aoConfirmar={editarGlobal(acabamento?.rotuloNumerado ? 'rotuloNumerado' : 'tituloDaSecao', secao.id)} placeholder="Título da seção" bloco /></h2>}
              <div className="site-renderer__componentes">
                {acabamento?.apresentacao === 'abertura-com-marca' && acabamento.rotuloSuperior && <span className="site-rotulo-superior"><Editavel valor={acabamento.rotuloSuperior} aoConfirmar={editarGlobal('rotuloSuperior', secao.id)} placeholder="Rótulo superior" /></span>}
                {!cabecaDoPortfolio && (secao.sobretitulo ?? (secao.id === 'acai-da-thais-inicio' ? site.nome : '')) && <span className="site-renderer__sobretitulo"><Editavel valor={secao.sobretitulo ?? site.nome} aoConfirmar={modoEdicao&&aoEditarTexto?(valor)=>aoEditarTexto({secaoId:secao.id,componenteId:null,campo:'sobretituloDaSecao'},valor):undefined} placeholder="Texto acima da seção" /></span>}
                {documentacao && pagina?.slug==='suporte' && secao.id==='suporte-s0' && itensDoCorpo.some(c=>c.id==='suporte-c3') && itensDoCorpo.some(c=>c.id==='suporte-c6') ? (
                  <>
                    {itensDoCorpo.filter(c=>['suporte-c1','suporte-c2'].includes(c.id)).map(c=>desenharComponente(secao,c))}
                    <div className="docs-suporte-grade">
                      <div className="docs-suporte-coluna">
                        {itensDoCorpo.filter(c=>['suporte-c3','suporte-c4'].includes(c.id)).map(c=>desenharComponente(secao,c.id==='suporte-c3'&&!modoEdicao?{...c,titulo:c.titulo.replace(/^1\s*/,'')}:c))}
                        <FormularioSuporteQa edicao={modoEdicao}/>
                        {itensDoCorpo.filter(c=>c.id==='suporte-c5').map(c=>desenharComponente(secao,c))}
                      </div>
                      <aside className="docs-suporte-ajuda">
                        {itensDoCorpo.filter(c=>['suporte-c6','suporte-c7'].includes(c.id)).map(c=>desenharComponente(secao,c.id==='suporte-c6'&&!modoEdicao?{...c,titulo:c.titulo.replace(/^2\s*/,'')}:c))}
                        <div className="docs-suporte-links">{itensDoCorpo.filter(c=>['suporte-c9','suporte-c11','suporte-c13','suporte-c15','suporte-c17'].includes(c.id)).map(c=>{
                          const titulo=['Problemas comuns','Perguntas frequentes','Como instalar','Passo a passo','Segurança e limitações'].find(t=>c.titulo.startsWith(t))
                          return modoEdicao||!titulo?desenharComponente(secao,c):<div key={c.id}>{desenharComponente(secao,{...c,titulo})}<span>{c.titulo.slice(titulo.length)}</span></div>
                        })}</div>
                        {itensDoCorpo.filter(c=>c.id==='suporte-c18').map(c=>desenharComponente(secao,c))}
                      </aside>
                    </div>
                    {itensDoCorpo.filter(c=>!['suporte-c1','suporte-c2','suporte-c3','suporte-c4','suporte-c5','suporte-c6','suporte-c7','suporte-c9','suporte-c11','suporte-c13','suporte-c15','suporte-c17','suporte-c18'].includes(c.id)).map(c=>desenharComponente(secao,c))}
                  </>
                ) : apresentacaoDoPortfolio === 'trajetoria-profissional' ? (
                  <>
                    <div className="portfolio-linha-do-tempo">
                      {itensDoCorpo.filter((componente) => componente.tipo === 'experiencia').map((componente, indice) => desenharComponente(secao, componente, indice))}
                    </div>
                    {itensDoCorpo.filter((componente) => componente.tipo !== 'experiencia').map((componente, indice) => desenharComponente(secao, componente, indice))}
                  </>
                ) : (contatoDoPortfolio ? [] : itensDoCorpo).map((componente, indice) => {
                    if(documentacao && !modoEdicao && pagina?.slug==='demonstracao' && componente.id==='qa-demo-img')return <DemonstracaoPrumoQa key={componente.id} tema={temaDocs}/>
                    if(palco.length && idsDoPalco.has(componente.id))return componente.id===palco[0].id?<PalcoDeRolagem key="palco-docs" passos={palco}/>:null
                    if(downloads.length && secao.id==='downloads-s0' && /^downloads-c\d+$/.test(componente.id)){
                      const obter=(id:string)=>itensDaSecao.find(c=>c.id===id)
                      const mostrar=(id:string)=>{const c=obter(id);return c?desenharComponente(secao,c,itensDaSecao.indexOf(c)):null}
                      const release=obter('downloads-c3')?.texto??''
                      if(componente.id==='downloads-c1')return <SeletorDeDownloads key="downloads-docs" opcoes={downloads}
                        versao={release.match(/v\d+(?:\.\d+)+/)?.[0]} data={release.match(/\d+ de \p{L}+ de \d{4}/u)?.[0]}
                        titulo={mostrar('downloads-c1')} atalhos={<>{mostrar('downloads-c4')}{mostrar('downloads-c5')}</>} ajuda={mostrar('downloads-c31')}
                        seguranca={<>{mostrar('downloads-c30')}{mostrar('downloads-c32')}</>}
                        historico={<>{mostrar('downloads-c34')}{mostrar('downloads-c35')}{mostrar('downloads-c36')}{mostrar('downloads-c37')}{mostrar('downloads-c38')}{mostrar('downloads-c39')}</>}/>
                      if(idsDosDownloads.has(componente.id)||['downloads-c2','downloads-c3','downloads-c4','downloads-c5','downloads-c6','downloads-c30','downloads-c31','downloads-c32','downloads-c33','downloads-c34','downloads-c35','downloads-c36','downloads-c37','downloads-c38','downloads-c39'].includes(componente.id))return null
                    }
                    if(downloads.length && idsDosDownloads.has(componente.id))return componente.id===itensDaSecao.find(c=>idsDosDownloads.has(c.id))?.id?<SeletorDeDownloads key="downloads-docs" opcoes={downloads}/>:null
                    return desenharComponente(secao, componente, indice)
                  })}
                {modoEdicao && itensDaSecao.length === 0 && !secao.titulo.trim() && <p className="site-renderer__vazio">Esta seção está vazia.</p>}
              </div>
              {(() => {
                const barra = acabamento?.barraInferior ?? ''
                return barra && <span className="site-renderer__barra-inferior"><Editavel valor={barra} aoConfirmar={editarGlobal('barraInferior', secao.id)} placeholder="Faixa inferior" /></span>
              })()}
              {acabamento?.apresentacao === 'fechamento-em-faixa' && <>
                {acabamento.faixaEsquerda && <span className="site-faixa-esquerda"><Editavel valor={acabamento.faixaEsquerda} aoConfirmar={editarGlobal('faixaEsquerda', secao.id)} placeholder="Crédito à esquerda" /></span>}
                {acabamento.faixaDireita && <span className="site-faixa-direita"><Editavel valor={acabamento.faixaDireita} aoConfirmar={editarGlobal('faixaDireita', secao.id)} placeholder="Crédito à direita" /></span>}
              </>}
              {(() => {
                const chamada = secao.chamadaDeRolagem ?? (secao.id === 'acai-da-thais-inicio' ? { texto: 'Deslize para escolher', link: '#cardapio' } : null)
                return chamada && chamada.link && <a className="site-renderer__rolar" href={chamada.link} onClick={e=>{if(modoEdicao)e.preventDefault()}}><Editavel valor={chamada.texto} aoConfirmar={modoEdicao&&aoEditarTexto?(valor)=>aoEditarTexto({secaoId:secao.id,componenteId:null,campo:'chamadaDeRolagem'},valor):undefined} placeholder="Texto do link de rolagem" /> <b aria-hidden="true">↓</b></a>
              })()}
            </section>
            )
          })}
          {modoEdicao && secoes.length === 0 && ![site.nome,site.legenda,site.rodape?.esquerda,site.rodape?.direita,site.chamada?.texto].some(t=>t?.trim()) && <p className="site-renderer__vazio site-renderer__vazio-inicial">Este site está em branco.</p>}
        </main>}
        {rolagemLateral && secoes.length > 1 && (
          <nav className="site-renderer__pontos" aria-label="Seções do site">
            {secoes.map((secao, indice) => (
              <button key={secao.id} type="button" aria-label={`Ir para ${secao.titulo || `seção ${indice + 1}`}`} aria-current={indice === secaoAtiva ? 'true' : undefined} onClick={() => irParaIndice(indice)} />
            ))}
          </nav>
        )}
        {(site.nome||modoEdicao) && (
          <footer className="site-renderer__rodape" data-regiao-editavel={modoEdicao?"rodape":undefined}>
            {lojaDeCardapio&&!modoEdicao
              ? <strong className="acai-thais__marca-rodape">{marcaLinha1}<small>{marcaLinha2}</small></strong>
              : <strong><Editavel valor={site.nome} aoConfirmar={editarGlobal('nomeDoSite')} placeholder="Nome do site" /></strong>}
            {aparencia.varianteDoRodape === 'colunas' && secoes.length > 1 && (
              <nav aria-label="Seções do site">{secoes.map((secao) => <a key={secao.id} href={`#${secao.id}`} onClick={e=>{if(modoEdicao)e.preventDefault()}}><Editavel valor={secao.titulo} aoConfirmar={editarGlobal('tituloDaSecao',secao.id)} placeholder="Nome da seção" /></a>)}</nav>
            )}
            {aparencia.varianteDoRodape === 'navegacao' && (
              <nav aria-label="Atalhos do rodapé">
                {secoes.filter((secao) => secao.noMenu !== false && secao.titulo && secao.noRodape !== false && (!lojaDeCardapio || estiloDaSecaoComAcabamento(secao)?.apresentacao !== 'abertura-de-loja')).map((secao) => <a key={secao.id} href={`#${secao.id}`} onClick={e=>{if(modoEdicao)e.preventDefault()}}><Editavel valor={secao.rotuloDoMenu||secao.titulo} aoConfirmar={editarGlobal('rotuloDoMenu',secao.id)} placeholder="Nome do atalho" /></a>)}
                {cardapioDaPagina && <a data-link-pedido href={`#${idDoResumo(cardapioAtivo?.id)}`}>{rotuloDoPedido}</a>}
                {lojaDeCardapio && whatsappDaLoja && <a href={modoEdicao ? undefined : whatsappDaLoja.link} target="_blank" rel="noopener noreferrer" onClick={(evento) => { if (modoEdicao) evento.preventDefault() }}>WhatsApp {whatsappDaLoja.texto}</a>}
                <a href="#site-inicio">{lojaDeCardapio ? 'Voltar ao topo ↑' : 'Voltar ao início ↑'}</a>
              </nav>
            )}
            {(modoEdicao || site.rodape?.esquerda || site.rodape?.direita) && (
              <p className="site-renderer__rodape-texto"><span><Editavel valor={site.rodape?.esquerda??''} aoConfirmar={editarGlobal('rodapeEsquerda')} placeholder="Texto esquerdo do rodapé" /></span><span><Editavel valor={site.rodape?.direita??''} aoConfirmar={editarGlobal('rodapeDireita')} placeholder="Texto direito do rodapé" /></span></p>
            )}
            {linkPadrao && aparencia.varianteDoRodape !== 'navegacao' && <a href={modoEdicao ? undefined : linkPadrao} target="_blank" rel="noopener noreferrer" onClick={(evento) => { if (modoEdicao) evento.preventDefault() }}>Fale com a gente no WhatsApp</a>}
            {lojaDeCardapio && (modoEdicao||lemaDaLoja) && <p className="acai-thais__lema"><Editavel valor={lemaDaLoja} aoConfirmar={editarGlobal('rodapeLema')} placeholder="Lema da loja" /></p>}
            <small>© {new Date().getFullYear()} <Editavel valor={site.nome} aoConfirmar={editarGlobal('nomeDoSite')} placeholder="Nome do site" />{lojaDeCardapio && <Editavel valor={complementoDoRodape} aoConfirmar={editarGlobal('rodapeComplemento')} placeholder="Complemento do copyright" />}</small>
            {lojaDeCardapio && (modoEdicao||avisoDoRodape) && <span className="acai-thais__valores"><Editavel valor={avisoDoRodape} aoConfirmar={editarGlobal('rodapeAviso')} placeholder="Aviso do rodapé" /></span>}
            {lojaDeCardapio && configDoFluxo && !semMovimento && (
              <details className="acai-thais__movimento">
                <summary>Movimento</summary>
                <button type="button" className="site-renderer__pausar acai-thais__pausar" aria-pressed={movimentoPausado} onClick={() => definirMovimentoPausado((atual) => !atual)}>
                  {movimentoPausado ? 'Ativar movimento' : 'Pausar movimento'}
                </button>
              </details>
            )}
          </footer>
        )}
      </div>
      {!lojaDeCardapio && configDoFluxo && !semMovimento && (
        <button type="button" className="site-renderer__pausar" aria-pressed={movimentoPausado} onClick={() => definirMovimentoPausado((atual) => !atual)}>
          {movimentoPausado ? 'Ativar movimento' : 'Pausar movimento'}
        </button>
      )}
      {numeroDoWhatsapp && (
        <a
          className="site-renderer__whatsapp"
          href={modoEdicao ? undefined : `https://wa.me/${numeroDoWhatsapp}`}
          target="_blank"
          rel="noreferrer"
          onClick={(evento) => { if (modoEdicao) evento.preventDefault() }}
        >Falar no WhatsApp</a>
      )}
    </div>
  )
}
