import { expect, test, type Browser, type Page } from '@playwright/test'

// A administradora marca e desmarca outra conta como administradora pela tela de Usuários do Comercial.
// Quem é administradora vê o Comercial e NÃO vê assinatura; quem não é, vê a assinatura. O Histórico mostra quem fez.
// Evidências em test-results/administradores/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(210_000)

const EMAIL_ADMIN = 'admin-e2e@teste.local'
const SENHA_ADMIN = 'senha-e2e-da-admin'
const SENHA = 'senha-segura-123'
const pasta = 'test-results/administradores'

async function api(page: Page, metodo: string, caminho: string, corpo?: unknown) {
  if (!page.url().startsWith('http')) await page.goto('/')
  return page.evaluate(async ({ metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, { method: metodo, headers: { 'Content-Type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) })
    return { status: resposta.status, json: await resposta.json().catch(() => null) as Record<string, any> | null }
  }, { metodo, caminho, corpo })
}

async function criarConta(page: Page, nome: string, email: string) {
  await api(page, 'POST', '/auth/register', { nome, email, password: SENHA })
  const verificada = await api(page, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  expect(verificada.status).toBe(200)
}

// Entra pela tela de login. Contexto novo por pessoa: a sessão de 2 horas é guardada no navegador.
async function entrarPelaTela(browser: Browser, email: string, senha: string) {
  const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const pagina = await contexto.newPage()
  await pagina.goto('/')
  await pagina.getByLabel('E-mail').fill(email)
  await pagina.getByLabel('Senha').fill(senha)
  await pagina.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(pagina.getByRole('button', { name: 'Minha conta' })).toBeVisible({ timeout: 30_000 })
  return { contexto, pagina }
}

async function abrirMinhaConta(pagina: Page) {
  await pagina.getByRole('button', { name: 'Minha conta' }).click()
  const painel = pagina.getByRole('region', { name: 'Minha conta' })
  await expect(painel).toBeVisible()
  return painel
}

test('marcar e desmarcar administrador: o Comercial aparece e some, a assinatura some e volta, e o histórico diz quem fez', async ({ browser, page }) => {
  const sufixo = Date.now()
  const email = `gestor.${sufixo}@teste.local`
  await criarConta(page, 'Gestor da Silva', email)

  // 1) Conta comum: vê a assinatura e NÃO vê o botão Comercial.
  let gestor = await entrarPelaTela(browser, email, SENHA)
  await expect(gestor.pagina.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true })).toHaveCount(0)
  let painel = await abrirMinhaConta(gestor.pagina)
  await expect(painel.getByText('Minha assinatura', { exact: true })).toBeVisible()
  // Mantém a sessão antiga aberta para verificar a revogação real.

  // 2) A administradora principal abre Usuários, encontra a conta e marca como administrador(a).
  const principal = await entrarPelaTela(browser, EMAIL_ADMIN, SENHA_ADMIN)
  await principal.pagina.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const central = principal.pagina.getByRole('region', { name: 'Administrador' })
  const pix = await principal.pagina.evaluate(async () => (await fetch('/api/v1/admin/comercial/pix', {method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+sessionStorage.getItem('portfolio_access_token')},body:JSON.stringify({chave:'pix-e2e@teste.local',nomeRecebedor:'Prumo G3',cidade:'Sao Paulo'})})).status)
  expect(pix).toBe(200)
  // Reconsulta: o 200 do PUT só diria que o servidor aceitou o corpo. A chave tem que voltar pela própria API,
  // já normalizada para o campo 59 do BR Code (cidade em maiúsculas, sem acento) — o que o POST não mostra.
  const pixLido = await principal.pagina.evaluate(async () => {
    const resposta = await fetch('/api/v1/admin/comercial/pix', { method: 'GET', headers: { Authorization: 'Bearer ' + sessionStorage.getItem('portfolio_access_token') } })
    return await resposta.json() as { chave: string, nomeRecebedor: string, cidade: string }
  })
  expect(pixLido).toMatchObject({ chave: 'pix-e2e@teste.local', nomeRecebedor: 'Prumo G3', cidade: 'SAO PAULO' })
  const pedido = await gestor.pagina.evaluate(async () => {
    const r=await fetch('/api/v1/me/assinatura/pagamentos',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+sessionStorage.getItem('portfolio_access_token')},body:JSON.stringify({aceitouAssinatura:true})})
    return {status:r.status,id:(await r.json()).pagamento?.id}
  })
  expect(pedido.status).toBe(200)
  await central.getByRole('tab', { name: 'Usuários' }).click()
  await expect(central.getByRole('region', { name: 'Administradores' })).toContainText(EMAIL_ADMIN)
  await expect(central.getByRole('region', { name: 'Administradores' })).not.toContainText(email)
  await central.getByLabel('Buscar por nome ou e-mail').fill(`gestor.${sufixo}`)
  const linha = central.locator('details.comercial__cliente').filter({ hasText: email })
  await expect(linha).toHaveCount(1)
  await linha.locator('summary').click()
  const botao = linha.getByRole('button', { name: 'Tornar administrador(a)' })
  await expect(botao).toBeEnabled()
  await principal.pagina.screenshot({ path: `${pasta}/tornar-administrador.png` })
  principal.pagina.once('dialog', dialogo => { void dialogo.dismiss() })
  await botao.click()
  await expect(botao).toBeEnabled()
  await expect(central.getByRole('region', { name: 'Administradores' })).not.toContainText(email)
  principal.pagina.once('dialog', dialogo => { void dialogo.accept('Vai conferir os pagamentos Pix.') })
  await botao.click()
  // A lista é atualizada imediatamente: a confirmação é a presença em Administradores e ausência nos clientes.
  await expect(central.getByRole('region', { name: 'Administradores' })).toContainText(email, { timeout: 15_000 })
  await expect(central.locator('details.comercial__cliente').filter({ hasText: email })).toHaveCount(0)
  await principal.pagina.screenshot({ path: `${pasta}/administradores-lista.png` })

  // 3) A sessão anterior à promoção está revogada. A interface explica e oferece novo login.
  await painel.getByRole('button',{name:'Fechar configurações da conta'}).click()
  await gestor.pagina.getByRole('button',{name:/Meus sites/}).click()
  await gestor.pagina.getByRole('region',{name:'Meus sites'}).getByRole('button',{name:'+ Novo site',exact:true}).click()
  const expirou=gestor.pagina.locator('.barra-sessao-revogada')
  await expect(expirou).toContainText('suas permissões mudaram')
  await expirou.getByRole('button',{name:'Entrar novamente'}).click()
  await gestor.pagina.getByLabel('E-mail').fill(email)
  await gestor.pagina.getByLabel('Senha').fill(SENHA)
  await gestor.pagina.getByRole('button',{name:'Entrar',exact:true}).click()
  await expect(gestor.pagina.getByRole('button',{name:'Minha conta'})).toBeVisible({timeout:30000})
  await expect(gestor.pagina.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true })).toBeVisible()
  painel = await abrirMinhaConta(gestor.pagina)
  await expect(painel.getByText('Minha assinatura', { exact: true })).toHaveCount(0)
  await painel.getByText('Acesso administrativo e cobranças anteriores', { exact: true }).click()
  await expect(painel.getByText(/Acesso administrativo integral, sem assinatura/)).toBeVisible()
  await expect(painel.getByRole('button', {name:/Contratar|Renovar/})).toHaveCount(0)
  await expect(painel.getByRole('button',{name:'Informar que paguei'})).toBeVisible()
  await expect(painel.getByText('Aguardando seu aviso',{exact:true})).toBeVisible()
  await central.getByRole('tab',{name:'Pagamentos'}).click()
  const pendencia=central.locator('details.comercial__pagamento').filter({hasText:email})
  await pendencia.locator('summary').click()
  await expect(pendencia.getByText('Aguardando aviso',{exact:true})).toBeVisible()
  await expect(pendencia.getByRole('button',{name:'Confirmar recebimento'})).toHaveCount(0)
  principal.pagina.once('dialog',d=>void d.accept('Cobrança de teste não paga; conta administrativa.'))
  await pendencia.getByRole('button',{name:'Encerrar cobrança não paga'}).click()
  await expect(pendencia.getByText('Não concluído',{exact:true})).toBeVisible()
  // Reabre os dados após o encerramento e verifica a composição em painel estreito.
  await painel.getByRole('button',{name:'Fechar configurações da conta'}).click()
  painel = await abrirMinhaConta(gestor.pagina)
  await painel.getByText('Acesso administrativo e cobranças anteriores', { exact: true }).click()
  await painel.getByText('Gerenciar assinatura', { exact: true }).click()
  const registro = painel.getByRole('list', {name:'Histórico de pagamentos'}).getByRole('listitem').filter({hasText:'Não concluído'})
  await expect(registro).toBeVisible()
  await expect(registro.getByText(/Motivo:.*Cobrança de teste/)).toBeVisible()
  for (const largura of [320, 390, 768, 1440]) {
    await gestor.pagina.setViewportSize({width:largura,height:900})
    expect(await registro.evaluate(el => {
      const status=el.querySelector('.minha-assinatura__situacao')!
      const area=el.getBoundingClientRect()
      const r=status.getBoundingClientRect()
      return getComputedStyle(el).display==='grid' && el.scrollWidth<=el.clientWidth+1 && r.left>=area.left-1 && r.right<=area.right+1 && r.height<42
    })).toBe(true)
    await gestor.pagina.screenshot({path:`${pasta}/historico-assinatura-${largura}.png`})
  }
  await central.getByRole('tab',{name:'Usuários'}).click()
  // A conta continua publicando sem necessidade de pagamento.
  await painel.getByRole('button',{name:'Fechar configurações da conta'}).click()
  await gestor.pagina.getByRole('region',{name:'Modelos prontos'}).getByRole('button',{name:'Cardápio',exact:true}).click()
  await gestor.pagina.getByRole('button',{name:'Publicar',exact:true}).click()
  await expect(gestor.pagina.getByRole('status').filter({hasText:'salvas e publicadas'})).toBeVisible({timeout:20000})
  await gestor.pagina.getByRole('button',{name:/Meus sites/}).click()
  const olho=gestor.pagina.getByRole('region',{name:'Meus sites'}).getByRole('link',{name:/Visitar site público:/})
  await expect(olho).toBeVisible()
  const caminho=await olho.getAttribute('href')
  expect(caminho).toMatch(/^\/[a-z0-9-]+$/)
  const abriu=gestor.contexto.waitForEvent('page')
  await olho.click()
  const visitante=await abriu
  await expect(visitante.frameLocator('iframe.prototype-frame').locator('.site-renderer')).toBeVisible({timeout:20000})
  await expect(visitante.locator('.barra-conta')).toHaveCount(0)
  await visitante.close()
  await gestor.pagina.getByRole('button',{name:'Fechar meus sites'}).click()
  await central.getByRole('tab',{name:'Sites'}).click()
  await central.getByLabel('Buscar por site, endereço ou proprietário').fill(email)
  const siteOnline=central.getByRole('list',{name:'Sites da plataforma'}).locator('details.comercial__cliente').filter({hasText:email})
  await expect(siteOnline.getByText('No ar',{exact:true})).toBeVisible()
  await expect(siteOnline.getByRole('link',{name:/Visitar site público:/})).toHaveAttribute('href',caminho!)
  await central.getByRole('tab',{name:'Usuários'}).click()

  await gestor.pagina.screenshot({ path: `${pasta}/conta-do-administrador.png` })

  // 4) Ele mesmo configura algo no Comercial; o histórico mostra o nome dele, e não o da principal.
  const token = await gestor.pagina.evaluate(() => sessionStorage.getItem('portfolio_access_token'))
  const alteracao = await gestor.pagina.evaluate(async (t) => (await fetch('/api/v1/admin/comercial/planos/essencial', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ descricao: 'Plano ajustado pelo novo administrador.' }) })).status, token)
  expect(alteracao).toBe(200)
  // Reconsulta pela API de planos: a descrição nova é o que está gravado, e não só o que o PUT aceitou.
  const planos = await gestor.pagina.evaluate(async (t) => (await fetch('/api/v1/admin/comercial/planos', { method: 'GET', headers: { Authorization: `Bearer ${t}` } })).json() as Array<{ id: string, descricao: string }>, token)
  expect(planos.find((p) => p.id === 'essencial')?.descricao).toBe('Plano ajustado pelo novo administrador.')
  await gestor.pagina.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true }).click()
  const centralDoGestor = gestor.pagina.getByRole('region', { name: 'Administrador' })
  await centralDoGestor.getByRole('tab', { name: 'Histórico' }).click()
  const historico = centralDoGestor.getByRole('list', { name: 'Histórico administrativo' })
  await expect(historico.locator('li').filter({ hasText: 'Plano configurado' }).first()).toContainText('Gestor da Silva')
  const promocao=historico.locator('li').filter({ hasText: 'Virou administrador(a)' }).first()
  await expect(promocao.getByText('Responsável',{exact:true})).toBeVisible()
  await promocao.locator('summary').click()
  await expect(promocao.getByText(EMAIL_ADMIN,{exact:true})).toBeVisible()
  await gestor.pagina.screenshot({ path: `${pasta}/historico-quem-fez.png` })

  // 5) A principal desmarca. O acesso do gestor cai na hora e a assinatura volta.
  principal.pagina.once('dialog', (dialogo) => { void dialogo.accept('Saiu da equipe de pagamentos.') })
  await principal.pagina.getByRole('button', { name: `Remover administração de Gestor da Silva` }).click()
  await expect(central.getByText(/deixou de ser administrador/)).toBeVisible({ timeout: 15_000 })
  await expect(central.getByRole('region', { name: 'Administradores' })).not.toContainText(email)
  const semAcesso = await gestor.pagina.evaluate(async (t) => (await fetch('/api/v1/admin/usuarios', { headers: { Authorization: `Bearer ${t}` } })).status, token)
  expect([401, 403]).toContain(semAcesso)
  await gestor.contexto.close()

  gestor = await entrarPelaTela(browser, email, SENHA)
  await expect(gestor.pagina.locator('.barra-conta').getByRole('button', { name: 'Administrador', exact: true })).toHaveCount(0)
  painel = await abrirMinhaConta(gestor.pagina)
  await expect(painel.getByText('Minha assinatura', { exact: true })).toBeVisible()
  await gestor.contexto.close()

  // 6) A principal vê a remoção no histórico, com o nome dela.
  await central.getByRole('tab', { name: 'Histórico' }).click()
  const historicoPrincipal = central.getByRole('list', { name: 'Histórico administrativo' })
  await expect(historicoPrincipal.locator('li').filter({ hasText: 'Deixou de ser administrador(a)' }).first()).toContainText('Saiu da equipe de pagamentos.')
  await principal.pagina.screenshot({ path: `${pasta}/historico-remocao.png` })
  await principal.contexto.close()
})
