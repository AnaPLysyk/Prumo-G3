import { randomUUID } from 'node:crypto'
import type { MensagemContato } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { resumirIdentificador, type RegistradorDeEventos } from '../../plataforma/autenticacao/servico-autenticacao.js'
import { ErroEnvioEmail, sanitizarMensagemProvedor, type EnviadorEmail } from '../../plataforma/autenticacao/servico-email.js'
import type { ServicoAssinaturas } from '../../plataforma/assinaturas/servico-assinaturas.js'

export class ErroContato extends Error {
  constructor(public readonly codigo: 'DADOS_INVALIDOS' | 'MUITAS_MENSAGENS' | 'SITE_NAO_ENCONTRADO' | 'SITE_SUSPENSO' | 'CONTATO_NAO_ENCONTRADO') {
    super(codigo)
  }
}

// Limites do formulário público. Só mensagens aceitas contam; o visitante que passa do limite recebe 429.
const LIMITE_POR_IP_JANELA = 3
const JANELA_MS = 10 * 60 * 1000
const LIMITE_POR_IP_DIA = 10
const LIMITE_POR_SITE_HORA = 10
const LIMITE_POR_SITE_DIA = 30
const HORA_MS = 60 * 60 * 1000
const DIA_MS = 24 * HORA_MS
// A cota diária do Brevo é compartilhada com os códigos de cadastro e login. Passado este teto,
// a mensagem continua sendo salva e aparece na tela da dona, mas o aviso por e-mail não sai.
const LIMITE_AVISOS_POR_EMAIL_DIA = 50

export const LIMITE_PADRAO_DE_CONTATOS = 20
export const LIMITE_MAXIMO_DE_CONTATOS = 50

/** Texto puro: tira scripts, tags HTML e caracteres de controle, e arruma as quebras de linha. */
export const textoSemHtml = (texto: string) =>
  texto
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u2028\u2029]/g, '')
    .trim()

export interface EnvioDeContato {
  endereco: string
  nome: string
  email: string
  mensagem: string
  /** Campo-armadilha: pessoas não veem este campo, robôs costumam preenchê-lo. */
  empresa?: string
  ip: string
  correlacao?: string
}

export class ContatoService {
  constructor(
    private readonly repositorio: RepositorioPlataforma,
    private readonly enviadorEmail: EnviadorEmail,
    private readonly registrador: RegistradorDeEventos = console,
    // Sem ele, não há controle de suspensão (ambientes de teste).
    private readonly assinaturas?: ServicoAssinaturas,
  ) {}

  /**
   * Guarda a mensagem do visitante e avisa a dona por e-mail em segundo plano.
   * Robô (campo-armadilha preenchido) recebe o mesmo sucesso, mas nada é gravado nem enviado.
   */
  async receber(envio: EnvioDeContato) {
    const portfolio = await this.repositorio.buscarPortfolioPublicado(envio.endereco)
    if (!portfolio) throw new ErroContato('SITE_NAO_ENCONTRADO')
    // Site suspenso não recebe mensagens: o formulário público acompanha a portaria do site.
    if (this.assinaturas && (await this.assinaturas.siteDoPortfolioSuspenso(portfolio))) throw new ErroContato('SITE_SUSPENSO')
    if (envio.empresa?.trim()) return

    const nome = textoSemHtml(envio.nome).replace(/\s+/g, ' ')
    const mensagem = textoSemHtml(envio.mensagem)
    const email = envio.email.trim().toLowerCase()
    if (!nome || nome.length > 80 || !mensagem || mensagem.length > 2000 || email.length > 254) {
      throw new ErroContato('DADOS_INVALIDOS')
    }

    const ipHash = resumirIdentificador(envio.ip)
    await this.verificarLimites(portfolio.id, ipHash)

    const contato: MensagemContato = {
      id: randomUUID(),
      portfolioId: portfolio.id,
      nome,
      email,
      mensagem,
      ipHash,
      criadaEm: new Date().toISOString(),
      avisoEnviado: false,
    }
    await this.repositorio.criarContato(contato)

    // O visitante não espera o provedor de e-mail, e falha no aviso nunca desfaz a mensagem salva.
    void this.avisarDona(contato, portfolio.usuarioId, envio.endereco, envio.correlacao)
  }

