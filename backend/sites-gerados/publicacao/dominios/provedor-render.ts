// Integração com a API do Render para gerenciamento de domínios personalizados.
// Documentação: https://api-docs.render.com/reference/create-custom-domain
//
// Credenciais: RENDER_API_KEY e RENDER_SERVICE_ID devem estar exclusivamente no backend
// (variáveis de ambiente). Nenhum segredo é exposto ao frontend.

import type { DominioDoProvedor, ProvedorHospedagem, StatusVerificacaoDominio, TipoDominio } from './tipos-de-dominio.js'
import { tipoDeDominio } from './validacao-dominio.js'

const BASE_URL = 'https://api.render.com/v1'

interface RenderCustomDomain {
  id: string
  name: string
  domainType: 'apex' | 'subdomain'
  publicSuffix: string
  redirectForName: string | null
  verificationStatus: 'verified' | 'unverified'
  server?: {
    name: string
  }
  createdAt: string
}

interface RenderError {
  message?: string
  error?: string
}

function mapearStatus(status: string): StatusVerificacaoDominio {
  return status === 'verified' ? 'verificado' : 'pendente'
}

function mapearDominioDoRender(raw: RenderCustomDomain): DominioDoProvedor {
  return {
    id: raw.id,
    nome: raw.name,
    tipoDominio: raw.domainType === 'apex' ? 'apex' : 'subdomain',
    statusVerificacao: mapearStatus(raw.verificationStatus),
    servidorAlvo: raw.server?.name,
    criadoEm: raw.createdAt,
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const apiKey = process.env.RENDER_API_KEY
  if (!apiKey) {
    throw new Error('RENDER_API_KEY não configurada. Configure a variável de ambiente para usar domínios personalizados.')
  }

  const url = `${BASE_URL}${path}`
  const headers: Record<string, string> = {
    'Authorization': `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  if (response.status === 204) {
    return undefined as T
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const err = data as RenderError
    const message = err?.message || err?.error || `Render API retornou ${response.status}`
    throw new Error(`RENDER_API_ERROR:${response.status}:${message}`)
  }

  return data as T
}

/**
 * Provedor de hospedagem Render.
 *
 * Usa a API REST do Render para criar, verificar e remover domínios personalizados
 * no serviço configurado (RENDER_SERVICE_ID). O certificado SSL é provisionado
 * automaticamente pelo Render após a verificação DNS.
 */
export function provedorRender(): ProvedorHospedagem {
  const serviceId = () => {
    const id = process.env.RENDER_SERVICE_ID
    if (!id) throw new Error('RENDER_SERVICE_ID não configurado.')
    return id
  }

  return {
    nome: 'render',

    async criarDominio(nome: string): Promise<DominioDoProvedor> {
      const raw = await request<RenderCustomDomain>(
        'POST',
        `/services/${serviceId()}/custom-domains`,
        { name: nome },
      )
      return mapearDominioDoRender(raw)
    },

    async buscarDominio(idOuNome: string): Promise<DominioDoProvedor | undefined> {
      try {
        const raw = await request<RenderCustomDomain>(
          'GET',
          `/services/${serviceId()}/custom-domains/${encodeURIComponent(idOuNome)}`,
        )
        return mapearDominioDoRender(raw)
      } catch (err) {
        if (err instanceof Error && err.message.includes('RENDER_API_ERROR:404')) {
          return undefined
        }
        throw err
      }
    },

    async listarDominios(): Promise<DominioDoProvedor[]> {
      const dominios: DominioDoProvedor[] = []
      let cursor: string | undefined

      // Paginação: o Render retorna no máximo 100 por página.
      do {
        const params = new URLSearchParams({ limit: '100' })
        if (cursor) params.set('cursor', cursor)

        const raw = await request<RenderCustomDomain[]>(
          'GET',
          `/services/${serviceId()}/custom-domains?${params}`,
        )

        // O Render devolve um array direto ou um objeto com { data, cursor }
        if (Array.isArray(raw)) {
          dominios.push(...raw.map(mapearDominioDoRender))
          cursor = undefined
        } else {
          cursor = undefined // Simplificação: trata a resposta como array
          dominios.push(...(raw as unknown as { data: RenderCustomDomain[] }).data.map(mapearDominioDoRender))
        }
      } while (cursor)

      return dominios
    },

    async removerDominio(idOuNome: string): Promise<void> {
      await request<void>(
        'DELETE',
        `/services/${serviceId()}/custom-domains/${encodeURIComponent(idOuNome)}`,
      )
    },

    async verificarDominio(idOuNome: string): Promise<DominioDoProvedor> {
      // O Render não tem endpoint dedicado de "verify" na API pública.
      // A verificação acontece automaticamente quando os registros DNS estão corretos.
      // Fazemos um GET para obter o status atual.
      const raw = await request<RenderCustomDomain>(
        'GET',
        `/services/${serviceId()}/custom-domains/${encodeURIComponent(idOuNome)}`,
      )
      return mapearDominioDoRender(raw)
    },
  }
}

/**
 * Provedor em memória para testes e desenvolvimento local.
 * Não faz chamadas HTTP; simula o comportamento do provedor.
 */
export function provedorEmMemoria(): ProvedorHospedagem {
  const dominios = new Map<string, DominioDoProvedor>()
  let counter = 0

  return {
    nome: 'memoria',

    async criarDominio(nome: string): Promise<DominioDoProvedor> {
      if (dominios.has(nome)) {
        throw new Error(`RENDER_API_ERROR:409:Domínio ${nome} já existe no provedor.`)
      }
      counter++
      const dominio: DominioDoProvedor = {
        id: `cd-mem-${counter.toString().padStart(6, '0')}`,
        nome,
        tipoDominio: tipoDeDominio(nome),
        statusVerificacao: 'pendente',
        servidorAlvo: 'meu-servico.onrender.com',
        ipAlvo: '216.24.57.1',
        criadoEm: new Date().toISOString(),
      }
      dominios.set(nome, dominio)
      return dominio
    },

    async buscarDominio(idOuNome: string): Promise<DominioDoProvedor | undefined> {
      // Busca por nome ou por ID
      for (const d of dominios.values()) {
        if (d.nome === idOuNome || d.id === idOuNome) return { ...d }
      }
      return undefined
    },

    async listarDominios(): Promise<DominioDoProvedor[]> {
      return [...dominios.values()].map(d => ({ ...d }))
    },

    async removerDominio(idOuNome: string): Promise<void> {
      for (const [nome, d] of dominios.entries()) {
        if (d.nome === idOuNome || d.id === idOuNome) {
          dominios.delete(nome)
          return
        }
      }
    },

    async verificarDominio(idOuNome: string): Promise<DominioDoProvedor> {
      for (const [nome, d] of dominios.entries()) {
        if (d.nome === idOuNome || d.id === idOuNome) {
          // Simula verificação bem-sucedida (em testes)
          d.statusVerificacao = 'verificado'
          dominios.set(nome, d)
          return { ...d }
        }
      }
      throw new Error(`RENDER_API_ERROR:404:Domínio ${idOuNome} não encontrado no provedor.`)
    },
  }
}

/**
 * Seleciona o provedor conforme o ambiente.
 * - Produção/homologação: Render (requer RENDER_API_KEY e RENDER_SERVICE_ID).
 * - Desenvolvimento/testes: provedor em memória.
 */
export function criarProvedorHospedagem(): ProvedorHospedagem {
  if (process.env.RENDER_API_KEY && process.env.RENDER_SERVICE_ID) {
    return provedorRender()
  }
  return provedorEmMemoria()
}
