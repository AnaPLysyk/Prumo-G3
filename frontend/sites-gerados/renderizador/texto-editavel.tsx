import type { MouseEvent } from 'react'
import type { ComponenteDoSite, EstiloDoSite, SecaoDoSite } from '../documento-do-site/modelo-site'
import { urlSegura } from './fundo-e-aparencia'

export type CampoEditavel = 'legendaDoSite' | 'chamadaDoSite' | 'rodapeEsquerda' | 'rodapeDireita' | 'rodapeLema' | 'rodapeComplemento' | 'rodapeAviso' | 'rotuloDoMenu' | 'nomeDoSite' | 'tituloDaSecao' | 'sobretituloDaSecao' | 'chamadaDeRolagem' | 'rotuloNumerado' | 'rotuloSuperior' | 'barraInferior' | 'faixaEsquerda' | 'faixaDireita' | 'titulo' | 'texto' | 'preco' | 'item' | 'subtitulo' | 'abas' | 'link'
export interface AlvoDeTexto {
  secaoId: string
  componenteId: string | null
  campo: CampoEditavel
  // Posição do item em `itens`, quando o campo é 'item'.
  indice?: number
}
export type EditarTexto = (alvo: AlvoDeTexto, valor: string) => void

// Elementos que aceitam foto: clicar em "adicionar imagem" ou soltar um arquivo sobre eles troca a mídia.
export const TIPOS_QUE_ACEITAM_IMAGEM = new Set(['imagem', 'gif', 'marca-animada', 'galeria', 'carrossel', 'produto', 'projeto', 'cartao', 'container', 'depoimento'])

// Valores de estilo livre sempre dentro dos limites do contrato da API.
export function limitar(valor: unknown, minimo: number, maximo: number) {
  const numero = Number(valor)
  return Number.isFinite(numero) ? Math.max(minimo, Math.min(maximo, numero)) : 0
}

// Posição e tamanho livres viram variáveis CSS; no celular o CSS ignora tudo e o elemento volta ao fluxo.
export function dadosDeLayoutLivre(estilo: EstiloDoSite | undefined) {
  const classes: string[] = []
  const variaveis: Record<string, string> = {}
  if (estilo?.posicaoLivre) {
    classes.push('site-livre')
    variaveis['--dx'] = `${limitar(estilo.deslocamentoX, -800, 800)}px`
    variaveis['--dy'] = `${limitar(estilo.deslocamentoY, -800, 800)}px`
  }
  if (estilo?.larguraPercentual) {
    classes.push('site-largura')
    variaveis['--w'] = String(limitar(estilo.larguraPercentual, 10, 100))
  }
  if (estilo?.larguraTablet !== undefined) { classes.push('site-largura-tablet'); variaveis['--w-tablet'] = String(limitar(estilo.larguraTablet, 10, 100)) }
  if (estilo?.larguraCelular !== undefined) { classes.push('site-largura-celular'); variaveis['--w-celular'] = String(limitar(estilo.larguraCelular, 10, 100)) }
  if (estilo?.textoTablet !== undefined) { classes.push('site-texto-tablet'); variaveis['--tam-tablet'] = String(limitar(estilo.textoTablet, 50, 250) / 100) }
  if (estilo?.textoCelular !== undefined) { classes.push('site-texto-celular'); variaveis['--tam-celular'] = String(limitar(estilo.textoCelular, 50, 250) / 100) }
  if (estilo?.colunasOcupadas !== undefined) variaveis['--bento-colunas'] = String(Math.round(limitar(estilo.colunasOcupadas, 1, 4)))
  if (estilo?.linhasOcupadas !== undefined) variaveis['--bento-linhas'] = String(Math.round(limitar(estilo.linhasOcupadas, 1, 3)))
  if (estilo?.altura) {
    classes.push('site-altura')
    variaveis['--h'] = `${limitar(estilo.altura, 0, 900)}px`
  }
  if (estilo?.alinhamento) classes.push(`site-alinha--${estilo.alinhamento}`)
  if (estilo?.tamanhoDoTexto) {
    classes.push('site-tam')
    variaveis['--tam'] = String(limitar(estilo.tamanhoDoTexto, 50, 250) / 100)
  }
  if (estilo?.filtroDaImagem && estilo.filtroDaImagem !== 'nenhum') classes.push(`site-filtro--${estilo.filtroDaImagem}`)
  if (estilo?.proporcaoDaImagem && estilo.proporcaoDaImagem !== 'auto') {
    classes.push('site-proporcao')
    variaveis['--prop'] = estilo.proporcaoDaImagem
  }
  if(estilo&&(estilo.focoImagemX!==undefined||estilo.focoImagemY!==undefined||estilo.zoomImagem!==undefined||estilo.rotacaoImagem!==undefined||estilo.ajusteImagem!==undefined)){
    classes.push('site-enquadramento')
    variaveis['--foto-x']=limitar(estilo.focoImagemX??50,0,100)+'%'
    variaveis['--foto-y']=limitar(estilo.focoImagemY??50,0,100)+'%'
    variaveis['--foto-zoom']=String(limitar(estilo.zoomImagem??100,100,300)/100)
    variaveis['--foto-rotacao']=limitar(estilo.rotacaoImagem??0,-180,180)+'deg'
    variaveis['--foto-ajuste']=estilo.ajusteImagem==='contain'?'contain':'cover'
  }
  if (estilo?.textoEmDegrade) classes.push('site-texto-degrade')
  return { classes, variaveis }
}