  private async verificarLimites(portfolioId: string, ipHash: string) {
    const desde = (janelaMs: number) => new Date(Date.now() - janelaMs).toISOString()
    const contar = (filtro: { portfolioId?: string; ipHash?: string; janelaMs: number }) =>
      this.repositorio.contarContatos({ portfolioId: filtro.portfolioId, ipHash: filtro.ipHash, desde: desde(filtro.janelaMs) })

    const excedeu =
      await contar({ ipHash, janelaMs: JANELA_MS }) >= LIMITE_POR_IP_JANELA ||
      await contar({ ipHash, janelaMs: DIA_MS }) >= LIMITE_POR_IP_DIA ||
      await contar({ portfolioId, janelaMs: HORA_MS }) >= LIMITE_POR_SITE_HORA ||
      await contar({ portfolioId, janelaMs: DIA_MS }) >= LIMITE_POR_SITE_DIA
    if (excedeu) throw new ErroContato('MUITAS_MENSAGENS')
  }

  private async avisarDona(contato: MensagemContato, usuarioId: string, endereco: string, correlacao?: string) {
    try {
      if (!this.enviadorEmail.estaConfigurado()) {
        this.registrador.warn({ operacao: 'contato-site', situacao: 'aviso-nao-enviado', motivo: 'email-nao-configurado', correlacao }, 'Mensagem de contato salva sem aviso: e-mail não configurado.')
        return
      }
      const avisosHoje = await this.repositorio.contarContatos({ desde: new Date(Date.now() - DIA_MS).toISOString(), apenasComAviso: true })
      if (avisosHoje >= LIMITE_AVISOS_POR_EMAIL_DIA) {
        this.registrador.warn({ operacao: 'contato-site', situacao: 'aviso-nao-enviado', motivo: 'teto-diario', correlacao }, 'Mensagem de contato salva sem aviso: teto diário de avisos atingido.')
        return
      }
      const dona = await this.repositorio.buscarUsuarioPorId(usuarioId)
      if (!dona) return

      const resultado = await this.enviadorEmail.enviar({
        para: dona.email,
        tipo: 'novo-contato',
        contato: { nome: contato.nome, email: contato.email, mensagem: contato.mensagem, site: endereco },
      })
      await this.repositorio.marcarAvisoDeContatoEnviado(contato.id)
      this.registrador.info(
        { provedor: 'brevo', operacao: 'contato-site', situacao: 'aceito-pelo-provedor', identificadorProvedor: resultado?.identificadorProvedor, correlacao },
        'O provedor aceitou o aviso de mensagem de contato.',
      )
    } catch (erro) {
      const falha = erro instanceof ErroEnvioEmail
        ? erro
        : new ErroEnvioEmail('inesperado', undefined, undefined, sanitizarMensagemProvedor(erro instanceof Error ? erro.message : 'erro desconhecido'))
      this.registrador.error({ ...falha.detalhes, operacao: 'contato-site', situacao: 'aviso-falhou', correlacao }, 'Mensagem de contato salva, mas o aviso por e-mail falhou.')
    }
  }

  /** Mensagens do site da conta, mais recentes primeiro. Site de outra conta é tratado como inexistente. */
  async listarDaDona(usuarioId: string, endereco: string | undefined, limite: number, deslocamento: number) {
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId, endereco)
    if (!portfolio) throw new ErroContato('SITE_NAO_ENCONTRADO')
    const { itens, total } = await this.repositorio.listarContatos(portfolio.id, limite, deslocamento)
    return { itens: itens.map(paraADona), total, limite, deslocamento }
  }

  async marcarLida(usuarioId: string, id: string, lida: boolean) {
    const contato = await this.repositorio.buscarContato(id)
    const sites = await this.repositorio.listarPortfoliosDoUsuario(usuarioId)
    // Mensagem de outra conta responde igual a mensagem inexistente: não revela que ela existe.
    if (!contato || !sites.some((site) => site.id === contato.portfolioId)) throw new ErroContato('CONTATO_NAO_ENCONTRADO')
    const atualizado = await this.repositorio.definirContatoLido(id, lida)
    if (!atualizado) throw new ErroContato('CONTATO_NAO_ENCONTRADO')
    return paraADona(atualizado)
  }
}

// A dona vê o que o visitante escreveu; o resumo do IP fica só no banco.
const paraADona = (contato: MensagemContato) => ({
  id: contato.id,
  nome: contato.nome,
  email: contato.email,
  mensagem: contato.mensagem,
  criadaEm: contato.criadaEm,
  lida: Boolean(contato.lidaEm),
  lidaEm: contato.lidaEm ?? null,
  avisoEnviado: contato.avisoEnviado,
})
