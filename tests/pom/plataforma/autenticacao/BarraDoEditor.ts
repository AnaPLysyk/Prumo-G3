import { expect, type Page } from '@playwright/test'

// Atalhos flutuantes do editor: situação do site, Compartilhar, Meus sites e Minha conta.
export class BarraDoEditor {
  constructor(readonly pagina: Page) {}

  readonly barra = () => this.pagina.getByRole('navigation', { name: 'Seu portfólio' })
  readonly situacaoSoParaLeitorDeTela = () => this.barra().locator('.so-leitor')
  readonly botao = (nome: string | RegExp) => this.barra().getByRole('button', { name: nome })
  readonly painelMinhaConta = () => this.pagina.getByRole('region', { name: 'Minha conta' })
  readonly painelMeusSites = () => this.pagina.getByRole('region', { name: 'Meus sites' })

  async abrirMinhaConta() {
    await this.botao('Minha conta').click()
  }

  async abrirMeusSites() {
    await this.botao('Meus sites').click()
  }

  async esperarAbertura() {
    await expect(this.pagina.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  }
}
