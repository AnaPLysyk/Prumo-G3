// Cria (ou atualiza) as nove contas demonstrativas e publica um site de exemplo em cada uma, pela API real.
// É idempotente: reexecutar só atualiza o site das contas de exemplo; nunca duplica nem toca em outras contas.
//
//   npm run seed:exemplos
//
// Variáveis: BASE_URL (padrão http://127.0.0.1:3333), EXEMPLOS_SENHA (obrigatória fora do ambiente local),
// EXEMPLOS_DOMINIO (padrão exemplos.g3.invalid).
//
// Modo banco (homologação): as contas demonstrativas usam e-mails @...invalid, que não recebem o código de
// confirmação do cadastro. Neste modo o script grava direto no PostgreSQL, já com e-mail verificado, sem criar
// nenhuma rota nova na API. Além dos nove exemplos, publica o site oficial "Prumo G3".
//
//   DATABASE_URL_UNPOOLED=<url> EXEMPLOS_SENHA=<senha> npm run seed:exemplos -- --banco [g3 acai ...]
//
// Para colocar o G3 numa conta que já existe (por exemplo, a do próprio Prumo G3), sem senha de exemplo:
//
//   DATABASE_URL_UNPOOLED=<url> npm run seed:exemplos -- --g3-na-conta=prumog3@gmail.com [--substituir]
//
// Para criar a MVP Açaí (modelo visual do Açaí da Thaís) como um site novo numa conta existente (sem mexer no site principal):
//
//   DATABASE_URL_UNPOOLED=<url> npm run seed:exemplos -- --acai-na-conta=prumog3@gmail.com [--whatsapp=5551999917265]
//
// Para publicar nesse site o assistente de pré-atendimento da loja (fluxos de cardápio, combos, entrega e contato), usando o
// WhatsApp que o site já tem no botão do pedido (ou o informado em --whatsapp=):
//
//   DATABASE_URL_UNPOOLED=<url> npm run seed:exemplos -- --assistente-acai-na-conta=prumog3@gmail.com [--whatsapp=5551999917265]
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { criarHashSenha } from '../../plataforma/autenticacao/servico-autenticacao.ts'
import { DOMINIO_DAS_CONTAS_DE_EXEMPLO } from '../../compartilhado/contratos.ts'
import {
  criarPortfolioInicial,
  RepositorioPlataformaPostgres,
  type RepositorioPlataforma,
} from '../../compartilhado/banco/repositorio-plataforma.ts'
import { criarSiteG3Institucional } from '../../../frontend/sites-gerados/modelos/modelo-g3-institucional.ts'
import { criarSiteMvpAcai } from '../../../frontend/sites-gerados/modelos/modelo-mvp-acai.ts'
import { todosOsComponentes } from '../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import { LIMITE_DE_SITES_POR_CONTA } from '../publicacao/servico-usuario.ts'
import { EXEMPLOS_DE_SITES, type ExemploDeSite } from './exemplos-de-sites.ts'
import { criarPortfolioInicialEmBranco } from './semente-portfolio.ts'
import { publicarAssistente } from '../assistente-do-site/servico-assistente.ts'
import { criarFluxosDoAcai, criarIdentidadeDoAcai } from './assistente-do-acai.ts'

// O G3 usa imagens e marca animada próprias; por isso fica fora dos nove (que são só texto e desenhos de código)
// e só entra no modo banco.
const SITE_G3: ExemploDeSite = { chave: 'g3', conta: 'Prumo G3', documento: criarSiteG3Institucional }

export interface OpcoesDaSemeadura {
  baseUrl: string
  senha: string
  dominio?: string
  codigoConfirmacao?: string
}

export interface ExemploSemeado {
  chave: string
  email: string
  endereco: string
}

async function chamar(baseUrl: string, caminho: string, opcoes: { metodo?: string; token?: string; corpo?: unknown } = {}) {
  const resposta = await fetch(`${baseUrl}/api/v1${caminho}`, {
    method: opcoes.metodo ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(opcoes.token ? { Authorization: `Bearer ${opcoes.token}` } : {}),
    },
    body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
  })
  const texto = await resposta.text()
  let dados: any = {}
  try { dados = texto ? JSON.parse(texto) : {} } catch { dados = { message: texto.slice(0, 200) } }
  return { status: resposta.status, dados }
}

