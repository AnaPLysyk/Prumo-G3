import { useRef, useState } from 'react'
import { origemApi } from '../../../compartilhado/chamadas-ao-servidor/origem-da-api'
import { enviarMidia } from '../midia/api-de-midia'
import { comOrigemDaApi, referenciaDaMidia } from '../../../sites-gerados/midia/endereco-de-midia'
import { comIdsEstaveis, escreverPessoa, lerPessoa } from '../../../sites-gerados/documento-do-site/equipe-e-agenda'

interface Props { itens: readonly string[]; aoMudar: (itens: string[]) => void; aoErrar: (mensagem: string) => void }

// Pessoas da equipe uma a uma: foto (enviada direto para o banco), nome, função e link. O nome, a ordem e a foto valem
// também para a agenda de atendimento (no site e no Desempenho).
export default function PainelDaEquipe({ itens, aoMudar, aoErrar }: Props) {
  const [enviando, definirEnviando] = useState<number | null>(null)
  const seletor = useRef<HTMLInputElement>(null)
  const alvo = useRef(-1)
  // O id sai do nome atual antes de qualquer edição: renomear depois não troca a pessoa (nem os agendamentos dela).
  const pessoas = comIdsEstaveis(itens).map(lerPessoa)
  const gravar = (proximas: ReturnType<typeof lerPessoa>[]) => aoMudar(comIdsEstaveis(proximas.map(escreverPessoa)).slice(0, 100))
  const alterar = (posicao: number, parte: Partial<ReturnType<typeof lerPessoa>>) => gravar(pessoas.map((pessoa, i) => (i === posicao ? { ...pessoa, ...parte } : pessoa)))
  const mover = (posicao: number, passo: -1 | 1) => {
    const destino = posicao + passo
    if (destino < 0 || destino >= pessoas.length) return
    const copia = [...pessoas]
    ;[copia[posicao], copia[destino]] = [copia[destino], copia[posicao]]
    gravar(copia)
  }
  async function escolherFoto(arquivo: File | undefined) {
    const posicao = alvo.current
    if (!arquivo || posicao < 0) return
    if (!/^image\/(png|jpeg|webp|gif)$/.test(arquivo.type)) { aoErrar('Use uma imagem PNG, JPG, WebP ou GIF.'); return }
    definirEnviando(posicao)
    try {
      const { midia } = await enviarMidia(arquivo)
      alterar(posicao, { foto: referenciaDaMidia(midia) })
      aoErrar('')
    } catch (falha) {
      aoErrar(falha instanceof Error ? falha.message : 'Não foi possível enviar a foto.')
    } finally {
      definirEnviando(null)
    }
  }
  return (
    <fieldset className="campo equipe-painel">
      <legend>Pessoas da equipe</legend>
      <p className="campo__ajuda">Nome, ordem e foto também valem na agenda de atendimento.</p>
      <input ref={seletor} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden aria-label="Escolher foto da pessoa" onChange={(evento) => { const arquivo = evento.target.files?.[0]; evento.target.value = ''; void escolherFoto(arquivo) }} />
      <ul className="equipe-painel__lista">
        {pessoas.map((pessoa, posicao) => (
          <li key={pessoa.id || posicao} className="equipe-painel__pessoa" data-pessoa={posicao}>
            <button type="button" className="equipe-painel__foto" aria-label={`${pessoa.foto ? 'Trocar' : 'Adicionar'} foto de ${pessoa.nome || 'pessoa'}`} disabled={enviando !== null}
              onClick={() => { alvo.current = posicao; seletor.current?.click() }}>
              {pessoa.foto ? <img src={comOrigemDaApi(pessoa.foto, origemApi)} alt="" /> : <span aria-hidden="true">{(pessoa.nome[0] ?? '+').toUpperCase()}</span>}
              <small>{enviando === posicao ? 'Enviando…' : pessoa.foto ? 'Trocar foto' : 'Adicionar foto'}</small>
            </button>
            <div className="equipe-painel__dados">
              <label>Nome<input value={pessoa.nome} maxLength={80} onChange={(evento) => alterar(posicao, { nome: evento.target.value })} /></label>
              <label>Função<input value={pessoa.funcao} maxLength={80} onChange={(evento) => alterar(posicao, { funcao: evento.target.value })} /></label>
              <label>Link do perfil (opcional)<input value={pessoa.link} maxLength={300} placeholder="https://..." onChange={(evento) => alterar(posicao, { link: evento.target.value })} /></label>
            </div>
            <div className="equipe-painel__acoes" role="group" aria-label={`Ações para ${pessoa.nome || 'pessoa'}`}>
              <button type="button" aria-label={`Subir ${pessoa.nome}`} disabled={posicao === 0} onClick={() => mover(posicao, -1)}>↑</button>
              <button type="button" aria-label={`Descer ${pessoa.nome}`} disabled={posicao === pessoas.length - 1} onClick={() => mover(posicao, 1)}>↓</button>
              <button type="button" aria-label={`Remover ${pessoa.nome || 'pessoa'}`} onClick={() => gravar(pessoas.filter((_, i) => i !== posicao))}>×</button>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="equipe-painel__nova" onClick={() => gravar([...pessoas, { nome: 'Nova pessoa', funcao: '', link: '', foto: '', id: '' }])}>+ Adicionar pessoa</button>
    </fieldset>
  )
}
