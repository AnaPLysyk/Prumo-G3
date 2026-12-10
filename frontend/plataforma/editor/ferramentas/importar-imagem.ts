// Importa uma imagem do computador da pessoa e devolve um endereço data: pequeno o bastante para
// ser salvo junto com o site. SVG fica de fora de propósito: pode carregar script.
// Este é o único caminho de importação de imagem do editor: as regras e as mensagens são as mesmas em todo lugar.
const TIPOS_ACEITOS = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const LIMITE_DE_CARACTERES = 650_000
const LIMITE_DO_ARQUIVO_GIF = 480 * 1024

// Cada uso tem o tamanho que precisa: um ícone de aba de 32 px não deve carregar uma foto de 1600 px.
// Imagens menores deixam o site mais leve para salvar e para quem visita. O padrão é a foto.
export type PerfilDeImagem = 'foto' | 'logotipo' | 'icone' | 'fundo' | 'galeria'
const LADO_MAXIMO_POR_PERFIL: Record<PerfilDeImagem, number> = { foto: 1600, logotipo: 800, icone: 192, fundo: 1920, galeria: 1280 }

export const MENSAGENS_DE_IMAGEM = {
  formato: 'Use uma imagem PNG, JPG, WebP ou GIF.',
  gifGrande: 'Este GIF passa de 480 KB. Reduza o arquivo ou use o endereço dele em outro site.',
  detalhada: 'Esta imagem é detalhada demais para ser salva no site. Use uma menor.',
  ilegivel: 'Não foi possível ler esta imagem. Ela pode estar corrompida.',
} as const

function lerComoEndereco(arquivo: Blob) {
  return new Promise<string>((resolver, falhar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver(String(leitor.result))
    leitor.onerror = () => falhar(new Error(MENSAGENS_DE_IMAGEM.ilegivel))
    leitor.readAsDataURL(arquivo)
  })
}

export async function importarImagem(arquivo: File, perfil: PerfilDeImagem = 'foto'): Promise<string> {
  if (!TIPOS_ACEITOS.includes(arquivo.type)) {
    throw new Error(MENSAGENS_DE_IMAGEM.formato)
  }
  if (arquivo.type === 'image/gif') {
    // GIF animado não pode ser reduzido sem perder a animação.
    if (arquivo.size > LIMITE_DO_ARQUIVO_GIF) {
      throw new Error(MENSAGENS_DE_IMAGEM.gifGrande)
    }
    return lerComoEndereco(arquivo)
  }

  const bitmap = await createImageBitmap(arquivo).catch(() => {
    throw new Error(MENSAGENS_DE_IMAGEM.ilegivel)
  })
  const lado = LADO_MAXIMO_POR_PERFIL[perfil]
  // Se ainda ficar grande, tenta lados menores com qualidade menor, até caber.
  for (const [fracao, qualidade] of [[1, 0.82], [0.8, 0.72], [0.6, 0.65], [0.45, 0.55]] as const) {
    const escala = Math.min(1, (lado * fracao) / Math.max(bitmap.width, bitmap.height))
    const tela = document.createElement('canvas')
    tela.width = Math.max(1, Math.round(bitmap.width * escala))
    tela.height = Math.max(1, Math.round(bitmap.height * escala))
    tela.getContext('2d')!.drawImage(bitmap, 0, 0, tela.width, tela.height)
    const endereco = tela.toDataURL('image/webp', qualidade)
    if (endereco.length <= LIMITE_DE_CARACTERES) {
      bitmap.close()
      return endereco
    }
  }
  bitmap.close()
  throw new Error(MENSAGENS_DE_IMAGEM.detalhada)
}
