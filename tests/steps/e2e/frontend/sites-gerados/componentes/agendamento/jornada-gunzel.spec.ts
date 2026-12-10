import { expect, test } from '@playwright/test'
import { criarSiteGunzelBarber } from '../../../../../../../frontend/sites-gerados/modelos/modelo-gunzel-barber'
import { diaLocal } from '../../../../../../../frontend/sites-gerados/componentes/agendamento/agendamento'

// Jornada do primeiro cliente: o site do Gunzel é publicado e o visitante agenda, vê a mensagem de WhatsApp
// fictícia (nada é enviado), a barbearia confirma, reagenda e cancela. A integração real do WhatsApp fica fora daqui.
test('site do Gunzel publicado: visitante agenda, WhatsApp fictício, painel da barbearia confirma, reagenda e cancela', async ({ request, browser }, testInfo) => {
  test.setTimeout(150_000)
  const email = `gunzel-${Date.now()}@teste.local`
  expect((await request.post('/api/v1/auth/register', { data: { nome: 'Gunzel Barber', email, password: 'senha-segura-123' } })).status()).toBe(202)
  const verificada = await request.post('/api/v1/auth/register/verify', { data: { email, codigo: '123456' } })
  expect(verificada.status()).toBe(200)
  const headers = { Authorization: `Bearer ${(await verificada.json()).accessToken}` }
  const atual = await (await request.get('/api/v1/me/sites/rascunho', { headers })).json()
  const publicado = await request.put(`/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, {
    headers, data: { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website: criarSiteGunzelBarber() }, publicado: true },
  })
  expect(publicado.status(), await publicado.text()).toBe(200)

  const contexto = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1366, height: 844 } })
  const pagina = await contexto.newPage()
  try {
    await pagina.goto(`/p/${atual.endereco}`)
    const site = pagina.frameLocator('iframe.prototype-frame').locator('.site-renderer')
    await expect(site.getByText('GUNZEL BARBER').first()).toBeVisible()
    await expect(site.locator('#gunzel-servicos').getByText('Corte Degradê Navalhado + Freestyle + Barba')).toBeVisible()
    await expect(site.locator('#gunzel-local').getByText(/Rua Lopez Trovão, 302/)).toBeVisible()
    // Instagram: só "Seguir".
    await expect(site.getByRole('link', { name: 'Seguir' })).toHaveAttribute('href', 'https://www.instagram.com/gunzelbarber/')

    // Aparência do protótipo: títulos em Pirata One, servida pelo próprio site.
    await expect(site.locator('h1').first()).toHaveCSS('font-family', /Pirata One/)
    await expect.poll(() => site.evaluate(() => document.fonts.ready.then(() => document.fonts.check('24px "Pirata One"')))).toBe(true)

    const agenda = site.locator('.agenda-demo')
    await expect(agenda).toBeVisible()
    // Serviço sem valor fixo aparece como "Consultar", nunca como R$ 0,00.
    await expect(agenda.getByRole('button', { name: /Corte Degradê \+ Sobrancelha.*Consultar/ })).toBeVisible()
    await expect(agenda.getByRole('button', { name: /R\$ 0,00/ })).toHaveCount(0)
    let dia = new Date(Date.now() + 86_400_000)
    while (new Date(`${diaLocal(dia)}T12:00:00-03:00`).getUTCDay() === 0) dia = new Date(+dia + 86_400_000)
    await agenda.getByRole('button', { name: /Corte Degradê \+ Barba(?! \+)/ }).first().click()
    await agenda.getByRole('button', { name: 'Escolher horário' }).click()
    await agenda.getByLabel('Data', { exact: true }).fill(diaLocal(dia))
    await agenda.getByRole('button', { name: '09:00', exact: true }).click()
    await agenda.getByRole('button', { name: 'Continuar →', exact: true }).click()
    await agenda.getByLabel('Nome para demonstração').fill('Cliente fictício')
    await agenda.getByRole('button', { name: 'Solicitar agendamento' }).click()
    await expect(agenda.getByRole('status')).toContainText('Solicitação registrada')
    await agenda.getByText('Mensagem de WhatsApp', { exact: true }).click()
    // WhatsApp fictício: a mensagem é só montada na tela e o envio é manual (wa.me); nada sai do navegador.
    await expect(agenda.locator('details pre')).toContainText('Cliente fictício')
    await expect(agenda.getByRole('link', { name: 'Abrir WhatsApp (envio manual)' })).toHaveAttribute('href', /^https:\/\/wa\.me\/5551992044739/)
    await expect(agenda.getByText('Simulação local. Nenhuma reserva real ou mensagem automática é enviada.')).toBeVisible()
    await agenda.getByRole('button', { name: /Ver painel demonstrativo/ }).click()
    await agenda.getByRole('button', { name: 'Confirmar horário' }).click()
    await expect(agenda.getByRole('status')).toContainText('Horário confirmado')
    await agenda.getByRole('button', { name: 'Reagendar', exact: true }).click()
    await agenda.getByRole('button', { name: '11:00', exact: true }).click()
    await agenda.getByRole('button', { name: 'Continuar →', exact: true }).click()
    await agenda.getByRole('button', { name: 'Solicitar reagendamento' }).click()
    await expect(agenda.getByRole('status')).toContainText('Reagendamento registrado')
    await pagina.reload()
    await expect(agenda.getByText('Seu agendamento · Aguardando confirmação')).toBeVisible()
    await agenda.getByRole('button', { name: 'Cancelar solicitação' }).click()
    await agenda.getByRole('button', { name: 'Novo agendamento' }).click()
    await agenda.getByRole('button', { name: 'Escolher horário' }).click()
    await expect(agenda.getByRole('button', { name: '11:00', exact: true })).toBeEnabled()

    await pagina.setViewportSize({ width: 390, height: 844 })
    await expect.poll(() => site.evaluate((elemento) => elemento.scrollWidth - elemento.clientWidth)).toBeLessThanOrEqual(2)
    await site.locator('#gunzel-inicio').scrollIntoViewIfNeeded()
    await pagina.screenshot({ path: testInfo.outputPath('gunzel-publicado-mobile.png') })
    await pagina.setViewportSize({ width: 1366, height: 844 })
    await site.locator('#gunzel-agenda').scrollIntoViewIfNeeded()
    await pagina.screenshot({ path: testInfo.outputPath('gunzel-publicado-agenda.png') })
  } finally {
    await contexto.close()
  }
})
