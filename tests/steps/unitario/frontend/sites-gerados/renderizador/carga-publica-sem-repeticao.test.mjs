import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const raiz = fileURLToPath(new URL('../../../../../../', import.meta.url))
const sessao = readFileSync(`${raiz}frontend/plataforma/autenticacao/sessao.ts`, 'utf8')
const ponteApi = readFileSync(`${raiz}frontend/compartilhado/chamadas-ao-servidor/ponte-api.js`, 'utf8')

// Medido ao vivo em /p/acai-da-thais-adda6e70: a consulta de existência baixava o corpo
// inteiro (319 kB) antes de o quadro montar, e o quadro baixava tudo de novo com no-store.
// Em /p/ana eram três GETs completos do mesmo conteúdo. Estes testes prendem o conserto:
// existência por HEAD, leitura pública revalidável e uma busca compartilhada por vez.

function extrairFuncao(fonte, assinatura) {
  const inicio = fonte.indexOf(assinatura)
  assert.ok(inicio >= 0, `assinatura não encontrada: ${assinatura}`)
  const corpo = fonte.slice(inicio)
  const fim = corpo.indexOf('\n}')
  assert.ok(fim > 0, `função sem fechamento: ${assinatura}`)
  return corpo.slice(0, fim + 2).replace(/^export /, '')
}

test('consulta de existência usa HEAD e não baixa o conteúdo', async () => {
  const codigo = extrairFuncao(sessao, 'export async function portfolioPublicadoExiste(')
    .replace('endereco: string', 'endereco')
  const pedidos = []
  const fetchFalso = async (url, opcoes) => {
    pedidos.push({ url, opcoes })
    return { ok: true, headers: { get: () => 'application/json; charset=utf-8' } }
  }
  const existe = new Function('api', 'fetch', `${codigo};return portfolioPublicadoExiste`)(
    (caminho) => `/api/v1${caminho}`,
    fetchFalso,
  )
  assert.equal(await existe('ana'), 'existe')
  assert.equal(pedidos.length, 1)
  assert.equal(pedidos[0].opcoes?.method, 'HEAD', 'existência deve ser consultada com HEAD, sem corpo')
  assert.notEqual(pedidos[0].opcoes?.cache, 'no-store', 'HEAD com no-store continua impedindo revalidação')
})

test('leitura do site publicado permite revalidação por ETag (sem no-store)', async () => {
  const codigo = extrairFuncao(sessao, 'export async function buscarPortfolioPublicado(')
    .replace('endereco: string', 'endereco')
    .replace(': Promise<MeuPortfolio | null>', '')
  const pedidos = []
  const fetchFalso = async (url, opcoes) => {
    pedidos.push({ url, opcoes })
    return { ok: true, json: async () => ({ endereco: 'ana', publicado: true, revisao: 1, conteudo: {} }) }
  }
  const buscar = new Function('api', 'fetch', `${codigo};return buscarPortfolioPublicado`)(
    (caminho) => `/api/v1${caminho}`,
    fetchFalso,
  )
  const portfolio = await buscar('ana')
  assert.equal(portfolio?.endereco, 'ana')
  assert.notEqual(pedidos[0].opcoes?.cache, 'no-store', 'no-store força baixar o corpo inteiro de novo a cada abertura')
})

function montarLoader(fetchFalso, aplicados, token = null) {
  const codigo = ponteApi.match(/window\.__portfolioLoadFromServer = async \(authenticated=false\) => \{[\s\S]*?\n\};/)?.[0]
  assert.ok(codigo, 'carregamento público deve continuar no protótipo')
  const janela = {
    parent: { location: { search: '' } },
    __portfolioApiEndpoint: (caminho) => caminho,
    __portfolioApplyServerState: (estado) => aplicados.push(estado),
  }
  // Executa os auxiliares reais de autenticação junto do loader extraído.
  const auxiliares = ponteApi.slice(ponteApi.indexOf('window.__portfolioSessionRef ='), ponteApi.indexOf('window.__portfolioApiEndpoint ='))
  const load = new Function('window', 'location', 'sessionStorage', 'fetch', `${auxiliares};${codigo};return window.__portfolioLoadFromServer`)(
    janela,
    { search: '?portfolio=ana', pathname: '/prototipo.html' },
    { getItem: () => token },
    fetchFalso,
  )
  return { load, janela }
}

