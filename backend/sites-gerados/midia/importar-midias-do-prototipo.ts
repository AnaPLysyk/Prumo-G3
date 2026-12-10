import { readFile } from 'node:fs/promises'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { ServicoDeMidia } from './servico-midia.js'

// Fotos e vídeos que o protótipo v36 trazia embutidos, guardados como arquivos ao lado do catálogo.
const PASTA = new URL('../modelos-e-exemplos/midias-gunzel/', import.meta.url)

interface ItemDoCatalogo {
  arquivo: string
  grupo: string
  nome: string
  descricao: string
}

export interface ResultadoDaImportacao {
  importadas: number
  jaExistiam: number
  falhas: string[]
}

// Coloca as mídias do protótipo na biblioteca da conta, no banco. Idempotente: o mesmo arquivo (mesmo conteúdo)
// nunca é guardado duas vezes, então rodar de novo não duplica nem desfaz o que a pessoa já trocou ou renomeou.
export async function importarMidiasDoPrototipo(repositorio: RepositorioPlataforma, usuarioId: string): Promise<ResultadoDaImportacao> {
  const catalogo = JSON.parse(await readFile(new URL('catalogo.json', PASTA), 'utf8')) as ItemDoCatalogo[]
  const servico = new ServicoDeMidia(repositorio)
  const resultado: ResultadoDaImportacao = { importadas: 0, jaExistiam: 0, falhas: [] }
  for (const item of catalogo) {
    try {
      const arquivo = await readFile(new URL(item.arquivo, PASTA))
      const { repetida } = await servico.enviar(usuarioId, arquivo, { nome: item.nome, descricao: item.descricao, procedencia: 'prototipo' })
      if (repetida) resultado.jaExistiam += 1
      else resultado.importadas += 1
    } catch (erro) {
      resultado.falhas.push(`${item.arquivo}: ${erro instanceof Error ? erro.message : String(erro)}`)
    }
  }
  return resultado
}
