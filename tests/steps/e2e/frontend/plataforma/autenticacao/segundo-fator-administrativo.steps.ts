import { expect } from '@playwright/test'
import { codigoTotp } from '../../../../../../backend/plataforma/autenticacao/mfa-admin'
import { Dado, Quando, Entao } from '../../../../../fixtures'
import { AreaLogada } from '../../../../../pom/plataforma/autenticacao/AreaLogada'
import { TelaDeAcesso } from '../../../../../pom/plataforma/autenticacao/TelaDeAcesso'

const EMAIL_DA_ADMIN = 'admin-e2e@teste.local'
const SENHA_DA_ADMIN = 'senha-e2e-da-admin'
// Segredo do autenticador usado pelo piloto local de segundo fator.
const SEGREDO_DO_AUTENTICADOR = Buffer.from('12345678901234567890')
const CODIGO_DE_RECUPERACAO = 'a1'.repeat(16)

const campoDoCodigo = (page: import('@playwright/test').Page) => page.getByLabel('Código do autenticador')
const confirmar = (page: import('@playwright/test').Page) => page.getByRole('button', { name: 'Confirmar verificação' })

Dado('que o piloto local de segundo fator com sessão HttpOnly está ligado', async ({ $test }) => {
  $test.skip(Boolean(process.env.BASE_URL) || process.env.E2E_MFA_ADMIN !== '1' || process.env.VITE_PRUMO_SESSAO_HTTP !== 'true', 'Exige piloto local de segundo fator e sessão HttpOnly')
})

Quando('a administradora informa e-mail e senha na tela de acesso', async ({ page, telaDeAcesso }) => {
  await telaDeAcesso.abrir()
  await telaDeAcesso.entrarCom(EMAIL_DA_ADMIN, SENHA_DA_ADMIN)
})

Quando('a administradora entra com o código de recuperação', async ({ page, telaDeAcesso }) => {
  await telaDeAcesso.abrir()
  await telaDeAcesso.entrarCom(EMAIL_DA_ADMIN, SENHA_DA_ADMIN)
  await expect(page.getByRole('heading', { name: 'Verificação em dois fatores' })).toBeVisible()
  await page.getByRole('button', { name: 'Usar código de recuperação' }).click()
  await page.getByLabel('Código de recuperação').fill(CODIGO_DE_RECUPERACAO)
  await confirmar(page).click()
})

Quando('ela confirma com um código do autenticador errado', async ({ page }) => {
  const passo = Math.floor(Date.now() / 30000)
  const validos = new Set([passo - 1, passo, passo + 1].map((p) => codigoTotp(SEGREDO_DO_AUTENTICADOR, p)))
  let errado = '000000'
  while (validos.has(errado)) errado = String(Number(errado) + 1).padStart(6, '0')
  await campoDoCodigo(page).fill(errado)
  await confirmar(page).click()
})

Quando('ela confirma com o código atual do autenticador', async ({ page }) => {
  await campoDoCodigo(page).fill(codigoTotp(SEGREDO_DO_AUTENTICADOR, Math.floor(Date.now() / 30000)))
  await confirmar(page).click()
})

Quando('ela abre o painel Administrador', async ({ page }) => {
  await page.getByRole('button', { name: 'Administrador', exact: true }).click()
})

Quando('ela clica em Minha conta e depois em Sair', async ({ areaLogada }) => {
  await areaLogada.sair()
})

Entao('a tela pede a verificação em dois fatores', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Verificação em dois fatores' })).toBeVisible()
})

Entao('o editor não aparece', async ({ areaLogada }) => {
  await expect(areaLogada.editor()).toHaveCount(0)
})

Entao('o editor abre', async ({ areaLogada }) => {
  await areaLogada.esperarEditorAberto()
})

Entao('o navegador não guarda token de sessão nem cookie de sessão', async ({ page, context }) => {
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBeNull()
  expect((await context.cookies()).some((c) => c.name.includes('prumo_sessao'))).toBe(false)
})

Entao('o token não fica em sessionStorage e o cookie de sessão é HttpOnly', async ({ page, context }) => {
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBeNull()
  const cookie = (await context.cookies()).find((c) => c.name.includes('prumo_sessao'))
  expect(cookie?.httpOnly).toBe(true)
})

Entao('a região Administrador está visível', async ({ page }) => {
  await expect(page.getByRole('region', { name: 'Administrador' })).toBeVisible()
})

Entao('o botão Entrar volta a aparecer', async ({ telaDeAcesso }) => {
  await expect(telaDeAcesso.botaoEntrar()).toBeVisible()
})
