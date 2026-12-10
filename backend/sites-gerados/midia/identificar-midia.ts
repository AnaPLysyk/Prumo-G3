import type { CategoriaDeMidia } from '../../compartilhado/contratos.js'

export interface MidiaIdentificada {
  formato: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' | 'video/mp4' | 'video/webm'
  categoria: CategoriaDeMidia
  largura?: number
  altura?: number
  duracaoMs?: number
}

const ASSINATURA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function medirJpeg(b: Buffer): { largura?: number; altura?: number } {
  let i = 2
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i += 1; continue }
    const marcador = b[i + 1]
    if (marcador === 0xff) { i += 1; continue }
    if (marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador)) {
      return { altura: b.readUInt16BE(i + 5), largura: b.readUInt16BE(i + 7) }
    }
    if (marcador === 0xd8 || (marcador >= 0xd0 && marcador <= 0xd7) || marcador === 0x01) { i += 2; continue }
    i += 2 + b.readUInt16BE(i + 2)
  }
  return {}
}

function medirWebp(b: Buffer): { largura?: number; altura?: number } {
  const bloco = b.toString('ascii', 12, 16)
  if (bloco === 'VP8X' && b.length >= 30) return { largura: 1 + b.readUIntLE(24, 3), altura: 1 + b.readUIntLE(27, 3) }
  if (bloco === 'VP8 ' && b.length >= 30) return { largura: b.readUInt16LE(26) & 0x3fff, altura: b.readUInt16LE(28) & 0x3fff }
  if (bloco === 'VP8L' && b.length >= 25) {
    const bits = b.readUInt32LE(21)
    return { largura: (bits & 0x3fff) + 1, altura: ((bits >> 14) & 0x3fff) + 1 }
  }
  return {}
}

// Percorre as "caixas" do MP4: o tempo total vem de moov/mvhd e o tamanho do quadro de moov/trak/tkhd.
function medirMp4(b: Buffer): { largura?: number; altura?: number; duracaoMs?: number } {
  const resultado: { largura?: number; altura?: number; duracaoMs?: number } = {}
  const ler = (inicio: number, fim: number, profundidade: number) => {
    let posicao = inicio
    while (posicao + 8 <= fim) {
      let tamanho = b.readUInt32BE(posicao)
      const tipo = b.toString('ascii', posicao + 4, posicao + 8)
      let cabecalho = 8
      if (tamanho === 1 && posicao + 16 <= fim) { tamanho = Number(b.readBigUInt64BE(posicao + 8)); cabecalho = 16 }
      if (tamanho === 0) tamanho = fim - posicao
      if (tamanho < cabecalho || posicao + tamanho > fim) return
      const corpo = posicao + cabecalho
      if ((tipo === 'moov' || tipo === 'trak') && profundidade < 3) ler(corpo, posicao + tamanho, profundidade + 1)
      else if (tipo === 'mvhd' && resultado.duracaoMs === undefined) {
        const versao = b[corpo]
        const escala = versao === 1 ? b.readUInt32BE(corpo + 20) : b.readUInt32BE(corpo + 12)
        const duracao = versao === 1 ? Number(b.readBigUInt64BE(corpo + 24)) : b.readUInt32BE(corpo + 16)
        if (escala > 0) resultado.duracaoMs = Math.round((duracao / escala) * 1000)
      } else if (tipo === 'tkhd' && resultado.largura === undefined) {
        const versao = b[corpo]
        const fimDoCorpo = corpo + (versao === 1 ? 88 : 76)
        if (fimDoCorpo + 8 <= posicao + tamanho) {
          const largura = Math.round(b.readUInt32BE(fimDoCorpo) / 65536)
          const altura = Math.round(b.readUInt32BE(fimDoCorpo + 4) / 65536)
          if (largura > 0 && altura > 0) { resultado.largura = largura; resultado.altura = altura }
        }
      }
      posicao += tamanho
    }
  }
  ler(0, b.length, 0)
  return resultado
}

// Reconhece foto ou vídeo pelo conteúdo do arquivo. O tipo declarado pelo navegador não vale:
// um arquivo qualquer (ou um SVG com script) enviado como "image/png" é recusado aqui.
export function identificarMidia(b: Buffer): MidiaIdentificada | undefined {
  if (b.length < 16) return undefined
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { formato: 'image/jpeg', categoria: 'foto', ...medirJpeg(b) }
  if (b.subarray(0, 8).equals(ASSINATURA_PNG)) return { formato: 'image/png', categoria: 'foto', largura: b.readUInt32BE(16), altura: b.readUInt32BE(20) }
  if (b.toString('ascii', 0, 4) === 'GIF8' && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return { formato: 'image/gif', categoria: 'foto', largura: b.readUInt16LE(6), altura: b.readUInt16LE(8) }
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return { formato: 'image/webp', categoria: 'foto', ...medirWebp(b) }
  if (b.toString('ascii', 4, 8) === 'ftyp') return { formato: 'video/mp4', categoria: 'video', ...medirMp4(b) }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { formato: 'video/webm', categoria: 'video' }
  return undefined
}
