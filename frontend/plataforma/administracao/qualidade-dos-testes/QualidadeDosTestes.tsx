import { useEffect, useMemo, useRef, useState } from 'react'
import { buscarDocumentacaoTestes } from '../../assinaturas/assinatura'
import { aplicarFiltros, contarCenarios, opcoesDosFiltros, podarArvore, rotuloDoStatus, SEM_FILTROS } from './arvore-de-testes'
import type { Arquivo, Categoria, DocumentacaoDeTestes, Feature, Filtros, No, Status } from './arvore-de-testes'
import { realcarLinhas } from './realce-de-codigo'
import './qualidade-dos-testes.css'

// Tela de leitura da documentação dos testes (GET /api/v1/admin/documentacao-testes).
// Esquerda: árvore Tipo > Camada > Módulo > Funcionalidade > Cenário. Direita: código, detalhes e rastreabilidade.

type Selecao = { caminho: string; linha?: number; cenario?: number }
type Aba = 'codigo' | 'detalhes' | 'rastro'

const SIMBOLO_DO_STATUS: Record<Status, string> = { aprovado: '✓', falhou: '✕', pulado: '–', 'nao-executado': '○' }
const ROTULO_DA_CATEGORIA: Record<Categoria, string> = { feature: 'Feature', steps: 'Steps', spec: 'Spec', teste: 'Teste', pom: 'Page Object', util: 'Util', fixture: 'Fixture', config: 'Config' }
const camadaPorCamada = (c: string) => (c === 'integrada' ? 'Integrada' : c === 'frontend' ? 'Frontend' : c === 'backend' ? 'Backend' : c)
const nomeDoArquivo = (caminho: string) => caminho.split('/').pop() ?? caminho
const dataLegivel = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

function Indicador({ status }: { status: Status }) {
  return <span className="qt-status" data-status={status} title={rotuloDoStatus[status]} role="img" aria-label={rotuloDoStatus[status]}>{SIMBOLO_DO_STATUS[status]}</span>
}

