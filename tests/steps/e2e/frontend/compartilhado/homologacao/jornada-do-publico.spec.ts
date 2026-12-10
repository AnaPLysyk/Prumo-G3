import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import {
  conferirAparelhoLimpoDepoisDeSair,
  conferirArquivosPublicosSemSegredo,
  conferirCabecalhosDeSeguranca,
  conferirNadaSensivelNoNavegador,
  observarRede,
} from '../../../../../utils/autenticacao/exposicao-no-navegador'

// Jornada completa de quem usa o Prumo G3 de verdade: cadastrar, sair, entrar, montar um site novo,
// publicar, conferir como visitante e apagar a conta de teste no fim.
//
// Só roda com BASE_URL (homologação) e HML_EMAIL (caixa de entrada que a pessoa responsável consegue ler):
//   BASE_URL=https://g3-api-hml.onrender.com HML_EMAIL=alguem+hml1@gmail.com \
//   HML_CODIGO_ARQUIVO=<arquivo onde o código recebido por e-mail será gravado> npx playwright test jornada-do-publico
// Em ambiente de teste local o código é sempre 123456: use HML_CODIGO=123456 no lugar do arquivo.
test.skip(!process.env.BASE_URL || !process.env.HML_EMAIL, 'Só roda com BASE_URL e HML_EMAIL apontando para o ambiente a validar.')
test.use({ viewport: { width: 1440, height: 900 } })
// O Render Free hiberna: a primeira resposta pode levar mais de 40 s, e o e-mail real depende do provedor.
test.setTimeout(900_000)

const email = process.env.HML_EMAIL ?? ''
const senha = `Hml-${randomBytes(6).toString('hex')}!`
const marcador = `Padaria Lua ${Date.now().toString(36)}`

async function esperarCodigo(): Promise<string> {
  if (process.env.HML_CODIGO) return process.env.HML_CODIGO
  const arquivo = process.env.HML_CODIGO_ARQUIVO
  if (!arquivo) throw new Error('Informe HML_CODIGO ou HML_CODIGO_ARQUIVO.')
  console.log(`AGUARDANDO_CODIGO em ${arquivo}`)
  const limite = Date.now() + 8 * 60_000
  while (Date.now() < limite) {
    if (existsSync(arquivo)) {
      const codigo = readFileSync(arquivo, 'utf8').trim()
      if (/^\d{6}$/.test(codigo)) return codigo
    }
    await new Promise((resolver) => setTimeout(resolver, 3_000))
  }
  throw new Error('O código de confirmação não chegou em 8 minutos.')
}

async function escreverNaPrevia(campo: Locator, texto: string) {
  await campo.click()
  await campo.fill(texto)
  await campo.evaluate((elemento) => (elemento as HTMLElement).blur())
}

async function abrirComoVisitante(browser: Browser, caminho: string, viewport = { width: 1440, height: 900 }) {
  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport })
  const pagina = await contexto.newPage()
  await pagina.goto(caminho)
  return pagina
}

async function entrar(page: Page) {
  await page.goto('/')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 60_000 })
}

