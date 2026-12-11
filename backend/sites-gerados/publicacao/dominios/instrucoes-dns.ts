// Instruções de configuração DNS para apresentar ao usuário, conforme o tipo de domínio.
// Não altera registros de e-mail, MX ou outros serviços do domínio do cliente.

import { config } from '../../../compartilhado/configuracao.js'
import type { InstrucoesConfiguracaoDns, RegistroDnsEsperado, TipoDominio } from './tipos-de-dominio.js'

/** Endereço alvo para os registros CNAME (subdomínios) e ALIAS (apex). */
function alvoCname(): string {
  // Em produção, o alvo é o domínio oficial da plataforma.
  // O Render atribui automaticamente o CNAME para o serviço.
  return config.dominioOficial ?? 'prumog3.onrender.com'
}

/** IP de fallback para registros A (apex), quando ALIAS não é suportado. */
const IP_RENDER_APEX = '216.24.57.1'

/**
 * Gera as instruções de DNS para o usuário configurar o domínio no registrador.
 *
 * Para apex (marca.com.br):
 *   - TXT _prumo-verify.marca.com.br → código de verificação
 *   - ALIAS/A @ → alvo do serviço
 *
 * Para subdomínio (www.marca.com.br):
 *   - TXT _prumo-verify.www.marca.com.br → código de verificação
 *   - CNAME www → alvo do serviço
 */
export function instrucoesDns(
  dominio: string,
  tipoDominio: TipoDominio,
  codigoVerificacao: string,
): InstrucoesConfiguracaoDns {
  const registros: RegistroDnsEsperado[] = []

  // 1. Verificação de propriedade (TXT)
  registros.push({
    tipo: 'TXT',
    nome: `_prumo-verify.${tipoDominio === 'apex' ? '' : dominio.replace(/\.[^.]+\.[^.]+$/, '.')}${tipoDominio === 'apex' ? dominio : ''}`.replace(/\.\./, '.'),
    valor: codigoVerificacao,
    instrucao: `Adicione um registro TXT no host _prumo-verify.${dominio} com o valor abaixo. Isso prova que o domínio é seu.`,
  })

  // Corrige o nome do TXT para o formato correto
  registros[0].nome = `_prumo-verify`
  registros[0].instrucao = tipoDominio === 'apex'
    ? `Adicione um registro TXT no host _prumo-verify com o valor abaixo (para o domínio raiz ${dominio}). Isso prova que o domínio é seu.`
    : `Adicione um registro TXT no host _prumo-verify.${dominio.split('.').slice(0, -2).join('.')} com o valor abaixo. Isso prova que o domínio é seu.`

  // Na verdade, para subdomínios, o TXT fica em _prumo-verify.www (para www.marca.com.br)
  if (tipoDominio === 'subdomain') {
    const subdomainPart = dominio.split('.')[0]
    registros[0].nome = `_prumo-verify.${subdomainPart}`
    registros[0].instrucao = `Adicione um registro TXT no host _prumo-verify.${subdomainPart}.${dominio.split('.').slice(1).join('.')} com o valor abaixo. Isso prova que você controla o subdomínio.`
  }

  // 2. Registro de roteamento
  if (tipoDominio === 'apex') {
    // ALIAS/ANAME (preferível) ou A record (fallback)
    registros.push({
      tipo: 'ALIAS',
      nome: '@',
      valor: alvoCname(),
      instrucao: `Adicione um registro ALIAS (ou ANAME) apontando o domínio raiz (${dominio}) para ${alvoCname()}. Se o registrador não suportar ALIAS, use o registro A abaixo.`,
    })
    registros.push({
      tipo: 'A',
      nome: '@',
      valor: IP_RENDER_APEX,
      instrucao: `Caso o registrador não suporte ALIAS/ANAME, adicione um registro A apontando ${dominio} para ${IP_RENDER_APEX}.`,
    })
  } else {
    // CNAME para subdomínio
    const subdomainPart = dominio.split('.')[0]
    registros.push({
      tipo: 'CNAME',
      nome: subdomainPart,
      valor: alvoCname(),
      instrucao: `Adicione um registro CNAME apontando ${subdomainPart}.${dominio.split('.').slice(1).join('.')} para ${alvoCname()}.`,
    })
  }

  return {
    dominio,
    tipoDominio,
    registros,
    documentacaoUrl: 'https://render.com/docs/custom-domains',
  }
}

/**
 * Verifica se um registro TXT de verificação está presente no DNS.
 * Usa DNS over HTTPS (DoH) para não depender de bibliotecas nativas.
 *
 * Retorna true se o registro TXT com o código esperado for encontrado.
 */
export async function verificarRegistroTxt(dominio: string, codigoEsperado: string): Promise<boolean> {
  try {
    const url = `https://dns.google/resolve?name=${encodeURIComponent(dominio)}&type=TXT`
    const response = await fetch(url, {
      headers: { 'Accept': 'application/dns-json' },
      signal: AbortSignal.timeout(10_000),
    })

    if (!response.ok) return false

    const data = await response.json() as { Answer?: Array<{ type: number; data: string }> }
    if (!data.Answer) return false

    // Registros TXT podem vir com aspas
    return data.Answer.some(
      (r) => r.type === 16 && r.data.replace(/"/g, '').trim() === codigoEsperado,
    )
  } catch {
    return false
  }
}

/**
 * Verifica se o registro CNAME ou A está configurado corretamente.
 */
export async function verificarRegistroDns(
  dominio: string,
  tipo: 'CNAME' | 'A',
  valorEsperado: string,
): Promise<boolean> {
  try {
    const dnsType = tipo === 'CNAME' ? 'CNAME' : 'A'
    const url = `https://dns.google/resolve?name=${encodeURIComponent(dominio)}&type=${dnsType}`
    const response = await fetch(url, {
      headers: { 'Accept': 'application/dns-json' },
      signal: AbortSignal.timeout(10_000),
    })

    if (!response.ok) return false

    const data = await response.json() as { Answer?: Array<{ type: number; data: string }> }
    if (!data.Answer) return false

    const typeNum = tipo === 'CNAME' ? 5 : 1
    return data.Answer.some(
      (r) => r.type === typeNum && r.data.replace(/\.$/, '').trim().toLowerCase() === valorEsperado.toLowerCase().replace(/\.$/, ''),
    )
  } catch {
    return false
  }
}
