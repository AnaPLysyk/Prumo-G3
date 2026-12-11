import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import TrilhoVisual from './TrilhoVisual'
import IdeiasDeLayout from './IdeiasDeLayout'
import MiniaturaDeComponente from '../biblioteca/MiniaturaDeComponente'
import '../biblioteca/modelos-na-biblioteca.css'
import type {
  ComponenteDoSite,
  EstiloDoSite,
  FormatoDeLista,
  PaginaDoSite,
  SecaoDoSite,
  TipoDeComponente,
  TipoDeSite,
  WebsiteDocument,
} from '../../../sites-gerados/documento-do-site/modelo-site'
import { criarSiteDaIdeia, type IdeiaDeLayout } from '../../../sites-gerados/documento-do-site/ideias-de-layout'
import {
  MODELOS_DE_SITE,
  TIPOS_DE_SITE,
  aparenciaInicial,
  criarComponente,
  criarSite,
  idNovo,
  atualizarConteudoDoComponente,
  paletaDoSegmento,
  atualizarExemplosDoSegmento,
  contarExemplos,
  listarExemplos,
  estilosDoTipo,
  aplicarEstiloInicial,
  complementoEAvisoDoRodape,
  estiloDaSecaoComAcabamento,
  estruturaDoSite,
  LIMITE_DE_FILHOS_POR_ELEMENTO,
  LIMITE_DE_NIVEIS_DE_ELEMENTOS,
  TIPOS_QUE_ACEITAM_FILHOS,
  buscarComponente,
  caminhoDoComponente,
  copiaDoComponenteComIdsNovos,
  inserirComponenteNaArvore,
  localizarComponente,
  moverComponenteNaArvore,
  podeColocarDentro,
  removerComponenteDaArvore,
  todosOsComponentes,
} from '../../../sites-gerados/documento-do-site/modelo-site'
import {
  CATEGORIAS_DE_COMPONENTES,
  ROTULO_COMPONENTE,
  SECOES_PRONTAS,
  montarSecaoPronta,
  SIMBOLO_COMPONENTE,
  TIPOS_COM_FORMATO,
  type SecaoPronta,
  camposDoComponente,
  type CampoDoComponente,
} from '../biblioteca/catalogo-de-componentes'
import type { ConfigDoWhatsapp } from '../../../sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'
import { importarImagem, type PerfilDeImagem } from '../ferramentas/importar-imagem'
import { FormularioNovoWhatsapp, PainelDeRecursos } from './PainelDeRecursos'
import PainelAgenda from '../componentes-do-site/agendamento/PainelAgenda'
import PainelDoPrototipo from './PainelDoPrototipo'
import PainelDaEquipe from './PainelDaEquipe'
import { enviarMidia } from '../midia/api-de-midia'
import { comOrigemDaApi, ehMidiaDaBiblioteca, ehVideo, referenciaDaMidia } from '../../../sites-gerados/midia/endereco-de-midia'
import { origemApi } from '../../../compartilhado/chamadas-ao-servidor/origem-da-api'
import type { Edicao } from '../EditorDeSite'

const PERSONALIZADO = '__personalizado'

function mover<T>(lista: T[], de: number, para: number) {
  if (de === para || para < 0 || para >= lista.length) return lista
  const copia = [...lista]
  const [item] = copia.splice(de, 1)
  copia.splice(para, 0, item)
  return copia
}

function nomeDoComponente(componente: ComponenteDoSite) {
  const nome = componente.titulo.trim() || componente.texto.trim().slice(0, 40)
  return `${ROTULO_COMPONENTE[componente.tipo]}${nome ? ` · ${nome}` : ''}`
}

function copiaComIdsNovos(secao: SecaoDoSite): SecaoDoSite {
  return {
    ...structuredClone(secao),
    id: idNovo('secao'),
    titulo: `${secao.titulo} (cópia)`,
    componentes: secao.componentes.map(copiaDoComponenteComIdsNovos),
  }
}

function BotaoIcone({ rotulo, simbolo, aoClicar, desabilitado }: {
  rotulo: string
  simbolo: string
  aoClicar: () => void
  desabilitado?: boolean
}) {
  return (
    <button type="button" aria-label={rotulo} title={rotulo} onClick={aoClicar} disabled={desabilitado}>{simbolo}</button>
  )
}

// ---------- Propriedades do elemento: só os campos que pertencem ao tipo selecionado ----------

// Foto ou vídeo escolhido no painel vai direto para o banco da conta (qualidade boa) e o site guarda só a referência curta.
// Trocar é enviar outro arquivo no mesmo campo.
async function guardarNoBanco(arquivo: File, aceita: 'foto' | 'video' | 'ambos' = 'foto') {
  const ehFoto = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(arquivo.type)
  const ehClipe = arquivo.type === 'video/mp4' || arquivo.type === 'video/webm'
  if (aceita === 'foto' && !ehFoto) throw new Error('Use uma imagem PNG, JPG, WebP ou GIF.')
  if (aceita === 'video' && !ehClipe) throw new Error('Use um vídeo MP4 ou WebM.')
  const { midia } = await enviarMidia(arquivo)
  return referenciaDaMidia(midia)
}

// Vídeo do site: enviado do computador (fica no banco e toca ao clique) ou por endereço .mp4/.webm. (fica no banco e toca ao clique) ou por endereço .mp4/.webm.
export function CampoDeVideo({ valor, rotulo, dica, aoMudar, aoErrar }: { valor: string; rotulo: string; dica?: string; aoMudar: (valor: string) => void; aoErrar: (mensagem: string) => void }) {
  const [enviando, definirEnviando] = useState(false)
  const daBiblioteca = ehMidiaDaBiblioteca(valor)
  async function aoEscolherArquivo(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!arquivo) return
    definirEnviando(true)
    try { aoMudar(await guardarNoBanco(arquivo, 'video')); aoErrar('') } catch (falha) { aoErrar(falha instanceof Error ? falha.message : 'Não foi possível enviar o vídeo.') } finally { definirEnviando(false) }
  }
  return (
    <div className="campo">
      <span>{rotulo}</span>
      {valor && ehVideo(valor) && <video className="campo__previa-video" src={`${comOrigemDaApi(valor, origemApi)}#t=0.1`} controls muted playsInline preload="metadata" />}
      <div className="campo__linha">
        <label className="botao-arquivo" aria-busy={enviando}>{enviando ? 'Enviando…' : valor ? 'Trocar vídeo' : 'Enviar vídeo'}
          <input type="file" accept="video/mp4,video/webm" onChange={aoEscolherArquivo} disabled={enviando} aria-label={`${rotulo} — enviar arquivo`} />
        </label>
        {valor && <button type="button" onClick={() => aoMudar('')}>Remover</button>}
      </div>
      {!daBiblioteca && <input type="url" aria-label={`${rotulo} — endereço`} value={valor} placeholder={dica ?? 'ou cole o endereço https://...'} onChange={(evento) => aoMudar(evento.target.value)} />}
    </div>
  )
}

export function CampoDeImagem({ valor, rotulo, aoMudar, aoErrar, perfil }: {
  valor: string
  rotulo: string
  perfil?: PerfilDeImagem
  aoMudar: (valor: string) => void
  aoErrar: (mensagem: string) => void
}) {
  const daBiblioteca = ehMidiaDaBiblioteca(valor)
  const importada = valor.startsWith('data:') || daBiblioteca
  const [arrastando, definirArrastando] = useState(false)
  const [importando, definirImportando] = useState(false)
  async function importar(arquivo: File | undefined) {
    if (!arquivo) return
    definirImportando(true)
    try {
      // Foto de conteúdo vai para o banco em qualidade boa; logotipo, ícone e fundo continuam reduzidos ao tamanho do uso.
      aoMudar(!perfil || perfil === 'foto' ? await guardarNoBanco(arquivo) : await importarImagem(arquivo, perfil))
      aoErrar('')
    } catch (falha) {
      aoErrar(falha instanceof Error ? falha.message : 'Não foi possível importar a imagem.')
    } finally {
      definirImportando(false)
    }
  }
  async function aoEscolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    await importar(arquivo)
  }
  return (
    <div className="campo">
      <span>{rotulo}</span>
      <div
        className={`soltar${arrastando ? ' is-arrastando' : ''}${importada ? ' tem-imagem' : ''}`}
        onDragOver={(evento) => { evento.preventDefault(); definirArrastando(true) }}
        onDragLeave={() => definirArrastando(false)}
        onDrop={(evento) => { evento.preventDefault(); definirArrastando(false); void importar(evento.dataTransfer.files?.[0]) }}
      >
        {importada
          ? <><img className="campo__miniatura" src={comOrigemDaApi(valor, origemApi)} alt="" /><small>{daBiblioteca ? 'Foto guardada' : 'Imagem importada'}</small><button type="button" onClick={() => aoMudar('')}>Remover</button></>
          : <span className="soltar__texto"><span aria-hidden="true">⇪</span>Arraste uma imagem aqui ou</span>}
        <label className="botao-arquivo" aria-busy={importando}>{importando ? 'Enviando…' : importada ? 'Trocar' : 'Importar'}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={aoEscolher} disabled={importando} />
        </label>
      </div>
      {!importada && <input type="url" aria-label={`${rotulo} — endereço`} value={valor} placeholder="ou cole o endereço https://..." onChange={(evento) => aoMudar(evento.target.value)} />}
    </div>
  )
}

function CampoDeImagens({ valor, aoMudar, aoErrar }: {
  valor: string[]
  aoMudar: (valor: string[]) => void
  aoErrar: (mensagem: string) => void
}) {
  const [endereco, setEndereco] = useState('')
  const [importando, definirImportando] = useState(false)
  const [arrastando, definirArrastando] = useState(false)
  // Cada imagem é tratada sozinha: uma que falha não derruba as boas do mesmo lote, e a pessoa vê quais ficaram de fora.
  async function importar(arquivos: File[]) {
    if (arquivos.length === 0) return
    definirImportando(true)
    const novas: string[] = []
    const falhas: string[] = []
    let motivo = ''
    for (const arquivo of arquivos) {
      try {
        novas.push(await guardarNoBanco(arquivo, 'ambos'))
      } catch (falha) {
        falhas.push(arquivo.name)
        motivo = motivo || (falha instanceof Error ? falha.message : 'Não foi possível importar a imagem.')
      }
    }
    if (novas.length > 0) aoMudar([...valor, ...novas])
    aoErrar(falhas.length === 0 ? '' : `${falhas.length} de ${arquivos.length} ${arquivos.length === 1 ? 'imagem' : 'imagens'} não ${falhas.length === 1 ? 'foi adicionada' : 'foram adicionadas'} (${falhas.slice(0, 3).join(', ')}${falhas.length > 3 ? '…' : ''}). ${motivo}`)
    definirImportando(false)
  }
  async function aoEscolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(evento.target.files ?? [])
    evento.target.value = ''
    await importar(arquivos)
  }
  return (
    <div
      className={`campo${arrastando ? ' is-arrastando' : ''}`}
      onDragOver={(evento) => { evento.preventDefault(); definirArrastando(true) }}
      onDragLeave={() => definirArrastando(false)}
      onDrop={(evento) => { evento.preventDefault(); definirArrastando(false); void importar(Array.from(evento.dataTransfer.files ?? [])) }}
    >
      <span>Imagens <small>(arraste vários arquivos aqui ou use Importar)</small></span>
      <ul className="campo__miniaturas">
        {valor.map((imagem, indice) => (
          <li key={`${indice}-${imagem.slice(-24)}`}>
            {ehVideo(imagem)
              ? <video src={`${comOrigemDaApi(imagem, origemApi)}#t=0.1`} muted playsInline preload="metadata" aria-label={`Vídeo ${indice + 1}`} />
              : <img src={comOrigemDaApi(imagem, origemApi)} alt={`Imagem ${indice + 1}`} />}
            <button type="button" aria-label={`Remover imagem ${indice + 1}`} onClick={() => aoMudar(valor.filter((_, posicao) => posicao !== indice))}>×</button>
          </li>
        ))}
      </ul>
      <div className="campo__linha">
        <input type="url" aria-label="Adicionar imagem por endereço" value={endereco} placeholder="https://..." onChange={(evento) => setEndereco(evento.target.value)} />
        <button type="button" onClick={() => { if (endereco.trim()) { aoMudar([...valor, endereco.trim()]); setEndereco('') } }}>Adicionar</button>
        <label className="botao-arquivo" aria-busy={importando}>{importando ? 'Reduzindo…' : 'Importar'}
          <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm" onChange={aoEscolher} disabled={importando} />
        </label>
      </div>
    </div>
  )
}

