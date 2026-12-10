import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { origemApi } from '../../compartilhado/chamadas-ao-servidor/origem-da-api'
import { comOrigemDaApi, ehMidiaDaBiblioteca } from '../midia/endereco-de-midia'
import { iniciarMarca, normalizarMarca, efeitosAtivosDaMarca, type ControleDaMarca } from '../../compartilhado/visual/marca-fragmentavel'
import { iniciarFragmentos, normalizarFragmentos, type ConfigDeFragmentos } from '../../compartilhado/recursos-3d/fragmentos-metalicos'
import { DINAMISMO_NEUTRO, ESCALAS_DE_TEXTO_FATOR, familiaDaFonte } from '../documento-do-site/modelo-site'
import { luminancia } from '../documento-do-site/opcoes-de-design'
import type { AparenciaDoSite, EstiloDoSite } from '../documento-do-site/modelo-site'
import { limitar } from './texto-editavel'

export const EMOJI_POR_SEGMENTO: Record<string, string> = {
  acai: '🍇', sorveteria: '🍦', pizzaria: '🍕', hamburgueria: '🍔', cafeteria: '☕', restaurante: '🍽️',
  padaria: '🥐', moda: '👗', acessorios: '👜', cosmeticos: '💄', eletronicos: '🎧', artesanato: '🧶',
  decoracao: '🪴', saas: '⚡', beleza: '💅', fotografia: '📷', design: '🎨',
}
export const EMOJI_POR_TIPO: Record<string, string> = {
  cardapio: '🍴', loja: '🛍️', software: '⚡', servicos: '✨', produto: '📦', projeto: '🧩',
  portfolio: '🎨', institucional: '🏢', apresentacao: '🎤',
}

export const COR_PADRAO = '#ffffff'
export const COR_TEXTO_PADRAO = '#3c4147'
export const COR_VALIDA = /^#[0-9a-f]{6}$/i
export const URL_VALIDA = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)[^\s"'<>\\]*$/i

// Só imagens raster importadas: SVG pode carregar script e fica de fora.
export const IMAGEM_IMPORTADA = /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i

export function corSegura(valor: unknown, padrao: string) {
  return typeof valor === 'string' && COR_VALIDA.test(valor) ? valor : padrao
}

// A marca em duas linhas respeita a ordem do nome cadastrado, inclusive MVP Açaí.
export function linhasDaMarca(nome: string): [string, string] {
  const palavras = nome.trim().split(/\s+/)
  return [palavras[0] ?? '', palavras.slice(1).join(' ')]
}

export function urlSegura(valor: unknown) {
  if (typeof valor !== 'string') return ''
  const limpa = valor.trim()
  // Mídia da biblioteca: o documento guarda só /api/v1/midias/<id>; aqui ganha a origem da API (vazia em produção).
  if (ehMidiaDaBiblioteca(limpa)) return comOrigemDaApi(limpa, origemApi)
  return URL_VALIDA.test(limpa) || IMAGEM_IMPORTADA.test(limpa) ? limpa : ''
}

export function sombraCss(sombra: string | undefined) {
  if (sombra === 'forte') return '0 16px 40px rgb(0 0 0 / 18%)'
  if (sombra === 'suave') return '0 8px 24px rgb(0 0 0 / 9%)'
  return 'none'
}

export function estiloLocal(estilo: EstiloDoSite | undefined, aparencia: AparenciaDoSite): CSSProperties {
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
export function variaveisDoAcabamento(estilo: EstiloDoSite | undefined): CSSProperties {
  return {
    ['--secao-rotulo-numerado' as string]: estilo?.rotuloNumerado ? JSON.stringify(estilo.rotuloNumerado) : undefined,
    ['--secao-rotulo-superior' as string]: estilo?.rotuloSuperior ? JSON.stringify(estilo.rotuloSuperior) : undefined,
    ['--secao-faixa-esquerda' as string]: estilo?.faixaEsquerda ? JSON.stringify(estilo.faixaEsquerda) : undefined,
    ['--secao-faixa-direita' as string]: estilo?.faixaDireita ? JSON.stringify(estilo.faixaDireita) : undefined,
    ['--secao-altura-minima' as string]: estilo?.alturaMinima ? `${Math.max(0, Math.min(4000, estilo.alturaMinima))}px` : undefined,
    ['--secao-altura-minima-celular' as string]: estilo?.alturaMinimaNoCelular ? `${Math.max(0, Math.min(4000, estilo.alturaMinimaNoCelular))}px` : undefined,
  }
}

export function camadaDeFundo(aparencia: AparenciaDoSite) {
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
export const RUIDO = (opacidade: number) => `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${opacidade} 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`

// Fundos em padrão feitos só de CSS: a cor do desenho e a escala são ajustáveis.
export function camadaDePadrao(aparencia: AparenciaDoSite, fundo: string, destaque: string, inicio: string, fim: string): CSSProperties {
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
export function CampoDeFragmentos({ config, semMovimento }: { config: unknown; semMovimento: boolean }) {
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
export function MarcaAnimada({ url, nome, config, semMovimento, controlesFora }: { url: string; nome: string; config: unknown; semMovimento: boolean; controlesFora?: boolean }) {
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

export function fragmentosAtivos(config: unknown) {
  return normalizarFragmentos(config).ativo
}

// A seção só tem fundo próprio quando a pessoa escolheu um tipo de fundo para ela.
export function fundoDaSecao(estilo: EstiloDoSite | undefined, aparencia: AparenciaDoSite) {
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

export function camadaDeSobreposicao(aparencia: AparenciaDoSite): CSSProperties {
  const inicio = corSegura(aparencia.corSobreposta, '#000000')
  const fim = corSegura(aparencia.corFinalDaSobreposicao, inicio)
  const angulo = Math.max(0, Math.min(360, Number(aparencia.anguloDoDegrade ?? 135)))
  return {
    background: aparencia.sobreposicao === 'degrade' ? `linear-gradient(${angulo}deg, ${inicio}, ${fim})` : inicio,
    opacity: Math.max(0, Math.min(1, aparencia.opacidadeSobreposta)),
  }
}

export function estiloDaPagina(aparencia: AparenciaDoSite): CSSProperties {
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
