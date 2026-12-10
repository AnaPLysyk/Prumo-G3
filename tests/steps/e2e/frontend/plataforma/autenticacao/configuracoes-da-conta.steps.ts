import { expect, type Page } from '@playwright/test'
import { Dado, Quando, Entao } from '../../../../../fixtures'
import { BarraDoEditor } from '../../../../../pom/plataforma/autenticacao/BarraDoEditor'

const siteDeExemplo = {
  versao: 1, nome: 'Meu site', tipo: 'branco', segmento: '', paginas: [{ id: 'p1', titulo: 'Início', slug: '/', secoes: [] }],
  aparencia: {
    tipoDeFundo: 'solido', corDeFundo: '#ffffff', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
    corDoTexto: '#222222', corDosTitulos: '#222222', corDeDestaque: '#555555', inicioDoDegrade: '#ffffff', fimDoDegrade: '#eeeeee',
    fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3, raioDaBorda: 16, movimento: 'suave',
  },
}

const responderJson = (corpo: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(corpo) })
const painelDaConta = (page: Page) => new BarraDoEditor(page).painelMinhaConta()

// Abre o editor com a API da conta simulada; as chamadas feitas a /auth/account ficam em memoria.chamadas.
async function abrirEditorComConta(page: Page, memoria: Record<string, any>, nome: string, email: string, papel: string) {
  const chamadas: string[] = []
  let conta = { id: 'u1', nome, email, papel, status: 'ativo' }
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, (rota) => rota.fulfill(responderJson({ endereco: 'pessoa', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: siteDeExemplo, profile: { name: '' } } })))
  await page.route('**/api/v1/auth/sessions', (rota) => rota.fulfill(responderJson([])))
  await page.route('**/api/v1/auth/me', (rota) => rota.fulfill(responderJson(conta)))
  await page.route('**/api/v1/auth/account', async (rota) => {
    const pedido = rota.request()
    chamadas.push(`${pedido.method()} ${pedido.postData()}`)
    if (pedido.method() === 'PATCH') {
      conta = { ...conta, nome: JSON.parse(pedido.postData() ?? '{}').nome.trim() }
      return rota.fulfill(responderJson(conta))
    }
    return rota.fulfill({ status: 204 })
  })
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible()
  memoria.chamadas = chamadas
}

Dado('que o editor está aberto com a conta {string} de e-mail {string}', async ({ page, memoria }, nome: string, email: string) => {
  await abrirEditorComConta(page, memoria, nome, email, 'usuaria')
})

Dado('que o editor está aberto com uma conta de papel {string}', async ({ page, memoria }, papel: string) => {
  await abrirEditorComConta(page, memoria, 'Pessoa Teste', 'pessoa@teste.local', papel)
})

Quando('ela abre o painel Minha conta', async ({ page }) => {
  await page.getByRole('button', { name: 'Minha conta' }).click()
})

Quando('ela abre o painel Minha conta e escolhe Excluir conta', async ({ page }) => {
  await page.getByRole('button', { name: 'Minha conta' }).click()
  await painelDaConta(page).getByText('Excluir conta', { exact: true }).click()
})

Entao('o painel mostra o nome {string} e o e-mail {string}', async ({ page }, nome: string, email: string) => {
  await expect(painelDaConta(page).getByLabel('Nome')).toHaveValue(nome)
  await expect(painelDaConta(page).getByText(email)).toBeVisible()
})

Entao('o botão Salvar não aparece enquanto o nome não muda', async ({ page }) => {
  await expect(painelDaConta(page).getByRole('button', { name: 'Salvar', exact: true })).toHaveCount(0)
})

Quando('ela troca o nome para {string} e salva', async ({ page }, nome: string) => {
  await painelDaConta(page).getByLabel('Nome').fill(nome)
  await painelDaConta(page).getByRole('button', { name: 'Salvar', exact: true }).click()
})

Entao('o painel avisa {string}', async ({ page }, texto: string) => {
  await expect(painelDaConta(page).getByText(texto)).toBeVisible()
})

Entao('a API recebeu PATCH com o nome {string}', async ({ memoria }, nome: string) => {
  expect(memoria.chamadas).toContain(`PATCH ${JSON.stringify({ nome })}`)
})

const botaoExcluir = (page: Page) => painelDaConta(page).getByRole('button', { name: 'Excluir definitivamente' })

Entao('o botão Excluir definitivamente está desabilitado', async ({ page }) => {
  await expect(botaoExcluir(page)).toBeDisabled()
})

Quando('ela confirma com o e-mail {string}', async ({ page }, email: string) => {
  await painelDaConta(page).getByLabel('Confirme com o e-mail da conta').fill(email)
})

