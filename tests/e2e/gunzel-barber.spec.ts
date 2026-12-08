import { expect, test } from '@playwright/test'
import { criarSite } from '../../frontend/compartilhado/modelo-site'

test('Gunzel: modelo e previa responsiva', async ({page}) => {
  const siteEmBranco = criarSite('branco')
  await page.setViewportSize({width:1440,height:900})
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, rota => rota.fulfill({json:{endereco:'gunzel-teste',publicado:false,emExemplos:false,revisao:1,conteudo:{website:siteEmBranco,profile:{name:''}}}}))
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await page.getByRole('region',{name:'Modelos completos'}).getByRole('button',{name:'Gunzel Barber',exact:true}).click()
  const raiz=page.locator('.site-renderer--edicao')
  const cards=raiz.locator('.site-catalogo article')
  await expect(cards).toHaveCount(23)
  await expect(raiz.locator('.site-equipe li')).toHaveCount(3)
  await page.screenshot({path:'test-results/gunzel-editor.png'})
  await page.getByRole('button',{name:'Ver prévia da publicação'}).click()
  const site=page.locator('.site-renderer')
  await expect(site.locator('.site-catalogo article')).toHaveCount(23)
  await expect(site.locator('.site-equipe li')).toHaveCount(3)
  await expect(site.locator('a[href="https://sites.appbarber.com.br/gunzelbarber-r7r5"]').first()).toBeVisible()
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:900})
    await expect.poll(()=>site.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2)
    await page.screenshot({path:'test-results/gunzel-'+width+'.png'})
  }
})
