import { expect, test, type Page } from '@playwright/test'
import { criarSiteG3Institucional } from '../../../../../../frontend/sites-gerados/modelos/modelo-g3-institucional.ts'

// Largura da página (tela cheia) e rolagem (para baixo ou para o lado): escolhidas pela pessoa em Aparência > Layout.

async function abrirSitePublico(page: Page, ajustar?: (site: ReturnType<typeof criarSiteG3Institucional>) => void) {
  const site = criarSiteG3Institucional()
  ajustar?.(site)
  await page.route('**/api/v1/sites/**', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ endereco: 'g3', publicado: true, emExemplos: true, revisao: 1, conteudo: { website: site, profile: { name: '' } } }) }))
  await page.goto('/site-generico.html?portfolio=g3')
  await expect(page.locator('.site-renderer')).toBeVisible()
}

test('tela cheia: fundos e cabeçalho vão até as bordas e o conteúdo respeita a largura escolhida', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await abrirSitePublico(page)
  const caixas = await page.evaluate(() => {
    const largura = (seletor: string) => document.querySelector(seletor)!.getBoundingClientRect()
    const textoDaEmpresa = document.querySelector('#g3-empresa .site-componente--titulo')!.getBoundingClientRect()
    return {
      pagina: document.documentElement.clientWidth,
      secao: largura('#g3-empresa').width,
      abertura: largura('#g3-abertura').height,
      conteudoEsq: textoDaEmpresa.left,
      conteudoDir: textoDaEmpresa.right,
    }
  })
  expect(caixas.secao, 'o fundo da seção ocupa a largura da tela').toBeGreaterThanOrEqual(caixas.pagina - 1)
  expect(caixas.abertura, 'a abertura ocupa a altura da tela').toBeGreaterThanOrEqual(1070)
  // A barra de rolagem clássica do Windows não integra a largura útil do layout.
  const margem = (caixas.pagina - 1720) / 2
  expect(caixas.conteudoEsq).toBeGreaterThanOrEqual(margem - 1)
  expect(caixas.conteudoDir).toBeLessThanOrEqual(caixas.pagina - margem + 1)
})

test('"Contida" mantém o site numa coluna, como antes', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await abrirSitePublico(page, (site) => { site.aparencia.larguraDaPagina = 'contida' })
  const largura = await page.evaluate(() => document.querySelector('#g3-empresa')!.getBoundingClientRect().width)
  expect(largura).toBeLessThan(1760)
})

test('rolagem para o lado: roda do mouse, setas do teclado e pontos passam de uma seção para outra', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirSitePublico(page, (site) => { site.aparencia.direcaoDeRolagem = 'horizontal' })
  const faixa = page.locator('.site-renderer__pagina')
  const posicao = () => faixa.evaluate((elemento) => ({ esquerda: Math.round(elemento.scrollLeft), largura: elemento.clientWidth, topo: elemento.scrollTop }))
  expect((await posicao()).esquerda).toBe(0)

  await page.mouse.move(700, 450)
  await page.mouse.wheel(0, 300)
  await expect.poll(async () => (await posicao()).esquerda).toBe(1440)
  await expect(page.getByRole('button', { name: /Ir para Empresa/ })).toHaveAttribute('aria-current', 'true')

  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await posicao()).esquerda).toBe(2880)
  await page.keyboard.press('ArrowLeft')
  await expect.poll(async () => (await posicao()).esquerda).toBe(1440)

  await page.getByRole('button', { name: /Ir para G3 \/ Engenharia de software/ }).click()
  await expect.poll(async () => (await posicao()).esquerda).toBe(0)
  // Só desloca para o lado: a página nunca "escorrega" na vertical.
  expect((await posicao()).topo).toBe(0)

  // O menu do cabeçalho também leva à seção (a abertura e o fechamento não aparecem nele).
  await expect(page.locator('.site-renderer__topo nav a')).toHaveText(['Empresa', 'Produtos', 'Tecnologia', 'Conheça a G3 ↗'])
  await page.locator('.site-renderer__topo nav').getByRole('link', { name: 'Tecnologia' }).click()
  await expect.poll(async () => (await posicao()).esquerda).toBe(4320)
})

