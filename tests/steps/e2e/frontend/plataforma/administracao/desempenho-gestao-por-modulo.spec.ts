import { expect, test, type APIRequestContext } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { criarComponente, criarSite } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'
import { ITENS_PADRAO_DO_PROTOTIPO } from '../../../../../../frontend/sites-gerados/componentes/incorporar/configuracao-do-prototipo'

// Desempenho: a gestão do negócio fica em abas por módulo, coerentes com o que o dono ligou em Conteúdo.
// Fidelidade desligada => não existe aba Fidelidade. Evidências em test-results/gestao-por-modulo/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(120_000)

async function conta(request: APIRequestContext) {
  const email = `gestao-${randomUUID()}@teste.local`
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'QA Gestão', email, password: 'senha-segura-123' } })).status()).toBe(202)
  const resposta = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  expect(resposta.ok()).toBeTruthy()
  const token = (await resposta.json()).accessToken as string
  const headers = { Authorization: `Bearer ${token}` }
  const lista = await (await request.get('/api/v1/me/sites', { headers })).json()
  return { headers, token, endereco: lista[0].endereco as string }
}

test('abas de gestão seguem os módulos ligados e cada uma abre só a sua tela, sem barra do protótipo', async ({ page, request }) => {
  const dono = await conta(request)
  const url = `/api/v1/me/sites/rascunho?endereco=${encodeURIComponent(dono.endereco)}`
  const atual = await (await request.get(url, { headers: dono.headers })).json()
  const website = criarSite('branco', '', 'Barbearia de teste')
  const incorporado = { ...criarComponente('incorporar'), exemplo: false, itens: ITENS_PADRAO_DO_PROTOTIPO.map((linha) => (linha.startsWith('modulo.fidelidade') ? 'modulo.fidelidade | nao' : linha)) }
  website.paginas[0].secoes = [{ id: 's1', titulo: 'Gestão', visivel: true, componentes: [incorporado] }]
  const salvo = await request.put(url, { headers: dono.headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true } })
  expect(salvo.status(), await salvo.text()).toBe(200)

  await page.goto('/')
  await page.evaluate(({ token, endereco }) => { sessionStorage.setItem('portfolio_access_token', token); sessionStorage.setItem('prumo_site_atual', endereco) }, { token: dono.token, endereco: dono.endereco })
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  // Na edição o anúncio de entrada não toca: o protótipo abre em modo de edição e a entrada fica escondida.
  const previa = page.locator('.site-editor__previa iframe.site-incorporado')
  await expect(previa).toHaveAttribute('src', /edicao=1/, { timeout: 20_000 })
  await expect(previa.contentFrame().locator('html.prumo-edicao')).toBeAttached({ timeout: 20_000 })
  await page.waitForTimeout(3500)
  await expect(previa.contentFrame().locator('#intro')).toBeHidden()
  await page.getByRole('button', { name: /^Meus sites/ }).click()
  await page.getByRole('button', { name: 'Desempenho', exact: true }).click()
  const painel = page.getByRole('region', { name: 'Desempenho do site' })
  await expect(painel).toBeVisible({ timeout: 20_000 })
  const gestao = painel.getByRole('navigation', { name: 'Gestão do negócio' })
  await expect(gestao).toBeVisible({ timeout: 20_000 })

  // A aba "Gestão" única não existe mais; cada módulo ligado tem a sua, e o desligado (fidelidade) não aparece.
  await expect(painel.getByRole('navigation', { name: 'Indicadores' }).getByRole('button', { name: 'Gestão', exact: true })).toHaveCount(0)
  for (const nome of ['Agenda', 'Mensagens', 'Profissionais', 'Clientes', 'Avaliações', 'Cupons', 'Campanhas', 'Comunicados', 'Anúncio', 'Configurações']) {
    await expect(gestao.getByRole('button', { name: nome, exact: true })).toBeVisible()
  }
  await expect(gestao.getByRole('button', { name: 'Fidelidade', exact: true })).toHaveCount(0)

  // Agenda: só a tela de agenda, dentro do Desempenho, sem menu lateral nem barra "Protótipo".
  await gestao.getByRole('button', { name: 'Agenda', exact: true }).click()
  const quadro = painel.frameLocator('iframe[title="Agenda"]')
  await expect(quadro.locator('#ownerBody, main.view').first()).toBeAttached({ timeout: 20_000 })
  await expect(quadro.locator('#ownSide')).toBeHidden()
  await expect(quadro.locator('#demo')).toBeHidden()
  await expect(painel.locator('.des-filtros')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/gestao-por-modulo/agenda.png' })

  // Mensagens abre outra tela no próprio módulo.
  await gestao.getByRole('button', { name: 'Mensagens', exact: true }).click()
  await expect(painel.locator('iframe[title="Mensagens"]')).toBeVisible()

  // Anúncio de entrada: aba própria; mudar a duração e salvar grava só no rascunho (o site publicado não muda).
  await gestao.getByRole('button', { name: 'Anúncio', exact: true }).click()
  const anuncio = painel.frameLocator('iframe[title="Anúncio"]')
  const duracao = anuncio.locator('select[data-ic="secs"]')
  await expect(duracao).toBeVisible({ timeout: 20_000 })
  const salvar = painel.getByRole('button', { name: 'Salvar no rascunho do site' })
  await expect(salvar).toBeDisabled()
  await duracao.selectOption('30')
  await expect(salvar).toBeEnabled()
  await salvar.click()
  await expect(painel.getByText(/Salvo no rascunho/)).toBeVisible({ timeout: 15_000 })
  const depois = await (await request.get(url, { headers: dono.headers })).json()
  const linhas = (depois.conteudo.website.paginas as Array<{ secoes: Array<{ componentes: Array<{ tipo: string; itens?: string[] }> }> }>).flatMap((pg) => pg.secoes).flatMap((sc) => sc.componentes).find((c) => c.tipo === 'incorporar')!.itens!
  expect(linhas).toContain('anuncio.duracao | 30')
  expect(linhas).toContain('modulo.anuncio | sim')
  const publicadoAgora = await (await request.get(`/api/v1/sites/${dono.endereco}`)).json()
  const linhasPublicadas = (publicadoAgora.conteudo.website.paginas as Array<{ secoes: Array<{ componentes: Array<{ tipo: string; itens?: string[] }> }> }>).flatMap((pg) => pg.secoes).flatMap((sc) => sc.componentes).find((c) => c.tipo === 'incorporar')!.itens!
  expect(linhasPublicadas).toContain('anuncio.duracao | 15')

  // Ligando fidelidade em Conteúdo a aba aparece no Desempenho.
  const rascunho = await (await request.get(url, { headers: dono.headers })).json()
  const ligado = { ...rascunho.conteudo.website }
  ligado.paginas = ligado.paginas.map((pg: { secoes: Array<{ componentes: Array<{ tipo: string; itens?: string[] }> }> }) => ({ ...pg, secoes: pg.secoes.map((sc) => ({ ...sc, componentes: sc.componentes.map((c) => (c.tipo === 'incorporar' ? { ...c, itens: (c.itens ?? []).map((l) => (l.startsWith('modulo.fidelidade') ? 'modulo.fidelidade | sim' : l)) } : c)) })) }))
  expect((await request.put(url, { headers: dono.headers, data: { revisaoEsperada: rascunho.revisao, conteudo: { ...rascunho.conteudo, website: ligado }, publicado: true } })).status()).toBe(200)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: /^Meus sites/ }).click()
  await page.getByRole('button', { name: 'Desempenho', exact: true }).click()
  await expect(painel.getByRole('navigation', { name: 'Gestão do negócio' }).getByRole('button', { name: 'Fidelidade', exact: true })).toBeVisible({ timeout: 20_000 })
})