const FORMATOS: ReadonlyArray<{ valor: FormatoDeLista; rotulo: string }> = [
  { valor: 'grade', rotulo: 'Grade de cards' },
  { valor: 'lista', rotulo: 'Lista horizontal' },
  { valor: 'destaque', rotulo: 'Destaque editorial' },
  { valor: 'carrossel', rotulo: 'Carrossel' },
  { valor: 'bento', rotulo: 'Bento assimétrico' },
  { valor: 'quebra-cabeca', rotulo: 'Quebra-cabeça animado' },
  { valor: 'retrato', rotulo: 'Retrato grande' },
]

// Coloca o novo elemento no fim dos filhos do recipiente (cartão, container, colunas, grade) e o seleciona.
function colocarDentroDe(edicao: Edicao, recipiente: ComponenteDoSite, novo: ComponenteDoSite) {
  if (!edicao.secao) return
  edicao.atualizarSecao(edicao.secao.id, (atual) => ({ ...atual, componentes: inserirComponenteNaArvore(atual.componentes, recipiente.id, recipiente.filhos?.length ?? 0, novo) }))
  edicao.selecionar(edicao.secao.id, novo.id)
}

export function PropriedadesDoElemento({ edicao, componente, aoErrar, compacto=false }: {
  edicao: Edicao
  componente: ComponenteDoSite
  aoErrar: (mensagem: string) => void
  compacto?: boolean
}) {
  const [campoAtivo,setCampoAtivo]=useState('')
  const [adicionandoDentro, definirAdicionandoDentro] = useState(false)
  const caminho = edicao.secao ? caminhoDoComponente(edicao.secao.componentes, componente.id) : []
  const pai = caminho.length > 1 ? caminho[caminho.length - 2] : undefined
  const filhos = componente.filhos ?? []
  const nomeDoElemento = componente.titulo || componente.texto?.slice(0,70) || ROTULO_COMPONENTE[componente.tipo]
  const todos = camposDoComponente(componente.tipo, edicao.site.tipo)
  const campos = todos
  const camposDeItens = campos.filter((definicao) => definicao.forma === 'itens')
  // O mesmo conteúdo pode ser editado no canvas ou nas configurações do elemento.
  const camposDoPainel = campos.filter((definicao) => definicao.forma !== 'itens')
  // Qualquer conteúdo digitado tira o elemento da condição de "exemplo"; só o formato não conta.
  const mudar = (parcial: Partial<ComponenteDoSite>) => {
    const conteudoFoiEditado = Object.keys(parcial).some((chave) => !['formato', 'alt', 'decorativa'].includes(chave))
    edicao.atualizarComponente(componente.id, (atual) => {
      if (!atual.exemplo || !conteudoFoiEditado) return { ...atual, ...parcial }
      return atualizarConteudoDoComponente(atual, parcial)
    })
  }
  const mudarEstilo = (parcial: Partial<EstiloDoSite>) =>
    edicao.atualizarComponente(componente.id, (atual) => ({ ...atual, estilo: { ...atual.estilo, ...parcial } }))
  const remover = () => {
    if (!edicao.secao) return
    edicao.atualizarSecao(edicao.secao.id, (atual) => ({ ...atual, componentes: removerComponenteDaArvore(atual.componentes, componente.id) }))
    edicao.selecionar(edicao.secao.id, '')
  }
  const temImagem = ['imagem', 'gif', 'galeria', 'carrossel', 'produto', 'projeto', 'cartao', 'container', 'depoimento', 'marca-animada'].includes(componente.tipo)
  const estiloAtual = componente.estilo

  function campo(definicao: CampoDoComponente) {
    const { chave, rotulo, forma, dica } = definicao
    if (forma === 'imagem') {
      return <CampoDeImagem key={chave} rotulo={rotulo} valor={componente.midia} aoMudar={(valor) => mudar({ midia: valor })} aoErrar={aoErrar} />
    }
    if (forma === 'video') {
      return <CampoDeVideo key={chave} rotulo={rotulo} dica={dica} valor={componente.midia} aoMudar={(valor) => mudar({ midia: valor })} aoErrar={aoErrar} />
    }
    if (forma === 'imagens') {
      return <CampoDeImagens key={chave} valor={componente.itens} aoMudar={(itens) => mudar({ itens })} aoErrar={aoErrar} />
    }
    if (forma === 'itens' && componente.tipo === 'incorporar') {
      return <PainelDoPrototipo key={chave} itens={componente.itens} aoMudar={(itens) => mudar({ itens })} aoErrar={aoErrar} aoAbrirAparencia={() => edicao.abrirAjusteVisual?.(edicao.secao?.id ?? '', componente.id, 'Este elemento')} />
    }
    if (forma === 'itens' && componente.tipo === 'equipe') {
      return <PainelDaEquipe key={chave} itens={componente.itens} aoMudar={(itens) => mudar({ itens })} aoErrar={aoErrar} />
    }
    if (forma === 'itens' && componente.formato === 'abas') {
      const abas = componente.abas ?? []
      return (
        <div key={chave} className="campo">
          <strong>{rotulo}</strong>
          {abas.map((aba, indice) => (
            <details key={indice} className="detalhes" style={{ marginBottom: 8 }}>
              <summary>{aba.titulo || `Aba ${indice + 1}`}</summary>
              <label className="campo">Título da aba
                <input type="text" value={aba.titulo} onChange={(evento) => {
                  const novasAbas = abas.map((a, i) => i === indice ? { ...a, titulo: evento.target.value } : a)
                  mudar({ abas: novasAbas })
                }} />
              </label>
              <label className="campo">Itens (um por linha, colunas separadas por |)
                <textarea rows={4} value={aba.itens.join('\n')} onChange={(evento) => {
                  const novasAbas = abas.map((a, i) => i === indice ? { ...a, itens: evento.target.value.split('\n').slice(0, 100) } : a)
                  mudar({ abas: novasAbas })
                }} />
              </label>
              <button type="button" className="composicao-acao composicao-acao--perigo" style={{ marginTop: 4 }} onClick={() => {
                const novasAbas = abas.filter((_, i) => i !== indice)
                mudar({ abas: novasAbas })
              }}>Remover esta aba</button>
            </details>
          ))}
          <button type="button" className="composicao-acao" style={{ marginTop: 8 }} onClick={() => {
            const novasAbas = [...abas, { titulo: 'Nova aba', itens: ['Item | Coluna 2'] }]
            mudar({ abas: novasAbas })
          }}>Adicionar aba</button>
        </div>
      )
    }
    if (forma === 'itens') {
      return (
        <label key={chave} className="campo">{rotulo}
          <textarea rows={4} placeholder={dica} value={componente.itens.join('\n')} onChange={(evento) => mudar({ itens: evento.target.value.split('\n').slice(0, 100) })} />
        </label>
      )
    }
    if (forma === 'texto') {
      return (
        <label key={chave} className="campo">{rotulo}
          <textarea rows={3} maxLength={10000} value={componente.texto} onChange={(evento) => mudar({ texto: evento.target.value })} />
        </label>
      )
    }
    if (forma === 'nota') {
      return (
        <label key={chave} className="campo">{rotulo}
          <select value={componente.nota ?? 0} onChange={(evento) => mudar({ nota: Number(evento.target.value) || undefined })}>
            <option value={0}>Sem nota</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
          </select>
        </label>
      )
    }
    if (chave === 'titulo' && componente.tipo === 'titulo') return <label key={chave} className="campo">{rotulo}<textarea rows={2} maxLength={160} value={componente.titulo} onChange={e => mudar({ titulo:e.target.value })}/></label>
    const valor = chave === 'link' ? componente.link : chave === 'midia' ? componente.midia : chave === 'preco' ? componente.preco : chave === 'subtitulo' ? (componente.subtitulo ?? '') : componente.titulo
    return (
      <label key={chave} className="campo">{rotulo}
        <input
          type={forma === 'url' ? 'url' : 'text'}
          placeholder={dica}
          maxLength={chave === 'titulo' ? 160 : chave === 'preco' ? 80 : chave === 'subtitulo' ? 300 : undefined}
          value={valor}
          onChange={(evento) => mudar({ [chave]: evento.target.value })}
        />
      </label>
    )
  }

  if(compacto){
    const camposVisuais=camposDoPainel.filter(f=>f.forma!=='imagens'&&!(componente.tipo==='fluxo'&&f.chave==='midia'))
    const opcoes=[...camposVisuais.map(f=>({id:f.chave,nome:f.rotulo,icone:f.forma==='imagem'?'▧':f.forma==='url'?'↗':f.forma==='nota'?'★':'T',apoio:f.forma==='imagem'?'Mídia':f.forma==='url'?'Destino':String(componente[f.chave]??'').slice(0,45)||'Editar'})),...(temImagem?[{id:'acessibilidade',nome:'Acessibilidade',icone:'◉',apoio:'Texto alternativo'}]:[]),...(TIPOS_COM_FORMATO.has(componente.tipo)?[{id:'formato',nome:'Apresentação',icone:'▦',apoio:componente.formato??'grade'}]:[])]
    const escolhido=camposVisuais.find(f=>f.chave===campoAtivo)
    return <section className="editor-composicao editor-elemento-contextual" aria-label="Conteúdo do elemento selecionado" data-tipo-conteudo={componente.tipo} data-conteudo-cid={componente.id}>
      <div className="conteudo-caminho" aria-label="Caminho do elemento"><button type="button" className="voltar conteudo-voltar" onClick={()=>edicao.localizarNaPrevia?.(edicao.secao?.id??'','')}>← Voltar à seção</button>{pai&&<button type="button" className="voltar conteudo-voltar" aria-label="Voltar ao elemento pai" title={nomeDoComponente(pai)} onClick={()=>edicao.localizarNaPrevia?.(edicao.secao?.id??'',pai.id)}>← {nomeDoComponente(pai)}</button>}</div>
      <header className="composicao-cabecalho"><span className="composicao-marca" aria-hidden="true">{SIMBOLO_COMPONENTE[componente.tipo]}</span><div><h4>{ROTULO_COMPONENTE[componente.tipo]}</h4><p>{edicao.secao?.titulo||'Seção'} · {nomeDoElemento}</p></div></header>
      <div className="conteudo-miniatura"><MiniaturaDeComponente c={componente}/></div>
      {opcoes.length>0&&<TrilhoVisual grade classe="composicao-opcoes" rotulo="Opções de conteúdo">{opcoes.map(o=><button type="button" key={o.id} aria-label={'Editar '+o.nome} aria-pressed={campoAtivo===o.id} onClick={()=>setCampoAtivo(v=>v===o.id?'':o.id)}><span className="composicao-miniatura" aria-hidden="true">{o.icone}</span><strong>{o.nome}</strong><small>{o.apoio}</small></button>)}</TrilhoVisual>}
      {componente.tipo==='formulario'&&<PainelAgenda config={componente.agendamento} mudar={agendamento=>mudar({agendamento})}/>}
      {componente.tipo==='incorporar'&&camposDeItens.map(campo)}
      {escolhido&&<fieldset className="conteudo-ajuste"><legend>{escolhido.rotulo}</legend>{campo(escolhido)}</fieldset>}
      {campoAtivo==='acessibilidade'&&<fieldset className="conteudo-ajuste"><legend>Acessibilidade</legend><label className="marcar"><input type="checkbox" checked={Boolean(componente.decorativa)} onChange={e=>mudar({decorativa:e.target.checked})}/> Imagem decorativa</label><label className="campo">Texto alternativo<input value={componente.alt??''} maxLength={300} disabled={Boolean(componente.decorativa)} onChange={e=>mudar({alt:e.target.value})}/></label></fieldset>}
      {campoAtivo==='formato'&&<fieldset className="formatos"><legend>Formato de apresentação</legend><TrilhoVisual grade rotulo="Formatos do elemento" classe="formatos-trilho">{FORMATOS.filter(f=>f.valor!=='bento'||componente.tipo==='grade').map(f=><button key={f.valor} type="button" className={'formato formato--'+f.valor} aria-pressed={(componente.formato??'grade')===f.valor} onClick={()=>mudar({formato:f.valor})}><i aria-hidden="true"><b/><b/><b/></i>{f.rotulo}</button>)}</TrilhoVisual></fieldset>}
      {filhos.length>0&&<><div className="composicao-secao-titulo">Elementos internos <span>{filhos.length}</span></div><TrilhoVisual grade classe="composicao-opcoes" rotulo="Elementos internos">{filhos.map(f=><button type="button" key={f.id} data-conteudo-filho={f.id} aria-label={'Selecionar '+nomeDoComponente(f)} onClick={()=>edicao.localizarNaPrevia?.(edicao.secao?.id??'',f.id)}><MiniaturaDeComponente c={f}/><strong>{f.titulo||ROTULO_COMPONENTE[f.tipo]}</strong><small>{ROTULO_COMPONENTE[f.tipo]}</small></button>)}</TrilhoVisual></>}
      {componente.exemplo&&<p className="dica dica--exemplo">Exemplo: edite o conteúdo para incluí-lo na publicação.</p>}
      {!opcoes.length&&!filhos.length&&<p className="dica">Use os ajustes específicos do elemento ou a aba Aparência.</p>}
      <button type="button" className="composicao-acao" onClick={()=>edicao.abrirAjusteVisual?.(edicao.secao?.id??'',componente.id,'Este elemento')}>Ajustar aparência</button>
      <button type="button" className="composicao-acao composicao-acao--perigo" onClick={remover}>Remover elemento</button>
    </section>
  }
  return (
    <div className="propriedades">
      <div className="propriedades__topo">
        <button type="button" className="voltar" onClick={() => edicao.selecionar(edicao.secao?.id ?? '', '')}>← Seção</button>
        {pai && <button type="button" className="voltar" onClick={() => edicao.selecionar(edicao.secao?.id ?? '', pai.id)}>← {pai.titulo || ROTULO_COMPONENTE[pai.tipo]}</button>}
        <strong>{ROTULO_COMPONENTE[componente.tipo]}</strong>
      </div>
      {componente.tipo==='formulario'&&<PainelAgenda config={componente.agendamento} mudar={agendamento=>mudar({agendamento})}/>}
      {camposDoPainel.map(campo)}
      <PainelDeRecursos key={componente.id} edicao={edicao} componente={componente} aoErrar={aoErrar} />
      {camposDeItens.length > 0 && componente.tipo === 'incorporar' && camposDeItens.map(campo)}
      {camposDeItens.length > 0 && componente.tipo !== 'incorporar' && (
        <details className="detalhes">
          <summary>{componente.formato === 'abas' ? 'Abas e conteúdo' : componente.tipo === 'tabela' ? 'Linhas da tabela' : componente.tipo === 'projeto' ? 'Tecnologias usadas' : 'Adicionar ou remover itens'}</summary>
          {camposDeItens.map(campo)}
        </details>
      )}
      {temImagem && (
        <details className="detalhes">
          <summary>Acessibilidade da imagem</summary>
          <label className="marcar"><input type="checkbox" checked={Boolean(componente.decorativa)} onChange={(evento) => mudar({ decorativa: evento.target.checked })} /> Imagem decorativa (leitores de tela a ignoram)</label>
          <label className="campo">Texto alternativo
            <input value={componente.alt ?? ''} maxLength={300} disabled={Boolean(componente.decorativa)} placeholder="Descreva a imagem em poucas palavras" onChange={(evento) => mudar({ alt: evento.target.value })} />
          </label>
        </details>
      )}
      {todos.length > 0 && componente.exemplo && <p className="dica dica--exemplo">Este elemento ainda é um exemplo e não aparece no site publicado. Escreva ou importe algo para ele entrar.</p>}
      <details className="detalhes">
        <summary>Tamanho e espaço</summary>
        <div className="numericos">
          <label className="campo">Largura (%)
            <input type="number" min={10} max={100} value={estiloAtual?.larguraPercentual ?? ''} placeholder="auto" onChange={(evento) => mudarEstilo({ larguraPercentual: evento.target.value ? Math.max(10, Math.min(100, Number(evento.target.value))) : undefined })} />
          </label>
          <label className="campo">Altura (px)
            <input type="number" min={0} max={900} value={estiloAtual?.altura ?? ''} placeholder="auto" onChange={(evento) => mudarEstilo({ altura: evento.target.value ? Math.max(0, Math.min(900, Number(evento.target.value))) : undefined })} />
          </label>
          <label className="campo">Margem interna (px)
            <input type="number" min={0} max={120} value={estiloAtual?.espacamento ?? ''} placeholder="padrão" onChange={(evento) => mudarEstilo({ espacamento: evento.target.value ? Math.max(0, Math.min(120, Number(evento.target.value))) : undefined })} />
          </label>
          {estiloAtual?.posicaoLivre && (
            <>
              <label className="campo">Deslocar na horizontal (px)
                <input type="number" min={-800} max={800} value={estiloAtual.deslocamentoX ?? 0} onChange={(evento) => mudarEstilo({ deslocamentoX: Math.max(-800, Math.min(800, Number(evento.target.value) || 0)) })} />
              </label>
              <label className="campo">Deslocar na vertical (px)
                <input type="number" min={-800} max={800} value={estiloAtual.deslocamentoY ?? 0} onChange={(evento) => mudarEstilo({ deslocamentoY: Math.max(-800, Math.min(800, Number(evento.target.value) || 0)) })} />
              </label>
            </>
          )}
        </div>
      </details>
      {TIPOS_COM_FORMATO.has(componente.tipo) && (
        <fieldset className="formatos">
          <legend>Formato de apresentação</legend><TrilhoVisual grade rotulo="Formatos do elemento" classe="formatos-trilho">
          {FORMATOS.filter(f => (f.valor !== 'bento' || componente.tipo === 'grade') && (f.valor !== 'quebra-cabeca' || componente.tipo === 'galeria')).map((formato) => (
            <button
              key={formato.valor}
              type="button"
              className={`formato formato--${formato.valor}`}
              aria-pressed={(componente.formato ?? 'grade') === formato.valor}
              onClick={() => mudar({ formato: formato.valor })}
            >
              <i aria-hidden="true"><b /><b /><b /></i>
              {formato.rotulo}
            </button>
          ))}
        </TrilhoVisual></fieldset>
      )}
      {todos.length === 0 && <p className="dica">Este elemento não tem conteúdo. Ajuste o visual na aba Aparência.</p>}
      {TIPOS_QUE_ACEITAM_FILHOS.has(componente.tipo) && (
        <section className="dentro-do-elemento" aria-label={`Dentro de ${nomeDoElemento}`}>
          <h3>Dentro deste elemento</h3>
          {filhos.length === 0 && <p className="dica">Nada dentro ainda.</p>}
          <ol className="elementos">
            {filhos.map((filho) => (
              <li key={filho.id} data-nivel={1}>
                <button type="button" className="nome" onClick={() => edicao.selecionar(edicao.secao?.id ?? '', filho.id)}>
                  <span aria-hidden="true" className="simbolo">{filho.midia && ['imagem','gif','cartao','produto','projeto','marca-animada','fluxo'].includes(filho.tipo) ? <img className="editor-elemento-thumb" src={filho.midia} alt="" loading="lazy"/> : SIMBOLO_COMPONENTE[filho.tipo]}</span><span className="editor-elemento-nome">{nomeDoComponente(filho)}</span>
                </button>
              </li>
            ))}
          </ol>
          {caminho.length < LIMITE_DE_NIVEIS_DE_ELEMENTOS && filhos.length < LIMITE_DE_FILHOS_POR_ELEMENTO
            ? <button type="button" aria-expanded={adicionandoDentro} aria-label={`Adicionar elemento dentro de ${nomeDoElemento}`} onClick={() => definirAdicionandoDentro(!adicionandoDentro)}>+ Elemento dentro deste</button>
            : <p className="dica">Este elemento já está no último nível: não cabe mais nada dentro dele.</p>}
          {adicionandoDentro && (
            <Biblioteca
              dentroDe={nomeDoElemento}
              aoEscolher={(tipo) => colocarDentroDe(edicao, componente, criarComponente(tipo))}
              aoEscolherSecao={() => {}}
              aoAdicionarWhatsapp={(whatsapp) => colocarDentroDe(edicao, componente, { ...criarComponente('whatsapp'), whatsapp, exemplo: false, titulo: 'WhatsApp' })}
            />
          )}
        </section>
      )}
    </div>
  )
}

