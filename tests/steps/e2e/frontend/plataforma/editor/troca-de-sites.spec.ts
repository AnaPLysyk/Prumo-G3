import { expect, test, type Page } from '@playwright/test'

// A troca de projeto deve preservar as preferências de cada site, sem herdar as do anterior.
// O painel e a barra da conta continuam estáveis durante a transição.
// A medição é quadro a quadro durante a troca. Evidências em test-results/troca-de-sites/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(90_000)

async function api(page: Page, token: string | null, metodo: string, caminho: string, corpo?: unknown) {
  return page.evaluate(async ({ token, metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    return { status: resposta.status, json: await resposta.json().catch(() => null) as any }
  }, { token, metodo, caminho, corpo })
}

test('trocar entre dois sites mantém preferências independentes e não faz o painel oscilar', async ({ page }) => {
  await page.goto('/')
  const email = `troca.${Date.now()}@teste.local`
  await api(page, null, 'POST', '/auth/register', { nome: 'Dona da Troca', email, password: 'senha-segura-123' })
  const conta = await api(page, null, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  const token = conta.json.accessToken as string
  // Dois sites com conteúdo: o principal (já existe) e um segundo.
  await api(page, token, 'POST', '/me/sites')
  // Reconsulta pela API: o POST criou um site novo na conta, com endereço próprio e ainda como rascunho.
  // Sem esta leitura, o código 201 do POST só diria que o servidor aceitou o pedido.
  const sitesDaConta = await api(page, token, 'GET', '/me/sites')
  expect(sitesDaConta.status).toBe(200)
  expect(sitesDaConta.json.length, 'a conta passou a ter dois sites').toBe(2)
  expect(new Set(sitesDaConta.json.map((s: { endereco: string }) => s.endereco)).size, 'cada site tem o seu endereço').toBe(2)
  expect(sitesDaConta.json.every((s: { publicado: boolean }) => s.publicado === false), 'a troca é testada em rascunhos').toBe(true)
  await page.evaluate((valor) => sessionStorage.setItem('portfolio_access_token', valor), token)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })

  // Escolhe Aparência e celular para o primeiro projeto.
  await page.getByRole('button', { name: /Aparência/ }).click()
  await page.getByRole('button', { name: 'Celular' }).click()
  await expect(page.getByRole('button', { name: 'Celular' })).toHaveAttribute('aria-pressed', 'true')

  // Mede, a cada quadro, se o painel lateral some, muda de largura ou se a barra da conta se mexe.
  await page.evaluate(() => {
    const registro = { quadros: 0, semPainel: 0, larguras: new Set<number>(), barraY: new Set<number>() }
    ;(window as any).__medicao = registro
    const medir = () => {
      registro.quadros += 1
      const lateral = document.querySelector('.site-editor__lateral')
      if (!lateral) registro.semPainel += 1
      else registro.larguras.add(Math.round(lateral.getBoundingClientRect().width))
      const barra = document.querySelector('.barra-conta')
      if (barra) registro.barraY.add(Math.round(barra.getBoundingClientRect().top))
      ;(window as any).__rodando && requestAnimationFrame(medir)
    }
    ;(window as any).__rodando = true
    requestAnimationFrame(medir)
  })

  await page.getByRole('button', { name: /Meus sites/ }).click()
  const lista = page.getByRole('region', { name: 'Meus sites' })
  await lista.locator('li:not(.barra-site-atual)').first().getByRole('button', { name: 'Editar' }).click()
  await expect(lista).toBeHidden()
  await page.waitForTimeout(600)

  const medicao = await page.evaluate(() => {
    ;(window as any).__rodando = false
    const m = (window as any).__medicao
    return { quadros: m.quadros as number, semPainel: m.semPainel as number, larguras: [...m.larguras] as number[], barraY: [...m.barraY] as number[] }
  })
  expect(medicao.quadros).toBeGreaterThan(10)
  expect(medicao.semPainel, 'o painel lateral nunca some durante a troca').toBe(0)
  expect(medicao.larguras.length, 'o painel lateral não muda de largura').toBe(1)
  expect(medicao.barraY.length, 'a barra da conta não se mexe').toBe(1)

  // O segundo projeto inicia com suas próprias preferências padrão.
  await expect(page.getByRole('button', { name: 'Computador' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('searchbox', { name: 'Buscar ou criar no editor' })).toBeVisible()
  // Ao voltar ao primeiro, as preferências anteriores devem ser restauradas.
  await page.getByRole('button', { name: /Meus sites/ }).click()
  await lista.locator('li:not(.barra-site-atual)').first().getByRole('button', { name: 'Editar' }).click()
  await expect(lista).toBeHidden()
  await expect(page.getByRole('region', { name: 'Aparência' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Celular' })).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: 'test-results/troca-de-sites/depois-da-troca.png' })
})
