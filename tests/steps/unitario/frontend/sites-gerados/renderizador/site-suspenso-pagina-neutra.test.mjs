import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// O visitante de um site suspenso (trial vencido ou suspensão manual) precisa ver a página neutra
// "temporariamente indisponível", nunca "Portfólio não encontrado" nem dados financeiros/da conta.
// Antes do conserto, portfolioPublicadoExiste devolvia 'nao-existe' para o 403 SITE_SUSPENSO do HEAD
// e o PortfolioPublico nem chegava a montar o quadro: a mensagem neutra era inalcançável.

const raiz = fileURLToPath(new URL('../../../../../../', import.meta.url))
const sessao = readFileSync(`${raiz}frontend/plataforma/autenticacao/sessao.ts`, 'utf8')
const app = readFileSync(`${raiz}frontend/compartilhado/App.tsx`, 'utf8')

function extrairFuncao(fonte, assinatura) {
  const inicio = fonte.indexOf(assinatura)
  assert.ok(inicio >= 0, `assinatura não encontrada: ${assinatura}`)
  const corpo = fonte.slice(inicio)
  const fim = corpo.indexOf('\n}')
  assert.ok(fim > 0, `função sem fechamento: ${assinatura}`)
  return corpo.slice(0, fim + 2).replace(/^export /, '')
}

function montarConsulta(respostaFalsa) {
  const codigo = extrairFuncao(sessao, 'export async function portfolioPublicadoExiste(')
    .replace('endereco: string', 'endereco')
  const pedidos = []
  const fetchFalso = async (url, opcoes) => {
    pedidos.push({ url, opcoes })
    return respostaFalsa
  }
  const consulta = new Function('api', 'fetch', `${codigo};return portfolioPublicadoExiste`)(
    (caminho) => `/api/v1${caminho}`,
    fetchFalso,
  )
  return { consulta, pedidos }
}

test('HEAD 403 (SITE_SUSPENSO) devolve suspenso, não nao-existe', async () => {
  const { consulta, pedidos } = montarConsulta({ ok: false, status: 403, headers: { get: () => 'application/json; charset=utf-8' } })
  assert.equal(await consulta('padaria-da-maria'), 'suspenso')
  assert.equal(pedidos[0].opcoes?.method, 'HEAD', 'a consulta continua leve, sem baixar o conteúdo')
})

test('HEAD 404 continua nao-existe e HEAD 200 continua existe', async () => {
  const { consulta: consulta404 } = montarConsulta({ ok: false, status: 404, headers: { get: () => 'application/json; charset=utf-8' } })
  assert.equal(await consulta404('ninguem'), 'nao-existe')
  const { consulta: consulta200 } = montarConsulta({ ok: true, status: 200, headers: { get: () => 'application/json; charset=utf-8' } })
  assert.equal(await consulta200('padaria-da-maria'), 'existe')
})

test('PortfolioPublico monta a página neutra para suspenso, sem dados financeiros', () => {
  const inicio = app.indexOf('function PortfolioPublico(')
  assert.ok(inicio >= 0, 'PortfolioPublico existe em App.tsx')
  const corpo = app.slice(inicio, app.indexOf('\nfunction ', inicio + 1))
  assert.ok(corpo.includes("'suspenso'"), 'o estado suspenso precisa existir no componente')
  assert.ok(corpo.includes('Este site está temporariamente indisponível.'), 'a mensagem neutra prometida ao visitante')
  const ramoSuspenso = corpo.slice(corpo.indexOf("situacao === 'suspenso'"), corpo.indexOf("situacao === 'nao-existe'"))
  assert.ok(ramoSuspenso.length > 0, 'ramo suspenso vem antes do ramo nao-existe')
  for (const proibido of ['R$', 'Pix', 'assinatura', 'plano', 'e-mail', 'email']) {
    assert.ok(!ramoSuspenso.toLowerCase().includes(proibido.toLowerCase()), `página neutra não pode mencionar "${proibido}"`)
  }
})