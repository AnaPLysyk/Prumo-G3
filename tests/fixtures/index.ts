import type { Page } from '@playwright/test'
import { createBdd, test as base } from 'playwright-bdd'
import { TelaDeAcesso } from '../pom/plataforma/autenticacao/TelaDeAcesso'
import { AreaLogada } from '../pom/plataforma/autenticacao/AreaLogada'

// Conta criada pela API para o cenário e guardada aqui para os passos seguintes.
export type ContaDoCenario = { email: string; senha: string; token: string }

type Fixtures = {
  conta: ContaDoCenario
  // Abas abertas no mesmo navegador, pelo nome que o cenário usa ("primeira", "segunda"...).
  abas: Map<string, Page>
  // Quantas vezes o navegador chegou a chamar a rota de login (cenários que provam que nada foi enviado).
  chamadasDeLogin: { total: number }
  // Anotações do cenário: o que um passo guarda para o passo seguinte conferir (token, chamadas, e-mail...).
  memoria: Record<string, any>
  telaDeAcesso: TelaDeAcesso
  areaLogada: AreaLogada
}

export const test = base.extend<Fixtures>({
  conta: async ({}, use) => { await use({ email: '', senha: '', token: '' }) },
  abas: async ({ page }, use) => { await use(new Map([['primeira', page]])) },
  chamadasDeLogin: async ({}, use) => { await use({ total: 0 }) },
  memoria: async ({}, use) => { await use({}) },
  telaDeAcesso: async ({ page }, use) => { await use(new TelaDeAcesso(page)) },
  areaLogada: async ({ page }, use) => { await use(new AreaLogada(page)) },
})

// Os passos das features usam estes nomes em português.
export const { Given: Dado, When: Quando, Then: Entao } = createBdd(test)
