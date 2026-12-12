import { caminhoPublico, enderecoNaRaiz } from '../../backend/sites-gerados/publicacao/endereco-publico'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type SyntheticEvent } from 'react'
import TelaInicial from '../plataforma/autenticacao/TelaInicial'
import { prepararCompartilhamento, copiarCompartilhamento } from '../plataforma/editor/ferramentas/compartilhar-site'
import ExemplosDeSites from '../plataforma/paginas-publicas/ExemplosDeSites'
import { PaginaDeDocumentacao, PaginaDePlanos, PaginaDePrivacidade, PaginaDeTermos } from '../plataforma/paginas-publicas/PaginasPublicas'
import MinhaAssinatura from '../plataforma/assinaturas/MinhaAssinatura'
import SolicitacoesDeServico from '../plataforma/servicos/SolicitacoesDeServico'
import AutorizacoesDeEdicao from '../plataforma/servicos/AutorizacoesDeEdicao'
const AgendaProfissional = lazy(() => import('../plataforma/editor/componentes-do-site/agendamento/AgendaProfissional'))
const GestaoAgenda = lazy(() => import('../plataforma/editor/componentes-do-site/agendamento/GestaoAgenda'))
const Comercial = lazy(() => import('../plataforma/administracao/Comercial'))
const Desempenho = lazy(() => import('../plataforma/administracao/desempenho/Desempenho'))

// O editor só entra em cena quando a pessoa abre o próprio site. Carregado sob demanda,
// ele não pesa no login, nos exemplos nem nos sites publicados.
const carregarEditor = () => import('../plataforma/editor/EditorDeSite')
const EditorDeSite = lazy(carregarEditor)
const carregandoEditor = <main className="prototype-shell" role="status" aria-live="polite"><p style={{margin:'auto',padding:'24px',color:'var(--ds-texto)'}}>Carregando seu site...</p></main>
import {
  buscarMeuPortfolio,
  criarMeuSite,
  esperaDaTentativa,
  ServicoIndisponivelError,
  TENTATIVAS_AUTOMATICAS,
  definirEmExemplos,
  excluirMeuSite,
  listarMeusSites,
  alterarSenha,
  atualizarNomeDaConta,
  buscarMinhaConta,
  excluirMinhaConta,
  iniciarVinculacaoGoogle,
  limparSessaoLocal,
  listarSessoes,
  portfolioPublicadoExiste,
  redefinirSenha,
  revogarSessao,
  sair,
  solicitarRedefinicaoSenha,
  temSessao,
  type MeuPortfolio,
  type MinhaConta,
  type ResumoDeSite,
  type SessaoAtiva,
} from '../plataforma/autenticacao/sessao'


// Arquivos carregados sobre o protótipo, na ordem em que sempre foram carregados.
const arquivosDoPrototipo: ReadonlyArray<readonly ['css' | 'js', string, string]> = [
  ['css', 'portfolio-toolbar-so-icones-css', `/plataforma/editor/estilos/toolbar-so-icones.css`],
  ['js', 'portfolio-toolbar-so-icones-js', `/plataforma/editor/quadro-do-prototipo/toolbar-so-icones.js`],
  ['js', 'portfolio-arrastar-elementos-js', `/plataforma/editor/quadro-do-prototipo/arrastar-elementos.js`],
  ['css', 'portfolio-chat-conversacional-css', '/sites-gerados/componentes/assistente-do-site/chat-conversacional.css'],
  ['js', 'portfolio-three-js', '/sites-gerados/componentes/assistente-do-site/three-0.159.0.min.js'],
  ['js', 'portfolio-robos-3d-prumo-js', '/sites-gerados/componentes/assistente-do-site/robos-3d-prumo.js'],
  ['js', 'portfolio-chat-conversacional-js', '/sites-gerados/componentes/assistente-do-site/chat-conversacional.js'],
  ['css', 'portfolio-projetos-e-editor-claro-css', `/plataforma/editor/estilos/projetos-e-editor-claro.css`],
  ['js', 'portfolio-orbita-suave-icone-projetos-js', `/sites-gerados/componentes/efeitos-visuais/orbita/orbita-suave-icone-projetos.js`],
  ['css', 'portfolio-esfera-aparencia-compacta-css', `/plataforma/editor/estilos/esfera-aparencia-compacta.css`],
  ['js', 'portfolio-esfera-aparencia-compacta-js', `/plataforma/editor/quadro-do-prototipo/esfera-aparencia-compacta.js`],
  ['js', 'portfolio-orbita-sem-piso-js', `/sites-gerados/componentes/efeitos-visuais/orbita/orbita-sem-piso.js`],
  ['js', 'portfolio-orbitas-curvas-sem-piso-js', `/sites-gerados/componentes/efeitos-visuais/orbita/orbitas-curvas-sem-piso.js`],
  ['js', 'portfolio-canvas-respiro-vertical-js', `/plataforma/editor/quadro-do-prototipo/canvas-respiro-vertical.js`],
  ['css', 'portfolio-aparencia-design-system-css', `/plataforma/editor/estilos/aparencia-design-system.css`],
  ['js', 'portfolio-aparencia-design-system-js', `/plataforma/editor/quadro-do-prototipo/aparencia-design-system.js`],
  ['css', 'portfolio-composicao-de-secao-css', `/plataforma/editor/estilos/composicao-de-secao.css`],
  ['js', 'portfolio-composicao-de-secao-js', `/plataforma/editor/quadro-do-prototipo/composicao-de-secao.js`],
  ['css', 'portfolio-cta-assistente-discreto-css', `/sites-gerados/componentes/assistente-do-site/cta-assistente-discreto.css`],
  ['js', 'portfolio-cta-balao-lateral-js', `/sites-gerados/componentes/assistente-do-site/cta-balao-lateral.js`],
  ['css', 'portfolio-biblioteca-elementos-do-quadro-css', `/plataforma/editor/estilos/biblioteca-elementos-do-quadro.css`],
  ['js', 'portfolio-gerador-elementos-do-quadro-js', `/plataforma/editor/quadro-do-prototipo/gerador-elementos-do-quadro.js`],
  ['css', 'portfolio-elementos-gerados-visiveis-css', `/plataforma/editor/estilos/elementos-gerados-visiveis.css`],
  ['js', 'portfolio-edicao-contextual-de-texto-js', `/plataforma/editor/quadro-do-prototipo/edicao-contextual-de-texto.js`],
  ['css', 'portfolio-cor-unica-do-sistema-css', `/plataforma/editor/estilos/cor-unica-do-sistema.css`],
  ['js', 'portfolio-sincronizacao-da-cor-js', `/plataforma/editor/quadro-do-prototipo/sincronizacao-da-cor.js`],
  ['css', 'portfolio-icones-livres-css', `/plataforma/editor/estilos/icones-livres.css`],
  ['js', 'portfolio-icones-livres-js', `/plataforma/editor/quadro-do-prototipo/icones-livres.js`],
  ['css', 'portfolio-robo-e-cta-independentes-css', `/sites-gerados/componentes/assistente-do-site/robo-e-cta-independentes.css`],
  ['js', 'portfolio-robo-e-cta-independentes-js', `/sites-gerados/componentes/assistente-do-site/robo-e-cta-independentes.js`],
  // v199 substitui a pilha experimental v190-v198 por uma única fonte de verdade.
  ['css', 'portfolio-editor-responsividade-css', `/plataforma/editor/estilos/editor-responsividade.css`],
  ['js', 'portfolio-editor-responsividade-js', `/plataforma/editor/quadro-do-prototipo/editor-responsividade.js`],
]

