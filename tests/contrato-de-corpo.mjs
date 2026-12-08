// Instrumento compartilhado dos testes de contrato de corpo (não é cenário de teste).
//
// Fica fora de tests/unitario, tests/e2e, tests/carga e tests/reproducao de propósito: o inventário
// (backend/compartilhado/validacao/auditoria-de-testes.ts) varre essas pastas contando arquivos de
// teste, e um arquivo de apoio sem `test()` entraria na contagem como se fosse cenário. Aqui ele é só
// a lupa que os cenários usam.
//
// O que esta lupa faz e por que é bidirecional:
//   * falta  → o Swagger promete a chave e o handler não devolveu (a tela quebra em silêncio);
//   * sobra  → o handler devolve uma chave que ninguém mediu. É exatamente o campo que o
//              fast-json-stringify corta quando a rota fecha o contrato com `additionalProperties:false`
//              (T-014). Sem a assersão de sobra, fechar o contrato poderia apagar um campo vivo.
//   * tipo   → a chave veio, mas com outra espécie de valor (número no lugar de string, data sem
//              hora, UUID trocado por slug).
// A tabela de espécies morre em `throw` para nome de espécie desconhecido: erro de digitação na
// tabela não pode virar teste verde.

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/
const DIA = /^\d{4}-\d{2}-\d{2}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// ── Espécies ────────────────────────────────────────────────────────────────
export const S = 'string' // texto não vazio
export const T = 'texto' // string, pode vir vazia (descrição de plano pode ser '')
export const N = 'number'
export const B = 'boolean'
export const I = 'iso' // data-hora ISO 8601
export const D = 'data' // 'AAAA-MM-DD' (agrupamento por dia)
export const U = 'uuid'
export const X = 'nulo'
export const O = 'objeto' // objeto simples (não array, não null)
export const QUALQUER = { __: 'qualquer' }

export const lista = (item) => ({ __: 'lista', item })
export const um = (...opcoes) => ({ __: 'enum', opcoes })
export const ou = (...especes) => ({ __: 'ou', especes })

function descrever(valor) {
  if (valor === null) return 'nulo'
  if (Array.isArray(valor)) return `array(${valor.length})`
  if (typeof valor === 'string') return `string(${JSON.stringify(valor.length > 24 ? valor.slice(0, 24) + '…' : valor)})`
  return typeof valor
}

function combina(valor, especie) {
  switch (especie) {
    case S: return typeof valor === 'string' && valor.length > 0
    case T: return typeof valor === 'string'
    case N: return typeof valor === 'number' && Number.isFinite(valor)
    case B: return typeof valor === 'boolean'
    case I: return typeof valor === 'string' && ISO.test(valor)
    case D: return typeof valor === 'string' && DIA.test(valor)
    case U: return typeof valor === 'string' && UUID.test(valor)
    case X: return valor === null
    case O: return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    default: throw new Error(`Espécie desconhecida no contrato de corpo: ${JSON.stringify(especie)}`)
  }
}

function visitador(valor, espec, caminho, problemas) {
  if (espec === QUALQUER) return
  if (espec.__ === 'ou') {
    for (const alternativa of espec.especes) {
      const limpa = []
      visitador(valor, alternativa, caminho, limpa)
      if (!limpa.length) return
    }
    problemas.push(`${caminho}: não combina com nenhuma alternativa (${descrever(valor)})`)
    return
  }
  if (espec.__ === 'enum') {
    if (!espec.opcoes.includes(valor)) problemas.push(`${caminho}: valor ${JSON.stringify(valor)} fora de ${espec.opcoes.join('|')}`)
    return
  }
  if (espec.__ === 'lista') {
    if (!Array.isArray(valor)) return problemas.push(`${caminho}: esperava array, veio ${descrever(valor)}`)
    if (espec.item) valor.forEach((item, i) => visitador(item, espec.item, `${caminho}[${i}]`, problemas))
    return
  }
  if (typeof espec === 'string') {
    if (!combina(valor, espec)) problemas.push(`${caminho}: esperava ${espec}, veio ${descrever(valor)}`)
    return
  }
  // Objeto declarado chave a chave.
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    return problemas.push(`${caminho}: esperava objeto, veio ${descrever(valor)}`)
  }
  for (const [chave, sub] of Object.entries(espec)) {
    const opcional = chave.endsWith('?')
    const nome = opcional ? chave.slice(0, -1) : chave
    if (!(nome in valor)) {
      if (!opcional) problemas.push(`${caminho}.${nome}: chave do contrato não veio no corpo`)
      continue
    }
    visitador(valor[nome], sub, `${caminho}.${nome}`, problemas)
  }
  for (const nome of Object.keys(valor)) {
    if (nome in espec || `${nome}?` in espec) continue
    problemas.push(`${caminho}.${nome}: chave fora do contrato medido (${descrever(valor[nome])})`)
  }
}

// Confere o corpo contra a espécie declarada e devolve o corpo para encadear.
export function conferir(corpo, espec, rotulo) {
  const problemas = []
  visitador(corpo, espec, rotulo.replace(/ -> .*$/, ''), problemas)
  if (problemas.length) throw new Error(`contrato divergente em ${rotulo}:\n    ${problemas.join('\n    ')}`)
  return corpo
}