export function ConteudoGlobal({edicao,regiao,aoSelecionar,aoErrar}:{edicao:Edicao;regiao:'cabecalho'|'rodape'|null;aoSelecionar:(r:'cabecalho'|'rodape'|null)=>void;aoErrar:(s:string)=>void}){
 const {site}=edicao
 const rodape=(campo:'esquerda'|'direita'|'lema'|'complemento'|'aviso',valor:string)=>edicao.atualizarSite(s=>({...s,rodape:{esquerda:'',direita:'',...s.rodape,[campo]:valor}}))
 const loja=estruturaDoSite(site.aparencia,site.paginas.flatMap(p=>p.secoes))==='loja-de-cardapio'
 return <section className="editor-composicao" aria-label="Conteúdo global do site">
 <header className="composicao-cabecalho"><span className="composicao-marca" aria-hidden="true">▤</span><div><h4>Partes do site</h4><p>Conteúdo compartilhado entre as páginas.</p></div></header>
 <TrilhoVisual grade classe="composicao-opcoes" rotulo="Regiões do site">{(['cabecalho','rodape'] as const).map(r=><button key={r} type="button" aria-label={r==='cabecalho'?'Editar cabeçalho':'Editar rodapé'} aria-pressed={regiao===r} onClick={()=>aoSelecionar(regiao===r?null:r)}><span aria-hidden="true" className="composicao-miniatura">{r==='cabecalho'?'▔':'▁'}</span><strong>{r==='cabecalho'?'Cabeçalho':'Rodapé'}</strong><small>{r==='cabecalho'?'Marca, menu e botão':'Textos e assinatura'}</small></button>)}</TrilhoVisual>
 {regiao==='cabecalho'&&<fieldset className="conteudo-ajuste"><legend>Cabeçalho</legend>
 <CampoDeImagem perfil="logotipo" rotulo="Logotipo ou foto" valor={site.logo??''} aoMudar={logo=>edicao.atualizarSite(s=>({...s,logo}))} aoErrar={aoErrar}/>
 <label className="campo">Nome do site<input maxLength={120} value={site.nome} onChange={e=>edicao.atualizarSite(s=>({...s,nome:e.target.value}))}/></label>
 <label className="campo">Legenda da marca<input maxLength={80} value={site.legenda??''} onChange={e=>edicao.atualizarSite(s=>({...s,legenda:e.target.value}))}/></label>
 <label className="campo">Texto do botão<input maxLength={60} value={site.chamada?.texto??''} onChange={e=>edicao.atualizarSite(s=>({...s,chamada:e.target.value?{texto:e.target.value,link:s.chamada?.link??''}:undefined}))}/></label>
 <label className="campo">Link do botão<input type="url" maxLength={2048} disabled={!site.chamada} value={site.chamada?.link??''} onChange={e=>edicao.atualizarSite(s=>s.chamada?{...s,chamada:{...s.chamada,link:e.target.value}}:s)}/></label>
 <div className="composicao-secao-titulo">Menu desta página</div>
 {edicao.pagina?.secoes.map(s=><label key={s.id} className="marcar"><input type="checkbox" checked={s.visivel&&s.noMenu!==false} disabled={!s.visivel} onChange={e=>edicao.atualizarSecao(s.id,a=>({...a,noMenu:e.target.checked?undefined:false}))}/>{s.titulo||'Seção'}</label>)}
 <button type="button" onClick={()=>edicao.abrirAjusteVisual?.('','','Cabeçalho')}>Aparência do cabeçalho</button></fieldset>}
 {regiao==='rodape'&&<fieldset className="conteudo-ajuste"><legend>Rodapé</legend>
 <label className="campo">Texto esquerdo<input maxLength={80} value={site.rodape?.esquerda??''} onChange={e=>rodape('esquerda',e.target.value)}/></label>
 <label className="campo">Texto direito<input maxLength={80} value={site.rodape?.direita??''} onChange={e=>rodape('direita',e.target.value)}/></label>
 {loja&&<><label className="campo">Frase abaixo da marca<input maxLength={120} value={site.rodape?.lema??''} onChange={e=>rodape('lema',e.target.value)}/></label><label className="campo">Complemento da assinatura<input maxLength={40} value={complementoEAvisoDoRodape(site).complemento} onChange={e=>rodape('complemento',e.target.value)}/></label><label className="campo">Aviso final<input maxLength={80} value={complementoEAvisoDoRodape(site).aviso} onChange={e=>rodape('aviso',e.target.value)}/></label></>}
 <button type="button" onClick={()=>edicao.abrirAjusteVisual?.('','','Rodapé')}>Aparência do rodapé</button></fieldset>}
 </section>
}

