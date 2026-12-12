import { expect, test } from '@playwright/test'

test('acesso local, CSP e carregamento da IA somente quando necessário', async ({ page, request }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Somente ambiente descartável local')
  test.setTimeout(90000)
  const email = 'desempenho.' + Date.now() + '@teste.local'
  const senha = 'senha-segura-123'
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'QA Desempenho', email, password: senha } })).ok()).toBeTruthy()
  const verificada = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  expect(verificada.ok()).toBeTruthy()
  // Reconsulta pela API: a conta escrita pelo cadastro existe no servidor e o token que ela devolveu a lê.
  const contaLida = await request.get('/api/v1/auth/me', { headers: { authorization: `Bearer ${(await verificada.json()).accessToken}` } })
  expect(contaLida.status()).toBe(200)
  expect(await contaLida.json()).toMatchObject({ nome: 'QA Desempenho', email, papel: 'usuario' })
  for (const caminho of ['/', '/prototipo.html', '/site-generico.html', '/documentacao', '/planos', '/termos', '/privacidade', '/p/ana', '/rota-alternativa-qa']) {
    const resposta = await request.get(caminho)
    // Um slug válido sem publicação é página neutra 404, não uma rota de plataforma.
    if(caminho === '/rota-alternativa-qa'){
      expect(resposta.status(), caminho).toBe(404)
      expect(await resposta.text(), caminho).toMatch(/noindex/i)
    }else expect(resposta.ok(), caminho).toBeTruthy()
    expect(resposta.headers()['content-security-policy']).toContain("object-src 'none'")
    expect(resposta.headers()['content-security-policy']).toContain("frame-ancestors 'self'")
    expect(resposta.headers()['content-security-policy']).toContain("script-src 'self'")
    expect(resposta.headers()['content-security-policy']).toContain("script-src-attr 'none'")
  }
  const pedidos: string[] = []
  page.on('request', r => pedidos.push(new URL(r.url()).pathname))
  const inicio = Date.now()
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible()
  const telaLogin = Date.now() - inicio
  // Um script inline colocado no DOM não pode executar na entrada React.
  await page.evaluate(() => {
    const script = document.createElement('script')
    script.textContent = "document.documentElement.dataset.qaScriptExecutou='sim'"
    document.head.appendChild(script)
  })
  expect(await page.locator('html').getAttribute('data-qa-script-executou')).toBeNull()
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  const antesLogin = Date.now()
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20000 })
  const editor = Date.now() - antesLogin
  const quadro = page.locator('iframe[title="Configurações do Assistente do site"]')
  // Aguarda além dos 2,5 s do antigo pré-carregamento.
  await page.waitForTimeout(3500)
  await expect(quadro).toHaveCount(0)
  expect(pedidos.filter(p => p === '/prototipo.html')).toHaveLength(0)
  expect(pedidos.filter(p => /\/assets\/Comercial-/.test(p))).toHaveLength(0)
  const antesIA = Date.now()
  await page.getByRole('button', { name: 'Assistente', exact: true }).click()
  await expect(quadro).toHaveCount(1)
  await expect(quadro).toHaveClass(/pronto/, { timeout: 30000 })
  const ia = Date.now() - antesIA
  console.log('MEDICAO_LOCAL_MS', JSON.stringify({ telaLogin, editor, ia }))
  await page.getByRole('button', { name: 'Conteúdo', exact: true }).click()
  await expect(quadro).toHaveCount(1)
})


test('Swagger funciona sob CSP bloqueante', async ({page})=>{
  test.skip(Boolean(process.env.BASE_URL),'Apenas ambiente local')
  const resposta=await page.goto('/docs/')
  expect(resposta?.status()).toBe(200)
  expect(resposta?.headers()['content-security-policy']).toContain("script-src 'self'")
  expect(resposta?.headers()['content-security-policy']).toContain("script-src-attr 'none'")
  await expect(page.locator('.swagger-ui .info .title')).toBeVisible({timeout:20000})
  await expect(page.locator('.swagger-ui .opblock-tag').first()).toBeVisible()
  await expect(page.locator('.swagger-ui .info .title')).toContainText('Prumo G3 | API da plataforma')
  const filtro=page.getByRole('textbox',{name:'Filter by tag or path'})
  await filtro.fill('Sites')
  await expect(page.getByRole('link',{name:'Sites',exact:true})).toBeVisible()
  await filtro.fill('/api/v1/me/sites/rascunho')
  const salvar=page.locator('.opblock-put').filter({has:page.locator('.opblock-summary-path[data-path="/api/v1/me/sites/rascunho"]')})
  await expect(salvar).toHaveCount(1)
  // O filtro re-renderiza a lista; um clique no instante da troca cai em elemento substituído e não abre nada.
  // Clica até a operação estar de fato aberta, em vez de supor que o primeiro clique valeu.
  await expect(async()=>{
    if(!((await salvar.getAttribute('class'))??'').includes('is-open')) await salvar.locator('.opblock-summary').click()
    await expect(salvar).toHaveClass(/is-open/,{timeout:1000})
  }).toPass({timeout:15000})
  await expect(salvar.getByText('Como usar esta operação',{exact:true})).toBeVisible()
  await expect(salvar.getByText('Arquivo responsável:',{exact:false}).first()).toBeVisible()
  await expect(salvar.getByText('revisaoEsperada',{exact:false}).first()).toBeVisible()
  await page.evaluate(()=>{
    const script=document.createElement('script')
    script.textContent="document.documentElement.dataset.qaSwaggerInline='executou'"
    document.head.appendChild(script)
  })
  expect(await page.locator('html').getAttribute('data-qa-swagger-inline')).toBeNull()
})
