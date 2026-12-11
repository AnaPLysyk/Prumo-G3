import { ehMidiaDaBiblioteca } from '../../midia/endereco-de-midia'
import { origemApi } from '../../../compartilhado/chamadas-ao-servidor/origem-da-api'
import type { MensagemDeConfiguracao } from './configuracao-do-prototipo'

// O protótipo roda isolado (sem rede), então a foto da pessoa vai como miniatura embutida (JPEG de até 160 px).
const guardadas = new Map<string, Promise<string>>()

function miniatura(endereco: string): Promise<string> {
  if (/^data:image\//.test(endereco)) return Promise.resolve(endereco)
  const url = ehMidiaDaBiblioteca(endereco) ? origemApi + endereco : endereco
  if (!/^(https?:)?\/\//.test(url) && !url.startsWith('/')) return Promise.resolve('')
  let promessa = guardadas.get(url)
  if (!promessa) {
    promessa = new Promise<string>((resolver) => {
      const imagem = new Image()
      imagem.crossOrigin = 'anonymous'
      imagem.onload = () => {
        try {
          const lado = Math.min(160, Math.max(imagem.naturalWidth, imagem.naturalHeight) || 160)
          const escala = lado / (Math.max(imagem.naturalWidth, imagem.naturalHeight) || lado)
          const tela = document.createElement('canvas')
          tela.width = Math.max(1, Math.round(imagem.naturalWidth * escala))
          tela.height = Math.max(1, Math.round(imagem.naturalHeight * escala))
          tela.getContext('2d')?.drawImage(imagem, 0, 0, tela.width, tela.height)
          resolver(tela.toDataURL('image/jpeg', 0.82))
        } catch { resolver('') }
      }
      imagem.onerror = () => resolver('')
      imagem.src = url
    })
    guardadas.set(url, promessa)
  }
  return promessa
}

export async function comFotosEmMiniatura(mensagem: MensagemDeConfiguracao): Promise<MensagemDeConfiguracao> {
  if (!mensagem.equipe?.length) return mensagem
  const equipe = await Promise.all(mensagem.equipe.map(async (pessoa) => ({ ...pessoa, photo: pessoa.photo ? await miniatura(pessoa.photo) : '' })))
  return { ...mensagem, equipe }
}
