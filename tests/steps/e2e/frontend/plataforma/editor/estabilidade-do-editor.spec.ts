import { expect, test, type Page } from '@playwright/test'

// Estabilidade do editor no servidor real (memória): queda de rede ao salvar, rascunho local por conta,
// reconexão automática, API fora ao abrir o site e conflito de revisão. A queda é simulada no navegador
// (page.route), nunca derrubando um serviço de verdade.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(90_000)

async function api(page: Page, token: string | null, metodo: string, caminho: string, corpo?: unknown) {
  return page.evaluate(async ({ token, metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    const texto = await resposta.text()
    let json: unknown = null
    try { json = JSON.parse(texto) } catch { /* 204 */ }
    return { status: resposta.status, json: json as Record<string, any> | null }
  }, { token, metodo, caminho, corpo })
}

// Cria a conta pela API e abre o editor dela, sem passar pela tela de login.
async function abrirEditorDeUmaConta(page: Page, apelido: string) {
  await page.goto('/')
  const email = `${apelido}.${Date.now()}@teste.local`
  await api(page, null, 'POST', '/auth/register', { nome: `Conta ${apelido}`, email, password: 'senha-segura-123' })
  const verificada = await api(page, null, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  expect(verificada.status).toBe(200)
  const token = verificada.json!.accessToken as string
  await page.evaluate((valor) => sessionStorage.setItem('portfolio_access_token', valor), token)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  return { token, usuarioId: verificada.json!.usuario.id as string }
}

const estadoDoSalvamento = (page: Page, estado: 'salvo' | 'pendente' | 'salvando' | 'falha') => page.locator(`[data-estado-salvamento="${estado}"]`)
const escolherModelo = (page: Page) => page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
const temRascunhoLocal = (page: Page) => page.evaluate(() => Object.keys(localStorage).some((chave) => chave.startsWith('prumo-rascunho:')))
const bloquearGravacao = (page: Page) => page.route('**/api/v1/me/sites/rascunho**', (rota) => (rota.request().method() === 'PUT' ? rota.abort('connectionfailed') : rota.continue()))

test('rede cai ao salvar: nada se perde, a pessoa continua conectada e o rascunho é salvo sozinho quando a conexão volta', async ({ page }) => {
  await abrirEditorDeUmaConta(page, 'queda')
  await escolherModelo(page)
  await expect(estadoDoSalvamento(page, 'pendente')).toBeVisible()
  await bloquearGravacao(page)

  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(estadoDoSalvamento(page, 'falha')).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: 'temporariamente indisponível' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible()
  expect(await temRascunhoLocal(page), 'a cópia local ficou guardada').toBe(true)
  expect(await page.evaluate(() => Boolean(sessionStorage.getItem('portfolio_access_token'))), 'a falha de rede não desconecta').toBe(true)
  await expect(page.locator('.site-editor')).toBeVisible()
  await page.screenshot({ path: 'test-results/estabilidade-do-editor/falha-ao-salvar.png', fullPage: true })

  // A conexão volta: a reconexão automática (5 s) regrava o rascunho e limpa a cópia local.
  await page.unroute('**/api/v1/me/sites/rascunho**')
  await expect(page.getByRole('status').filter({ hasText: 'Conexão restabelecida' })).toBeVisible({ timeout: 20_000 })
  await expect(estadoDoSalvamento(page, 'salvo')).toBeVisible()
  expect(await temRascunhoLocal(page)).toBe(false)
})

test('recarregar com a API ainda fora devolve a edição; outra conta nunca vê esse rascunho', async ({ page }) => {
  const contaA = await abrirEditorDeUmaConta(page, 'recupera')
  await escolherModelo(page)
  await bloquearGravacao(page)
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(estadoDoSalvamento(page, 'falha')).toBeVisible()
  await expect.poll(() => temRascunhoLocal(page)).toBe(true)

  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/Recuperamos alterações que não tinham sido salvas/)).toBeVisible()
  await expect(estadoDoSalvamento(page, 'pendente')).toBeVisible()
  // O que o servidor guarda continua sendo o site antigo: a cópia local não o substituiu.
  const noServidor = await api(page, contaA.token, 'GET', '/me/sites/rascunho')
  expect(noServidor.json!.revisao).toBe(1)
  await page.screenshot({ path: 'test-results/estabilidade-do-editor/rascunho-recuperado.png', fullPage: true })

  // Outra conta, no mesmo navegador: a chave do rascunho leva o id da conta, então nada aparece.
  await page.unroute('**/api/v1/me/sites/rascunho**')
  await page.evaluate(() => sessionStorage.removeItem('portfolio_access_token'))
  await page.reload()
  const contaB = await abrirEditorDeUmaConta(page, 'isolada')
  expect(contaB.usuarioId).not.toBe(contaA.usuarioId)
  await expect(page.getByText(/Recuperamos alterações/)).toHaveCount(0)
  await expect(estadoDoSalvamento(page, 'salvo')).toBeVisible()
})

