// Cadastra a conta de um cliente comercial e a deixa em demonstração: ele usa tudo até a compra ser confirmada.
// É idempotente e nunca grava senha no código: a senha vem de uma variável de ambiente só na primeira criação,
// e uma conta que já existe nunca tem a senha trocada por este script.
//
// Se o rascunho do site da conta está vazio, monta nele a ideia "Clássico completo" da barbearia (sem publicar),
// para a pessoa entrar e avaliar. Por padrão (ou com CLIENTE_SITE=gunzel / --site=gunzel) monta o site do Gunzel Barber; com CLIENTE_SITE=barbearia monta só a ideia genérica; ele também
// troca um rascunho que ainda é só texto de modelo. Site que a pessoa já editou nunca é tocado.
//
//   DATABASE_URL_UNPOOLED=<url> CLIENTE_SENHA=<senha> npm run seed:cliente -- --email=gunzelbarber@exemplo.com --nome="Gunzel Barber"
//
// Variáveis: DATABASE_URL_UNPOOLED (ou DATABASE_URL), CLIENTE_SENHA (obrigatória só se a conta ainda não existir).
// No deploy da homologação o e-mail e o nome também podem vir de CLIENTE_EMAIL e CLIENTE_NOME (sem CLIENTE_EMAIL
// e sem --email, o script não faz nada e termina com sucesso). Depois da primeira criação, CLIENTE_SENHA pode sair.
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { criarHashSenha } from '../../plataforma/autenticacao/servico-autenticacao.js'
import { criarPortfolioInicial, RepositorioPlataformaPostgres, type RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { criarPortfolioInicialEmBranco } from './semente-portfolio.js'
import { ServicoAssinaturas } from '../../plataforma/assinaturas/servico-assinaturas.js'
import { LIMITE_DE_SITES_POR_CONTA } from '../publicacao/servico-usuario.js'
import { criarSiteDaIdeia, ideiasDeLayout } from '../../../frontend/sites-gerados/documento-do-site/ideias-de-layout.js'
import { criarComponente, criarSite } from '../../../frontend/sites-gerados/documento-do-site/modelo-site.js'
import { criarSiteGunzelBarber, incluirMidiasNoSiteGunzel } from '../../../frontend/sites-gerados/modelos/modelo-gunzel-barber.js'
import { importarMidiasDoPrototipo } from '../midia/importar-midias-do-prototipo.js'

export interface ClienteEmDemonstracao {
  email: string
  contaCriada: boolean
  demonstracaoIniciada: boolean
  // O rascunho do site foi montado com a ideia de layout da barbearia (só quando estava vazio; nunca publica).
  siteMontado: boolean
  // O segundo site, que abre o protótipo v36, foi criado agora (já existindo, não é recriado).
  prototipoCriado: boolean
  // Fotos e vídeos do protótipo guardados agora na biblioteca de mídia da conta (já existindo, não são repetidos).
  midiasImportadas: number
  /** O site da Gunzel (rascunho) ganhou as seções de fotos e vídeos da biblioteca. */
  midiasNoSite: boolean
}

// O protótipo é um arquivo estático do próprio serviço (frontend/prototipos/gunzel-barber.html, copiado no build).
const URL_DO_PROTOTIPO = 'https://prumog3.onrender.com/prototipos/gunzel-barber.html'
const NOME_DO_SITE_DO_PROTOTIPO = 'Gunzel Barber · Protótipo v36'

// Segundo site da conta: o próprio protótipo v36 incorporado na página (componente "Protótipo incorporado"), em rascunho,
// para abrir, publicar e testar. Cria uma única vez; se o site ainda é a versão antiga (só um botão que abria o protótipo),
// troca por esta. Site que a pessoa já mexeu além disso nunca é tocado.
function montarSiteDoPrototipo(url: string) {
  const base = criarSite('servicos', 'barbearia', NOME_DO_SITE_DO_PROTOTIPO)
  let caminho = url
  try { caminho = new URL(url).pathname } catch { /* já é um caminho */ }
  // "?vista=site": só o site público do protótipo, sem a barra de simulação; os ajustes vêm do editor (Conteúdo, Aparência, Desempenho).
  const incorporado = { ...criarComponente('incorporar'), exemplo: false, titulo: 'Protótipo Gunzel Barber v36', link: `${caminho}?vista=site` }
  const secao = { id: 'gunzel-prototipo', titulo: '', visivel: true, componentes: [incorporado] }
  return { ...base, paginas: [{ ...base.paginas[0], secoes: [secao] }] }
}

// Versões anteriores do site do protótipo que ainda não foram mexidas: só um botão, ou o protótipo incorporado inteiro (com a barra de simulação).
function ehSiteDoPrototipoAntigo(website: { paginas?: Array<{ secoes?: Array<{ id?: string; componentes?: Array<{ tipo: string; link?: string; itens?: string[] }> }> }> } | undefined) {
  const secoes = website?.paginas?.flatMap((pagina) => pagina.secoes ?? []) ?? []
  // Site sem nenhuma seção (apagada por engano ao editar): não há o que perder, volta a incorporar o protótipo.
  if (secoes.length === 0) return true
  if (secoes.length !== 1 || secoes[0].id !== 'gunzel-prototipo') return false
  const componentes = secoes[0].componentes ?? []
  const soBotao = componentes.every((c) => ['titulo', 'texto', 'botao'].includes(c.tipo))
  const incorporadoSemAjustes = componentes.length === 1 && componentes[0].tipo === 'incorporar' && !componentes[0].link?.includes('vista=site') && !(componentes[0].itens?.length)
  return soBotao || incorporadoSemAjustes
}

async function semearSiteDoPrototipo(repositorio: RepositorioPlataforma, usuarioId: string, url: string) {
  const sites = await repositorio.listarPortfoliosDoUsuario(usuarioId)
  const existente = sites.find((site) => site.conteudo.website?.nome === NOME_DO_SITE_DO_PROTOTIPO)
  if (existente) {
    if (!ehSiteDoPrototipoAntigo(existente.conteudo.website)) return false
    // Site que já estava no ar mas ficou sem nenhuma seção (página em branco para o público): a correção também volta ao ar,
    // porque o visitante não pode continuar vendo uma página vazia. Site que não estava publicado fica só em rascunho.
    const publicadoVazio = existente.publicado && !(existente.conteudoPublicado?.website?.paginas ?? []).some((pagina) => (pagina.secoes?.length ?? 0) > 0)
    await repositorio.salvarPortfolio(usuarioId, existente.revisao, { ...existente.conteudo, website: montarSiteDoPrototipo(url) }, publicadoVazio ? 'publicar' : 'rascunho', existente.endereco)
    return true
  }
  if (sites.length >= LIMITE_DE_SITES_POR_CONTA) throw new Error(`A conta já tem ${LIMITE_DE_SITES_POR_CONTA} sites (o limite): não deu para criar o site do protótipo.`)
  const novo = criarPortfolioInicial(usuarioId, `gunzel-prototipo-${randomUUID().slice(0, 8)}`, criarPortfolioInicialEmBranco())
  await repositorio.criarPortfolio(novo)
  await repositorio.salvarPortfolio(usuarioId, novo.revisao, { ...novo.conteudo, website: montarSiteDoPrototipo(url) }, 'rascunho', novo.endereco)
  return true
}

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SENHA_MINIMA = 8

export async function semearClienteEmDemonstracao(
  repositorio: RepositorioPlataforma,
  { email, nome, senha, modelo = 'gunzel', urlDoPrototipo = URL_DO_PROTOTIPO, justificativa = 'Primeiro cliente comercial: demonstração antes da compra' }: { email: string; nome: string; senha?: string; modelo?: string; urlDoPrototipo?: string; justificativa?: string },
): Promise<ClienteEmDemonstracao> {
  const enderecoDeEmail = email.trim().toLowerCase()
  if (!EMAIL_VALIDO.test(enderecoDeEmail)) throw new Error('Informe um e-mail válido em --email=.')
  const administradora = (await repositorio.listarUsuarios()).find((usuario) => usuario.papel === 'administradora')
  if (!administradora) throw new Error('Não existe conta administradora neste banco; crie a administradora antes de cadastrar o cliente.')

  let usuario = await repositorio.buscarUsuarioPorEmail(enderecoDeEmail)
  let contaCriada = false
  if (!usuario) {
    if (!senha || senha.length < SENHA_MINIMA) throw new Error(`A conta ainda não existe: defina CLIENTE_SENHA com pelo menos ${SENHA_MINIMA} caracteres.`)
    usuario = {
      id: randomUUID(),
      nome: nome.trim() || enderecoDeEmail,
      email: enderecoDeEmail,
      senhaHash: await criarHashSenha(senha),
      emailVerificado: true,
      papel: 'usuario' as const,
      status: 'ativo' as const,
      criadoEm: new Date().toISOString(),
    }
    const base = usuario.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    await repositorio.criarUsuarioComPortfolio(usuario, criarPortfolioInicial(usuario.id, `${base.slice(0, 60)}-${usuario.id.slice(0, 8)}`, criarPortfolioInicialEmBranco()))
    contaCriada = true
  }

  // Só inicia a demonstração se a conta ainda não tem acesso por outro caminho (cortesia ou assinatura vigente).
  const servico = new ServicoAssinaturas(repositorio)
  const acesso = await servico.autorizacaoDePublicacao(usuario.id)
  let demonstracaoIniciada = false
  if (acesso.origem === 'nenhuma' || acesso.origem === 'trial') {
    if (!(await repositorio.buscarCortesiaAtiva(usuario.id))) {
      await servico.concederDemonstracaoComercial({ id: administradora.id }, usuario.id, justificativa)
      demonstracaoIniciada = true
    }
  }

  let siteMontado = false
  const portfolio = await repositorio.buscarPortfolioPorUsuario(usuario.id)
  const paginas = portfolio?.conteudo.website?.paginas ?? []
  const componentes = paginas.flatMap((pagina) => (pagina.secoes ?? []).flatMap((item) => item.componentes ?? []))
  const vazio = componentes.length === 0
  // Só texto de modelo (nada editado pela pessoa): pode ser trocado pelo site do cliente sem perder trabalho.
  const apenasModelo = componentes.length > 0 && componentes.every((item) => item.exemplo === true)
  const ideia = ideiasDeLayout('servicos', 'barbearia')[0]
  // As fotos e os vídeos do protótipo ficam no banco, na biblioteca da conta, antes do site: ele guarda só a referência de cada um.
  let midiasImportadas = 0
  let referencias: Awaited<ReturnType<typeof importarMidiasDoPrototipo>>['referencias'] = []
  if (modelo === 'gunzel') {
    const importacao = await importarMidiasDoPrototipo(repositorio, usuario.id)
    midiasImportadas = importacao.importadas
    referencias = importacao.referencias
    if (importacao.falhas.length) console.warn(`Mídias do protótipo que não entraram (${importacao.falhas.length}): ${importacao.falhas.slice(0, 3).join(' | ')}`)
  }
  const site = modelo === 'gunzel'
    ? (vazio || apenasModelo ? criarSiteGunzelBarber(referencias) : undefined)
    : (vazio && ideia ? criarSiteDaIdeia('servicos', 'barbearia', usuario.nome, ideia) : undefined)
  if (portfolio && site) {
    await repositorio.salvarPortfolio(usuario.id, portfolio.revisao, { ...portfolio.conteudo, website: site }, 'rascunho')
    siteMontado = true
  }
  // Site da Gunzel que já existia e ainda não usa a biblioteca: só acrescenta fotos da equipe e as seções de mídia (rascunho).
  let midiasNoSite = siteMontado && referencias.length > 0
  if (modelo === 'gunzel' && portfolio && !siteMontado && portfolio.conteudo.website) {
    const completo = incluirMidiasNoSiteGunzel(portfolio.conteudo.website, referencias)
    if (completo) {
      await repositorio.salvarPortfolio(usuario.id, portfolio.revisao, { ...portfolio.conteudo, website: completo }, 'rascunho')
      midiasNoSite = true
    }
  }
  // Com o site do Gunzel, a conta também ganha um segundo site (rascunho) que leva ao protótipo v36 completo.
  const prototipoCriado = modelo === 'gunzel' ? await semearSiteDoPrototipo(repositorio, usuario.id, urlDoPrototipo) : false
  return { email: enderecoDeEmail, contaCriada, demonstracaoIniciada, siteMontado, prototipoCriado, midiasImportadas, midiasNoSite }
}

// --email= e --nome= mandam; sem eles valem CLIENTE_EMAIL e CLIENTE_NOME.
export function lerConfiguracao(argumentos: string[], ambiente: Record<string, string | undefined>) {
  const valor = (nome: string) => argumentos.find((item) => item.startsWith(`--${nome}=`))?.slice(nome.length + 3) ?? ''
  return {
    email: (valor('email') || ambiente.CLIENTE_EMAIL || '').trim(),
    nome: (valor('nome') || ambiente.CLIENTE_NOME || '').trim(),
    // O primeiro cliente é o Gunzel Barber: sem CLIENTE_SITE vale o site dele ('barbearia' = só as ideias de layout genéricas).
    modelo: (valor('site') || ambiente.CLIENTE_SITE || 'gunzel').trim().toLowerCase(),
  }
}

async function executarPelaLinhaDeComando() {
  const { email, nome, modelo } = lerConfiguracao(process.argv.slice(2), process.env)
  if (!email) {
    console.log('Nenhum cliente a semear: defina CLIENTE_EMAIL (ou use --email=).')
    return
  }
  const urlDoBanco = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  if (!urlDoBanco) {
    console.error('Defina DATABASE_URL_UNPOOLED (ou DATABASE_URL).')
    process.exit(1)
  }
  console.log(`Gravando no banco ${new URL(urlDoBanco).host} ...`)
  const repositorio = new RepositorioPlataformaPostgres(urlDoBanco)
  try {
    const resultado = await semearClienteEmDemonstracao(repositorio, { email, nome, modelo, senha: process.env.CLIENTE_SENHA })
    console.log(`${resultado.email}: conta ${resultado.contaCriada ? 'criada' : 'já existia'}; demonstração comercial ${resultado.demonstracaoIniciada ? 'iniciada' : 'já estava definida'}; rascunho do site ${resultado.siteMontado ? 'montado' : 'mantido como estava'}${resultado.prototipoCriado ? '; site do protótipo criado' : ''}${resultado.midiasImportadas ? `; ${resultado.midiasImportadas} fotos e vídeos do protótipo guardados na biblioteca` : ''}${resultado.midiasNoSite ? '; fotos, reels e destaques incluídos no rascunho do site' : ''}.`)
  } catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro)
    process.exitCode = 1
  } finally {
    await repositorio.fechar()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void executarPelaLinhaDeComando()
