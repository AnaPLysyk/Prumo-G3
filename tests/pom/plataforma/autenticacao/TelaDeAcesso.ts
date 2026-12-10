import { expect, type Page } from '@playwright/test'

// Tela inicial: entrar e criar conta. Só UI; não conhece a API.
export class TelaDeAcesso {
  constructor(readonly pagina: Page) {}

  readonly campoEmail = () => this.pagina.getByLabel('E-mail')
  readonly campoSenha = () => this.pagina.getByLabel('Senha')
  readonly campoNome = () => this.pagina.getByLabel('Nome completo')
  readonly botaoEntrar = () => this.pagina.getByRole('button', { name: 'Entrar', exact: true })
  readonly abaEntrar = () => this.pagina.getByRole('tab', { name: 'Entrar' })
  readonly abaCriarConta = () => this.pagina.getByRole('tab', { name: 'Criar conta' })
  readonly botaoTema = () => this.pagina.getByRole('button', { name: 'Alternar entre tema claro e escuro' })
  readonly aviso = () => this.pagina.getByRole('alert')
  readonly areaInicial = () => this.pagina.locator('.inicio')

  async abrir() {
    await this.pagina.goto('/')
  }

  // A webfont usa font-display: swap e o CSS da tela chega em partes: medir antes disso inverte o resultado.
  // Espera as fontes e depois o campo de e-mail parar de se mover; a medida em si não muda.
  async esperarLayoutAssentar() {
    await this.pagina.evaluate(() => document.fonts.ready)
    let anterior = ''
    await expect.poll(async () => {
      const atual = JSON.stringify(await this.campoEmail().boundingBox())
      const estavel = atual === anterior
      anterior = atual
      return estavel
    }, { intervals: [150], timeout: 10_000 }).toBe(true)
  }

  async esquecerSessaoGuardada() {
    await this.pagina.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('prumo_sessao') })
    await this.pagina.reload()
  }

  async entrarCom(email: string, senha: string) {
    await this.campoEmail().fill(email)
    await this.campoSenha().fill(senha)
    await this.botaoEntrar().click()
  }

  async esperarPedirLogin() {
    await expect(this.botaoEntrar()).toBeVisible({ timeout: 5000 })
  }
}