// Um ícone por tipo de arquivo. Traço simples, herda a cor do contexto (a feature fica verde pelo CSS).
function Icone({ categoria }: { categoria: Categoria }) {
  const desenho: Record<Categoria, string> = {
    feature: 'M4 2h6l3 3v9H4zM6 8h5M6 11h5',
    steps: 'M2 13h4v-3h4V7h4V3',
    spec: 'M3 3l9 5-9 5z',
    teste: 'M6 2h4M7 2v4l-3.5 7h9L9 6V2',
    pom: 'M2 3h12v10H2zM2 7h12M7 7v6',
    util: 'M10 3a3 3 0 0 0-3 4l-5 5 2 2 5-5a3 3 0 0 0 4-3l-2 2-2-2z',
    fixture: 'M3 4c0-1 10-1 10 0v8c0 1-10 1-10 0zM3 8c0 1 10 1 10 0',
    config: 'M3 4h10M3 8h10M3 12h10M6 3v2M10 7v2M5 11v2',
  }
  return <svg className="qt-icone" data-categoria={categoria} viewBox="0 0 16 16" aria-hidden="true"><path d={desenho[categoria]} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

function Codigo({ arquivo, linhaAtiva }: { arquivo: Arquivo; linhaAtiva?: number }) {
  const linhas = useMemo(() => realcarLinhas(arquivo.fonte, arquivo.linguagem), [arquivo])
  const ativa = useRef<HTMLDivElement>(null)
  useEffect(() => { ativa.current?.scrollIntoView({ block: 'center' }) }, [arquivo, linhaAtiva])
  return <div className="qt-codigo" role="region" aria-label={`Código de ${nomeDoArquivo(arquivo.caminho)}`} tabIndex={0}>
    {linhas.map((trechos, i) => <div key={i} ref={linhaAtiva === i + 1 ? ativa : undefined} className="qt-linha" data-ativa={linhaAtiva === i + 1 || undefined}>
      <span className="qt-numero" aria-hidden="true">{i + 1}</span>
      <code>{trechos.length ? trechos.map((t, k) => t.classe ? <span key={k} className={`qt-t-${t.classe}`}>{t.texto}</span> : t.texto) : ' '}</code>
    </div>)}
  </div>
}

export default function QualidadeDosTestes() {
  const [doc, setDoc] = useState<DocumentacaoDeTestes | null>(null)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTROS)
  const [selecao, setSelecao] = useState<Selecao | null>(null)
  const [aba, setAba] = useState<Aba>('codigo')
  const [abertos, setAbertos] = useState<Set<string>>(new Set())

  useEffect(() => {
    let ativo = true
    setErro('')
    buscarDocumentacaoTestes()
      .then((dados) => { if (ativo) setDoc(dados) })
      .catch(() => { if (ativo) setErro('A documentação dos testes não está disponível neste ambiente. Ela é gerada por npm run docs:testes.') })
    return () => { ativo = false }
  }, [tentativa])

  const arquivoDe = useMemo(() => new Map((doc?.arquivos ?? []).map((a) => [a.caminho, a])), [doc])
  const featureDe = useMemo(() => new Map((doc?.features ?? []).map((f) => [f.caminho, f])), [doc])
  const filtrado = useMemo(() => (doc ? aplicarFiltros(doc, filtros) : null), [doc, filtros])
  const arvore = useMemo(() => (doc && filtrado ? podarArvore(doc.arvore, filtrado.features) : []), [doc, filtrado])
  const opcoes = useMemo(() => (doc ? opcoesDosFiltros(doc, filtros) : null), [doc, filtros])
  const filtrando = Object.values(filtros).some(Boolean)

  if (erro) return <div className="qt" role="alert"><p>{erro}</p><button type="button" onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</button></div>
  if (!doc || !filtrado || !opcoes) return <p className="qt" role="status">Carregando a documentação dos testes…</p>

  const mudar = (campo: keyof Filtros, valor: string) => setFiltros((atual) => ({ ...atual, [campo]: valor, ...(campo === 'tipo' ? { camada: '', modulo: '' } : campo === 'camada' ? { modulo: '' } : {}) }))
  const abrir = (caminho: string, linha?: number, cenario?: number, novaAba?: Aba) => {
    setSelecao({ caminho, linha, cenario })
    setAba(novaAba ?? (arquivoDe.get(caminho) ? 'codigo' : 'detalhes'))
  }
  const alternar = (id: string) => setAbertos((atual) => { const novo = new Set(atual); if (!novo.delete(id)) novo.add(id); return novo })

  const arquivoAtual = selecao ? arquivoDe.get(selecao.caminho) : undefined
  const featureAtual = selecao ? featureDe.get(selecao.caminho) : undefined

  function renderizarNo(no: No) {
    const aberto = filtrando || abertos.has(no.id)
    if (no.nivel === 'cenario') {
      const feature = featureDe.get(no.referencia ?? '')
      const indice = feature?.cenarios.findIndex((c) => c.titulo === no.nome) ?? 0
      return <li key={no.id}><button type="button" className="qt-no qt-no--cenario" aria-current={selecao?.caminho === no.referencia && selecao?.cenario === indice || undefined} onClick={() => abrir(no.referencia ?? '', feature?.cenarios[indice]?.linha, indice, 'detalhes')}>
        <Indicador status={no.status ?? 'nao-executado'} /><span>{no.nome}</span></button></li>
    }
    if (no.nivel === 'feature') {
      const feature = featureDe.get(no.id)
      const ligados = (arquivoDe.get(no.id)?.relacionados ?? []).filter((c) => !c.startsWith('tests/pom/') && !c.startsWith('tests/utils/') && !c.startsWith('tests/fixtures/') && !c.startsWith('tests/config/'))
      return <li key={no.id} role="treeitem" aria-expanded={aberto}>
        <div className="qt-linha-no">
          <button type="button" className="qt-seta" aria-label={aberto ? 'Recolher' : 'Expandir'} onClick={() => alternar(no.id)}>{aberto ? '▾' : '▸'}</button>
          <button type="button" className="qt-no qt-no--feature" aria-current={selecao?.caminho === no.id && selecao?.cenario === undefined || undefined} onClick={() => { abrir(no.id); if (!abertos.has(no.id)) alternar(no.id) }}>
            <Icone categoria="feature" /><span>{feature?.id ? `${feature.id} · ` : ''}{no.nome}</span><Indicador status={no.status ?? 'nao-executado'} />
          </button>
        </div>
        {aberto && <ul role="group">
          {ligados.map((c) => { const a = arquivoDe.get(c); return <li key={c}><button type="button" className="qt-no" aria-current={selecao?.caminho === c || undefined} onClick={() => abrir(c)}><Icone categoria={a?.categoria ?? 'teste'} /><span>{nomeDoArquivo(c)}</span></button></li> })}
          {no.filhos.map(renderizarNo)}
        </ul>}
      </li>
    }
    return <li key={no.id} role="treeitem" aria-expanded={aberto}>
      <button type="button" className={`qt-no qt-no--${no.nivel}`} onClick={() => alternar(no.id)}><span className="qt-seta">{aberto ? '▾' : '▸'}</span><span>{no.nivel === 'camada' ? camadaPorCamada(no.nome) : no.nome}</span></button>
      {aberto && <ul role="group">{no.filhos.map(renderizarNo)}</ul>}
    </li>
  }

  return <section className="qt" aria-label="Qualidade dos testes">
    <div className="qt-filtros" role="search">
      <input type="search" aria-label="Buscar em features, cenários, passos e arquivos" placeholder="Buscar cenário, passo, arquivo, @CT…" value={filtros.busca} onChange={(e) => mudar('busca', e.target.value)} />
      <select aria-label="Tipo de teste" value={filtros.tipo} onChange={(e) => mudar('tipo', e.target.value)}><option value="">Tipo</option>{opcoes.tipos.map((t) => <option key={t}>{t}</option>)}</select>
      <select aria-label="Camada" value={filtros.camada} onChange={(e) => mudar('camada', e.target.value)}><option value="">Camada</option>{opcoes.camadas.map((c) => <option key={c} value={c}>{camadaPorCamada(c)}</option>)}</select>
      <select aria-label="Módulo" value={filtros.modulo} onChange={(e) => mudar('modulo', e.target.value)}><option value="">Módulo</option>{opcoes.modulos.map((m) => <option key={m}>{m}</option>)}</select>
      <select aria-label="Status do último resultado" value={filtros.status} onChange={(e) => mudar('status', e.target.value)}><option value="">Status</option>{(Object.keys(rotuloDoStatus) as Status[]).map((s) => <option key={s} value={s}>{rotuloDoStatus[s]}</option>)}</select>
      <select aria-label="Tag" value={filtros.tag} onChange={(e) => mudar('tag', e.target.value)}><option value="">Tag</option>{opcoes.tags.map((t) => <option key={t}>{t}</option>)}</select>
      {filtrando && <button type="button" onClick={() => setFiltros(SEM_FILTROS)}>Limpar</button>}
      <small className="qt-contagem">{filtrado.features.size} funcionalidades · {contarCenarios(filtrado.features)} cenários</small>
    </div>
    <div className="qt-layout">
      <nav className="qt-arvore" aria-label="Árvore de testes">
        <button type="button" className="qt-no qt-no--visao" aria-current={!selecao || undefined} onClick={() => setSelecao(null)}>Visão geral e cobertura</button>
        <ul role="tree">{arvore.map(renderizarNo)}</ul>
        {filtrado.arquivosSemFeature.length > 0 && <>
          <p className="qt-subtitulo">Testes sem feature ({filtrado.arquivosSemFeature.length})</p>
          <ul>{filtrado.arquivosSemFeature.map((c) => <li key={c}><button type="button" className="qt-no" aria-current={selecao?.caminho === c || undefined} onClick={() => abrir(c)}><Icone categoria={arquivoDe.get(c)?.categoria ?? 'teste'} /><span>{nomeDoArquivo(c)}</span></button></li>)}</ul>
        </>}
        {arvore.length === 0 && <p className="qt-vazio">Nada encontrado com estes filtros.</p>}
      </nav>
      <article className="qt-leitura" aria-label="Detalhes do item selecionado">
        {!selecao ? <VisaoGeral doc={doc} filtros={filtros} abrir={abrir} />
          : !arquivoAtual ? <p>Arquivo não encontrado na documentação.</p>
          : <>
            <header className="qt-cabecalho">
              <h4><Icone categoria={arquivoAtual.categoria} /><span>{arquivoAtual.caminho}</span></h4>
              <p className="qt-meta">{ROTULO_DA_CATEGORIA[arquivoAtual.categoria]} · {arquivoAtual.linguagem} · {arquivoAtual.linhas} linhas{arquivoAtual.casos.length > 0 && ` · ${arquivoAtual.casos.length} casos · ${arquivoAtual.assercoes} asserções`}{featureAtual && ` · ${featureAtual.cenarios.length} cenários`}</p>
              {arquivoAtual.relacionados.length > 0 && <div className="qt-relacionados" aria-label="Arquivos relacionados">{arquivoAtual.relacionados.map((c) => <button type="button" key={c} onClick={() => abrir(c)} title={c}><Icone categoria={arquivoDe.get(c)?.categoria ?? 'teste'} />{nomeDoArquivo(c)}</button>)}</div>}
              <div className="qt-abas" role="tablist">
                {([['codigo', 'Código'], ['detalhes', 'Detalhes'], ['rastro', 'Rastreabilidade']] as [Aba, string][]).map(([id, rotulo]) => <button type="button" role="tab" key={id} aria-selected={aba === id} onClick={() => setAba(id)}>{rotulo}</button>)}
              </div>
            </header>
            {aba === 'codigo' && <Codigo arquivo={arquivoAtual} linhaAtiva={selecao.linha} />}
            {aba === 'detalhes' && (featureAtual ? <DetalhesDaFeature feature={featureAtual} destaque={selecao.cenario} abrir={abrir} /> : <DetalhesDoArquivo arquivo={arquivoAtual} doc={doc} abrir={abrir} />)}
            {aba === 'rastro' && <Rastreabilidade doc={doc} arquivo={arquivoAtual} abrir={abrir} />}
          </>}
      </article>
    </div>
  </section>
}

