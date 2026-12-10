// Camada de movimento que atravessa o site inteiro. Dois modos:
//  - "cascata": foto de abertura (ex.: mão e copo) + líquido contínuo desenhado em canvas, descendo até o fim da página;
//  - "midia": um GIF, imagem ou vídeo que acompanha toda a extensão do site sem reiniciar a cada seção.
// A imagem principal fica em `midia` do componente; aqui ficam só os ajustes.

export interface ConfigDoFluxo {
  ativo: boolean
  modo: 'cascata' | 'midia'
  // Velocidade em % (100 = normal). Vale para a cascata e para vídeos.
  velocidade: number
  // Alternativa estática usada com "reduzir movimento" ou pausa (vazia = primeiro quadro da mídia).
  imagemEstatica: string
  // ----- cascata -----
  // Textura do líquido que cai (imagem repetida na vertical).
  texturaLiquido: string
  // Quando definido, a mão é uma camada separada da imagem de origem (mesmo quadro de referência).
  imagemMao?: string
  // Linha (em unidades de uma foto com 600 de largura) em que a foto termina e a cascata continua.
  corte: number
  // Linha da foto em que começa a lista de bordas do líquido e as bordas esquerda/direita de cada linha (pares).
  limitesInicio: number
  limites: number[]
  gotas: boolean
  // Faz o líquido que já aparece na foto (dentro do copo e na saída dele) escorrer também, desde o começo.
  movimentoInterno: boolean
  // Onde esse líquido começa na foto (coluna e linha, em unidades de uma foto com 600 de largura).
  movimentoDesdeColuna: number
  movimentoDesdeLinha: number
  // ----- mídia -----
  posicaoHorizontal: number // 0 a 100 (% da largura da tela, centro da mídia)
  largura: number // 5 a 100 (% da largura da tela)
  opacidade: number // 0 a 100
  camada: 'fundo' | 'frente'
  comportamento: 'fixa' | 'acompanha'
  // Quanto a mídia se desloca com a rolagem e com o cursor (0 a 100).
  movimentoPorRolagem: number
  movimentoPorCursor: number
}

export function configDoFluxoPadrao(modo: ConfigDoFluxo['modo'] = 'midia'): ConfigDoFluxo {
  return {
    ativo: true,
    modo,
    velocidade: 100,
    imagemEstatica: '',
    texturaLiquido: '',
    corte: 426,
    limitesInicio: 360,
    limites: [],
    gotas: true,
    movimentoInterno: false,
    movimentoDesdeColuna: 0,
    movimentoDesdeLinha: 0,
    posicaoHorizontal: 50,
    largura: 30,
    opacidade: 100,
    camada: 'fundo',
    comportamento: 'acompanha',
    movimentoPorRolagem: 0,
    movimentoPorCursor: 0,
  }
}

export function fluxoNormalizado(config: Partial<ConfigDoFluxo> | undefined): ConfigDoFluxo {
  return { ...configDoFluxoPadrao(config?.modo), ...config }
}

// Mesma regra que a cascata usa para reconhecer o líquido na foto (cor escura e avermelhada, opaca).
export function pixelEhLiquido(r: number, g: number, b: number, a: number) {
  return a > 200 && r > g + 10 && 0.3 * r + 0.59 * g + 0.11 * b < 120
}

// Largura máxima (em unidades de uma foto de 600) de um reflexo claro dentro do líquido.
const LACUNA_DE_REFLEXO = 14

export interface ContornoDoLiquido {
  limitesInicio: number
  limites: number[] // pares esquerda, direita, uma linha da foto (de 600 de largura) por par
}

// Mede, linha por linha, onde o líquido começa e termina na foto, a partir de `linhaInicial`.
// `pixels` é RGBA (o que o canvas devolve). Posições em unidades de uma foto com 600 de largura.
// Devolve null se nenhuma linha abaixo de `linhaInicial` tem líquido.
export function medirContornoDoLiquido(pixels: ArrayLike<number>, largura: number, altura: number, linhaInicial: number, linhasMaximas = 260): ContornoDoLiquido | null {
  const escala = largura / 600
  const ultimaLinha = Math.min(Math.floor(altura / escala) - 1, linhaInicial + linhasMaximas - 1)
  const medidas: Array<[number, number] | null> = []
  for (let linha = Math.round(linhaInicial); linha <= ultimaLinha; linha++) {
    const y = Math.min(altura - 1, Math.round(linha * escala))
    // Reflexos claros partem o líquido em trechos: trechos separados por até LACUNA_DE_REFLEXO contam como um só.
    // Só vale o conjunto mais largo da linha: pontinhos soltos de líquido não mudam o contorno.
    const trechos: Array<[number, number]> = []
    let inicio = -1
    for (let x = 0; x <= largura; x++) {
      const i = (y * largura + x) * 4
      const liquido = x < largura && pixelEhLiquido(pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3])
      if (liquido && inicio < 0) inicio = x
      if (!liquido && inicio >= 0) { trechos.push([inicio, x]); inicio = -1 }
    }
    const conjuntos: Array<[number, number]> = []
    for (const trecho of trechos) {
      const ultimo = conjuntos[conjuntos.length - 1]
      if (ultimo && (trecho[0] - ultimo[1]) / escala <= LACUNA_DE_REFLEXO) ultimo[1] = trecho[1]
      else conjuntos.push([...trecho])
    }
    const melhor = conjuntos.reduce<[number, number] | null>((m, c) => (!m || c[1] - c[0] > m[1] - m[0] ? c : m), null)
    medidas.push(melhor ? [melhor[0] / escala, melhor[1] / escala] : null)
  }
  const primeira = medidas.findIndex((m) => m)
  if (primeira < 0) return null
  // Linhas sem líquido repetem a medida vizinha.
  let anterior = medidas[primeira]!
  const cheias = medidas.map((m) => (anterior = m ?? anterior))
  // Média de 5 linhas: a borda da foto tem ruído de um ou dois pixels.
  const limites: number[] = []
  cheias.forEach((_, i) => {
    const vizinhas = cheias.slice(Math.max(0, i - 2), i + 3)
    limites.push(
      Math.round(vizinhas.reduce((s, v) => s + v[0], 0) / vizinhas.length * 100) / 100,
      Math.round(vizinhas.reduce((s, v) => s + v[1], 0) / vizinhas.length * 100) / 100,
    )
  })
  return { limitesInicio: Math.round(linhaInicial), limites }
}
