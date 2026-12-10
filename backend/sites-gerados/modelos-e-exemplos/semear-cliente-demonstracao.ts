// Cadastra a conta de um cliente comercial e a deixa em demonstração: ele usa tudo até a compra ser confirmada.
// É idempotente e nunca grava senha no código: a senha vem de uma variável de ambiente só na primeira criação,
// e uma conta que já existe nunca tem a senha trocada por este script.
//
// Se o rascunho do site da conta está vazio, monta nele a ideia "Clássico completo" da barbearia (sem publicar),
// para a pessoa entrar e avaliar. Com CLIENTE_SITE=gunzel (ou --site=gunzel) monta o site do Gunzel Barber; ele também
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
import { criarSiteDaIdeia, ideiasDeLayout } from '../../../frontend/sites-gerados/documento-do-site/ideias-de-layout.js'
import { criarSiteGunzelBarber } from '../../../frontend/sites-gerados/modelos/modelo-gunzel-barber.js'

export interface ClienteEmDemonstracao {
  email: string
  contaCriada: boolean
  demonstracaoIniciada: boolean
  // O rascunho do site foi montado com a ideia de layout da barbearia (só quando estava vazio; nunca publica).
  siteMontado: boolean
}

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SENHA_MINIMA = 8

export async function semearClienteEmDemonstracao(
  repositorio: RepositorioPlataforma,
  { email, nome, senha, modelo = 'barbearia', justificativa = 'Primeiro cliente comercial: demonstração antes da compra' }: { email: string; nome: string; senha?: string; modelo?: string; justificativa?: string },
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
  const site = modelo === 'gunzel'
    ? (vazio || apenasModelo ? criarSiteGunzelBarber() : undefined)
    : (vazio && ideia ? criarSiteDaIdeia('servicos', 'barbearia', usuario.nome, ideia) : undefined)
  if (portfolio && site) {
    await repositorio.salvarPortfolio(usuario.id, portfolio.revisao, { ...portfolio.conteudo, website: site }, 'rascunho')
    siteMontado = true
  }
  return { email: enderecoDeEmail, contaCriada, demonstracaoIniciada, siteMontado }
}

// --email= e --nome= mandam; sem eles valem CLIENTE_EMAIL e CLIENTE_NOME.
export function lerConfiguracao(argumentos: string[], ambiente: Record<string, string | undefined>) {
  const valor = (nome: string) => argumentos.find((item) => item.startsWith(`--${nome}=`))?.slice(nome.length + 3) ?? ''
  return {
    email: (valor('email') || ambiente.CLIENTE_EMAIL || '').trim(),
    nome: (valor('nome') || ambiente.CLIENTE_NOME || '').trim(),
    modelo: (valor('site') || ambiente.CLIENTE_SITE || 'barbearia').trim().toLowerCase(),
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
    console.log(`${resultado.email}: conta ${resultado.contaCriada ? 'criada' : 'já existia'}; demonstração comercial ${resultado.demonstracaoIniciada ? 'iniciada' : 'já estava definida'}; rascunho do site ${resultado.siteMontado ? 'montado' : 'mantido como estava'}.`)
  } catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro)
    process.exitCode = 1
  } finally {
    await repositorio.fechar()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void executarPelaLinhaDeComando()