test('API fora ao abrir o site: aviso de indisponibilidade, sem desconectar, e volta ao reconectar', async ({ page }) => {
  const { token } = await abrirEditorDeUmaConta(page, 'offline')
  await page.route('**/api/v1/me/sites/rascunho**', (rota) => rota.abort('connectionfailed'))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Serviço temporariamente indisponível' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Tentando reconectar automaticamente')).toBeVisible()
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBe(token)
  await page.screenshot({ path: 'test-results/estabilidade-do-editor/servico-indisponivel.png', fullPage: true })

  await page.unroute('**/api/v1/me/sites/rascunho**')
  await page.getByRole('button', { name: 'Tentar agora' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
})

test('erro 503 da API também não desconecta; só resposta de sessão inválida volta para o login', async ({ page }) => {
  const { token } = await abrirEditorDeUmaConta(page, 'erro503')
  await page.route('**/api/v1/me/sites/rascunho**', (rota) => rota.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"INTERNAL_ERROR"}' }))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Serviço temporariamente indisponível' })).toBeVisible({ timeout: 20_000 })
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBe(token)

  await page.unroute('**/api/v1/me/sites/rascunho**')
  await page.route('**/api/v1/me/sites/rascunho**', (rota) => rota.fulfill({ status: 401, contentType: 'application/json', body: '{"code":"UNAUTHORIZED"}' }))
  await page.getByRole('button', { name: 'Tentar agora' }).click()
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible({ timeout: 20_000 })
})

async function criarConflito(page: Page, token: string) {
  await escolherModelo(page)
  await expect(estadoDoSalvamento(page, 'pendente')).toBeVisible()
  // Outro aparelho salva o mesmo site antes: a revisão sobe e a edição desta tela fica para trás.
  const atual = await api(page, token, 'GET', '/me/sites/rascunho')
  const conteudo = { ...atual.json!.conteudo, website: { ...atual.json!.conteudo.website, nome: 'Salvo em outro aparelho' } }
  const outro = await api(page, token, 'PUT', `/me/sites/rascunho?endereco=${atual.json!.endereco}`, { revisaoEsperada: atual.json!.revisao, conteudo, publicado: false })
  expect(outro.status).toBe(200)
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(page.getByText(/Este site foi salvo em outro lugar/)).toBeVisible()
  // Nada foi sobrescrito sozinho: a edição local continua na tela e o servidor mantém a versão do outro aparelho.
  await expect(estadoDoSalvamento(page, 'pendente')).toBeVisible()
  const servidor = await api(page, token, 'GET', '/me/sites/rascunho')
  expect(servidor.json!.conteudo.website.nome).toBe('Salvo em outro aparelho')
  return servidor.json!.revisao as number
}

test('conflito de revisão: a pessoa escolhe manter a própria versão e só então o servidor muda', async ({ page }) => {
  const { token } = await abrirEditorDeUmaConta(page, 'conflito1')
  const revisao = await criarConflito(page, token)
  await page.screenshot({ path: 'test-results/estabilidade-do-editor/conflito.png', fullPage: true })
  await page.getByRole('button', { name: 'Manter a minha versão' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Sua versão foi salva' })).toBeVisible()
  await expect(estadoDoSalvamento(page, 'salvo')).toBeVisible()
  const depois = await api(page, token, 'GET', '/me/sites/rascunho')
  expect(depois.json!.revisao).toBe(revisao + 1)
  expect(depois.json!.conteudo.website.nome).not.toBe('Salvo em outro aparelho')
})

test('conflito de revisão: escolher a versão do servidor descarta a edição local por vontade da pessoa', async ({ page }) => {
  const { token } = await abrirEditorDeUmaConta(page, 'conflito2')
  const revisao = await criarConflito(page, token)
  await page.getByRole('button', { name: 'Usar a versão do servidor' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'versão mais recente do servidor' })).toBeVisible()
  await expect(estadoDoSalvamento(page, 'salvo')).toBeVisible()
  expect(await temRascunhoLocal(page)).toBe(false)
  expect((await api(page, token, 'GET', '/me/sites/rascunho')).json!.revisao).toBe(revisao)
})