type Abrir = (caminho: string, linha?: number, cenario?: number, aba?: Aba) => void

function VisaoGeral({ doc, filtros, abrir }: { doc: DocumentacaoDeTestes; filtros: Filtros; abrir: Abrir }) {
  const r = doc.resumo
  const { comparacao, duplicidades } = doc
  const cobertura = doc.cobertura.filter((m) => (!filtros.tipo || m.tipo === filtros.tipo) && (!filtros.camada || m.camada === filtros.camada) && (!filtros.modulo || m.modulo === filtros.modulo))
  const itens: [string, number | string][] = [['Funcionalidades', r.features], ['Cenários', r.cenarios], ['Arquivos de teste', r.arquivosDeTeste], ['Casos', r.casos], ['Asserções', r.assercoes], ['Rotas citadas', r.rotasCitadas]]
  return <div className="qt-geral">
    <ul className="qt-numeros">{itens.map(([rotulo, valor]) => <li key={rotulo}><strong>{valor}</strong><span>{rotulo}</span></li>)}</ul>
    <p className="qt-execucao">
      <span><Indicador status="aprovado" /> {r.aprovados} aprovados</span> <span><Indicador status="falhou" /> {r.falhas} falhas</span> <span><Indicador status="pulado" /> {r.pulados} pulados</span> <span><Indicador status="nao-executado" /> {r.naoExecutados} não executados</span>
      <small>{doc.execucao.unitarios ? `Unitários: ${dataLegivel(doc.execucao.unitarios.geradoEm)}` : 'Unitários: sem resultado'} · {doc.execucao.playwright ? `Playwright: ${dataLegivel(doc.execucao.playwright.geradoEm)}` : 'Playwright: sem resultado'} · documentação gerada em {dataLegivel(doc.geradoEm)}</small>
    </p>
    {doc.execucao.falhas.length > 0 && <section><h5>Falhas da última execução</h5>{doc.execucao.falhas.map((f) => <details key={f.arquivo + f.nome}><summary><Indicador status="falhou" /> {f.nome}</summary><p className="qt-meta">{f.arquivo || 'cenário Gherkin'}</p><pre className="qt-erro">{f.mensagem || 'Sem mensagem registrada.'}</pre>{f.anexos.length > 0 && <ul className="qt-anexos">{f.anexos.map((a) => <li key={a.caminho}><b>{a.nome}</b> <code>{a.caminho}</code></li>)}</ul>}</details>)}</section>}
    <section>
      <h5>Cobertura por módulo</h5>
      <div className="qt-tabela" role="region" aria-label="Cobertura por módulo" tabIndex={0}><table>
        <thead><tr><th>Módulo</th><th>Tipo</th><th>Camada</th><th>Features</th><th>Cenários</th><th>Arquivos</th><th>Casos</th><th>Asserções</th><th>Rotas</th><th>Aprov.</th></tr></thead>
        <tbody>{cobertura.map((m) => <tr key={`${m.tipo}${m.camada}${m.modulo}`}><td>{m.modulo}</td><td>{m.tipo}</td><td>{camadaPorCamada(m.camada)}</td><td>{m.features}</td><td>{m.cenarios}</td><td>{m.arquivos}</td><td>{m.casos}</td><td>{m.assercoes}</td><td>{m.rotas}</td><td>{doc.execucao.unitarios || doc.execucao.playwright ? `${m.cenarios ? Math.round((m.aprovados / m.cenarios) * 100) : 0}%` : 'não executado'}</td></tr>)}</tbody>
      </table></div>
    </section>
    <section>
      <h5>Documentado × existente</h5>
      <Lista titulo="Testes sem feature" itens={comparacao.testesSemFeature} aoAbrir={(c) => abrir(c)} />
      <Lista titulo="Provas que apontam para arquivo inexistente" itens={comparacao.provasSemArquivo} />
      <Lista titulo="Provas cujo nome de caso não foi encontrado no arquivo" itens={comparacao.provasSemCaso} />
      <Lista titulo="Cenários sem identificador @CT" itens={comparacao.cenariosSemIdentificador} />
      <Lista titulo="Identificadores repetidos" itens={duplicidades.identificadoresRepetidos} />
      <Lista titulo="Casos com o mesmo nome em mais de um arquivo" itens={duplicidades.casosComMesmoNome} />
      <Lista titulo="Rotas citadas em muitos arquivos" itens={duplicidades.rotasEmMuitosArquivos} />
      <Lista titulo="Testes desativados (skip, fixme, only, @fail)" itens={doc.desativados.map((d) => `${d.arquivo}:${d.linha} ${d.motivo}`)} />
    </section>
  </div>
}

