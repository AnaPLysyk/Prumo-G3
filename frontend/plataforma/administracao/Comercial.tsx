import Desempenho from './desempenho/Desempenho'
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  buscarConfiguracaoPix, buscarModalidadesPagamento, buscarVisaoGeral, editarSiteAutorizado, formatarData, formatarReais, type ModalidadesPagamento,
  lerSiteAutorizado, listarAutorizacoesComerciais, listarPlanosComerciais, listarServicosComerciais, listarUsuarios,
  responderServico, salvarConfiguracaoPix, salvarPlano, criarPlanoPersonalizado,
  type AutorizacaoEdicao, type Plano, type SolicitacaoServico, type StatusSolicitacaoServico, type VisaoGeral,
} from '../assinaturas/assinatura'
import AbaInfraestrutura from './abas/AbaInfraestrutura'
import AbaPagamentos, { usePagamentosComerciais } from './abas/AbaPagamentos'
import AbaSites from './abas/AbaSites'
import AbaUsuarios from './abas/AbaUsuarios'
import AbaHistorico from './abas/AbaHistorico'
import AbaCampanhas from './abas/AbaCampanhas'
import AbaCupons from './abas/AbaCupons'
import AbaComunicacoes from './abas/AbaComunicacoes'
import { mensagemDe } from './rotulos'
import './comercial.css'

type Aba = 'visao-geral' | 'usuarios' | 'sites' | 'planos' | 'pagamentos' | 'servicos' | 'infraestrutura' | 'historico' | 'desempenho' | 'campanhas' | 'cupons' | 'comunicacoes'

const ABAS: Array<{ id: Aba; rotulo: string }> = [
  { id: 'visao-geral', rotulo: 'Visão geral' },
  { id: 'usuarios', rotulo: 'Usuários' },
  { id: 'sites', rotulo: 'Sites' },
  { id: 'desempenho', rotulo: 'Desempenho' },
  { id: 'planos', rotulo: 'Planos' },
  { id: 'campanhas', rotulo: 'Campanhas e avisos' },
  { id: 'cupons', rotulo: 'Cupons' },
  { id: 'comunicacoes', rotulo: 'Comunicações' },
  { id: 'pagamentos', rotulo: 'Pagamentos' },
  { id: 'servicos', rotulo: 'Serviços' },
  { id: 'infraestrutura', rotulo: 'Infraestrutura' },
  { id: 'historico', rotulo: 'Histórico' },
]

