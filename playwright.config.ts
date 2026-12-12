import { defineConfig } from '@playwright/test'
import { defineBddConfig } from 'playwright-bdd'

// 3333 é a porta que o front usa para falar com a API em localhost (frontend/compartilhado/chamadas-ao-servidor/ponte-api.js).
const porta = Number(process.env.E2E_PORT ?? 3333)

// Com BASE_URL definida (homologação no Render), testa o ambiente publicado e não sobe nada local.
const urlHomologacao = process.env.BASE_URL

// Features em Gherkin: o bddgen lê tests/features e gera os specs em .features-gen (não versionado).
// Os passos ficam em tests/steps (*.steps.ts) e as fixtures em tests/fixtures. Features marcadas com
// @documentacao descrevem testes que rodam por outro executor (spec.ts ou node:test) e não são geradas.
const pastaDasFeatures = defineBddConfig({
  features: 'tests/features/**/*.feature',
  steps: ['tests/steps/**/*.steps.ts', 'tests/fixtures/index.ts'],
  tags: 'not @documentacao',
})

// Sobe a aplicação inteira (API + front compilado) em memória, sem banco e sem rede externa.
export default defineConfig({
  // 'features' roda os cenários em Gherkin; 'legado' roda os specs que ainda não foram migrados para features.
  projects: [
    { name: 'features', testDir: pastaDasFeatures },
    { name: 'legado', testDir: 'tests/steps/e2e', testMatch: /.*\.spec\.ts/ },
  ],
  timeout: 60_000,
  // O JSON do resultado alimenta a documentação de qualidade (último resultado e evidências de falha).
  reporter: [['list'], ['json', { outputFile: 'test-results/resultado-playwright.json' }]],
  // Sempre abre o navegador (headed) para a pessoa ver o teste rodar; só o CI, que não tem tela, roda sem janela.
  use: { headless: !!process.env.CI, baseURL: urlHomologacao ?? `http://127.0.0.1:${porta}`, actionTimeout: 10_000, trace: 'retain-on-failure' },
  webServer: urlHomologacao ? undefined : {
    // O build é uma etapa anterior (npm run test:e2e:preparar).
    // O prazo abaixo mede somente a inicialização do servidor, não a compilação.
    command: 'npm run test:e2e:server',
    url: `http://127.0.0.1:${porta}/api/v1/health`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: '',
      API_HOST: '127.0.0.1',
      API_PORT: String(porta),
      AUTH_LIMITE_TENTATIVAS: '1000',
      ADMIN_EMAIL: 'admin-e2e@teste.local',
      ADMIN_PASSWORD: 'senha-e2e-da-admin',
      JWT_SECRET: 'segredo-e2e-com-mais-de-trinta-e-dois-caracteres',
    },
  },
})