// Texto digitado vira sempre texto puro: sem HTML colado, sem quebras onde não fazem sentido.
export function textoPuro(bruto: string, multilinha: boolean, semBarra: boolean) {
  let texto = bruto.replace(/\u00a0/g, ' ').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  texto = multilinha ? texto.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim() : texto.replace(/\s+/g, ' ').trim()
  return semBarra ? texto.replace(/\|/g, '/') : texto
}

// O que a pessoa digitou, não o que o CSS mostra: innerText devolve o texto já transformado (maiúsculas de
// rótulo, espaçamento), então um selo pintado em caixa alta seria salvo em caixa alta para sempre.
// Aqui percorremos os nós preservando as quebras que o modo plaintext-only cria (<br> e blocos novos).
export function textoDigitado(no: HTMLElement): string {
  let saida = ''
  const percorrer = (filho: Node) => {
    if (filho.nodeType === 3) {
      saida += filho.nodeValue ?? ''
      return
    }
    if (!(filho instanceof (filho.ownerDocument?.defaultView?.HTMLElement ?? HTMLElement))) return
    if (filho.tagName === 'BR') {
      saida += '\n'
      return
    }
    const bloco = /^(DIV|P|LI|H[1-6])$/.test(filho.tagName)
    if (bloco && saida && !saida.endsWith('\n')) saida += '\n'
    for (const neto of filho.childNodes) percorrer(neto)
    if (bloco && saida && !saida.endsWith('\n')) saida += '\n'
  }
  for (const filho of no.childNodes) percorrer(filho)
  return saida
}

// Na prévia o texto se edita no próprio lugar: clique, escreva, Enter ou clique fora confirma, Esc cancela.
// Projeto (repositório): a situação do código é uma escolha, não um texto livre. O site público lê o texto
// ("público", "privado") para decidir a cor do selo, então os valores abaixo precisam continuar com essas palavras.
export const SITUACOES_DO_PROJETO = ['repositório público', 'código privado', 'sem repositório vinculado'] as const

// A descrição tem duas partes separadas por uma linha em branco: "Sobre o projeto" e "O que eu uso aqui".
// A posição decide o papel; um texto antigo só com quebras simples de linha continua sendo lido por parágrafos.
export function partesDaDescricaoDoProjeto(texto: string): [string, string] {
  let partes = texto.split(/\n{2,}/).map((parte) => parte.trim())
  if (partes.length === 1 && partes[0].includes('\n')) partes = partes[0].split('\n').map((parte) => parte.trim())
  return [partes[0] ?? '', partes.slice(1).filter(Boolean).join(' ')]
}

export function Editavel({ valor, aoConfirmar, placeholder, multilinha = false, bloco = false, semBarra = false }: {
  valor: string
  aoConfirmar?: (valor: string) => void
  placeholder: string
  multilinha?: boolean
  bloco?: boolean
  semBarra?: boolean
}) {
  if (!aoConfirmar) return <>{valor}</>
  return (
    <span
      className={`site-editavel${bloco ? ' site-editavel--bloco' : ''}`}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck
      data-placeholder={placeholder}
      onKeyDown={(evento) => {
        const alvo = evento.currentTarget
        if (evento.key === 'Escape') {
          evento.preventDefault()
          alvo.innerText = valor
          alvo.blur()
        } else if (evento.key === 'Enter' && !multilinha) {
          evento.preventDefault()
          alvo.blur()
        }
        evento.stopPropagation()
      }}
      onPaste={(evento) => {
        evento.preventDefault()
        const colado = evento.clipboardData.getData('text/plain')
        evento.currentTarget.ownerDocument.execCommand('insertText', false, multilinha ? colado : colado.replace(/\s*\n\s*/g, ' '))
      }}
      onBlur={(evento) => {
        const alvo = evento.currentTarget
        const novo = textoPuro(textoDigitado(alvo), multilinha, semBarra)
        if (novo !== valor) aoConfirmar(novo)
        else alvo.innerText = valor
      }}
    >{valor}</span>
  )
}

// Troca uma célula de uma linha "a | b | c" sem mexer nas outras.
// Imagem decorativa não tem texto alternativo; as demais usam o texto escrito ou, na falta dele, o título.
export function textoAlternativo(componente: ComponenteDoSite) {
  return componente.decorativa ? '' : (componente.alt?.trim() || componente.titulo.trim())
}

export function iniciais(nome: string) {
  return nome.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]?.toUpperCase() ?? '').join('') || '·'
}

export function trocarCelula(linha: string, coluna: number, valor: string) {
  const partes = linha.split('|').map((parte) => parte.trim())
  while (partes.length <= coluna) partes.push('')
  partes[coluna] = valor
  return partes.join(' | ').replace(/(\s\|\s)+$/, '')
}

export function soTemMidiaVazia(secao: SecaoDoSite) {
  if (secao.componentes.length === 0) return false
  return secao.componentes.every((componente) => {
    if (['imagem', 'gif', 'video'].includes(componente.tipo)) return !urlSegura(componente.midia)
    if (['galeria', 'carrossel'].includes(componente.tipo)) return ![componente.midia, ...componente.itens].some(urlSegura)
    return false
  })
}

export function aoClicarNaSecao(
  evento: MouseEvent<HTMLElement>,
  secao: SecaoDoSite,
  modoEdicao: boolean,
  callback?: (id: string) => void,
) {
  if (!modoEdicao) return
  evento.preventDefault()
  callback?.(secao.id)
}