async function entrar(baseUrl: string, email: string, senha: string) {
  const login = await chamar(baseUrl, '/auth/login', { metodo: 'POST', corpo: { email, password: senha } })
  return login.status === 200 ? String(login.dados.accessToken) : null
}

export async function semearExemplos({
  baseUrl,
  senha,
  dominio = DOMINIO_DAS_CONTAS_DE_EXEMPLO,
  codigoConfirmacao,
}: OpcoesDaSemeadura): Promise<ExemploSemeado[]> {
  const semeados: ExemploSemeado[] = []
  for (const exemplo of EXEMPLOS_DE_SITES) {
    const email = `exemplo-${exemplo.chave}@${dominio}`
    // Entrar primeiro: quem já existe não consome o limite de cadastros da API.
    let token = await entrar(baseUrl, email, senha)
    if (!token) {
      const cadastro = await chamar(baseUrl, '/auth/register', { metodo: 'POST', corpo: { nome: exemplo.conta, email, password: senha } })
      if (cadastro.status === 429) {
        throw new Error('A API limitou os cadastros. Aguarde 15 minutos ou aumente AUTH_LIMITE_TENTATIVAS no servidor e rode de novo (as contas já criadas serão reaproveitadas).')
      }
      if (cadastro.status === 409) {
        throw new Error(`O e-mail ${email} já existe com outra senha. Use a senha original em EXEMPLOS_SENHA.`)
      }
      if (cadastro.status !== 202) throw new Error(`Cadastro de ${email} falhou (${cadastro.status}): ${cadastro.dados.message ?? ''}`)
      if (!codigoConfirmacao) {
        throw new Error(`A conta ${email} precisa ser confirmada por e-mail antes de semear os exemplos.`)
      }
      const confirmacao = await chamar(baseUrl, '/auth/register/verify', {
        metodo: 'POST',
        corpo: { email, codigo: codigoConfirmacao },
      })
      if (confirmacao.status !== 200) {
        throw new Error(`Confirmação de ${email} falhou (${confirmacao.status}): ${confirmacao.dados.message ?? ''}`)
      }
      token = String(confirmacao.dados.accessToken)
    }
    if (!token) throw new Error(`Não foi possível entrar com ${email}.`)

    // O site principal da conta de exemplo é lido e salvo pelas rotas de sites (sem `endereco`).
    const atual = await chamar(baseUrl, '/me/sites/rascunho', { token })
    if (atual.status !== 200) throw new Error(`Não foi possível ler o site de ${email} (${atual.status}).`)
    const salvo = await chamar(baseUrl, '/me/sites/rascunho', {
      metodo: 'PUT',
      token,
      corpo: {
        revisaoEsperada: atual.dados.revisao,
        conteudo: { ...atual.dados.conteudo, website: exemplo.documento() },
        publicado: true,
      },
    })
    if (salvo.status !== 200) throw new Error(`Publicação de ${exemplo.chave} falhou (${salvo.status}): ${salvo.dados.message ?? ''}`)
    const exposto = await chamar(baseUrl, '/me/sites/exemplo', { metodo: 'PUT', token, corpo: { mostrar: true } })
    if (exposto.status !== 200) throw new Error(`Não foi possível marcar ${exemplo.chave} em Exemplos (${exposto.status}).`)
    semeados.push({ chave: exemplo.chave, email, endereco: String(salvo.dados.endereco) })
  }
  return semeados
}

export interface OpcoesDoModoBanco {
  senha: string
  dominio?: string
  // Sem chaves, semeia todos (os nove e o G3).
  chaves?: string[]
}

