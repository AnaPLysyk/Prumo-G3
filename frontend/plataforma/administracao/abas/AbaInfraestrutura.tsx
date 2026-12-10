import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  buscarInfraestrutura, salvarInfraestrutura, urlDaDocumentacaoApi,
  type ConfiguracaoInfraestrutura, type Estado, type Infraestrutura, type ItemInfraestrutura,
} from '../../assinaturas/assinatura'
import { dataEHora, mensagemDe } from '../rotulos'
import DocumentacaoTecnica from '../DocumentacaoTecnica'
// A tela dos testes só é baixada quando a administradora abre esta seção.
const QualidadeDosTestes = lazy(() => import('../qualidade-dos-testes/QualidadeDosTestes'))

const ROTULO: Record<Estado, string> = { ok: 'Funcionando', falha: 'Com falha', nao_verificado: 'Não verificado' }
const SIMBOLO: Record<Estado, string> = { ok: '✓', falha: '!', nao_verificado: '?' }
const duracao = (segundos: number) => (segundos >= 3600 ? `${Math.floor(segundos / 3600)} h ${Math.floor((segundos % 3600) / 60)} min` : `${Math.floor(segundos / 60)} min`)
const ms = (valor: number | null) => (valor === null ? 'Não verificado' : `${valor} ms`)
type Secao = 'estado' | 'inventario' | 'tecnica' | 'testes' | 'api'

export default function AbaInfraestrutura() {
  const [secao, setSecao] = useState<Secao>('estado')
  const [dados, setDados] = useState<Infraestrutura | null>(null)
  const [erro, setErro] = useState('')
  const carregar = useCallback(() => {
    setErro('')
    buscarInfraestrutura().then(setDados).catch((falha) => setErro(mensagemDe(falha, 'Não foi possível consultar a infraestrutura.')))
  }, [])
  useEffect(() => {
    carregar()
    const repeticao = setInterval(carregar, 30_000)
    return () => clearInterval(repeticao)
  }, [carregar])
  if (erro && !dados) return <div><p className="comercial__erro" role="alert">{erro}</p><button type="button" onClick={carregar}>Tentar de novo</button></div>
  if (!dados) return <p>Carregando…</p>
  return <div className="comercial__infra" data-secao={secao}>
    <nav className="comercial__infra-nav" aria-label="Infraestrutura e documentação">
      {([
        ['estado', 'Estado atual'],
        ['inventario', 'Infraestrutura editável'],
        ['tecnica', 'Documentação técnica'],
        ['testes', 'Qualidade dos testes'],
        ['api', 'Swagger da API'],
      ] as Array<[Secao, string]>).map(([id, rotulo]) => (
        <button type="button" key={id} aria-current={secao === id ? 'page' : undefined} onClick={() => setSecao(id)}>{rotulo}</button>
      ))}
    </nav>
    {secao === 'estado' && <EstadoAtual dados={dados} erro={erro} />}
    {secao === 'inventario' && <Inventario configuracao={dados.configuracao} aoSalvar={(configuracao) => setDados({ ...dados, configuracao })} />}
    {secao === 'tecnica' && <DocumentacaoTecnica commit={dados.aplicacao.commit} />}
    {secao === 'testes' && <Suspense fallback={<p role="status">Carregando…</p>}><QualidadeDosTestes /></Suspense>}
    {secao === 'api' && <Swagger />}
  </div>
}

