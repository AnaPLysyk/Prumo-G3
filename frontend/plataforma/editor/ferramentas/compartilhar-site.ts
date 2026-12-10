import { caminhoPublico } from '../../../../backend/sites-gerados/publicacao/endereco-publico'
// Compartilhamento rico: o texto simples continua funcional em aplicativos que descartam HTML.
function escaparHtml(texto: string) {
  return texto.replace(/[&<>"']/g, caractere => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[caractere]!))
}

export function prepararCompartilhamento(origem: string, endereco: string, nome?: string, tipo?: string) {
  const link = new URL(caminhoPublico(endereco), origem).href
  const titulo = nome?.trim() || 'Acesse meu site'
  const rotulo = tipo === 'cardapio' ? titulo + ' | Cardápio digital' : titulo
  return { link, rotulo, html: '<a href="' + escaparHtml(link) + '">' + escaparHtml(rotulo) + '</a>', texto: rotulo + '\n' + link }
}

export async function copiarCompartilhamento(dados: ReturnType<typeof prepararCompartilhamento>) {
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([dados.html], { type: 'text/html' }),
        'text/plain': new Blob([dados.texto], { type: 'text/plain' }),
      })])
      return
    } catch { /* Aplicativos sem suporte a HTML recebem texto e URL. */ }
  }
  await navigator.clipboard.writeText(dados.texto)
}
