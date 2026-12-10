import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { createPortal } from 'react-dom'
import { origemApi } from '../../../compartilhado/chamadas-ao-servidor/origem-da-api'
import { comOrigemDaApi } from '../../../sites-gerados/midia/endereco-de-midia'
import {
  atualizarMidia, duracaoLegivel, enviarMidia, excluirMidia, listarBiblioteca, substituirArquivo, tamanhoLegivel,
  type Biblioteca, type MidiaDaBiblioteca,
} from './api-de-midia'

type Filtro = 'todas' | 'foto' | 'video'
const ACEITOS = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm'
const ROTULO_FILTRO: Record<Filtro, string> = { todas: 'Tudo', foto: 'Fotos', video: 'Vídeos' }
const origemDoSite = (midia: MidiaDaBiblioteca) => comOrigemDaApi(midia.url, origemApi)
const formatoCurto = (formato: string) => formato.split('/')[1].replace('jpeg', 'JPG').toUpperCase()

// Biblioteca de mídia da conta: todas as fotos e vídeos ficam no banco. Aqui a pessoa envia, escolhe para
// usar no site, troca o arquivo mantendo o endereço (o site muda sozinho), renomeia, descreve e exclui.
export default function BibliotecaDeMidia({ modo, tipos = 'todas', multiplo = false, aoEscolher, aoFechar, aoErrar }: {
  modo: 'escolher' | 'gerenciar'
  tipos?: Filtro
  multiplo?: boolean
  aoEscolher?: (midias: MidiaDaBiblioteca[]) => void
  aoFechar: () => void
  aoErrar?: (mensagem: string) => void
}) {
  const [biblioteca, definirBiblioteca] = useState<Biblioteca | null>(null)
  const [erro, definirErro] = useState('')
  const [filtro, definirFiltro] = useState<Filtro>(tipos)
  const [busca, definirBusca] = useState('')
  const [escolhidas, definirEscolhidas] = useState<string[]>([])
  const [emFoco, definirEmFoco] = useState<string | null>(null)
  const [mensagem, definirMensagem] = useState('')
  const [enviando, definirEnviando] = useState<{ atual: number; total: number } | null>(null)
  const [arrastando, definirArrastando] = useState(false)
  const [confirmaExclusao, definirConfirmaExclusao] = useState(false)
  const [nome, definirNome] = useState('')
  const [descricao, definirDescricao] = useState('')
  const [ocupado, definirOcupado] = useState(false)
  const janela = useRef<HTMLDivElement>(null)
  const entradaDeTroca = useRef<HTMLInputElement>(null)

  const carregar = useCallback(async () => {
    try { definirBiblioteca(await listarBiblioteca()); definirErro('') }
    catch (falha) { definirErro(falha instanceof Error ? falha.message : 'Não foi possível abrir a biblioteca.') }
  }, [])
  useEffect(() => { void carregar() }, [carregar])

  useEffect(() => {
    janela.current?.focus()
    const aoTeclar = (evento: KeyboardEvent) => { if (evento.key === 'Escape') { evento.stopPropagation(); aoFechar() } }
    document.addEventListener('keydown', aoTeclar, true)
    return () => document.removeEventListener('keydown', aoTeclar, true)
  }, [aoFechar])

  const itens = biblioteca?.itens ?? []
  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return itens.filter((midia) => (filtro === 'todas' || midia.categoria === filtro) && (!termo || `${midia.nome} ${midia.descricao}`.toLowerCase().includes(termo)))
  }, [itens, filtro, busca])
  const aberta = itens.find((midia) => midia.id === emFoco)
  useEffect(() => { definirNome(aberta?.nome ?? ''); definirDescricao(aberta?.descricao ?? ''); definirConfirmaExclusao(false) }, [aberta?.id, aberta?.atualizadaEm])

  const trocarItem = (nova: MidiaDaBiblioteca) => definirBiblioteca((atual) => atual && { ...atual, itens: atual.itens.map((midia) => (midia.id === nova.id ? nova : midia)) })
  const falhar = (falha: unknown) => { const texto = falha instanceof Error ? falha.message : 'Não foi possível concluir.'; definirMensagem(''); definirErro(texto); aoErrar?.(texto) }

  async function enviar(arquivos: File[]) {
    const lista = arquivos.filter(Boolean)
    if (!lista.length) return
    definirErro(''); definirMensagem('')
    const novas: string[] = []
    const falhas: string[] = []
    for (let posicao = 0; posicao < lista.length; posicao += 1) {
      definirEnviando({ atual: posicao + 1, total: lista.length })
      try {
        const { midia, repetida } = await enviarMidia(lista[posicao])
        novas.push(midia.id)
        if (repetida) definirMensagem('Esta mídia já estava na biblioteca; usei a que existia.')
      } catch (falha) {
        falhas.push(falha instanceof Error ? falha.message : lista[posicao].name)
      }
    }
    definirEnviando(null)
    await carregar()
    if (novas.length) {
      definirEmFoco(novas[0])
      if (modo === 'escolher') definirEscolhidas((atuais) => multiplo ? [...new Set([...atuais, ...novas])] : [novas[novas.length - 1]])
      if (!falhas.length && !mensagem) definirMensagem(`${novas.length} ${novas.length === 1 ? 'arquivo enviado' : 'arquivos enviados'}.`)
    }
    if (falhas.length) falhar(new Error(`${falhas.length} de ${lista.length} não entrou: ${falhas.slice(0, 2).join(' ')}`))
  }

  const aoSelecionarArquivos = (evento: ChangeEvent<HTMLInputElement>) => { const arquivos = Array.from(evento.target.files ?? []); evento.target.value = ''; void enviar(arquivos) }
  const aoSoltar = (evento: DragEvent) => { evento.preventDefault(); definirArrastando(false); void enviar(Array.from(evento.dataTransfer.files ?? [])) }

  function clicar(midia: MidiaDaBiblioteca) {
    definirEmFoco(midia.id)
    if (modo !== 'escolher') return
    definirEscolhidas((atuais) => multiplo ? (atuais.includes(midia.id) ? atuais.filter((id) => id !== midia.id) : [...atuais, midia.id]) : [midia.id])
  }

  async function salvarDados() {
    if (!aberta) return
    definirOcupado(true)
    try { trocarItem(await atualizarMidia(aberta.id, { nome, descricao })); definirMensagem('Dados salvos.'); definirErro('') } catch (falha) { falhar(falha) } finally { definirOcupado(false) }
  }
  async function trocarArquivo(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!arquivo || !aberta) return
    definirOcupado(true); definirErro('')
    try { trocarItem(await substituirArquivo(aberta.id, arquivo, aberta.categoria)); definirMensagem('Arquivo trocado. O site já mostra o novo.'); await carregar() } catch (falha) { falhar(falha) } finally { definirOcupado(false) }
  }
  async function excluir() {
    if (!aberta) return
    definirOcupado(true)
    try {
      await excluirMidia(aberta.id)
      definirEscolhidas((atuais) => atuais.filter((id) => id !== aberta.id)); definirEmFoco(null); definirMensagem('Mídia excluída.'); await carregar()
    } catch (falha) { falhar(falha) } finally { definirOcupado(false); definirConfirmaExclusao(false) }
  }

  const usar = () => { const escolhidasEmOrdem = itens.filter((midia) => escolhidas.includes(midia.id)); if (escolhidasEmOrdem.length) { aoEscolher?.(escolhidasEmOrdem); aoFechar() } }
  const raiz = typeof document !== 'undefined' ? (document.querySelector('.site-editor') ?? document.body) : null
  if (!raiz) return null

  return createPortal(
    <div className="bib-fundo" onMouseDown={(evento) => { if (evento.target === evento.currentTarget) aoFechar() }}>
      <div className={`bib${arrastando ? ' bib--arrastando' : ''}`} role="dialog" aria-modal="true" aria-labelledby="bib-titulo" tabIndex={-1} ref={janela}
        onDragOver={(evento) => { evento.preventDefault(); definirArrastando(true) }} onDragLeave={(evento) => { if (evento.currentTarget === evento.target) definirArrastando(false) }} onDrop={aoSoltar}>
        <header className="bib__topo">
          <div>
            <h2 id="bib-titulo">Biblioteca de mídia</h2>
            <p>{biblioteca ? `${itens.length} ${itens.length === 1 ? 'arquivo' : 'arquivos'} · ${tamanhoLegivel(biblioteca.usadoBytes)} de ${tamanhoLegivel(biblioteca.limiteBytes)} usados` : 'Fotos e vídeos guardados na sua conta'}</p>
          </div>
          <button type="button" className="bib__fechar" onClick={aoFechar} aria-label="Fechar biblioteca">×</button>
        </header>
        <div className="bib__barra">
          <div className="bib__filtros" role="group" aria-label="Tipo de mídia">
            {(['todas', 'foto', 'video'] as Filtro[]).filter((valor) => tipos === 'todas' || valor === tipos || valor === 'todas').map((valor) => (
              <button key={valor} type="button" aria-pressed={filtro === valor} onClick={() => definirFiltro(valor)}>{ROTULO_FILTRO[valor]}</button>
            ))}
          </div>
          <input type="search" className="bib__busca" placeholder="Buscar por nome" aria-label="Buscar mídia por nome" value={busca} onChange={(evento) => definirBusca(evento.target.value)} />
          <label className="botao-arquivo" aria-busy={Boolean(enviando)}>{enviando ? `Enviando ${enviando.atual} de ${enviando.total}…` : '＋ Enviar fotos e vídeos'}
            <input type="file" multiple accept={ACEITOS} onChange={aoSelecionarArquivos} disabled={Boolean(enviando)} aria-label="Enviar fotos e vídeos" />
          </label>
        </div>
        {(erro || mensagem) && <p className={erro ? 'bib__aviso bib__aviso--erro' : 'bib__aviso'} role={erro ? 'alert' : 'status'}>{erro || mensagem}</p>}
        <div className="bib__corpo">
          <ul className="bib__grade" aria-label="Mídias da conta">
            {!biblioteca && !erro && <li className="bib__vazio">Carregando…</li>}
            {biblioteca && !visiveis.length && <li className="bib__vazio">{itens.length ? 'Nada encontrado com esse filtro.' : 'Nenhuma foto ou vídeo ainda. Envie os primeiros ou arraste os arquivos para cá.'}</li>}
            {visiveis.map((midia) => {
              const marcada = escolhidas.includes(midia.id)
              return (
                <li key={midia.id}>
                  <button type="button" className={`bib__item${marcada ? ' bib__item--marcada' : ''}${emFoco === midia.id ? ' bib__item--foco' : ''}`} onClick={() => clicar(midia)} onDoubleClick={() => { if (modo === 'escolher' && !multiplo) { aoEscolher?.([midia]); aoFechar() } }}
                    aria-pressed={modo === 'escolher' ? marcada : undefined} aria-label={`${midia.categoria === 'video' ? 'Vídeo' : 'Foto'}: ${midia.nome}`}>
                    {midia.categoria === 'video'
                      ? <><video src={`${origemDoSite(midia)}#t=0.1`} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" /><span className="bib__play" aria-hidden="true">▶ {duracaoLegivel(midia.duracaoMs)}</span></>
                      : <img src={origemDoSite(midia)} alt="" loading="lazy" decoding="async" />}
                    {marcada && <span className="bib__marca" aria-hidden="true">✓</span>}
                    <span className="bib__nome">{midia.nome}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          {aberta && (
            <aside className="bib__detalhe" aria-label={`Detalhes de ${aberta.nome}`}>
              <div className="bib__previa">
                {aberta.categoria === 'video'
                  ? <video key={aberta.atualizadaEm} src={origemDoSite(aberta)} controls playsInline preload="metadata" />
                  : <img key={aberta.atualizadaEm} src={origemDoSite(aberta)} alt={aberta.descricao || aberta.nome} />}
              </div>
              <p className="bib__info">{formatoCurto(aberta.formato)}{aberta.largura && aberta.altura ? ` · ${aberta.largura}×${aberta.altura}` : ''}{aberta.duracaoMs ? ` · ${duracaoLegivel(aberta.duracaoMs)}` : ''} · {tamanhoLegivel(aberta.bytes)}{aberta.procedencia === 'prototipo' ? ' · do protótipo' : ''}</p>
              <label className="campo">Nome<input type="text" maxLength={160} value={nome} onChange={(evento) => definirNome(evento.target.value)} /></label>
              <label className="campo">Descrição <small>(texto alternativo, lido por leitores de tela)</small><textarea rows={2} maxLength={300} value={descricao} onChange={(evento) => definirDescricao(evento.target.value)} /></label>
              <div className="bib__acoes">
                <button type="button" onClick={salvarDados} disabled={ocupado || !nome.trim() || (nome === aberta.nome && descricao === aberta.descricao)}>Salvar dados</button>
                <label className="bib__trocar" aria-disabled={ocupado}>Trocar {aberta.categoria === 'video' ? 'vídeo' : 'foto'}
                  <input ref={entradaDeTroca} type="file" accept={aberta.categoria === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp,image/gif'} onChange={trocarArquivo} disabled={ocupado} aria-label={`Trocar o arquivo de ${aberta.nome}`} />
                </label>
                {!confirmaExclusao
                  ? <button type="button" className="bib__perigo" onClick={() => definirConfirmaExclusao(true)} disabled={ocupado}>Excluir</button>
                  : <span className="bib__confirma" role="alert">Excluir de vez? O que usa esta mídia fica sem ela. <button type="button" className="bib__perigo" onClick={excluir} disabled={ocupado}>Sim, excluir</button> <button type="button" onClick={() => definirConfirmaExclusao(false)}>Cancelar</button></span>}
              </div>
              <p className="bib__dica">“Trocar” mantém o mesmo endereço: todo lugar do site que usa esta mídia passa a mostrar a nova, sem republicar.</p>
            </aside>
          )}
        </div>
        {modo === 'escolher' && (
          <footer className="bib__rodape">
            <span>{escolhidas.length ? `${escolhidas.length} selecionada${escolhidas.length > 1 ? 's' : ''}` : multiplo ? 'Marque uma ou mais para usar no site' : 'Escolha uma para usar no site'}</span>
            <button type="button" onClick={aoFechar}>Cancelar</button>
            <button type="button" className="bib__usar" onClick={usar} disabled={!escolhidas.length}>Usar no site</button>
          </footer>
        )}
      </div>
    </div>,
    raiz,
  )
}
