import { useCallback, useEffect, useState } from 'react'
import {
  definirPapelDaConta, formatarData, listarAdministradores, listarPlanosComerciais, listarUsuarios,
  type Administradora, type ClienteComercial, type FiltroDeUsuarios, type PaginaDe, type Plano,
} from '../../assinaturas/assinatura'
import LinhaDoCliente from '../LinhaDoCliente'
import { mensagemDe, SITUACAO, STATUS_DA_CONTA } from '../rotulos'

type Resultado = PaginaDe<ClienteComercial> & { contagemPorPlano: Record<string, number> }

// Todas as contas cadastradas, com busca, filtros e paginação feitos no servidor.
export default function AbaUsuarios({ planoInicial }: { planoInicial?: string }) {
  const [filtro, setFiltro] = useState<FiltroDeUsuarios>({ plano: planoInicial, pagina: 1 })
  const [busca, setBusca] = useState('')
  const [planos, setPlanos] = useState<Plano[]>([])
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [erro, setErro] = useState('')
  const [administradoras, setAdministradoras] = useState<Administradora[]>([])
  const [avisoDasAdministradoras, setAvisoDasAdministradoras] = useState('')

  useEffect(() => { listarPlanosComerciais().then(setPlanos).catch(() => undefined) }, [])
  // A busca por texto espera a pessoa parar de digitar, para não chamar a API a cada letra.
  useEffect(() => {
    const espera = setTimeout(() => setFiltro((atual) => (atual.busca === (busca || undefined) ? atual : { ...atual, busca: busca || undefined, pagina: 1 })), 300)
    return () => clearTimeout(espera)
  }, [busca])

  const carregar = useCallback(() => {
    setErro('')
    listarUsuarios(filtro).then(setResultado).catch((falha) => setErro(mensagemDe(falha, 'Não foi possível carregar os usuários.')))
  }, [filtro])
  useEffect(carregar, [carregar])

  const carregarAdministradoras = useCallback(() => { listarAdministradores().then(setAdministradoras).catch(() => undefined) }, [])
  useEffect(carregarAdministradoras, [carregarAdministradoras])
  const aposMudanca = () => { carregar(); carregarAdministradoras() }

  // Desmarcar exige o motivo (fica no histórico com o nome de quem fez). A conta é desconectada e volta a ser cliente.
  async function removerAdministracao(conta: Administradora) {
    const motivo = window.prompt(`Por que ${conta.nome} deixa de ser administrador(a)? (mínimo de 5 caracteres)`)?.trim()
    if (!motivo) return
    setAvisoDasAdministradoras('')
    try {
      await definirPapelDaConta(conta.id, 'usuario', motivo)
      setAvisoDasAdministradoras(`${conta.nome} deixou de ser administrador(a) e voltou para a lista de usuários, com assinatura e pagamento.`)
      aposMudanca()
    } catch (falha) {
      setAvisoDasAdministradoras(mensagemDe(falha, 'Não foi possível alterar o papel.'))
    }
  }

  const mudar = (campo: keyof FiltroDeUsuarios, valor: string) => setFiltro((atual) => ({ ...atual, [campo]: valor || undefined, pagina: 1 }))

  return (
    <section className="comercial__usuarios usuarios-admin" aria-label="Gestão de usuários">
      <section className="comercial__administradoras" aria-label="Administradores">
        <header className="usuarios-admin__titulo"><h3>Administradores</h3><span className="comercial__nota">{administradoras.length} · Acesso ao Comercial, sem assinatura</span></header>
        <ul>
          {administradoras.map((conta) => (
            <li key={conta.id}>
              <span><strong>{conta.nome}</strong> <small>{conta.email} · desde {formatarData(conta.criadoEm)}</small></span>
              {conta.principal ? <span className="comercial__selo comercial__selo--assinatura">Principal</span> : <button type="button" onClick={() => void removerAdministracao(conta)} aria-label={`Remover administração de ${conta.nome}`}>Remover administração</button>}
            </li>
          ))}
        </ul>
        {avisoDasAdministradoras && <p role="status" className="comercial__nota">{avisoDasAdministradoras}</p>}
      </section>

      <header className="usuarios-admin__topo"><div className="usuarios-admin__titulo"><h3>Usuários</h3><span className="comercial__nota" aria-live="polite">{resultado ? `${resultado.total} contas` : 'Carregando…'}</span></div>
      <form className="usuarios-admin__filtros" role="search" aria-label="Filtrar usuários" onSubmit={(evento) => evento.preventDefault()}>
        <input type="search" aria-label="Buscar por nome ou e-mail" placeholder="Buscar nome ou e-mail" value={busca} onChange={(evento) => setBusca(evento.target.value)} maxLength={120} />
          <select aria-label="Plano" value={filtro.plano ?? ''} onChange={(evento) => mudar('plano', evento.target.value)}>
            <option value="">Todos os planos</option>
            {planos.map((plano) => <option key={plano.id} value={plano.id}>{plano.nome}{resultado?.contagemPorPlano[plano.id] ? ` (${resultado.contagemPorPlano[plano.id]})` : ''}</option>)}
          </select>
          <select aria-label="Conta" value={filtro.statusDaConta ?? ''} onChange={(evento) => mudar('statusDaConta', evento.target.value)}>
            <option value="">Ativas e bloqueadas</option>
            {Object.entries(STATUS_DA_CONTA).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
          </select>
        <details className="comercial__mais-filtros">
          <summary>Mais filtros</summary>
          <div className="comercial__filtros">
        <label>Assinatura
          <select value={filtro.situacao ?? ''} onChange={(evento) => mudar('situacao', evento.target.value)}>
            <option value="">Todas</option>
            {Object.entries(SITUACAO).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
          </select>
        </label>
        <label>Vencimento
          <select value={filtro.vencimento ?? ''} onChange={(evento) => mudar('vencimento', evento.target.value)}>
            <option value="">Qualquer</option>
            <option value="vencidos">Já venceu</option>
            <option value="vencem_em_7_dias">Vence em 7 dias</option>
          </select>
        </label>
          </div>
        </details>
        <button type="button" aria-label="Limpar filtros de usuários" onClick={()=>{setBusca('');setFiltro({pagina:1})}}>Limpar</button>
      </form></header>

      {erro && <p className="comercial__erro" role="alert">{erro} <button type="button" onClick={carregar}>Tentar de novo</button></p>}
      {!resultado && !erro && <p>Carregando…</p>}
      {resultado && (
        <>

          {resultado.itens.length === 0 ? <p>Nenhuma conta encontrada com esses filtros.</p> : (
            <><div className="usuarios-admin__colunas" aria-hidden="true"><span>Nome / e-mail</span><span>Plano</span><span>Situação</span><span/></div><ul className="comercial__clientes" aria-label="Usuários">
              {resultado.itens.map((cliente) => <LinhaDoCliente key={cliente.id} cliente={cliente} aoMudar={aposMudanca} />)}
            </ul></>
          )}
          <nav className="comercial__paginacao" aria-label="Paginação">
            <button type="button" disabled={resultado.pagina <= 1} onClick={() => setFiltro((atual) => ({ ...atual, pagina: resultado.pagina - 1 }))}>Anterior</button>
            <span>Página {resultado.pagina} de {resultado.totalDePaginas}</span>
            <button type="button" disabled={resultado.pagina >= resultado.totalDePaginas} onClick={() => setFiltro((atual) => ({ ...atual, pagina: resultado.pagina + 1 }))}>Próxima</button>
          </nav>
        </>
      )}
    </section>
  )
}