function carregarArquivo(doc: Document, tipo: 'css' | 'js', id: string, src: string) {
  if (doc.getElementById(id)) return

  if (tipo === 'css') {
    const link = doc.createElement('link')
    link.id = id
    link.rel = 'stylesheet'
    link.href = src
    doc.head.appendChild(link)
    return
  }

  const script = doc.createElement('script')
  script.id = id
  script.src = src
  doc.body.appendChild(script)
}

interface QuadroProps {
  endereco: string
  // Só o site estático, sem API, ainda mostra o protótipo da Ana; com API todo site usa o renderizador genérico.
  prototipo: boolean
}

// Quadro do site publicado para quem visita: sem cadeado nem login, só o portfólio.
function QuadroDoPortfolio({ endereco, prototipo }: QuadroProps) {
  // O protótipo traz o conteúdo da Ana. O quadro só aparece depois de carregar o conteúdo
  // solicitado, para não exibir dados ou preferências de outra conta durante a troca.
  const [conteudoDaContaPronto, setConteudoDaContaPronto] = useState(false)

  async function aoCarregar(evento: SyntheticEvent<HTMLIFrameElement>) {
    const quadro = evento.currentTarget
    const janela = quadro.contentWindow as (Window & Record<string, any>) | null
    const doc = quadro.contentDocument
    if (!janela || !doc) return

    if (!prototipo) {
      setConteudoDaContaPronto(true)
      return
    }

    arquivosDoPrototipo.forEach(([tipo, id, src]) => carregarArquivo(doc, tipo, id, src))

    // A aba mostra o título individual do site publicado, não o da tela inicial.
    if (doc.title) document.title = doc.title

    const estilo = doc.createElement('style')
    estilo.textContent = '#portfolioLock,#editorLogin,#editorBackdrop,[data-sem-conteudo]{display:none!important}'
    doc.head.appendChild(estilo)
    try {
      await janela.__portfolioLoadFromServer?.(false)
      janela.dispatchEvent(new janela.CustomEvent('portfolio:assistant-state'))
    } finally {
      setConteudoDaContaPronto(true)
    }
  }

  return (
    <main className="prototype-shell">
      <iframe
        className="prototype-frame"
        allowFullScreen
        src={`${prototipo ? '/prototipo.html' : '/site-generico.html'}?portfolio=${encodeURIComponent(endereco)}`}
        title="Portfólio profissional"
        style={{ visibility: conteudoDaContaPronto ? 'visible' : 'hidden' }}
        onLoad={aoCarregar}
      />
    </main>
  )
}