// Cria (se faltar) a conta demonstrativa já com e-mail verificado e publica o site dela. Idempotente.
export async function semearExemplosNoRepositorio(
  repositorio: RepositorioPlataforma,
  { senha, dominio = DOMINIO_DAS_CONTAS_DE_EXEMPLO, chaves = [] }: OpcoesDoModoBanco,
): Promise<ExemploSemeado[]> {
  const todos = [...EXEMPLOS_DE_SITES, SITE_G3]
  const escolhidos = chaves.length ? todos.filter((exemplo) => chaves.includes(exemplo.chave)) : todos
  const desconhecidas = chaves.filter((chave) => !todos.some((exemplo) => exemplo.chave === chave))
  if (desconhecidas.length) throw new Error(`Exemplo desconhecido: ${desconhecidas.join(', ')}. Disponíveis: ${todos.map((e) => e.chave).join(', ')}.`)

  const senhaHash = await criarHashSenha(senha)
  const semeados: ExemploSemeado[] = []
  for (const exemplo of escolhidos) {
    const email = `exemplo-${exemplo.chave}@${dominio}`
    let usuario = await repositorio.buscarUsuarioPorEmail(email)
    if (!usuario) {
      usuario = {
        id: randomUUID(),
        nome: exemplo.conta,
        email,
        senhaHash,
        emailVerificado: true,
        papel: 'usuario' as const,
        status: 'ativo' as const,
        criadoEm: new Date().toISOString(),
      }
      const base = exemplo.conta.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      await repositorio.criarUsuarioComPortfolio(usuario, criarPortfolioInicial(usuario.id, `${base.slice(0, 60)}-${usuario.id.slice(0, 8)}`, criarPortfolioInicialEmBranco()))
    }
    const atual = await repositorio.buscarPortfolioPorUsuario(usuario.id)
    if (!atual) throw new Error(`A conta ${email} existe mas não tem site.`)
    const salvo = await repositorio.salvarPortfolio(
      usuario.id,
      atual.revisao,
      { ...atual.conteudo, website: exemplo.documento() },
      'publicar',
    )
    await repositorio.definirEmExemplos(usuario.id, true)
    semeados.push({ chave: exemplo.chave, email, endereco: salvo.endereco })
  }
  return semeados
}

// O site principal da conta está vazio? (nunca foi montado: sem website ou só páginas sem seções)
function siteEstaVazio(conteudo: { website?: { paginas?: Array<{ secoes?: unknown[] }> } }) {
  return !conteudo.website || (conteudo.website.paginas ?? []).every((pagina) => !pagina.secoes?.length)
}

// Aplica o modelo G3 ao site principal de uma conta existente e o publica. Só sobrescreve um site que já tenha
// conteúdo se pedirem "substituir", para ninguém perder o que montou sem querer.
export async function aplicarG3NaConta(
  repositorio: RepositorioPlataforma,
  email: string,
  { substituir = false }: { substituir?: boolean } = {},
) {
  const usuario = await repositorio.buscarUsuarioPorEmail(email.trim().toLowerCase())
  if (!usuario) throw new Error(`Não existe conta com o e-mail ${email} neste banco.`)
  const atual = await repositorio.buscarPortfolioPorUsuario(usuario.id)
  if (!atual) throw new Error(`A conta ${email} não tem site.`)
  if (!substituir && !siteEstaVazio(atual.conteudo)) {
    throw new Error(`O site ${atual.endereco} já tem conteúdo. Para trocá-lo pelo G3, rode de novo com --substituir.`)
  }
  const salvo = await repositorio.salvarPortfolio(
    usuario.id,
    atual.revisao,
    { ...atual.conteudo, website: SITE_G3.documento() },
    'publicar',
  )
  await repositorio.definirEmExemplos(usuario.id, true)
  return salvo.endereco
}

// Cria o site da MVP Açaí (cardápio real, modelo visual do Açaí da Thaís) como um site NOVO da conta (o site principal, como o G3, não é tocado) e o publica.
// Não inventa número de WhatsApp: usa o informado (--whatsapp=) ou o que o site já tinha; sem nenhum, a dona informa no editor.
export async function criarAcaiNaConta(repositorio: RepositorioPlataforma, email: string, whatsapp?: string) {
  const usuario = await repositorio.buscarUsuarioPorEmail(email.trim().toLowerCase())
  if (!usuario) throw new Error(`Não existe conta com o e-mail ${email} neste banco.`)
  const sites = await repositorio.listarPortfoliosDoUsuario(usuario.id)
  const jaExiste = sites.find((site) => (site.endereco.startsWith('acai-da-thais') || site.conteudo.website?.nome === 'MVP Açaí'))
  if (jaExiste) {
    // Reexecutar atualiza o mesmo site: a URL não muda.
    const numeroAtual = jaExiste.conteudo.website?.paginas.flatMap((pagina) => pagina.secoes.flatMap((secao) => todosOsComponentes(secao.componentes))).find((item) => item.tipo === 'whatsapp')?.whatsapp?.numero
    const salvo = await repositorio.salvarPortfolio(usuario.id, jaExiste.revisao, { ...jaExiste.conteudo, website: criarSiteMvpAcai(whatsapp ?? numeroAtual) }, 'publicar', jaExiste.endereco)
    return salvo.endereco
  }
  if (sites.length >= LIMITE_DE_SITES_POR_CONTA) throw new Error(`A conta já tem ${LIMITE_DE_SITES_POR_CONTA} sites (o limite). Exclua um antes.`)
  const novo = criarPortfolioInicial(usuario.id, `acai-da-thais-${randomUUID().slice(0, 8)}`, criarPortfolioInicialEmBranco())
  await repositorio.criarPortfolio(novo)
  const salvo = await repositorio.salvarPortfolio(usuario.id, novo.revisao, { ...novo.conteudo, website: criarSiteMvpAcai(whatsapp) }, 'publicar', novo.endereco)
  return salvo.endereco
}

