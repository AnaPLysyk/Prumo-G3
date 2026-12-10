import { expect, test } from '@playwright/test'
import { CODIGO_DE_EMAIL_DE_TESTE, SENHA_PADRAO, gerarEmailDeTeste } from '../../../../../utils/autenticacao/conta-de-teste'
import {
  conferirAparelhoLimpoDepoisDeSair,
  conferirArquivosPublicosSemSegredo,
  conferirCabecalhosDeSeguranca,
  conferirNadaSensivelNoNavegador,
  observarRede,
} from '../../../../../utils/autenticacao/exposicao-no-navegador'

// O front-end não pode exibir nem guardar o que não deve: senha, segredos, dados internos ou o que a pessoa escreveu
// depois que ela sai. As regras ficam em tests/utils/autenticacao/exposicao-no-navegador.ts e valem também na homologação.
test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(120_000)

test('nada sensível fica visível no navegador, na rede nem no aparelho depois de sair', async ({ page, request, baseURL }) => {
  const rede = observarRede(page)
  const email = gerarEmailDeTeste('exposicao')
  const textoEscrito = `Texto privado ${Date.now()}`

  await conferirCabecalhosDeSeguranca(request, baseURL!)
  await conferirArquivosPublicosSemSegredo(page, request)

  await page.goto('/')
  await expect(page.getByLabel('Senha')).toHaveAttribute('type', 'password')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill('Pessoa Reservada')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(SENHA_PADRAO)
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill(CODIGO_DE_EMAIL_DE_TESTE)
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })

  const marca = page.locator('.site-renderer__marca > .site-editavel')
  await page.getByRole('region', { name: 'Modelos prontos' }).getByRole('button', { name: /^Cardápio/ }).first().click()
  await marca.click()
  await marca.fill(textoEscrito)
  await marca.evaluate((elemento) => (elemento as HTMLElement).blur())
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Rascunho salvo' })).toBeVisible()

  await conferirNadaSensivelNoNavegador(page, rede, SENHA_PADRAO)

  await page.getByRole('button', { name: 'Minha conta' }).click()
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.locator('.site-editor')).toHaveCount(0)
  await conferirAparelhoLimpoDepoisDeSair(page, textoEscrito)

  // Entrando de novo com e-mail e senha o resultado é o mesmo: a senha só viaja no corpo do login.
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(SENHA_PADRAO)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  await conferirNadaSensivelNoNavegador(page, rede, SENHA_PADRAO)
})
