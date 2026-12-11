import type { ComponenteDoSite, WebsiteDocument } from './modelo-site'

// A equipe do site e os profissionais da agenda são a mesma lista de pessoas: o nome e a foto escritos em Equipe
// valem para a agenda (no site e no Desempenho). Cada linha da equipe é "Nome | Função | link | foto | id";
// o id fica guardado na linha para que trocar o nome não troque a pessoa (e os agendamentos dela).

export interface PessoaDaEquipe { nome: string; funcao: string; link: string; foto: string; id: string }

export const lerPessoa = (linha: string): PessoaDaEquipe => {
  const [nome = '', funcao = '', link = '', foto = '', id = ''] = linha.split('|').map((parte) => parte.trim())
  return { nome, funcao, link, foto, id }
}

export const escreverPessoa = (pessoa: PessoaDaEquipe) => {
  const partes = [pessoa.nome, pessoa.funcao, pessoa.link, pessoa.foto, pessoa.id]
  while (partes.length > 2 && !partes[partes.length - 1]) partes.pop()
  return partes.join(' | ')
}

export const idSugerido = (nome: string) => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'pessoa'

// Garante um id único e estável em cada pessoa (quem já tem id o mantém).
export function comIdsEstaveis(linhas: readonly string[]): string[] {
  const usados = new Set<string>()
  const pessoas = linhas.map(lerPessoa)
  for (const pessoa of pessoas) if (pessoa.id) usados.add(pessoa.id)
  return linhas.map((linha, posicao) => {
    const pessoa = pessoas[posicao]
    if (!pessoa.nome || pessoa.id) return linha
    let id = idSugerido(pessoa.nome)
    for (let n = 2; usados.has(id); n += 1) id = `${idSugerido(pessoa.nome)}-${n}`
    usados.add(id)
    return escreverPessoa({ ...pessoa, id })
  })
}

function percorrer(lista: ComponenteDoSite[], visita: (c: ComponenteDoSite) => void) {
  for (const componente of lista) { visita(componente); percorrer(componente.filhos ?? [], visita) }
}

// Igual ao documento de entrada (mesma referência) quando não há o que ajustar.
export function sincronizarAgendaComEquipe(site: WebsiteDocument): WebsiteDocument {
  let equipe: ComponenteDoSite | undefined
  let temAgenda = false
  for (const pagina of site.paginas) for (const secao of pagina.secoes) percorrer(secao.componentes, (c) => {
    if (c.tipo === 'equipe' && !equipe && c.itens.some((linha) => lerPessoa(linha).nome)) equipe = c
    if (c.agendamento) temAgenda = true
  })
  if (!equipe || !temAgenda) return site
  const itensComId = comIdsEstaveis(equipe.itens)
  const pessoas = itensComId.map(lerPessoa).filter((pessoa) => pessoa.nome)
  const alvo = equipe
  const ajustar = (lista: ComponenteDoSite[]): ComponenteDoSite[] => lista.map((c) => {
    let novo = c
    if (c.id === alvo.id && itensComId.some((linha, i) => linha !== c.itens[i])) novo = { ...novo, itens: itensComId }
    if (c.agendamento) {
      const atuais = c.agendamento.profissionais
      const proximos = pessoas.map((pessoa) => ({ ...atuais.find((p) => p.id === pessoa.id), id: pessoa.id, nome: pessoa.nome }))
      if (JSON.stringify(proximos) !== JSON.stringify(atuais)) novo = { ...novo, agendamento: { ...c.agendamento, profissionais: proximos } }
    }
    if (c.filhos?.length) {
      const filhos = ajustar(c.filhos)
      if (filhos.some((f, i) => f !== c.filhos![i])) novo = { ...novo, filhos }
    }
    return novo
  })
  let mudou = false
  const paginas = site.paginas.map((pagina) => {
    const secoes = pagina.secoes.map((secao) => {
      const componentes = ajustar(secao.componentes)
      if (componentes.some((c, i) => c !== secao.componentes[i])) { mudou = true; return { ...secao, componentes } }
      return secao
    })
    return secoes.some((s, i) => s !== pagina.secoes[i]) ? { ...pagina, secoes } : pagina
  })
  return mudou ? { ...site, paginas } : site
}
