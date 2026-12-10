import { expect, test, type Browser, type Page } from '@playwright/test'

// Texto escrito direto na prévia: clica, digita e tira o foco para confirmar.
async function escreverNaPrevia(campo: import('@playwright/test').Locator, texto: string) {
  await campo.click()
  await campo.fill(texto)
  await campo.evaluate((elemento) => (elemento as HTMLElement).blur())
}


// Jornada de usuário novo: parte de um modelo pronto de açaí, personaliza, publica e o visitante vê o site.
test.use({ viewport: { width: 1440, height: 1000 } })
test.setTimeout(120_000)

async function criarContaPelaTela(page: Page, nome: string, email: string, senha: string) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill(nome)
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
}

async function abrirComoVisitante(browser: Browser, caminho: string) {
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 } })
  const pagina = await contexto.newPage()
  await pagina.goto(caminho)
  return pagina
}

test('usuário novo publica um site de açaí a partir de um modelo pronto e o visitante o vê', async ({ page, browser }) => {
  await criarContaPelaTela(page, 'Açaí do Porto', `acai-${Date.now()}@teste.local`, 'senha-segura-123')
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })

  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: 'Cardápio' }).click()
  await escreverNaPrevia(page.locator('.site-renderer__marca > .site-editavel'), 'Açaí do Porto')
  await page.getByRole("button", { name: "Configurações do site e páginas" }).click()
  const configuracoes = page.getByRole("dialog", { name: "Configurações no site" })
  const detalhes = configuracoes.locator(".detalhes--site")
  await expect(detalhes).toBeVisible()
  if (await detalhes.getAttribute("open") === null) await detalhes.locator(":scope > summary").click()
  await detalhes.locator(".grupo-do-site > summary").filter({hasText:"Contato"}).click()
  await page.getByLabel('WhatsApp (com DDD)').fill('51 98888-7777')
  await expect(page.locator('.site-renderer__whatsapp')).toBeVisible()
  await configuracoes.getByRole('button', { name: 'Fechar configurações' }).click()
  await page.getByRole('button', { name: 'Aparência' }).click()
  await page.getByRole('button', { name: 'Site inteiro' }).click()
  await expect(page.getByRole('heading', { name: 'Identidade visual', exact: true })).toBeVisible()
  await page.getByRole('list', { name: 'Paletas sugeridas' }).getByRole('button', { name: /Restaurante/ }).click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeVisible()

  await page.getByRole('button', { name: 'Compartilhar' }).click()
  const link = ((await page.locator('.barra-aviso').innerText()).match(/https?:\/\/\S+/) ?? [''])[0]
  expect(new URL(link).pathname).toMatch(/\/acai-do-porto-/)

  const visitante = await abrirComoVisitante(browser, new URL(link).pathname)
  const publicado = visitante.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(publicado).toContainText('Açaí do Porto', { timeout: 20_000 })
  await expect(publicado.locator('.site-renderer__whatsapp')).toHaveAttribute('href', 'https://wa.me/5551988887777')
  await expect(publicado).not.toContainText('Ana Paula')
  await visitante.screenshot({ path: 'test-results/evidencias/publicado-acai.png' })

  // A configuração da IA continua disponível dentro do editor (a aba não foi alterada).
  await page.getByRole('button', { name: 'Assistente', exact: true }).click()
  await expect(page.frameLocator('iframe[title="Configurações do Assistente do site"]').locator('#assistantManagerV163')).toBeVisible({ timeout: 20_000 })
})
