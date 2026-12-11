import { expect } from '@playwright/test'
import { Dado, Quando, Entao } from '../../../../../fixtures'
import { BarraDoEditor } from '../../../../../pom/plataforma/autenticacao/BarraDoEditor'
import { consultar } from '../../../../../utils/api/cliente-api'

// Evidências em test-results/barra-da-conta/ (descartáveis, não versionadas).
const PASTA_DE_EVIDENCIAS = 'test-results/barra-da-conta'

Dado('que a pessoa usa uma tela de {int} por {int} pixels', async ({ page }, largura: number, altura: number) => {
  await page.setViewportSize({ width: largura, height: altura })
})

Quando('ela abre o editor com a sessão dessa conta', async ({ page, conta }) => {
  await page.goto('/')
  await page.evaluate((token) => sessionStorage.setItem('portfolio_access_token', token), conta.token)
  await page.reload()
  await new BarraDoEditor(page).esperarAbertura()
})

Entao('a barra não mostra bolinha nem escreve a situação, que só existe para leitor de tela e vale {string}', async ({ page }, situacaoEsperada: string) => {
  const barra = new BarraDoEditor(page)
  await expect(barra.barra().locator('.barra-ponto')).toHaveCount(0)
  const situacao = barra.situacaoSoParaLeitorDeTela()
  await expect(situacao).toHaveText(situacaoEsperada)
  expect(await situacao.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(1)
  const textoVisivel = await barra.barra().evaluate((el) => { const copia = el.cloneNode(true) as HTMLElement; copia.querySelectorAll('.so-leitor').forEach((no) => no.remove()); return copia.innerText })
  expect(textoVisivel, 'a barra não escreve a situação do site').not.toMatch(/Rascunho|Publicado/)
})

Entao('a barra não tem "Visitar", e Compartilhar e Minha conta são só ícones com nome para leitor de tela', async ({ page }) => {
  const barra = new BarraDoEditor(page)
  await expect(barra.barra().getByRole('link', { name: 'Visitar' })).toHaveCount(0)
  for (const nome of ['Compartilhar', 'Minha conta']) {
    const botao = barra.botao(nome)
    await expect(botao).toBeVisible()
    await expect(botao.locator('svg')).toHaveCount(1)
    expect((await botao.innerText()).trim(), `${nome} é só ícone`).toBe('')
  }
})

Entao('a caixa {string} aparece marcada dentro de Meus sites e o botão Meus sites está visível', async ({ page }, rotulo: string) => {
  const barra = new BarraDoEditor(page)
  await expect(barra.botao(/Meus sites/)).toBeVisible()
  await barra.abrirMeusSites()
  await expect(barra.painelMeusSites().getByLabel(rotulo)).toBeChecked()
  await page.screenshot({ path: `${PASTA_DE_EVIDENCIAS}/barra-rascunho.png` })
  await barra.painelMeusSites().getByRole('button', { name: 'Fechar meus sites' }).click()
})

Quando('ela escolhe o modelo {string} e clica em Publicar', async ({ page }, modelo: string) => {
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: new RegExp(`^${modelo}`) }).first().click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
})

Entao('a barra informa que as alterações foram salvas e publicadas e a situação passa a {string}', async ({ page }, situacao: string) => {
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 20_000 })
  await expect(new BarraDoEditor(page).situacaoSoParaLeitorDeTela()).toContainText(situacao)
})

Entao('a lista Meus sites mostra a bolinha verde e o "Visitar" que saiu da barra', async ({ page }) => {
  const barra = new BarraDoEditor(page)
  await barra.abrirMeusSites()
  await expect(barra.painelMeusSites().locator('.barra-ponto--verde')).toHaveCount(1)
  await expect(barra.painelMeusSites().getByRole('link', { name: 'Visitar' })).toHaveCount(1)
  await page.screenshot({ path: `${PASTA_DE_EVIDENCIAS}/meus-sites-publicado.png` })
})

// A bolinha e o "Visitar" têm que corresponder ao que o servidor gravou, e não só ao estado da tela.
Entao('o servidor confirma o site publicado, sem alterações fora do ar', async ({ request, conta }) => {
  const rascunho = await consultar(request, '/me/sites/rascunho', conta.token)
  expect(rascunho.status).toBe(200)
  const sites = await consultar(request, '/me/sites', conta.token)
  expect(sites.status).toBe(200)
  const linha = (sites.corpo as unknown as Array<{ endereco: string; publicado: boolean; alteracoesNaoPublicadas: boolean }>).find((s) => s.endereco === rascunho.corpo!.endereco)
  expect(linha, 'o site que a barra mostra publicado está na lista da conta').toBeTruthy()
  expect(linha!.publicado, 'publicado no servidor, como a bolinha verde').toBe(true)
  expect(linha!.alteracoesNaoPublicadas, 'publicar não deixou alteração fora do ar').toBe(false)
})

Quando('ela clica em Minha conta na barra', async ({ page }) => {
  await new BarraDoEditor(page).abrirMinhaConta()
})

Quando('ela abre Minha conta na barra', async ({ page }) => {
  await new BarraDoEditor(page).abrirMinhaConta()
})

Quando('ela abre Meus sites na barra', async ({ page }) => {
  await new BarraDoEditor(page).abrirMeusSites()
})

Quando('ela aperta Esc', async ({ page }) => {
  await page.keyboard.press('Escape')
})

Entao('o painel Minha conta aparece', async ({ page }) => {
  await expect(new BarraDoEditor(page).painelMinhaConta()).toBeVisible()
})

Entao('o painel Minha conta fecha', async ({ page }) => {
  await expect(new BarraDoEditor(page).painelMinhaConta()).toHaveCount(0)
})

Entao('o painel Meus sites aparece', async ({ page }) => {
  await expect(new BarraDoEditor(page).painelMeusSites()).toBeVisible()
})

Entao('o painel Meus sites fecha', async ({ page }) => {
  await expect(new BarraDoEditor(page).painelMeusSites()).toHaveCount(0)
})

Entao('a página não rola na horizontal', async ({ page }) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
})

// A evidência é só da barra: capturar a região evita a instabilidade do Chromium ao rasterizar a página inteira sob carga.
Entao('a evidência da barra no celular é registrada', async ({ page }) => {
  await new BarraDoEditor(page).barra().screenshot({ path: `${PASTA_DE_EVIDENCIAS}/barra-celular.png`, animations: 'disabled' })
})
