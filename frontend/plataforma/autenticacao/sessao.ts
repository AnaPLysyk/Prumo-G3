/// <reference types="vite/client" />
import type { WebsiteDocument } from '../../sites-gerados/documento-do-site/modelo-site'

// Fala com a API e guarda a sessão na mesma chave que o editor (frontend/compartilhado/chamadas-ao-servidor/ponte-api.js) já usa.
import { api, origemApi } from '../../compartilhado/chamadas-ao-servidor/origem-da-api'
import { enderecoComFormatoValido } from '../../../backend/sites-gerados/publicacao/endereco-publico'
export { api }

export interface MeuPortfolio {
  id: string
  endereco: string
  publicado: boolean
  emExemplos: boolean
  revisao: number
  // O rascunho já difere da versão que o visitante vê?
  alteracoesNaoPublicadas: boolean
  conteudo: PortfolioConteudo
  // Endereços antigos que continuam abrindo este site (aliases criados nas trocas de endereço).
  enderecosAnteriores?: string[]
}

export interface PortfolioConteudo extends Record<string, unknown> {
  website?: WebsiteDocument
  profile?: { name?: string; location?: string; email?: string; whatsapp?: string; github?: string; linkedin?: string; photoUrl?: string }
  prototypeState?: Record<string, string>
}

export interface ExemploDeSite {
  endereco: string
  titulo: string
  tipo: string | null
  destaque: boolean
  // Sites com o mesmo dono aparecem juntos, num carrossel.
  dono: string
  atualizadoEm: string
}

export interface SessaoAtiva {
  id: string
  criadoEm: string
  expiraEm: string
  atual: boolean
}

// ---------- Sessão de 2 horas ----------
// O token da API vale 2 horas. A sessão fica guardada também no navegador (localStorage), então fechar a aba, abrir outra
// ou voltar mais tarde NÃO pede login de novo: só pede se a pessoa clicou em "Sair" ou se as 2 horas passaram.
// Todo o resto do app continua lendo o token do sessionStorage; aqui só o devolvemos para lá ao abrir uma aba nova.
const CHAVE_DA_SESSAO_SALVA = 'prumo_sessao'
// Habilitação gradual no build; o ambiente Vite com API em outra origem mantém Bearer.
const modoHttp = import.meta.env.VITE_PRUMO_SESSAO_HTTP === 'true' && !origemApi
const CHAVE_REFERENCIA = 'portfolio_session_ref'
const referenciaHttp = (valor:string|null) => valor?.match(/^http:([a-f0-9-]{36}):(\d+)$/i)
const referenciaAtual = () => sessionStorage.getItem(CHAVE_REFERENCIA) ?? sessionStorage.getItem('portfolio_access_token')
const removerReferencia = () => {
  sessionStorage.removeItem(CHAVE_REFERENCIA)
  sessionStorage.removeItem('portfolio_access_token')
}

