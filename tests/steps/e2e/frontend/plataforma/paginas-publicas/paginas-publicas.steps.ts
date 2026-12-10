import { expect } from '@playwright/test'
import { Dado, Quando, Entao } from '../../../../../fixtures'
import { PaginaInstitucional } from '../../../../../pom/plataforma/paginas-publicas/PaginaInstitucional'

Dado('que a tela inicial está aberta', async ({ page }) => {
  await page.goto('/')
})

Quando('ela abre {string} pelo rodapé da tela inicial', async ({ page }, nome: string) => {
  await new PaginaInstitucional(page).abrirPelaTelaInicial(nome)
  await expect(new PaginaInstitucional(page).raiz()).toBeVisible()
})

Entao('a página não tem rolagem horizontal', async ({ page }) => {
  const institucional = new PaginaInstitucional(page)
  await institucional.esperarLayoutAssentar()
  await institucional.esperarSemRolagemHorizontal()
})

Entao('a página rola até o fim, e só {string} pode caber sem rolagem', async ({ page }, rotaSemRolagem: string) => {
  const rolou = await new PaginaInstitucional(page).rolarAteOFim()
  if (!rolou) expect(new URL(page.url()).pathname).toBe('/' + rotaSemRolagem)
})

Entao('o rodapé da página fica visível', async ({ page }) => {
  await expect(new PaginaInstitucional(page).rodape()).toBeInViewport()
})

Quando('ela clica em {string}', async ({ page }, nome: string) => {
  await page.getByRole('link', { name: nome }).click()
})

Quando('ela clica no link {string} do rodapé', async ({ page }, nome: string) => {
  await page.getByRole('link', { name: nome, exact: true }).click()
})

Entao('a rota é {string}', async ({ page }, rota: string) => {
  await expect(page).toHaveURL(new RegExp(rota + '$'))
})

Entao('a página tem os títulos {string} e {string}', async ({ page }, primeiro: string, segundo: string) => {
  await expect(page.getByRole('heading', { name: primeiro })).toBeVisible()
  await expect(page.getByRole('heading', { name: segundo })).toBeVisible()
})

Entao('a página explica que {string}', async ({ page }, texto: string) => {
  await expect(page.getByText(texto)).toBeVisible()
})

Entao('a página não menciona token, JWT_SECRET nem DATABASE_URL', async ({ page }) => {
  await expect(page.getByText(/token|JWT_SECRET|DATABASE_URL/i)).toHaveCount(0)
})

Dado('que a API lista os planos públicos e todos estão disponíveis e são pagos', async ({ request, memoria }) => {
  const resposta = await request.get('/api/v1/planos')
  expect(resposta.status()).toBe(200)
  memoria.planos = await resposta.json() as Array<{ valorCentavos: number; disponivel: boolean }>
  expect(memoria.planos.every((plano: { valorCentavos: number; disponivel: boolean }) => plano.disponivel && plano.valorCentavos > 0)).toBe(true)
})

Quando('ela abre a página {string}', async ({ page }, rota: string) => {
  await page.goto(rota)
})

Entao('o título {string} aparece com um cartão por plano', async ({ page, memoria }, titulo: string) => {
  await expect(page.getByRole('heading', { name: titulo })).toBeVisible()
  await expect(page.locator('.institucional__plano')).toHaveCount(memoria.planos.length)
})

Entao('o link {string} está visível', async ({ page }, nome: string) => {
  await expect(page.getByRole('link', { name: nome }).first()).toBeVisible()
})

Entao('o título {string} aparece', async ({ page }, titulo: string) => {
  await expect(page.getByRole('heading', { name: titulo })).toBeVisible()
})
