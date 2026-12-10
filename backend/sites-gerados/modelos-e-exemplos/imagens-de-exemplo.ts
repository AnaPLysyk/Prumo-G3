// Imagens próprias dos sites de exemplo, desenhadas por código (sem foto de terceiros, sem SVG).
// Cada imagem é um PNG raster pequeno, devolvido como data:image/png para entrar direto no documento do site.
import { deflateSync } from 'node:zlib'

export type Cor = readonly [number, number, number]
type Pintor = (x: number, y: number) => Cor

export const hex = (valor: string): Cor => [1, 3, 5].map((i) => parseInt(valor.slice(i, i + 2), 16)) as unknown as Cor
const limitar = (valor: number, minimo = 0, maximo = 1) => Math.min(maximo, Math.max(minimo, valor))
const misturar = (a: Cor, b: Cor, t: number): Cor => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

// ---------- PNG ----------
const TABELA_CRC = (() => {
  const tabela = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    tabela[n] = c >>> 0
  }
  return tabela
})()

function crc32(dados: Buffer) {
  let c = 0xffffffff
  for (const byte of dados) c = TABELA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function bloco(tipo: string, dados: Buffer) {
  const cabecalho = Buffer.alloc(8)
  cabecalho.writeUInt32BE(dados.length, 0)
  cabecalho.write(tipo, 4, 'ascii')
  const rodape = Buffer.alloc(4)
  rodape.writeUInt32BE(crc32(Buffer.concat([cabecalho.subarray(4), dados])), 0)
  return Buffer.concat([cabecalho, dados, rodape])
}

export function codificarPng(largura: number, altura: number, pintar: Pintor) {
  const linhas = Buffer.alloc((largura * 3 + 1) * altura)
  const anterior = Buffer.alloc(largura * 3)
  const atual = Buffer.alloc(largura * 3)
  for (let y = 0; y < altura; y += 1) {
    for (let x = 0; x < largura; x += 1) {
      const [r, g, b] = pintar(x + 0.5, y + 0.5)
      atual[x * 3] = Math.round(limitar(r, 0, 255))
      atual[x * 3 + 1] = Math.round(limitar(g, 0, 255))
      atual[x * 3 + 2] = Math.round(limitar(b, 0, 255))
    }
    // Filtro "Sub": gradientes suaves viram quase só zeros e comprimem muito bem.
    const inicio = y * (largura * 3 + 1)
    linhas[inicio] = 1
    for (let i = 0; i < largura * 3; i += 1) {
      linhas[inicio + 1 + i] = (atual[i] - (i >= 3 ? atual[i - 3] : 0)) & 0xff
    }
    atual.copy(anterior)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(largura, 0)
  ihdr.writeUInt32BE(altura, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco('IHDR', ihdr),
    bloco('IDAT', deflateSync(linhas, { level: 9 })),
    bloco('IEND', Buffer.alloc(0)),
  ])
}

// ---------- Formas (distância com sinal: negativo = dentro) ----------
export interface Forma {
  distancia: (x: number, y: number) => number
  cor: Cor | Pintor
  opacidade?: number
}

export const circulo = (cx: number, cy: number, r: number) => (x: number, y: number) => Math.hypot(x - cx, y - cy) - r
export const anel = (cx: number, cy: number, r: number, espessura: number) => (x: number, y: number) =>
  Math.abs(Math.hypot(x - cx, y - cy) - r) - espessura / 2
export const elipse = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) =>
  (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry)
export const retangulo = (cx: number, cy: number, meiaLargura: number, meiaAltura: number, raio = 0) => (x: number, y: number) => {
  const dx = Math.abs(x - cx) - meiaLargura + raio
  const dy = Math.abs(y - cy) - meiaAltura + raio
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - raio
}
// Arco de janela: retângulo com o topo semicircular.
export const arco = (cx: number, base: number, meiaLargura: number, altura: number) => (x: number, y: number) =>
  Math.min(
    retangulo(cx, base - (altura - meiaLargura) / 2, meiaLargura, (altura - meiaLargura) / 2)(x, y),
    circulo(cx, base - altura + meiaLargura, meiaLargura)(x, y),
  )
export const uniao = (...formas: Array<(x: number, y: number) => number>) => (x: number, y: number) =>
  Math.min(...formas.map((forma) => forma(x, y)))

export const gradiente = (de: Cor, para: Cor, anguloGraus: number, largura: number, altura: number): Pintor => {
  const rad = (anguloGraus * Math.PI) / 180
  const dx = Math.sin(rad)
  const dy = -Math.cos(rad)
  const extensao = Math.abs(largura * dx) + Math.abs(altura * dy)
  return (x, y) => misturar(de, para, limitar(((x - largura / 2) * dx + (y - altura / 2) * dy) / extensao + 0.5))
}