function Lista({ titulo, itens, aoAbrir }: { titulo: string; itens: string[]; aoAbrir?: (item: string) => void }) {
  return <details className="qt-lista"><summary><b>{itens.length}</b> {titulo}</summary>
    {itens.length > 0 && <ul>{itens.map((i) => <li key={i}>{aoAbrir ? <button type="button" onClick={() => aoAbrir(i)}>{i}</button> : i}</li>)}</ul>}
  </details>
}

function DetalhesDaFeature({ feature, destaque, abrir }: { feature: Feature; destaque?: number; abrir: Abrir }) {
  const revisao: [string, string[]][] = [['Redundâncias', feature.revisao.redundancias], ['Testes fracos', feature.revisao.fracos], ['Lacunas', feature.revisao.lacunas]]
  return <div className="qt-detalhes">
    <p className="qt-historia"><b>Como</b> {feature.historia.como}<br /><b>Quero</b> {feature.historia.quero}<br /><b>Para</b> {feature.historia.para}</p>
    <p className="qt-tags">{feature.tags.map((t) => <span key={t}>{t}</span>)}</p>
    <h5>Cenários ({feature.cenarios.length})</h5>
    {feature.cenarios.map((c, i) => <details key={`${c.id}${c.linha}`} open={destaque === i || undefined} className="qt-cenario">
      <summary><Indicador status={c.status} /> <code>{c.id || 'sem @CT'}</code> {c.titulo}</summary>
      <ol className="qt-passos">{c.passos.map((p, k) => <li key={k}><b>{p.palavra}</b> {p.texto}</li>)}</ol>
      {c.porque && <p><b>Regra de negócio:</b> {c.porque}</p>}
      {c.provas.map((p) => <p key={p.arquivo + p.caso} className="qt-prova"><Indicador status={p.status} /> <button type="button" disabled={!p.arquivoExiste} onClick={() => abrir(p.arquivo, undefined, undefined, 'codigo')}>{nomeDoArquivo(p.arquivo)}</button> {p.caso}{!p.arquivoExiste && ' (arquivo não existe)'}{p.arquivoExiste && !p.casoExiste && ' (caso não encontrado)'}</p>)}
      {c.origem && <p className="qt-meta">Origem: {c.origem}</p>}
      <button type="button" onClick={() => abrir(feature.caminho, c.linha, i, 'codigo')}>Ver no código (linha {c.linha})</button>
    </details>)}
    {revisao.map(([titulo, itens]) => itens.length > 0 && <details key={titulo} className="qt-lista"><summary><b>{itens.length}</b> {titulo} (revisão de qualidade)</summary><ul>{itens.map((i) => <li key={i}>{i}</li>)}</ul></details>)}
  </div>
}

