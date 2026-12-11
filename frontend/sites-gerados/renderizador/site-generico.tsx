import { StrictMode, lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { WebsiteDocument } from '../documento-do-site/modelo-site'
import { MODELOS_DE_SITE } from '../documento-do-site/modelo-site'
import { obterSiteDoPortfolio } from '../modelos/modelo-portfolio-profissional'
import RenderizadorDeSite from './RenderizadorDeSite'
import AssistenteDoSite, { assistenteDeveAparecer, type AssistentePublicado } from '../componentes/assistente-do-site/AssistenteDoSite'
import AnuncioDeEntrada from '../componentes/anuncio-de-entrada/AnuncioDeEntrada'

// Quem visita o site publicado não baixa o editor: ele só carrega no modo de edição.
const EditorDeSite = lazy(() => import('../../plataforma/editor/EditorDeSite'))
import {
  buscarMeuPortfolio,
  buscarPortfolioPublicado,
  type MeuPortfolio,
} from '../../plataforma/autenticacao/sessao'
import './site-generico.css'

function SiteGenerico() {
  const parametros = new URLSearchParams(window.location.search)
  const endereco = parametros.get('portfolio') || ''
  const modoEdicao = parametros.get('modo') === 'editor'
  const [portfolio, setPortfolio] = useState<MeuPortfolio | null>(null)
  const [site, setSite] = useState<WebsiteDocument | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let ativo = true
    async function carregar() {
      let resultado: Awaited<ReturnType<typeof buscarMeuPortfolio>>
      try {
        resultado = modoEdicao
          ? await buscarMeuPortfolio()
          : await buscarPortfolioPublicado(endereco)
      } catch {
        if (ativo) setErro('O serviço está temporariamente indisponível. Tente recarregar a página em instantes.')
        return
      }
      if (!ativo) return
      if (!resultado) {
        setErro(modoEdicao
          ? 'Não foi possível carregar o site da sua conta. Entre novamente e tente de novo.'
          : 'Este site não foi encontrado ou ainda não está publicado.')
        return
      }

      const website = obterSiteDoPortfolio(resultado.endereco, resultado.conteudo)
      const portfolioAtual = {
        ...resultado,
        conteudo: { ...resultado.conteudo, website },
      }
      setPortfolio(portfolioAtual)
      setSite(website)

      const titulo = website.nome || MODELOS_DE_SITE[website.tipo].rotulo
      document.title = modoEdicao ? `Editor · ${titulo}` : titulo
      document.querySelector('meta[name="description"]')?.setAttribute('content', titulo)
      // O site publicado mostra a marca de quem o criou (logotipo ou foto), nunca a do Prumo.
      const marca = website.icone || website.logo
      if (marca && /^(https:\/\/[^\s"'<>]+|data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+)$/i.test(marca) && !modoEdicao) {
        for (const alvo of [document, window.parent.document]) {
          try {
            alvo.querySelectorAll('link[rel~="icon"]').forEach((item) => item.remove())
            const icone = alvo.createElement('link')
            icone.rel = 'icon'
            icone.href = marca
            alvo.head.appendChild(icone)
          } catch {
            // Fora do iframe do editor não há página-mãe acessível.
          }
        }
      }
      try {
        window.parent.document.title = document.title
      } catch {
        // A página também pode ser aberta diretamente, fora do iframe do editor.
      }
    }
    carregar().catch((falha: unknown) => {
      if (ativo) setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar o site.')
    })
    return () => { ativo = false }
  }, [endereco, modoEdicao])

  if (erro) return <main className="site-generico__erro" role="alert">{erro}</main>
  if (!portfolio || !site) return <main className="site-generico__carregando" role="status">Carregando o site…</main>
  if (!modoEdicao) {
    const assistente = portfolio.conteudo.assistant as AssistentePublicado | undefined
    return (
      <>
        <RenderizadorDeSite site={site} enderecoPublico={endereco} />
        {site.anuncio?.ativo && <AnuncioDeEntrada anuncio={site.anuncio} endereco={endereco} />}
        {assistenteDeveAparecer(assistente) && <AssistenteDoSite endereco={endereco} assistente={assistente!} />}
      </>
    )
  }

  return (
    <Suspense fallback={<main className="site-generico__carregando" role="status">Carregando o site…</main>}>
      <EditorDeSite
        portfolio={portfolio}
        aoSalvar={(salvo) => {
          setPortfolio(salvo)
          if (salvo.conteudo.website) setSite(salvo.conteudo.website)
          window.parent.postMessage({
            tipo: 'portfolio-publicado',
            portfolio: {
              endereco: salvo.endereco,
              publicado: salvo.publicado,
              emExemplos: salvo.emExemplos,
              alteracoesNaoPublicadas: salvo.alteracoesNaoPublicadas,
            },
          }, window.location.origin)
        }}
      />
    </Suspense>
  )
}

function iniciarSite() {
  createRoot(document.getElementById('site-root')!).render(
    <StrictMode>
      <SiteGenerico />
    </StrictMode>,
  )
}

iniciarSite()