test('a jornada inteira: cadastro, login, edição de um site novo, publicação, visitante e exclusão da conta', async ({ page, browser, request, baseURL }) => {
  const rede = observarRede(page)
  // 1. Visitante sem conta: as páginas abertas ao público carregam.
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible({ timeout: 90_000 })
  const publico = await request.get('/api/v1/health')
  expect(publico.status()).toBe(200)
  // Segurança do que o navegador recebe: cabeçalhos (com HSTS em https) e nenhum segredo nem mapa de código nos arquivos.
  await conferirCabecalhosDeSeguranca(request, baseURL!)
  await conferirArquivosPublicosSemSegredo(page, request)
  await page.goto('/')

  // 2. Cadastro com confirmação por e-mail real.
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Teste de Homologação')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  const campoDoCodigo = page.getByLabel('Código recebido por e-mail')
  await expect(campoDoCodigo).toBeVisible({ timeout: 60_000 })
  await campoDoCodigo.fill(await esperarCodigo())
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 60_000 })

  // 3. Sair e entrar de novo com e-mail e senha: prova o login, não só o cadastro.
  await page.getByRole('button', { name: 'Minha conta' }).click()
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.locator('.site-editor')).toHaveCount(0)
  await entrar(page)
  // Logada: a senha não aparece em armazenamento, página nem URL, e a API não devolve campo de senha, hash ou segredo.
  await conferirNadaSensivelNoNavegador(page, rede, senha)

  // 4. Edição de um site que não existe no catálogo: estrutura, textos e identidade visual próprios.
  const marca = page.locator('.site-renderer__marca > .site-editavel')
  const situacao = page.locator('.site-editor__cabecalho')
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /Serviços/ }).click()
  await escreverNaPrevia(marca, marcador)
  const titulo = page.locator('.site-componente--titulo .site-editavel').first()
  await titulo.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.type('Pão de fermentação natural')
  await page.keyboard.press('Enter')
  await expect(page.locator('.site-componente--titulo').first()).toContainText('Pão de fermentação natural')

  await page.getByRole('button', { name: /Aparência/ }).click()
  await page.getByRole('button', { name: 'Site inteiro' }).click()
  await expect(page.locator('.aparencia').getByRole('heading', { name: 'Identidade visual', exact: true })).toBeVisible()
  const verTodas = page.getByRole('button', { name: /Ver todas as \d+ paletas/ })
  if (await verTodas.count()) await verTodas.click()
  await page.getByRole('list', { name: 'Paletas sugeridas' }).getByRole('button', { name: /Menta/ }).first().click()
  await page.getByRole('group', { name: 'Pares de fonte prontos' }).getByRole('button', { name: 'Elegante', exact: true }).click()
  await page.getByRole('button', { name: /Conteúdo/ }).click()
  const corNoEditor = await page.locator('.site-renderer').evaluate((el) => getComputedStyle(el).getPropertyValue('--site-button').trim())
  expect(corNoEditor).not.toBe('')

  // 5. Rascunho salvo não aparece para o público.
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Rascunho salvo' })).toBeVisible({ timeout: 30_000 })
  await expect(situacao).toContainText('ainda não publicado')
  const caminho = `/p/${(await page.evaluate(async () => {
    const token = sessionStorage.getItem('portfolio_access_token')
    const resposta = await fetch('/api/v1/me/sites/rascunho', { headers: { Authorization: `Bearer ${token}` } })
    return (await resposta.json()).endereco
  }))}`
  const antes = await request.get(`/api/v1/sites/${caminho.replace('/p/', '')}`)
  expect(antes.status()).toBe(404)

  // 6. Publicar: o visitante, sem login, vê o site novo, com o texto e a cor escolhidos.
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 30_000 })
  await expect(situacao).toContainText('Publicado')
  const visitante = await abrirComoVisitante(browser, caminho)
  const site = visitante.frameLocator('iframe.prototype-frame').locator('.site-renderer')
  await expect(site).toContainText(marcador, { timeout: 60_000 })
  await expect(site).toContainText('Pão de fermentação natural')
  expect(await site.evaluate((el) => getComputedStyle(el).getPropertyValue('--site-button').trim())).toBe(corNoEditor)
  const api = await request.get(`/api/v1/sites/${caminho.replace('/p/', '')}`)
  expect(api.status()).toBe(200)
  expect((await api.json()).publicado).toBe(true)

  // 7. O público também usa o celular: sem rolagem lateral e sem arquivo quebrado.
  const falhas: string[] = []
  const celular = await abrirComoVisitante(browser, '/', { width: 390, height: 844 })
  celular.on('response', (resposta) => { if (resposta.status() >= 400 && !resposta.url().includes('/api/')) falhas.push(`${resposta.status()} ${resposta.url()}`) })
  await celular.goto(caminho)
  await expect(celular.frameLocator('iframe.prototype-frame').locator('.site-renderer')).toContainText(marcador, { timeout: 60_000 })
  expect(await celular.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  expect(falhas).toEqual([])

  // 8. Editar de novo e republicar na mesma URL; o visitante só vê a mudança depois de publicar.
  await escreverNaPrevia(marca, `${marcador} (v2)`)
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(situacao).toContainText('alterações não publicadas')
  await visitante.reload()
  await expect(site).not.toContainText('(v2)', { timeout: 30_000 })
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'salvas e publicadas' })).toBeVisible({ timeout: 30_000 })
  await visitante.goto(caminho)
  await expect(site).toContainText('(v2)', { timeout: 60_000 })

  // 9. O rascunho sobrevive a um recarregamento do editor.
  await page.reload()
  await expect(page.locator('.site-renderer__marca > .site-editavel')).toHaveText(`${marcador} (v2)`, { timeout: 60_000 })

  // Sair de propósito não deixa nada no aparelho: nem token nem o texto escrito. Depois entra de novo para a limpeza.
  await page.getByRole('button', { name: 'Minha conta' }).click()
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.locator('.site-editor')).toHaveCount(0)
  await conferirAparelhoLimpoDepoisDeSair(page, `${marcador} (v2)`)
  await entrar(page)

  // 10. Limpeza: exclui a conta de teste e confirma que o site e o login deixaram de existir.
  await page.getByRole('button', { name: 'Minha conta' }).click()
  const painel = page.getByRole('region', { name: 'Minha conta' })
  await painel.getByText('Excluir conta', { exact: true }).click()
  await painel.getByLabel('Confirme com o e-mail da conta').fill(email)
  await painel.getByRole('button', { name: 'Excluir definitivamente' }).click()
  await expect(page.locator('.site-editor')).toHaveCount(0, { timeout: 30_000 })
  await expect.poll(async () => (await request.get(`/api/v1/sites/${caminho.replace('/p/', '')}`)).status(), { timeout: 30_000 }).toBe(404)
  await page.goto('/')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(senha)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.site-editor')).toHaveCount(0)
})
