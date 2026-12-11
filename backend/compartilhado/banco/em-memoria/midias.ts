import type { MidiaDeModelo, MidiaDoSite, ResumoDeMidia } from '../../contratos.js'
import type { EstadoEmMemoria } from './estado.js'

const resumir = ({ conteudo: _conteudo, ...resumo }: MidiaDoSite): ResumoDeMidia => ({ ...resumo })

// Biblioteca de mídia da conta: fotos e vídeos guardados no banco (aqui, em memória, para os testes).
export function midiasEmMemoria(armazem: EstadoEmMemoria) {
  return {
    async criarMidia(midia: MidiaDoSite) {
      armazem.midias.set(midia.id, { ...midia, conteudo: Buffer.from(midia.conteudo) })
      return resumir(midia)
    },

    async buscarMidia(id: string) {
      const midia = armazem.midias.get(id)
      return midia ? { ...midia } : undefined
    },

    async buscarMidiaPorHash(usuarioId: string, sha256: string) {
      const achada = [...armazem.midias.values()].find((midia) => midia.usuarioId === usuarioId && midia.sha256 === sha256)
      return achada ? resumir(achada) : undefined
    },

    async listarMidias(usuarioId: string) {
      return [...armazem.midias.values()]
        .filter((midia) => midia.usuarioId === usuarioId)
        .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm) || a.nome.localeCompare(b.nome))
        .map(resumir)
    },

    async somarBytesDeMidias(usuarioId: string) {
      return [...armazem.midias.values()].filter((midia) => midia.usuarioId === usuarioId).reduce((total, midia) => total + midia.bytes, 0)
    },

    async substituirMidia(id: string, usuarioId: string, novo: MidiaDoSite) {
      const atual = armazem.midias.get(id)
      if (!atual || atual.usuarioId !== usuarioId) return undefined
      const trocada: MidiaDoSite = { ...novo, id, usuarioId, nome: atual.nome, descricao: atual.descricao, procedencia: atual.procedencia, criadaEm: atual.criadaEm, atualizadaEm: novo.atualizadaEm, conteudo: Buffer.from(novo.conteudo) }
      armazem.midias.set(id, trocada)
      return resumir(trocada)
    },

    async atualizarDadosDaMidia(id: string, usuarioId: string, dados: { nome?: string; descricao?: string }) {
      const atual = armazem.midias.get(id)
      if (!atual || atual.usuarioId !== usuarioId) return undefined
      const nova = { ...atual, nome: dados.nome ?? atual.nome, descricao: dados.descricao ?? atual.descricao, atualizadaEm: new Date().toISOString() }
      armazem.midias.set(id, nova)
      return resumir(nova)
    },

    async excluirMidia(id: string, usuarioId: string) {
      const atual = armazem.midias.get(id)
      if (!atual || atual.usuarioId !== usuarioId) return false
      return armazem.midias.delete(id)
    },

    async salvarMidiaDeModelo(midia: MidiaDeModelo) {
      armazem.midiasDeModelo.set(`${midia.modelo}:${midia.arquivo}`, { ...midia, conteudo: Buffer.from(midia.conteudo) })
    },

    async listarMidiasDeModelo(modelo: string) {
      return [...armazem.midiasDeModelo.values()]
        .filter((midia) => midia.modelo === modelo)
        .sort((a, b) => a.ordem - b.ordem)
        .map((midia) => ({ ...midia, conteudo: Buffer.from(midia.conteudo) }))
    },
  }
}
