import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export const mfaAdminObrigatoria = () => process.env.AUTH_MFA_ADMIN_OBRIGATORIA === 'true'

// Segredos provisionados individualmente pelo operador, fora do código e dos logs.
// Base32 canônico, mínimo 160 bits; sem fallback ou segredo compartilhado.
function decodificarBase32(valor: string): Buffer | undefined {
  if (!/^[A-Z2-7]{32,128}$/.test(valor)) return
  const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let acumulado = 0, bits = 0
  const bytes: number[] = []
  for (const letra of valor) {
    acumulado = (acumulado << 5) | alfabeto.indexOf(letra)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes.push((acumulado >> bits) & 255)
      acumulado &= (1 << bits) - 1
    }
  }
  if (acumulado !== 0 || bytes.length < 20) return
  return Buffer.from(bytes)
}

export function segredoMfaAdmin(usuarioId: string): Buffer | undefined {
  try {
    const dados = JSON.parse(process.env.AUTH_MFA_ADMIN_SEGREDOS ?? '{}')
    if (!dados || typeof dados !== 'object' || !Object.hasOwn(dados, usuarioId)) return
    const valor = dados[usuarioId]
    if (typeof valor !== 'string') return
    // Nenhum segredo pode ser compartilhado por administradores.
    if (Object.values(dados).filter(v => v === valor).length !== 1) return
    return decodificarBase32(valor)
  } catch { return undefined }
}

export function codigoTotp(segredo: Buffer, passo: number): string {
  const contador = Buffer.alloc(8)
  contador.writeBigUInt64BE(BigInt(passo))
  const hash = createHmac('sha1', segredo).update(contador).digest()
  const pos = hash[hash.length - 1] & 15
  return ((hash.readUInt32BE(pos) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0')
}

export function passoTotpValido(segredo: Buffer, codigo: string, agora = Date.now()): number | null {
  if (!/^\d{6}$/.test(codigo)) return null
  const passo = Math.floor(agora / 30_000)
  for (const candidato of [passo, passo - 1, passo + 1]) {
    if (candidato >= 0 && timingSafeEqual(Buffer.from(codigoTotp(segredo, candidato)), Buffer.from(codigo))) return candidato
  }
  return null
}


// A assinatura da versão não revela o segredo e invalida sessões após sua rotação.
export function versaoMfaAdmin(usuarioId: string): string | undefined {
  const segredo = segredoMfaAdmin(usuarioId)
  return segredo ? createHmac('sha256', segredo).update('prumo-mfa-versao-v1:' + usuarioId).digest('hex') : undefined
}

// Códigos aleatórios de 128 bits, provisionados fora da aplicação.
// A configuração contém exclusivamente seus hashes, nunca os códigos originais.
export function hashRecuperacaoMfa(usuarioId: string, codigo: string): string | null {
  const normalizado = codigo.replace(/-/g, '').toLowerCase()
  if (!/^[a-f0-9]{32}$/.test(normalizado)) return null
  try {
    const dados = JSON.parse(process.env.AUTH_MFA_ADMIN_RECUPERACAO_HASHES ?? '{}')
    const hashes = dados && Object.hasOwn(dados, usuarioId) ? dados[usuarioId] : undefined
    if (!Array.isArray(hashes) || hashes.length > 20) return null
    const hash = createHash('sha256').update(normalizado).digest('hex')
    return hashes.some(h => typeof h === 'string' && /^[a-f0-9]{64}$/.test(h) &&
      timingSafeEqual(Buffer.from(h), Buffer.from(hash))) ? hash : null
  } catch { return null }
}