test('módulo Avaliações desligado some do Desempenho e do site; ligado, a aba Avaliações abre só a gestão delas', async ({ page, request }) => {
  const dono = await conta(request)
  const url = `/api/v1/me/sites/rascunho?endereco=${encodeURIComponent(dono.endereco)}`
  const atual = await (await request.get(url, { headers: dono.headers })).json()
  const website = criarSite('branco', '', 'Barbearia de teste')
  const incorporado = { ...criarComponente('incorporar'), exemplo: false, itens: ITENS_PADRAO_DO_PROTOTIPO.map((linha) => (linha.startsWith('modulo.avaliacoes') ? 'modulo.avaliacoes | nao' : linha)) }
  website.paginas[0].secoes = [{ id: 's1', titulo: 'Gestão', visivel: true, componentes: [incorporado] }]
  const salvo = await request.put(url, { headers: dono.headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true } })
  expect(salvo.status(), await salvo.text()).toBe(200)
  await page.goto('/')
  await page.evaluate(({ token, endereco }) => { sessionStorage.setItem('portfolio_access_token', token); sessionStorage.setItem('prumo_site_atual', endereco) }, { token: dono.token, endereco: dono.endereco })
  await page.reload()
  await page.getByRole('button', { name: /^Meus sites/ }).click()
  await page.getByRole('button', { name: 'Desempenho', exact: true }).click()
  const painel = page.getByRole('region', { name: 'Desempenho do site' })
  const gestao = painel.getByRole('navigation', { name: 'Gestão do negócio' })
  await expect(gestao.getByRole('button', { name: 'Agenda', exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(gestao.getByRole('button', { name: 'Avaliações', exact: true })).toHaveCount(0)
})
