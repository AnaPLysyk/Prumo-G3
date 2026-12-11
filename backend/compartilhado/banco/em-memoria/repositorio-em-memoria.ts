import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { instalarMetodos } from '../apoio-do-repositorio.js'
import { atividadeDosSitesEmMemoria } from './atividade-dos-sites.js'
import { midiasEmMemoria } from './midias.js'
import { nucleoEmMemoria } from './nucleo.js'
import { contasEmMemoria } from './contas.js'
import { sitesEmMemoria } from './sites.js'
import { acessoEmMemoria } from './acesso.js'
import { comercialEmMemoria } from './comercial.js'
import { servicosEmMemoria } from './servicos.js'
import { dominiosEmMemoria } from './dominios.js'
import { criarEstado } from './estado.js'

export interface RepositorioPlataformaEmMemoria extends RepositorioPlataforma {}

// Cada domínio mora no seu arquivo e todos compartilham o mesmo estado em memória.
export class RepositorioPlataformaEmMemoria {
  constructor() {
    const armazem = criarEstado()
    // Os testes inspecionam o estado (ex.: `repositorio.desafiosMfa`), então cada campo continua visível na instância.
    for (const campo of Object.keys(armazem)) {
      Object.defineProperty(this, campo, { get: () => armazem[campo as keyof typeof armazem], set: (valor) => { (armazem as Record<string, unknown>)[campo] = valor }, configurable: true })
    }
    instalarMetodos(this, {
      ...atividadeDosSitesEmMemoria(armazem, this),
      ...midiasEmMemoria(armazem),
      ...nucleoEmMemoria(armazem, this),
      ...contasEmMemoria(armazem, this),
      ...sitesEmMemoria(armazem, this),
      ...acessoEmMemoria(armazem, this),
      ...comercialEmMemoria(armazem, this),
      ...servicosEmMemoria(armazem, this),
      ...dominiosEmMemoria(armazem),
    } satisfies RepositorioPlataforma)
  }
}