export function ConteudoDaSecao({edicao}:{edicao:Edicao}){
 const s=edicao.secao
 if(!s)return null
 const acabamento=estiloDaSecaoComAcabamento(s)
 const chamada=s.chamadaDeRolagem??(s.id==='acai-da-thais-inicio'?{texto:'Deslize para escolher',link:'#cardapio'}:undefined)
 const alterarAcabamento=(parcial:Partial<EstiloDoSite>)=>edicao.atualizarSecao(s.id,a=>({...a,estilo:{...a.estilo,...parcial}}))
 return <section className="editor-composicao" aria-label="Conteúdo da seção selecionada" data-conteudo-sid={s.id}><header className="composicao-cabecalho"><span className="composicao-marca" aria-hidden="true">▤</span><div><h4>{s.titulo||'Seção'}</h4><p>{s.componentes.length} elementos · escolha o que editar</p></div></header>
 <details className="conteudo-ajuste"><summary>Identificação e navegação da seção</summary>
 <label className="campo">Nome da seção<input maxLength={80} value={s.titulo} onChange={e=>edicao.atualizarSecao(s.id,a=>({...a,titulo:e.target.value}))}/></label>
 <label className="campo">Texto acima da seção<input maxLength={80} value={s.sobretitulo??(s.id==='acai-da-thais-inicio'?edicao.site.nome:'')} onChange={e=>edicao.atualizarSecao(s.id,a=>({...a,sobretitulo:e.target.value}))}/></label>
 <label className="campo">Nome no menu<input maxLength={40} value={s.rotuloDoMenu??''} placeholder={s.titulo} onChange={e=>edicao.atualizarSecao(s.id,a=>({...a,rotuloDoMenu:e.target.value||undefined}))}/></label>
 <label className="marcar"><input type="checkbox" checked={s.visivel} onChange={e=>edicao.atualizarSecao(s.id,a=>({...a,visivel:e.target.checked}))}/> Mostrar seção no site</label>
 <label className="marcar"><input type="checkbox" checked={s.noMenu!==false} onChange={e=>edicao.atualizarSecao(s.id,a=>({...a,noMenu:e.target.checked?undefined:false}))}/> Mostrar no cabeçalho</label>
 <label className="marcar"><input type="checkbox" checked={s.noRodape!==false} onChange={e=>edicao.atualizarSecao(s.id,a=>({...a,noRodape:e.target.checked?undefined:false}))}/> Mostrar no rodapé</label>
 <label className="campo">Texto do link de rolagem<input maxLength={80} value={chamada?.texto??''} onChange={e=>edicao.atualizarSecao(s.id,a=>({...a,chamadaDeRolagem:{texto:e.target.value,link:e.target.value?(a.chamadaDeRolagem?.link??chamada?.link??''):''}}))}/></label>
 <label className="campo">Destino do link de rolagem<select aria-label="Destino do link de rolagem" disabled={!chamada?.texto} value={chamada?.link??''} onChange={e=>edicao.atualizarSecao(s.id,a=>({...a,chamadaDeRolagem:{texto:a.chamadaDeRolagem?.texto??chamada?.texto??'',link:e.target.value}}))}><option value="">Escolher seção</option>{edicao.pagina?.secoes.filter(a=>a.id!==s.id).map(a=><option key={a.id} value={'#'+a.id}>{a.titulo||'Seção'}</option>)}</select></label>
 </details>
 <details className="conteudo-ajuste"><summary>Textos do acabamento visual</summary>
 <label className="campo">Faixa inferior<input maxLength={80} value={acabamento?.barraInferior??''} onChange={e=>alterarAcabamento({barraInferior:e.target.value})}/></label>
 <label className="campo">Rótulo numerado<input maxLength={40} value={acabamento?.rotuloNumerado??''} onChange={e=>alterarAcabamento({rotuloNumerado:e.target.value})}/></label>
 {acabamento?.apresentacao==='abertura-com-marca'&&<label className="campo">Rótulo superior<input maxLength={60} value={acabamento.rotuloSuperior??''} onChange={e=>alterarAcabamento({rotuloSuperior:e.target.value})}/></label>}
 {acabamento?.apresentacao==='fechamento-em-faixa'&&<><label className="campo">Crédito à esquerda<input maxLength={60} value={acabamento.faixaEsquerda??''} onChange={e=>alterarAcabamento({faixaEsquerda:e.target.value})}/></label><label className="campo">Crédito à direita<input maxLength={60} value={acabamento.faixaDireita??''} onChange={e=>alterarAcabamento({faixaDireita:e.target.value})}/></label></>}
 </details>
 <button type="button" className="composicao-acao" onClick={()=>edicao.abrirAjusteVisual?.(s.id,'','Esta seção')}>Ajustar aparência da seção</button>
 <TrilhoVisual grade classe="composicao-opcoes" rotulo="Elementos da seção">{s.componentes.map(c=><button type="button" key={c.id} data-conteudo-filho={c.id} aria-label={'Selecionar '+nomeDoComponente(c)} onClick={()=>edicao.localizarNaPrevia?.(s.id,c.id)}><MiniaturaDeComponente c={c}/><strong>{c.titulo||ROTULO_COMPONENTE[c.tipo]}</strong><small>{ROTULO_COMPONENTE[c.tipo]}</small></button>)}</TrilhoVisual>
 </section>
}

// ---------- Biblioteca: elementos agrupados por categoria ----------

