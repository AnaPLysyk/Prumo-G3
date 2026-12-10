import { useState } from 'react'
import { AREA_DO_DESEMPENHO, ideiasDeLayout, type IdeiaDeLayout } from '../../../sites-gerados/documento-do-site/ideias-de-layout'

// Depois de escolher o tipo de negócio: formas de organizar o site. Cada seção marcada mostra a área do
// Desempenho que ela passa a alimentar. Aplicar só troca o rascunho; o texto continua sendo o texto-base.
export default function IdeiasDeLayout({ tipo, segmento, rotulo, aoUsar, aoVoltar }: {
  tipo: string
  segmento: string
  rotulo: string
  aoUsar: (ideia: IdeiaDeLayout, secoes: string[]) => void
  aoVoltar: () => void
}) {
  const ideias = ideiasDeLayout(tipo, segmento)
  const [chave, definirChave] = useState(ideias[0]?.chave ?? '')
  const ideia = ideias.find((item) => item.chave === chave) ?? ideias[0]
  const [marcadas, definirMarcadas] = useState<string[]>([...(ideia?.secoes ?? [])])
  if (!ideia) return null

  function escolher(proxima: IdeiaDeLayout) {
    definirChave(proxima.chave)
    definirMarcadas([...proxima.secoes])
  }
  function alternar(titulo: string) {
    definirMarcadas((atual) => (atual.includes(titulo) ? atual.filter((item) => item !== titulo) : [...atual, titulo]))
  }

  return (
    <section className="bloco ideias-de-layout" aria-label={`Ideias de layout para ${rotulo}`}>
      <h2>Ideias de layout · {rotulo}</h2>
      <p className="ideias-de-layout__nota">Escolha como organizar o site e quais seções quer. Cada seção alimenta uma área do seu Desempenho.</p>
      <div role="radiogroup" aria-label="Ideias de layout" className="ideias-de-layout__opcoes">
        {ideias.map((item) => (
          <button key={item.chave} type="button" role="radio" aria-checked={item.chave === ideia.chave} title={item.descricao} onClick={() => escolher(item)}>{item.rotulo}</button>
        ))}
      </div>
      <p className="ideias-de-layout__nota">{ideia.descricao}</p>
      <ul className="ideias-de-layout__secoes">
        {ideia.secoes.map((titulo, indice) => (
          <li key={titulo}>
            <label>
              <input type="checkbox" checked={indice === 0 || marcadas.includes(titulo)} disabled={indice === 0} onChange={() => alternar(titulo)} />
              {titulo} <small>→ {AREA_DO_DESEMPENHO[titulo] ?? 'Editor de componentes'}</small>
            </label>
          </li>
        ))}
      </ul>
      <div className="acoes-compactas">
        <button type="button" onClick={() => aoUsar(ideia, marcadas)}>Usar este layout</button>
        <button type="button" onClick={aoVoltar}>Voltar</button>
      </div>
    </section>
  )
}