function DetalhesDoArquivo({ arquivo, doc, abrir }: { arquivo: Arquivo; doc: DocumentacaoDeTestes; abrir: Abrir }) {
  const falhas = doc.execucao.falhas.filter((f) => f.arquivo === arquivo.caminho)
  const importados = [...arquivo.imports.pom, ...arquivo.imports.utils, ...arquivo.imports.fixtures]
  return <div className="qt-detalhes">
    {arquivo.casos.length > 0 && <div className="qt-tabela" role="region" aria-label="Casos do arquivo" tabIndex={0}><table>
      <thead><tr><th></th><th>Caso</th><th>Linha</th><th>Asserções</th></tr></thead>
      <tbody>{arquivo.casos.map((c) => <tr key={c.linha}><td><Indicador status={c.status} /></td><td><button type="button" onClick={() => abrir(arquivo.caminho, c.linha, undefined, 'codigo')}>{c.nome}</button>{c.desativado && <em> ({c.desativado})</em>}</td><td>{c.linha}</td><td>{c.assercoes}</td></tr>)}</tbody>
    </table></div>}
    {arquivo.passos.length > 0 && <><h5>Passos ({arquivo.passos.length})</h5><ul className="qt-passos">{arquivo.passos.map((p) => <li key={p.linha}><b>{p.palavra}</b> <button type="button" onClick={() => abrir(arquivo.caminho, p.linha, undefined, 'codigo')}>{p.padrao}</button></li>)}</ul></>}
    {arquivo.rotas.length > 0 && <><h5>Rotas citadas</h5><p className="qt-tags">{arquivo.rotas.map((r) => <span key={r}>{r}</span>)}</p></>}
    {importados.length > 0 && <><h5>Page Objects, utilitários e massas</h5><p className="qt-tags">{importados.map((i) => <button type="button" key={i} onClick={() => abrir(i)}>{nomeDoArquivo(i)}</button>)}</p></>}
    {arquivo.desativados.length > 0 && <><h5>Desativados</h5><ul>{arquivo.desativados.map((d) => <li key={d.linha + d.motivo}>linha {d.linha}: {d.motivo}</li>)}</ul></>}
    {falhas.map((f) => <div key={f.nome}><h5>Falha: {f.nome}</h5><pre className="qt-erro">{f.mensagem || 'Sem mensagem registrada.'}</pre>{f.anexos.map((a) => <p key={a.caminho} className="qt-meta">{a.nome}: {a.caminho}</p>)}</div>)}
    {arquivo.casos.length === 0 && arquivo.passos.length === 0 && importados.length === 0 && arquivo.rotas.length === 0 && <p className="qt-meta">Arquivo de apoio: sem casos de teste próprios.</p>}
  </div>
}

