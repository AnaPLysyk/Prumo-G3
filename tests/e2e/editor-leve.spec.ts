import { expect, test, type Page } from '@playwright/test'

// Visual leve do painel do editor (Conteúdo, Aparência): grupos viram linhas com seta, abas viram texto
// sublinhado e o rodapé tem botões menores. Evidências em test-results/editor-leve/ (escuro, claro, celular).

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(90_000)
const pasta = 'test-results/editor-leve'

async function api(page: Page, metodo: string, caminho: string, corpo?: unknown) {
  return page.evaluate(async ({ metodo, caminho, corpo }) => {
    // A sessão fica no sessionStorage. Mandá-la não altera as chamadas públicas (o cadastro), que acontecem
    // antes de existir token guardado; depois, é o que permite reler pela API o que foi escrito.
    const token = sessionStorage.getItem('portfolio_access_token')
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(corpo),
    })
    return { status: resposta.status, json: await resposta.json().catch(() => null) as Record<string, any> | null }
  }, { metodo, caminho, corpo })
}

async function abrirEditor(page: Page, tema: 'claro' | 'escuro') {
  await page.goto('/')
  const email = `leve.${Date.now()}@teste.local`
  await api(page, 'POST', '/auth/register', { nome: 'Dona do Editor Leve', email, password: 'senha-segura-123' })
  const verificada = await api(page, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  await page.evaluate(({ token, tema }) => { sessionStorage.setItem('portfolio_access_token', token); localStorage.setItem('prumo-tema', tema) }, { token: verificada.json!.accessToken as string, tema })
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  // Reconsulta pela API: a conta que este arquivo criou por POST existe no servidor com o nome escolhido, e o
  // token que o cadastro devolveu é o que abriu este editor.
  const conta = await api(page, 'GET', '/auth/me')
  expect(conta.status).toBe(200)
  expect(conta.json).toMatchObject({ nome: 'Dona do Editor Leve', email, papel: 'usuario' })
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
}

for (const tema of ['escuro', 'claro'] as const) {
  test(`painel leve em tema ${tema}: grupos sem moldura, abas em texto e sem rolagem horizontal`, async ({ page }) => {
    await abrirEditor(page, tema)
    const lateral = page.getByRole('complementary', { name: 'Área de edição' })

    // Grupo recolhível: sem borda própria e com a seta no fim da linha.
    await page.getByRole('button',{name:'Configurações do site e páginas',exact:true}).click()
    const dialogo = page.getByRole('dialog',{name:'Configurações no site'})
    await expect(dialogo).toBeVisible()
    await expect(dialogo).toHaveCSS('border-top-left-radius', '14px')
    await expect(dialogo.locator('header').first()).toHaveCSS('position', 'sticky')
    await expect(dialogo.getByRole('button',{name:'Fechar configurações'})).toHaveCSS('width','32px')
    expect(await dialogo.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    const resumo = dialogo.locator('.detalhes > summary').first()
    await expect(resumo).toBeVisible()
    expect(await resumo.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px')
    // O editor carrega CSS sob demanda. Aguardar o estilo efetivo sem aceitar seta ausente.
    await expect.poll(() => resumo.evaluate((el) => getComputedStyle(el, '::after').content)).toMatch(/▸|▾/)
    const estavaAberto = await resumo.evaluate(el => el.parentElement!.hasAttribute('open'))
    await resumo.click()
    await expect.poll(() => resumo.evaluate(el => el.parentElement!.hasAttribute('open'))).toBe(!estavaAberto)
    await expect.poll(() => resumo.evaluate(el => getComputedStyle(el, '::after').content)).toContain(estavaAberto ? '▸' : '▾')
    await resumo.click()
    await expect.poll(() => resumo.evaluate(el => el.parentElement!.hasAttribute('open'))).toBe(estavaAberto)
    await expect.poll(() => resumo.evaluate(el => getComputedStyle(el, '::after').content)).toContain(estavaAberto ? '▾' : '▸')
    // Abas: seletor segmentado, com a aba ativa em destaque.
    const abas = lateral.getByRole('navigation', { name: 'Áreas do editor' })
    await expect(abas.getByRole('button', { pressed: true })).toHaveCount(1)
    await page.screenshot({ path: `${pasta}/conteudo-${tema}.png` })

    await page.getByRole('button',{name:'Fechar configurações',exact:true}).click()
    await abas.getByRole('button', { name: /Aparência/ }).click()
    await expect(lateral.getByRole('region', { name: 'Aparência' })).toBeVisible()
    await page.screenshot({ path: `${pasta}/aparencia-${tema}.png` })

    // Rodapé: botão Publicar menor que antes (42px) e ainda clicável.
    const publicar = lateral.getByRole('button', { name: 'Publicar' })
    expect((await publicar.boundingBox())!.height).toBeLessThanOrEqual(38)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  })
}

test('no celular o painel leve cabe na tela', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await abrirEditor(page, 'escuro')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.screenshot({ path: `${pasta}/conteudo-celular.png` })
})
