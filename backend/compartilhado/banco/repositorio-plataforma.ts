import { randomUUID } from 'node:crypto'
import type { PortfolioUsuario } from '../contratos.js'
import type { PortfolioDocument } from '../tipos.js'
import type { RepositorioPlataforma } from './contrato-do-repositorio.js'
import { copiar } from './apoio-do-repositorio.js'
import { RepositorioPlataformaEmMemoria } from './em-memoria/repositorio-em-memoria.js'
import { RepositorioPlataformaPostgres } from './postgres/repositorio-postgres.js'
export type { SaudeDoBanco, MetadadosPortfolioPublicado, RepositorioPlataforma } from './contrato-do-repositorio.js'
export { RepositorioPlataformaEmMemoria } from './em-memoria/repositorio-em-memoria.js'
export { RepositorioPlataformaPostgres } from './postgres/repositorio-postgres.js'
export { configuracaoInicialDaInfraestrutura } from './apoio-do-repositorio.js'

export const criarRepositorioPlataforma = (): RepositorioPlataforma => {
  if (process.env.DATABASE_URL) return new RepositorioPlataformaPostgres(process.env.DATABASE_URL)
  // Em produção, banco ausente é erro de configuração: subir em memória perderia os dados a cada reinício
  // e daria a impressão de que tudo funciona.
  if (process.env.NODE_ENV === 'production' || process.env.RENDER === 'true') {
    throw new Error('DATABASE_URL não configurada: em produção a plataforma não sobe com repositório em memória.')
  }
  return new RepositorioPlataformaEmMemoria()
}

export const criarPortfolioInicial = (
  usuarioId: string,
  endereco: string,
  conteudo: PortfolioDocument,
  publicado = false,
): PortfolioUsuario => ({
  id: randomUUID(),
  usuarioId,
  endereco,
  conteudo: copiar(conteudo),
  // Quem já nasce publicado (a administradora) começa com a versão publicada igual ao rascunho.
  conteudoPublicado: publicado ? copiar(conteudo) : undefined,
  publicado,
  emExemplos: true,
  revisao: 1,
  atualizadoEm: new Date().toISOString(),
})