test('duas leituras públicas simultâneas compartilham uma única busca', async () => {
  const pedidos = []
  const aplicados = []
  const resolvedores = []
  let pendente = true
  const fetchFalso = (url, opcoes) => {
    pedidos.push({ url, opcoes })
    if (pendente) return new Promise((resolve) => { resolvedores.push(resolve) })
    return Promise.resolve({ ok: true, json: async () => ({ endereco: 'ana', conteudo: {} }) })
  }
  const { load, janela } = montarLoader(fetchFalso, aplicados)
  const primeira = load(false)
  const segunda = load(false)
  const resposta = { ok: true, json: async () => ({ endereco: 'ana', conteudo: { prototypeState: { chave: 'valor' } } }) }
  // Sem o conserto cada chamada abre a própria busca: resolve todas para o teste falhar na asserção, não travar.
  resolvedores.forEach((resolve) => resolve(resposta))
  const [resultadoPrimeira, resultadoSegunda] = await Promise.all([primeira, segunda])
  assert.equal(pedidos.length, 1, 'o auto-load do protótipo e a chamada do quadro React não podem baixar o mesmo site duas vezes')
  assert.equal(resultadoPrimeira, false, 'a chamada ultrapassada pela sequência não aplica estado')
  assert.equal(resultadoSegunda, true)
  assert.deepEqual(aplicados, [{ chave: 'valor' }], 'o estado do servidor é aplicado uma única vez')
  assert.equal(janela.__portfolioCurrent?.endereco, 'ana')
  assert.notEqual(pedidos[0].opcoes?.cache, 'no-store', 'leitura pública precisa poder revalidar com ETag')

  // Busca encerrada não fica em cache: a próxima leitura no mesmo quadro revalida com o servidor.
  pendente = false
  assert.equal(await load(false), true)
  assert.equal(pedidos.length, 2, 'leitura pública posterior deve voltar ao servidor (ETag), nunca servir cache velho')
})

test('leitura autenticada do editor continua no-store e com token', async () => {
  const pedidos = []
  const fetchFalso = async (url, opcoes) => {
    pedidos.push({ url, opcoes })
    return { ok: true, json: async () => ({ endereco: 'ana', conteudo: {} }) }
  }
  const { load } = montarLoader(fetchFalso, [], 'token-de-teste')
  assert.equal(await load(true), true)
  assert.equal(pedidos[0].url, '/me/sites/rascunho')
  assert.equal(pedidos[0].opcoes?.cache, 'no-store', 'rascunho do editor nunca pode vir de cache')
  assert.equal(pedidos[0].opcoes?.headers?.Authorization, 'Bearer token-de-teste')
})

test('leitura autenticada via cookie preserva no-store e não envia Bearer', async () => {
  const pedidos = []
  const { load } = montarLoader(async (url, opcoes) => {
    pedidos.push({url,opcoes})
    return {ok:true,json:async()=>({endereco:'ana',conteudo:{}})}
  }, [], 'http:12345678-1234-1234-1234-123456789abc:1800000000000')
  assert.equal(await load(true),true)
  assert.equal(pedidos[0].opcoes.cache,'no-store')
  assert.equal(pedidos[0].opcoes.headers['X-Prumo-Session'],'cookie')
  assert.equal(pedidos[0].opcoes.headers['X-Prumo-Session-Id'],'12345678-1234-1234-1234-123456789abc')
  assert.equal(pedidos[0].opcoes.headers.Authorization,undefined)
})