function EstadoAtual({ dados, erro }: { dados: Infraestrutura; erro: string }) {
  const { aplicacao, banco, email, leituraPublica, requisicoes, incidentes, backups } = dados
  const verificacoes: Array<{ titulo: string; estado: Estado; detalhe: string; metrica?: string }> = [
    { titulo: 'Aplicação (liveness)', estado: aplicacao.liveness, detalhe: 'Confirma que o processo da API está em execução.', metrica: `No ar há ${duracao(aplicacao.uptimeSegundos)}` },
    { titulo: 'Pronta para atender (readiness)', estado: aplicacao.readiness, detalhe: 'Confirma que a API consegue responder usando o banco.' },
    { titulo: 'Banco de dados', estado: banco.estado, detalhe: banco.estado === 'ok' ? (banco.tipo === 'postgres' ? 'PostgreSQL conectado e consultável.' : 'Repositório em memória deste ambiente.') : (banco.erro ?? 'O banco não respondeu.'), metrica: banco.estado === 'ok' ? `${banco.latenciaMs} ms` : undefined },
    { titulo: 'Serviço de e-mails', estado: email.estado, detalhe: email.detalhe },
    { titulo: 'Entrega real dos e-mails', estado: email.entregaReal.estado, detalhe: 'Exige consulta ao provedor; configuração sozinha não comprova a entrega.' },
    { titulo: 'Leitura das publicações', estado: leituraPublica.estado, detalhe: 'Executa a mesma consulta usada para abrir um site público.', metrica: `${leituraPublica.latenciaMs} ms` },
    { titulo: 'Backups', estado: backups.estado, detalhe: backups.detalhe },
    { titulo: 'Último deploy', estado: aplicacao.ultimoDeploy.estado, detalhe: 'A aplicação não recebe do provedor a data do último deploy.' },
  ]
  const funcionando = verificacoes.filter((item) => item.estado === 'ok').length
  const falhas = verificacoes.filter((item) => item.estado === 'falha').length
  const naoVerificadas = verificacoes.filter((item) => item.estado === 'nao_verificado').length
  const taxaDeErros = requisicoes.taxaDeErros === null ? '—' : `${(requisicoes.taxaDeErros * 100).toFixed(1)}%`
  const cartao = ({ titulo, estado, detalhe, metrica }: typeof verificacoes[number]) => <li key={titulo} data-estado={estado}>
    <div className="comercial__status-topo"><span className={`comercial__status-icone comercial__estado-${estado}`} aria-hidden="true">{SIMBOLO[estado]}</span><strong>{titulo}</strong>{metrica && <code>{metrica}</code>}</div>
    <p>{detalhe}</p>
    <strong className={`comercial__status-rotulo comercial__estado-${estado}`}>{ROTULO[estado]}</strong>
  </li>
  return <section className="comercial__infra-secao" aria-labelledby="infra-estado">
    <header className="comercial__infra-resumo">
      <div><span className="comercial__sobretitulo">MONITORAMENTO INTERNO</span><h3 id="infra-estado">Estado da infraestrutura</h3><p>Diagnóstico técnico do processo, das dependências e da rota pública.</p></div>
      <div className="comercial__saude" data-estado={falhas > 0 ? 'falha' : 'ok'}><strong>{falhas > 0 ? `${falhas} ${falhas === 1 ? 'falha exige' : 'falhas exigem'} atenção` : 'Serviços medidos operacionais'}</strong><small>{funcionando} de {verificacoes.length} verificações funcionando</small></div>
    </header>
    <div className="comercial__infra-atualizacao">
      <span><b aria-hidden="true" /> Atualização automática a cada 30 segundos</span><time dateTime={dados.verificadoEm}>Última leitura: {dataEHora(dados.verificadoEm)}</time>
      {erro && <span className="comercial__infra-alerta" role="alert">A última atualização falhou: {erro}</span>}
    </div>
    <div className="comercial__infra-legenda" aria-label="Significado dos estados">
      <span><i data-estado="ok" />Funcionando: medido agora</span><span><i data-estado="falha" />Com falha: a verificação falhou</span><span><i data-estado="nao_verificado" />Não verificado: sem integração de consulta</span>
    </div>
    <div className="comercial__infra-titulo"><div><h4>Componentes monitorados</h4><p>{funcionando} funcionando, {falhas} com falha e {naoVerificadas} sem verificação automática.</p></div><span>8 verificadores</span></div>
    <ul className="comercial__cartoes comercial__status-grid" aria-label="Estado da infraestrutura">
      {verificacoes.map(cartao)}
    </ul>
    <div className="comercial__infra-duas-colunas">
      <section className="comercial__infra-bloco" aria-labelledby="infra-desempenho"><div className="comercial__infra-titulo"><div><h4 id="infra-desempenho">Desempenho da API</h4><p>Janela móvel dos últimos {requisicoes.janelaMinutos} minutos.</p></div><span>tempo real</span></div>
        <dl className="comercial__metricas"><div><dt>Requisições</dt><dd>{requisicoes.total}</dd><small>volume recebido</small></div><div><dt>Erros 5xx</dt><dd>{requisicoes.errosDeServidor}</dd><small>{taxaDeErros} do total</small></div><div><dt>Latência média</dt><dd>{ms(requisicoes.latenciaMediaMs)}</dd><small>tempo médio</small></div><div><dt>Latência p95</dt><dd>{ms(requisicoes.latenciaP95Ms)}</dd><small>95% abaixo deste valor</small></div></dl>
      </section>
      <section className="comercial__infra-bloco" aria-labelledby="infra-versao"><div className="comercial__infra-titulo"><div><h4 id="infra-versao">Versão em execução</h4><p>Identifica o processo que respondeu a esta leitura.</p></div><span>{aplicacao.ambiente}</span></div>
        <dl className="comercial__implantacao"><div><dt>Ambiente</dt><dd>{aplicacao.ambiente}</dd></div><div><dt>Versão</dt><dd><code>{aplicacao.versao ?? 'Não verificado'}</code></dd></div><div><dt>Commit</dt><dd><code>{aplicacao.commit ? aplicacao.commit.slice(0, 7) : 'Não verificado'}</code></dd></div><div><dt>Processo iniciado</dt><dd>{dataEHora(aplicacao.iniciadoEm)}</dd></div></dl>
      </section>
    </div>
    <section className="comercial__infra-bloco comercial__incidentes" aria-labelledby="infra-incidentes"><div className="comercial__infra-titulo"><div><h4 id="infra-incidentes">Incidentes desde a inicialização</h4><p>Registro local do processo atual; reiniciar o serviço zera esta lista.</p></div><span>{incidentes.length} {incidentes.length === 1 ? 'registro' : 'registros'}</span></div>
    <p className="comercial__infra-aviso"><strong>Limite do monitoramento:</strong> uma indisponibilidade total precisa de monitor externo, pois um processo parado não consegue registrar a própria queda.</p>
    {incidentes.length === 0 ? <p>Nenhum incidente registrado.</p> : <ul className="comercial__clientes" aria-label="Incidentes">{incidentes.map((incidente) => <li className="comercial__plano" key={incidente.id}><strong>{incidente.tipo.replaceAll('_', ' ')}</strong><span>{dataEHora(incidente.em)}</span><small>{incidente.descricao}</small></li>)}</ul>}
    </section>
  </section>
}

