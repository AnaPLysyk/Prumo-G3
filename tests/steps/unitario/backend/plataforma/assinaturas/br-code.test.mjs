import assert from 'node:assert/strict'
import { test } from 'node:test'

const {
  montarBrCode,
  validarBrCode,
  gerarQrDataUrl,
  gerarPixEstatico,
  gerarTxidUnico,
  sanitizarTxid,
  normalizarNomeRecebedor,
  normalizarCidade,
  valorCentavosParaReais,
  crc16CcittFalse,
  ErroBrCode,
} = await import('../../../../../../backend/plataforma/assinaturas/br-code.ts')

// CRC16-CCITT (FALSE) INDEPENDENTE: implementação table-driven (mecanismo diferente
// do bit-a-bit do módulo) para conferir o checksum sem reusar o código sob teste.
const TABELA_CRC = (() => {
  const tabela = new Uint16Array(256)
  for (let byte = 0; byte < 256; byte++) {
    let crc = byte << 8
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    tabela[byte] = crc
  }
  return tabela
})()
function crcIndependente(texto) {
  let crc = 0xffff
  for (const byte of Buffer.from(texto, 'ascii')) {
    crc = ((crc << 8) & 0xffff) ^ TABELA_CRC[((crc >> 8) ^ byte) & 0xff]
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

// Parser TLV independente para conferir campo a campo.
function lerCampos(payload) {
  const campos = []
  let pos = 0
  while (pos < payload.length) {
    const id = payload.slice(pos, pos + 2)
    const tamanho = Number(payload.slice(pos + 2, pos + 4))
    campos.push({ id, tamanho, valor: payload.slice(pos + 4, pos + 4 + tamanho) })
    pos += 4 + tamanho
  }
  return campos
}
const porId = (payload) => Object.fromEntries(lerCampos(payload).map((c) => [c.id, c]))

// Vetor oficial do manual BR Code do Banco Central (CRC 1D3D conferido acima por cálculo independente).
const VETOR_BCB =
  '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D'

const DADOS_REFERENCIA = {
  chave: 'pix@teste.local',
  nomeRecebedor: 'Prumo G3 Teste',
  cidade: 'Sao Paulo',
  valorCentavos: 2990,
  txid: 'ABC123',
}

test('CRC16-CCITT FALSE bate com vetores conhecidos (check value e payload oficial BCB)', () => {
  assert.equal(crc16CcittFalse('123456789'), '29B1')
  assert.equal(crc16CcittFalse(VETOR_BCB.slice(0, -4)), '1D3D')
  assert.equal(crcIndependente('123456789'), '29B1', 'a implementação independente confirma o check value')
})

test('payload oficial do BCB passa na validação estrutural e de checksum', () => {
  const r = validarBrCode(VETOR_BCB)
  assert.equal(r.valido, true, r.erro)
})

test('payload de referência confere campo a campo e CRC contra construção independente', () => {
  const payload = montarBrCode(DADOS_REFERENCIA)
  const campos = porId(payload)

  assert.equal(campos['00'].valor, '01')
  assert.equal(campos['26'].valor, '0014br.gov.bcb.pix0115pix@teste.local')
  assert.equal(campos['26'].tamanho, 37)
  assert.equal(campos['52'].valor, '0000')
  assert.equal(campos['53'].valor, '986')
  assert.equal(campos['54'].valor, '29.90')
  assert.equal(campos['58'].valor, 'BR')
  assert.equal(campos['59'].valor, 'PRUMO G3 TESTE')
  assert.equal(campos['60'].valor, 'SAO PAULO')
  assert.equal(campos['62'].valor, '0506ABC123')
  assert.equal(campos['63'].tamanho, 4)

  // Ordem crescente dos IDs, formato ID(2)+tamanho(2)+valor em todos os campos.
  const ids = lerCampos(payload).map((c) => Number(c.id))
  assert.deepEqual(ids, [...ids].sort((a, b) => a - b))
  assert.equal(lerCampos(payload).reduce((s, c) => s + 4 + c.tamanho, 0), payload.length)

  // Reconstrução totalmente independente do payload esperado.
  const esperadoSemCrc =
    '000201' + '2637' + '0014br.gov.bcb.pix' + '0115pix@teste.local' +
    '52040000' + '5303986' + '540529.90' + '5802BR' +
    '5914PRUMO G3 TESTE' + '6009SAO PAULO' + '62100506ABC123' + '6304'
  assert.equal(payload, esperadoSemCrc + crcIndependente(esperadoSemCrc))
  assert.equal(campos['63'].valor, crcIndependente(payload.slice(0, -4)))
})

test('round-trip: payload gerado valida; adulteração de checksum ou conteúdo é rejeitada', () => {
  const payload = montarBrCode(DADOS_REFERENCIA)
  assert.equal(validarBrCode(payload).valido, true)

  // Sensibilidade: trocar o último dígito do CRC precisa tornar o payload inválido.
  const ultimo = payload.at(-1)
  const adulterado = payload.slice(0, -1) + (ultimo === '0' ? '1' : '0')
  const r = validarBrCode(adulterado)
  assert.equal(r.valido, false)
  assert.match(r.erro, /CRC16 inválido/)
  assert.notEqual(crcIndependente(adulterado.slice(0, -4)), adulterado.slice(-4), 'checksum adulterado não confere')

  // Adulterar o valor sem recalcular o CRC também é rejeitado.
  const valorTroca = payload.replace('540529.90', '540539.90')
  assert.equal(validarBrCode(valorTroca).valido, false)

  // Payload truncado, campo obrigatório removido e CRC minúsculo são rejeitados.
  assert.equal(validarBrCode(payload.slice(0, -6)).valido, false)
  assert.equal(validarBrCode(payload.replace('5802BR', '')).valido, false)
  assert.equal(validarBrCode(payload.slice(0, -4) + payload.slice(-4).toLowerCase()).valido, false)
  assert.equal(validarBrCode('lixo').valido, false)
})

test('centavos → reais exato: 1 centavo, valores grandes e omissão do campo 54', () => {
  assert.equal(valorCentavosParaReais(1), '0.01')
  assert.equal(valorCentavosParaReais(100), '1.00')
  assert.equal(valorCentavosParaReais(2990), '29.90')
  assert.equal(valorCentavosParaReais(999999999999), '9999999999.99')

  const umCentavo = porId(montarBrCode({ ...DADOS_REFERENCIA, valorCentavos: 1 }))
  assert.equal(umCentavo['54'].valor, '0.01')
  assert.equal(umCentavo['54'].tamanho, 4)

  const grande = porId(montarBrCode({ ...DADOS_REFERENCIA, valorCentavos: 999999999999 }))
  assert.equal(grande['54'].valor, '9999999999.99')
  assert.equal(grande['54'].tamanho, 13)

  // Valor 0 ou ausente → campo 54 omitido (documentado no módulo).
  assert.equal(porId(montarBrCode({ ...DADOS_REFERENCIA, valorCentavos: 0 }))['54'], undefined)
  const semValor = { ...DADOS_REFERENCIA }
  delete semValor.valorCentavos
  const omitido = montarBrCode(semValor)
  assert.equal(porId(omitido)['54'], undefined)
  assert.equal(validarBrCode(omitido).valido, true)

  assert.throws(() => valorCentavosParaReais(-1), ErroBrCode)
  assert.throws(() => valorCentavosParaReais(1.5), ErroBrCode)
  assert.throws(() => valorCentavosParaReais(1000000000000), ErroBrCode)
})

test('normalização: acentos removidos, maiúsculas e limites de nome/cidade', () => {
  assert.equal(normalizarNomeRecebedor('José Conceição da Silva'), 'JOSE CONCEICAO DA SILVA')
  assert.equal(normalizarCidade('São Paulo'), 'SAO PAULO')
  assert.equal(normalizarNomeRecebedor('a'.repeat(40)).length, 25)
  assert.equal(normalizarCidade('b'.repeat(40)).length, 15)

  const payload = montarBrCode({ ...DADOS_REFERENCIA, nomeRecebedor: 'José Conceição', cidade: 'Brasília' })
  const campos = porId(payload)
  assert.equal(campos['59'].valor, 'JOSE CONCEICAO')
  assert.equal(campos['60'].valor, 'BRASILIA')
  assert.equal(validarBrCode(payload).valido, true)

  assert.throws(() => normalizarNomeRecebedor('###'), ErroBrCode)
})

test('txid: sanitizado, limitado a 25 alfanuméricos, padrão *** e exclusivo quando solicitado', () => {
  assert.equal(sanitizarTxid('_pedido-42 çã!'), 'pedido42ca')
  assert.equal(sanitizarTxid(''), '***')
  assert.equal(sanitizarTxid('x'.repeat(40)).length, 25)

  const padrao = porId(montarBrCode({ chave: 'pix@teste.local', nomeRecebedor: 'Fulano', cidade: 'Recife' }))
  assert.equal(padrao['62'].valor, '0503***')

  const a = montarBrCode({ ...DADOS_REFERENCIA, gerarTxid: true })
  const b = montarBrCode({ ...DADOS_REFERENCIA, gerarTxid: true })
  const txidA = porId(a)['62'].valor.slice(4)
  const txidB = porId(b)['62'].valor.slice(4)
  assert.notEqual(txidA, txidB, 'txid exclusivo por chamada')
  assert.match(txidA, /^[A-Za-z0-9]{1,25}$/)
  assert.match(txidB, /^[A-Za-z0-9]{1,25}$/)
  assert.notEqual(gerarTxidUnico(), gerarTxidUnico())
  assert.equal(validarBrCode(a).valido, true)
})

test('entradas inválidas são rejeitadas na montagem', () => {
  assert.throws(() => montarBrCode({ ...DADOS_REFERENCIA, chave: '' }), ErroBrCode)
  assert.throws(() => montarBrCode({ ...DADOS_REFERENCIA, chave: 'x'.repeat(78) }), ErroBrCode)
  assert.throws(() => montarBrCode({ ...DADOS_REFERENCIA, chave: 'cháve@x.com' }), ErroBrCode)
  assert.throws(() => montarBrCode({ ...DADOS_REFERENCIA, nomeRecebedor: '' }), ErroBrCode)
  assert.throws(() => montarBrCode({ ...DADOS_REFERENCIA, cidade: '!!!' }), ErroBrCode)
})

test('QR data URL PNG gerado localmente e Copia e Cola é o próprio payload', async () => {
  const pix = await gerarPixEstatico(DADOS_REFERENCIA)
  assert.equal(pix.copiaECola, pix.payload)
  assert.equal(validarBrCode(pix.payload).valido, true)
  assert.ok(pix.qrDataUrl.startsWith('data:image/png;base64,'), 'prefixo data:image/png')
  const base64 = pix.qrDataUrl.slice('data:image/png;base64,'.length)
  assert.ok(base64.length > 100, 'QR não vazio')
  const png = Buffer.from(base64, 'base64')
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'assinatura PNG válida')

  const direto = await gerarQrDataUrl(pix.payload)
  assert.ok(direto.startsWith('data:image/png;base64,'))
  const corrompido = pix.payload.slice(0, -1) + (pix.payload.at(-1) === '0' ? '1' : '0')
  await assert.rejects(() => gerarQrDataUrl(corrompido), ErroBrCode)
})