// Momento (em ms) em que o token vence, lido do próprio token (claim exp). Sem exp, nunca considera vencido.
function vencimentoDoToken(token: string | null): number | null {
  try {
    if (token?.startsWith('http:')) return Number(referenciaHttp(token)?.[2] ?? 0)
    const carga = token?.split('.')[1]
    if (!carga) return null
    const json = JSON.parse(atob(carga.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof json.exp === 'number' ? json.exp * 1000 : null
  } catch {
    return null
  }
}

const tokenVencido = (token: string | null) => {
  const vencimento = vencimentoDoToken(token)
  return vencimento !== null && vencimento <= Date.now()
}

function guardarSessaoNoNavegador(token: string, usuario: string) {
  try { localStorage.setItem(CHAVE_DA_SESSAO_SALVA, JSON.stringify(referenciaHttp(token) ? { referencia: token, usuario } : { token, usuario })) } catch { /* sem armazenamento: vale só nesta aba */ }
}

function esquecerSessaoDoNavegador() {
  try { localStorage.removeItem(CHAVE_DA_SESSAO_SALVA) } catch { /* nada a esquecer */ }
}

// Aba nova (ou navegador reaberto): se há sessão guardada e ela não venceu, continua logada; vencida, é descartada.
export function restaurarSessaoSalva() {
  if (referenciaAtual()) return
  try {
    const salva = JSON.parse(localStorage.getItem(CHAVE_DA_SESSAO_SALVA) ?? 'null') as { token?: string; referencia?: string; usuario?: string } | null
    if (!salva) return
    const ref = salva.referencia ?? salva.token
    if (typeof ref === 'string' && !tokenVencido(ref)) {
      sessionStorage.setItem(referenciaHttp(ref) ? CHAVE_REFERENCIA : 'portfolio_access_token', ref)
      sessionStorage.setItem('portfolio_user', salva.usuario ?? '{}')
    } else {
      esquecerSessaoDoNavegador()
    }
  } catch {
    esquecerSessaoDoNavegador()
  }
}
restaurarSessaoSalva()

// A saída explícita ou troca da sessão compartilhada invalida a sessão antiga
// nas outras abas, sem apagar a sessão mais recente de outra conta.
window.addEventListener('storage', (evento) => {
  if (evento.storageArea !== localStorage || evento.key !== CHAVE_DA_SESSAO_SALVA || !evento.oldValue) return
  try {
    const anterior = JSON.parse(evento.oldValue)
    const atual = referenciaAtual()
    if (!atual || (anterior?.referencia ?? anterior?.token) !== atual) return
    const nova = evento.newValue ? JSON.parse(evento.newValue) : null
    if ((nova?.referencia ?? nova?.token) === atual) return
    removerReferencia()
    sessionStorage.removeItem('portfolio_user')
    // O vigia da área autenticada fecha o editor; o rascunho por conta é preservado.
  } catch { /* armazenamento inválido: não adotar dados de outra aba */ }
})

export const temSessao = () => {
  const token = referenciaAtual()
  if (!token) return false
  // Passou das 2 horas: encerra a sessão aqui mesmo, sem esperar a API recusar.
  if (tokenVencido(token)) {
    limparSessaoLocal()
    return false
  }
  return true
}

export const cabecalho = (): Record<string, string> => {
  const ref = referenciaAtual()
  const http = referenciaHttp(ref)
  if (http) return { 'X-Prumo-Session':'cookie', 'X-Prumo-Session-Id':http[1] }
  return ref ? { Authorization: 'Bearer '+ref } : {}
}

const limparCacheDoPortfolio = () => {
  for (let indice = localStorage.length - 1; indice >= 0; indice -= 1) {
    const chave = localStorage.key(indice)
    if (chave?.startsWith('ana_portfolio_') || chave?.startsWith('ana-portfolio:')) {
      localStorage.removeItem(chave)
    }
  }
}

export const mensagemDeErro = async (resposta: Response) => {
  if (resposta.status === 401 && /\/api\/v1\/(?:me|admin)\//.test(resposta.url)) {
    window.dispatchEvent(new Event('prumo-sessao-invalida'))
    return 'Sua sessão expirou ou suas permissões mudaram. Entre novamente para continuar.'
  }
  const corpo = await resposta.json().catch(() => ({}))
  return corpo.message || 'Não foi possível concluir. Tente novamente.'
}

const solicitar = async (caminho: string, dados: Record<string, string | boolean>, autenticada = false) => {
  // Operacoes de envio de e-mail podem depender de um provedor externo.
  // Nao repetir POST automaticamente: o servidor pode ter processado a tentativa.
  // No plano gratuito do Render o servidor "dorme" e leva até ~1 min para acordar (API + banco);
  // um prazo curto transformava essa espera normal em erro para quem tentava entrar.
  const limite = ['/auth/register', '/auth/login/code', '/auth/password/forgot'].includes(caminho) ? 60_000 : 45_000
  const controle = new AbortController()
  const prazo = window.setTimeout(() => controle.abort(), limite)
  let resposta: Response
  try {
    resposta = await fetch(api(caminho), {
      method: 'POST',
      signal: controle.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(autenticada ? cabecalho() : {}),
        ...(modoHttp && ['/auth/login','/auth/register/verify','/auth/login/code/verify','/auth/google/session','/auth/mfa/verify'].includes(caminho) ? { 'X-Prumo-Session':'cookie' } : {}),
      },
      body: JSON.stringify(dados),
    })
    // Mantem o prazo ativo ate o corpo chegar, mesmo se os headers ja chegaram.
    await resposta.clone().arrayBuffer()
  } catch {
    if (controle.signal.aborted) throw new Error('O servidor demorou para responder. Confira sua conexão e tente novamente.')
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  } finally {
    window.clearTimeout(prazo)
  }
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta
}

export class MfaPendente extends Error {
  constructor(readonly desafio: string, readonly email: string) {
    super('Confirme o código do aplicativo autenticador.')
  }
}

interface SessaoDaApi {
  mfaPendente?: boolean
  desafio?: string
  email?: string
  accessToken?: string
  tokenType?: 'Bearer'|'Cookie'
  sessionId?: string
  expiresAt?: string
  usuario: { email: string; id?: string }
}

const guardarSessao = async (resposta: Response): Promise<SessaoDaApi> => {
  const sessao = await resposta.json() as SessaoDaApi
  if (sessao.mfaPendente === true && typeof sessao.desafio === 'string' && typeof sessao.email === 'string') {
    throw new MfaPendente(sessao.desafio, sessao.email)
  }
  // As chaves do protótipo ainda são compartilhadas pelo navegador. Remove o
  // perfil anterior antes de montar o iframe da nova sessão.
  limparCacheDoPortfolio()
  const ref = sessao.tokenType === 'Cookie'
    ? 'http:' + sessao.sessionId + ':' + Date.parse(sessao.expiresAt ?? '')
    : sessao.accessToken
  if (!ref || (modoHttp && !referenciaHttp(ref)) || tokenVencido(ref)) throw new Error('Não foi possível estabelecer uma sessão segura.')
  removerReferencia()
  sessionStorage.setItem(referenciaHttp(ref) ? CHAVE_REFERENCIA : 'portfolio_access_token', ref)
  sessionStorage.setItem('portfolio_user', JSON.stringify(sessao.usuario ?? {}))
  guardarSessaoNoNavegador(ref, JSON.stringify(sessao.usuario ?? {}))
  return sessao
}

export async function confirmarMfa(desafio: string, codigo: string, recuperacao = false) {
  await guardarSessao(await solicitar('/auth/mfa/verify', { desafio, codigo, recuperacao }))
}

// No plano gratuito o servidor e o banco dormem quando ninguém usa. A primeira chamada leva alguns segundos para acordá-los.
// Pedir isso assim que a tela de acesso abre faz o despertar acontecer enquanto a pessoa digita os dados.
export function acordarServidor() {
  void fetch(api('/health/ready'), { cache: 'no-store' }).catch(() => undefined)
}

export async function entrar(email: string, senha: string) {
  const resposta = await solicitar('/auth/login', { email: email.trim().toLowerCase(), password: senha })
  await guardarSessao(resposta)
}

export async function criarConta(nome: string, email: string, senha: string) {
  await solicitar('/auth/register', {
    nome: nome.trim(),
    email: email.trim().toLowerCase(),
    password: senha,
  })
}

export async function confirmarCadastro(email: string, codigo: string) {
  const resposta = await solicitar('/auth/register/verify', { email: email.trim().toLowerCase(), codigo })
  await guardarSessao(resposta)
}

export async function solicitarCodigoLogin(email: string) {
  await solicitar('/auth/login/code', { email: email.trim().toLowerCase() })
}

export async function entrarComCodigo(email: string, codigo: string) {
  const resposta = await solicitar('/auth/login/code/verify', { email: email.trim().toLowerCase(), codigo })
  await guardarSessao(resposta)
}

export async function solicitarRedefinicaoSenha(email: string) {
  await solicitar('/auth/password/forgot', { email: email.trim().toLowerCase() })
}

export async function redefinirSenha(email: string, codigo: string, senhaNova: string) {
  const resposta = await solicitar('/auth/password/reset', {
    email: email.trim().toLowerCase(),
    codigo,
    senhaNova,
  })
  return resposta.json() as Promise<{ message: string; notificationSent: boolean }>
}

export async function trocarTicketGoogle(ticket: string) {
  const resposta = await solicitar('/auth/google/session', { ticket })
  const sessao = await guardarSessao(resposta)
  return sessao.usuario
}

export async function iniciarLoginGoogle() {
  const resposta = await solicitar('/auth/google/start', {})
  const corpo = await resposta.json()
  if (typeof corpo.authorizationUrl !== 'string') {
    throw new Error('O serviço não retornou o endereço de autorização Google.')
  }
  return corpo.authorizationUrl
}

export async function iniciarVinculacaoGoogle() {
  const resposta = await fetch(api('/auth/google/link'), {
    method: 'POST',
    headers: cabecalho(),
  }).catch(() => {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  const corpo = await resposta.json()
  if (typeof corpo.authorizationUrl !== 'string') {
    throw new Error('O serviço não retornou o endereço de autorização Google.')
  }
  return corpo.authorizationUrl
}

export async function listarSessoes(): Promise<SessaoAtiva[]> {
  const resposta = await fetch(api('/auth/sessions'), { headers: cabecalho(), cache: 'no-store' }).catch(() => {
    throw new Error('Não foi possível consultar as sessões. Tente novamente.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json()
}

export async function revogarSessao(id: string) {
  const resposta = await fetch(api(`/auth/sessions/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: cabecalho(),
  }).catch(() => {
    throw new Error('Não foi possível encerrar a sessão. Tente novamente.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
}

export async function alterarSenha(senhaAtual: string, senhaNova: string) {
  const resposta = await fetch(api('/auth/password'), {
    method: 'PUT',
    headers: { ...cabecalho(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ senhaAtual, senhaNova }),
  }).catch(() => {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json() as Promise<{ message: string; notificationSent: boolean }>
}

export interface MinhaConta { id?: string; nome: string; email: string; papel: string }

export async function buscarMinhaConta(): Promise<MinhaConta> {
  const resposta = await fetch(api('/auth/me'), { headers: cabecalho(), cache: 'no-store' }).catch(() => {
    throw new Error('Não foi possível consultar os dados da conta. Tente novamente.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json()
}

export async function atualizarNomeDaConta(nome: string): Promise<MinhaConta> {
  const resposta = await fetch(api('/auth/account'), {
    method: 'PATCH',
    headers: { ...cabecalho(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome }),
  }).catch(() => {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json()
}

export async function excluirMinhaConta(confirmacaoEmail: string) {
  const resposta = await fetch(api('/auth/account'), {
    method: 'DELETE',
    headers: { ...cabecalho(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmacaoEmail }),
  }).catch(() => {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  esquecerRascunhosDoAparelho()
}

export function limparSessaoLocal() {
  removerReferencia()
  sessionStorage.removeItem('portfolio_user')
  esquecerSessaoDoNavegador()
  limparCacheDoPortfolio()
}

// Rascunhos e preferências do editor ficam no aparelho para a pessoa não perder o que escreveu se a conexão cair
// ou a sessão expirar. Quando ela sai de propósito (ou apaga a conta) eles também somem: quem usar o mesmo
// computador depois não pode ler, pelo DevTools, o que foi escrito.
const esquecerRascunhosDoAparelho = () => {
  for (let indice = localStorage.length - 1; indice >= 0; indice -= 1) {
    const chave = localStorage.key(indice)
    if (chave?.startsWith('prumo-rascunho:') || chave?.startsWith('prumo-editor-preferencias:')) localStorage.removeItem(chave)
  }
}

export function sair() {
  const cabecalhoAtual = temSessao() ? cabecalho() : undefined
  // Sair do navegador não depende da rede: primeiro removemos token e caches locais,
  // depois tentamos revogar a sessão no servidor com o cabeçalho capturado acima.
  limparSessaoLocal()
  esquecerRascunhosDoAparelho()
  if (!cabecalhoAtual) {
    return Promise.resolve(true)
  }
  return fetch(api('/auth/logout'), { method: 'POST', headers: cabecalhoAtual })
    .then((resposta) => resposta.ok)
    .catch(() => false)
}

// Sem endereço, a API devolve o site principal (o mais antigo) da conta.
const consultaDoSite = (endereco?: string) => (endereco ? `?endereco=${encodeURIComponent(endereco)}` : '')

// A API não respondeu (rede caiu, Render dormindo, banco fora). Não é erro de login: quem recebe isto
// NÃO deve desconectar a pessoa nem apagar nada, só avisar e tentar de novo.
export class ServicoIndisponivelError extends Error {
  constructor(mensagem = 'O serviço está temporariamente indisponível. Suas alterações continuam guardadas neste aparelho.') {
    super(mensagem)
    this.name = 'ServicoIndisponivelError'
  }
}

// Outra aba, aparelho ou pessoa (com autorização) salvou o site depois que esta edição começou.
export class ConflitoDeRevisaoError extends Error {
  constructor() {
    super('Este site foi alterado em outro lugar depois que você começou a editar.')
    this.name = 'ConflitoDeRevisaoError'
  }
}

// Espera antes de tentar de novo depois de uma falha de conexão: 5 s, 10 s, 20 s, 40 s e no máximo 60 s.
// Depois de TENTATIVAS_AUTOMATICAS a tela para de insistir e deixa o botão "Tentar de novo" com a pessoa.
export const TENTATIVAS_AUTOMATICAS = 6
export const esperaDaTentativa = (tentativa: number) => Math.min(5_000 * 2 ** (tentativa - 1), 60_000)

const respostaIndisponivel = (resposta: Response) => resposta.status >= 500

// Devolve null só quando a API respondeu que não há site para esta sessão (401, 403, 404).
// Falha de rede e erro 5xx lançam ServicoIndisponivelError.
export async function buscarMeuPortfolio(endereco?: string): Promise<MeuPortfolio | null> {
  // Formato canônico do endereço (endereco-publico.ts): qualquer outro valor não pode ser de site nenhum.
  if (endereco && !enderecoComFormatoValido(endereco)) return null
  const resposta = await fetch(api(`/me/sites/rascunho${consultaDoSite(endereco)}`), { headers: cabecalho(), cache: 'no-store' }).catch(() => {
    throw new ServicoIndisponivelError()
  })
  if (respostaIndisponivel(resposta)) throw new ServicoIndisponivelError()
  if (!resposta.ok) return null
  const portfolio = await resposta.json()
  return {
    id: portfolio.id,
    endereco: portfolio.endereco,
    publicado: portfolio.publicado,
    emExemplos: portfolio.emExemplos !== false,
    revisao: portfolio.revisao,
    alteracoesNaoPublicadas: portfolio.alteracoesNaoPublicadas !== false,
    conteudo: portfolio.conteudo,
    enderecosAnteriores: portfolio.enderecosAnteriores ?? [],
  }
}

// Id da conta logada, lido do próprio token (sem rede): isola o rascunho local de cada conta.
export function idDaContaLogada(): string | null {
  try {
    const token = referenciaAtual()
    if (referenciaHttp(token)) {
      const usuario = JSON.parse(sessionStorage.getItem('portfolio_user') ?? '{}')
      return typeof usuario.id === 'string' ? usuario.id : null
    }
    const carga = token?.split('.')[1]
    if (!carga) return null
    const json = JSON.parse(atob(carga.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof json.usuarioId === 'string' ? json.usuarioId : null
  } catch {
    return null
  }
}

// O site existe, mas o acesso público está suspenso (período gratuito vencido ou suspensão manual).
// A página do visitante mostra apenas uma mensagem neutra, sem dados da conta.
export class SiteSuspensoError extends Error {
  constructor() {
    super('Este site está temporariamente indisponível.')
    this.name = 'SiteSuspensoError'
  }
}

export async function buscarPortfolioPublicado(endereco: string): Promise<MeuPortfolio | null> {
  try {
    // Sem 'no-store': o servidor manda ETag + must-revalidate, então conteúdo repetido
    // volta como 304 (sem corpo) e publicação nova muda o ETag — nunca fica velho.
    const resposta = await fetch(api(`/sites/${encodeURIComponent(endereco)}`))
    if (resposta.status === 403) {
      const corpo = await resposta.json().catch(() => null)
      if (corpo?.code === 'SITE_SUSPENSO') throw new SiteSuspensoError()
    }
    if (!resposta.ok) return null
    const portfolio = await resposta.json()
    return {
      id: portfolio.id,
      endereco: portfolio.endereco,
      publicado: portfolio.publicado,
      emExemplos: portfolio.emExemplos !== false,
      revisao: portfolio.revisao,
      alteracoesNaoPublicadas: false,
      conteudo: portfolio.conteudo,
    }
  } catch (erro) {
    if (erro instanceof SiteSuspensoError) throw erro
    return null
  }
}

// A API recusou publicar (402) porque a conta não tem assinatura nem cortesia. Nada foi gravado.
export class AssinaturaNecessariaError extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'AssinaturaNecessariaError'
  }
}

// A API recusou publicar (403) porque a administração suspendeu a conta. Contratar plano não resolve; o rascunho continua salvável.
export class ContaSuspensaError extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ContaSuspensaError'
  }
}

// publicar=false grava só o rascunho; publicar=true também atualiza o site que os visitantes veem.
export async function salvarMeuPortfolio(portfolio: MeuPortfolio, website: WebsiteDocument, publicar: boolean): Promise<MeuPortfolio> {
  const resposta = await fetch(api(`/me/sites/rascunho${consultaDoSite(portfolio.endereco)}`), {
    method: 'PUT',
    headers: { ...cabecalho(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      revisaoEsperada: portfolio.revisao,
      conteudo: { ...portfolio.conteudo, website },
      publicado: publicar,
    }),
  }).catch(() => {
    throw new ServicoIndisponivelError()
  })
  if (resposta.status === 402) throw new AssinaturaNecessariaError(await mensagemDeErro(resposta))
  const corpoDoErro = resposta.status === 409 || resposta.status === 403 ? await resposta.clone().json().catch(() => ({})) as { code?: string; message?: string } : {}
  if (resposta.status === 403 && corpoDoErro.code === 'CONTA_SUSPENSA') throw new ContaSuspensaError(corpoDoErro.message ?? 'Sua conta está suspensa e não pode publicar.')
  // Só "alguém salvou antes de mim" é conflito de revisão; o limite de sites publicados tem mensagem própria.
  if (resposta.status === 409 && corpoDoErro.code === 'LIMITE_DE_PUBLICACAO') throw new Error(corpoDoErro.message ?? 'Seu plano já está no limite de sites publicados.')
  if (resposta.status === 409) throw new ConflitoDeRevisaoError()
  if (respostaIndisponivel(resposta)) throw new ServicoIndisponivelError()
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  const salvo = await resposta.json()
  return {
    id: salvo.id,
    endereco: salvo.endereco,
    publicado: salvo.publicado,
    emExemplos: salvo.emExemplos !== false,
    revisao: salvo.revisao,
    alteracoesNaoPublicadas: salvo.alteracoesNaoPublicadas !== false,
    conteudo: salvo.conteudo,
  }
}

// Consulta se o endereço público desejado está livre; o servidor normaliza e valida (slug, reservadas, uso).
export async function consultarEnderecoPublico(desejado: string, enderecoAtual?: string): Promise<{ endereco: string; disponivel: boolean; problema: string | null }> {
  const resposta = await fetch(api(`/me/sites/endereco/disponibilidade?desejado=${encodeURIComponent(desejado)}${enderecoAtual ? `&endereco=${encodeURIComponent(enderecoAtual)}` : ''}`), { headers: cabecalho(), cache: 'no-store' })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json()
}

// Troca o endereço público do site. Com o site publicado, o servidor exige confirmacao=true.
// O endereço antigo vira alias: continua abrindo o site e não pode ser usado por outra conta.
export async function alterarEnderecoPublico(portfolio: MeuPortfolio, novoEndereco: string, confirmacao: boolean): Promise<MeuPortfolio> {
  const resposta = await fetch(api(`/me/sites/endereco${consultaDoSite(portfolio.endereco)}`), {
    method: 'PUT',
    headers: { ...cabecalho(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ novoEndereco, confirmacao }),
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  const salvo = await resposta.json()
  return {
    id: salvo.id,
    endereco: salvo.endereco,
    publicado: salvo.publicado,
    emExemplos: salvo.emExemplos !== false,
    revisao: salvo.revisao,
    alteracoesNaoPublicadas: salvo.alteracoesNaoPublicadas !== false,
    conteudo: salvo.conteudo,
    enderecosAnteriores: salvo.enderecosAnteriores ?? [],
  }
}

// Liga ou desliga a presença do próprio site na página de exemplos. Devolve false se falhar.
export async function definirEmExemplos(mostrar: boolean, endereco?: string) {
  try {
    const resposta = await fetch(api(`/me/sites/exemplo${consultaDoSite(endereco)}`), {
      method: 'PUT',
      headers: { ...cabecalho(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ mostrar }),
    })
    if (resposta.status === 401) await mensagemDeErro(resposta)
    return resposta.ok
  } catch {
    return false
  }
}

export interface ResumoDeSite {
  endereco: string
  nome: string
  publicado: boolean
  alteracoesNaoPublicadas: boolean
  emExemplos: boolean
  atualizadoEm: string
  // Publicado, mas fora do ar (bloqueio, suspensão ou assinatura vencida). O motivo vem em texto genérico.
  suspenso?: boolean
  motivoDaSuspensao?: string
}

export async function listarMeusSites(): Promise<ResumoDeSite[]> {
  const resposta = await fetch(api('/me/sites'), { headers: cabecalho(), cache: 'no-store' })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json()
}

// Cria um site em branco (rascunho) e devolve o endereço dele.
export async function criarMeuSite(studio = false): Promise<string> {
  const resposta = await fetch(api(studio ? '/me/sites?modelo=studio' : '/me/sites'), { method: 'POST', headers: cabecalho() })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return (await resposta.json()).endereco
}

export async function excluirMeuSite(endereco: string) {
  const resposta = await fetch(api(`/me/sites/${encodeURIComponent(endereco)}`), { method: 'DELETE', headers: cabecalho() })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
}

// Sem API (site estático), a página de exemplos mostra só o site da Ana, que vive no protótipo.
export async function buscarExemplos(): Promise<ExemploDeSite[]> {
  const soAna: ExemploDeSite[] = [
    { endereco: 'ana', titulo: 'Ana Paula Lysyk', tipo: 'portfolio', destaque: true, dono: 'ana', atualizadoEm: '' },
  ]
  try {
    const resposta = await fetch(api('/exemplos'), { cache: 'no-store' })
    if (!resposta.ok || !resposta.headers.get('content-type')?.includes('json')) return soAna
    return await resposta.json()
  } catch {
    return soAna
  }
}

// 'existe' | 'nao-existe' | 'suspenso' | 'sem-api' (ambiente estático, sem API para consultar)
export async function portfolioPublicadoExiste(endereco: string) {
  try {
    // HEAD responde só os cabeçalhos: a existência do site não precisa baixar o conteúdo
    // inteiro (sites com imagens embutidas passam de 300 kB) antes de abrir o quadro.
    const resposta = await fetch(api(`/sites/${encodeURIComponent(endereco)}`), { method: 'HEAD' })
    // Num site estático, /api/... devolve HTML: isso não é resposta da API.
    if (!resposta.headers.get('content-type')?.includes('json')) return 'sem-api'
    // 403 nesta rota é só SITE_SUSPENSO: o site existe, mas o acesso público está suspenso.
    // A página do visitante mostra a mensagem neutra, nunca "não encontrado" nem dados da conta.
    if (resposta.status === 403) return 'suspenso'
    return resposta.ok ? 'existe' : 'nao-existe'
  } catch {
    return 'sem-api'
  }
}
