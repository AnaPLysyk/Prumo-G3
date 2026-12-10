// Escala do quadro do emulador: o aparelho precisa encostar nas bordas da área de trabalho.
// É só apresentação — o viewport real continua sendo o do iframe (perfil.largura × perfil.altura).
// Sem preencher o eixo que coube, sobrava uma faixa da cor de fundo abaixo do site.
export function escalaDoQuadro(areaLargura: number, areaAltura: number, perfilLargura: number, perfilAltura: number) {
  if (!(areaLargura > 0) || !(areaAltura > 0) || !(perfilLargura > 0) || !(perfilAltura > 0)) return 1
  return Math.max(0.05, Math.min(areaLargura / perfilLargura, areaAltura / perfilAltura))
}

// O quadro mede o espaço que ocupa na tela depois de escalado, arredondado para baixo:
// um pixel fracionário a mais viraria corte no rodapé do site ou fresta embaixo dele.
export function caixaDoQuadro(escala: number, perfilLargura: number, perfilAltura: number) {
  return { width: Math.floor(perfilLargura * escala), height: Math.floor(perfilAltura * escala) }
}
