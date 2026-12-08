import { defineConfig } from '@playwright/test'

// 3333 é a porta que o front usa para falar com a API em localhost (frontend/compartilhado/ponte-api.js).
const porta = Number(process.env.E2E_PORT ?? 3333)

// Com BASE_URL definida (homologação no Render), testa o ambiente publicado e não sobe nada local.
const urlHomologacao = process.env.BASE_URL

// Sobe a aplicação inteira (API + front compilado) em memória, sem banco e sem rede externa.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  use: { baseURL: urlHomologacao ?? `http://127.0.0.1:${porta}`, actionTimeout: 10_000, trace: 'retain-on-failure' },
  webServer: urlHomologacao ? undefined : {
    command: 'npm run build && npm run test:e2e:server',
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
