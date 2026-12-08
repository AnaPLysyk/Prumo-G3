import { expect, test } from '@playwright/test'

// Dado alguém sem conta, quando abre documentação, planos, termos e privacidade, então lê sem precisar entrar.
for (const viewport of [{width:1280,height:600},{width:390,height:640}]) {
  test('links publicos e rolagem '+viewport.width,async({page})=>{
    await page.setViewportSize(viewport)
    for(const [nome,rota] of [['Como funciona','documentacao'],['Planos','planos'],['Termos','termos'],['Privacidade','privacidade']]){
      await page.goto('/')
      await page.locator('.inicio-credito').getByRole('link',{name:nome,exact:true}).click()
      await expect(page).toHaveURL(new RegExp('/'+rota+'$'))
      const pagina=page.locator('.institucional')
      await expect(pagina).toBeVisible()
      // A página cresce depois do primeiro traçado: a webfont de index.html (display=swap) reenvrolhe um
      // parágrafo e o fundo desce 23px em 390px — medido em t0→t60. Um "End" antes disso deixa um resíduo
      // que o poll de 5s nunca alcança, porque o alvo se moveu depois do scroll. Esperar o layout assentar
      // troca só o mecanismo de espera: a exigência de parar a ≤2px do fim continua idêntica.
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(null))))})
      await expect.poll(()=>pagina.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
      const temRolagem=await pagina.evaluate(el=>el.scrollHeight>el.clientHeight+1)
      if(temRolagem){
        await pagina.focus()
        await page.keyboard.press('End')
        await expect.poll(()=>pagina.evaluate(el=>Math.abs(el.scrollHeight-el.clientHeight-el.scrollTop))).toBeLessThanOrEqual(2)
      }else{
        expect(rota).toBe('planos')
      }
      await expect(pagina.locator('.institucional__rodape')).toBeInViewport()
    }
  })
}

test('documentação pública explica a ferramenta e fica acessível pelo login', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Entender como funciona' }).click()
  await expect(page).toHaveURL(/\/documentacao$/)
  await expect(page.getByRole('heading', { name: 'Entenda o Prumo' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Do cadastro ao site publicado' })).toBeVisible()
  await expect(page.getByText('Rascunho e publicação são separados')).toBeVisible()
  await expect(page.getByText(/token|JWT_SECRET|DATABASE_URL/i)).toHaveCount(0)
})

test('a página de planos mostra só planos pagos disponíveis, sem login', async ({ page, request }) => {
  const resposta = await request.get('/api/v1/planos')
  expect(resposta.status()).toBe(200)
  const planos = await resposta.json() as Array<{ valorCentavos: number; disponivel: boolean }>
  expect(planos.every((plano) => plano.disponivel && plano.valorCentavos > 0)).toBe(true)

  await page.goto('/planos')
  await expect(page.getByRole('heading', { name: 'Planos e preços' })).toBeVisible()
  await expect(page.locator('.institucional__plano')).toHaveCount(planos.length)
  await expect(page.getByRole('link', { name: 'Termos de uso' }).first()).toBeVisible()
})

test('termos e privacidade abrem sem login e ficam ligados na tela inicial', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Termos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Termos de uso' })).toBeVisible()
  await page.getByRole('link', { name: 'Política de privacidade' }).click()
  await expect(page.getByRole('heading', { name: 'Política de privacidade' })).toBeVisible()
})


test('paginas institucionais usam tokens e preservam tema entre login e navegacao', async ({page})=>{
  await page.goto('/')
  await page.evaluate(()=>localStorage.setItem('prumo-tema','escuro'))
  await page.reload()
  await page.locator('.inicio-credito').getByRole('link',{name:'Como funciona',exact:true}).click()
  const raiz=page.locator('.institucional')
  await expect(raiz).toHaveAttribute('data-tema','escuro')
  await page.getByRole('button',{name:'Ativar tema claro'}).click()
  await expect(raiz).toHaveAttribute('data-tema','claro')
  for(const tema of ['claro','escuro']){
    for(const largura of [1440,768,390]){
      await page.setViewportSize({width:largura,height:800})
      for(const rota of ['documentacao','planos','termos','privacidade']){
        await page.goto('/'+rota)
        await expect(raiz).toHaveAttribute('data-tema',tema)
        await expect(raiz.locator('h1')).toBeVisible()
        await expect(raiz.getByRole('link',{name:'Prumo G3 — início'})).toBeVisible()
        await expect(raiz.locator('a[aria-current=page]')).toHaveCount(1+(rota==='documentacao'?1:0))
        const medidas=await raiz.evaluate(el=>{
          const css=getComputedStyle(el),botao=el.querySelector('.institucional__controles .institucional__botao')!
          const amostra=document.createElement('span');amostra.style.color='var(--ds-fundo)';el.append(amostra)
          const fundo=getComputedStyle(amostra).color;amostra.remove()
          return {fundo,cor:css.backgroundColor,raio:getComputedStyle(botao).borderRadius,tokenRaio:css.getPropertyValue('--ds-raio-botao').trim(),largura:el.clientWidth,conteudo:el.scrollWidth}
        })
        expect(medidas.cor).toBe(medidas.fundo)
        expect(medidas.raio).toBe(medidas.tokenRaio)
        expect(medidas.conteudo).toBeLessThanOrEqual(medidas.largura+1)
        await page.screenshot({path:'test-results/institucional/'+rota+'-'+tema+'-'+largura+'.png'})
      }
    }
    if(tema==='claro')await page.getByRole('button',{name:'Ativar tema escuro'}).click()
  }
  await raiz.getByRole('link',{name:'Entrar',exact:true}).click()
  await expect(page.locator('.inicio')).toHaveAttribute('data-tema','escuro')
})