export default function Comercial({ aoFechar }: { aoFechar: () => void }) {
  const [aba, setAba] = useState<Aba>('visao-geral')
  const [menuAberto, setMenuAberto] = useState(false)
  const botaoMenu = useRef<HTMLButtonElement>(null)
  const abaAtual = ABAS.find(item => item.id === aba)?.rotulo ?? 'Visão geral'
  const [configurarPix,setConfigurarPix]=useState(false)
  const pagamentos = usePagamentosComerciais()
  const pendentes = pagamentos.clientes?.filter(p => p.status === 'informado' || p.status === 'pendente').length ?? 0
  // Vindo da aba Planos, abre Usuários já filtrado pelo plano escolhido.
  const [planoDosUsuarios, setPlanoDosUsuarios] = useState<string | undefined>()
  const tema = (() => { try { return localStorage.getItem('prumo-tema') === 'claro' ? 'claro' : 'escuro' } catch { return 'escuro' } })()

  function selecionarAba(id: Aba) {
    setPlanoDosUsuarios(undefined)
    setConfigurarPix(false)
    setAba(id)
  }
  function fecharMenu() {
    setMenuAberto(false)
    if (window.matchMedia('(max-width: 900px)').matches) botaoMenu.current?.focus()
  }
  function navegarAbas(evento: KeyboardEvent<HTMLDivElement>) {
    const atual = ABAS.findIndex(item => item.id === aba)
    let proximo: number
    switch (evento.key) {
      case 'ArrowDown':
      case 'ArrowRight': proximo = (atual + 1) % ABAS.length; break
      case 'ArrowUp':
      case 'ArrowLeft': proximo = (atual + ABAS.length - 1) % ABAS.length; break
      case 'Home': proximo = 0; break
      case 'End': proximo = ABAS.length - 1; break
      default: return
    }
    evento.preventDefault()
    const id = ABAS[proximo].id
    selecionarAba(id)
    evento.currentTarget.querySelector<HTMLButtonElement>('[data-aba="'+id+'"]')?.focus()
  }

  return (
    <section className="comercial" data-tema={tema} aria-label="Administrador">
      <header className="comercial__cabecalho" onKeyDown={(evento) => {
        if (evento.key === 'Escape' && menuAberto && window.matchMedia('(max-width: 900px)').matches) {
          evento.preventDefault()
          evento.stopPropagation()
          fecharMenu()
        }
      }}>
        <h2>Administrador</h2>
        <button ref={botaoMenu} type="button" className="comercial__menu" aria-label={menuAberto ? 'Fechar menu de seções' : 'Abrir menu de seções'} aria-expanded={menuAberto} aria-controls="comercial-menu-secoes" onClick={() => setMenuAberto(aberto => !aberto)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          <span>{abaAtual}</span>
          {pendentes > 0 && <span className="comercial__contador" title={`${pendentes} cobranças em aberto`}>{pendentes}</span>}
        </button>
        <div className="comercial__abas" id="comercial-menu-secoes" data-aberto={menuAberto} role="tablist" onKeyDown={navegarAbas} aria-label="Seções do comercial">
          {ABAS.map((item) => (
            <button key={item.id} type="button" role="tab" id={'comercial-aba-'+item.id} data-aba={item.id} aria-selected={aba === item.id} tabIndex={aba === item.id ? 0 : -1} aria-controls="comercial-painel" onClick={() => { selecionarAba(item.id); fecharMenu() }}>{item.rotulo}{item.id === 'pagamentos' && pendentes > 0 && <span className="comercial__contador" title={`${pendentes} cobranças em aberto`}>{pendentes}</span>}</button>
          ))}
        </div>
        <button type="button" className="comercial__fechar" onClick={aoFechar} aria-label="Fechar administrador">×</button>
      </header>
      <div className="comercial__corpo" role="tabpanel" id="comercial-painel" aria-labelledby={'comercial-aba-'+aba} tabIndex={0} data-aba={aba}>
        {aba === 'visao-geral' && <AbaVisaoGeral />}
        {aba === 'usuarios' && <AbaUsuarios key={planoDosUsuarios ?? 'todos'} planoInicial={planoDosUsuarios} />}
        {aba === 'sites' && (
          <>
            <AbaSites />
            <section aria-label="Autorizações de edição">
              <h3 className="comercial__secao">Autorizações de edição</h3>
              <AbaAutorizacoes />
            </section>
          </>
        )}
        {aba === 'planos' && <AbaPlanos aoVerUsuarios={(plano) => { setPlanoDosUsuarios(plano); setAba('usuarios') }} />}
        {aba === 'pagamentos' && (
          <>
            <div hidden={configurarPix}><AbaPagamentos {...pagamentos} aoConfigurarPix={()=>setConfigurarPix(true)} /></div>
            {configurarPix&&<ConfiguracaoPagamentos aoVoltar={()=>setConfigurarPix(false)}/>}
          </>
        )}
        {aba === 'servicos' && <AbaServicos />}
        {aba === 'infraestrutura' && <AbaInfraestrutura />}
        {aba === 'historico' && <AbaHistorico />}
        {aba === 'campanhas' && <AbaCampanhas />}
        {aba === 'cupons' && <AbaCupons />}
        {aba === 'comunicacoes' && <AbaComunicacoes />}
        {aba === 'desempenho' && <Desempenho admin/>}
      </div>
    </section>
  )
}

function AbaVisaoGeral() {
  const [visao, setVisao] = useState<VisaoGeral | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => { buscarVisaoGeral().then(setVisao).catch((falha) => setErro(mensagemDe(falha, 'Não foi possível carregar os indicadores.'))) }, [])
  if (erro) return <p className="comercial__erro" role="alert">{erro}</p>
  if (!visao) return <p>Carregando…</p>
  // Poucos números que importam e uma lista do que precisa de atenção; o resto vira uma linha de resumo.
  const numeros: Array<[string, string]> = [
    ['Receita do mês', formatarReais(visao.receitaDoMesCentavos)],
    ['Recorrente contratada', formatarReais(visao.receitaRecorrenteCentavos)],
    ['Assinaturas ativas', String(visao.assinaturasAtivas)],
    ['Sites publicados', String(visao.sitesPublicados)],
  ]
  const plural = (quantidade: number, singular: string, pluralDoTexto: string) => `${quantidade} ${quantidade === 1 ? singular : pluralDoTexto}`
  const atencao = [
    visao.pagamentosPendentes > 0 && `${plural(visao.pagamentosPendentes, 'cobrança em aberto', 'cobranças em aberto')}`,
    visao.assinaturasVencidas > 0 && `${plural(visao.assinaturasVencidas, 'assinatura vencida', 'assinaturas vencidas')}`,
    visao.trialsVencendoEm7Dias > 0 && `${plural(visao.trialsVencendoEm7Dias, 'período gratuito vence', 'períodos gratuitos vencem')} em 7 dias`,
    visao.contasSuspensas > 0 && `${plural(visao.contasSuspensas, 'conta suspensa', 'contas suspensas')}`,
  ].filter(Boolean) as string[]
  return (
    <>
      <ul className="comercial__kpis" aria-label="Indicadores">
        {numeros.map(([titulo, valor]) => <li key={titulo}><span>{titulo}</span><strong>{valor}</strong></li>)}
      </ul>
      <h3 className="comercial__secao">Precisa de atenção</h3>
      {atencao.length === 0 ? <p className="comercial__nota">Nada pendente.</p> : (
        <ul className="comercial__atencao" aria-label="Precisa de atenção">
          {atencao.map((texto) => <li key={texto}>{texto}</li>)}
        </ul>
      )}
      <p className="comercial__nota" title="Receita do mês: só pagamentos efetivamente recebidos, cortesia não entra. Recorrente: soma mensal das assinaturas ativas.">
        {visao.trialsAtivos} {visao.trialsAtivos === 1 ? 'período gratuito ativo' : 'períodos gratuitos ativos'}. Passe o mouse sobre os valores para ver como são calculados.
      </p>
    </>
  )
}

