import { expect, test, type Page } from '@playwright/test'

// A sessão dura 2 horas (o tempo do token): fechar a aba ou abrir outra NÃO pede login de novo.
// Só volta para o login quem clicou em "Sair" ou quando as 2 horas passam.

test.setTimeout(90_000)

async function criarContaLogada(page: Page) {
  await page.goto('/')
  const email = `sessao.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@teste.local`
  const chamar = (caminho: string, corpo: unknown) => page.evaluate(async ({ caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    return resposta.json() as Promise<{ accessToken?: string }>
  }, { caminho, corpo })
  await chamar('/auth/register', { nome: 'Dona da Sessão', email, password: 'senha-segura-123' })
  const verificada = await chamar('/auth/register/verify', { email, codigo: '123456' })
  // Reconsulta pela API: o cadastro escreveu mesmo. O token que o POST devolveu tem que abrir, por GET, a conta
  // que ele diz ter criado — sem isso o arquivo só conferia a resposta do POST.
  const conta = await page.evaluate(async (t) => {
    const resposta = await fetch('/api/v1/auth/me', { method: 'GET', headers: { Authorization: `Bearer ${t}` } })
    return { status: resposta.status, json: await resposta.json().catch(() => null) as Record<string, any> | null }
  }, verificada.accessToken!)
  expect(conta.status, `Reconsulta do cadastro: ${JSON.stringify(conta.json)}`).toBe(200)
  expect(conta.json).toMatchObject({ nome: 'Dona da Sessão', email, papel: 'usuario' })
  return { email, token: verificada.accessToken! }
}

// Entra pela tela de login de verdade, para o app guardar a sessão como guarda no uso normal.
async function entrarPelaTela(page: Page, email: string) {
  await page.goto('/')
  await page.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('prumo_sessao') })
  await page.reload()
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

test('sem clicar em Sair, uma aba nova continua logada; clicar em Sair pede login de novo', async ({ browser }) => {
  const contexto = await browser.newContext()
  const primeira = await contexto.newPage()
  const { email } = await criarContaLogada(primeira)
  await entrarPelaTela(primeira, email)

  // Aba nova no mesmo navegador (equivale a fechar a aba e voltar): continua logada, sem digitar nada.
  const segunda = await contexto.newPage()
  await segunda.goto('/')
  await expect(segunda.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  // Clicou em Sair: a sessão é esquecida também no navegador, e uma aba nova pede login.
  // A primeira aba continua aberta para verificar se os dados deixam de ser exibidos.
  await segunda.getByRole('button', { name: 'Minha conta' }).click()
  await segunda.getByRole('button', { name: 'Sair' }).click()
  await expect(segunda.locator('.site-editor')).toHaveCount(0)
  await expect(primeira.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible({ timeout: 5000 })
  expect(await primeira.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBeNull()
  const terceira = await contexto.newPage()
  await terceira.goto('/')
  await expect(terceira.locator('.site-editor')).toHaveCount(0)
  await expect(terceira.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible()
  await contexto.close()
})

test('passadas as 2 horas, a sessão guardada é descartada e pede login', async ({ browser }) => {
  const contexto = await browser.newContext()
  const pagina = await contexto.newPage()
  const { token } = await criarContaLogada(pagina)
  // Um token vencido (exp no passado) guardado no navegador: não pode ser reaproveitado.
  const vencido = await pagina.evaluate((valido) => {
    const [cabecalho, carga, assinatura] = valido.split('.')
    const json = JSON.parse(atob(carga.replace(/-/g, '+').replace(/_/g, '/')))
    json.exp = Math.floor(Date.now() / 1000) - 60
    const novaCarga = btoa(JSON.stringify(json)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    return `${cabecalho}.${novaCarga}.${assinatura}`
  }, token)
  await pagina.evaluate((t) => localStorage.setItem('prumo_sessao', JSON.stringify({ token: t, usuario: '{}' })), vencido)
  const nova = await contexto.newPage()
  await nova.goto('/')
  await expect(nova.locator('.site-editor')).toHaveCount(0)
  expect(await nova.evaluate(() => localStorage.getItem('prumo_sessao'))).toBeNull()
  await contexto.close()
})

test('login lento termina com aviso e permite nova tentativa', async ({ page }) => {
  await page.goto('/')
  await page.route('**/api/v1/auth/login', async route => {
    await new Promise(resolve => setTimeout(resolve, 17_000))
    await route.abort().catch(() => {})
  })
  await page.getByLabel('E-mail').fill('qa-timeout@teste.local')
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('O servidor demorou para responder', { timeout: 20_000 })
  await page.unroute('**/api/v1/auth/login')
  await page.route('**/api/v1/auth/login', route => route.fulfill({status:401,json:{message:'Credenciais invalidas'}}))
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Credenciais invalidas')
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBeNull()
})

test('login sinaliza erro de digitacao no dominio sem enviar credenciais', async ({page}) => {
  await page.goto('/')
  let enviou = false
  await page.route('**/api/v1/auth/login', route => { enviou = true; return route.abort() })
  await page.getByLabel('E-mail').fill('qa@gmil.com')
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('@gmail.com')
  expect(enviou).toBe(false)
})
for (const [width, height] of [[320,568],[360,800],[390,844],[844,390],[768,1024],[1024,768],[1440,900],[1920,1080]] as const) {
  test(`acesso adaptado em ${width}x${height}`, async ({ page }) => {
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.setViewportSize({width,height})
    await page.goto('/')
    const email = page.getByLabel('E-mail')
    await expect(email).toBeVisible()
    const caixa = await email.boundingBox()
    expect(caixa).not.toBeNull()
    expect(caixa!.x).toBeGreaterThanOrEqual(0)
    expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(width + 1)
    expect(caixa!.y).toBeLessThan(height)
    if(width <= 900) expect(caixa!.height).toBeGreaterThanOrEqual(48)
    const inicio = page.locator('.inicio')
    expect(await inicio.evaluate(el=>el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    const senha=page.getByLabel('Senha')
    const entrar=page.getByRole('button',{name:'Entrar',exact:true})
    for(const campo of [senha,entrar]){
      await campo.scrollIntoViewIfNeeded()
      await expect(campo).toBeInViewport({ratio:1})
      if(width<=900)expect((await campo.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    await page.getByRole('tab',{name:'Criar conta'}).click()
    await expect(page.getByLabel('Nome completo')).toBeVisible()
    await page.getByRole('tab',{name:'Entrar'}).click()
    await expect(email).toBeVisible()
    await page.getByRole('button',{name:'Alternar entre tema claro e escuro'}).click()
    await expect(email).toBeVisible()
  })
}
