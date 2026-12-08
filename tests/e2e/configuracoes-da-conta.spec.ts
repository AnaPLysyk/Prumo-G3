import { expect, test, type Page } from '@playwright/test'

// Botão "Configurações" da barra da conta: editar o nome e excluir a conta (com o e-mail digitado como confirmação).

const site = {
  versao: 1, nome: 'Meu site', tipo: 'branco', segmento: '', paginas: [{ id: 'p1', titulo: 'Início', slug: '/', secoes: [] }],
  aparencia: {
    tipoDeFundo: 'solido', corDeFundo: '#ffffff', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
    corDoTexto: '#222222', corDosTitulos: '#222222', corDeDestaque: '#555555', inicioDoDegrade: '#ffffff', fimDoDegrade: '#eeeeee',
    fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3, raioDaBorda: 16, movimento: 'suave',
  },
}

async function abrirEditorComConta(page: Page, papel = 'usuaria') {
  const chamadas: string[] = []
  let conta = { id: 'u1', nome: 'Pessoa Teste', email: 'pessoa@teste.local', papel, status: 'ativo' }
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ endereco: 'pessoa', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: site, profile: { name: '' } } }) }))
  await page.route('**/api/v1/auth/sessions', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await page.route('**/api/v1/auth/me', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(conta) }))
  await page.route('**/api/v1/auth/account', async (rota) => {
    const pedido = rota.request()
    chamadas.push(`${pedido.method()} ${pedido.postData()}`)
    if (pedido.method() === 'PATCH') {
      conta = { ...conta, nome: JSON.parse(pedido.postData() ?? '{}').nome.trim() }
      return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(conta) })
    }
    return rota.fulfill({ status: 204 })
  })
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible()
  return chamadas
}

test('a pessoa abre Configurações, vê os dados da conta e salva um novo nome', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const chamadas = await abrirEditorComConta(page)
  await page.getByRole('button', { name: 'Minha conta' }).click()
  const painel = page.getByRole('region', { name: 'Minha conta' })
  await expect(painel.getByLabel('Nome')).toHaveValue('Pessoa Teste')
  await expect(painel.getByText('pessoa@teste.local')).toBeVisible()

  await expect(painel.getByRole('button', { name: 'Salvar', exact: true })).toHaveCount(0)
  await painel.getByLabel('Nome').fill('Nome Novo')
  await painel.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(painel.getByText('Nome atualizado.')).toBeVisible()
  expect(chamadas).toContain('PATCH {"nome":"Nome Novo"}')
})

test('excluir a conta só habilita depois de digitar o e-mail e leva de volta ao login', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const chamadas = await abrirEditorComConta(page)
  await page.getByRole('button', { name: 'Minha conta' }).click()
  const painel = page.getByRole('region', { name: 'Minha conta' })
  await painel.getByText('Excluir conta', { exact: true }).click()
  const excluir = painel.getByRole('button', { name: 'Excluir definitivamente' })
  await expect(excluir).toBeDisabled()
  await painel.getByLabel('Confirme com o e-mail da conta').fill('errado@teste.local')
  await expect(excluir).toBeDisabled()
  await painel.getByLabel('Confirme com o e-mail da conta').fill('PESSOA@teste.local')
  await expect(excluir).toBeEnabled()
  await excluir.click()
  await expect.poll(() => chamadas.some((c) => c.startsWith('DELETE') && c.includes('PESSOA@teste.local'))).toBe(true)
  await expect(page.locator('.site-editor')).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBeNull()
})

test('a conta da administradora não mostra a opção de excluir', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditorComConta(page, 'administradora')
  await page.getByRole('button', { name: 'Minha conta' }).click()
  const painel = page.getByRole('region', { name: 'Minha conta' })
  await expect(painel.getByLabel('Nome')).toBeVisible()
  await expect(painel.getByRole('button', { name: /Excluir definitivamente/ })).toHaveCount(0)
})

test('a pessoa vê o Pix, copia a chave e informa o pagamento sem ativar a própria assinatura', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  let pagamento: 'nenhum' | 'pendente' | 'informado' = 'nenhum'
  const pix = { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3', qrCode: 'https://exemplo.local/qr.png', atualizadoEm: new Date().toISOString() }
  const dados = () => ({
    plano: { id: 'gratuito', nome: 'Gratuito' }, valorCentavos: 0, periodicidade: 'mensal', situacao: pagamento === 'nenhum' ? 'sem_assinatura' : 'pendente',
    acesso: { origem: 'nenhuma', limiteDeSitesPublicados: 0 }, sitesPublicados: 0, pix, contratacaoDisponivel: true,
    oferta: { id: 'essencial', nome: 'Site no ar', descricao: '', valorCentavos: 1990, periodicidade: 'mensal', limiteSitesPublicados: 1, disponivel: true },
    pagamentos: pagamento === 'nenhum' ? [] : [{ id: '11111111-1111-4111-8111-111111111111', valorCentavos: 1990, status: pagamento, aceiteAssinaturaEm: new Date().toISOString(), planoId: 'essencial', criadoEm: new Date().toISOString() }],
  })
  await page.route('**/api/v1/me/assinatura', (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dados()) }))
  await page.route('**/api/v1/me/assinatura/pagamentos', (rota) => {
    expect(rota.request().postDataJSON()).toMatchObject({ aceitouAssinatura: true })
    pagamento = 'pendente'
    return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ pagamento: dados().pagamentos[0], pix }) })
  })
  await page.route('**/api/v1/me/assinatura/pagamentos/*/informar', (rota) => {
    expect(rota.request().postDataJSON()).toMatchObject({ nomePagador: 'Maria da Silva' })
    pagamento = 'informado'
    return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dados().pagamentos[0]) })
  })
  await abrirEditorComConta(page)
  await page.getByRole('button', { name: 'Minha conta' }).click()
  const painel = page.getByRole('region', { name: 'Minha conta' })
  await painel.getByText('Minha assinatura', { exact: true }).click()
  const contratar = painel.getByRole('button', { name: /Contratar Site no ar/ })
  await expect(contratar).toBeDisabled()
  await painel.getByRole('checkbox', { name: /Li e aceito a proposta/ }).check()
  await contratar.click()
  await expect(painel.getByAltText('QR Code Pix')).toBeVisible()
  await expect(painel.locator('input[readonly]')).toHaveValue('pix@teste.local')
  // Cobrança em aberto mantém a área de pagamento expandida.
  await expect(painel.getByRole('button', { name: 'Informar que paguei' })).toBeVisible()
  await painel.getByLabel('Nome de quem fez o Pix').fill('Maria da Silva')
  await painel.getByRole('button', { name: 'Informar que paguei' }).click()
  await expect(painel.getByText('Aguardando conferência')).toBeVisible()
  await expect(painel.getByText('Pagamento informado. Aguarde a conferência da administradora.')).toBeVisible()
})