function Biblioteca({ aoEscolher, aoEscolherSecao, aoAdicionarWhatsapp, dentroDe, modoInicial = 'elementos' }: {
  modoInicial?: 'elementos' | 'secoes'
  // Nome do elemento que vai receber o novo (cartão, colunas...); sem ele o novo elemento vai para a seção.
  dentroDe?: string
  aoEscolher: (tipo: TipoDeComponente) => void
  aoEscolherSecao: (pronta: SecaoPronta) => void
  aoAdicionarWhatsapp: (config: ConfigDoWhatsapp) => void
}) {
  // O WhatsApp só é criado depois que o número for informado e validado.
  const [configurandoWhatsapp, definirConfigurandoWhatsapp] = useState(false)
  const [modoEscolhido, definirModo] = useState<'elementos' | 'secoes'>(modoInicial)
  const modo = dentroDe ? 'elementos' : modoEscolhido
  const [categoria, definirCategoria] = useState(CATEGORIAS_DE_COMPONENTES[0].rotulo)
  const [busca, definirBusca] = useState('')
  const [grupoDeSecoes, definirGrupoDeSecoes] = useState('Todas')
  const termo = busca.trim().toLowerCase()
  const atual = CATEGORIAS_DE_COMPONENTES.find((item) => item.rotulo === categoria) ?? CATEGORIAS_DE_COMPONENTES[0]
  const todosOsTipos = CATEGORIAS_DE_COMPONENTES.flatMap((item) => item.tipos)
  const tipos = termo ? todosOsTipos.filter((tipo) => ROTULO_COMPONENTE[tipo].toLowerCase().includes(termo)) : atual.tipos
  if (configurandoWhatsapp) return <FormularioNovoWhatsapp aoAdicionar={aoAdicionarWhatsapp} aoCancelar={() => definirConfigurandoWhatsapp(false)} />
  const gruposDeSecoes: Record<string,string[]> = {
    Abertura: ["hero","abertura-de-portfolio","abertura-com-marca","abertura-de-loja","fechamento-em-faixa"],
    Profissional: ["grade-de-competencias","lista-de-projetos","trajetoria-profissional","contato-de-portfolio"],
    Comercial: ["vitrine-de-paineis","cardapio-com-pedido","precos","titulo-e-lista-numerada","contato"],
    Informações: ["destaques","depoimentos","equipe","faq","galeria","numeros"],
    Avançados: ["bento-studio","demonstracao","comparativo","estudo-de-caso","galeria-editorial","captacao","painel-dados"]
  }
  const prontas = SECOES_PRONTAS.filter(item => termo ? `${item.rotulo} ${item.descricao}`.toLowerCase().includes(termo) : grupoDeSecoes === "Todas" || gruposDeSecoes[grupoDeSecoes].includes(item.chave))
  return (
    <div className="biblioteca" role="group" aria-label="Biblioteca de elementos">
      {dentroDe
        ? <p className="dica">Escolha o elemento que vai dentro de “{dentroDe}”.</p>
        : (
          <div className="alternar" role="group" aria-label="O que adicionar">
            <button type="button" aria-pressed={modo === 'elementos'} onClick={() => definirModo('elementos')}>Elementos</button>
            <button type="button" aria-pressed={modo === 'secoes'} onClick={() => definirModo('secoes')}>Seções prontas</button>
          </div>
        )}
      <input type="search" aria-label="Buscar na biblioteca" placeholder="Buscar (ex.: depoimento, preço, mapa)" value={busca} onChange={(evento) => definirBusca(evento.target.value)} />
      {modo === 'elementos' ? (
        <>
          {!termo && (
            <TrilhoVisual classe="biblioteca__categorias" rotulo="Categorias da biblioteca">
              {CATEGORIAS_DE_COMPONENTES.map((item) => (
                <button key={item.rotulo} type="button" aria-pressed={item.rotulo === atual.rotulo} onClick={() => definirCategoria(item.rotulo)}>{item.rotulo}</button>
              ))}
            </TrilhoVisual>
          )}
          <TrilhoVisual grade classe="biblioteca__elementos" rotulo="Elementos da biblioteca">
            {tipos.map((tipo) => (
              <button key={tipo} type="button" onClick={() => (tipo === 'whatsapp' ? definirConfigurandoWhatsapp(true) : aoEscolher(tipo))}>
                <span aria-hidden="true">{SIMBOLO_COMPONENTE[tipo]}</span>{ROTULO_COMPONENTE[tipo]}
              </button>
            ))}
            {tipos.length === 0 && <p className="dica">Nenhum elemento com esse nome.</p>}
          </TrilhoVisual>
        </>
      ) : (
        <>
        {!termo && <TrilhoVisual classe="biblioteca__categorias" rotulo="Tipos de seção">{["Todas", ...Object.keys(gruposDeSecoes)].map(grupo => <button type="button" key={grupo} aria-pressed={grupoDeSecoes === grupo} onClick={() => definirGrupoDeSecoes(grupo)}>{grupo}</button>)}</TrilhoVisual>}
        <TrilhoVisual grade lista classe="biblioteca__secoes" rotulo="Modelos de seção">
          {prontas.map((item) => (
            <li key={item.chave}>
              <button type="button" onClick={() => aoEscolherSecao(item)}>
                <span className="editor-mini-secao" data-forma={item.chave} aria-hidden="true"><i/><i/><i/></span>
                <strong>{item.rotulo}</strong>
                <small>{item.descricao}</small>
              </button>
            </li>
          ))}
          {prontas.length === 0 && <li className="dica">Nenhuma seção com esse nome.</li>}
        </TrilhoVisual>
        </>
      )}
    </div>
  )
}

// ---------- Painel principal ----------

