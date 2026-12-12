import AgendaReal from '../componentes/agendamento/AgendaReal'
import GaleriaDeMidia from './GaleriaDeMidia'
import FotoAmpliavel from './FotoAmpliavel'
import { ehMidiaDaBiblioteca } from '../midia/endereco-de-midia'
import { idSugerido, lerPessoa } from '../documento-do-site/equipe-e-agenda'
import type { CSSProperties, FormEvent, KeyboardEvent, MouseEvent, ReactNode } from 'react'
import { useState, useMemo } from 'react'
import { marcaComPadraoDaG3 } from '../../compartilhado/visual/marca-fragmentavel'
import JornadaDeMissoes from '../componentes/missoes/JornadaDeMissoes'
import Cena3D from '../componentes/efeitos-visuais/Cena3D'
import { PrototipoIncorporado } from './PrototipoIncorporado'
import { destinoDoPrototipo } from '../componentes/incorporar/configuracao-do-prototipo'
import AgendaDemo from '../componentes/agendamento/AgendaDemo'
import { DINAMISMO_NEUTRO, destacaUltimaLinha, familiaDaFonte, TIPOS_QUE_ACEITAM_FILHOS } from '../documento-do-site/modelo-site'
import type { AparenciaDoSite, ComponenteDoSite, EstiloDoSite } from '../documento-do-site/modelo-site'
import { fluxoNormalizado } from '../componentes/efeitos-visuais/movimento-continuo-do-site'
import { BotaoWhatsapp, CardapioInterativo, focarDadosEntrega, type ContextoDoPedido } from '../componentes/cardapio-e-pedido/PedidoNoSite'
import { urlSegura, estiloLocal, MarcaAnimada } from './fundo-e-aparencia'
import { type CampoEditavel, SITUACOES_DO_PROJETO, partesDaDescricaoDoProjeto, Editavel, textoAlternativo, iniciais, trocarCelula } from './texto-editavel'
import QRCode from 'qrcode'

export type Entrada = NonNullable<EstiloDoSite['animacaoDeEntrada']>
export type Efeito = NonNullable<EstiloDoSite['efeitoAoPassar']>

export function efeitoEfetivo(aparencia: AparenciaDoSite, secao?: EstiloDoSite, componente?: EstiloDoSite): Efeito {
  return componente?.efeitoAoPassar ?? secao?.efeitoAoPassar ?? aparencia.efeitoAoPassar ?? DINAMISMO_NEUTRO.efeitoAoPassar
}

// Entrada ao rolar: a seção usa a regra dela ou a do site; o elemento só anima por conta própria se tiver regra própria.
// Hero com bloco colorido (texto claro) ou leve (texto escuro): define a cor do cabeçalho que fica sobre ele.
export function heroEscuro(variante: string | undefined, composicao: string | undefined) {
  if (variante) return variante !== 'minimalista' && variante !== 'editorial'
  return composicao !== 'editorial' && composicao !== 'minimalista'
}

export function classeDeEntrada(entrada: Entrada | undefined) {
  return entrada && entrada !== 'nenhuma' ? ` site-revelar site-entrada--${entrada}` : ''
}

