import { expect, type Page } from '@playwright/test'

// Documentação, Planos, Termos e Privacidade: páginas públicas, lidas sem entrar na conta.
export class PaginaInstitucional {
  constructor(readonly pagina: Page) {}

  readonly raiz = () => this.pagina.locator('.institucional')
  readonly rodape = () => this.raiz().locator('.institucional__rodape')
  readonly linkDoCredito = (nome: string) => this.pagina.locator('.inicio-credito').getByRole('link', { name: nome, exact: true })

  async abrirPelaTelaInicial(nome: string) {
    await this.pagina.goto('/')
    await this.linkDoCredito(nome).click()
  }

  // A webfont de index.html (display=swap) reenvolve um parágrafo depois do primeiro traçado e o fundo desce 23px em 390px.
  // Esperar o layout assentar troca só o mecanismo de espera: a exigência de parar a ≤2px do fim continua idêntica.
  async esperarLayoutAssentar() {
    await this.pagina.evaluate(async () => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))) })
  }

  async esperarSemRolagemHorizontal() {
    await expect.poll(() => this.raiz().evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }

  // Devolve se a página tem rolagem e, quando tem, vai até o fim com a tecla End.
  async rolarAteOFim() {
    const temRolagem = await this.raiz().evaluate((el) => el.scrollHeight > el.clientHeight + 1)
    if (!temRolagem) return false
    await this.raiz().focus()
    await this.pagina.keyboard.press('End')
    await expect.poll(() => this.raiz().evaluate((el) => Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop))).toBeLessThanOrEqual(2)
    return true
  }
}
