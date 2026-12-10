import type { APIRequestContext } from '@playwright/test'

// Todas as rotas da API ficam sob /api/v1; os testes só informam o caminho que vem depois.
export async function postar(request: APIRequestContext, caminho: string, corpo: unknown) {
  const resposta = await request.post(`/api/v1${caminho}`, { data: corpo })
  return { status: resposta.status(), corpo: (await resposta.json().catch(() => null)) as Record<string, any> | null }
}

export async function consultar(request: APIRequestContext, caminho: string, token?: string) {
  const resposta = await request.get(`/api/v1${caminho}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return { status: resposta.status(), corpo: (await resposta.json().catch(() => null)) as Record<string, any> | null }
}
