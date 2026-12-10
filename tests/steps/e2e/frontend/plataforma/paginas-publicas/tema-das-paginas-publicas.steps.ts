import { expect } from '@playwright/test'
import { Dado, Quando, Entao } from '../../../../../fixtures'
import { PaginaInstitucional } from '../../../../../pom/plataforma/paginas-publicas/PaginaInstitucional'

// Evidências em test-results/institucional/ (descartáveis, não versionadas).
const PASTA_DE_EVIDENCIAS = 'test-results/institucional'

Dado('que o tema {word} está guardado no navegador', async ({ page }, tema: string) => {
  await page.goto('/')
  await page.evaluate((valor) => localStorage.setItem('prumo-tema', valor), tema)
  await page.reload()
})

Entao('a página pública está no tema {string}', async ({ page }, tema: string) => {
  await expect(new PaginaInstitucional(page).raiz()).toHaveAttribute('data-tema', tema)
})

Quando('ela ativa o tema claro', async ({ page }) => {
  await page.getByRole('button', { name: 'Ativar tema claro' }).click()
})

Quando('ela ativa o tema escuro', async ({ page }) => {
  await page.getByRole('button', { name: 'Ativar tema escuro' }).click()
})

Quando('ela entra pelo link {string} da página pública', async ({ page }, nome: string) => {
  await new PaginaInstitucional(page).raiz().getByRole('link', { name: nome, exact: true }).click()
})

Entao('a tela inicial está no tema {string}', async ({ page }, tema: string) => {
  await expect(page.locator('.inicio')).toHaveAttribute('data-tema', tema)
})

Entao('o título, o link de início e a navegação atual aparecem', async ({ page }) => {
  const raiz = new PaginaInstitucional(page).raiz()
  await expect(raiz.locator('h1')).toBeVisible()
  await expect(raiz.getByRole('link', { name: 'Prumo G3 — início' })).toBeVisible()
  // A documentação tem dois links da página atual (o da navegação e o do rodapé de apoio); as demais, um.
  const rota = new URL(page.url()).pathname
  await expect(raiz.locator('a[aria-current=page]')).toHaveCount(1 + (rota === '/documentacao' ? 1 : 0))
})

Entao('o fundo e o raio dos botões vêm dos tokens e o conteúdo cabe na largura', async ({ page }) => {
  const medidas = await new PaginaInstitucional(page).raiz().evaluate((el) => {
    const css = getComputedStyle(el)
    const botao = el.querySelector('.institucional__controles .institucional__botao')!
    const amostra = document.createElement('span')
    amostra.style.color = 'var(--ds-fundo)'
    el.append(amostra)
    const fundo = getComputedStyle(amostra).color
    amostra.remove()
    return { fundo, cor: css.backgroundColor, raio: getComputedStyle(botao).borderRadius, tokenRaio: css.getPropertyValue('--ds-raio-botao').trim(), largura: el.clientWidth, conteudo: el.scrollWidth }
  })
  expect(medidas.cor).toBe(medidas.fundo)
  expect(medidas.raio).toBe(medidas.tokenRaio)
  expect(medidas.conteudo).toBeLessThanOrEqual(medidas.largura + 1)
})

Entao('a evidência da página pública é registrada', async ({ page }) => {
  const rota = new URL(page.url()).pathname.slice(1)
  const tema = await new PaginaInstitucional(page).raiz().getAttribute('data-tema')
  const largura = page.viewportSize()!.width
  await page.screenshot({ path: `${PASTA_DE_EVIDENCIAS}/${rota}-${tema}-${largura}.png` })
})