export default function PainelDeConteudo({ edicao, aoErrar, somenteModelos=false }: { edicao: Edicao; aoErrar: (mensagem: string) => void; somenteModelos?: boolean }) {
  const { site, pagina, secao, componente } = edicao
  const segmentos = MODELOS_DE_SITE[site.tipo].segmentos
  const segmentoConhecido = segmentos.some((item) => item.valor === site.segmento)
  const [personalizado, definirPersonalizado] = useState(Boolean(site.segmento) && !segmentoConhecido)
  const [bibliotecaAberta, definirBibliotecaAberta] = useState(false)
  const [modoBiblioteca, definirModoBiblioteca] = useState<'elementos' | 'secoes'>('elementos')
  // Quando preenchido, o próximo elemento escolhido na biblioteca entra DENTRO deste (cartão, container, colunas, grade).
  const [recipienteDoNovo, definirRecipienteDoNovo] = useState<string | null>(null)
  const arrastando = useRef<{ lista: 'secoes' | 'componentes' | 'paginas'; indice: number } | null>(null)
  const secoes = pagina?.secoes ?? []
  // Tipo de negócio que abriu as ideias de layout (hoje: barbearia); vazio = lista de tipos.
  const [ideiasDe, definirIdeiasDe] = useState('')

  function usarIdeia(ideia: IdeiaDeLayout, escolhidas: string[]) {
    aplicarModelo('servicos', '', 'barbearia', criarSiteDaIdeia('servicos', 'barbearia', site.nome, ideia, escolhidas))
    definirIdeiasDe('')
  }

  function aplicarModelo(tipo: TipoDeSite, estilo = '', segmento = '', pronto?: WebsiteDocument) {
    const modelo = pronto ?? criarSite(tipo, segmento, site.nome, estilo)
    edicao.atualizarSite((atual) => ({
      ...atual,
      tipo,
      segmento: modelo.segmento,
      aparencia: modelo.aparencia,
      paginas: [{ ...modelo.paginas[0], id: atual.paginas[0]?.id ?? modelo.paginas[0].id }],
    }))
    definirPersonalizado(false)
    edicao.selecionar('', '')
  }

  // ----- tipo e segmento: a troca só aplica sugestões visuais e nunca apaga conteúdo sem confirmar -----
  function escolherTipo(evento: ChangeEvent<HTMLSelectElement>) {
    const tipo = evento.target.value as TipoDeSite
    if (!TIPOS_DE_SITE.includes(tipo) || tipo === site.tipo) return
    const temConteudo = site.paginas.some((item) => item.secoes.some((itemSecao) => itemSecao.componentes.length > 0))
    if (temConteudo && !window.confirm('Seu conteúdo será mantido. Aplicar apenas as sugestões de aparência deste tipo?')) {
      evento.target.value = site.tipo
      return
    }
    const modelo = criarSite(tipo, '', site.nome)
    edicao.atualizarSite((atual) => ({
      ...atual,
      tipo,
      segmento: modelo.segmento,
      aparencia: aparenciaInicial(tipo, modelo.segmento),
      paginas: temConteudo ? atual.paginas : modelo.paginas.map((item) => ({ ...item, id: atual.paginas[0]?.id ?? item.id })),
    }))
    definirPersonalizado(false)
    if (!temConteudo) edicao.selecionar(modelo.paginas[0]?.secoes[0]?.id ?? '', '')
  }

  function escolherSegmento(evento: ChangeEvent<HTMLSelectElement>) {
    const valor = evento.target.value
    if (valor === PERSONALIZADO) {
      definirPersonalizado(true)
      edicao.atualizarSite((atual) => ({ ...atual, segmento: '' }))
      return
    }
    definirPersonalizado(false)
    if (site.segmento && site.segmento !== valor && secoes.length > 0
      && !window.confirm('Manter seções e conteúdos, atualizando apenas as sugestões de aparência do segmento?')) {
      evento.target.value = site.segmento
      return
    }
    const sugerida = aparenciaInicial(site.tipo, valor)
    // Textos de exemplo que a pessoa ainda não editou podem acompanhar o novo segmento; o que ela escreveu fica.
    const trocarExemplos = contarExemplos(site) > 0
      && window.confirm('Atualizar os textos de exemplo para este segmento? Só os que você ainda não editou são trocados.')
    edicao.atualizarSite((base) => {
      const atual = trocarExemplos ? atualizarExemplosDoSegmento(base, valor) : base
      return {
      ...atual,
      segmento: valor,
      aparencia: {
        ...atual.aparencia,
        corDeFundo: sugerida.corDeFundo,
        corDoTexto: sugerida.corDoTexto,
        corDosTitulos: sugerida.corDosTitulos,
        corDeDestaque: sugerida.corDeDestaque,
        corDoBotao: sugerida.corDoBotao,
        corDoLink: sugerida.corDoLink,
        corDaBorda: sugerida.corDaBorda,
        corDoCard: sugerida.corDoCard,
        inicioDoDegrade: sugerida.inicioDoDegrade,
        fimDoDegrade: sugerida.fimDoDegrade,
        composicao: sugerida.composicao,
        fonteDosTitulos: sugerida.fonteDosTitulos,
      },
      }
    })
  }

  // ----- páginas -----
  function adicionarPagina() {
    const numero = site.paginas.length + 1
    // Nome sugerido que ainda não existe no menu: melhor que "Página 2" para quem só quer seguir em frente.
    const usados = new Set(site.paginas.map((item) => item.titulo.trim().toLowerCase()))
    const sugestao = ['Sobre', 'Serviços', 'Contato', 'Galeria', 'Preços', 'Novidades', 'Equipe'].find((nome) => !usados.has(nome.toLowerCase()))
    const nova: PaginaDoSite = { id: idNovo('pagina'), titulo: sugestao ?? `Página ${numero}`, slug: `pagina-${numero}-${Math.random().toString(36).slice(2, 5)}`, secoes: [] }
    edicao.atualizarSite((atual) => ({ ...atual, paginas: [...atual.paginas, nova] }))
    edicao.definirPaginaId(nova.id)
    edicao.selecionar('', '')
  }

  function duplicarPagina() {
    if (!pagina) return
    const copia: PaginaDoSite = {
      ...structuredClone(pagina),
      id: idNovo('pagina'),
      titulo: `${pagina.titulo} (cópia)`,
      slug: `${pagina.slug.replace(/^\//, 'inicio')}-copia-${Math.random().toString(36).slice(2, 5)}`,
      inicial: false,
      secoes: pagina.secoes.map(copiaComIdsNovos).map((item, indice) => ({ ...item, titulo: pagina.secoes[indice].titulo })),
    }
    edicao.atualizarSite((atual) => ({ ...atual, paginas: [...atual.paginas, copia] }))
    edicao.definirPaginaId(copia.id)
  }

  function excluirPagina() {
    if (!pagina || site.paginas.length < 2) return
    if (!window.confirm(`Excluir a página "${pagina.titulo}" e tudo o que ela contém?`)) return
    const restantes = site.paginas.filter((item) => item.id !== pagina.id)
    edicao.atualizarSite((atual) => ({ ...atual, paginas: restantes }))
    edicao.definirPaginaId(restantes[0].id)
    edicao.selecionar('', '')
  }

  function mudarPagina(parcial: Partial<PaginaDoSite>) {
    if (!pagina) return
    edicao.atualizarSite((atual) => ({
      ...atual,
      paginas: atual.paginas.map((item) => {
        if (item.id === pagina.id) return { ...item, ...parcial }
        return parcial.inicial ? { ...item, inicial: false } : item
      }),
    }))
  }

  // ----- seções e elementos -----
  function adicionarSecao() {
    const nova: SecaoDoSite = { id: idNovo('secao'), titulo: 'Nova seção', visivel: true, componentes: [] }
    edicao.atualizarPagina((atual) => ({ ...atual, secoes: [...atual.secoes, nova] }))
    edicao.selecionar(nova.id, '')
  }

  function excluirSecao(alvo: SecaoDoSite) {
    if (!window.confirm(`Excluir a seção "${alvo.titulo}" e os elementos que ela contém?`)) return
    edicao.atualizarPagina((atual) => ({ ...atual, secoes: atual.secoes.filter((item) => item.id !== alvo.id) }))
    if (secao?.id === alvo.id) edicao.selecionar('', '')
  }

  function adicionarElemento(tipo: TipoDeComponente, extra: Partial<ComponenteDoSite> = {}) {
    const novo = { ...criarComponente(tipo), ...extra }
    const recipiente = secao && recipienteDoNovo ? buscarComponente(secao.componentes, recipienteDoNovo) : undefined
    if (secao && recipiente) {
      colocarDentroDe(edicao, recipiente, novo)
    } else if (secao) {
      edicao.atualizarSecao(secao.id, (atual) => ({ ...atual, componentes: [...atual.componentes, novo] }))
      edicao.selecionar(secao.id, novo.id)
    } else {
      const nova: SecaoDoSite = { id: idNovo('secao'), titulo: 'Nova seção', visivel: true, componentes: [novo] }
      edicao.atualizarPagina((atual) => ({ ...atual, secoes: [...atual.secoes, nova] }))
      edicao.selecionar(nova.id, novo.id)
    }
    definirBibliotecaAberta(false)
    definirRecipienteDoNovo(null)
  }

  function adicionarSecaoPronta(pronta: SecaoPronta) {
    const nova = montarSecaoPronta(pronta)
    edicao.atualizarPagina((atual) => ({ ...atual, secoes: [...atual.secoes, nova] }))
    edicao.selecionar(nova.id, '')
    definirBibliotecaAberta(false)
  }

  function excluirElemento(alvo: ComponenteDoSite) {
    if (!secao) return
    edicao.atualizarSecao(secao.id, (atual) => ({ ...atual, componentes: removerComponenteDaArvore(atual.componentes, alvo.id) }))
    if (componente?.id === alvo.id) edicao.selecionar(secao.id, '')
  }

  function duplicarElemento(alvo: ComponenteDoSite) {
    if (!secao) return
    // A cópia (e tudo o que há dentro dela) recebe ids novos e fica logo depois do original, no mesmo pai.
    const copia: ComponenteDoSite = { ...copiaDoComponenteComIdsNovos(alvo), titulo: alvo.titulo ? `${alvo.titulo} (cópia)` : '' }
    edicao.atualizarSecao(secao.id, (atual) => {
      const lugar = localizarComponente(atual.componentes, alvo.id)
      if (!lugar) return atual
      return { ...atual, componentes: inserirComponenteNaArvore(atual.componentes, lugar.paiId, lugar.indice + 1, copia) }
    })
    edicao.selecionar(secao.id, copia.id)
  }

  const arrastavel = (lista: 'secoes' | 'componentes', indice: number, aoSoltar: (de: number, para: number) => void) => ({
    draggable: true,
    onDragStart: () => { arrastando.current = { lista, indice } },
    onDragOver: (evento: React.DragEvent) => { if (arrastando.current?.lista === lista) evento.preventDefault() },
    onDrop: (evento: React.DragEvent) => {
      evento.preventDefault()
      const origem = arrastando.current
      arrastando.current = null
      if (origem?.lista === lista) aoSoltar(origem.indice, indice)
    },
  })

  // Uma linha por elemento, em ordem; os que estão dentro de outro vêm logo abaixo dele, recuados (data-nivel).
  // Os botões usam o nome do elemento para ficarem claros para quem usa leitor de tela.
  function linhasDosElementos(item: SecaoDoSite, lista: ComponenteDoSite[], nivel: number, paiId: string | null, nomeDoPai: string): ReactNode[] {
    return lista.flatMap((filho, posicao) => {
      const nome = filho.titulo || ROTULO_COMPONENTE[filho.tipo]
      const acima = posicao > 0 ? lista[posicao - 1] : undefined
      const filhosDele = filho.filhos ?? []
      const mover = (destinoPai: string | null, indice: number) =>
        edicao.atualizarSecao(item.id, (atual) => ({ ...atual, componentes: moverComponenteNaArvore(atual.componentes, filho.id, destinoPai, indice) }))
      const tirarDeDentro = () => {
        const lugarDoPai = paiId ? localizarComponente(item.componentes, paiId) : undefined
        if (lugarDoPai) mover(lugarDoPai.paiId, lugarDoPai.indice + 1)
      }
      const linha = (
        <li key={filho.id} data-cid-editor={filho.id} data-nivel={nivel} {...(nivel === 1 ? arrastavel('componentes', posicao, reordenarElementos) : {})}>
          {nivel === 1 && <span className="alca" aria-hidden="true">⠿</span>}
          <button type="button" className="nome" onClick={() => (edicao.localizarNaPrevia??edicao.selecionar)(item.id, filho.id)}>
            <span aria-hidden="true" className="simbolo">{filho.midia && ['imagem','gif','cartao','produto','projeto','marca-animada','fluxo'].includes(filho.tipo) ? <img className="editor-elemento-thumb" src={filho.midia} alt="" loading="lazy"/> : SIMBOLO_COMPONENTE[filho.tipo]}</span><span className="editor-elemento-nome">{nomeDoComponente(filho)}</span>
          </button>
          <span className="acoes-linha">
            <BotaoIcone rotulo={`Mover elemento para cima: ${nome}`} simbolo="↑" aoClicar={() => mover(paiId, posicao - 1)} desabilitado={posicao === 0} />
            <BotaoIcone rotulo={`Mover elemento para baixo: ${nome}`} simbolo="↓" aoClicar={() => mover(paiId, posicao + 1)} desabilitado={posicao === lista.length - 1} />
            {acima && TIPOS_QUE_ACEITAM_FILHOS.has(acima.tipo) && (
              <BotaoIcone rotulo={`Colocar ${nome} dentro de ${acima.titulo || ROTULO_COMPONENTE[acima.tipo]}`} simbolo="→" aoClicar={() => mover(acima.id, acima.filhos?.length ?? 0)} desabilitado={!podeColocarDentro(item.componentes, filho.id, acima.id)} />
            )}
            {paiId && <BotaoIcone rotulo={`Tirar ${nome} de dentro de ${nomeDoPai}`} simbolo="←" aoClicar={tirarDeDentro} />}
            <BotaoIcone rotulo={`Duplicar ${nome}`} simbolo="⧉" aoClicar={() => duplicarElemento(filho)} />
            <BotaoIcone rotulo={`Excluir ${nome}`} simbolo="×" aoClicar={() => excluirElemento(filho)} />
          </span>
        </li>
      )
      const aceitaMais = TIPOS_QUE_ACEITAM_FILHOS.has(filho.tipo) && nivel < LIMITE_DE_NIVEIS_DE_ELEMENTOS && filhosDele.length < LIMITE_DE_FILHOS_POR_ELEMENTO
      const acrescentar = aceitaMais ? [(
        <li key={`${filho.id}-novo`} data-nivel={nivel + 1} className="elemento-novo-dentro">
          <button type="button" aria-label={`Adicionar elemento dentro de ${nome}`} onClick={() => { definirModoBiblioteca('elementos'); definirRecipienteDoNovo(filho.id); definirBibliotecaAberta(true) }}>+ Elemento dentro deste</button>
        </li>
      )] : []
      return [linha, ...linhasDosElementos(item, filhosDele, nivel + 1, filho.id, nome), ...acrescentar]
    })
  }

  const indiceDaPagina = site.paginas.findIndex((item) => item.id === pagina?.id)
  const reordenarPaginas = (de: number, para: number) =>
    edicao.atualizarSite((atual) => ({ ...atual, paginas: mover(atual.paginas, de, para) }))
  const reordenarSecoes = (de: number, para: number) =>
    edicao.atualizarPagina((atual) => ({ ...atual, secoes: mover(atual.secoes, de, para) }))
  const reordenarElementos = (de: number, para: number) => {
    if (secao) edicao.atualizarSecao(secao.id, (atual) => ({ ...atual, componentes: mover(atual.componentes, de, para) }))
  }

  // O bloco "Site" (logotipo, WhatsApp, tipo e segmento) fica sempre à mão, com ou sem elemento selecionado.
  const mudarRodape = (parcial: { lema?: string; complemento?: string; aviso?: string }) =>
    edicao.atualizarSite((atual) => ({ ...atual, rodape: { esquerda: atual.rodape?.esquerda ?? '', direita: atual.rodape?.direita ?? '', ...atual.rodape, ...parcial } }))
  // Grava o campo (mesmo vazio): é assim que a pessoa desliga o acabamento que um site antigo trazia pelo identificador.
  const mudarAcabamento = (alvo: SecaoDoSite, parcial: Partial<EstiloDoSite>) =>
    edicao.atualizarSecao(alvo.id, (atual) => ({ ...atual, estilo: { ...atual.estilo, ...parcial } }))
  const blocoDoSite = (aberto: boolean) => (
    <details className="detalhes detalhes--site" open={aberto}>
      <summary>Configurações do site <small>Marca · menu · contato</small></summary>
      <section className="bloco" aria-label="Identificação do site">
          <details className="grupo-do-site detalhes"><summary>Marca</summary>
          <CampoDeImagem perfil="logotipo" rotulo="Logotipo ou foto" valor={site.logo ?? ''} aoMudar={(valor) => edicao.atualizarSite((atual) => ({ ...atual, logo: valor }))} aoErrar={aoErrar} />
          <CampoDeImagem perfil="icone" rotulo="Ícone da aba do navegador (opcional)" valor={site.icone ?? ''} aoMudar={(valor) => edicao.atualizarSite((atual) => ({ ...atual, icone: valor }))} aoErrar={aoErrar} />
          <label className="campo">Legenda ao lado do nome (opcional)
            <input maxLength={80} placeholder="Ex.: Engenharia de software" value={site.legenda ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, legenda: evento.target.value || undefined }))} />
          </label>
          <label className="campo">Nome do site<input maxLength={120} value={site.nome} onChange={e => edicao.atualizarSite(atual => ({...atual, nome:e.target.value}))}/></label>
          </details>
          <details className="grupo-do-site detalhes"><summary>Cabeçalho e rodapé</summary>
          <div className="duas-colunas">
            <label className="campo">Botão do cabeçalho
              <input maxLength={60} placeholder="Ex.: Fale conosco" value={site.chamada?.texto ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, chamada: evento.target.value ? { texto: evento.target.value, link: atual.chamada?.link ?? '' } : undefined }))} />
            </label>
            <label className="campo">Link do botão
              <input type="url" disabled={!site.chamada} maxLength={2048} placeholder={site.chamada ? 'https://...' : 'Escreva o texto primeiro'} value={site.chamada?.link ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => atual.chamada ? { ...atual, chamada: { ...atual.chamada, link: evento.target.value } } : atual)} />
            </label>
          </div>
          <p className="dica">O botão só aparece com texto e link válido (https, mailto, tel ou #seção).</p>
          <div className="duas-colunas">
            <label className="campo">Rodapé, à esquerda
              <input maxLength={80} value={site.rodape?.esquerda ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, rodape: { ...atual.rodape, esquerda: evento.target.value, direita: atual.rodape?.direita ?? '' } }))} />
            </label>
            <label className="campo">Rodapé, à direita
              <input maxLength={80} value={site.rodape?.direita ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, rodape: { ...atual.rodape, esquerda: atual.rodape?.esquerda ?? '', direita: evento.target.value } }))} />
            </label>
          </div>
          {estruturaDoSite(site.aparencia, site.paginas.flatMap((pagina) => pagina.secoes)) === 'loja-de-cardapio' && (
            <>
              <label className="campo">Rodapé da loja: frase abaixo da marca
                <input maxLength={120} placeholder="Em branco: repete o texto da abertura" value={site.rodape?.lema ?? ''} onChange={(evento) => mudarRodape({ lema: evento.target.value || undefined })} />
              </label>
              <div className="duas-colunas">
                <label className="campo">Depois do © e do nome
                  <input maxLength={40} placeholder="Ex.:  · Demonstração" value={complementoEAvisoDoRodape(site).complemento} onChange={(evento) => mudarRodape({ complemento: evento.target.value })} />
                </label>
                <label className="campo">Aviso final
                  <input maxLength={80} placeholder="Ex.: Valores ilustrativos." value={complementoEAvisoDoRodape(site).aviso} onChange={(evento) => mudarRodape({ aviso: evento.target.value })} />
                </label>
              </div>
            </>
          )}
          </details>
          <details className="grupo-do-site detalhes"><summary>Contato</summary>
          <label className="campo campo--icone">WhatsApp (com DDD)
            <span className="campo__entrada"><span aria-hidden="true" className="campo__icone">✆</span>
              <input type="tel" inputMode="tel" placeholder="(51) 99999-0000" maxLength={30} value={site.whatsapp ?? ''} onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, whatsapp: evento.target.value }))} />
            </span>
          </label>
          <p className="dica">Vira um botão fixo “Falar no WhatsApp” no site.</p>
          </details>
          <details className="grupo-do-site detalhes"><summary>Tipo e segmento</summary>
          <div className="duas-colunas">
            <label className="campo">Tipo
              <select value={site.tipo} onChange={escolherTipo}>
                {TIPOS_DE_SITE.map((tipo) => <option key={tipo} value={tipo}>{MODELOS_DE_SITE[tipo].rotulo}</option>)}
              </select>
            </label>
            <label className="campo">Segmento
              <select value={personalizado ? PERSONALIZADO : site.segmento} onChange={escolherSegmento} disabled={site.tipo === 'branco'}>
                {site.tipo === 'branco' && <option value="">Sem segmento</option>}
                {segmentos.map((item) => <option key={item.valor} value={item.valor}>{item.rotulo}</option>)}
                {site.tipo !== 'branco' && <option value={PERSONALIZADO}>Outro (personalizado)…</option>}
              </select>
            </label>
          </div>
          {site.tipo !== 'branco' && (
            <label className="campo">Estilo visual
              <select
                value=""
                onChange={(evento) => {
                  const escolhido = estilosDoTipo(site.tipo).find((item) => item.chave === evento.target.value)
                  evento.target.value = ''
                  if (!escolhido) return
                  if (!window.confirm('Trocar o estilo muda cores, fontes e variações do visual. Seu conteúdo é mantido. Continuar?')) return
                  const base = aparenciaInicial(site.tipo, site.segmento)
                  edicao.atualizarSite((atual) => ({ ...atual, aparencia: aplicarEstiloInicial({ ...atual.aparencia, ...base, movimento: atual.aparencia.movimento }, escolhido, true) }))
                }}
              >
                <option value="">Escolher outro estilo…</option>
                {estilosDoTipo(site.tipo).map((item) => <option key={item.chave} value={item.chave}>{item.rotulo} — {item.descricao}</option>)}
              </select>
            </label>
          )}
          {personalizado && (
            <label className="campo">Nome do seu segmento
              <input value={site.segmento} maxLength={100} placeholder="Ex.: Floricultura" onChange={(evento) => edicao.atualizarSite((atual) => ({ ...atual, segmento: evento.target.value }))} />
            </label>
          )}
          </details>
        </section>
    </details>
  )

  // Elementos que ainda são texto de modelo: não aparecem no site publicado até serem editados.
  const exemplos = listarExemplos(site)
  const avisoDeExemplos = exemplos.length > 0 && (
    <details className="detalhes aviso-exemplos">
      <summary>{exemplos.length} {exemplos.length === 1 ? 'elemento ainda é exemplo' : 'elementos ainda são exemplo'} — não aparecem ao publicar</summary>
      <ul>
        {exemplos.slice(0, 30).map((item, indice) => <li key={`${item.secao}-${item.elemento}-${indice}`}><strong>{item.secao}</strong> · {item.elemento}</li>)}
      </ul>
      {exemplos.length > 30 && <p className="dica">E mais {exemplos.length - 30}.</p>}
      <p className="dica">Escreva ou importe algo em cada um para ele entrar no site publicado.</p>
    </details>
  )

  // ----- elemento selecionado: só as propriedades dele -----
  if (!somenteModelos && secao && componente) {
    return (
      <>
        <PropriedadesDoElemento key={componente.id} edicao={edicao} componente={componente} aoErrar={aoErrar} />
      </>
    )
  }

  return (
    <div className={somenteModelos?"conteudo biblioteca-modelos":"conteudo"}>

      {site.tipo === 'branco' && site.paginas.every((item) => item.secoes.length === 0) && (
        <section className="bloco modelos" aria-label="Modelos prontos">
          <h2>Comece por um modelo pronto</h2>
          <p className="dica">Escolha um tipo: o site já nasce com seções, textos e cores de exemplo. Depois é só trocar pelos seus dados.</p>
          {ideiasDe === 'barbearia' ? (
            <IdeiasDeLayout tipo="servicos" segmento="barbearia" rotulo="Barbearia" aoUsar={usarIdeia} aoVoltar={() => definirIdeiasDe('')} />
          ) : (
          <TrilhoVisual lista rotulo="Modelos prontos" classe="modelos-trilho">
            <li>
              <button type="button" onClick={() => definirIdeiasDe('barbearia')}>
                <span className="modelo__miniatura modelo__miniatura--servicos" aria-hidden="true" style={{ ['--m1' as string]: '#f5e8d3', ['--m2' as string]: '#c9a467', ['--m3' as string]: '#151412' }}><i /><i /><i /><i /></span>
                Barbearia
              </button>
              <span className="modelo__estilos">Serviços, equipe, horários e links de agendamento</span>
            </li>
            {TIPOS_DE_SITE.filter((tipo) => tipo !== 'branco').map((tipo) => {
              const paleta = paletaDoSegmento(tipo, MODELOS_DE_SITE[tipo].segmentos[0]?.valor ?? '')
              return (
                <li key={tipo}>
                  <button type="button" onClick={() => aplicarModelo(tipo)}>
                    <span
                      className={`modelo__miniatura modelo__miniatura--${tipo}`}
                      aria-hidden="true"
                      style={{
                        ['--m1' as string]: paleta?.[0] ?? MODELOS_DE_SITE[tipo].corDeDestaque,
                        ['--m2' as string]: paleta?.[2] ?? MODELOS_DE_SITE[tipo].corDoTexto,
                        ['--m3' as string]: paleta?.[3] ?? MODELOS_DE_SITE[tipo].corDeFundo,
                      }}
                    ><i /><i /><i /><i /></span>
                    {MODELOS_DE_SITE[tipo].rotulo}
                  </button>
                  <span className="modelo__estilos" role="group" aria-label={`Estilos de ${MODELOS_DE_SITE[tipo].rotulo}`}>
                    {estilosDoTipo(tipo).map((estilo) => (
                      <button key={estilo.chave} type="button" title={estilo.descricao} aria-label={`Aplicar estilo ${estilo.rotulo}`} onClick={() => aplicarModelo(tipo, estilo.chave)}>{estilo.rotulo}</button>
                    ))}
                  </span>
                </li>
              )
            })}
          </TrilhoVisual>
          )}
        </section>
      )}

      {!somenteModelos && <>
      {avisoDeExemplos}
      {blocoDoSite(false)}

      <section className="bloco" aria-label="Páginas">
        <div className="bloco__titulo">
          <h2>Páginas</h2>
          <div className="acoes-compactas">
            <BotaoIcone rotulo="Adicionar página" simbolo="+" aoClicar={adicionarPagina} />
            <BotaoIcone rotulo="Duplicar página" simbolo="⧉" aoClicar={duplicarPagina} />
            <BotaoIcone rotulo="Excluir página" simbolo="×" aoClicar={excluirPagina} desabilitado={site.paginas.length < 2} />
          </div>
        </div>
        <select aria-label="Página em edição" value={pagina?.id ?? ''} onChange={(evento) => { edicao.definirPaginaId(evento.target.value); edicao.selecionar('', '') }}>
          {site.paginas.map((item) => <option key={item.id} value={item.id}>{item.titulo || 'Sem nome'}{item.inicial ? ' · inicial' : ''}{item.visivel === false ? ' · oculta' : ''}</option>)}
        </select>
        {pagina && (
          <details className="detalhes">
            <summary>Configurar página</summary>
            <label className="campo">Nome da página
              <input value={pagina.titulo} maxLength={120} onChange={(evento) => mudarPagina({ titulo: evento.target.value })} />
            </label>
            {pagina.slug !== '/' && (
              <>
                <label className="campo">Endereço da página
                  <input value={pagina.slug} maxLength={60} onChange={(evento) => mudarPagina({ slug: evento.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
                </label>
                {(!pagina.slug || site.paginas.some((outra) => outra.id !== pagina.id && outra.slug === pagina.slug)) && (
                  <p className="dica dica--exemplo">{pagina.slug ? 'Já existe outra página com este endereço.' : 'Escreva um endereço para esta página.'} Use só letras minúsculas, números e hífen.</p>
                )}
              </>
            )}
            <div className="acoes-compactas">
              <BotaoIcone rotulo={`Mover a página ${pagina.titulo || 'sem nome'} para cima`} simbolo="↑" aoClicar={() => reordenarPaginas(indiceDaPagina, indiceDaPagina - 1)} desabilitado={indiceDaPagina <= 0} />
              <BotaoIcone rotulo={`Mover a página ${pagina.titulo || 'sem nome'} para baixo`} simbolo="↓" aoClicar={() => reordenarPaginas(indiceDaPagina, indiceDaPagina + 1)} desabilitado={indiceDaPagina < 0 || indiceDaPagina === site.paginas.length - 1} />
            </div>
            <label className="marcar"><input type="checkbox" checked={pagina.visivel !== false} onChange={(evento) => mudarPagina({ visivel: evento.target.checked })} /> Visível no site</label>
            <label className="marcar"><input type="checkbox" checked={pagina.noMenu !== false} onChange={(evento) => mudarPagina({ noMenu: evento.target.checked })} /> Aparece no menu</label>
            <label className="marcar"><input type="checkbox" checked={Boolean(pagina.inicial) || (site.paginas.every((item) => !item.inicial) && site.paginas[0]?.id === pagina.id)} onChange={(evento) => mudarPagina({ inicial: evento.target.checked })} /> Página inicial</label>
          </details>
        )}
      </section>

      <section className="bloco" aria-label="Estrutura da página">
        <div className="bloco__titulo">
          <h2>Seções</h2>
          <div className="acoes-compactas">
            <button type="button" onClick={adicionarSecao}>+ Seção</button>
            <button type="button" onClick={() => { definirModoBiblioteca('secoes'); definirRecipienteDoNovo(null); definirBibliotecaAberta(true) }}>Modelos</button>
            <button type="button" aria-expanded={bibliotecaAberta} onClick={() => { definirModoBiblioteca('elementos'); definirBibliotecaAberta(!bibliotecaAberta || modoBiblioteca !== 'elementos'); definirRecipienteDoNovo(null) }}>+ Elemento</button>
          </div>
        </div>
        {bibliotecaAberta && <Biblioteca key={modoBiblioteca} modoInicial={modoBiblioteca} dentroDe={recipienteDoNovo && secao ? (() => { const recipiente = buscarComponente(secao.componentes, recipienteDoNovo); return recipiente ? (recipiente.titulo || ROTULO_COMPONENTE[recipiente.tipo]) : undefined })() : undefined} aoEscolher={(tipo) => adicionarElemento(tipo)} aoEscolherSecao={adicionarSecaoPronta} aoAdicionarWhatsapp={(whatsapp) => adicionarElemento('whatsapp', { whatsapp, exemplo: false, titulo: 'WhatsApp' })} />}
        {secoes.length === 0 && <p className="dica">Nenhuma seção ainda. Adicione uma seção ou um elemento para começar.</p>}
        <ol className="estrutura" aria-label="Seções da página">
          {secoes.map((item, indice) => (
            <li key={item.id} className={item.id === secao?.id ? 'is-selecionada' : ''} {...arrastavel('secoes', indice, reordenarSecoes)}>
              <div className="linha">
                <span className="alca" aria-hidden="true">⠿</span>
                <button type="button" className="nome" onClick={() => (edicao.localizarNaPrevia??edicao.selecionar)(item.id, '')}>
                  <span className="editor-secao-linha"><span className="editor-mini-secao editor-mini-secao--linha" data-forma={item.estilo?.apresentacao || item.componentes[0]?.tipo || "comum"} style={{background:item.estilo?.corDeFundo||site.aparencia.corDeFundo,color:item.estilo?.corDoTexto||site.aparencia.corDoTexto}} aria-hidden="true">{(() => {const imagem=todosOsComponentes(item.componentes).find(c=>c.midia && /^(data:image\/(png|jpeg|webp|gif);|https?:\/\/|\/(?!\/))/i.test(c.midia));return imagem?<img src={imagem.midia} alt=""/>:<><i/><i/><i/></>})()}</span><span>{item.titulo || 'Sem nome'}</span></span>
                  <small>{item.visivel ? `${todosOsComponentes(item.componentes).length} elementos` : 'oculta'}{secoes.filter((outra) => outra.titulo.trim().toLowerCase() === item.titulo.trim().toLowerCase()).length > 1 ? ' · nome repetido no menu' : ''}</small>
                </button>
                <span className="acoes-linha">
                  <BotaoIcone rotulo={`Mover ${item.titulo} para cima`} simbolo="↑" aoClicar={() => reordenarSecoes(indice, indice - 1)} desabilitado={indice === 0} />
                  <BotaoIcone rotulo={`Mover ${item.titulo} para baixo`} simbolo="↓" aoClicar={() => reordenarSecoes(indice, indice + 1)} desabilitado={indice === secoes.length - 1} />
                  <BotaoIcone rotulo={`${item.visivel ? 'Ocultar' : 'Mostrar'} ${item.titulo}`} simbolo={item.visivel ? '◉' : '○'} aoClicar={() => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, visivel: !atual.visivel }))} />
                  <BotaoIcone rotulo={`Duplicar ${item.titulo}`} simbolo="⧉" aoClicar={() => {
                    const copia = copiaComIdsNovos(item)
                    edicao.atualizarPagina((atual) => ({ ...atual, secoes: [...atual.secoes.slice(0, indice + 1), copia, ...atual.secoes.slice(indice + 1)] }))
                    edicao.selecionar(copia.id, '')
                  }} />
                  <BotaoIcone rotulo={`Excluir ${item.titulo}`} simbolo="×" aoClicar={() => excluirSecao(item)} />
                </span>
              </div>
              {item.id === secao?.id && (
                <div className="secao-aberta">

                  <label className="campo">Nome da seção
                    <input value={item.titulo} maxLength={120} onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, titulo: evento.target.value }))} />
                  </label>
                  <details className="detalhes">
                    <summary>Detalhes da seção</summary>
                    <label className="campo">Linha acima dos elementos (sobretítulo)
                      <input value={item.sobretitulo ?? ''} maxLength={80} onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, sobretitulo: evento.target.value || undefined }))} />
                    </label>
                    <div className="duas-colunas">
                      <label className="campo">Link de rolagem (texto)
                        <input value={item.chamadaDeRolagem?.texto ?? ''} maxLength={80} placeholder="Deslize para escolher" onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, chamadaDeRolagem: evento.target.value ? { texto: evento.target.value, link: atual.chamadaDeRolagem?.link ?? '' } : undefined }))} />
                      </label>
                      <label className="campo">Destino
                        <select disabled={!item.chamadaDeRolagem} value={item.chamadaDeRolagem?.link ?? ''} onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => atual.chamadaDeRolagem ? ({ ...atual, chamadaDeRolagem: { ...atual.chamadaDeRolagem, link: evento.target.value } }) : atual)}>
                          <option value="">{item.chamadaDeRolagem ? 'Escolha a seção' : 'Escreva o texto primeiro'}</option>
                          {secoes.filter((outra) => outra.id !== item.id).map((outra) => <option key={outra.id} value={`#${outra.id}`}>{outra.titulo || 'Sem nome'}</option>)}
                        </select>
                      </label>
                    </div>
                    <p className="dica">O link só aparece no site depois que você escolhe o destino.</p>
                    <label className="campo">Nome curto no menu (opcional)
                      <input value={item.rotuloDoMenu ?? ''} maxLength={40} placeholder={item.titulo || 'Usa o nome da seção'} onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, rotuloDoMenu: evento.target.value || undefined }))} />
                    </label>
                    <label className="campo">Faixa no pé da seção (opcional)
                      <input value={estiloDaSecaoComAcabamento(item)?.barraInferior ?? ''} maxLength={80} placeholder="Ex.: G3 / Desenvolvimento de software" onChange={(evento) => mudarAcabamento(item, { barraInferior: evento.target.value })} />
                    </label>
                    <label className="campo">Rótulo numerado no lugar do título (opcional)
                      <input value={estiloDaSecaoComAcabamento(item)?.rotuloNumerado ?? ''} maxLength={40} placeholder="Ex.: 01 / A EMPRESA" onChange={(evento) => mudarAcabamento(item, { rotuloNumerado: evento.target.value })} />
                    </label>
                    {estiloDaSecaoComAcabamento(item)?.apresentacao === 'abertura-com-marca' && (
                      <label className="campo">Rótulo pequeno acima do título
                        <input value={estiloDaSecaoComAcabamento(item)?.rotuloSuperior ?? ''} maxLength={60} placeholder="Ex.: G3 / Engenharia de software" onChange={(evento) => mudarAcabamento(item, { rotuloSuperior: evento.target.value })} />
                      </label>
                    )}
                    {estiloDaSecaoComAcabamento(item)?.apresentacao === 'fechamento-em-faixa' && (
                      <div className="duas-colunas">
                        <label className="campo">Crédito à esquerda
                          <input value={estiloDaSecaoComAcabamento(item)?.faixaEsquerda ?? ''} maxLength={60} placeholder="Ex.: G3 © 2026" onChange={(evento) => mudarAcabamento(item, { faixaEsquerda: evento.target.value })} />
                        </label>
                        <label className="campo">Crédito à direita
                          <input value={estiloDaSecaoComAcabamento(item)?.faixaDireita ?? ''} maxLength={60} placeholder="Ex.: Estudo de identidade digital" onChange={(evento) => mudarAcabamento(item, { faixaDireita: evento.target.value })} />
                        </label>
                      </div>
                    )}
                    <label className="marcar"><input type="checkbox" checked={item.noRodape !== false} onChange={(evento) => edicao.atualizarSecao(item.id, (atual) => ({ ...atual, noRodape: evento.target.checked ? undefined : false }))} /> Mostrar no menu do rodapé (quando o rodapé tem atalhos)</label>
                  </details>
                  <div className="editor-secao-acoes"><span>Elementos</span><button type="button" onClick={() => { definirModoBiblioteca('elementos'); definirRecipienteDoNovo(null); definirBibliotecaAberta(true); requestAnimationFrame(() => document.querySelector('.site-editor .biblioteca')?.scrollIntoView({block:'nearest'})) }}>+ Adicionar</button></div>
                  <ol className="elementos" aria-label="Elementos da seção">
                    {linhasDosElementos(item, item.componentes, 1, null, '')}
                    {item.componentes.length === 0 && <li className="dica">Seção vazia. Use “+ Elemento”.</li>}
                  </ol>
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>
      </>}
    </div>
  )
}
