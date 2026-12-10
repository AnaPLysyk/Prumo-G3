import { expect, test, type Page } from '@playwright/test'
import { aplicarModeloNoEditor } from '../../plataforma/editor/modelo-no-editor'
import { criarSitePortfolioProfissional } from '../../../../../../frontend/sites-gerados/modelos/modelo-portfolio-profissional'

// Projeto (repositório) no editor: sem "R$", com a situação do código como escolha e a descrição em dois campos
// com nome. O que foi escolhido na edição aparece no site publicado. Evidências em test-results/projeto-do-portfolio/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(90_000)

async function abrirEditorComPortfolio(page: Page) {
  await page.goto('/')
  const email = `projeto.${Date.now()}@teste.local`
  const chamar = (caminho: string, corpo: unknown) => page.evaluate(async ({ caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    return resposta.json()
  }, { caminho, corpo })
  await chamar('/auth/register', { nome: 'Dona dos Projetos', email, password: 'senha-segura-123' })
  const conta = await chamar('/auth/register/verify', { email, codigo: '123456' })
  await page.evaluate((token) => sessionStorage.setItem('portfolio_access_token', token), conta.accessToken as string)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await aplicarModeloNoEditor(page, criarSitePortfolioProfissional())
  return page.locator('.site-editor__moldura .site-renderer')
}

test('o projeto não pede valor: tem situação do código como escolha e descrição em duas partes', async ({ page }) => {
  const previa = await abrirEditorComPortfolio(page)
  const projetos = previa.locator("[data-apresentacao='lista-de-projetos'] article, [data-apresentacao='lista-de-projetos'] .site-componente--projeto")
  const secao = previa.locator("[data-apresentacao='lista-de-projetos']")
  await expect(secao).toHaveCount(1)

  // Nada de preço no card do projeto.
  expect(await secao.innerHTML()).not.toContain('R$ 0,00')
  await expect(secao.locator('[data-placeholder="R$ 0,00"]')).toHaveCount(0)

  // Situação do código é uma escolha, e a descrição tem dois campos com nome.
  const situacao = secao.getByLabel('Situação do código').first()
  await expect(situacao).toBeVisible()
  await expect(situacao.locator('option')).toHaveText(['Repositório público', 'Código privado', 'Sem repositório vinculado'])
  await expect(secao.getByText('Sobre o projeto').first()).toBeVisible()
  await expect(secao.getByText('O que eu uso aqui').first()).toBeVisible()
  await expect(projetos.first()).toBeVisible()
  await page.screenshot({ path: 'test-results/projeto-do-portfolio/projeto-na-edicao.png', fullPage: true })

  // Trocar a situação muda o selo do site publicado.
  await situacao.selectOption('código privado')
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Prévia da publicação' }).click().catch(() => undefined)

  // Reconsulta do que a publicação gravou: a situação escolhida tem que estar no documento que o visitante
  // recebe pela rota pública, não só na tela. É a promessa do arquivo, medida pela API.
  const endereco = await page.evaluate(async () => {
    const resposta = await fetch('/api/v1/me/sites/rascunho', { method: 'GET', headers: { Authorization: `Bearer ${sessionStorage.getItem('portfolio_access_token')}` } })
    return (await resposta.json()).endereco as string
  })
  expect(endereco).toMatch(/^[a-z0-9-]+$/)
  const publicado = await page.evaluate(async (e) => {
    const resposta = await fetch(`/api/v1/sites/${e}`, { method: 'GET' })
    return { status: resposta.status, json: await resposta.json() as Record<string, any> }
  }, endereco)
  expect(publicado.status).toBe(200)
  expect(publicado.json.publicado, 'o documento público é a versão publicada').toBe(true)
  const situacoes = (JSON.stringify(publicado.json.conteudo).match(/"preco":"[^"]*"/g) ?? []).sort()
  expect(situacoes, `situações gravadas no documento publicado: ${JSON.stringify(situacoes)}`).toContain('"preco":"código privado"')
})