function Rastreabilidade({ doc, arquivo, abrir }: { doc: DocumentacaoDeTestes; arquivo: Arquivo; abrir: Abrir }) {
  const linhas = doc.rastreabilidade.filter((r) => r.caminhoDaFeature === arquivo.caminho || r.codigo.some((c) => c.arquivo === arquivo.caminho))
  if (!linhas.length) return <p className="qt-meta">Nenhum requisito (@FEAT) ou cenário (@CT) aponta para este arquivo.</p>
  return <div className="qt-tabela" role="region" aria-label="Rastreabilidade" tabIndex={0}><table>
    <thead><tr><th>Requisito</th><th>Cenário</th><th>Código</th><th>Resultado</th></tr></thead>
    <tbody>{linhas.map((r) => <tr key={r.caminhoDaFeature + r.cenario + r.titulo}>
      <td><button type="button" onClick={() => abrir(r.caminhoDaFeature, undefined, undefined, 'detalhes')}>{r.feature}</button><small>{r.requisito}</small></td>
      <td><code>{r.cenario || '—'}</code> {r.titulo}</td>
      <td>{r.codigo.map((c) => <button type="button" key={c.arquivo + c.caso} title={c.caso} onClick={() => abrir(c.arquivo)}>{nomeDoArquivo(c.arquivo)}</button>)}</td>
      <td><Indicador status={r.status} /> {rotuloDoStatus[r.status]}</td>
    </tr>)}</tbody>
  </table></div>
}
