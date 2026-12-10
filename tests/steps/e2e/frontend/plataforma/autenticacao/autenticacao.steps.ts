import { expect } from '@playwright/test'
import { Dado, Quando, Entao } from '../../../../../fixtures'
import { AreaLogada } from '../../../../../pom/plataforma/autenticacao/AreaLogada'
import { TelaDeAcesso } from '../../../../../pom/plataforma/autenticacao/TelaDeAcesso'
import { SENHA_PADRAO, vencerToken } from '../../../../../utils/autenticacao/conta-de-teste'

// ---------- Sessão: várias abas no mesmo navegador ----------

Dado('que a pessoa entrou pela tela de acesso na aba {string}', async ({ page, abas, conta }, nome: string) => {
  const tela = new TelaDeAcesso(page)
  await tela.abrir()
  await tela.esquecerSessaoGuardada()
  await tela.entrarCom(conta.email, conta.senha)
  await new AreaLogada(page).esperarEditorAberto()
  abas.set(nome, page)
})

Dado('que o navegador guarda a sessão dessa conta com o token vencido', async ({ page, conta }) => {
  // A página precisa estar na origem do app para escrever no localStorage dela.
  await new TelaDeAcesso(page).abrir()
  const vencido = vencerToken(conta.token)
  await page.evaluate((token) => localStorage.setItem('prumo_sessao', JSON.stringify({ token, usuario: '{}' })), vencido)
})

Quando('ela abre a aba {string} no endereço inicial', async ({ context, abas }, nome: string) => {
  const aba = await context.newPage()
  abas.set(nome, aba)
  await new TelaDeAcesso(aba).abrir()
})

Quando('ela clica em Minha conta e depois em Sair na aba {string}', async ({ abas }, nome: string) => {
  await new AreaLogada(abas.get(nome)!).sair()
})

Entao('a aba {string} mostra o editor', async ({ abas }, nome: string) => {
  await new AreaLogada(abas.get(nome)!).esperarEditorAberto()
})

Entao('a aba {string} não mostra o editor', async ({ abas }, nome: string) => {
  await expect(new AreaLogada(abas.get(nome)!).editor()).toHaveCount(0)
})

Entao('a aba {string} volta a pedir login', async ({ abas }, nome: string) => {
  await new TelaDeAcesso(abas.get(nome)!).esperarPedirLogin()
})

Entao('a aba {string} pede login', async ({ abas }, nome: string) => {
  await expect(new TelaDeAcesso(abas.get(nome)!).botaoEntrar()).toBeVisible()
})

Entao('a aba {string} não guarda token de sessão', async ({ abas }, nome: string) => {
  expect(await abas.get(nome)!.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBeNull()
})

Entao('a sessão guardada no navegador foi descartada', async ({ page }) => {
  expect(await page.evaluate(() => localStorage.getItem('prumo_sessao'))).toBeNull()
})

// ---------- Tela de acesso: login lento e erros ----------

Dado('que a tela de acesso foi aberta com o relógio controlado', async ({ page, telaDeAcesso }) => {
  await page.clock.install()
  await telaDeAcesso.abrir()
})

Dado('que a tela de acesso está aberta', async ({ telaDeAcesso }) => {
  await telaDeAcesso.abrir()
})

Dado('que o servidor de login não responde', async ({ page }) => {
  await page.route('**/api/v1/auth/login', () => new Promise(() => {}))
})

Dado('que as chamadas de login são monitoradas', async ({ page, chamadasDeLogin }) => {
  await page.route('**/api/v1/auth/login', (rota) => { chamadasDeLogin.total += 1; return rota.abort() })
})

Quando('a pessoa tenta entrar com o e-mail {string} e a senha padrão', async ({ telaDeAcesso }, email: string) => {
  await telaDeAcesso.entrarCom(email, SENHA_PADRAO)
})

Quando('passam {int} segundos', async ({ page }, segundos: number) => {
  await page.clock.fastForward(segundos * 1000)
})

Quando('o servidor de login passa a responder {string} com status {int}', async ({ page }, mensagem: string, status: number) => {
  await page.unroute('**/api/v1/auth/login')
  await page.route('**/api/v1/auth/login', (rota) => rota.fulfill({ status, json: { message: mensagem } }))
})

Quando('a pessoa clica em Entrar de novo', async ({ telaDeAcesso }) => {
  await telaDeAcesso.botaoEntrar().click()
})

Entao('a tela avisa {string}', async ({ telaDeAcesso }, texto: string) => {
  await expect(telaDeAcesso.aviso()).toContainText(texto)
})

Entao('nenhuma sessão é guardada no navegador', async ({ page }) => {
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))).toBeNull()
})

Entao('nenhuma credencial foi enviada ao servidor', async ({ chamadasDeLogin }) => {
  expect(chamadasDeLogin.total).toBe(0)
})

// ---------- Tela de acesso em vários tamanhos ----------

Dado('que a pessoa usa uma tela de {int} por {int} pixels com movimento reduzido', async ({ page }, largura: number, altura: number) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: largura, height: altura })
})

Quando('a tela de acesso é aberta', async ({ telaDeAcesso }) => {
  await telaDeAcesso.abrir()
  await telaDeAcesso.esperarLayoutAssentar()
})

Entao('o campo de e-mail cabe na largura e aparece na primeira tela', async ({ page, telaDeAcesso }) => {
  const { width, height } = page.viewportSize()!
  await expect(telaDeAcesso.campoEmail()).toBeVisible()
  const caixa = await telaDeAcesso.campoEmail().boundingBox()
  expect(caixa).not.toBeNull()
  expect(caixa!.x).toBeGreaterThanOrEqual(0)
  expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(width + 1)
  expect(caixa!.y).toBeLessThan(height)
})

Entao('os campos e botões têm altura de toque suficiente em telas de até {int} pixels', async ({ page, telaDeAcesso }, limite: number) => {
  if (page.viewportSize()!.width > limite) return // em telas largas não há exigência de toque
  expect((await telaDeAcesso.campoEmail().boundingBox())!.height).toBeGreaterThanOrEqual(48)
  for (const campo of [telaDeAcesso.campoSenha(), telaDeAcesso.botaoEntrar()]) {
    await campo.scrollIntoViewIfNeeded()
    expect((await campo.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
})

Entao('não há rolagem horizontal e a senha e o botão Entrar ficam totalmente visíveis', async ({ telaDeAcesso }) => {
  expect(await telaDeAcesso.areaInicial().evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  for (const campo of [telaDeAcesso.campoSenha(), telaDeAcesso.botaoEntrar()]) {
    await campo.scrollIntoViewIfNeeded()
    await expect(campo).toBeInViewport({ ratio: 1 })
  }
})

Entao('dá para alternar entre Entrar e Criar conta e trocar o tema sem perder o campo de e-mail', async ({ telaDeAcesso }) => {
  await telaDeAcesso.abaCriarConta().click()
  await expect(telaDeAcesso.campoNome()).toBeVisible()
  await telaDeAcesso.abaEntrar().click()
  await expect(telaDeAcesso.campoEmail()).toBeVisible()
  await telaDeAcesso.botaoTema().click()
  await expect(telaDeAcesso.campoEmail()).toBeVisible()
})