test('sem linhas: o cabeçalho e os cartões ficam sem bordas visíveis', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirSitePublico(page)
  const bordas = () => page.evaluate(() => {
    const cor = (seletor: string) => getComputedStyle(document.querySelector(seletor)!).borderTopColor
    return [cor('.site-renderer__topo'), cor('#g3-produtos .site-componente--produto')]
  })
  for (const corDaBorda of await bordas()) expect(corDaBorda).toBe('rgba(0, 0, 0, 0)')
})

test('no editor, a pessoa escolhe largura, rolagem e linhas em Aparência > Layout', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const site = criarSiteG3Institucional()
  site.aparencia.larguraDaPagina = 'contida'
  site.aparencia.contornos = 'padrao'
  const portfolio = { endereco: 'g3', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: site, profile: { name: '' } } }
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(portfolio) }))
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  const editor = page.locator('.site-editor')
  await expect(editor).toBeVisible()
  await editor.getByRole('button', { name: /Aparência/ }).click()
  await editor.getByRole('button', { name: 'Site inteiro' }).click()
  await expect(editor.getByRole('heading',{name:'Layout',exact:true})).toBeVisible()

  await editor.locator('fieldset').filter({has:page.getByText('Largura da página',{exact:true})}).getByRole('button', { name: 'Tela cheia' }).click()
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-largura', 'total')
  await editor.locator('fieldset').filter({has:page.getByText('Linhas e bordas',{exact:true})}).getByRole('button', { name: 'Sem linhas' }).click()
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-contornos', 'nenhum')
  await editor.locator('fieldset').filter({has:page.getByText('Rolagem da página',{exact:true})}).getByRole('button', { name: 'Para o lado' }).click()
  await expect(page.locator('.site-renderer')).toHaveAttribute('data-rolagem', 'horizontal')
  await expect(page.locator('.site-renderer__pontos button')).toHaveCount(5)
  await editor.locator('fieldset').filter({has:page.getByText('Rolagem da página',{exact:true})}).getByRole('button', { name: 'Para baixo' }).click()
  await expect(page.locator('.site-renderer')).not.toHaveAttribute('data-rolagem', 'horizontal')

  // Por seção: altura, alinhamento, disposição e presença no menu.
  await editor.getByRole('button', { name: 'Seção', exact: true }).click()
  await expect(editor.getByRole('heading',{name:'Layout da seção',exact:true})).toBeVisible()
  await editor.locator('fieldset').filter({has:page.getByText('Altura da seção',{exact:true})}).getByRole('button', { name: 'Tela cheia' }).click()
  await expect(page.locator('.site-renderer__secao[data-altura="tela"]').first()).toBeVisible()
  await expect(editor.getByLabel('Mostrar no menu do cabeçalho')).toBeVisible()
})

test('fluido imersivo acompanha rolagem e nao captura cliques', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirSitePublico(page, site => {
    site.aparencia.tipoDeFundo = 'fluido'
    site.aparencia.corDoPadrao = '#720d36'
    site.aparencia.escalaDoFundo = 100
    site.aparencia.movimento = 'suave'
    site.aparencia.direcaoDeRolagem = 'vertical'
  })
  const canvas = page.locator('.site-fluido-imersivo canvas').first()
  await expect(canvas).toBeVisible()
  await expect(canvas).toHaveCSS('pointer-events', 'none')
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => {
    const pixels = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data
    let total = 0
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 100) total++
    return total
  })).toBeGreaterThan(1000)
  const altura = await canvas.evaluate(el => el.getBoundingClientRect().height)
  expect(altura).toBeLessThanOrEqual(801)
  await page.evaluate(() => window.scrollTo(0, 600))
  await expect.poll(() => canvas.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(-1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(100)
  const quadro = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL())
  await page.waitForTimeout(150)
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL())).toBe(quadro)
})

test('fundo comum nao cria o canvas do fluido', async ({ page }) => {
  await abrirSitePublico(page, site => { site.aparencia.tipoDeFundo = 'solido' })
  await expect(page.locator('.site-fluido-imersivo')).toHaveCount(0)
})
