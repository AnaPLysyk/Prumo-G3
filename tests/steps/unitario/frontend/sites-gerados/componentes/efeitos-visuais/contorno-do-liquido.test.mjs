import assert from 'node:assert/strict'
import test from 'node:test'
import { medirContornoDoLiquido } from '../../../../../../../frontend/sites-gerados/componentes/efeitos-visuais/movimento-continuo-do-site.ts'

// Foto sintética de 600x400: o líquido ocupa as colunas 250-350 até a linha 200 e 270-330 daí até a linha 300.
function fotoComLiquido() {
  const largura = 600, altura = 400
  const pixels = new Uint8ClampedArray(largura * altura * 4)
  const pintar = (x, y) => { const i = (y * largura + x) * 4; pixels.set([120, 20, 40, 255], i) }
  for (let y = 100; y < 300; y++) {
    const [de, ate] = y < 200 ? [250, 350] : [270, 330]
    for (let x = de; x < ate; x++) pintar(x, y)
  }
  pintar(10, 250) // pontinho solto: não deve mudar o contorno
  return { pixels, largura, altura }
}

test('dado uma foto com líquido, mede as bordas esquerda e direita de cada linha', () => {
  const { pixels, largura, altura } = fotoComLiquido()
  const contorno = medirContornoDoLiquido(pixels, largura, altura, 150, 150)
  assert.ok(contorno)
  assert.equal(contorno.limitesInicio, 150)
  assert.equal(contorno.limites.length, 300) // 150 linhas, dois números por linha
  assert.deepEqual(contorno.limites.slice(0, 2), [250, 350]) // linha 150
  const linha250 = contorno.limites.slice((250 - 150) * 2, (250 - 150) * 2 + 2)
  assert.deepEqual(linha250, [270, 330]) // o pontinho em x=10 foi ignorado
})

test('dado uma foto sem líquido abaixo da linha pedida, devolve nulo', () => {
  const { pixels, largura, altura } = fotoComLiquido()
  assert.equal(medirContornoDoLiquido(pixels, largura, altura, 320), null)
})

test('dado um degrau de largura, a média de 5 linhas suaviza a borda sem passar dos valores medidos', () => {
  const { pixels, largura, altura } = fotoComLiquido()
  const { limites } = medirContornoDoLiquido(pixels, largura, altura, 100, 200)
  const linhaDoDegrau = (200 - 100) * 2
  assert.ok(limites[linhaDoDegrau] > 250 && limites[linhaDoDegrau] < 270)
  assert.ok(limites.every((n) => n >= 250 && n <= 350))
})
