import { api, cabecalho, mensagemDeErro, ServicoIndisponivelError } from '../../autenticacao/sessao'

export interface MidiaDaBiblioteca {
  id: string
  nome: string
  formato: string
  categoria: 'foto' | 'video'
  bytes: number
  largura?: number
  altura?: number
  duracaoMs?: number
  url: string
  descricao: string
  procedencia: 'enviada' | 'prototipo'
  criadaEm: string
  atualizadaEm: string
}

export interface Biblioteca {
  itens: MidiaDaBiblioteca[]
  usadoBytes: number
  limiteBytes: number
}

export const LIMITE_DE_FOTO = 15 * 1024 * 1024
export const LIMITE_DE_VIDEO = 60 * 1024 * 1024
const LADO_MAXIMO_DA_FOTO = 2560
const ACIMA_DE_QUE_REDUZ = 4 * 1024 * 1024

const rede = async <T>(pedido: Promise<Response>): Promise<Response> => {
  try { return await pedido } catch { throw new ServicoIndisponivelError() }
}

async function lerJson<T>(resposta: Response): Promise<T> {
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json() as Promise<T>
}

export const listarBiblioteca = async () => lerJson<Biblioteca>(await rede(fetch(api('/me/midias'), { headers: cabecalho() })))

export const atualizarMidia = async (id: string, dados: { nome?: string; descricao?: string }) =>
  lerJson<MidiaDaBiblioteca>(await rede(fetch(api(`/me/midias/${id}`), { method: 'PATCH', headers: { ...cabecalho(), 'Content-Type': 'application/json' }, body: JSON.stringify(dados) })))

export async function excluirMidia(id: string) {
  const resposta = await rede(fetch(api(`/me/midias/${id}`), { method: 'DELETE', headers: cabecalho() }))
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
}

// Foto de celular costuma passar de 4 MB: reduz para até 2560 px no lado maior, em JPEG de boa qualidade.
// Fica nítida em tela cheia e leve para o visitante. PNG, WebP e GIF pequenos seguem sem alteração (GIF nunca é reduzido).
export async function prepararFoto(arquivo: File): Promise<Blob> {
  if (arquivo.size <= ACIMA_DE_QUE_REDUZ || arquivo.type === 'image/gif' || !arquivo.type.startsWith('image/')) return arquivo
  try {
    const imagem = await createImageBitmap(arquivo)
    const escala = Math.min(1, LADO_MAXIMO_DA_FOTO / Math.max(imagem.width, imagem.height))
    const tela = document.createElement('canvas')
    tela.width = Math.round(imagem.width * escala)
    tela.height = Math.round(imagem.height * escala)
    const contexto = tela.getContext('2d')
    if (!contexto) return arquivo
    contexto.drawImage(imagem, 0, 0, tela.width, tela.height)
    imagem.close()
    const reduzida = await new Promise<Blob | null>((resolver) => tela.toBlob(resolver, 'image/jpeg', 0.88))
    return reduzida && reduzida.size < arquivo.size ? reduzida : arquivo
  } catch {
    return arquivo
  }
}

// WebM não traz duração nem tamanho que o servidor consiga ler; o navegador informa.
function medirVideo(arquivo: File): Promise<{ largura?: number; altura?: number; duracaoMs?: number }> {
  return new Promise((resolver) => {
    const video = document.createElement('video')
    const endereco = URL.createObjectURL(arquivo)
    const terminar = (medidas: { largura?: number; altura?: number; duracaoMs?: number }) => { URL.revokeObjectURL(endereco); resolver(medidas) }
    video.preload = 'metadata'
    video.onloadedmetadata = () => terminar({ largura: video.videoWidth || undefined, altura: video.videoHeight || undefined, duracaoMs: Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : undefined })
    video.onerror = () => terminar({})
    setTimeout(() => terminar({}), 4000)
    video.src = endereco
  })
}

const nomeDoArquivo = (arquivo: File) => arquivo.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 160)

export async function validarArquivo(arquivo: File) {
  const video = arquivo.type === 'video/mp4' || arquivo.type === 'video/webm'
  const foto = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(arquivo.type)
  if (!video && !foto) throw new Error('Use foto (JPG, PNG, WebP ou GIF) ou vídeo (MP4 ou WebM).')
  if (video && arquivo.size > LIMITE_DE_VIDEO) throw new Error(`"${arquivo.name}" passa de 60 MB. Reduza o vídeo e tente de novo.`)
  return video ? 'video' as const : 'foto' as const
}

export async function enviarMidia(arquivo: File): Promise<{ midia: MidiaDaBiblioteca; repetida: boolean }> {
  const categoria = await validarArquivo(arquivo)
  const corpo = categoria === 'foto' ? await prepararFoto(arquivo) : arquivo
  if (categoria === 'foto' && corpo.size > LIMITE_DE_FOTO) throw new Error(`"${arquivo.name}" é grande demais mesmo reduzida. Use uma foto menor.`)
  const consulta = new URLSearchParams({ nome: nomeDoArquivo(arquivo) || (categoria === 'foto' ? 'Foto' : 'Vídeo') })
  if (categoria === 'video') {
    const medidas = await medirVideo(arquivo)
    if (medidas.largura) consulta.set('largura', String(medidas.largura))
    if (medidas.altura) consulta.set('altura', String(medidas.altura))
    if (medidas.duracaoMs) consulta.set('duracaoMs', String(medidas.duracaoMs))
  }
  const tipo = corpo.type || arquivo.type
  const resposta = await rede(fetch(api(`/me/midias?${consulta}`), { method: 'POST', headers: { ...cabecalho(), 'Content-Type': tipo }, body: corpo }))
  return lerJson<{ midia: MidiaDaBiblioteca; repetida: boolean }>(resposta)
}

export async function substituirArquivo(id: string, arquivo: File, categoriaEsperada: 'foto' | 'video') {
  const categoria = await validarArquivo(arquivo)
  if (categoria !== categoriaEsperada) throw new Error(categoriaEsperada === 'foto' ? 'Esta mídia é uma foto: escolha outra foto.' : 'Esta mídia é um vídeo: escolha outro vídeo.')
  const corpo = categoria === 'foto' ? await prepararFoto(arquivo) : arquivo
  const resposta = await rede(fetch(api(`/me/midias/${id}/arquivo`), { method: 'PUT', headers: { ...cabecalho(), 'Content-Type': corpo.type || arquivo.type }, body: corpo }))
  return lerJson<MidiaDaBiblioteca>(resposta)
}

export const tamanhoLegivel = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
export const duracaoLegivel = (ms?: number) => ms ? `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, '0')}` : ''
