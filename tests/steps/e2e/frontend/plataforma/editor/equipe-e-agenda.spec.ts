import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { criarComponente, criarSite } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'
import { criarSiteGunzelBarber } from '../../../../../../frontend/sites-gerados/modelos/modelo-gunzel-barber'
import { ITENS_PADRAO_DO_PROTOTIPO } from '../../../../../../frontend/sites-gerados/componentes/incorporar/configuracao-do-prototipo'

// Equipe e agenda são a mesma lista de pessoas: trocar nome e foto no editor vale na agenda do site e no Desempenho.
// Evidências em test-results/equipe-e-agenda/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(150_000)

// Foto não pessoal de fixture (a mídia pessoal dos clientes vive no banco, não no repositório).
const PASTA = 'frontend/sites-gerados/demonstracoes/prumo-qa/midia/'
const FOTO = { name: 'equipe.png', mimeType: 'image/png', buffer: readFileSync(`${PASTA}prumo.png`) }
// PNG 1x1 vermelho: foto mínima já embutida, para o Desempenho (protótipo isolado, sem rede).
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

async function abrirEditor(page: Page) {
  await page.goto('/')
  const email = `equipe.${Date.now()}@teste.local`
  const chamar = (caminho: string, corpo: unknown) => page.evaluate(async ({ caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    return resposta.json()
  }, { caminho, corpo })
  await chamar('/auth/register', { nome: 'Dona da Equipe', email, password: 'senha-segura-123' })
  const conta = await chamar('/auth/register/verify', { email, codigo: '123456' })
  return { token: conta.accessToken as string }
}

async function gravarSite(page: Page, token: string, criar: () => unknown, publicado = false) {
  const headers = { Authorization: `Bearer ${token}` }
  const atual = await (await page.request.get('/api/v1/me/sites/rascunho', { headers })).json()
  const resposta = await page.request.put(`/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, {
    headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website: criar() }, publicado },
  })
  expect(resposta.status(), await resposta.text()).toBe(200)
  await page.evaluate(({ token, endereco }) => { sessionStorage.setItem('portfolio_access_token', token); sessionStorage.setItem('prumo_site_atual', endereco) }, { token, endereco: atual.endereco as string })
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  return { headers, endereco: atual.endereco as string }
}

test('editar nome e foto de uma pessoa da equipe muda a agenda do mesmo site e fica gravado com id estável', async ({ page }) => {
  const { token } = await abrirEditor(page)
  const { headers, endereco } = await gravarSite(page, token, () => criarSiteGunzelBarber())

  // Clica numa pessoa da equipe na prévia: abre o painel com foto, nome, função e link de cada pessoa.
  const pessoa = page.locator('.site-editor__previa .site-equipe li[data-profissional]').first()
  await pessoa.scrollIntoViewIfNeeded()
  await pessoa.getByText('Barbeiro', { exact: true }).click()
  const painel = page.locator('.equipe-painel')
  await expect(painel).toBeVisible({ timeout: 15_000 })
  const primeira = painel.locator('.equipe-painel__pessoa').first()
  const idAntes = await pessoa.getAttribute('data-profissional')
  await primeira.getByLabel('Nome').fill('Gustavo Gunzel')
  const [seletor] = await Promise.all([page.waitForEvent('filechooser'), primeira.getByRole('button', { name: /foto de/ }).click()])
  await seletor.setFiles(FOTO)
  await expect(primeira.locator('img')).toHaveAttribute('src', /\/api\/v1\/midias\/[0-9a-f-]{36}/, { timeout: 30_000 })
  await page.screenshot({ path: 'test-results/equipe-e-agenda/painel-da-equipe.png' })

  // A prévia da equipe já mostra o nome e a foto novos.
  await expect(page.locator('.site-editor__previa .site-equipe li[data-profissional]').first()).toContainText('Gustavo Gunzel', { timeout: 15_000 })
  await expect(page.locator('.site-editor__previa .site-equipe li[data-profissional] img').first()).toHaveAttribute('src', /\/api\/v1\/midias\//)

  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  // Gravado: equipe e profissionais da agenda trazem o mesmo id e o nome novo.
  await expect.poll(async () => {
    const rascunho = await (await page.request.get(`/api/v1/me/sites/rascunho?endereco=${endereco}`, { headers })).json()
    const achar = (lista: Array<Record<string, unknown>>, ok: (c: Record<string, unknown>) => boolean): Record<string, unknown> | undefined => {
      for (const c of lista) { if (ok(c)) return c; const f = achar((c.filhos as Array<Record<string, unknown>>) ?? [], ok); if (f) return f }
    }
    const componentes = rascunho.conteudo.website.paginas.flatMap((p: { secoes: Array<{ componentes: Array<Record<string, unknown>> }> }) => p.secoes.flatMap((s) => s.componentes))
    const equipe = achar(componentes, (c) => c.tipo === 'equipe') as { itens: string[] }
    const ag = achar(componentes, (c) => !!c.agendamento) as { agendamento: { profissionais: Array<{ id: string; nome: string }> } }
    const profissional = ag.agendamento.profissionais[0]
    return `${profissional.nome}|${profissional.id === idAntes}|${equipe.itens[0].startsWith('Gustavo Gunzel')}|${/\/api\/v1\/midias\//.test(equipe.itens[0])}`
  }, { timeout: 20_000 }).toBe('Gustavo Gunzel|true|true|true')
})

test('no Desempenho a aba Profissionais mostra o nome e a foto que a pessoa recebeu no editor', async ({ page }) => {
  const { token } = await abrirEditor(page)
  await gravarSite(page, token, () => {
    const site = criarSite('branco', '', 'Barbearia de teste')
    const itens = ITENS_PADRAO_DO_PROTOTIPO.map((linha) => (linha.startsWith('profissional | Gustavo') ? `profissional | Gustavo Gunzel | Mestre | | ${PNG} | gustavo` : linha))
    site.paginas[0].secoes = [{ id: 's1', titulo: 'Gestão', visivel: true, componentes: [{ ...criarComponente('incorporar'), exemplo: false, itens }] }]
    return site
  }, true)
  await page.getByRole('button', { name: /^Meus sites/ }).click()
  await page.getByRole('button', { name: 'Desempenho', exact: true }).click()
  const painel = page.getByRole('region', { name: 'Desempenho do site' })
  const gestao = painel.getByRole('navigation', { name: 'Gestão do negócio' })
  await gestao.getByRole('button', { name: 'Profissionais', exact: true }).click()
  const quadro = painel.frameLocator('iframe[title="Profissionais"]')
  await expect(quadro.locator('body')).toContainText('Gustavo Gunzel', { timeout: 30_000 })
  await expect(quadro.locator('body')).toContainText('Jonathan')
  await expect(quadro.locator('img[src^="data:image/png"]').first()).toBeAttached()
  await page.screenshot({ path: 'test-results/equipe-e-agenda/desempenho-profissionais.png' })
  await gestao.getByRole('button', { name: 'Agenda', exact: true }).click()
  await expect(painel.frameLocator('iframe[title="Agenda"]').locator('body')).toContainText('Gustavo Gunzel', { timeout: 30_000 })
})
