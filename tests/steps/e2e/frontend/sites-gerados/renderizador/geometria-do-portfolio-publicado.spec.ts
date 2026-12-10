import { expect, test, type Page } from '@playwright/test'
import { aplicarModeloNoEditor } from '../../plataforma/editor/modelo-no-editor'
import { criarSitePortfolioProfissional } from '../../../../../../frontend/sites-gerados/modelos/modelo-portfolio-profissional'

// Geometria do portfólio publicado: o acabamento "Abertura de portfólio" precisa chegar às medidas do
// protótipo aprovado por um caminho que qualquer conta tem (modelo + painéis), mesmo com "Largura do site =
// tela cheia", que traz as próprias regras de altura das seções. Se a cascata perder, as seções voltam a
// ter 8vw de altura interna, a base tipográfica vira 17px e o filete dos links de contato desaparece.
test.setTimeout(180_000)

async function criarContaEAplicarModelo(page: Page) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Geometria do Portfólio')
  await page.getByLabel('E-mail').fill(`geometria-${Date.now()}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await aplicarModeloNoEditor(page, criarSitePortfolioProfissional())
  const previa = page.locator('.site-editor__moldura .site-renderer')
  await expect(previa).toHaveAttribute('data-estrutura', 'portfolio-profissional')
  await expect(previa.locator("[data-apresentacao='abertura-de-portfolio']")).toHaveCount(1)
}

async function publicar(page: Page) {
  await page.getByRole('button', { name: 'Publicar' }).click()
  await expect(page.getByText('Alterações salvas e publicadas.')).toBeVisible({ timeout: 30_000 })
  const token = await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))
  const corpo = await page.evaluate(async (acesso) => {
    const resposta = await fetch('/api/v1/me/sites/rascunho', { headers: { authorization: `Bearer ${acesso}` } })
    return resposta.json()
  }, token)
  const endereco = (corpo as { endereco: string }).endereco
  expect(endereco).toBeTruthy()
  return endereco
}

// O site publicado abre dentro do quadro do navegador; as medidas vêm de dentro dele.
async function medirNoSitePublico(page: Page, endereco: string, largura: number, altura: number) {
  await page.setViewportSize({ width: largura, height: altura })
  await page.goto(`/p/${endereco}`)
  const quadro = page.frameLocator('iframe.prototype-frame')
  const raiz = quadro.locator('.site-renderer[data-estrutura="portfolio-profissional"]')
  await expect(raiz).toBeVisible({ timeout: 20_000 })
  return raiz.evaluate((site) => {
    const secoes = [...site.querySelectorAll<HTMLElement>('.site-renderer__secao')]
    const abertura = site.querySelector<HTMLElement>("[data-apresentacao='abertura-de-portfolio']")
    const segunda = secoes.find((s) => s !== abertura)
    const grade = abertura?.querySelector<HTMLElement>(':scope > .site-renderer__componentes')
    const meta = abertura?.querySelector<HTMLElement>('.site-componente--container')
    const estilo = (el: Element | null | undefined) => getComputedStyle(el as Element)
    const caixa = (el: Element | null | undefined) => {
      const r = (el as HTMLElement).getBoundingClientRect()
      return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }
    }
    return {
      fonte: estilo(site).fontSize,
      topo: caixa(site.querySelector('.site-renderer__topo')),
      abertura: abertura ? { ...caixa(abertura), paddingTop: estilo(abertura).paddingTop, paddingBottom: estilo(abertura).paddingBottom, display: estilo(abertura).display } : null,
      grade: grade ? { colunas: estilo(grade).gridTemplateColumns, gap: estilo(grade).columnGap } : null,
      meta: meta ? { paddingTop: estilo(meta).paddingTop, borda: estilo(meta).borderTopWidth, estilo: estilo(meta).borderTopStyle } : null,
      segunda: segunda ? { paddingTop: estilo(segunda).paddingTop, paddingBottom: estilo(segunda).paddingBottom, paddingInline: estilo(segunda).paddingInlineStart } : null,
      rotina: (() => {
        // As quatro colunas "No meu dia a dia" precisam ficar lado a lado, não virar uma lista.
        const agrupador = site.querySelector<HTMLElement>(".site-renderer__secao:not([data-apresentacao]) .site-componente--container > .site-filhos")
        if (!agrupador) return null
        const caixas = [...agrupador.children].map((filho) => {
          const r = (filho as HTMLElement).getBoundingClientRect()
          return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width) }
        })
        return { quantidade: caixas.length, mesmaLinha: caixas.every((c) => c.y === caixas[0].y), largurasDiferentes: new Set(caixas.map((c) => c.x)).size === caixas.length }
      })(),
      sobraHorizontal: site.scrollWidth - site.clientWidth,
      copyCentrada: (() => {
        if (!abertura || !grade) return null
        const secao = abertura.getBoundingClientRect()
        const corpo = grade.getBoundingClientRect()
        return Math.round(Math.abs((corpo.top - secao.top) - (secao.bottom - corpo.bottom)))
      })(),
    }
  })
}

test('no computador a abertura, o filete dos links e o ritmo das seções batem com o protótipo', async ({ page, browser }) => {
  await criarContaEAplicarModelo(page)
  const endereco = await publicar(page)
  const visitante = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const m = await medirNoSitePublico(visitante, endereco, 1440, 900)
  await visitante.close()

  // Base tipográfica do protótipo (16px), não a escala fluida dos outros modelos.
  expect(m.fonte).toBe('16px')
  // Abertura: 94px acima e 86px abaixo do conteúdo, preenchendo a tela abaixo do cabeçalho de 74px.
  expect(m.abertura).not.toBeNull()
  expect(m.abertura!.paddingTop).toBe('94px')
  expect(m.abertura!.paddingBottom).toBe('86px')
  expect(m.abertura!.display).toBe('flex')
  expect(m.abertura!.height).toBeGreaterThanOrEqual(815)
  expect(m.abertura!.height).toBeLessThanOrEqual(835)
  expect(m.topo.height).toBe(74)
  // Texto centrado no espaço que sobra: a diferença entre o vão de cima e o de baixo fica em poucos pixels.
  expect(m.copyCentrada).not.toBeNull()
  expect(m.copyCentrada!).toBeLessThanOrEqual(12)
  // Duas colunas na proporção do protótipo (0,94 / 1,06) com 42px entre elas.
  const colunas = m.grade!.colunas.split(' ').map((v) => Math.round(parseFloat(v)))
  expect(colunas).toHaveLength(2)
  expect(colunas[1]).toBeGreaterThan(colunas[0])
  expect(Math.abs(colunas[0] / colunas[1] - 0.94 / 1.06)).toBeLessThan(0.02)
  expect(m.grade!.gap).toBe('42px')
  // Filete e respiro acima dos links de contato.
  expect(m.meta!.paddingTop).toBe('17px')
  expect(m.meta!.borda).toBe('1px')
  expect(m.meta!.estilo).toBe('solid')
  // Ritmo das demais seções: 76px / 76px (medido no protótipo aprovado), com a largura lateral de "tela cheia".
  expect(m.segunda!.paddingTop).toBe('76px')
  expect(m.segunda!.paddingBottom).toBe('76px')
  expect(parseFloat(m.segunda!.paddingInline)).toBeGreaterThan(90)
  // "No meu dia a dia": quatro colunas lado a lado (as variantes de abertura não podem empilhá-las).
  expect(m.rotina).not.toBeNull()
  expect(m.rotina!.quantidade).toBe(4)
  expect(m.rotina!.mesmaLinha).toBe(true)
  expect(m.rotina!.largurasDiferentes).toBe(true)
  expect(m.sobraHorizontal).toBeLessThanOrEqual(1)
})

test('no celular a abertura deixa de ocupar a tela inteira e o site não vaza para o lado', async ({ page, browser }) => {
  await criarContaEAplicarModelo(page)
  const endereco = await publicar(page)
  const visitante = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const m = await medirNoSitePublico(visitante, endereco, 390, 844)
  await visitante.close()

  expect(m.abertura!.paddingTop).toBe('64px')
  expect(m.abertura!.paddingBottom).toBe('60px')
  expect(m.abertura!.height).toBeLessThan(844)
  expect(m.sobraHorizontal).toBeLessThanOrEqual(1)
})