export const radial = (de: Cor, para: Cor, cx: number, cy: number, raio: number): Pintor => (x, y) =>
  misturar(de, para, limitar(Math.hypot(x - cx, y - cy) / raio))

// Desenha o fundo e, por cima, cada forma com borda suave (1 pixel de suavização).
export function desenhar(largura: number, altura: number, fundo: Cor | Pintor, formas: Forma[]) {
  const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`
  const base: Pintor = typeof fundo === 'function' ? fundo : () => fundo
  const png = codificarPng(largura, altura, (x, y) => {
    let cor = base(x, y)
    for (const forma of formas) {
      const cobertura = limitar(0.5 - forma.distancia(x, y)) * (forma.opacidade ?? 1)
      if (cobertura <= 0) continue
      const pintura = typeof forma.cor === 'function' ? forma.cor(x, y) : forma.cor
      cor = misturar(cor, pintura, cobertura)
    }
    return cor
  })
  return dataUrl(png)
}

const f = (distancia: Forma['distancia'], cor: Cor | Pintor, opacidade?: number): Forma => ({ distancia, cor, opacidade })

// Pontos espalhados de forma determinística (granola, sementes, estrelas).
function espalhar(quantidade: number, semente: number, largura: number, altura: number) {
  let estado = semente
  const proximo = () => {
    estado = (estado * 1664525 + 1013904223) % 4294967296
    return estado / 4294967296
  }
  return Array.from({ length: quantidade }, () => [proximo() * largura, proximo() * altura, proximo()] as const)
}

// ---------- Cenas dos nove exemplos ----------
const L = 960
const A = 600

export const imagens = {
  // Retrato abstrato, editorial, em tons neutros.
  retrato: () => desenhar(L, A, gradiente(hex('#e9e2d6'), hex('#cfc3b0'), 160, L, A), [
    f(circulo(700, 260, 210), hex('#1f1d1a')),
    f(arco(700, 600, 280, 360), hex('#2c2926')),
    f(circulo(700, 215, 92), hex('#d9b99b')),
    f(anel(330, 300, 190, 5), hex('#222222'), 0.8),
    f(anel(330, 300, 130, 3), hex('#8b8174'), 0.9),
    f(retangulo(150, 520, 90, 5), hex('#222222')),
    f(retangulo(130, 545, 60, 5), hex('#8b8174')),
  ]),
  projetoUm: () => desenhar(L, A, gradiente(hex('#f2ebe0'), hex('#d8c9b3'), 135, L, A), [
    f(retangulo(480, 300, 330, 200, 22), hex('#ffffff')),
    f(retangulo(300, 300, 130, 160, 14), hex('#222222')),
    f(retangulo(560, 230, 150, 18, 9), hex('#c9b9a4')),
    f(retangulo(540, 290, 130, 12, 6), hex('#e2d9c9')),
    f(retangulo(560, 340, 150, 12, 6), hex('#e2d9c9')),
    f(circulo(660, 420, 40), hex('#8b8174')),
  ]),
  projetoDois: () => desenhar(L, A, gradiente(hex('#1f1d1a'), hex('#3a352e'), 120, L, A), [
    f(circulo(480, 300, 220), hex('#f4f0e8')),
    f(circulo(480, 300, 150), hex('#c9b9a4')),
    f(circulo(480, 300, 70), hex('#222222')),
    f(anel(480, 300, 260, 4), hex('#8b8174')),
  ]),
  projetoTres: () => desenhar(L, A, gradiente(hex('#c9b9a4'), hex('#f4f0e8'), 200, L, A), [
    f(arco(300, 560, 150, 420), hex('#222222')),
    f(arco(620, 560, 150, 300), hex('#8b8174')),
    f(arco(830, 560, 90, 200), hex('#ffffff')),
  ]),

  // Tigela de açaí vista de cima, com frutas e granola.
  acaiTigela: () => desenhar(L, A, radial(hex('#fff4df'), hex('#e6cbf2'), 480, 300, 620), [
    f(circulo(480, 310, 250), hex('#ffffff')),
    f(circulo(480, 310, 232), hex('#e9dcf2')),
    f(circulo(480, 310, 205), (x, y) => misturar(hex('#3a1559'), hex('#7a37a6'), limitar((Math.hypot(x - 430, y - 260)) / 300))),
    ...[[400, 250], [470, 230], [540, 255], [585, 310], [560, 375], [490, 405], [415, 385], [372, 320]].map(([x, y]) =>
      f(circulo(x, y, 34), hex('#f8e08e'))),
    ...[[400, 250], [470, 230], [540, 255], [585, 310], [560, 375], [490, 405], [415, 385], [372, 320]].map(([x, y]) =>
      f(circulo(x, y, 18), hex('#fbeeb6'))),
    f(circulo(480, 318, 44), hex('#e63e6d')),
    f(circulo(490, 308, 14), hex('#ff8fa9'), 0.9),
    ...espalhar(46, 11, 1, 1).map(([a, b]) => {
      const ang = a * Math.PI * 2
      const dist = 40 + b * 150
      return f(elipse(480 + Math.cos(ang) * dist, 310 + Math.sin(ang) * dist, 9, 5), hex('#b4803c'))
    }),
    f(circulo(130, 110, 60), hex('#9bc34d'), 0.9),
    f(circulo(840, 500, 70), hex('#9bc34d'), 0.85),
    f(circulo(850, 110, 40), hex('#8b44b6'), 0.5),
  ]),
  acaiCopo: () => desenhar(L, A, gradiente(hex('#512476'), hex('#8b44b6'), 150, L, A), [
    f(retangulo(480, 330, 150, 220, 40), hex('#fff4df')),
    f(retangulo(480, 360, 134, 190, 34), hex('#3a1559')),
    f(circulo(480, 190, 120), hex('#8b44b6')),
    f(circulo(430, 160, 36), hex('#fbeeb6')),
    f(circulo(520, 150, 30), hex('#e63e6d')),
    f(retangulo(560, 90, 8, 130, 4), hex('#9bc34d')),
  ]),

  // Prato visto de cima.
  prato: () => desenhar(L, A, gradiente(hex('#3b2a22'), hex('#753c2e'), 140, L, A), [
    f(circulo(480, 300, 270), hex('#f6efe4')),
    f(anel(480, 300, 240, 6), hex('#d9c5a4')),
    f(circulo(480, 300, 190), hex('#fff9ef')),
    f(circulo(450, 290, 105), hex('#bc824d')),
    f(circulo(450, 290, 75), hex('#d9a066')),
    f(elipse(560, 340, 70, 34), hex('#55634a')),
    f(elipse(380, 360, 55, 28), hex('#55634a')),
    f(circulo(540, 250, 16), hex('#b23a48')),
    f(circulo(575, 275, 12), hex('#b23a48')),
    f(retangulo(850, 300, 12, 230, 6), hex('#d9d9d9')),
    f(retangulo(110, 300, 12, 230, 6), hex('#d9d9d9')),
  ]),

  // Vitrine de moda: arcos e círculo em tons de areia.
  modaVitrine: () => desenhar(L, A, gradiente(hex('#f1ece5'), hex('#d9cdbd'), 170, L, A), [
    f(arco(250, 600, 140, 470), hex('#181818')),
    f(arco(480, 600, 140, 380), hex('#c3b5a3')),
    f(arco(710, 600, 140, 300), hex('#77736c')),
    f(circulo(710, 150, 70), hex('#181818')),
    f(retangulo(480, 150, 70, 4), hex('#181818')),
    f(retangulo(250, 90, 40, 4), hex('#77736c')),
  ]),
  modaPecaUm: () => desenhar(L, A, gradiente(hex('#e7dfd6'), hex('#c3b5a3'), 150, L, A), [
    f(uniao(
      retangulo(480, 330, 120, 190, 10),
      retangulo(300, 220, 90, 40, 10),
      retangulo(660, 220, 90, 40, 10),
    ), hex('#181818')),
    f(circulo(480, 150, 40), hex('#e7dfd6')),
  ]),
  modaPecaDois: () => desenhar(L, A, gradiente(hex('#181818'), hex('#3a3834'), 150, L, A), [
    f(elipse(480, 330, 190, 220), hex('#c3b5a3')),
    f(elipse(480, 330, 130, 160), hex('#77736c')),
    f(retangulo(480, 120, 10, 70, 5), hex('#c3b5a3')),
  ]),
  modaPecaTres: () => desenhar(L, A, gradiente(hex('#f1ece5'), hex('#ffffff'), 90, L, A), [
    f(retangulo(480, 340, 200, 160, 10), hex('#77736c')),
    f(retangulo(480, 215, 140, 22, 11), hex('#181818')),
    f(circulo(480, 340, 56), hex('#c3b5a3')),
  ]),

  // Painel de um aplicativo (SaaS).
  painelSaas: () => desenhar(L, A, gradiente(hex('#0b1220'), hex('#1b3a8a'), 130, L, A), [
    f(retangulo(480, 310, 400, 240, 24), hex('#f3f6ff')),
    f(retangulo(130, 310, 70, 220, 18), hex('#15264b'), 1),
    f(retangulo(310, 170, 180, 18, 9), hex('#c7d4f5')),
    f(retangulo(300, 210, 130, 10, 5), hex('#dfe7fb')),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const altura = [60, 110, 80, 150, 120, 180, 140][i]
      return f(retangulo(280 + i * 62, 440 - altura / 2, 20, altura / 2, 8), i === 5 ? hex('#3868ec') : hex('#8cb7ff'))
    }),
    f(retangulo(700, 200, 120, 60, 14), hex('#3868ec')),
    f(retangulo(700, 200, 70, 8, 4), hex('#ffffff'), 0.9),
    f(circulo(790, 410, 70), hex('#8cb7ff')),
    f(circulo(790, 410, 44), hex('#f3f6ff')),
    f(circulo(790, 410, 22), hex('#3868ec')),
  ]),

  // Apresentação comercial: círculos sobrepostos em cores fortes.
  geometria: () => desenhar(L, A, gradiente(hex('#fff4e6'), hex('#ffd8a8'), 160, L, A), [
    f(circulo(330, 320, 230), hex('#e8590c'), 0.95),
    f(circulo(600, 300, 190), hex('#1c7ed6'), 0.85),
    f(circulo(760, 360, 120), hex('#ffd43b'), 0.9),
    f(anel(480, 300, 280, 6), hex('#3d1a05')),
    f(retangulo(160, 520, 110, 8), hex('#3d1a05')),
  ]),
  graficoApresentacao: () => desenhar(L, A, hex('#3d1a05'), [
    ...[90, 150, 220, 300, 380].map((altura, i) =>
      f(retangulo(180 + i * 150, 540 - altura / 2, 55, altura / 2, 10), i === 4 ? hex('#ffd43b') : hex('#ff922b'))),
    f(retangulo(480, 560, 420, 4), hex('#fff4e6'), 0.7),
  ]),

  // Terminal / código para o projeto open-source.
  terminal: () => desenhar(L, A, hex('#0d1117'), [
    f(retangulo(480, 300, 420, 250, 18), hex('#161b22')),
    f(retangulo(480, 85, 420, 28, 18), hex('#21262d')),
    f(circulo(100, 85, 9), hex('#ff5f56')),
    f(circulo(130, 85, 9), hex('#ffbd2e')),
    f(circulo(160, 85, 9), hex('#27c93f')),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const larguras = [150, 240, 100, 210, 170, 260, 120]
      return f(retangulo(130 + larguras[i] / 2, 150 + i * 48, larguras[i] / 2, 8, 4), i % 3 === 0 ? hex('#3fb950') : i % 3 === 1 ? hex('#58a6ff') : hex('#e6edf3'), 0.85)
    }),
    f(retangulo(580, 450, 10, 18, 2), hex('#3fb950')),
  ]),
  rede: () => desenhar(L, A, gradiente(hex('#0d1117'), hex('#16222f'), 120, L, A), [
    ...[[200, 150], [480, 90], [760, 170], [320, 340], [620, 330], [180, 480], [480, 500], [800, 470]].map(([x, y], i) =>
      f(circulo(x, y, i % 2 ? 26 : 38), i % 3 === 0 ? hex('#3fb950') : i % 3 === 1 ? hex('#58a6ff') : hex('#d29922'))),
    ...[[200, 150, 480, 90], [480, 90, 760, 170], [200, 150, 320, 340], [480, 90, 620, 330], [760, 170, 620, 330], [320, 340, 620, 330], [320, 340, 180, 480], [320, 340, 480, 500], [620, 330, 800, 470], [480, 500, 800, 470]].map(([x1, y1, x2, y2]) =>
      f((x, y) => {
        const dx = x2 - x1
        const dy = y2 - y1
        const t = limitar(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy))
        return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) - 2
      }, hex('#30363d'))),
  ]),

  // Serviços: formas orgânicas suaves em verde-água.
  bemEstar: () => desenhar(L, A, gradiente(hex('#effaf6'), hex('#bfe9dc'), 160, L, A), [
    f(elipse(300, 330, 220, 120), hex('#48c9b0'), 0.85),
    f(elipse(640, 270, 240, 130), hex('#117a65'), 0.9),
    f(circulo(480, 250, 90), hex('#f5b041')),
    f(anel(480, 250, 130, 4), hex('#117a65'), 0.6),
    f(elipse(780, 480, 150, 60), hex('#f5b041'), 0.6),
    f(elipse(160, 130, 90, 40), hex('#ffffff'), 0.7),
  ]),
  equipe: () => desenhar(L, A, gradiente(hex('#effaf6'), hex('#ffffff'), 90, L, A), [
    ...[240, 480, 720].flatMap((x, i) => [
      f(circulo(x, 230, 78), [hex('#117a65'), hex('#48c9b0'), hex('#f5b041')][i]),
      f(arco(x, 520, 120, 210), [hex('#117a65'), hex('#48c9b0'), hex('#f5b041')][i], 0.85),
    ]),
  ]),

  // Instituição: fachada com janelas.
  fachada: () => desenhar(L, A, gradiente(hex('#dbe9ee'), hex('#f4f7f7'), 180, L, A), [
    f(retangulo(300, 330, 160, 270), hex('#1f4e5f')),
    f(retangulo(620, 400, 200, 200), hex('#3e7180')),
    ...Array.from({ length: 5 }, (_, linha) => Array.from({ length: 3 }, (_, coluna) =>
      f(retangulo(210 + coluna * 90, 150 + linha * 100, 28, 34, 4), linha === 2 && coluna === 1 ? hex('#c89b3c') : hex('#dbe9ee')))).flat(),
    ...Array.from({ length: 3 }, (_, linha) => Array.from({ length: 4 }, (_, coluna) =>
      f(retangulo(500 + coluna * 80, 330 + linha * 90, 24, 30, 4), hex('#dbe9ee')))).flat(),
    f(retangulo(480, 590, 480, 14), hex('#1d2b30')),
    f(circulo(840, 120, 54), hex('#c89b3c')),
  ]),

  // Logotipos quadrados (256 px).
  logoAcai: () => desenhar(256, 256, gradiente(hex('#512476'), hex('#8b44b6'), 150, 256, 256), [
    f(circulo(128, 140, 70), hex('#fff4df')),
    f(circulo(128, 140, 54), hex('#3a1559')),
    f(circulo(128, 80, 22), hex('#9bc34d')),
  ]),
  logoRestaurante: () => desenhar(256, 256, hex('#753c2e'), [
    f(anel(128, 128, 78, 10), hex('#fff9ef')),
    f(circulo(128, 128, 38), hex('#bc824d')),
  ]),
  logoModa: () => desenhar(256, 256, hex('#181818'), [
    f(arco(128, 216, 70, 160), hex('#f1ece5')),
    f(arco(128, 216, 36, 100), hex('#181818')),
  ]),
  logoSaas: () => desenhar(256, 256, gradiente(hex('#3868ec'), hex('#15264b'), 140, 256, 256), [
    f(retangulo(98, 140, 20, 56, 8), hex('#f3f6ff')),
    f(retangulo(158, 108, 20, 88, 8), hex('#8cb7ff')),
    f(circulo(158, 60, 18), hex('#f2b134')),
  ]),
  logoApresentacao: () => desenhar(256, 256, hex('#ffd43b'), [
    f(circulo(100, 140, 70), hex('#e8590c'), 0.95),
    f(circulo(160, 120, 60), hex('#1c7ed6'), 0.85),
  ]),
  logoProjeto: () => desenhar(256, 256, hex('#0d1117'), [
    f(anel(128, 128, 78, 12), hex('#3fb950')),
    f(retangulo(128, 128, 12, 44, 6), hex('#58a6ff')),
    f(retangulo(128, 128, 44, 12, 6), hex('#58a6ff')),
  ]),
  logoServicos: () => desenhar(256, 256, hex('#effaf6'), [
    f(elipse(112, 140, 70, 46), hex('#48c9b0')),
    f(elipse(150, 112, 70, 46), hex('#117a65'), 0.9),
    f(circulo(128, 70, 20), hex('#f5b041')),
  ]),
  logoInstitucional: () => desenhar(256, 256, hex('#1f4e5f'), [
    f(retangulo(128, 150, 62, 70, 6), hex('#f4f7f7')),
    f(retangulo(128, 150, 14, 70), hex('#1f4e5f')),
    f(circulo(128, 70, 22), hex('#c89b3c')),
  ]),
  logoPortfolio: () => desenhar(256, 256, hex('#f4f0e8'), [
    f(anel(128, 128, 78, 8), hex('#222222')),
    f(circulo(128, 128, 26), hex('#8b8174')),
  ]),
}

export type NomeDeImagem = keyof typeof imagens
