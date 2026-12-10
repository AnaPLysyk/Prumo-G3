import { expect } from '@playwright/test'
import { Dado, Quando, Entao } from '../../../../../fixtures'
import { gerarEmailDeTeste, SENHA_PADRAO, CODIGO_DE_EMAIL_DE_TESTE } from '../../../../../utils/autenticacao/conta-de-teste'

const NOMES_DO_COOKIE = ['prumo_sessao_dev', '__Host-prumo_sessao']

Dado('que o ambiente de teste é local e descartável', async ({ $test }) => {
  $test.skip(Boolean(process.env.BASE_URL), 'Apenas ambiente local descartável')
})

Dado('que o build local usa o piloto de sessão HttpOnly', async ({ $test }) => {
  $test.skip(Boolean(process.env.BASE_URL) || process.env.VITE_PRUMO_SESSAO_HTTP !== 'true', 'Exige build local piloto HTTP')
})

Dado('que existe uma conta verificada para o piloto HTTP', async ({ request, memoria }) => {
  memoria.email = gerarEmailDeTeste('piloto-http')
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'QA Piloto', email: memoria.email, password: SENHA_PADRAO } })).status()).toBe(202)
  expect((await request.post('/api/v1/auth/register/verify', { data: { email: memoria.email, codigo: CODIGO_DE_EMAIL_DE_TESTE } })).status()).toBe(200)
})

// ---------- Transporte pelo próprio navegador ----------

Quando('uma conta nova é criada e verificada pedindo sessão em cookie', async ({ page, memoria }) => {
  await page.goto('/')
  memoria.resultado = await page.evaluate(async (senha) => {
    const email = 'http-qa.' + Date.now() + '@teste.local'
    const post = (path: string, data: unknown, extra = {}) => fetch('/api/v1/auth/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(data),
    })
    const cadastro = await post('register', { nome: 'QA HTTP', email, password: senha })
    const resposta = await post('register/verify', { email, codigo: '123456' }, { 'x-prumo-session': 'cookie' })
    const sessao = await resposta.json()
    const headers = { 'x-prumo-session': 'cookie', 'x-prumo-session-id': sessao.sessionId }
    const conta = await fetch('/api/v1/auth/me', { headers })
    const semModo = await fetch('/api/v1/auth/me')
    const site = await fetch('/api/v1/me/sites/rascunho', { headers })
    return {
      cadastro: cadastro.status, login: resposta.status, modo: sessao.tokenType,
      tokenNoJson: Object.hasOwn(sessao, 'accessToken'), sessaoId: sessao.sessionId,
      conta: conta.status, emailCorreto: (await conta.json()).email === email,
      semModo: semModo.status, site: site.status, cookieVisivel: document.cookie.includes('prumo_sessao'),
    }
  }, SENHA_PADRAO)
})

Entao('a API entrega a sessão sem token no corpo e o cookie não aparece para o JavaScript', async ({ memoria }) => {
  expect(memoria.resultado).toMatchObject({ cadastro: 202, login: 200, modo: 'Cookie', tokenNoJson: false, cookieVisivel: false })
})

Entao('a consulta da conta só funciona com o modo de sessão em cookie', async ({ memoria }) => {
  expect(memoria.resultado).toMatchObject({ conta: 200, emailCorreto: true, semModo: 401, site: 200 })
})

Entao('o cookie é HttpOnly, SameSite Strict e vale para o site todo', async ({ context, memoria }) => {
  const cookie = (await context.cookies()).find((c) => NOMES_DO_COOKIE.includes(c.name))
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/' })
  memoria.nomeDoCookie = cookie?.name
})