// Coloca no site da MVP Açaí da conta o assistente com fluxos de pré-atendimento (cardápio, combos, entrega, contato) e o publica.
// O WhatsApp usado nas respostas é o informado (--whatsapp=) ou o que o próprio site já tem no botão do pedido: o assistente e o botão
// sempre falam do mesmo número. Não mexe no restante do site.
export async function publicarAssistenteDoAcaiNaConta(repositorio: RepositorioPlataforma, email: string, whatsapp?: string) {
  const usuario = await repositorio.buscarUsuarioPorEmail(email.trim().toLowerCase())
  if (!usuario) throw new Error(`Não existe conta com o e-mail ${email} neste banco.`)
  const sites = await repositorio.listarPortfoliosDoUsuario(usuario.id)
  const site = sites.find((item) => item.endereco.startsWith('acai-da-thais') || item.conteudo.website?.nome === 'MVP Açaí')
  if (!site) throw new Error('A conta não tem o site da MVP Açaí. Rode antes --acai-na-conta=.')
  const numeroDoSite = site.conteudo.website?.paginas.flatMap((pagina) => pagina.secoes.flatMap((secao) => todosOsComponentes(secao.componentes))).find((item) => item.tipo === 'whatsapp')?.whatsapp?.numero
  const numero = (whatsapp ?? numeroDoSite ?? '').replace(/\D/g, '')
  if (!numero) throw new Error('Informe o WhatsApp da loja com --whatsapp= (o site ainda não tem número no botão do pedido).')

  const identidade = criarIdentidadeDoAcai(numero)
  const conteudo = structuredClone(site.conteudo)
  conteudo.assistant = {
    ...conteudo.assistant,
    greeting: identidade.welcomeMessage,
    suggestions: identidade.suggestions,
    identity: identidade,
    contexts: [],
    flows: criarFluxosDoAcai(numero),
    testCases: [],
    enabled: true,
    // Só os fluxos da loja respondem; sem conteúdo de portfólio pessoal misturado.
    usePortfolioKnowledge: false,
  }
  conteudo.assistant.published = publicarAssistente(conteudo)
  const salvo = await repositorio.salvarPortfolio(usuario.id, site.revisao, conteudo, 'assistente', site.endereco)
  return { endereco: salvo.endereco, fluxos: conteudo.assistant.flows.length, numero }
}

async function executarAssistenteDoAcaiNaConta(email: string, whatsapp?: string) {
  const urlDoBanco = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  if (!urlDoBanco) {
    console.error('Defina DATABASE_URL_UNPOOLED (ou DATABASE_URL).')
    process.exit(1)
  }
  console.log(`Gravando no banco ${new URL(urlDoBanco).host} ...`)
  const repositorio = new RepositorioPlataformaPostgres(urlDoBanco)
  try {
    const resultado = await publicarAssistenteDoAcaiNaConta(repositorio, email, whatsapp)
    console.log(`Assistente da MVP Açaí publicado em /p/${resultado.endereco}: ${resultado.fluxos} fluxos, WhatsApp ${resultado.numero}`)
  } finally {
    await repositorio.fechar()
  }
}

async function executarAcaiNaConta(email: string, whatsapp?: string) {
  const urlDoBanco = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  if (!urlDoBanco) {
    console.error('Defina DATABASE_URL_UNPOOLED (ou DATABASE_URL).')
    process.exit(1)
  }
  console.log(`Gravando no banco ${new URL(urlDoBanco).host} ...`)
  const repositorio = new RepositorioPlataformaPostgres(urlDoBanco)
  try {
    const endereco = await criarAcaiNaConta(repositorio, email, whatsapp)
    console.log(`MVP Açaí publicado na conta ${email}: /p/${endereco}`)
  } finally {
    await repositorio.fechar()
  }
}

