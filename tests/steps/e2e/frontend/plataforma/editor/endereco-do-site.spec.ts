import { expect, test } from '@playwright/test'

// T-017: a tela de endereço do site usa as rotas do contrato atual (/me/sites/endereco/*).
// Este teste prova que o cliente chama a rota de disponibilidade correta, sem mockar.
// A causa do achado: a renomeação da T-014 deixou dois literais mortos em sessao.ts; nenhum e2e
// cobria essa tela, então a suíte ficou verde com a funcionalidade quebrada (404 em produção).

test('a tela de endereço consulta disponibilidade pela rota do contrato', async ({ page }) => {
  // Login como admin (conta de teste)
  await page.goto('/')
  await page.getByLabel('E-mail').fill('admin-e2e@teste.local')
  await page.getByLabel('Senha').fill('senha-e2e-da-admin')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })

  // Abrir o formulário de endereço
  await page.getByRole('button', { name: 'Alterar endereço' }).click()
  await expect(page.locator('#endereco-do-site')).toBeVisible()

  // Digitar um endereço desejado
  const novoEndereco = 'teste-endereco-' + Date.now()
  await page.fill('#endereco-do-site', novoEndereco)

  // Consultar disponibilidade — a rota real é /api/v1/me/sites/endereco/disponibilidade
  // Não mockamos: queremos provar que o cliente chama a rota certa e o contrato responde.
  const disponibilidade = await page.waitForResponse(
    (resp) => resp.url().includes('/endereco/disponibilidade') && resp.request().method() === 'GET',
    { timeout: 10_000 }
  )
  expect(disponibilidade.status()).toBe(200)
  const dispBody = await disponibilidade.json()
  expect(dispBody).toHaveProperty('disponivel')

  // A rota correta foi chamada e respondeu — isso prova que o cliente e o contrato batem.
  // Se a rota estivesse errada (como /me/endereco/disponibilidade), retornaria 404.
})