function PortfolioPublico({ endereco }: { endereco: string }) {
  const [situacao, setSituacao] = useState<'consultando' | 'existe' | 'nao-existe' | 'suspenso' | 'sem-api'>('consultando')

  useEffect(() => {
    portfolioPublicadoExiste(endereco).then(setSituacao)
  }, [endereco])

  if (situacao === 'consultando') return <main className="prototype-shell" />
  // Site suspenso (trial vencido ou suspensão manual): página neutra, sem dados financeiros nem da conta.
  if (situacao === 'suspenso') {
    return (
      <main className="inicio-vazio">
        <h1>Site temporariamente indisponível</h1>
        <p>Este site está temporariamente indisponível.</p>
        <a href="/">Ir para o Prumo Portfolio</a>
      </main>
    )
  }
  // Sem API (site estático) só a Ana tem conteúdo próprio dentro do protótipo.
  if (situacao === 'nao-existe' || (situacao === 'sem-api' && endereco !== 'ana')) {
    return (
      <main className="inicio-vazio">
        <h1>Portfólio não encontrado</h1>
        <p>Este endereço não existe ou ainda não foi publicado.</p>
        <a href="/">Ir para o Prumo Portfolio</a>
      </main>
    )
  }
  return (
    <QuadroDoPortfolio endereco={endereco} prototipo={situacao === 'sem-api'} />
  )
}