async function executarModoBanco(chaves: string[]) {
  const urlDoBanco = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  const senha = process.env.EXEMPLOS_SENHA
  if (!urlDoBanco || !senha) {
    console.error('Modo --banco: defina DATABASE_URL_UNPOOLED (ou DATABASE_URL) e EXEMPLOS_SENHA.')
    process.exit(1)
  }
  console.log(`Gravando no banco ${new URL(urlDoBanco).host} ...`)
  const repositorio = new RepositorioPlataformaPostgres(urlDoBanco)
  try {
    const lista = await semearExemplosNoRepositorio(repositorio, { senha, dominio: process.env.EXEMPLOS_DOMINIO, chaves })
    for (const item of lista) console.log(`${item.chave.padEnd(14)} /p/${item.endereco}`)
    console.log(`${lista.length} site(s) publicado(s) e visíveis em /exemplos`)
  } finally {
    await repositorio.fechar()
  }
}

async function executarG3NaConta(email: string, substituir: boolean) {
  const urlDoBanco = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  if (!urlDoBanco) {
    console.error('Defina DATABASE_URL_UNPOOLED (ou DATABASE_URL).')
    process.exit(1)
  }
  console.log(`Gravando no banco ${new URL(urlDoBanco).host} ...`)
  const repositorio = new RepositorioPlataformaPostgres(urlDoBanco)
  try {
    const endereco = await aplicarG3NaConta(repositorio, email, { substituir })
    console.log(`G3 publicado na conta ${email}: /p/${endereco} (também em /exemplos)`)
  } finally {
    await repositorio.fechar()
  }
}

function executarPelaLinhaDeComando() {
  const argumentos = process.argv.slice(2)
  const contaDoAssistente = argumentos.find((argumento) => argumento.startsWith('--assistente-acai-na-conta='))
  if (contaDoAssistente) {
    const numero = argumentos.find((argumento) => argumento.startsWith('--whatsapp='))?.split('=')[1]
    executarAssistenteDoAcaiNaConta(contaDoAssistente.split('=')[1], numero).catch((erro: unknown) => {
      console.error(erro instanceof Error ? erro.message : erro)
      process.exit(1)
    })
    return
  }
  const contaDoAcai = argumentos.find((argumento) => argumento.startsWith('--acai-na-conta='))
  if (contaDoAcai) {
    const numero = argumentos.find((argumento) => argumento.startsWith('--whatsapp='))?.split('=')[1]
    executarAcaiNaConta(contaDoAcai.split('=')[1], numero).catch((erro: unknown) => {
      console.error(erro instanceof Error ? erro.message : erro)
      process.exit(1)
    })
    return
  }
  const contaDoG3 = argumentos.find((argumento) => argumento.startsWith('--g3-na-conta='))
  if (contaDoG3) {
    executarG3NaConta(contaDoG3.split('=')[1], argumentos.includes('--substituir')).catch((erro: unknown) => {
      console.error(erro instanceof Error ? erro.message : erro)
      process.exit(1)
    })
    return
  }
  if (argumentos.includes('--banco')) {
    executarModoBanco(argumentos.filter((argumento) => !argumento.startsWith('--'))).catch((erro: unknown) => {
      console.error(erro instanceof Error ? erro.message : erro)
      process.exit(1)
    })
    return
  }
  const baseUrl = (process.env.BASE_URL ?? 'http://127.0.0.1:3333').replace(/\/$/, '')
  const local = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(baseUrl)
  const senha = process.env.EXEMPLOS_SENHA ?? (local ? 'exemplo-demonstrativo-123' : '')
  if (!senha) {
    console.error('Defina EXEMPLOS_SENHA (senha das contas demonstrativas) para semear fora do ambiente local.')
    process.exit(1)
  }
  semearExemplos({ baseUrl, senha, dominio: process.env.EXEMPLOS_DOMINIO })
    .then((lista) => {
      for (const item of lista) console.log(`${item.chave.padEnd(14)} ${baseUrl}/p/${item.endereco}`)
      console.log(`${lista.length} sites de exemplo publicados em ${baseUrl}/exemplos`)
    })
    .catch((erro: unknown) => {
      console.error(erro instanceof Error ? erro.message : erro)
      process.exit(1)
    })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) executarPelaLinhaDeComando()