// ── Registro das operações com contrato 2xx aberto ─────────────────────────
// Mesma regra de backend/compartilhado/validacao/inventario-api.ts: resposta 2xx cujo schema é objeto
// (direto ou `items` do array), tem `properties` e não fecha com `additionalProperties:false`.
//
// Antes da T-014 esta função era a fila de trabalho (37 operações). Depois de fechar os schemas ela
// virou a cerca: quem reabrir um schema, ou criar rota nova com resposta de objeto sem fechar, faz o
// teste de contrato falhar com o id da operação na cara.
export const METODOS_ROTA = ['get', 'put', 'post', 'delete', 'patch']

export function operacoesAbertas(doc) {
  const abertas = []
  for (const [caminho, itens] of Object.entries(doc.paths ?? {})) {
    for (const metodo of METODOS_ROTA) {
      const op = itens[metodo]
      if (!op) continue
      for (const [codigo, resposta] of Object.entries(op.responses ?? {})) {
        if (!codigo.startsWith('2')) continue
        const schema = resposta?.content?.['application/json']?.schema
        for (const s of [schema, schema?.items].filter(Boolean)) {
          const ehObjeto = s?.type === 'object' || s?.properties || s?.additionalProperties !== undefined
          if (!ehObjeto) continue
          if (s?.properties && s?.additionalProperties !== false) abertas.push(`${metodo.toUpperCase()} ${caminho} -> ${codigo}`)
        }
      }
    }
  }
  return abertas
}

// `id` é sempre 'METODO /caminho -> codigo'. O status esperado sai do próprio id, então nenhuma
// chamada precisa repetir o número à mão.
export function statusEsperado(id) {
  return Number(id.slice(id.lastIndexOf('-> ') + 3))
}

// ── O que o Swagger declara, nó a nó ────────────────────────────────────────
// `operacoesAbertas` olha só a raiz e o `items`, porque é a regra do fiscal de rotas. Para a cerca do
// contrato isso não basta: um objeto aninhado aberto (`.usuario`, `.detalhe`, `registros[].detalhe`)
// passa no fiscal e continua sendo uma promessa falsa — o serializador corta chave dele igual.
// As funções abaixo dão o lado declarado para comparar com a tabela de corpos medida.

function rotuloEStatus(id) {
  const [rotulo, codigo] = String(id).split(' -> ')
  const [metodo, ...resto] = String(rotulo).split(' ')
  return { metodo, caminho: resto.join(' '), codigo }
}

// Schema 2xx declarado para a operação; undefined quando a rota não existe (ou mudou de status).
export function respostaDeclarada(doc, id) {
  const { metodo, caminho, codigo } = rotuloEStatus(id)
  return doc?.paths?.[caminho]?.[String(metodo).toLowerCase()]?.responses?.[codigo]?.content?.['application/json']?.schema
}

// Resolve `$ref` contra components.schemas. Sem isso um schema hospedado em componente pareceria
// "fechado" (não tem `properties` nenhum) quando na verdade só delega a promessa a outro lugar.
function materializar(no, doc, vistos = new Set()) {
  if (!no || typeof no !== 'object') return null
  if (!no.$ref) return no
  const nome = String(no.$ref).split('/').pop()
  if (!nome || vistos.has(nome)) return null
  return materializar(doc?.components?.schemas?.[nome] ?? null, doc, new Set([...vistos, nome]))
}

// O nó-objeto que a resposta entrega de fato: a raiz, ou `items` quando a raiz é array.
// null = a resposta não é um objeto declarado (array de primitivos, texto, `$ref` quebrado).
export function objetoDeResposta(doc, id) {
  const raiz = materializar(respostaDeclarada(doc, id), doc)
  if (!raiz) return null
  if (raiz.properties) return raiz
  const itens = materializar(raiz.items, doc)
  return itens?.properties ? itens : null
}

// Percorre todo nó com `properties` abaixo de `no`, no caminho legível: `.campo`, `[]`, `|` (anyOf).
// Cada ramo ganha sua própria cópia de `vistos`: reutilizar um componente em dois ramos é comum, e o
// `vistos` só existe para cortar referência circular — não para omitir prima.
export function* nosDeObjeto(no, doc, caminho = '', vistos = new Set()) {
  const atual = materializar(no, doc, vistos)
  if (!atual || typeof atual !== 'object') return
  if (atual.properties && Object.keys(atual.properties).length) yield { schema: atual, caminho }
  for (const [chave, sub] of Object.entries(atual.properties ?? {})) {
    yield* nosDeObjeto(sub, doc, `${caminho}.${chave}`, new Set(vistos))
  }
  if (atual.items) yield* nosDeObjeto(atual.items, doc, `${caminho}[]`, new Set(vistos))
  for (const alternativa of atual.anyOf ?? []) yield* nosDeObjeto(alternativa, doc, `${caminho}|`, new Set(vistos))
  for (const alternativa of atual.oneOf ?? []) yield* nosDeObjeto(alternativa, doc, `${caminho}/`, new Set(vistos))
}

// Os caminhos que prometem um objeto e não fecham: é o que a cerca da T-014 quer vazio.
export function nosAbertos(no, doc, caminho = '') {
  return [...nosDeObjeto(no, doc, caminho)].filter((n) => n.schema.additionalProperties !== false).map((n) => n.caminho)
}

