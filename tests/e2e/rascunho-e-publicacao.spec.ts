import { expect, test, type Browser } from '@playwright/test'

// Rascunho e versão publicada são independentes: salvar não muda o site no ar; publicar muda, na mesma URL.
test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(120_000)

async function escreverNaPrevia(campo: import('@playwright/test').Locator, texto: string) {
  await campo.click()
  await campo.fill(texto)
  await campo.evaluate((elemento) => (elemento as HTMLElement).blur())
}

async function abrirComoVisitante(browser: Browser, caminho: string) {
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 } })
  const pagina = await contexto.newPage()
  await pagina.goto(caminho)
  return pagina
}

test('editar → salvar (visitante não vê) → publicar (visitante vê) → editar → republicar na mesma URL', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Rascunho da Rita')
  await page.getByLabel('E-mail').fill(`rita-${Date.now()}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })

  const marca = page.locator('.site-renderer__marca > .site-editavel')
  const situacao = page.locator('.site-editor__cabecalho')
  const linkDoSite = async (publicado = true) => {
    await page.getByRole('button', { name: 'Compartilhar' }).click()
    const aviso = page.locator('.barra-aviso')
    await expect(aviso).toContainText(publicado ? /(?:Link personalizado copiado:|Endereço:) https?:\/\/\S+/ : /Ainda não publicado/)
    return ((await aviso.innerText()).match(/https?:\/\/\S+/) ?? [''])[0]
  }

  // Salvar só o rascunho: continua sem site no ar.
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
  await escreverNaPrevia(marca, 'Versão 1')
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Rascunho salvo' })).toBeVisible()
  await expect(situacao).toContainText('ainda não publicado')
  await expect(page.getByLabel('Seu portfólio')).toContainText('Rascunho')
  await expect(await linkDoSite(false)).toBe('')
  const caminho = `/${(await page.evaluate(async () => {
    const token = sessionStorage.getItem('portfolio_access_token')
    const resposta = await fetch('/api/v1/me/sites/rascunho', { headers: { Authorization: `Bearer ${token}` } })
    return (await resposta.json()).endereco
  }))}`

  const visitante = await abrirComoVisitante(browser, caminho)
  await expect(visitante.getByText('Portfólio não encontrado')).toBeVisible({ timeout: 20_000 })

  // Publicar: o visitante passa a ver a versão 1.
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible()
  await expect(situacao).toContainText('Publicado')
  await visitante.goto(caminho)
  const publicado = visitante.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(publicado).toContainText('Versão 1', { timeout: 20_000 })
  expect(new URL(await linkDoSite()).pathname).toBe(caminho)

  // Editar e salvar rascunho: o editor mostra a pendência e o visitante continua vendo a versão 1.
  await escreverNaPrevia(marca, 'Versão 2')
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(situacao).toContainText('alterações não publicadas')
  await visitante.reload()
  await expect(publicado).toContainText('Versão 1', { timeout: 20_000 })
  expect(new URL(await linkDoSite()).pathname).toBe(caminho)
  await expect(publicado).not.toContainText('Versão 2')
  // O dono, ao recarregar o editor, continua vendo o rascunho.
  await page.reload()
  await expect(page.locator('.site-renderer__marca > .site-editavel')).toHaveText('Versão 2')

  // Republicar: mesma URL, conteúdo novo.
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Publicar', exact: true })).toBeDisabled()
  await visitante.goto(caminho)
  await expect(publicado).toContainText('Versão 2', { timeout: 20_000 })
  expect(new URL(await linkDoSite()).pathname).toBe(caminho)
})

test('publicar sem conteúdo próprio avisa que a página pública fica vazia, e texto longo avisa que foi reduzido', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Aviso da Ana')
  await page.getByLabel('E-mail').fill(`aviso-${Date.now()}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })

  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'a página pública aparece vazia' })).toBeVisible()

  // Texto acima do limite do campo: a pessoa é avisada em vez de perder o excedente em silêncio.
  const titulo = page.locator('.site-renderer__secao--hero .site-componente--titulo .site-editavel').first()
  await titulo.click()
  await titulo.fill('A'.repeat(400))
  await titulo.evaluate((elemento) => (elemento as HTMLElement).blur())
  await expect(page.getByRole('status').filter({ hasText: 'aceita até 160 caracteres' })).toBeVisible()
})

test('depois de editar uma linha de exemplo do catálogo, as outras linhas continuam preenchíveis', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Linhas da Lia')
  await page.getByLabel('E-mail').fill(`linhas-${Date.now()}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })

  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: 'Software', exact: true }).click()
  const linhas = page.locator('.site-catalogo article')
  await expect(linhas).toHaveCount(3)
  const primeiroNome = linhas.first().locator('h4 .site-editavel')
  await primeiroNome.click()
  await primeiroNome.fill('Escolha um modelo')
  await primeiroNome.evaluate((elemento) => (elemento as HTMLElement).blur())

  // As outras duas linhas viram campos vazios e editáveis, em vez de sumirem.
  await expect(linhas).toHaveCount(3)
  const segundoNome = linhas.nth(1).locator('h4 .site-editavel')
  await segundoNome.click()
  await segundoNome.fill('Personalize na página')
  await segundoNome.evaluate((elemento) => (elemento as HTMLElement).blur())
  await expect(linhas.nth(1)).toContainText('Personalize na página')
})
