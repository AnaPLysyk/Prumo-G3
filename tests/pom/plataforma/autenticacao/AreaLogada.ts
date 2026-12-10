import { expect, type Page } from '@playwright/test'

// O que a pessoa vê depois de entrar: o editor e o menu "Minha conta".
export class AreaLogada {
  constructor(readonly pagina: Page) {}

  readonly editor = () => this.pagina.locator('.site-editor')

  async esperarEditorAberto() {
    await expect(this.editor()).toBeVisible({ timeout: 20_000 })
  }

  async sair() {
    await this.pagina.getByRole('button', { name: 'Minha conta' }).click()
    await this.pagina.getByRole('button', { name: 'Sair' }).click()
  }
}
