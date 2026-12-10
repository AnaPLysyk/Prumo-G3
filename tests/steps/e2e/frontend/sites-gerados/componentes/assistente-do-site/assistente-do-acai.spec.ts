import { expect, test, type Page } from '@playwright/test'
import { criarSiteMvpAcai } from '../../../../../../../frontend/sites-gerados/modelos/modelo-mvp-acai.ts'
import { criarFluxosDoAcai, criarIdentidadeDoAcai } from '../../../../../../../backend/sites-gerados/modelos-e-exemplos/assistente-do-acai.ts'

// Cliente × assistente no site público da MVP Açaí: o assistente publicado responde de forma coerente com o cardápio.
// Evidências em test-results/assistente-do-acai/.

test.setTimeout(120_000)
const pasta = 'test-results/assistente-do-acai'
const WHATSAPP = '5551989368842'

async function api(page: Page, token: string | null, metodo: string, caminho: string, corpo?: unknown) {
  return page.evaluate(async ({ token, metodo, caminho, corpo }) => {
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    return { status: resposta.status, json: await resposta.json().catch(() => null) as Record<string, any> | null }
  }, { token, metodo, caminho, corpo })
}

// Publica o site da MVP Açaí e o assistente de pré-atendimento numa conta nova, pela API real.
async function publicarLojaComAssistente(page: Page) {
  await page.goto('/')
  const email = `acai.${Date.now()}@teste.local`
  await api(page, null, 'POST', '/auth/register', { nome: 'Dona da Loja', email, password: 'senha-segura-123' })
  const verificada = await api(page, null, 'POST', '/auth/register/verify', { email, codigo: '123456' })
  const token = verificada.json!.accessToken as string
  const atual = await api(page, token, 'GET', '/me/sites/rascunho')
  const salvoSite = await api(page, token, 'PUT', '/me/sites/rascunho', {
    revisaoEsperada: atual.json!.revisao, publicado: true,
    conteudo: { ...atual.json!.conteudo, website: criarSiteMvpAcai(WHATSAPP) },
  })
  expect(salvoSite.status).toBe(200)
  const rascunho = await api(page, token, 'GET', '/me/assistant')
  const salvoAssistente = await api(page, token, 'PUT', '/me/assistant', {
    revisaoEsperada: rascunho.json!.revisao,
    identidade: criarIdentidadeDoAcai(WHATSAPP),
    conhecimentos: [], fluxos: criarFluxosDoAcai(WHATSAPP), testes: [], enabled: true, usePortfolioKnowledge: false,
  })
  expect(salvoAssistente.status).toBe(200)
  const publicado = await api(page, token, 'POST', '/me/assistant/publish', { revisaoEsperada: salvoAssistente.json!.revisao })
  expect(publicado.status).toBe(200)
  return (await api(page, token, 'GET', '/me/sites/rascunho')).json!.endereco as string
}

test('o cliente conversa com o assistente da loja e as respostas batem com o cardápio', async ({ page, browser }) => {
  const endereco = await publicarLojaComAssistente(page)

  const visitante = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const publica = await visitante.newPage()
  await publica.goto(`/p/${endereco}`)
  const site = publica.frameLocator('iframe.prototype-frame')

  // O ícone do assistente é o de açaí.
  const abrir = site.getByRole('button', { name: 'Abrir Assistente MVP Açaí' })
  await expect(abrir).toBeVisible({ timeout: 20_000 })
  await expect(abrir.locator('img')).toHaveAttribute('src', /avatar-acai\.svg/)
  await abrir.click()
  await expect(site.getByText(/Eu sou o assistente da MVP Açaí/)).toBeVisible()

  const perguntar = async (texto: string, esperado: string[]) => {
    await site.getByLabel('Sua pergunta').fill(texto)
    await site.getByRole('button', { name: 'Enviar' }).click()
    const mensagens = site.locator('.assistente-do-site__mensagem--assistente')
    await expect(mensagens.last()).toContainText(esperado[0], { timeout: 15_000 })
    const resposta = await mensagens.last().innerText()
    for (const trecho of esperado) expect(resposta, `${texto} -> ${trecho}`).toContain(trecho)
  }

  await perguntar('Quanto custa o açaí?', ['R$ 17,00', 'R$ 22,00', 'R$ 28,00'])
  await perguntar('Quais os combos?', ['Combo Casal', 'R$ 40,00', 'Combo Família 01', 'R$ 54,99'])
  await perguntar('Qual tamanho é melhor para duas pessoas?', ['Combo Casal', 'R$ 40,00'])
  await perguntar('Tem nutella?', ['R$ 8,90'])
  await perguntar('Me sugere um copo montado', ['R$ 22,00', 'R$ 30,90'])
  await perguntar('A entrega é grátis?', ['entrega é grátis'])
  await perguntar('Quero falar com um atendente', ['(51) 98936-8842', 'wa.me/5551989368842'])
  await perguntar('Quanto custa a pizza?', ['não sei responder', '(51) 98936-8842'])
  await publica.screenshot({ path: `${pasta}/conversa-com-o-cliente.png` })

  // As respostas com lista aparecem em linhas separadas, não coladas.
  await perguntar('Quais os combos?', ['Nossos combos'])
  const linhas = await site.locator('.assistente-do-site__mensagem--assistente').last().evaluate((elemento) => getComputedStyle(elemento).whiteSpace)
  expect(linhas).toBe('pre-line')
  await visitante.close()
})