// Linha de contato do portfólio: o handle sai do próprio endereço (GitHub vira @usuário,
// wa.me vira o número formatado, mailto vira o e-mail); a pessoa só escreve o rótulo.
export function alcanceDoLink(link: string): string {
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

export function renderizarComponente({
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

  // Enter ou Espaço no próprio bloco seleciona, como o clique. Só vale com o foco no bloco: dentro de um
  // texto editável a tecla pertence ao texto (Enter quebra linha), então ela não pode selecionar nada.
  function selecionarPorTeclado(evento: KeyboardEvent<HTMLElement>) {
    if (!modoEdicao || evento.target !== evento.currentTarget) return
    if (evento.key !== 'Enter' && evento.key !== ' ') return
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
    return <div className={`${classe} site-midia-vazia`} role="img" aria-label="Movimento contínuo" onClick={selecionar} onKeyDown={selecionarPorTeclado}>{media ? <img src={media} alt="" style={{ maxHeight: 220 }} /> : null}<p>Movimento contínuo: aparece atrás de toda a página no site publicado.</p></div>
  }
  if (componente.tipo === 'divisor') return <hr className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado} />
  if (componente.tipo === 'titulo') {
    // Uma página tem um único h1: o título de abertura. Os demais títulos são h2.
    const Nivel = tituloPrincipal ? 'h1' : 'h2'
    const linhasDoTitulo = componente.titulo.split('\n')
    if (destacaUltimaLinha(componente) && linhasDoTitulo.length > 1) {
      return <Nivel className={classe} style={estilo} data-destaque-ultima-linha="1" onClick={selecionar} onKeyDown={selecionarPorTeclado}><span className="site-titulo-formatado" aria-hidden={modoEdicao ? true : undefined}>{linhasDoTitulo.slice(0, -1).map((linha, posicao) => <span key={posicao}>{linha}</span>)}<em>{linhasDoTitulo[linhasDoTitulo.length - 1]}</em></span>{modoEdicao && <Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Escreva o título" bloco multilinha />}</Nivel>
    }
    return <Nivel className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Escreva o título" bloco /></Nivel>
  }
  if (componente.tipo === 'texto') return <p className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Clique para escrever" multilinha bloco /></p>
  if (componente.tipo === 'imagem' || componente.tipo === 'gif') {
    if (!media && !modoEdicao) return null
    return media
      ? <FotoAmpliavel className={classe} style={estilo} url={media} alt={textoAlternativo(componente)} modoEdicao={Boolean(modoEdicao)} legenda={<Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Legenda" />} selecionar={selecionar} selecionarPorTeclado={selecionarPorTeclado} />
      : <div className={`${classe} site-midia-vazia`} role="img" aria-label="Imagem ainda não configurada" data-vazio-imagem="1" onClick={selecionar} onKeyDown={selecionarPorTeclado}>Clique para adicionar imagem</div>
  }
  if (componente.tipo === 'marca-animada') {
    if (!media && !modoEdicao) return null
    if (!media) return <div className={`${classe} site-midia-vazia`} role="img" aria-label="Logotipo ainda não configurado" data-vazio-imagem="1" onClick={selecionar} onKeyDown={selecionarPorTeclado}>Clique para adicionar o logotipo</div>
    // Editor e publicação compartilham a mesma animação; apenas a seleção é exclusiva da edição.
    return <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}><MarcaAnimada url={media} nome={titulo || 'Logotipo'} config={marcaComPadraoDaG3(componente.marca, secaoId)} semMovimento={aparencia.movimento === 'nenhum'} controlesFora={componente.marca?.controlesFora ?? secaoId === 'g3-abertura'} /></div>
  }
  if (componente.tipo === 'galeria' || componente.tipo === 'carrossel') {
    // Cada foto lembra de onde veio (mídia principal ou item da lista) para trocar ou remover a certa.
    const fotos = [
      ...(media ? [{ url: media, indice: -1 }] : []),
      ...componente.itens.map((item, indice) => ({ url: urlSegura(item), indice })).filter((foto) => foto.url),
    ]
    if (!fotos.length && !modoEdicao) return null
    return <GaleriaDeMidia className={classe} style={estilo} rotulo={titulo || 'Galeria de imagens'} fotos={fotos} modoEdicao={Boolean(modoEdicao)} decorativa={componente.decorativa} animada={componente.tipo === 'galeria' && componente.formato === 'quebra-cabeca'} textoAlternativo={componente.alt || titulo || 'Imagem'} selecionar={selecionar} selecionarPorTeclado={selecionarPorTeclado} />
  }
  if (componente.tipo === 'video') {
    if (!media && !modoEdicao) return null
    return media
      ? <video className={classe} style={estilo} src={media} controls preload="metadata" onClick={selecionar} onKeyDown={selecionarPorTeclado}>{titulo}</video>
      : <div className={`${classe} site-midia-vazia`} onClick={selecionar} onKeyDown={selecionarPorTeclado}>Adicionar vídeo</div>
  }
  if (componente.tipo === 'tabela') {
    if (!linhas.length && !titulo && !modoEdicao && !componente.abas?.length) return null
    // Formato de abas: cada aba tem seu próprio conjunto de itens.
    if (componente.formato === 'abas' && componente.abas?.length) {
      const [abaAtiva, setAbaAtiva] = useState(0)
      const primeiraAbaComItens = componente.abas.find((aba) => aba.itens.length > 0)
      const colunas = primeiraAbaComItens?.itens[0]?.split('|').length ?? 2
      // Edição de célula específica para abas: lê e escreve na aba ativa.
      const editarCelulaDaAba = (indice: number, coluna: number) => aoEditar
        ? (valor: string) => {
            const novasAbas = componente.abas!.map((aba, i) => {
              if (i !== abaAtiva) return aba
              const novosItens = aba.itens.map((item, j) => j === indice ? trocarCelula(item, coluna, valor) : item)
              return { ...aba, itens: novosItens }
            })
            aoEditar('abas', JSON.stringify(novasAbas))
          }
        : undefined
      return (
        <div className={classe} style={estilo} data-colunas={colunas} data-formato="abas" onClick={selecionar} onKeyDown={selecionarPorTeclado}>
          {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título da tabela" /></h3>}
          <div className="site-tabela-abas">
            <div className="site-tabela-abas__navegacao" role="tablist">
              {componente.abas.map((aba, indice) => (
                <button
                  key={indice}
                  type="button"
                  role="tab"
                  aria-selected={indice === abaAtiva}
                  className={indice === abaAtiva ? 'ativo' : ''}
                  onClick={() => setAbaAtiva(indice)}
                >
                  {modoEdicao ? <Editavel valor={aba.titulo} aoConfirmar={aoEditar ? (valor) => {
                    const novasAbas = componente.abas!.map((a, i) => i === indice ? { ...a, titulo: valor } : a)
                    aoEditar('abas', JSON.stringify(novasAbas))
                  } : undefined} placeholder="Título da aba" semBarra /> : aba.titulo}
                </button>
              ))}
            </div>
            <div className="site-tabela-abas__painel" role="tabpanel">
              {componente.abas.map((aba, indice) => {
                const linhasDaAba = aba.itens.map((texto, indice) => ({ texto, indice }))
                // No site publicado, todas as abas ficam visíveis (SEO + acessibilidade). No editor, só a aba ativa.
                const visivel = modoEdicao ? indice === abaAtiva : true
                return (
                  <div key={indice} style={{ display: visivel ? undefined : 'none' }}>
                    {!modoEdicao && <h4 style={{ margin: '1em 0 0.5em' }}>{aba.titulo}</h4>}
                    <table>
                      <tbody>{linhasDaAba.length === 0
                        ? visivel && modoEdicao ? <tr><td>Use "Abas e conteúdo" no painel para adicionar itens</td></tr> : null
                        : linhasDaAba.map((linha) => (
                          <tr key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined}>
                            {linha.texto.split('|').map((celula, coluna) => (
                              <td key={coluna}><Editavel valor={celula.trim()} aoConfirmar={indice === abaAtiva ? editarCelulaDaAba(linha.indice, coluna) : undefined} placeholder="—" semBarra /></td>
                            ))}
                          </tr>
                        ))}</tbody>
                    </table>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )
    }
    // Formato tradicional: tabela única.
    const colunas = linhas.length > 0 ? linhas[0].texto.split('|').length : 2
    return (
      <div className={classe} style={estilo} data-colunas={colunas} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título da tabela" /></h3>}
        <table>
          <tbody>{linhas.length === 0
            ? modoEdicao ? <tr><td>Use "Itens" no painel para adicionar linhas</td></tr> : null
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
      <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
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
      <figure className={`${classe} site-grafico`} style={estilo} aria-label={titulo || 'Gráfico'} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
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
    return <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
      {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título" /></h3>}
      <ol className="site-timeline">{linhas.length === 0
        ? modoEdicao ? <li>Use "Itens" no painel para adicionar marcos</li> : null
        : linhas.map((linha) => <li key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined}><Editavel valor={linha.texto} aoConfirmar={editar('item', linha.indice)} placeholder="Marco" /></li>)}</ol>
    </div>
  }
  if (componente.tipo === 'lista' || componente.tipo === 'grade' || componente.tipo === 'colunas') {
    if (!linhas.length && !titulo && !modoEdicao && !blocoDeFilhos) return null
    const vazio = <p className="site-renderer__vazio">Use "Itens" no painel para adicionar itens</p>
    return (
      <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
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
      <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
        <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Nome do plano" /></h3>
        <strong>{modoEdicao ? <Editavel valor={componente.preco} aoConfirmar={editar('preco')} placeholder="R$ 0,00" /> : (componente.preco || texto)}</strong>
      </div>
    )
  }
  if(componente.tipo==='formulario'&&componente.agendamento?.demonstrativo===false)return <div className={classe} style={estilo} data-agenda-do-site="1" onClick={selecionar} onKeyDown={selecionarPorTeclado}><h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Agendamento"/></h3><AgendaReal config={componente.agendamento} endereco={enderecoPublico} edicao={modoEdicao}/></div>
  if(componente.tipo==='formulario'&&componente.agendamento?.demonstrativo===true)return <div className={classe} style={estilo} data-agenda-do-site="1" onClick={selecionar} onKeyDown={selecionarPorTeclado}><h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Agendamento"/></h3>{texto&&<p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Descrição"/></p>}<AgendaDemo config={componente.agendamento} id={(enderecoPublico||'previa')+':'+componente.id} edicao={modoEdicao}/></div>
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
      <form className={`${classe} site-formulario`} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado} onSubmit={enviarFormulario}>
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
      <figure className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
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
      <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
        {(titulo || modoEdicao) && <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título" /></h3>}
        <ul className="site-equipe">
          {linhas.map((linha) => {
            const { nome, funcao, link: endereco, foto, id: idDaPessoa } = lerPessoa(linha.texto)
            const fotoSegura = /^https:\/\//i.test(foto) || ehMidiaDaBiblioteca(foto) ? urlSegura(foto) : ''
            const perfil = urlSegura(endereco)
            const idAgenda = idDaPessoa || idSugerido(nome)
            // No site publicado, tocar na pessoa leva à agenda já com ela escolhida.
            const escolherNaAgenda = () => {
              if (modoEdicao || !nome) return
              const alvo = document.querySelector('[data-agenda-do-site]')
              window.dispatchEvent(new CustomEvent('prumo-escolher-profissional', { detail: { id: idAgenda } }))
              alvo?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            return (
              <li key={linha.indice} data-item-edicao={modoEdicao ? linha.indice : undefined} data-profissional={idAgenda}>
                <span className="site-equipe__foto">
                  {fotoSegura ? <img src={fotoSegura} alt={`Foto de ${nome}`} loading="lazy" /> : <span className="site-avatar" aria-hidden="true">{iniciais(nome)}</span>}
                  {modoEdicao && <button type="button" className="site-equipe__trocar" data-acao-imagem="trocar" data-indice={linha.indice} aria-label={`Trocar foto de ${nome || 'pessoa'}`}>{fotoSegura ? 'Trocar foto' : 'Adicionar foto'}</button>}
                </span>
                {!modoEdicao && nome && <button type="button" className="site-equipe__agendar" onClick={escolherNaAgenda} aria-label={`Agendar com ${nome}`}>Agendar com {nome.split(' ')[0]}</button>}
                <strong><Editavel valor={nome} aoConfirmar={editarCelula(linha.indice, 0)} placeholder="Nome" /></strong>
                <span><Editavel valor={funcao} aoConfirmar={editarCelula(linha.indice, 1)} placeholder="Função" /></span>
                {perfil && <a href={modoEdicao ? undefined : perfil} target="_blank" rel="noopener noreferrer" onClick={selecionar} onKeyDown={selecionarPorTeclado}>Perfil</a>}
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
      <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
        <h3><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Nome do local" /></h3>
        <p className="site-mapa__endereco"><span aria-hidden="true">📍</span> <Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Endereço" multilinha bloco /></p>
        {(componente.subtitulo || modoEdicao) && <p className="site-mapa__horarios"><span aria-hidden="true">🕒</span> <Editavel valor={componente.subtitulo ?? ''} aoConfirmar={editar('subtitulo')} placeholder="Horários de atendimento" /></p>}
        {destino && <a className="site-mapa__botao" href={modoEdicao ? undefined : destino} target="_blank" rel="noopener noreferrer" onClick={selecionar} onKeyDown={selecionarPorTeclado}>Como chegar</a>}
      </div>
    )
  }
  if (componente.tipo === 'cta-fixo') {
    const destino = link || linkPadrao
    if (!modoEdicao && !(titulo && destino)) return null
    return (
      <aside className={`${classe}${modoEdicao ? '' : ' site-cta-fixo--publicado'}`} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado} aria-label="Chamada fixa">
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
      <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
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
    return <figure className={classe+' site-vitrine-camadas'} data-texto-camada={v.textoCamada} data-composicao-cinematografica={v.composicaoCinematografica?'sim':undefined} data-revelar-marca={v.revelarMarcaNoFim&&v.reproduzirUmaVez?'sim':undefined} data-vitrine-edicao={modoEdicao?'sim':undefined} style={{...estilo,background:v.fundoTransparente?'transparent':fundo}} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
      <div className="site-vitrine-camadas__video"><Cena3D config={componente.cena3d} modoEdicao={modoEdicao} semMovimento={aparencia.movimento==='nenhum'} aoSelecionarObjeto={aoSelecionarObjeto3D}/></div>
      <div className="site-vitrine-camadas__texto">{(titulo||modoEdicao)&&<figcaption><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Titulo da vitrine"/></figcaption>}{(texto||modoEdicao)&&<p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Legenda da vitrine"/></p>}</div>
    </figure>
  }
  if(componente.tipo==='incorporar'){
    const destino=destinoDoPrototipo(componente.link)
    if(!destino&&!modoEdicao)return null
    return <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
      {destino?<PrototipoIncorporado destino={destino} titulo={componente.titulo||'Protótipo incorporado'} itens={componente.itens} edicao={modoEdicao} tema={{destaque:aparencia.corDeDestaque,fundo:aparencia.corDeFundo,texto:aparencia.corDoTexto,fonteTitulos:aparencia.fonteDosTitulos&&aparencia.fonteDosTitulos!=='gotica'?familiaDaFonte(aparencia.fonteDosTitulos):undefined}}/>:<p className="site-midia-vazia">Informe o endereço do protótipo em Conteúdo (ex.: /prototipos/gunzel-barber.html?vista=site)</p>}
    </div>
  }
  if(componente.tipo==='cena-3d')return <figure className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
    <Cena3D config={componente.cena3d} modoEdicao={modoEdicao} semMovimento={aparencia.movimento==='nenhum'} aoSelecionarObjeto={aoSelecionarObjeto3D}/>
    {(titulo||modoEdicao)&&<figcaption><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Título da cena"/></figcaption>}
    {(texto||modoEdicao)&&<p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Legenda da cena"/></p>}
  </figure>
  if (componente.tipo === 'missoes') {
    return (
      <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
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
      <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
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
      <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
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
      return <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Texto do botão" /></div>
    }
    if (link) {
      // Contato do portfólio: rótulo à esquerda, handle do endereço à direita (como no site aprovado).
      if (componente.tipo === 'link' && estiloDaSecao?.apresentacao === 'contato-de-portfolio') {
        return <a className={classe} style={estilo} href={link} target={link.startsWith('http') ? '_blank' : undefined} rel="noreferrer" onClick={selecionar} onKeyDown={selecionarPorTeclado}><strong>{label}</strong><span>{alcanceDoLink(link)} ↗</span></a>
      }
      return <a className={classe} style={estilo} href={modoEdicao ? undefined : link} target={/^https?:/i.test(link) ? "_blank" : undefined} rel="noopener noreferrer" onClick={selecionar} onKeyDown={selecionarPorTeclado}>{label}</a>
    }
    return <button className={classe} style={estilo} type="button" onClick={selecionar} onKeyDown={selecionarPorTeclado}>{label}</button>
  }
  if (componente.tipo === 'icone' || componente.tipo === 'forma') {
    return <div className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}><span aria-hidden={modoEdicao ? undefined : 'true'}>{modoEdicao ? <Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="◇" /> : (titulo || '◇')}</span>{(texto || modoEdicao) && <p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Legenda" multilinha /></p>}</div>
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

  // QR Code: gera um SVG com o código a partir do link informado.
  if (componente.tipo === 'qr') {
    const url = link || ''
    if (!url && !modoEdicao) return null
    const svgQr = useMemo(() => {
      if (!url) return ''
      try {
        const qr = QRCode.create(url, { errorCorrectionLevel: 'M' })
        const n = qr.modules.size
        const m = 2 // margem
        let path = ''
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            if (qr.modules.get(r, c)) {
              path += `M${c + m} ${r + m}h1v1h-1z`
            }
          }
        }
        return `<svg viewBox="0 0 ${n + m * 2} ${n + m * 2}" shape-rendering="crispEdges" role="img" aria-label="QR Code para ${url}"><rect width="100%" height="100%" fill="currentColor" opacity="0.05"/><path d="${path}" fill="currentColor"/></svg>`
      } catch {
        return ''
      }
    }, [url])
    return (
      <figure className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
        <div className="site-qr__codigo" dangerouslySetInnerHTML={{ __html: svgQr }} />
        {(titulo || modoEdicao) && <figcaption><small>ESCANEIE</small><Editavel valor={componente.titulo} aoConfirmar={editar('titulo')} placeholder="Rótulo" /></figcaption>}
        {(texto || modoEdicao) && <p><Editavel valor={componente.texto} aoConfirmar={editar('texto')} placeholder="Descrição" /></p>}
        {modoEdicao && <label className="site-qr__url"><span>Endereço do QR Code</span><input type="url" value={componente.link} onChange={(e) => aoEditar?.('link', e.target.value)} placeholder="https://..." /></label>}
      </figure>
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
      {link && <a href={modoEdicao ? undefined : link} onClick={selecionar} onKeyDown={selecionarPorTeclado}>Ver mais</a>}
    </>
  )
  return (
    <article className={classe} style={estilo} onClick={selecionar} onKeyDown={selecionarPorTeclado}>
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
export function SituacaoDoProjeto({ valor, aoConfirmar }: { valor: string; aoConfirmar?: (valor: string) => void }) {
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
export function DescricaoDoProjeto({ texto, aoConfirmar }: { texto: string; aoConfirmar?: (valor: string) => void }) {
  const [sobre, uso] = partesDaDescricaoDoProjeto(texto)
  const juntar = (novoSobre: string, novoUso: string) => (novoSobre || novoUso ? `${novoSobre}\n\n${novoUso}`.trim() : '')
  return (
    <div className="site-projeto__descricao">
      <div><small>Sobre o projeto</small><p><Editavel valor={sobre} aoConfirmar={aoConfirmar && ((valor) => aoConfirmar(juntar(valor.trim(), uso)))} placeholder="O que é o projeto e por que ele existe" multilinha bloco /></p></div>
      <div><small>O que eu uso aqui</small><p><Editavel valor={uso} aoConfirmar={aoConfirmar && ((valor) => aoConfirmar(juntar(sobre, valor.trim())))} placeholder="Tecnologias, ferramentas e decisões técnicas" multilinha bloco /></p></div>
    </div>
  )
}

export type PropsDoComponente = Parameters<typeof renderizarComponente>[0]
