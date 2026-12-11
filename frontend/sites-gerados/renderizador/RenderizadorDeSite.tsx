import { acoesDoComponente } from '../../../backend/sites-gerados/monitoramento/contrato-monitoramento'
import { monitorarComponentes } from '../monitoramento/monitoramento-componentes'
import { registrarDesempenho, acompanharPermanencia } from '../monitoramento/desempenho-publico'
import EfeitoDoCursor from '../componentes/efeitos-visuais/EfeitoDoCursor'
import { resolverColecao } from '../documento-do-site/colecoes-do-site'
import { cloneElement, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactElement } from 'react'
import FluidoImersivo from '../componentes/efeitos-visuais/FluidoImersivo'
import FundoVideoSecao from '../componentes/efeitos-visuais/FundoVideoSecao'
import { DINAMISMO_NEUTRO, complementoEAvisoDoRodape, estiloDaSecaoComAcabamento, estruturaDoSite, todosOsComponentes } from '../documento-do-site/modelo-site'
import type { ComponenteDoSite, SecaoDoSite, WebsiteDocument } from '../documento-do-site/modelo-site'
import { fluxoNormalizado } from '../componentes/efeitos-visuais/movimento-continuo-do-site'
import { PEDIDO_VAZIO, pedidoValido, validarNumeroWhatsapp, type ConfigDoCardapio, type ConfigDoWhatsapp, type Pedido } from '../componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'
import { CamadaDeMidia, CascataContinua, atingiuMaoDaCascata } from '../componentes/efeitos-visuais/FluxoContinuo'
import type { ContextoDoPedido } from '../componentes/cardapio-e-pedido/PedidoNoSite'
import { CeuDaDocumentacao } from '../componentes/efeitos-visuais/CeuDaDocumentacao'
import { FormularioSuporteQa } from '../componentes/documentacao/FormularioSuporteQa'
import { DemonstracaoPrumoQa, PalcoDeRolagem, SeletorDeDownloads, type PassoVisual, type OpcaoDownload } from '../componentes/documentacao/ComponentesDeDocumentacao'
import { EMOJI_POR_SEGMENTO, EMOJI_POR_TIPO, linhasDaMarca, urlSegura, estiloLocal, variaveisDoAcabamento, CampoDeFragmentos, fragmentosAtivos, fundoDaSecao, camadaDeSobreposicao, estiloDaPagina } from './fundo-e-aparencia'
import { type CampoEditavel, type EditarTexto, TIPOS_QUE_ACEITAM_IMAGEM, dadosDeLayoutLivre, Editavel, soTemMidiaVazia, aoClicarNaSecao } from './texto-editavel'
import { heroEscuro, classeDeEntrada, renderizarComponente, type PropsDoComponente } from './desenhar-componente'
import './renderizador-de-site.css'
import '../componentes/documentacao/portal-documentacao.css'
export type { CampoEditavel, AlvoDeTexto, EditarTexto } from './texto-editavel'
export { TIPOS_QUE_ACEITAM_IMAGEM, partesDaDescricaoDoProjeto } from './texto-editavel'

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
  // Página que é só o protótipo incorporado: tela cheia, sem cabeçalho, título nem rodapé da plataforma (no editor tudo continua à vista).
  const soIncorporado = !modoEdicao && secoes.length > 0 && secoes.every((secao) => secao.componentes.length > 0 && secao.componentes.every((componente) => componente.tipo === 'incorporar'))
  // Mesma regra no editor: cabeçalho (logo, nome, menu) e rodapé da plataforma não aparecem em volta do protótipo.
  const paginaSoDoPrototipo = secoes.length > 0 && secoes.every((secao) => secao.componentes.length > 0 && secao.componentes.every((componente) => componente.tipo === 'incorporar'))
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
      className={`site-renderer site-renderer--${aparencia.composicao ?? 'minimalista'}${soIncorporado ? ' site-renderer--incorporado' : ''}${modoEdicao ? ' site-renderer--edicao' : ''}${aparencia.movimento === 'nenhum' ? ' site-renderer--sem-movimento' : ''}${anima ? ' site-renderer--anima' : ''}${aparencia.flutuacao && !semMovimento ? ' site-renderer--flutua' : ''}${aparencia.paralaxe && !semMovimento ? ' site-renderer--paralaxe' : ''}${temCtaFixo ? ' site-tem-cta' : ''}`}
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
        {!soIncorporado && !paginaSoDoPrototipo && (modoEdicao || site.nome || urlSegura(site.logo) || secoes.length > 1 || menuDePaginas.length > 1) && (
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
            // Seção que só tem o protótipo incorporado: sem título, sobretítulo, divisor nem espaço em volta (o site é o próprio protótipo).
            const soPrototipo = itensDaSecao.length > 0 && itensDaSecao.every((componente) => componente.tipo === 'incorporar')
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
            const temPuzzle = itensDaSecao.some((c) => c.formato === 'quebra-cabeca')
            const ehHero = itensDaSecao[0]?.tipo === 'titulo' || temPuzzle
            return (
            <section
              key={secao.id}
              id={secao.id}
              data-sid={modoEdicao ? secao.id : undefined}
              data-gatilho={secao.estilo?.gatilhoLocal}
              data-hero={ehHero ? (secao.estilo?.varianteDoHero ?? aparencia.varianteDoHero) : undefined}
              data-cards={secao.estilo?.estiloDosCards ?? aparencia.estiloDosCards}
              data-botoes={secao.estilo?.estiloDosBotoes ?? aparencia.estiloDosBotoes}
              data-divisor={soPrototipo ? 'reto' : secao.estilo?.divisorDeSecao ?? aparencia.divisorDeSecao}
              data-so-prototipo={soPrototipo ? '1' : undefined}
              data-altura={secao.estilo?.alturaDaSecao === 'tela' ? 'tela' : undefined}
              data-alinha-v={secao.estilo?.alinhamentoVertical}
              data-disposicao={secao.estilo?.disposicao && secao.estilo.disposicao !== 'empilhado' ? secao.estilo.disposicao : undefined}
              data-apresentacao={acabamento?.apresentacao && acabamento.apresentacao !== 'comum' ? acabamento.apresentacao : undefined}
              data-rotulo-numerado={acabamento?.rotuloNumerado ? '1' : undefined}
              data-rotulo-superior={acabamento?.rotuloSuperior ? '1' : undefined}
              data-altura-minima={acabamento?.alturaMinima ? '1' : undefined}
              data-altura-minima-celular={acabamento?.alturaMinimaNoCelular ? '1' : undefined}
              className={`site-renderer__secao${fundoProprio ? ' site-renderer__secao--fundo-proprio' : ''}${fragmentosAtivos(secao.estilo?.fragmentos) ? ' site-renderer__secao--fragmentos' : ''}${ehHero ? ' site-renderer__secao--hero' : ''}${ehHero && (secao.estilo?.varianteDoHero ?? aparencia.varianteDoHero) !== 'cartao' && heroEscuro(secao.estilo?.varianteDoHero ?? aparencia.varianteDoHero, aparencia.composicao) ? ' site-renderer__secao--hero-escuro' : ''}${classeDeEntrada(secao.estilo?.animacaoDeEntrada ?? entradaDoSite)}${modoEdicao && secaoSelecionada === secao.id ? ' is-selecionada' : ''}`}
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
              ) : !soPrototipo && !temPuzzle && (acabamento?.rotuloNumerado || ((secao.titulo || modoEdicao) && (itensDaSecao[0]?.tipo !== 'cardapio' && (itensDaSecao[0]?.tipo !== 'titulo' || (secao.estilo?.disposicao && secao.estilo.disposicao !== 'a-direita'))))) && <h2><Editavel valor={acabamento?.rotuloNumerado || secao.titulo} aoConfirmar={editarGlobal(acabamento?.rotuloNumerado ? 'rotuloNumerado' : 'tituloDaSecao', secao.id)} placeholder="Título da seção" bloco /></h2>}
              <div className="site-renderer__componentes">
                {acabamento?.apresentacao === 'abertura-com-marca' && acabamento.rotuloSuperior && <span className="site-rotulo-superior"><Editavel valor={acabamento.rotuloSuperior} aoConfirmar={editarGlobal('rotuloSuperior', secao.id)} placeholder="Rótulo superior" /></span>}
                {!cabecaDoPortfolio && !soPrototipo && (secao.sobretitulo ?? (secao.id === 'acai-da-thais-inicio' ? site.nome : '')) && <span className="site-renderer__sobretitulo"><Editavel valor={secao.sobretitulo ?? site.nome} aoConfirmar={modoEdicao&&aoEditarTexto?(valor)=>aoEditarTexto({secaoId:secao.id,componenteId:null,campo:'sobretituloDaSecao'},valor):undefined} placeholder="Texto acima da seção" /></span>}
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
        {!soIncorporado && !paginaSoDoPrototipo && (site.nome||modoEdicao) && (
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
