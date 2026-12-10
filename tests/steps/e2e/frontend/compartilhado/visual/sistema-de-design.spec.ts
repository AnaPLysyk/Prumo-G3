import { expect, test, type Page } from '@playwright/test'

// O sistema de design (frontend/compartilhado/visual/sistema-de-design.css) é o único lugar das cores e formas.
// Mudar um token ali precisa mudar o editor e a central Comercial juntos. Aqui o token é trocado em tempo de
// execução, no :root, exatamente como uma edição no arquivo faria.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(90_000)

const EMAIL_ADMIN = 'admin-e2e@teste.local'
const SENHA_ADMIN = 'senha-e2e-da-admin'

async function api(page: Page, metodo: string, caminho: string, corpo?: unknown) {
  return page.evaluate(async ({ metodo, caminho, corpo }) => {
    // A sessão fica no sessionStorage. Mandá-la não altera as chamadas públicas (o cadastro), que acontecem
    // antes de existir token guardado; depois, é o que permite reler pela API o que este arquivo escreveu.
    const token = sessionStorage.getItem('portfolio_access_token')
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(corpo),
    })
    return { status: resposta.status, json: await resposta.json().catch(() => null) as Record<string, any> | null }
  }, { metodo, caminho, corpo })
}

const variavel = (page: Page, seletor: string, nome: string) =>
  page.evaluate(({ seletor, nome }) => getComputedStyle(document.querySelector(seletor)!).getPropertyValue(nome).trim(), { seletor, nome })

test('um token do sistema de design muda o editor e o Comercial ao mesmo tempo', async ({ page }) => {
  // Editor de uma conta comum.
  await page.goto('/')
  const email = `ds.${Date.now()}@teste.local`
  await api(page, 'POST', '/auth/register', { nome: 'Dona do Sistema', email, password: 'senha-segura-123' })
  const conta = await api(page, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  await page.evaluate((token) => { sessionStorage.setItem('portfolio_access_token', token); localStorage.setItem('prumo-tema', 'escuro') }, conta.json!.accessToken as string)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })

  // Reconsulta pela API: a conta escrita pelo cadastro deste arquivo está no servidor e o token devolvido por
  // POST é o que o GET lê. O resto do arquivo mede CSS, que não tem estado a reler.
  const contaLida = await api(page, 'GET', '/auth/me')
  expect(contaLida.status).toBe(200)
  expect(contaLida.json).toMatchObject({ nome: 'Dona do Sistema', email, papel: 'usuario' })

  // Hoje o editor usa o azul da marca definido no sistema de design.
  const azulDaMarca = await variavel(page, 'html', '--ds-acento')
  expect(azulDaMarca).toMatch(/#6ea8ff/i)
  expect(await variavel(page, '.site-editor', '--acento')).toBe(azulDaMarca)

  await page.evaluate(() => document.documentElement.style.setProperty('--ds-acento', '#ff2bd6'))
  expect(await variavel(page, '.site-editor', '--acento'), 'o editor segue o token').toBe('#ff2bd6')
  expect(await variavel(page, '.site-editor', '--linha')).toBe(await variavel(page, 'html', '--ds-linha'))

  // Tema claro: as cores de papel acompanham a paleta clara (e não ficam presas ao azul do escuro).
  await page.evaluate(() => { document.documentElement.style.removeProperty('--ds-acento'); localStorage.setItem('prumo-tema', 'claro') })
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  expect(await variavel(page, '.site-editor', '--acento')).toBe('#1f56b8')
  expect(await variavel(page, '.site-editor', '--acento')).toBe(await variavel(page, '.site-editor', '--ds-azul'))
  await page.evaluate(() => localStorage.setItem('prumo-tema', 'escuro'))

  // Central Comercial da administradora, na mesma página.
  await page.evaluate(() => sessionStorage.removeItem('portfolio_access_token'))
  await page.evaluate(() => document.documentElement.style.removeProperty('--ds-acento'))
  await page.reload()
  await page.getByLabel('E-mail').fill(EMAIL_ADMIN)
  await page.getByLabel('Senha').fill(SENHA_ADMIN)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const central = page.getByRole('region', { name: 'Administrador' })
  await expect(central).toBeVisible()
  expect(await variavel(page, '.comercial', '--acento')).toBe(azulDaMarca)
  expect(await variavel(page, '.comercial', '--ok')).toBe(await variavel(page, 'html', '--ds-verde'))

  await page.evaluate(() => document.documentElement.style.setProperty('--ds-acento', '#ff2bd6'))
  expect(await variavel(page, '.comercial', '--acento'), 'o Comercial segue o mesmo token').toBe('#ff2bd6')

  // As cores de seção também vêm da paleta: trocar o verde troca a aba Usuários e o estado "ok".
  await page.evaluate(() => document.documentElement.style.setProperty('--ds-verde', '#00ffaa'))
  expect(await variavel(page, '.comercial', '--c-usuarios')).toBe('#00ffaa')
  expect(await variavel(page, '.comercial', '--ok')).toBe('#00ffaa')
})
