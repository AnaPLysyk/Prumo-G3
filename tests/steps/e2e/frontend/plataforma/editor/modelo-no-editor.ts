import { expect, type Page } from '@playwright/test'
import type { WebsiteDocument } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'

// O editor não oferece mais modelos completos prontos: ninguém pode escolher o site de outra pessoa.
// Os testes dos modelos gravam o documento no rascunho pela API e recarregam o editor, como uma conta faria ao salvar.
export async function aplicarModeloNoEditor(page: Page, modelo: WebsiteDocument) {
  const endereco = (await page.locator('.site-editor__endereco-atual').innerText()).trim().replace(/^\/(?:p\/)?/, '')
  await page.evaluate(async ({ website, endereco }) => {
    const token = sessionStorage.getItem('portfolio_access_token')
    const cabecalhos = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    const atual = await (await fetch(`/api/v1/me/sites/rascunho?endereco=${endereco}`, { headers: cabecalhos })).json()
    const salvo = await fetch(`/api/v1/me/sites/rascunho?endereco=${endereco}`, {
      method: 'PUT', headers: cabecalhos,
      body: JSON.stringify({ revisaoEsperada: atual.revisao, publicado: false, conteudo: { ...atual.conteudo, website } }),
    })
    if (!salvo.ok) throw new Error('Não foi possível gravar o modelo no rascunho: ' + salvo.status)
  }, { website: modelo, endereco })
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}