function Inventario({ configuracao, aoSalvar }: { configuracao: ConfiguracaoInfraestrutura; aoSalvar: (configuracao: ConfiguracaoInfraestrutura) => void }) {
  const [itens, setItens] = useState(configuracao.itens)
  const [observacoes, setObservacoes] = useState(configuracao.observacoes)
  const [mensagem, setMensagem] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [aberto,setAberto]=useState<string|null>(null)
  // A consulta periódica não deve sobrescrever alterações ainda não salvas.
  useEffect(() => { setItens(configuracao.itens); setObservacoes(configuracao.observacoes) }, [configuracao.atualizadoEm])
  const alterar = (id: string, campo: keyof Omit<ItemInfraestrutura, 'id'>, valor: string) => setItens((atuais) => atuais.map((item) => item.id === id ? { ...item, [campo]: valor } : item))
  const adicionar = () => { const id=`componente-${Date.now()}`;setItens(atuais=>[...atuais,{id,categoria:'Categoria',nome:'Novo componente',provedor:'A definir',descricao:'Descreva a responsabilidade deste componente.'}]);setAberto(id) }
  async function salvar(evento: FormEvent) {
    evento.preventDefault(); setSalvando(true); setMensagem('')
    try { const salvo = await salvarInfraestrutura({ itens, observacoes }); aoSalvar(salvo); setMensagem('Infraestrutura atualizada e registrada no histórico.') }
    catch (falha) { setMensagem(mensagemDe(falha, 'Não foi possível salvar a infraestrutura.')) }
    finally { setSalvando(false) }
  }
  const alterado=JSON.stringify(itens)!==JSON.stringify(configuracao.itens)||observacoes!==configuracao.observacoes
  return <section className="comercial__infra-secao infra-inventario" aria-labelledby="infra-inventario">
    <form className="comercial__infra-form" onSubmit={salvar} onInvalidCapture={e=>{const linha=(e.target as HTMLElement).closest<HTMLDetailsElement>('details[data-componente]');if(linha){linha.open=true;setAberto(linha.dataset.componente??null)}}}>
      <header className="infra-inventario__topo"><div><h3 id="infra-inventario">Infraestrutura declarada</h3><span className="comercial__nota">{itens.length} componentes · {alterado?'Alterações não salvas':'Inventário registrado'}</span></div><div className="infra-inventario__acoes"><button type="button" onClick={adicionar} disabled={itens.length>=20}>+ Adicionar componente</button><button type="submit" disabled={salvando||!alterado}>{salvando?'Salvando…':'Salvar infraestrutura'}</button></div></header>
      <p className="comercial__nota">Inventário descritivo. Não informe senhas, tokens, chaves, URLs privadas ou dados de clientes.</p>
      <div className="infra-inventario__colunas" aria-hidden="true"><span>Componente</span><span>Categoria</span><span>Provedor</span><span /></div>
      <div className="comercial__infra-itens" aria-label="Componentes da infraestrutura">{itens.map((item) => <details key={item.id} data-componente={item.id} open={aberto===item.id}>
        <summary onClick={e=>{e.preventDefault();setAberto(aberto===item.id?null:item.id)}}><strong>{item.nome}</strong><span>{item.categoria}</span><span>{item.provedor}</span><span className="infra-inventario__editar">Editar</span></summary>
        <fieldset><legend className="infra-inventario__legenda">Editar {item.nome}</legend>
        <label>Categoria<input value={item.categoria} minLength={2} maxLength={60} onChange={(e) => alterar(item.id, 'categoria', e.target.value)} required /></label>
        <label>Componente<input value={item.nome} minLength={2} maxLength={100} onChange={(e) => alterar(item.id, 'nome', e.target.value)} required /></label>
        <label>Provedor ou solução<input value={item.provedor} minLength={2} maxLength={120} onChange={(e) => alterar(item.id, 'provedor', e.target.value)} required /></label>
        <label>Responsabilidade<textarea value={item.descricao} minLength={2} maxLength={300} onChange={(e) => alterar(item.id, 'descricao', e.target.value)} required /></label>
        <button type="button" className="comercial__botao-perigo" disabled={itens.length === 1} onClick={() => setItens((atuais) => atuais.filter((atual) => atual.id !== item.id))}>Remover componente</button>
      </fieldset></details>)}</div>
      <label className="infra-inventario__observacoes">Observações gerais<textarea rows={2} maxLength={1000} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} /></label>
      <p className="comercial__nota">Última edição: {dataEHora(configuracao.atualizadoEm)}</p>
      {mensagem && <p role="status">{mensagem}</p>}
    </form>
  </section>
}

function Swagger() {
  const url = urlDaDocumentacaoApi()
  return <section className="comercial__infra-secao" aria-labelledby="infra-swagger">
    <div className="comercial__swagger-topo"><div><h3 id="infra-swagger">Swagger / OpenAPI</h3><p className="comercial__nota">Contrato vivo da API, gerado pelas rotas do backend.</p></div><a href={url} target="_blank" rel="noreferrer">Abrir em nova aba</a></div>
    <iframe className="comercial__swagger" title="Documentação Swagger da API" src={url} />
  </section>
}