function AreaDoUsuario({ aoSair }: { aoSair: () => void }) {
  const [meu, setMeu] = useState<MeuPortfolio | null>(null)
  const [aviso, setAviso] = useState('')
  const [painelSeguranca, setPainelSeguranca] = useState(false)
  // O painel "Minha conta" abre encostado no ícone da conta (que fica no fim da barra), não no canto esquerdo da tela.
  const botaoDaConta = useRef<HTMLButtonElement>(null)
  const [direitaDoPainelDaConta, setDireitaDoPainelDaConta] = useState<number | undefined>(undefined)
  const [sessoes, setSessoes] = useState<SessaoAtiva[]>([])
  const [senhaAtual, setSenhaAtual] = useState('')
  const [senhaNova, setSenhaNova] = useState('')
  // Contas criadas pelo Google ainda não têm senha local: a troca por senha atual
  // nunca funcionaria para elas. O caminho pelo código do e-mail cria a primeira senha.
  const [modoSenha, setModoSenha] = useState<'atual' | 'codigo'>('atual')
  const [codigoSenha, setCodigoSenha] = useState('')
  const [codigoEnviado, setCodigoEnviado] = useState(false)
  const [conta, setConta] = useState<MinhaConta | null>(null)
  const [nomeEditado, setNomeEditado] = useState('')
  const [confirmacaoExclusao, setConfirmacaoExclusao] = useState('')
  const [mensagemSeguranca, setMensagemSeguranca] = useState('')
  const [processandoSeguranca, setProcessandoSeguranca] = useState(false)
  const [sites, setSites] = useState<ResumoDeSite[]>([])
  const [painelSites, setPainelSites] = useState(false)
  const [painelAgenda,setPainelAgenda]=useState(false)
  const [painelProfissional,setPainelProfissional]=useState(false)
  const [sessaoRevogada, setSessaoRevogada] = useState(false)
  const [ocultarAvisoSessao, setOcultarAvisoSessao] = useState(false)
  useEffect(() => {
    const avisar = () => { setSessaoRevogada(true); setOcultarAvisoSessao(false) }
    window.addEventListener('prumo-sessao-invalida', avisar)
    return () => window.removeEventListener('prumo-sessao-invalida', avisar)
  }, [])
  function entrarNovamente() {
    if (editorComAlteracoes.current && !window.confirm('Há alterações não salvas. Deseja entrar novamente? O rascunho local pode ser recuperado na mesma conta.')) return
    limparSessaoLocal()
    aoSair()
  }
  // O botão "Administrador" só aparece para a administradora; a API confere o papel de novo em cada chamada.
  const [ehAdministradora, setEhAdministradora] = useState(false)
  const [painelComercial, setPainelComercial] = useState(false)
  const [siteDesempenho,setSiteDesempenho]=useState<string|null>(null)
  // A API não respondeu ao abrir o site: mostra o aviso e reconecta sem desconectar a pessoa.
  const [indisponivel, setIndisponivel] = useState(false)
  const [tentativaDeConexao, setTentativaDeConexao] = useState(0)
  const temporizador = useRef<number | undefined>(undefined)
  useLayoutEffect(() => {
    if (!painelSeguranca) return
    const alinharAoIcone = () => {
      // No celular, o CSS posiciona o painel entre as duas margens da tela.
      if (window.matchMedia('(max-width: 520px)').matches) {
        setDireitaDoPainelDaConta(undefined)
        return
      }
      const caixa = botaoDaConta.current?.getBoundingClientRect()
      if (!caixa) return
      // O ícone pode ficar perto da borda esquerda: alinhar pela direita sem
      // limitar a posição coloca parte do painel de 340px fora do viewport.
      const larguraDisponivel = document.documentElement.clientWidth
      const margem = 16
      const larguraPainel = Math.min(340, larguraDisponivel - 2 * margem)
      const direitaMaxima = larguraDisponivel - larguraPainel - margem
      setDireitaDoPainelDaConta(Math.min(direitaMaxima, Math.max(margem, Math.round(larguraDisponivel - caixa.right))))
    }
    alinharAoIcone()
    window.addEventListener('resize', alinharAoIcone)
    return () => window.removeEventListener('resize', alinharAoIcone)
  }, [painelSeguranca])
  // Esc fecha o painel flutuante aberto (conta, meus sites ou administrador), como os diálogos do editor.
  useEffect(() => {
    if (!painelSites && !painelSeguranca && !painelComercial) return
    const fecharComEsc = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape' || evento.defaultPrevented) return
      setPainelSites(false)
      setPainelSeguranca(false)
      setPainelComercial(false)
    }
    window.addEventListener('keydown', fecharComEsc)
    return () => window.removeEventListener('keydown', fecharComEsc)
  }, [painelSites, painelSeguranca, painelComercial])
  const editorComAlteracoes = useRef(false)

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('google') === 'vinculado') {
      window.history.replaceState({}, '', '/')
      setMensagemSeguranca('Sua conta Google foi vinculada com segurança.')
      setPainelSeguranca(true)
      listarSessoes().then(setSessoes).catch((falha) => {
        setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível consultar as sessões.')
      })
    }
    buscarMinhaConta().then((dados) => setEhAdministradora(dados.papel === 'administradora')).catch(() => undefined)
    const atualizarAposPublicacao = (evento: MessageEvent) => {
      if (evento.origin !== window.location.origin || evento.data?.tipo !== 'portfolio-publicado') return
      const portfolio = evento.data.portfolio
      if (typeof portfolio?.endereco === 'string' && typeof portfolio?.publicado === 'boolean') {
        setMeu((atual) => atual ? ({
          ...atual,
          endereco: portfolio.endereco,
          publicado: portfolio.publicado,
          emExemplos: typeof portfolio.emExemplos === 'boolean' ? portfolio.emExemplos : atual.emExemplos,
          alteracoesNaoPublicadas: typeof portfolio.alteracoesNaoPublicadas === 'boolean' ? portfolio.alteracoesNaoPublicadas : atual.alteracoesNaoPublicadas,
        }) : atual)
      }
    }
    window.addEventListener('message', atualizarAposPublicacao)
    // Fechar o editor encerra a sessão dentro do protótipo: a tela inicial volta junto.
    const vigia = window.setInterval(() => !temSessao() && aoSair(), 1500)
    return () => {
      window.removeEventListener('message', atualizarAposPublicacao)
      window.clearInterval(vigia)
    }
  }, [aoSair])

  // Reabre o último site que a pessoa estava editando; se ele não existir mais, abre o principal.
  // Só desconecta quando a API responde que a sessão não vale mais. Rede fora ou erro 5xx NÃO desconectam:
  // a tela avisa que o serviço está indisponível e tenta de novo com espera crescente.
  useEffect(() => {
    let ativo = true
    // Inicia o bundle em paralelo a leitura autenticada; nao busca dados sem sessao.
    void carregarEditor().catch(()=>{})
    const ultimoSite = sessionStorage.getItem('prumo_site_atual') ?? undefined
    buscarMeuPortfolio(ultimoSite).then((portfolio) => portfolio ?? (ultimoSite ? buscarMeuPortfolio() : null)).then((portfolio) => {
      if (!ativo) return
      if (portfolio) {
        setIndisponivel(false)
        return setMeu(portfolio)
      }
      void sair()
      aoSair()
    }).catch((falha) => {
      if (!ativo) return
      if (falha instanceof ServicoIndisponivelError) return setIndisponivel(true)
      throw falha
    })
    return () => { ativo = false }
  }, [aoSair, tentativaDeConexao])

  useEffect(() => {
    if (!indisponivel || tentativaDeConexao >= TENTATIVAS_AUTOMATICAS) return
    const espera = window.setTimeout(() => setTentativaDeConexao((atual) => atual + 1), esperaDaTentativa(tentativaDeConexao + 1))
    return () => window.clearTimeout(espera)
  }, [indisponivel, tentativaDeConexao])

  // A lista se atualiza quando o site aberto muda (salvar, publicar) e depois de criar ou excluir.
  async function atualizarListaDeSites() {
    try {
      setSites(await listarMeusSites())
    } catch {
      // Sem a lista o seletor só fica desatualizado; o editor continua funcionando.
    }
  }

  useEffect(() => {
    if (meu) void atualizarListaDeSites()
  }, [meu?.endereco, meu?.revisao, meu?.publicado])

  async function abrirSite(endereco: string) {
    if (meu?.endereco === endereco) return setPainelSites(false)
    if (editorComAlteracoes.current && !window.confirm('Há alterações não salvas neste site. Trocar de site mesmo assim?')) return
    let outro: MeuPortfolio | null
    try {
      outro = await buscarMeuPortfolio(endereco)
    } catch {
      return mostrarAviso('O serviço está temporariamente indisponível. Tente abrir o site de novo em instantes.')
    }
    if (!outro) return mostrarAviso('Não foi possível abrir esse site.')
    editorComAlteracoes.current = false
    sessionStorage.setItem('prumo_site_atual', endereco)
    setMeu(outro)
    setPainelSites(false)
  }

  async function criarSite(studio = false) {
    if (editorComAlteracoes.current && !window.confirm('Há alterações não salvas. Criar outro site mesmo assim?')) return
    try {
      const endereco = await criarMeuSite(studio)
      editorComAlteracoes.current = false
      await abrirSite(endereco)
    } catch (falha) {
      mostrarAviso(falha instanceof Error ? falha.message : 'Não foi possível criar o site.')
    }
  }

  async function excluirSite(site: ResumoDeSite, nome: string) {
    if (!window.confirm(`Excluir "${nome}"? O rascunho e o site publicado serão apagados e não dá para desfazer.`)) return
    try {
      await excluirMeuSite(site.endereco)
      if (meu?.endereco === site.endereco) {
        const restante = sites.find((item) => item.endereco !== site.endereco)
        editorComAlteracoes.current = false
        if (restante) await abrirSite(restante.endereco)
      }
      await atualizarListaDeSites()
    } catch (falha) {
      mostrarAviso(falha instanceof Error ? falha.message : 'Não foi possível excluir o site.')
    }
  }

  function mostrarAviso(texto: string) {
    setAviso(texto)
    window.clearTimeout(temporizador.current)
    temporizador.current = window.setTimeout(() => setAviso(''), 4000)
  }

  async function compartilhar() {
    let atual: MeuPortfolio | null
    try {
      atual = await buscarMeuPortfolio(meu?.endereco)
    } catch {
      return mostrarAviso('O serviço está temporariamente indisponível. Tente copiar o link de novo em instantes.')
    }
    if (!atual) return aoSair()
    setMeu(atual)
    if (!atual.publicado) return mostrarAviso('Ainda não publicado. Publique no editor para gerar o link.')
    const dados = prepararCompartilhamento(window.location.origin, atual.endereco, atual.conteudo.website?.nome || atual.conteudo.profile?.name, atual.conteudo.website?.tipo)
    try {
      await copiarCompartilhamento(dados)
      mostrarAviso(`Link personalizado copiado: ${dados.link}`)
    } catch {
      mostrarAviso(`Não foi possível copiar. Endereço: ${dados.link}`)
    }
  }

  async function alternarEmExemplos() {
    if (!meu) return
    const mostrar = !meu.emExemplos
    setMeu({ ...meu, emExemplos: mostrar })
    if (!(await definirEmExemplos(mostrar, meu.endereco))) {
      setMeu({ ...meu, emExemplos: !mostrar })
      return mostrarAviso('Não foi possível mudar essa opção agora. Tente de novo.')
    }
    if (!mostrar) return mostrarAviso('Seu site saiu de Exemplos de sites.')
    mostrarAviso(
      meu.publicado
        ? 'Seu site aparece em Exemplos de sites.'
        : 'Marcado. Seu site aparece em Exemplos assim que for publicado.',
    )
  }

  function sairDaConta() {
    const revogacao = sair()
    // A interface volta ao login imediatamente. A revogação remota continua em segundo plano,
    // sem manter dados da conta anterior visíveis quando a API estiver lenta.
    aoSair()
    void revogacao.then((confirmada) => {
      if (!confirmada) {
        sessionStorage.setItem('aviso_logout', 'A sessão foi removida deste navegador, mas não confirmamos a revogação no servidor. Verifique as sessões ativas.')
      }
    })
  }

  async function abrirPainelSeguranca() {
    const abrir = !painelSeguranca
    setPainelSeguranca(abrir)
    setMensagemSeguranca('')
    if (!abrir) return
    try {
      const dadosDaConta = await buscarMinhaConta()
      setConta(dadosDaConta)
      setNomeEditado(dadosDaConta.nome)
      setSessoes(await listarSessoes())
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível consultar a conta.')
    }
  }

  async function salvarNome(evento: FormEvent) {
    evento.preventDefault()
    setMensagemSeguranca('')
    setProcessandoSeguranca(true)
    try {
      const atualizada = await atualizarNomeDaConta(nomeEditado)
      setConta(atualizada)
      setNomeEditado(atualizada.nome)
      setMensagemSeguranca('Nome atualizado.')
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível atualizar o nome.')
    } finally {
      setProcessandoSeguranca(false)
    }
  }

  async function excluirConta(evento: FormEvent) {
    evento.preventDefault()
    setMensagemSeguranca('')
    setProcessandoSeguranca(true)
    try {
      await excluirMinhaConta(confirmacaoExclusao)
      limparSessaoLocal()
      sessionStorage.setItem('aviso_logout', 'Sua conta e o seu site foram excluídos.')
      aoSair()
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível excluir a conta.')
      setProcessandoSeguranca(false)
    }
  }

  async function conectarGoogle() {
    setMensagemSeguranca('')
    setProcessandoSeguranca(true)
    try {
      const url = await iniciarVinculacaoGoogle()
      window.location.assign(url)
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível iniciar a vinculação Google.')
      setProcessandoSeguranca(false)
    }
  }

  async function encerrarOutraSessao(sessao: SessaoAtiva) {
    setMensagemSeguranca('')
    try {
      await revogarSessao(sessao.id)
      setSessoes((atuais) => atuais.filter((item) => item.id !== sessao.id))
      setMensagemSeguranca('A sessão selecionada foi encerrada.')
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível encerrar a sessão.')
    }
  }

  async function salvarNovaSenha(evento: FormEvent) {
    evento.preventDefault()
    setMensagemSeguranca('')
    if (senhaNova.length < 8) return setMensagemSeguranca('A nova senha precisa ter pelo menos 8 caracteres.')
    setProcessandoSeguranca(true)
    try {
      const resultado = await alterarSenha(senhaAtual, senhaNova)
      sessionStorage.setItem('aviso_logout', resultado.message)
      limparSessaoLocal()
      aoSair()
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível alterar a senha.')
      setProcessandoSeguranca(false)
    }
  }

  // Criar ou redefinir a senha pelo código enviado ao e-mail da conta: serve para quem
  // entrou pelo Google e ainda não tem senha, e para quem não lembra a senha atual.
  async function salvarSenhaPorCodigo(evento: FormEvent) {
    evento.preventDefault()
    setMensagemSeguranca('')
    if (!conta) return
    setProcessandoSeguranca(true)
    try {
      if (!codigoEnviado) {
        await solicitarRedefinicaoSenha(conta.email)
        setCodigoEnviado(true)
        setMensagemSeguranca('Código enviado para o e-mail da conta. Digite-o abaixo junto com a nova senha.')
        return
      }
      if (senhaNova.length < 8) return setMensagemSeguranca('A nova senha precisa ter pelo menos 8 caracteres.')
      const resultado = await redefinirSenha(conta.email, codigoSenha, senhaNova)
      sessionStorage.setItem('aviso_logout', resultado.message)
      limparSessaoLocal()
      aoSair()
    } catch (falha) {
      setMensagemSeguranca(falha instanceof Error ? falha.message : 'Não foi possível concluir a operação.')
    } finally {
      setProcessandoSeguranca(false)
    }
  }

  if (!meu && indisponivel) {
    return (
      <main className="prototype-shell servico-indisponivel" role="alert">
        <h1>Serviço temporariamente indisponível</h1>
        <p>Não conseguimos falar com o servidor agora. Você continua conectada e nada foi perdido: o que estiver guardado neste aparelho será recuperado ao voltar.</p>
        <p>{tentativaDeConexao < TENTATIVAS_AUTOMATICAS ? 'Tentando reconectar automaticamente…' : 'Paramos de tentar sozinhos.'}</p>
        <button type="button" onClick={() => setTentativaDeConexao((atual) => atual + 1)}>Tentar agora</button>
      </main>
    )
  }
  if (!meu) return carregandoEditor
  const agendaIntegrada=meu.conteudo.website?.paginas.flatMap(p=>p.secoes).flatMap(s=>s.componentes).find(c=>c.agendamento?.demonstrativo===false)?.agendamento

  return (
    <>
      <Suspense fallback={carregandoEditor}><EditorDeSite key={meu.endereco} portfolio={meu} aoSalvar={setMeu} aoMudarAlteracoes={(alterado) => { editorComAlteracoes.current = alterado }} /></Suspense>
      <nav className="barra-conta" aria-label="Seu portfólio">
        <button type="button" onClick={() => { setPainelSites(!painelSites); setPainelSeguranca(false) }} aria-expanded={painelSites}>
          Meus sites{sites.length > 1 ? ` (${sites.length})` : ''}
        </button>
        {agendaIntegrada&&<button type="button" onClick={()=>{setPainelSites(false);setPainelSeguranca(false);setPainelAgenda(v=>!v)}} aria-expanded={painelAgenda}>Agendamentos</button>}
        {/* A situação do site aparece em bolinha só na lista Meus sites; na barra fica o texto para leitor de tela. */}
        <span className="so-leitor">{situacaoDoSite({ ...meu, ...sites.find((site) => site.endereco === meu.endereco) }).texto}</span>
        <button type="button" className="barra-icone" onClick={compartilhar} aria-label="Compartilhar" title="Copiar link personalizado do site">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6" /><circle cx="6" cy="12" r="2.6" /><circle cx="18" cy="19" r="2.6" /><path d="M8.3 10.7l7.4-4.3M8.3 13.3l7.4 4.3" /></svg>
        </button>
        {ehAdministradora && (
          <button type="button" onClick={() => { setPainelSites(false); setPainelSeguranca(false); setPainelComercial(!painelComercial) }} aria-expanded={painelComercial}>
            Administrador
          </button>
        )}
        <button type="button" ref={botaoDaConta} className="barra-icone" onClick={() => { setPainelSites(false); void abrirPainelSeguranca() }} aria-expanded={painelSeguranca} aria-label="Minha conta" title="Minha conta">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" /></svg>
        </button>
        {sessaoRevogada && ocultarAvisoSessao && <button type="button" onClick={entrarNovamente} title="Sua sessão expirou">Entrar novamente</button>}
      </nav>
      {sessaoRevogada && !ocultarAvisoSessao && <div className="barra-sessao-revogada" role="alert"><span>Sua sessão expirou ou suas permissões mudaram. Entre novamente para continuar.</span><button type="button" onClick={entrarNovamente}>Entrar novamente</button><button type="button" aria-label="Fechar aviso de sessão" onClick={()=>setOcultarAvisoSessao(true)}>×</button></div>}
      {painelProfissional&&<Suspense fallback={<div role="status">Carregando agenda profissional...</div>}><AgendaProfissional aoFechar={()=>setPainelProfissional(false)}/></Suspense>}
      {painelAgenda&&agendaIntegrada&&<Suspense fallback={<div role="status">Carregando agenda...</div>}><GestaoAgenda key={meu.endereco} endereco={meu.endereco} agenda={agendaIntegrada} aoFechar={()=>setPainelAgenda(false)}/></Suspense>}
      {siteDesempenho&&<Suspense fallback={<div role="status">Carregando desempenho…</div>}><Desempenho sites={sites} enderecoInicial={siteDesempenho} aoFechar={()=>setSiteDesempenho(null)}/></Suspense>}
      {painelComercial && ehAdministradora && <Suspense fallback={<div className="comercial" role="status">Carregando Administrador…</div>}><Comercial aoFechar={() => setPainelComercial(false)} /></Suspense>}
      {painelSites && (
        <section className="barra-conta-seguranca barra-leve barra-sites" aria-label="Meus sites">
          <div className="barra-seguranca-cabecalho">
            <h2>Meus sites</h2>
            <button type="button" onClick={() => setPainelSites(false)} aria-label="Fechar meus sites">×</button>
          </div>
          <label className="barra-sites-exemplos" title="Seu site aparece em Exemplos de sites; desmarque para ocultá-lo">
            <input type="checkbox" checked={meu.emExemplos} onChange={alternarEmExemplos} />
            Publicar em exemplos de sites
          </label>
          <ul>
            {sites.map((site, posicao) => {
              const nome = site.nome || `Site ${posicao + 1}`
              const atual = site.endereco === meu.endereco
              const situacao = situacaoDoSite(site)
              return (
                <li key={site.endereco} className={atual ? 'barra-site barra-site-atual' : 'barra-site'}>
                  <div className="barra-site-nome">
                    <strong><PontoDeSituacao situacao={situacao} /><span className="barra-site-titulo" title={nome}>{nome}</span></strong>
                    {(atual || site.suspenso) && <small>{[atual && 'Editando', site.suspenso && situacao.texto].filter(Boolean).join(' · ')}</small>}
                  </div>
                  <div className="barra-site-acoes">
                    <button type="button" className="barra-site-painel" onClick={()=>{setPainelSites(false);setPainelComercial(false);setSiteDesempenho(site.endereco)}}>Desempenho</button>
                    {!atual && <button type="button" onClick={() => abrirSite(site.endereco)}>Editar</button>}
                    {site.publicado && !site.suspenso && <a className="link-visitar-site" href={caminhoPublico(site.endereco)} target="_blank" rel="noopener noreferrer" title="Abrir como visitante" aria-label={`Visitar site público: ${nome}`}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg> Visitar</a>}
                    {sites.length > 1 && <button type="button" className="barra-site-excluir" onClick={() => excluirSite(site, nome)}>Excluir</button>}
                  </div>
                </li>
              )
            })}
          </ul>
          <button type="button" className="barra-site-novo" onClick={() => criarSite()} disabled={!ehAdministradora && sites.length >= 5}>
            {!ehAdministradora && sites.length >= 5 ?'Limite de 5 sites' : '+ Novo site'}
          </button>
          {ehAdministradora && <button type="button" className="barra-site-novo" onClick={() => criarSite(true)}>+ Prumo G3 Studio (demonstração)</button>}
        </section>
      )}
      {painelSeguranca && (
        <section className="barra-conta-seguranca barra-leve" aria-label="Minha conta" style={direitaDoPainelDaConta === undefined ? undefined : { left: 'auto', right: direitaDoPainelDaConta }}>
          <div className="barra-seguranca-cabecalho">
            <h2>Minha conta</h2>
            <button type="button" onClick={() => setPainelSeguranca(false)} aria-label="Fechar configurações da conta">×</button>
          </div>
          {mensagemSeguranca && <p className="barra-seguranca-mensagem" role="status">{mensagemSeguranca}</p>}
          <form className="barra-seguranca-linha" onSubmit={salvarNome}>
            <input type="text" aria-label="Nome" autoComplete="name" value={nomeEditado} onChange={(evento) => setNomeEditado(evento.target.value)} minLength={2} maxLength={80} required />
            {conta && nomeEditado.trim() !== conta.nome && <button type="submit" disabled={processandoSeguranca}>Salvar</button>}
          </form>
          <p className="barra-seguranca-email" title="O e-mail identifica a conta e não pode ser alterado">{conta?.email}</p>
          <button type="button" onClick={()=>{setPainelSeguranca(false);setPainelAgenda(false);setPainelProfissional(true)}}>Minha agenda profissional</button>
          {conta && <MinhaAssinatura administrativa={conta.papel === 'administradora'} />}
          {conta && conta.papel !== 'administradora' && <SolicitacoesDeServico sites={sites} enderecoAtual={meu.endereco} />}
          {conta && conta.papel !== 'administradora' && <AutorizacoesDeEdicao sites={sites} enderecoAtual={meu.endereco} />}
          <details>
            <summary>Sessões ativas ({sessoes.length})</summary>
            <ul>
              {sessoes.map((sessao) => (
                <li key={sessao.id}>
                  <span>
                    {sessao.atual ? 'Esta sessão' : 'Outra sessão'}
                    {sessao.criadoEm ? ` · ${new Date(sessao.criadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}
                  </span>
                  {!sessao.atual && (
                    <button type="button" onClick={() => encerrarOutraSessao(sessao)}>Encerrar</button>
                  )}
                </li>
              ))}
            </ul>
          </details>
          <details>
            <summary>Alterar senha</summary>
            {modoSenha === 'atual' ? (
              <form onSubmit={salvarNovaSenha}>
                <input type="password" aria-label="Senha atual" placeholder="Senha atual" autoComplete="current-password" value={senhaAtual} onChange={(evento) => setSenhaAtual(evento.target.value)} required />
                <input type="password" aria-label="Nova senha" placeholder="Nova senha (mín. 8)" autoComplete="new-password" value={senhaNova} onChange={(evento) => setSenhaNova(evento.target.value)} minLength={8} maxLength={128} required />
                <button type="submit" disabled={processandoSeguranca}>{processandoSeguranca ? 'Aguarde…' : 'Salvar senha'}</button>
                <button type="button" className="barra-linha-link" onClick={() => { setModoSenha('codigo'); setMensagemSeguranca('') }}>
                  Não sei a senha atual — criar ou redefinir pelo código do e-mail
                </button>
              </form>
            ) : (
              <form onSubmit={salvarSenhaPorCodigo}>
                <p className="barra-seguranca-email">O código vai para {conta?.email}. A nova senha passa a valer para entrar com e-mail e senha.</p>
                {codigoEnviado && (
                  <>
                    <input type="text" inputMode="numeric" aria-label="Código do e-mail" placeholder="Código do e-mail" autoComplete="one-time-code" value={codigoSenha} onChange={(evento) => setCodigoSenha(evento.target.value)} required />
                    <input type="password" aria-label="Nova senha" placeholder="Nova senha (mín. 8)" autoComplete="new-password" value={senhaNova} onChange={(evento) => setSenhaNova(evento.target.value)} minLength={8} maxLength={128} required />
                  </>
                )}
                <button type="submit" disabled={processandoSeguranca}>
                  {processandoSeguranca ? 'Aguarde…' : codigoEnviado ? 'Criar senha' : 'Enviar código por e-mail'}
                </button>
                <button type="button" className="barra-linha-link" onClick={() => { setModoSenha('atual'); setMensagemSeguranca('') }}>
                  Voltar para a troca com senha atual
                </button>
              </form>
            )}
          </details>
          <button type="button" className="barra-linha-link" onClick={conectarGoogle} disabled={processandoSeguranca}>Conectar conta Google</button>
          {conta && conta.papel !== 'administradora' && (
            <details className="barra-zona-de-perigo">
              <summary>Excluir conta</summary>
              <form onSubmit={excluirConta}>
                <p>Apaga conta, site e sessões. Não dá para desfazer.</p>
                <input type="email" aria-label="Confirme com o e-mail da conta" placeholder={conta.email} autoComplete="off" value={confirmacaoExclusao} onChange={(evento) => setConfirmacaoExclusao(evento.target.value)} required />
                <button type="submit" disabled={processandoSeguranca || confirmacaoExclusao.trim().toLowerCase() !== conta.email.toLowerCase()}>Excluir definitivamente</button>
              </form>
            </details>
          )}
          <button type="button" className="barra-linha-link barra-sair" onClick={sairDaConta}>Sair</button>
        </section>
      )}
      {aviso && (
        <p className="barra-aviso" role="status">
          {aviso}
        </p>
      )}
    </>
  )
}

// Situação do site em uma bolinha: verde = publicado, amarelo = rascunho, vermelho = fora do ar.
// O texto fica disponível para leitores de tela e na dica do mouse; a cor nunca é o único sinal.
interface SituacaoDoSite { cor: 'verde' | 'amarelo' | 'vermelho'; texto: string }

function situacaoDoSite(site: { publicado: boolean; alteracoesNaoPublicadas: boolean; suspenso?: boolean; motivoDaSuspensao?: string }): SituacaoDoSite {
  if (site.suspenso) return { cor: 'vermelho', texto: `Fora do ar${site.motivoDaSuspensao ? ` · ${site.motivoDaSuspensao}` : ''}` }
  if (site.publicado) return { cor: 'verde', texto: site.alteracoesNaoPublicadas ? 'Publicado · rascunho novo' : 'Publicado' }
  return { cor: 'amarelo', texto: 'Rascunho' }
}

function PontoDeSituacao({ situacao }: { situacao: SituacaoDoSite }) {
  return <span className={`barra-ponto barra-ponto--${situacao.cor}`} title={situacao.texto}><span className="so-leitor">{situacao.texto}</span></span>
}

export default function App() {
  const [logada, setLogada] = useState(temSessao())
  const endereco = window.location.pathname.match(/^\/p\/([^/]+)/)?.[1]

  // Domínio personalizado: o servidor injeta o endereço do site no HTML.
  // Quando presente, o site é servido diretamente pelo domínio do cliente.
  const enderecoDominioPersonalizado = (window as any).__PRUMO_SITE_ENDERECO__ as string | undefined

  const caminho = window.location.pathname.replace(/\/$/, '')
  if (caminho === '/exemplos') return <ExemplosDeSites />
  if (caminho === '/documentacao') return <PaginaDeDocumentacao />
  if (caminho === '/planos') return <PaginaDePlanos />
  if (caminho === '/termos') return <PaginaDeTermos />
  if (caminho === '/privacidade') return <PaginaDePrivacidade />
  if (endereco) return <PortfolioPublico endereco={decodeURIComponent(endereco)} />
  // Domínio personalizado: carrega o site vinculado ao domínio
  if (enderecoDominioPersonalizado) return <PortfolioPublico endereco={enderecoDominioPersonalizado} />
  const slug = caminho.slice(1)
  if (enderecoNaRaiz(slug)) return <PortfolioPublico endereco={slug} />
  if (!logada) return <TelaInicial aoEntrar={() => setLogada(true)} />
  return <AreaDoUsuario aoSair={() => setLogada(false)} />
}
