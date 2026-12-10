import { idDaContaLogada } from '../../autenticacao/sessao'

// Cópia temporária do que a pessoa digitou e ainda não foi salvo no servidor. Existe só para a edição não
// se perder quando a rede ou a API caem. NUNCA substitui o que está no banco: o servidor continua sendo a
// verdade, e a cópia só volta para a tela se a pessoa aceitar (ou se o site não mudou desde que ela foi feita).
// A chave leva o id da conta e o endereço do site, então uma conta nunca vê o rascunho de outra.
export interface RascunhoLocal {
  // Revisão do servidor sobre a qual a edição foi feita: serve para detectar que o site mudou nesse meio tempo.
  revisaoBase: number
  texto: string
  guardadoEm: string
}

const chave = (endereco: string) => {
  const conta = idDaContaLogada()
  return conta ? `prumo-rascunho:${conta}:${endereco}` : null
}

export function lerRascunho(endereco: string): RascunhoLocal | null {
  try {
    const nome = chave(endereco)
    const bruto = nome ? localStorage.getItem(nome) : null
    if (!bruto) return null
    const rascunho = JSON.parse(bruto) as RascunhoLocal
    return typeof rascunho.texto === 'string' && typeof rascunho.revisaoBase === 'number' ? rascunho : null
  } catch {
    return null
  }
}

// Quem chama não precisa tratar falha: sem espaço ou com o armazenamento bloqueado, a edição segue normal.
export function guardarRascunho(endereco: string, revisaoBase: number, texto: string) {
  try {
    const nome = chave(endereco)
    if (nome) localStorage.setItem(nome, JSON.stringify({ revisaoBase, texto, guardadoEm: new Date().toISOString() } satisfies RascunhoLocal))
  } catch {
    // Armazenamento cheio ou bloqueado: o rascunho local é só uma proteção extra.
  }
}

export function apagarRascunho(endereco: string) {
  try {
    const nome = chave(endereco)
    if (nome) localStorage.removeItem(nome)
  } catch {
    // Nada a fazer.
  }
}
