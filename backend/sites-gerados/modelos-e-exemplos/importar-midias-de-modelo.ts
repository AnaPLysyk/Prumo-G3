// Importação da coleção de mídia de um modelo para o banco: lê uma pasta com catalogo.json e os arquivos,
// mede cada mídia pelo conteúdo e grava em midias_de_modelo. É a fonte canônica que o seed do cliente copia
// para a biblioteca da conta — nada pessoal de cliente fica versionado no repositório.
// Idempotente: o mesmo nome de arquivo no mesmo modelo atualiza a linha, mesmo quando o conteúdo mudou.
//
//   DATABASE_URL_UNPOOLED=<url> npm run importar:midias-de-modelo -- --pasta=<caminho da pasta> --modelo=gunzel
//
// Variáveis: DATABASE_URL_UNPOOLED (ou DATABASE_URL). --pasta é obrigatória; --modelo vale 'gunzel' sem flag.
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { RepositorioPlataformaPostgres, type RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { identificarMidia } from '../midia/identificar-midia.js'

interface ItemDoCatalogo {
  arquivo: string
  grupo: string
  nome: string
  descricao: string
  origem?: string
}

export async function importarMidiasDeModelo(pasta: string, modelo: string, repositorio: RepositorioPlataforma) {
  const base = new URL('./', pathToFileURL(resolve(pasta)))
  const catalogo = JSON.parse(await readFile(new URL('catalogo.json', base), 'utf8')) as ItemDoCatalogo[]
  let gravadas = 0
  for (const [ordem, item] of catalogo.entries()) {
    const conteudo = await readFile(new URL(item.arquivo, base))
    const identificada = identificarMidia(conteudo)
    if (!identificada) throw new Error(`${item.arquivo}: conteúdo não reconhecido como foto ou vídeo; nada foi gravado desta pasta.`)
    await repositorio.salvarMidiaDeModelo({
      modelo,
      ordem,
      arquivo: item.arquivo,
      grupo: item.grupo,
      nome: item.nome,
      descricao: item.descricao ?? '',
      fonte: item.origem ?? '',
      formato: identificada.formato,
      categoria: identificada.categoria,
      bytes: conteudo.length,
      largura: identificada.largura,
      altura: identificada.altura,
      duracaoMs: identificada.duracaoMs,
      sha256: createHash('sha256').update(conteudo).digest('hex'),
      conteudo,
    })
    gravadas += 1
  }
  return { gravadas, total: catalogo.length }
}

async function executarPelaLinhaDeComando() {
  const argumento = (nome: string) => process.argv.slice(2).find((item) => item.startsWith(`--${nome}=`))?.slice(nome.length + 3) ?? ''
  const pasta = argumento('pasta')
  const modelo = argumento('modelo') || 'gunzel'
  if (!pasta) {
    console.error('Informe --pasta=<caminho da pasta com catalogo.json e os arquivos>.')
    process.exit(1)
  }
  const urlDoBanco = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  if (!urlDoBanco) {
    console.error('Defina DATABASE_URL_UNPOOLED (ou DATABASE_URL).')
    process.exit(1)
  }
  console.log(`Gravando no banco ${new URL(urlDoBanco).host} ...`)
  const repositorio = new RepositorioPlataformaPostgres(urlDoBanco)
  try {
    const resultado = await importarMidiasDeModelo(pasta, modelo, repositorio)
    console.log(`Modelo ${modelo}: ${resultado.gravadas} de ${resultado.total} mídias gravadas em midias_de_modelo.`)
  } catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro)
    process.exitCode = 1
  } finally {
    await repositorio.fechar()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void executarPelaLinhaDeComando()
