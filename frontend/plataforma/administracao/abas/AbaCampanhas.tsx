import { useEffect, useState, type FormEvent } from 'react'
import { buscarCampanhaComercial, salvarCampanhaComercial, type CampanhaComercial } from '../../assinaturas/assinatura'
import { mensagemDe } from '../rotulos'

const inicial: CampanhaComercial = { ativa: false, titulo: '', mensagem: '', cor: '#005862', inicio: '', fim: '', exibirPlanos: true, exibirConta: false }
const dataLocal = (iso: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0,16)
}

export default function AbaCampanhas() {
  const [dados, setDados] = useState<CampanhaComercial | null>(null)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')
  const [salvando, setSalvando] = useState(false)
  useEffect(() => { buscarCampanhaComercial().then(r => setDados(r.campanha ?? inicial)).catch(e => setErro(mensagemDe(e,'Não foi possível carregar a campanha.'))) }, [])
  if (!dados) return <p role={erro?'alert':'status'}>{erro || 'Carregando campanha…'}</p>
  const atualizar = <K extends keyof CampanhaComercial,>(campo: K, valor: CampanhaComercial[K]) => { setDados(d => d ? {...d,[campo]:valor} : d); setSucesso('') }
  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!dados) return
    setSalvando(true); setErro(''); setSucesso('')
    try { setDados(await salvarCampanhaComercial(dados)); setSucesso('Campanha salva.') }
    catch (e) { setErro(mensagemDe(e,'Não foi possível salvar a campanha.')) }
    finally { setSalvando(false) }
  }
  const periodoInvalido = Boolean(dados.inicio && dados.fim && Date.parse(dados.inicio)>=Date.parse(dados.fim))
  const estado = !dados.ativa ? 'Desativada' : periodoInvalido ? 'Período inválido' : dados.inicio && Date.parse(dados.inicio)>Date.now() ? 'Agendada' : dados.fim && Date.parse(dados.fim)<=Date.now() ? 'Encerrada' : 'Ativa'
  return <section className="campanhas-admin" aria-label="Campanhas e avisos">
    <header className="planos-admin__topo"><h3>Campanhas e avisos</h3><span className="admin-status" data-estado={estado}>{estado}</span><span className="comercial__nota">Uma campanha por vez</span><a className="planos-admin__link" href="/planos" target="_blank" rel="noopener noreferrer">Ver página pública</a></header>
    <form className="campanhas-admin__editor" onSubmit={salvar}>
      <div className="campanhas-admin__campos">
        <h4 className="admin-form-titulo">Conteúdo do banner</h4>
        <label>Título<input value={dados.titulo} maxLength={100} onChange={e=>atualizar('titulo',e.target.value)} required={dados.ativa}/></label>
        <label>Mensagem<textarea rows={4} value={dados.mensagem} maxLength={500} onChange={e=>atualizar('mensagem',e.target.value)} required={dados.ativa}/></label>
        <label className="admin-cor">Cor de destaque<span><input type="color" value={dados.cor} onChange={e=>atualizar('cor',e.target.value)}/><code>{dados.cor}</code></span></label>
        <h4 className="admin-form-titulo">Vigência e publicação</h4>
        <div className="campanhas-admin__datas">
          <label>Início (horário local)<input type="datetime-local" value={dataLocal(dados.inicio)} onChange={e=>atualizar('inicio',e.target.value?new Date(e.target.value).toISOString():'')}/></label>
          <label>Fim (horário local)<input type="datetime-local" value={dataLocal(dados.fim)} onChange={e=>atualizar('fim',e.target.value?new Date(e.target.value).toISOString():'')}/></label>
        </div>
        <fieldset><legend>Onde mostrar</legend>
          <label className="comercial__marcar"><input type="checkbox" checked={dados.exibirPlanos} onChange={e=>atualizar('exibirPlanos',e.target.checked)}/> Página pública de planos</label>
          <label className="comercial__marcar"><input type="checkbox" checked={dados.exibirConta} onChange={e=>atualizar('exibirConta',e.target.checked)}/> Minha assinatura (clientes)</label>
          <label className="comercial__marcar"><input type="checkbox" checked={dados.ativa} onChange={e=>atualizar('ativa',e.target.checked)}/> Ativar campanha</label>
        </fieldset>
        {periodoInvalido && <p role="alert">O fim deve ser posterior ao início.</p>}
        <button type="submit" disabled={salvando || periodoInvalido || (dados.ativa && (!dados.titulo.trim() || !dados.mensagem.trim() || !(dados.exibirPlanos || dados.exibirConta)))}>{salvando?'Salvando…':'Salvar campanha'}</button>
        {erro && <p role="alert">{erro}</p>}{sucesso && <p role="status">{sucesso}</p>}
      </div>
      <div className="campanhas-admin__previa">
        <header className="admin-previa-topo"><h4>Prévia do banner</h4><span className="comercial__nota">Ao vivo</span></header><div className="admin-previa-canais"><span data-ativo={dados.exibirPlanos}>Página de planos</span><span data-ativo={dados.exibirConta}>Minha assinatura</span></div>
        <div className="aviso-comercial" aria-label="Prévia da campanha" style={{borderColor:dados.cor}}><strong>{dados.titulo || 'Título da campanha'}</strong><p>{dados.mensagem || 'Sua mensagem será exibida aqui.'}</p></div>
        <p className="comercial__nota">Somente exibição no sistema. Não envia mensagens externas nem altera valores de pagamento.</p>
      </div>
    </form>
  </section>
}