Quando('outra aba encerra essa sessão pela API', async ({ context, memoria }) => {
  const nova = await context.newPage()
  await nova.goto('/')
  memoria.statusDaSessao = await nova.evaluate(async (id) => {
    const headers = { 'x-prumo-session': 'cookie', 'x-prumo-session-id': id }
    const antes = await fetch('/api/v1/auth/me', { headers })
    const logout = await fetch('/api/v1/auth/logout', { method: 'POST', headers })
    const conta = await fetch('/api/v1/auth/me', { headers })
    return [antes.status, logout.status, conta.status]
  }, memoria.resultado.sessaoId)
})

Entao('a sessão deixa de valer e o cookie some do navegador', async ({ context, memoria }) => {
  expect(memoria.statusDaSessao).toEqual([200, 204, 401])
  expect((await context.cookies()).some((c) => c.name === memoria.nomeDoCookie)).toBeFalsy()
})

// ---------- Entrada pela interface ----------

Quando('a pessoa entra pela tela de acesso com essa conta', async ({ telaDeAcesso, memoria }) => {
  await telaDeAcesso.abrir()
  await telaDeAcesso.entrarCom(memoria.email, SENHA_PADRAO)
})

Quando('a pessoa pede para entrar com o código recebido por e-mail', async ({ page, telaDeAcesso, memoria }) => {
  await telaDeAcesso.abrir()
  await telaDeAcesso.campoEmail().fill(memoria.email)
  await page.getByRole('button', { name: 'Entrar com código por e-mail' }).click()
  await page.getByLabel('Código recebido por e-mail').fill(CODIGO_DE_EMAIL_DE_TESTE)
  await page.getByRole('button', { name: 'Confirmar e entrar' }).click()
})

Entao('o navegador guarda só uma referência {string} da sessão, sem token', async ({ page }, prefixo: string) => {
  const estado = await page.evaluate(() => ({
    jwt: sessionStorage.getItem('portfolio_access_token'),
    ref: sessionStorage.getItem('portfolio_session_ref'),
    persistida: JSON.parse(localStorage.getItem('prumo_sessao') || '{}'),
    cookieVisivel: document.cookie.includes('prumo_sessao'),
  }))
  expect(estado.jwt).toBeNull()
  expect(estado.ref).toMatch(new RegExp('^' + prefixo))
  expect(estado.persistida.token).toBeUndefined()
  expect(estado.persistida.referencia).toBe(estado.ref)
  expect(estado.cookieVisivel).toBe(false)
})

Quando('ela abre o Assistente', async ({ page, memoria }) => {
  const carregar = page.waitForResponse((r) => r.url().includes('/api/v1/me/assistant') && r.request().method() === 'GET' && r.status() === 200, { timeout: 30_000 })
  await page.getByRole('button', { name: 'Assistente', exact: true }).click()
  memoria.respostaDoAssistente = await carregar
})

Entao('a chamada ao assistente usa o cookie e não envia cabeçalho Authorization', async ({ memoria }) => {
  const cabecalhos = memoria.respostaDoAssistente.request().headers()
  expect(cabecalhos['x-prumo-session']).toBe('cookie')
  expect(cabecalhos['authorization']).toBeUndefined()
})

Quando('ela abre uma segunda aba, que também entra no editor, e clica em Sair', async ({ context, memoria }) => {
  const segunda = await context.newPage()
  await segunda.goto('/')
  await expect(segunda.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await segunda.getByRole('button', { name: 'Minha conta' }).click()
  await segunda.getByRole('button', { name: 'Sair' }).click()
  memoria.segundaAba = segunda
})

Entao('as duas abas voltam ao login', async ({ page, memoria }) => {
  await expect(memoria.segundaAba.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible({ timeout: 5000 })
})

// A interface volta ao login na hora e a revogação no servidor (que apaga o cookie HttpOnly) termina em segundo plano:
// a condição final é a mesma, só espera a resposta do logout em vez de lê-la antes de ela chegar.
Entao('o cookie de sessão é apagado do navegador', async ({ context }) => {
  await expect.poll(async () => (await context.cookies()).some((c) => NOMES_DO_COOKIE.includes(c.name)), { timeout: 10_000 }).toBe(false)
})
