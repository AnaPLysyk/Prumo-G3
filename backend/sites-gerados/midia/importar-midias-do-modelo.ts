import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { ServicoDeMidia } from './servico-midia.js'

// Onde cada mídia ficou na biblioteca, na ordem da coleção do modelo (o site monta suas galerias a partir daqui).
export interface ReferenciaDeMidiaImportada {
  grupo: string
  id: string
  nome: string
  descricao: string
  categoria: 'foto' | 'video'
}

export interface ResultadoDaImportacao {
  importadas: number
  jaExistiam: number
  falhas: string[]
  referencias: ReferenciaDeMidiaImportada[]
}

// Copia a coleção de mídia do modelo (guardada no banco, em midias_de_modelo) para a biblioteca da conta.
// Idempotente: o mesmo arquivo (mesmo conteúdo) nunca é guardado duas vezes, então rodar de novo não duplica
// nem desfaz o que a pessoa já trocou ou renomeou. A fonte canônica não é mais uma pasta de arquivos no repositório.
export async function importarMidiasDoModelo(repositorio: RepositorioPlataforma, usuarioId: string, modelo = 'gunzel'): Promise<ResultadoDaImportacao> {
  const colecao = await repositorio.listarMidiasDeModelo(modelo)
  const servico = new ServicoDeMidia(repositorio)
  const resultado: ResultadoDaImportacao = { importadas: 0, jaExistiam: 0, falhas: [], referencias: [] }
  for (const item of colecao) {
    try {
      const { midia, repetida } = await servico.enviar(usuarioId, item.conteudo, { nome: item.nome, descricao: item.descricao, procedencia: 'prototipo' })
      resultado.referencias.push({ grupo: item.grupo, id: midia.id, nome: midia.nome, descricao: midia.descricao, categoria: midia.categoria })
      if (repetida) resultado.jaExistiam += 1
      else resultado.importadas += 1
    } catch (erro) {
      resultado.falhas.push(`${item.arquivo}: ${erro instanceof Error ? erro.message : String(erro)}`)
    }
  }
  return resultado
}