Entao('o botão Excluir definitivamente está habilitado', async ({ page }) => {
  await expect(botaoExcluir(page)).toBeEnabled()
})

Quando('ela clica em Excluir definitivamente', async ({ page }) => {
  await botaoExcluir(page).click()
})

Entao('a API recebeu DELETE com o e-mail {string}', async ({ memoria }, email: string) => {
  await expect.poll(() => memoria.chamadas.some((c: string) => c.startsWith('DELETE') && c.includes(email))).toBe(true)
})

Entao('o navegador não guarda token de sessão', async ({ page }) => {
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBeNull()
})

Entao('o painel mostra o campo Nome', async ({ page }) => {
  await expect(painelDaConta(page).getByLabel('Nome')).toBeVisible()
})

Entao('o painel não oferece Excluir definitivamente', async ({ page }) => {
  await expect(painelDaConta(page).getByRole('button', { name: /Excluir definitivamente/ })).toHaveCount(0)
})

// ---------- Assinatura e Pix ----------

Dado('que a assinatura da conta ainda não tem pagamento e o Pix da plataforma está configurado', async ({ page }) => {
  let pagamento: 'nenhum' | 'pendente' | 'informado' = 'nenhum'
  const pix = { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3', qrCode: 'https://exemplo.local/qr.png', atualizadoEm: new Date().toISOString() }
  const dados = () => ({
    plano: { id: 'gratuito', nome: 'Gratuito' }, valorCentavos: 0, periodicidade: 'mensal', situacao: pagamento === 'nenhum' ? 'sem_assinatura' : 'pendente',
    acesso: { origem: 'nenhuma', limiteDeSitesPublicados: 0 }, sitesPublicados: 0, pix, contratacaoDisponivel: true,
    oferta: { id: 'essencial', nome: 'Site no ar', descricao: '', valorCentavos: 1990, periodicidade: 'mensal', limiteSitesPublicados: 1, disponivel: true },
    pagamentos: pagamento === 'nenhum' ? [] : [{ id: '11111111-1111-4111-8111-111111111111', valorCentavos: 1990, status: pagamento, aceiteAssinaturaEm: new Date().toISOString(), planoId: 'essencial', criadoEm: new Date().toISOString() }],
  })
  await page.route('**/api/v1/me/assinatura', (rota) => rota.fulfill(responderJson(dados())))
  await page.route('**/api/v1/me/assinatura/pagamentos', (rota) => {
    expect(rota.request().postDataJSON()).toMatchObject({ aceitouAssinatura: true })
    pagamento = 'pendente'
    return rota.fulfill(responderJson({ pagamento: dados().pagamentos[0], pix }))
  })
  await page.route('**/api/v1/me/assinatura/pagamentos/*/informar', (rota) => {
    expect(rota.request().postDataJSON()).toMatchObject({ nomePagador: 'Maria da Silva' })
    pagamento = 'informado'
    return rota.fulfill(responderJson(dados().pagamentos[0]))
  })
})

Quando('ela abre o painel Minha conta e a seção Minha assinatura', async ({ page }) => {
  await page.getByRole('button', { name: 'Minha conta' }).click()
  await painelDaConta(page).getByText('Minha assinatura', { exact: true }).click()
})

const botaoContratar = (page: Page) => painelDaConta(page).getByRole('button', { name: /Contratar Site no ar/ })

Entao('o botão Contratar Site no ar está desabilitado', async ({ page }) => {
  await expect(botaoContratar(page)).toBeDisabled()
})

Quando('ela aceita a proposta e contrata', async ({ page }) => {
  await painelDaConta(page).getByRole('checkbox', { name: /Li e aceito a proposta/ }).check()
  await botaoContratar(page).click()
})

Entao('o painel mostra o QR Code Pix e a chave {string}', async ({ page }, chave: string) => {
  await expect(painelDaConta(page).getByAltText('QR Code Pix')).toBeVisible()
  await expect(painelDaConta(page).locator('input[readonly]')).toHaveValue(chave)
})

Entao('a área de pagamento continua aberta com o botão Informar que paguei', async ({ page }) => {
  await expect(painelDaConta(page).getByRole('button', { name: 'Informar que paguei' })).toBeVisible()
})

Quando('ela informa {string} como quem fez o Pix e confirma o pagamento', async ({ page }, nome: string) => {
  await painelDaConta(page).getByLabel('Nome de quem fez o Pix').fill(nome)
  await painelDaConta(page).getByRole('button', { name: 'Informar que paguei' }).click()
})

Entao('o painel mostra {string}', async ({ page }, texto: string) => {
  await expect(painelDaConta(page).getByText(texto)).toBeVisible()
})