function AbaPlanos({ aoVerUsuarios }: { aoVerUsuarios: (plano: string) => void }) {
  const [planos, setPlanos] = useState<Plano[] | null>(null)
  const [contagem, setContagem] = useState<Record<string, number>>({})
  const [erro, setErro] = useState('')
  const [criar,setCriar]=useState(false)
  const [novoNome,setNovoNome]=useState('')
  const [origem,setOrigem]=useState('')
  const [novoId,setNovoId]=useState('')
  const [criando,setCriando]=useState(false)
  const [erroCriar,setErroCriar]=useState('')
  async function criarOferta(e:FormEvent){
    e.preventDefault();setCriando(true);setErroCriar('')
    try{const plano=await criarPlanoPersonalizado(origem,novoNome.trim());setPlanos(p=>[...(p??[]),plano]);setNovoId(plano.id);setCriar(false);setNovoNome('')}
    catch(e){setErroCriar(mensagemDe(e,'Não foi possível criar a oferta.'))}finally{setCriando(false)}
  }
  useEffect(() => { listarPlanosComerciais().then(setPlanos).catch((falha) => setErro(mensagemDe(falha, 'Não foi possível carregar os planos.'))) }, [])
  // Quantos usuários estão em cada plano hoje (contas removidas não contam).
  useEffect(() => { listarUsuarios({}).then((resposta) => setContagem(resposta.contagemPorPlano)).catch(() => undefined) }, [])
  if (erro) return <p className="comercial__erro" role="alert">{erro}</p>
  if (!planos) return <p>Carregando…</p>
  return (
    <section className="comercial__planos planos-admin" aria-label="Gestão de planos">
      <header className="planos-admin__topo"><h3>Planos</h3><span className="comercial__nota">{planos.length} planos cadastrados</span><button type="button" onClick={()=>{setCriar(v=>!v);setErroCriar('');setOrigem(planos.find(p=>p.valorCentavos>0)?.id??'')}}>+ Novo plano ou combo</button><a className="planos-admin__link" href="/planos" target="_blank" rel="noopener noreferrer">Ver página pública ↗</a><details className="planos-admin__ajuda"><summary>Regras de contratação</summary><p className="comercial__nota">Assinaturas existentes mantêm o valor, a periodicidade e o limite de sites contratados. As permissões de design e manutenção seguem a configuração atual do plano. Os valores são demonstrativos; nenhuma cobrança real é feita nesta etapa. A criação inicial é combinada e cobrada à parte do valor mensal.</p></details></header>
      {criar&&<form className="planos-admin__criar" onSubmit={criarOferta}>
        <label>Nome da nova oferta<input value={novoNome} onChange={e=>setNovoNome(e.target.value)} minLength={2} maxLength={60} required/></label>
        <label>Usar como base<select value={origem} onChange={e=>setOrigem(e.target.value)} required>{planos.filter(p=>p.valorCentavos>0).map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
        <button type="submit" disabled={criando||!origem||novoNome.trim().length<2}>Criar rascunho</button>
        <button type="button" disabled={criando} onClick={()=>setCriar(false)}>Cancelar</button>
        <small className="comercial__nota">A oferta será criada indisponível. Revise preço, permissões e benefícios antes de ativá-la.</small>
        {erroCriar&&<p role="alert">{erroCriar}</p>}
      </form>}
      <div className="planos-admin__colunas" aria-hidden="true"><span>Plano</span><span>Valor</span><span>Usuários</span><span>Sites / manutenção</span><span>Contratação</span><span>Ações</span></div>
      {planos.map((plano) => <FormularioDoPlano key={plano.id} plano={plano} abrirInicial={plano.id===novoId} usuarios={contagem[plano.id] ?? 0} aoVerUsuarios={() => aoVerUsuarios(plano.id)} />)}
    </section>
  )
}

function FormularioDoPlano({ plano, usuarios, aoVerUsuarios, abrirInicial=false }: { plano: Plano; usuarios: number; aoVerUsuarios: () => void; abrirInicial?:boolean }) {
  const [nome, setNome] = useState(plano.nome)
  const [descricao, setDescricao] = useState(plano.descricao)
  const [valor, setValor] = useState((plano.valorCentavos / 100).toFixed(2))
  const [criacao, setCriacao] = useState(((plano.valorCriacaoCentavos ?? 0) / 100).toFixed(2))
  const [periodicidade, setPeriodicidade] = useState(plano.periodicidade)
  const [limite, setLimite] = useState(plano.limiteSitesPublicados)
  const [manutencao, setManutencao] = useState(plano.limiteManutencao ?? 0)
  const ehCriacao = (item: string) => item.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes('criacao')
  const [design, setDesign] = useState(plano.designDisponivel ?? ((plano.valorCriacaoCentavos ?? 0) > 0 || (plano.servicosInclusos ?? []).some(ehCriacao)))
  const [beneficios, setBeneficios] = useState((plano.servicosInclusos ?? []).join('\n'))
  const listaDeServicos = beneficios.split('\n').map(item => item.trim()).filter(Boolean)
  const beneficiosValidos = listaDeServicos.length <= 8 && listaDeServicos.every(item => item.length >= 2 && item.length <= 60) && new Set(listaDeServicos).size === listaDeServicos.length
  const [cardapio, setCardapio] = useState(plano.cardapioDisponivel !== false)
  const [whatsapp, setWhatsapp] = useState(plano.whatsappDisponivel !== false)
  const [gamificacao,setGamificacao] = useState(plano.gamificacaoDisponivel !== false)
  const [cena3d,setCena3d] = useState(plano.cena3dDisponivel !== false)
  const [efeitos,setEfeitos] = useState(plano.efeitosDisponiveis !== false)
  const [limiteIA,setLimiteIA] = useState(plano.limiteGeracoesIA ?? 0)
  const [disponivel, setDisponivel] = useState(plano.disponivel)
  const [aberto,setAberto]=useState(abrirInicial)
  const [vitrine,setVitrine]=useState(plano.vitrine??{ordem:1000,destaque:'',cor:'#005862',textoBotao:'Começar grátis'})
  const [mensagem, setMensagem] = useState('')
  const [salvando, setSalvando] = useState(false)
  // O servidor só aceita centavos inteiros; a administradora digita em reais.
  const valorCentavos = Math.round(Number(valor.replace(',', '.')) * 100)
  const criacaoCentavos = Math.round(Number(criacao.replace(',', '.')) * 100)
  const gratuito = plano.id === 'gratuito'

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    if (!beneficiosValidos) return
    setSalvando(true)
    setMensagem('')
    try {
      await salvarPlano(plano.id, {
        nome, descricao, valorCentavos, periodicidade, limiteSitesPublicados: limite, disponivel, servicosInclusos: listaDeServicos, vitrine,
        valorCriacaoCentavos: criacaoCentavos, limiteManutencao: manutencao,
        designDisponivel: design, cardapioDisponivel: cardapio, whatsappDisponivel: whatsapp, gamificacaoDisponivel: gamificacao, cena3dDisponivel: cena3d, efeitosDisponiveis: efeitos, limiteGeracoesIA: limiteIA,
      })
      setMensagem('Plano salvo.')
    } catch (falha) {
      setMensagem(mensagemDe(falha, 'Não foi possível salvar o plano.'))
    } finally {
      setSalvando(false)
    }
  }

  const reais = (centavos: number) => (Number.isFinite(centavos) ? (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—')
  const plural = (quantidade: number, singular: string, pluralDe: string) => `${quantidade} ${quantidade === 1 ? singular : pluralDe}`

  return (
    <form className="comercial__plano" data-plano={plano.id} onSubmit={salvar} aria-label={`Plano ${plano.nome}`}>
      <header className="comercial__plano-topo">
        <h3>{nome || plano.nome}</h3>
        <p className="comercial__plano-preco"><strong>{gratuito ? 'Grátis' : reais(valorCentavos)}</strong>{!gratuito && <span>/{periodicidade === 'anual' ? 'ano' : 'mês'}</span>}</p>
        <button type="button" className="comercial__plano-usuarios" onClick={aoVerUsuarios} disabled={usuarios === 0} aria-label="Ver usuários" title="Ver os usuários deste plano">{usuarios} {usuarios === 1 ? 'usuário' : 'usuários'} neste plano</button>
        <span className="planos-admin__limites"><span>{plural(limite,'site','sites')}</span><small>{plural(manutencao,'solicitação','solicitações')}</small></span>
        <span className="comercial__selo planos-admin__estado" data-disponivel={disponivel}>{disponivel?'Disponível':'Indisponível'}</span>
        <button type="button" className="planos-admin__editar" aria-expanded={aberto} aria-controls={'plano-edicao-'+plano.id} onClick={()=>setAberto(v=>!v)}>Editar plano</button>
      </header>
      <div className="planos-admin__detalhe" id={'plano-edicao-'+plano.id} hidden={!aberto}>
      {descricao && <p className="comercial__plano-descricao">{descricao}</p>}
      <ul className="comercial__chips" aria-label="O que o plano inclui">
        <li>{plural(limite, 'site publicado', 'sites publicados')}</li>
        <li>{plural(manutencao, 'solicitação de manutenção', 'solicitações de manutenção')}</li>
        {design && criacaoCentavos > 0 && <li>Criação inicial {reais(criacaoCentavos)}</li>}
        {cardapio && <li>Cardápio interativo</li>}
        {whatsapp && <li>WhatsApp integrado</li>}
        {gamificacao && <li>Missões e gamificação</li>}
        {cena3d && <li>Cenas 3D</li>}
        {efeitos && <li>Cascatas, marcas animadas e partículas</li>}
        {listaDeServicos.map((servico, i) => <li key={i} className="comercial__chips-servico">{servico}</li>)}
      </ul>
        <div className="comercial__editar-campos">
      <label>Nome<input type="text" value={nome} minLength={2} maxLength={60} onChange={(evento) => setNome(evento.target.value)} required /></label>
      <label>Descrição<input type="text" value={descricao} maxLength={300} onChange={(evento) => setDescricao(evento.target.value)} /></label>
      <label>Benefícios exibidos na oferta
        <textarea rows={4} value={beneficios} onChange={e => setBeneficios(e.target.value)} aria-invalid={!beneficiosValidos} aria-describedby={'beneficios-ajuda-'+plano.id} placeholder="Um benefício por linha" />
        <small id={'beneficios-ajuda-'+plano.id}>{listaDeServicos.length}/8 benefícios · 2 a 60 caracteres por linha, sem repetir. O texto não libera recursos; configure as permissões abaixo.</small>
        {!beneficiosValidos && <small role="alert">Revise a quantidade, o tamanho ou os benefícios repetidos.</small>}
      </label>
      <fieldset className="planos-admin__vitrine">
        <legend>Apresentação da vitrine</legend>
        <label>Destaque da oferta<input value={vitrine.destaque} maxLength={40} placeholder="Ex.: Mais escolhido" onChange={e=>setVitrine(v=>({...v,destaque:e.target.value}))}/></label>
        <label>Cor de destaque<input type="color" value={vitrine.cor} onChange={e=>setVitrine(v=>({...v,cor:e.target.value}))}/></label>
        <label>Posição na vitrine<input type="number" min={0} max={1000} step={1} required value={vitrine.ordem} onChange={e=>setVitrine(v=>({...v,ordem:Number(e.target.value)}))}/></label>
        <label>Texto do botão<input value={vitrine.textoBotao} minLength={2} maxLength={40} required onChange={e=>setVitrine(v=>({...v,textoBotao:e.target.value}))}/></label>
      </fieldset>
      <details className="planos-admin__previa">
        <summary>Prévia da oferta</summary>
        <div className="planos-admin__oferta" style={{borderColor:vitrine.cor}}>
          {vitrine.destaque&&<span className="planos-admin__destaque">{vitrine.destaque}</span>}
          <small>{disponivel ? 'Disponível para contratação' : 'Indisponível'}</small>
          <h3>{nome}</h3>
          <strong>{gratuito ? 'Grátis' : reais(valorCentavos)}{!gratuito && <small> / {periodicidade === 'anual' ? 'ano' : 'mês'}</small>}</strong>
          <p>{descricao}</p>
          <ul><li>{plural(limite, 'site publicado', 'sites publicados')}</li>{listaDeServicos.map((item,i) => <li key={i}>{item}</li>)}{listaDeServicos.some(item => /criação personalizada/i.test(item)) && <li>{criacaoCentavos > 0 ? 'Criação inicial: '+reais(criacaoCentavos)+' (cobrada à parte)' : 'Criação inicial: orçamento à parte'}</li>}</ul>
          <span className="planos-admin__cta" style={{borderColor:vitrine.cor}}>{vitrine.textoBotao}</span>
          <small>Simulação de conteúdo. Salve para atualizar a oferta pública.</small>
        </div>
      </details>
      <label>Valor mensal (R$)
        <input type="number" min={0} step="0.01" value={valor} disabled={gratuito} onChange={(evento) => setValor(evento.target.value)} required />
        <small>{Number.isFinite(valorCentavos) ? `${valorCentavos} centavos` : 'Valor inválido'}</small>
      </label>
      <label>Valor de criação inicial (R$)
        <input type="number" min={0} step="0.01" value={criacao} disabled={gratuito || !design} onChange={(evento) => setCriacao(evento.target.value)} required />
        <small>Cobrada à parte do valor mensal; a permissão de design é configurada abaixo.</small>
      </label>
      <label>Periodicidade
        <select value={periodicidade} onChange={(evento) => setPeriodicidade(evento.target.value as 'mensal' | 'anual')}>
          <option value="mensal">Mensal</option>
          <option value="anual">Anual</option>
        </select>
      </label>
      <fieldset className="comercial__permissoes">
        <legend>Permissões do plano</legend>
        <label className="comercial__marcar"><input type="checkbox" checked={cardapio} onChange={e => setCardapio(e.target.checked)} />Publicar cardápio interativo</label>
        <label className="comercial__marcar"><input type="checkbox" checked={whatsapp} onChange={e => setWhatsapp(e.target.checked)} />Publicar componente WhatsApp</label>
        <label className="comercial__marcar"><input type="checkbox" checked={gamificacao} onChange={e=>setGamificacao(e.target.checked)}/>Publicar missões e gamificação</label>
        <label className="comercial__marcar"><input type="checkbox" checked={cena3d} onChange={e=>setCena3d(e.target.checked)}/>Publicar cenas 3D</label>
        <label className="comercial__marcar"><input type="checkbox" checked={efeitos} onChange={e=>setEfeitos(e.target.checked)}/>Publicar cascatas, marcas animadas e partículas</label>
        <label className="comercial__marcar"><input type="checkbox" checked={limiteIA>0} disabled={gratuito} onChange={e=>setLimiteIA(e.target.checked?Math.max(1,limiteIA):0)}/>Geração de conteúdo por IA</label>
        {limiteIA>0&&<label>Tentativas de IA por mês<input type="number" min={1} max={100} required value={limiteIA} onChange={e=>setLimiteIA(Number(e.target.value))}/></label>}
        <small>IA depende de ativação no servidor e orçamento do provedor. Cada tentativa encaminhada conta na cota mensal UTC.</small>
        <small>Essas permissões são conferidas ao publicar ou republicar. Não apagam rascunhos nem retiram sites existentes do ar.</small>
        <label className="comercial__marcar"><input type="checkbox" checked={limite > 0} onChange={e => setLimite(e.target.checked ? Math.max(1, limite) : 0)} />Publicar sites</label>
        {limite > 0 && <label>Limite de sites publicados<input type="number" min={1} max={5} value={limite} onChange={e => setLimite(Number(e.target.value))} required /></label>}
        <label className="comercial__marcar"><input type="checkbox" checked={design} disabled={gratuito} onChange={e => setDesign(e.target.checked)} />Solicitar criação e design pela equipe</label>
        <label className="comercial__marcar"><input type="checkbox" checked={manutencao > 0} disabled={gratuito} onChange={e => setManutencao(e.target.checked ? Math.max(1, manutencao) : 0)} />Solicitar manutenção</label>
        {manutencao > 0 && <label>Limite de solicitações de manutenção<input type="number" min={1} max={50} value={manutencao} onChange={e => setManutencao(Number(e.target.value))} required /></label>}
        <small>Publicação segue o limite contratado. Serviços dependem da assinatura vigente e da configuração do plano. Rascunhos e acesso administrativo seguem regras próprias.</small>
      </fieldset>
      <label className="comercial__marcar"><input type="checkbox" checked={disponivel} onChange={(evento) => setDisponivel(evento.target.checked)} />Disponível para contratação</label>
        <button type="submit" disabled={salvando || !beneficiosValidos || !Number.isFinite(valorCentavos) || !Number.isFinite(criacaoCentavos)}>{salvando ? 'Salvando…' : 'Salvar plano'}</button>
        </div>
      </div>
      {mensagem && <p role="status">{mensagem}</p>}
    </form>
  )
}

const STATUS_DA_SOLICITACAO: Record<StatusSolicitacaoServico, string> = {
  solicitado: 'Solicitado', em_andamento: 'Em andamento', concluido: 'Concluído', cancelado: 'Cancelado',
}
const TIPO_DO_SERVICO = { design: 'Criação/design', manutencao: 'Manutenção' } as const
// Mesmas transições que o servidor aceita; concluído e cancelado são estados finais.
type StatusDeResposta = 'em_andamento' | 'concluido' | 'cancelado'
const PROXIMOS_STATUS: Record<StatusSolicitacaoServico, StatusDeResposta[]> = {
  solicitado: ['em_andamento', 'concluido', 'cancelado'], em_andamento: ['concluido', 'cancelado'], concluido: [], cancelado: [],
}

function AbaServicos() {
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoServico[] | null>(null)
  const [erro, setErro] = useState('')
  const carregar = useCallback(() => {
    listarServicosComerciais().then(setSolicitacoes).catch((falha) => setErro(mensagemDe(falha, 'Não foi possível carregar as solicitações.')))
  }, [])
  useEffect(carregar, [carregar])
  if (erro) return <p className="comercial__erro" role="alert">{erro}</p>
  if (!solicitacoes) return <p>Carregando…</p>
  return (
    <>
      <p className="comercial__nota">Responder não edita o site: a edição depende de autorização explícita da dona. Concluído e cancelado são estados finais.</p>
      {solicitacoes.length === 0 ? <p>Nenhuma solicitação de serviço ainda.</p> : (
        <ul className="comercial__clientes" aria-label="Solicitações de serviço">
          {solicitacoes.map((solicitacao) => <LinhaDaSolicitacao key={solicitacao.id} solicitacao={solicitacao} aoMudar={carregar} />)}
        </ul>
      )}
    </>
  )
}

function LinhaDaSolicitacao({ solicitacao, aoMudar }: { solicitacao: SolicitacaoServico; aoMudar: () => void }) {
  const [status, setStatus] = useState('')
  const [resposta, setResposta] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const proximos = PROXIMOS_STATUS[solicitacao.status]

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setOcupado(true)
    setMensagem('')
    try {
      await responderServico(solicitacao.id, {
        ...(status ? { status: status as StatusDeResposta } : {}),
        ...(resposta.trim() ? { resposta: resposta.trim() } : {}),
      })
      setStatus('')
      setResposta('')
      aoMudar()
    } catch (falha) {
      setMensagem(mensagemDe(falha, 'Não foi possível responder.'))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <li>
      <details className="comercial__cliente">
        <summary>
          <span className="comercial__cliente-nome"><strong>{solicitacao.cliente?.nome ?? 'Conta removida'}</strong><small>{solicitacao.cliente?.email ?? '—'}</small></span>
          <span>{solicitacao.endereco}</span>
          <span>{TIPO_DO_SERVICO[solicitacao.tipo]}</span>
          <span className="comercial__selo">{STATUS_DA_SOLICITACAO[solicitacao.status]}</span>
          <span>{formatarData(solicitacao.criadaEm)}</span>
          <span>{solicitacao.respondidaEm ? `Respondida ${formatarData(solicitacao.respondidaEm)}` : '—'}</span>
        </summary>
        <div className="comercial__detalhe">
          <h3>Pedido</h3>
          <p>{solicitacao.descricao}</p>
          {solicitacao.resposta && <p><strong>Resposta:</strong> {solicitacao.resposta}</p>}
          {proximos.length > 0 && (
            <form onSubmit={enviar} aria-label={`Responder solicitação de ${TIPO_DO_SERVICO[solicitacao.tipo]}`}>
              <label>Status
                <select value={status} onChange={(evento) => setStatus(evento.target.value)}>
                  <option value="">Manter "{STATUS_DA_SOLICITACAO[solicitacao.status]}"</option>
                  {proximos.map((opcao) => <option key={opcao} value={opcao}>{STATUS_DA_SOLICITACAO[opcao]}</option>)}
                </select>
              </label>
              <label>Resposta para a cliente
                <textarea minLength={2} maxLength={1000} value={resposta} onChange={(evento) => setResposta(evento.target.value)} />
              </label>
              <button type="submit" disabled={ocupado || (!status && resposta.trim().length < 2)}>{ocupado ? 'Enviando…' : 'Responder'}</button>
              {mensagem && <p className="comercial__erro" role="alert">{mensagem}</p>}
            </form>
          )}
        </div>
      </details>
    </li>
  )
}

const SITUACAO_DA_AUTORIZACAO = { ativa: 'Ativa', vencida: 'Vencida', revogada: 'Revogada' } as const

function AbaAutorizacoes() {
  const [autorizacoes, setAutorizacoes] = useState<AutorizacaoEdicao[] | null>(null)
  const [erro, setErro] = useState('')
  const carregar = useCallback(() => {
    listarAutorizacoesComerciais().then(setAutorizacoes).catch((falha) => setErro(mensagemDe(falha, 'Não foi possível carregar as autorizações.')))
  }, [])
  useEffect(carregar, [carregar])
  if (erro) return <p className="comercial__erro" role="alert">{erro}</p>
  if (!autorizacoes) return <p>Carregando…</p>
  return (
    <>
      <p className="comercial__nota">Só é possível ler ou editar um site com autorização ativa da dona, dentro do prazo. Cada edição fica registrada no histórico e a dona é avisada por e-mail.</p>
      {autorizacoes.length === 0 ? <p>Nenhuma autorização de edição ainda.</p> : (
        <ul className="comercial__clientes" aria-label="Autorizações de edição">
          {autorizacoes.map((autorizacao) => <LinhaDaAutorizacao key={autorizacao.id} autorizacao={autorizacao} />)}
        </ul>
      )}
    </>
  )
}

function LinhaDaAutorizacao({ autorizacao }: { autorizacao: AutorizacaoEdicao }) {
  const situacao = autorizacao.situacao ?? (autorizacao.revogadaEm ? 'revogada' : new Date(autorizacao.prazoEm).getTime() <= Date.now() ? 'vencida' : 'ativa')
  const [revisao, setRevisao] = useState<number | null>(null)
  const [publicado, setPublicado] = useState(false)
  const [conteudoJson, setConteudoJson] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [tomDaMensagem, setTomDaMensagem] = useState<'erro' | 'ok'>('erro')
  const [ocupado, setOcupado] = useState(false)

  async function carregarConteudo() {
    setOcupado(true)
    setMensagem('')
    try {
      const site = await lerSiteAutorizado(autorizacao.endereco)
      setRevisao(site.revisao)
      setPublicado(site.publicado)
      setConteudoJson(JSON.stringify(site.conteudo, null, 2))
    } catch (falha) {
      setTomDaMensagem('erro')
      setMensagem(mensagemDe(falha, 'Não foi possível carregar o site.'))
    } finally {
      setOcupado(false)
    }
  }

  async function salvar(publicar: boolean) {
    let conteudo: Record<string, unknown>
    try {
      conteudo = JSON.parse(conteudoJson) as Record<string, unknown>
    } catch {
      setTomDaMensagem('erro')
      setMensagem('O conteúdo não é um JSON válido. Corrija antes de salvar.')
      return
    }
    if (revisao === null) return
    setOcupado(true)
    setMensagem('')
    try {
      const salvo = await editarSiteAutorizado(autorizacao.endereco, { revisaoEsperada: revisao, conteudo, publicado: publicar })
      setRevisao(salvo.revisao)
      setPublicado(publicar)
      setTomDaMensagem('ok')
      setMensagem(publicar ? 'Site salvo e publicado. A dona foi avisada e o histórico registrou a edição.' : 'Rascunho salvo. A dona foi avisada e o histórico registrou a edição.')
    } catch (falha) {
      setTomDaMensagem('erro')
      setMensagem(mensagemDe(falha, 'Não foi possível salvar o site.'))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <li>
      <details className="comercial__cliente">
        <summary>
          <span className="comercial__cliente-nome"><strong>{autorizacao.cliente?.nome ?? 'Conta removida'}</strong><small>{autorizacao.cliente?.email ?? '—'}</small></span>
          <span>{autorizacao.endereco}</span>
          <span>Até {formatarData(autorizacao.prazoEm)}</span>
          <span className="comercial__selo">{SITUACAO_DA_AUTORIZACAO[situacao]}</span>
          <span>{formatarData(autorizacao.criadaEm)}</span>
          <span>{autorizacao.revogadaEm ? `Revogada ${formatarData(autorizacao.revogadaEm)}` : '—'}</span>
        </summary>
        <div className="comercial__detalhe">
          {situacao === 'ativa' ? (
            <>
              <button type="button" disabled={ocupado} onClick={carregarConteudo}>{ocupado && revisao === null ? 'Carregando…' : 'Carregar conteúdo do site'}</button>
              {revisao !== null && (
                <>
                  <p className="comercial__nota">Revisão {revisao} · {publicado ? 'publicado' : 'rascunho'}. O servidor confere a autorização de novo a cada salvamento.</p>
                  <label>Conteúdo (JSON)
                    <textarea rows={12} value={conteudoJson} disabled={ocupado} onChange={(evento) => setConteudoJson(evento.target.value)} />
                  </label>
                  <div className="comercial__acoes">
                    <button type="button" disabled={ocupado} onClick={() => salvar(false)}>Salvar rascunho</button>
                    <button type="button" disabled={ocupado} onClick={() => salvar(true)}>Salvar e publicar</button>
                  </div>
                </>
              )}
            </>
          ) : (
            <p className="comercial__nota">Sem autorização ativa: a leitura e a edição deste site estão bloqueadas pelo servidor.</p>
          )}
          {mensagem && <p className={tomDaMensagem === 'ok' ? 'comercial__nota' : 'comercial__erro'} role={tomDaMensagem === 'ok' ? 'status' : 'alert'}>{mensagem}</p>}
        </div>
      </details>
    </li>
  )
}

function ConfiguracaoPagamentos({aoVoltar}:{aoVoltar:()=>void}){
  const [modalidade,setModalidade]=useState<'manual'|'asaas'>('manual')
  return <section className="pagamentos__pix" aria-label="Configuração de pagamentos">
    <header className="pagamentos__topo"><h3>Modalidades de pagamento</h3><button type="button" onClick={aoVoltar}>Voltar às cobranças</button></header>
    <nav className="pagamentos__modalidades" aria-label="Modalidades de pagamento">
      <button type="button" aria-pressed={modalidade==='manual'} onClick={()=>setModalidade('manual')}>Pix manual <small>Modalidade atual</small></button>
      <button type="button" aria-pressed={modalidade==='asaas'} onClick={()=>setModalidade('asaas')}>Automático · Asaas <small>Em preparação</small></button>
    </nav>
    <div hidden={modalidade!=='manual'}><AbaPix/></div>
    {modalidade==='asaas'&&<ConfiguracaoAsaas/>}
  </section>
}

function ConfiguracaoAsaas(){
  const [dados,setDados]=useState<ModalidadesPagamento|null>(null)
  const [erro,setErro]=useState('')
  const consultar=useCallback(()=>{setErro('');void buscarModalidadesPagamento().then(setDados).catch(e=>setErro(mensagemDe(e,'Não foi possível consultar a preparação do Asaas.')))},[])
  useEffect(consultar,[consultar])
  const asaas=dados?.asaas
  const estado=(v:boolean|undefined)=>v===undefined?'Não consultado':v?'Informado no servidor · não verificado':'Pendente'
  return <section className="pagamentos__asaas" aria-label="Configuração Asaas">
    <h4>Integração automática</h4>
    <p className="comercial__nota">Preparação da integração. Nenhuma cobrança é enviada ao Asaas nesta versão. O Pix manual permanece como modalidade atual.</p>
    <dl className="pagamentos__config-lista">
      <div><dt>Ambiente <code>ASAAS_AMBIENTE</code></dt><dd>{asaas?.ambiente==='sandbox'?'Sandbox (testes)':asaas?.ambiente==='producao'?'Produção · não ativada':asaas?'Não configurado':'Não consultado'}</dd></div>
      <div><dt>Chave da API <code>ASAAS_API_KEY</code></dt><dd>{estado(asaas?.chaveConfigurada)}</dd></div>
      <div><dt>Token do webhook <code>ASAAS_WEBHOOK_TOKEN</code></dt><dd>{estado(asaas?.webhookConfigurado)}</dd></div>
      <div><dt>Checkout e integração</dt><dd>Implementação e homologação pendentes</dd></div>
    </dl>
    {erro&&<p role="alert" className="comercial__erro">{erro}</p>}
    <div className="comercial__acoes"><button type="button" onClick={consultar}>Atualizar situação</button><button type="button" disabled>Ativar automático</button></div>
    <h4>Preparar no ambiente de testes</h4>
    <ol><li>Criar conta Sandbox do Asaas.</li><li>Configurar as variáveis privadas no servidor Render: ambiente sandbox, chave de API e token de autenticação de webhook. Não inserir segredos no checkout ou no navegador.</li><li>Implementar criação de checkout por cobrança, retorno de navegação e confirmação autenticada por webhook, com deduplicação de eventos.</li><li>Validar cobranças, cancelamento, expiração e liberação da assinatura antes da ativação.</li></ol>
    <h4>Checkout futuro</h4><p className="comercial__nota">Resumo do plano, preço e identificação visual do Prumo G3 antes de encaminhar o cliente ao checkout hospedado. Pix e cartão poderão ser disponibilizados conforme a integração homologada. Retornar do checkout não confirma recebimento.</p>
    <div className="comercial__acoes"><a className="comercial__link" href="https://docs.asaas.com/docs/sandbox" target="_blank" rel="noreferrer">Sandbox Asaas</a><a className="comercial__link" href="https://docs.asaas.com/docs/checkout-asaas" target="_blank" rel="noreferrer">Documentação do checkout</a></div>
  </section>
}

function AbaPix() {
  const [chave, setChave] = useState('')
  const [nomeRecebedor, setNomeRecebedor] = useState('')
  const [cidade, setCidade] = useState('')
  const [qrCode, setQrCode] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [salvando, setSalvando] = useState(false)
  useEffect(() => {
    buscarConfiguracaoPix().then((pix) => {
      setChave(pix.chave); setNomeRecebedor(pix.nomeRecebedor); setCidade(pix.cidade ?? ''); setQrCode(pix.qrCode)
    }).catch((falha) => setMensagem(mensagemDe(falha, 'Não foi possível carregar o Pix.')))
  }, [])
  async function salvar(evento: FormEvent) {
    evento.preventDefault(); setSalvando(true); setMensagem('')
    try {
      await salvarConfiguracaoPix({ chave, nomeRecebedor, cidade, qrCode })
      setMensagem('Configuração Pix salva e registrada no histórico.')
    } catch (falha) { setMensagem(mensagemDe(falha, 'Não foi possível salvar o Pix.')) }
    finally { setSalvando(false) }
  }
  return (
    <form className="comercial__plano pagamentos__pix-form" onSubmit={salvar} aria-label="Configuração Pix">
      <p className="comercial__nota">Esta etapa não realiza cobranças. O QR com valor e txid é gerado por cobrança a partir destes dados; a confirmação continua manual, com referência bancária.</p>
      <label>Nome do recebedor<input value={nomeRecebedor} minLength={2} maxLength={120} onChange={(evento) => setNomeRecebedor(evento.target.value)} required /></label>
      <label>Chave Pix (prefira aleatória)<input value={chave} minLength={3} maxLength={200} onChange={(evento) => setChave(evento.target.value)} required /></label>
      <label>Cidade do recebedor<input value={cidade} minLength={2} maxLength={60} onChange={(evento) => setCidade(evento.target.value)} required /></label>
      <label>QR Code personalizado (opcional — URL HTTPS ou data URL)<textarea value={qrCode} onChange={(evento) => setQrCode(evento.target.value)} /></label>
      {qrCode && <img className="comercial__qr" src={qrCode} alt="Prévia do QR Code Pix" />}
      <button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar Pix'}</button>
      {mensagem && <p role="status">{mensagem}</p>}
    </form>
  )
}
