import { createHash, randomUUID } from 'node:crypto'
import type { MidiaDoSite, ResumoDeMidia } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { identificarMidia } from './identificar-midia.js'

export const LIMITE_DE_FOTO_BYTES = 15 * 1024 * 1024
export const LIMITE_DE_VIDEO_BYTES = 60 * 1024 * 1024
// Teto por conta: o banco gratuito é pequeno, então a biblioteca não pode crescer sem limite.
export const LIMITE_DA_BIBLIOTECA_BYTES = 400 * 1024 * 1024

export type CodigoDeErroDeMidia = 'MIDIA_INVALIDA' | 'MIDIA_GRANDE_DEMAIS' | 'BIBLIOTECA_CHEIA' | 'MIDIA_NAO_ENCONTRADA' | 'MIDIA_CATEGORIA_DIFERENTE'

export class ErroDeMidia extends Error {
  constructor(readonly codigo: CodigoDeErroDeMidia, mensagem: string) { super(mensagem) }
}

export interface DadosDeEnvio {
  nome: string
  descricao?: string
  procedencia?: 'enviada' | 'prototipo'
  /** Medidas informadas pelo navegador; valem só quando o arquivo não permite medir (ex.: WebM). */
  largura?: number
  altura?: number
  duracaoMs?: number
}

const limpar = (texto: string | undefined, maximo: number) => (texto ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maximo)
const medida = (valor: number | undefined, maximo: number) => (Number.isInteger(valor) && (valor as number) > 0 && (valor as number) <= maximo ? valor : undefined)

export class ServicoDeMidia {
  constructor(private readonly repositorio: RepositorioPlataforma) {}

  private preparar(usuarioId: string, arquivo: Buffer, dados: DadosDeEnvio, id: string): MidiaDoSite {
    const identificada = identificarMidia(arquivo)
    if (!identificada) throw new ErroDeMidia('MIDIA_INVALIDA', 'Arquivo não reconhecido. Envie foto (JPG, PNG, WebP ou GIF) ou vídeo (MP4 ou WebM).')
    const limite = identificada.categoria === 'foto' ? LIMITE_DE_FOTO_BYTES : LIMITE_DE_VIDEO_BYTES
    if (arquivo.length > limite) {
      throw new ErroDeMidia('MIDIA_GRANDE_DEMAIS', `${identificada.categoria === 'foto' ? 'A foto' : 'O vídeo'} passa de ${Math.round(limite / 1024 / 1024)} MB. Reduza o arquivo e tente de novo.`)
    }
    const agora = new Date().toISOString()
    const nome = limpar(dados.nome, 160) || (identificada.categoria === 'foto' ? 'Foto' : 'Vídeo')
    return {
      id,
      usuarioId,
      nome,
      formato: identificada.formato,
      categoria: identificada.categoria,
      bytes: arquivo.length,
      largura: identificada.largura ?? medida(dados.largura, 20000),
      altura: identificada.altura ?? medida(dados.altura, 20000),
      duracaoMs: identificada.duracaoMs ?? medida(dados.duracaoMs, 6 * 60 * 60 * 1000),
      sha256: createHash('sha256').update(arquivo).digest('hex'),
      procedencia: dados.procedencia ?? 'enviada',
      descricao: limpar(dados.descricao, 300),
      criadaEm: agora,
      atualizadaEm: agora,
      conteudo: arquivo,
    }
  }

  /** Guarda a mídia. Se a conta já tem o mesmo arquivo, devolve a existente em vez de duplicar. */
  async enviar(usuarioId: string, arquivo: Buffer, dados: DadosDeEnvio): Promise<{ midia: ResumoDeMidia; repetida: boolean }> {
    const nova = this.preparar(usuarioId, arquivo, dados, randomUUID())
    const existente = await this.repositorio.buscarMidiaPorHash(usuarioId, nova.sha256)
    if (existente) return { midia: existente, repetida: true }
    if ((await this.repositorio.somarBytesDeMidias(usuarioId)) + nova.bytes > LIMITE_DA_BIBLIOTECA_BYTES) {
      throw new ErroDeMidia('BIBLIOTECA_CHEIA', 'A biblioteca de mídia desta conta chegou ao limite. Exclua o que não usa mais e tente de novo.')
    }
    return { midia: await this.repositorio.criarMidia(nova), repetida: false }
  }

  /** Troca o arquivo mantendo o id: os lugares do site que usam esta mídia passam a mostrar a nova. */
  async substituir(usuarioId: string, id: string, arquivo: Buffer): Promise<ResumoDeMidia> {
    const atual = await this.repositorio.buscarMidia(id)
    if (!atual || atual.usuarioId !== usuarioId) throw new ErroDeMidia('MIDIA_NAO_ENCONTRADA', 'Mídia não encontrada nesta conta.')
    const nova = this.preparar(usuarioId, arquivo, { nome: atual.nome }, id)
    if (nova.categoria !== atual.categoria) {
      throw new ErroDeMidia('MIDIA_CATEGORIA_DIFERENTE', atual.categoria === 'foto' ? 'Esta mídia é uma foto: envie outra foto.' : 'Esta mídia é um vídeo: envie outro vídeo.')
    }
    const total = await this.repositorio.somarBytesDeMidias(usuarioId)
    if (total - atual.bytes + nova.bytes > LIMITE_DA_BIBLIOTECA_BYTES) {
      throw new ErroDeMidia('BIBLIOTECA_CHEIA', 'A biblioteca de mídia desta conta chegou ao limite. Exclua o que não usa mais e tente de novo.')
    }
    const trocada = await this.repositorio.substituirMidia(id, usuarioId, nova)
    if (!trocada) throw new ErroDeMidia('MIDIA_NAO_ENCONTRADA', 'Mídia não encontrada nesta conta.')
    return trocada
  }

  listar(usuarioId: string) {
    return this.repositorio.listarMidias(usuarioId)
  }

  async atualizar(usuarioId: string, id: string, dados: { nome?: string; descricao?: string }): Promise<ResumoDeMidia> {
    const nome = dados.nome === undefined ? undefined : limpar(dados.nome, 160)
    if (nome === '') throw new ErroDeMidia('MIDIA_INVALIDA', 'O nome da mídia não pode ficar vazio.')
    const atualizada = await this.repositorio.atualizarDadosDaMidia(id, usuarioId, { nome, descricao: dados.descricao === undefined ? undefined : limpar(dados.descricao, 300) })
    if (!atualizada) throw new ErroDeMidia('MIDIA_NAO_ENCONTRADA', 'Mídia não encontrada nesta conta.')
    return atualizada
  }

  async excluir(usuarioId: string, id: string) {
    if (!(await this.repositorio.excluirMidia(id, usuarioId))) throw new ErroDeMidia('MIDIA_NAO_ENCONTRADA', 'Mídia não encontrada nesta conta.')
  }

  /** Para o endereço público: qualquer visitante pode ver a mídia de quem sabe o id (UUID aleatório). */
  buscarParaExibir(id: string) {
    return this.repositorio.buscarMidia(id)
  }
}
