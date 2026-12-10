import { randomBytes } from 'node:crypto'
import { toDataURL } from 'qrcode'

/**
 * Gerador de BR Code Pix estático (padrão EMV® QRCPS-MPM do Banco Central).
 *
 * Regras de sanitização documentadas:
 * - nomeRecebedor/cidade: acentos removidos via normalize('NFD'), convertido para
 *   maiúsculas; mantém apenas [A-Z0-9 .,-] (demais caracteres são removidos);
 *   truncado em 25 (nome) / 15 (cidade) caracteres, conforme limite do padrão.
 * - chave: apenas aparada (trim); precisa ser ASCII imprimível (0x20..0x7E),
 *   não vazia e com no máximo 77 caracteres (limite do campo 26 com GUI br.gov.bcb.pix).
 *   O formato da chave (CPF/CNPJ/e-mail/telefone/EVP) não é validado aqui.
 * - txid: acentos removidos, mantém apenas [A-Za-z0-9] (case preservado), máx 25.
 *   Ausente/vazio após sanitização → '***' (valor previsto pelo BCB para estático).
 *   Com gerarTxid=true, um txid alfanumérico exclusivo é criado por chamada.
 * - valorCentavos: inteiro ≥ 0. Zero ou ausente → campo 54 OMITIDO (o BR Code
 *   estático permite valor opcional; o pagador digita no app do banco).
 *   Conversão exata por aritmética inteira, sem ponto flutuante.
 */

export interface DadosBrCode {
  chave: string
  nomeRecebedor: string
  cidade: string
  valorCentavos?: number
  txid?: string
  /** Quando true, gera um txid alfanumérico exclusivo por chamada (ignora `txid`). */
  gerarTxid?: boolean
}

export interface ResultadoValidacaoBrCode {
  valido: boolean
  erro?: string
}

export interface PixEstatico {
  /** Payload EMV completo, incluindo o campo 63 (CRC16). */
  payload: string
  /** Pix Copia e Cola: o próprio payload textual. */
  copiaECola: string
  /** QR Code PNG como data URL, gerado localmente (sem serviço externo). */
  qrDataUrl: string
}

export class ErroBrCode extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ErroBrCode'
  }
}

const LIMITE_NOME = 25
const LIMITE_CIDADE = 15
const LIMITE_TXID = 25
const LIMITE_CHAVE = 77
const LIMITE_VALOR_CENTAVOS = 999_999_999_999 // campo 54 tem no máx 13 chars: 9999999999.99

function semAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export function normalizarNomeRecebedor(nome: string): string {
  const limpo = semAcentos(String(nome ?? ''))
    .toUpperCase()
    .replace(/[^A-Z0-9 .,-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITE_NOME)
    .trim()
  if (!limpo) throw new ErroBrCode('nomeRecebedor vazio após normalização')
  return limpo
}

export function normalizarCidade(cidade: string): string {
  const limpo = semAcentos(String(cidade ?? ''))
    .toUpperCase()
    .replace(/[^A-Z0-9 .,-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LIMITE_CIDADE)
    .trim()
  if (!limpo) throw new ErroBrCode('cidade vazia após normalização')
  return limpo
}

export function sanitizarTxid(txid: string): string {
  const limpo = semAcentos(String(txid ?? '')).replace(/[^A-Za-z0-9]/g, '').slice(0, LIMITE_TXID)
  return limpo || '***'
}

/** Txid alfanumérico exclusivo por chamada (25 chars, hex de 12 bytes + sufixo temporal). */
export function gerarTxidUnico(): string {
  const base = Date.now().toString(36).toUpperCase()
  const aleatorio = randomBytes(9).toString('hex').toUpperCase()
  return (aleatorio + base).slice(0, LIMITE_TXID)
}

function validarChave(chave: string): string {
  const aparada = String(chave ?? '').trim()
  if (!aparada) throw new ErroBrCode('chave Pix vazia')
  if (aparada.length > LIMITE_CHAVE) throw new ErroBrCode(`chave Pix excede ${LIMITE_CHAVE} caracteres`)
  if (!/^[\x20-\x7E]+$/.test(aparada)) throw new ErroBrCode('chave Pix contém caracteres não ASCII imprimíveis')
  return aparada
}

export function valorCentavosParaReais(valorCentavos: number): string {
  if (!Number.isInteger(valorCentavos) || valorCentavos < 0) {
    throw new ErroBrCode('valorCentavos deve ser inteiro ≥ 0')
  }
  if (valorCentavos > LIMITE_VALOR_CENTAVOS) {
    throw new ErroBrCode('valorCentavos excede o limite do campo 54 (13 caracteres)')
  }
  const reais = Math.floor(valorCentavos / 100)
  const centavos = String(valorCentavos % 100).padStart(2, '0')
  return `${reais}.${centavos}`
}

/** CRC16-CCITT (FALSE): polinômio 0x1021, init 0xFFFF, sem reflexão, sem xor final. */
export function crc16CcittFalse(texto: string): string {
  let crc = 0xffff
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

function campo(id: string, valor: string): string {
  if (valor.length > 99) throw new ErroBrCode(`campo ${id} excede 99 caracteres`)
  return id + String(valor.length).padStart(2, '0') + valor
}

/** Monta o payload BR Code completo (com campo 63/CRC16) a partir dos dados. */
export function montarBrCode(dados: DadosBrCode): string {
  const chave = validarChave(dados.chave)
  const nome = normalizarNomeRecebedor(dados.nomeRecebedor)
  const cidade = normalizarCidade(dados.cidade)
  const txid = dados.gerarTxid ? gerarTxidUnico() : sanitizarTxid(dados.txid ?? '')

  const merchantAccountInfo = campo('00', 'br.gov.bcb.pix') + campo('01', chave)
  const additionalData = campo('05', txid)

  let semCrc =
    campo('00', '01') +
    campo('26', merchantAccountInfo) +
    campo('52', '0000') +
    campo('53', '986')
  // Valor 0 ou ausente: campo 54 omitido (valor opcional no BR Code estático).
  if (dados.valorCentavos !== undefined && dados.valorCentavos !== 0) {
    semCrc += campo('54', valorCentavosParaReais(dados.valorCentavos))
  }
  semCrc +=
    campo('58', 'BR') +
    campo('59', nome) +
    campo('60', cidade) +
    campo('62', additionalData) +
    '6304'
  return semCrc + crc16CcittFalse(semCrc)
}

interface Tlv {
  id: string
  valor: string
  inicio: number
  fim: number
}

function lerTlv(texto: string): Tlv[] | string {
  const campos: Tlv[] = []
  let pos = 0
  while (pos < texto.length) {
    if (pos + 4 > texto.length) return `cabeçalho TLV incompleto na posição ${pos}`
    const id = texto.slice(pos, pos + 2)
    const tamanhoBruto = texto.slice(pos + 2, pos + 4)
    if (!/^\d{2}$/.test(id)) return `ID inválido na posição ${pos}`
    if (!/^\d{2}$/.test(tamanhoBruto)) return `tamanho inválido no campo ${id}`
    const tamanho = Number(tamanhoBruto)
    const inicio = pos + 4
    const fim = inicio + tamanho
    if (fim > texto.length) return `campo ${id} truncado (tamanho ${tamanho})`
    campos.push({ id, valor: texto.slice(inicio, fim), inicio, fim })
    pos = fim
  }
  return campos
}

/** Valida estrutura TLV, campos obrigatórios e checksum de um payload completo. */
export function validarBrCode(payload: string): ResultadoValidacaoBrCode {
  if (typeof payload !== 'string' || payload.length < 8) return { valido: false, erro: 'payload curto demais' }
  if (!/^[\x20-\x7E]*$/.test(payload)) return { valido: false, erro: 'payload contém caracteres não ASCII' }
  if (!payload.startsWith('000201')) return { valido: false, erro: 'campo 00 (payload format) ausente ou diferente de 01' }
  if (!/6304[0-9A-F]{4}$/.test(payload)) return { valido: false, erro: 'campo 63 (CRC16) ausente, malformado ou fora do fim' }

  const lidos = lerTlv(payload)
  if (typeof lidos === 'string') return { valido: false, erro: lidos }

  const porId = new Map<string, Tlv>()
  let idAnterior = -1
  for (const c of lidos) {
    const num = Number(c.id)
    if (num <= idAnterior) return { valido: false, erro: `campos fora de ordem ou duplicados (${c.id})` }
    idAnterior = num
    porId.set(c.id, c)
  }
  for (const obrigatorio of ['00', '26', '52', '53', '58', '59', '60']) {
    if (!porId.has(obrigatorio)) return { valido: false, erro: `campo obrigatório ${obrigatorio} ausente` }
  }
  const ultimo = lidos[lidos.length - 1]
  if (ultimo.id !== '63') return { valido: false, erro: 'campo 63 não é o último campo' }

  if (porId.get('53')!.valor !== '986') return { valido: false, erro: 'moeda (53) diferente de 986' }
  if (porId.get('58')!.valor !== 'BR') return { valido: false, erro: 'país (58) diferente de BR' }
  const nome = porId.get('59')!.valor
  if (!nome || nome.length > LIMITE_NOME) return { valido: false, erro: 'nome do recebedor (59) vazio ou acima de 25' }
  const cidade = porId.get('60')!.valor
  if (!cidade || cidade.length > LIMITE_CIDADE) return { valido: false, erro: 'cidade (60) vazia ou acima de 15' }

  const conta = lerTlv(porId.get('26')!.valor)
  if (typeof conta === 'string') return { valido: false, erro: `campo 26 inválido: ${conta}` }
  const gui = conta.find((c) => c.id === '00')
  const chave = conta.find((c) => c.id === '01')
  if (!gui || gui.valor !== 'br.gov.bcb.pix') return { valido: false, erro: 'GUI do campo 26 diferente de br.gov.bcb.pix' }
  if (!chave || !chave.valor) return { valido: false, erro: 'chave Pix (26/01) ausente' }

  const valor = porId.get('54')
  if (valor && !/^\d{1,10}\.\d{2}$/.test(valor.valor)) return { valido: false, erro: 'valor (54) malformado' }

  const adicional = porId.get('62')
  if (adicional) {
    const sub = lerTlv(adicional.valor)
    if (typeof sub === 'string') return { valido: false, erro: `campo 62 inválido: ${sub}` }
    const txid = sub.find((c) => c.id === '05')
    if (!txid || !txid.valor || txid.valor.length > LIMITE_TXID) return { valido: false, erro: 'txid (62/05) ausente ou acima de 25' }
  }

  const crcInformado = payload.slice(-4)
  const crcCalculado = crc16CcittFalse(payload.slice(0, -4))
  if (crcInformado !== crcCalculado) {
    return { valido: false, erro: `CRC16 inválido: informado ${crcInformado}, calculado ${crcCalculado}` }
  }
  return { valido: true }
}

/** Gera o QR Code do payload como data URL PNG, localmente via 'qrcode'. */
export async function gerarQrDataUrl(payload: string): Promise<string> {
  const validacao = validarBrCode(payload)
  if (!validacao.valido) throw new ErroBrCode(`payload BR Code inválido: ${validacao.erro}`)
  return toDataURL(payload, { errorCorrectionLevel: 'M', margin: 2, width: 320 })
}

/** Conveniência: payload + Copia e Cola (o próprio payload) + QR data URL. */
export async function gerarPixEstatico(dados: DadosBrCode): Promise<PixEstatico> {
  const payload = montarBrCode(dados)
  return { payload, copiaECola: payload, qrDataUrl: await gerarQrDataUrl(payload) }
}