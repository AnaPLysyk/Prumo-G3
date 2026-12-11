import { createHash } from 'node:crypto'
import type { MidiaDeModelo } from '../../backend/compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../backend/compartilhado/banco/repositorio-plataforma.js'

// Coleção de modelo sintética para os testes: mesma forma do catálogo real da Gunzel (grupos, contagens e
// rótulos), sem nenhuma mídia pessoal. Os arquivos são JPEG e MP4 mínimos, válidos para o identificarMidia
// do servidor (medem formato, dimensão e duração pelo conteúdo). Não tocam em navegador: o teste de
// reprodução real de vídeo usa as fixtures não pessoais de tests/fixtures/midias/.

// JPEG 1x1 mínimo e decodificável; o comentário COM torna cada arquivo único sem quebrar a decodificação.
const JPEG_BASE = Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AmgAAAP/Z', 'base64')

function jpegSintetico(rotulo: string): Buffer {
  const comentario = Buffer.from(rotulo, 'utf8')
  const segmento = Buffer.alloc(4 + comentario.length)
  segmento.writeUInt16BE(0xfffe, 0)
  segmento.writeUInt16BE(2 + comentario.length, 2)
  comentario.copy(segmento, 4)
  return Buffer.concat([JPEG_BASE.subarray(0, 2), segmento, JPEG_BASE.subarray(2)])
}

const caixa = (tipo: string, corpo: Buffer) => {
  const bloco = Buffer.alloc(8 + corpo.length)
  bloco.writeUInt32BE(bloco.length, 0)
  bloco.write(tipo, 4, 'ascii')
  corpo.copy(bloco, 8)
  return bloco
}

// MP4 mínimo com as caixas que o identificarMidia lê: mvhd (duração) e tkhd (dimensão), 720x1280 como os reels.
function mp4Sintetico(duracaoMs: number, rotulo: string): Buffer {
  const ftyp = caixa('ftyp', Buffer.concat([Buffer.from('isom', 'ascii'), Buffer.alloc(4), Buffer.from('isomiso2mp41', 'ascii')]))
  const mvhdCorpo = Buffer.alloc(100)
  mvhdCorpo.writeUInt32BE(1000, 12) // escala de tempo
  mvhdCorpo.writeUInt32BE(duracaoMs, 16)
  const tkhdCorpo = Buffer.alloc(84)
  tkhdCorpo.writeUInt32BE(720 * 65536, 76)
  tkhdCorpo.writeUInt32BE(1280 * 65536, 80)
  const moov = caixa('moov', Buffer.concat([caixa('mvhd', mvhdCorpo), caixa('trak', caixa('tkhd', tkhdCorpo))]))
  return Buffer.concat([ftyp, moov, caixa('mdat', Buffer.from(rotulo, 'utf8'))])
}

const DURACOES_DOS_REELS = [33800, 39400, 42400, 9600]
const DESTAQUES = ['2022', 'Elas', 'Kids', '2021', '2020', '2019', '2018', 'Freestyle', 'Produtos']
const EQUIPE = ['Gustavo', 'Jonathan', 'Yuri']

/** Os 150 itens do catálogo real, na mesma ordem de grupos: 35 feed, 94 cortes, 3 equipe, 1 perfil, 9 destaques, 4 capas, 4 reels. */
export function criarColecaoGunzel(): MidiaDeModelo[] {
  const itens: Array<{ grupo: string; nome: string; video?: number }> = [
    ...Array.from({ length: 35 }, (_, i) => ({ grupo: 'feed', nome: `Dia a dia ${i + 1}` })),
    ...Array.from({ length: 94 }, (_, i) => ({ grupo: 'cortes', nome: `Corte ${i + 1}` })),
    ...EQUIPE.map((nome) => ({ grupo: 'equipe', nome: `Equipe · ${nome}` })),
    { grupo: 'perfil', nome: 'Foto do perfil' },
    ...DESTAQUES.map((nome) => ({ grupo: 'destaques', nome: `Destaque · ${nome}` })),
    ...Array.from({ length: 4 }, (_, i) => ({ grupo: 'capas', nome: `Capa do reel ${i + 1}` })),
    ...Array.from({ length: 4 }, (_, i) => ({ grupo: 'reels', nome: `Reel ${i + 1}`, video: DURACOES_DOS_REELS[i] })),
  ]
  return itens.map((item, ordem) => {
    const conteudo = item.video === undefined ? jpegSintetico(`${item.grupo}-${ordem}`) : mp4Sintetico(item.video, `${item.grupo}-${ordem}`)
    const extensao = item.video === undefined ? 'jpg' : 'mp4'
    return {
      modelo: 'gunzel',
      ordem,
      arquivo: `${item.grupo}-${String(ordem).padStart(3, '0')}.${extensao}`,
      grupo: item.grupo,
      nome: item.nome,
      descricao: 'Mídia sintética de teste do modelo gunzel',
      fonte: '',
      formato: item.video === undefined ? 'image/jpeg' : 'video/mp4',
      categoria: item.video === undefined ? 'foto' as const : 'video' as const,
      bytes: conteudo.length,
      largura: item.video === undefined ? 1 : 720,
      altura: item.video === undefined ? 1 : 1280,
      duracaoMs: item.video,
      sha256: createHash('sha256').update(conteudo).digest('hex'),
      conteudo,
    }
  })
}

/** Grava a coleção sintética no repositório do teste, como o importador único grava a coleção real no banco. */
export async function semearColecaoGunzel(repositorio: RepositorioPlataforma) {
  for (const midia of criarColecaoGunzel()) await repositorio.salvarMidiaDeModelo(midia)
}