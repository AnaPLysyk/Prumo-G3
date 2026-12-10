// Fotos e vídeos da biblioteca da conta ficam no banco e o site os referencia por um endereço curto,
// sem a origem do servidor: /api/v1/midias/<id> (foto) ou /api/v1/midias/<id>?c=video (vídeo).
// O mesmo documento serve em qualquer ambiente; a origem é resolvida só na hora de exibir.
const MIDIA_DA_BIBLIOTECA = /^\/api\/v1\/midias\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\?c=video)?$/i
const ARQUIVO_DE_VIDEO = /\.(?:mp4|webm)(?:[?#]|$)/i

export const ehMidiaDaBiblioteca = (endereco: string) => MIDIA_DA_BIBLIOTECA.test(endereco)

export const ehVideo = (endereco: string) => /^\/api\/v1\/midias\/[^?]+\?c=video$/i.test(endereco) || ARQUIVO_DE_VIDEO.test(endereco) || /^data:video\//i.test(endereco)

// Endereço guardado no documento de uma mídia da biblioteca: o vídeo leva a marca ?c=video para o site saber o que desenhar.
export const referenciaDaMidia = (midia: { id: string; categoria: 'foto' | 'video' }) =>
  `/api/v1/midias/${midia.id}${midia.categoria === 'video' ? '?c=video' : ''}`

export const idDaMidia = (endereco: string) => MIDIA_DA_BIBLIOTECA.test(endereco) ? endereco.split('/')[4].split('?')[0] : undefined

export const comOrigemDaApi = (endereco: string, origem: string) => (ehMidiaDaBiblioteca(endereco) ? origem + endereco : endereco)
