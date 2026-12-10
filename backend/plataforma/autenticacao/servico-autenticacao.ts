import { createHash, createHmac, randomBytes, randomInt, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { criarPortfolioInicialEmBranco, portfolioSeed } from '../../sites-gerados/modelos-e-exemplos/semente-portfolio.js'
import type { PapelUsuario, PerfilGoogle, Usuario, UsuarioPublico } from '../../compartilhado/contratos.js'
import { carregarRegras, mensagemComercial } from '../assinaturas/comunicacoes-comerciais.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import { criarPortfolioInicial } from '../../compartilhado/banco/repositorio-plataforma.js'
import { BrevoEmailSender, ErroEnvioEmail, sanitizarMensagemProvedor, type EmailAutenticacao, type EnviadorEmail, type TipoEmailAutenticacao } from './servico-email.js'

const scrypt = promisify(scryptCallback)
const LIMITE_TENTATIVAS = Number(process.env.AUTH_LIMITE_TENTATIVAS) > 0 ? Number(process.env.AUTH_LIMITE_TENTATIVAS) : 5
const JANELA_TENTATIVAS_MS = 15 * 60 * 1000
const DURACAO_CODIGO_MS = 10 * 60 * 1000

// Limites de envio de e-mail, contados no banco a partir dos eventos registrados.
const LIMITE_ENVIOS_EMAIL_JANELA = 3
const JANELA_ENVIOS_EMAIL_MS = 10 * 60 * 1000
const LIMITE_ENVIOS_EMAIL_DIA = 10
const JANELA_DIA_MS = 24 * 60 * 60 * 1000
const LIMITE_ENVIOS_IP_HORA = 30
const LIMITE_ENVIOS_GLOBAL_HORA = 40
const JANELA_HORA_MS = 60 * 60 * 1000

const segredoPrivado = () => process.env.JWT_SECRET ?? 'local-development-jwt-secret-only'

/** Resumo do endereço ou do IP: banco e log nunca guardam o valor em texto. */
export const resumirIdentificador = (valor: string) =>
  createHmac('sha256', segredoPrivado()).update(valor).digest('hex')

export class ErroAutenticacao extends Error {
  constructor(public readonly codigo: string) {
    super(codigo)
  }
}

/** Quem registra o que aconteceu. Em produção é o logger do Fastify; nos testes, o console. */
export interface RegistradorDeEventos {
  info(objeto: Record<string, unknown>, mensagem?: string): void
  warn(objeto: Record<string, unknown>, mensagem?: string): void
  error(objeto: Record<string, unknown>, mensagem?: string): void
}

/** De onde veio o pedido: o IP alimenta os limites e a correlação liga o log à requisição HTTP. */
interface ContextoEnvio {
  ip?: string
  correlacao?: string
}

const normalizarEmail = (email: string) => email.trim().toLowerCase()
const usuarioPublico = (usuario: Usuario): UsuarioPublico => ({
  id: usuario.id,
  nome: usuario.nome,
  email: usuario.email,
  papel: usuario.papel,
  status: usuario.status,
})

export const criarHashSenha = async (senha: string) => {
  const salt = randomBytes(16)
  const hash = (await scrypt(senha, salt, 64)) as Buffer
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`
}

export const conferirSenha = async (senha: string, senhaHash: string) => {
  const [algoritmo, saltHex, hashHex] = senhaHash.split('$')
  if (algoritmo !== 'scrypt' || !saltHex || !hashHex) return false
  const esperado = Buffer.from(hashHex, 'hex')
  const recebido = (await scrypt(senha, Buffer.from(saltHex, 'hex'), esperado.length)) as Buffer
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado)
}

export class AutenticacaoService {
  constructor(
    private readonly repositorio: RepositorioPlataforma,
    private readonly enviadorEmail: EnviadorEmail = new BrevoEmailSender(),
    private readonly gerarCodigo: () => string = () => randomInt(0, 1_000_000).toString().padStart(6, '0'),
    private readonly registrador: RegistradorDeEventos = console,
  ) {}

  // Envios aceitos pelo Brevo cuja gravação no banco falhou. Entram na contagem do limite por e-mail
  // até a janela vencer, para uma falha de persistência não liberar reenvios e gastar crédito.
  private enviosSemRegistro: { emailHash: string; em: number }[] = []

  // O contador mora no repositório, não no serviço: reiniciar o processo não zera o limite.
  private async verificarLimite(chave: string) {
    const recentes = await this.repositorio.contarTentativasAutenticacao(chave, JANELA_TENTATIVAS_MS)
    if (recentes >= LIMITE_TENTATIVAS) throw new ErroAutenticacao('MUITAS_TENTATIVAS')
  }

  private async registrarTentativa(chave: string) {
    await this.repositorio.registrarTentativaAutenticacao(chave)
  }

  private hashCodigo(email: string, tipo: string, codigo: string) {
    return createHmac('sha256', segredoPrivado()).update(`${email}:${tipo}:${codigo}`).digest('hex')
  }

  private hashIdentificador(valor: string) {
    return resumirIdentificador(valor)
  }

  private async verificarLimiteDeEnvio(email: string, ip?: string) {
    const emailHash = this.hashIdentificador(email)
    const desde = (janelaMs: number) => new Date(Date.now() - janelaMs).toISOString()
    const contar = (filtro: { emailHash?: string; ipHash?: string; janelaMs: number }) =>
      this.repositorio.contarEventosEnvioEmail({
        emailHash: filtro.emailHash,
        ipHash: filtro.ipHash,
        desde: desde(filtro.janelaMs),
      })

    this.enviosSemRegistro = this.enviosSemRegistro.filter((envio) => envio.em > Date.now() - JANELA_ENVIOS_EMAIL_MS)
    const naoRegistrados = this.enviosSemRegistro.filter((envio) => envio.emailHash === emailHash).length
    if (await contar({ emailHash, janelaMs: JANELA_ENVIOS_EMAIL_MS }) + naoRegistrados >= LIMITE_ENVIOS_EMAIL_JANELA) return 'email-10min'
    if (await contar({ emailHash, janelaMs: JANELA_DIA_MS }) >= LIMITE_ENVIOS_EMAIL_DIA) return 'email-dia'
    if (ip && await contar({ ipHash: this.hashIdentificador(ip), janelaMs: JANELA_HORA_MS }) >= LIMITE_ENVIOS_IP_HORA) return 'ip-hora'
    if (await contar({ janelaMs: JANELA_HORA_MS }) >= LIMITE_ENVIOS_GLOBAL_HORA) return 'global-hora'
    return undefined
  }

  /**
   * Envia e registra o resultado. 'aceito' quer dizer que o provedor recebeu o pedido,
   * não que a pessoa recebeu a mensagem: confirmar entrega exigiria webhook do provedor.
   */
  private async enviarEmail(email: EmailAutenticacao, operacao: string, contexto: ContextoEnvio) {
    const emailHash = this.hashIdentificador(email.para)
    const ipHash = contexto.ip ? this.hashIdentificador(contexto.ip) : undefined
    const correlacao = contexto.correlacao?.slice(0, 60)
    let identificadorProvedor: string | undefined
    try {
      const resultado = await this.enviadorEmail.enviar(email)
      identificadorProvedor = resultado?.identificadorProvedor
    } catch (erro) {
      const falha = erro instanceof ErroEnvioEmail
        ? erro
        : new ErroEnvioEmail(
            'inesperado',
            undefined,
            undefined,
            sanitizarMensagemProvedor(erro instanceof Error ? erro.message : 'erro desconhecido'),
          )
      const situacao = falha.statusHttp ? 'rejeitado' : 'falha'
      await this.repositorio.registrarEventoEnvioEmail({
        emailHash,
        ipHash,
        operacao,
        situacao,
        categoria: falha.categoria,
        statusHttp: falha.statusHttp,
        codigoProvedor: falha.codigoProvedor,
        mensagemSanitizada: falha.mensagemSanitizada,
        correlacao,
      })
      this.registrador.error(
        { ...falha.detalhes, operacao, situacao, correlacao },
        'Falha no envio de e-mail de autenticação pelo provedor.',
      )
      throw falha
    }
    this.registrador.info(
      { provedor: 'brevo', operacao, situacao: 'aceito-pelo-provedor', identificadorProvedor, correlacao },
      'O provedor aceitou o envio do e-mail de autenticação.',
    )
    // O e-mail já saiu: falha ao gravar o evento não pode virar "envio rejeitado" nem apagar o código.
    try {
      await this.repositorio.registrarEventoEnvioEmail({
        emailHash,
        ipHash,
        operacao,
        situacao: 'aceito',
        identificadorProvedor,
        correlacao,
      })
    } catch {
      this.enviosSemRegistro.push({ emailHash, em: Date.now() })
      this.registrador.error(
        { provedor: 'brevo', operacao, situacao: 'aceito-sem-registro', identificadorProvedor, correlacao },
        'O provedor aceitou o envio, mas o evento não foi gravado no banco.',
      )
    }
  }

  private falhaDoServicoDeEmail(falha: ErroEnvioEmail) {
    if (falha.categoria !== 'rejeitado') return true
    const status = falha.statusHttp ?? 0
    return status === 401 || status === 402 || status === 403 || status === 429 || status >= 500
  }

  private async solicitarCodigo(
    email: string,
    tipo: 'cadastro' | 'login' | 'redefinir_senha',
    tipoEmail: TipoEmailAutenticacao,
    dados?: Record<string, string>,
    contexto: ContextoEnvio = {},
  ) {
    if (!this.enviadorEmail.estaConfigurado()) throw new ErroAutenticacao('EMAIL_NAO_CONFIGURADO')
    const limiteAtingido = await this.verificarLimiteDeEnvio(email, contexto.ip)
    if (limiteAtingido === 'ip-hora' || limiteAtingido === 'global-hora') {
      // Estes limites valem para qualquer e-mail, então avisar a pessoa não revela nada sobre contas.
      this.registrador.warn(
        { operacao: tipo, situacao: 'bloqueado-por-limite', escopo: limiteAtingido, correlacao: contexto.correlacao },
        'Pedido de código não enviado: limite de envios atingido.',
      )
      throw new ErroAutenticacao('MUITAS_TENTATIVAS')
    }
    if (limiteAtingido) {
      // Sem erro público: a resposta continua igual para não revelar nada sobre a conta.
      this.registrador.warn(
        { operacao: tipo, situacao: 'bloqueado-por-limite', escopo: limiteAtingido, correlacao: contexto.correlacao },
        'Pedido de código não enviado: limite de envios atingido.',
      )
      return
    }
    const codigo = this.gerarCodigo()
    const criado = await this.repositorio.criarCodigoAutenticacao({
      email,
      tipo,
      codigoHash: this.hashCodigo(email, tipo, codigo),
      dados,
      expiraEm: new Date(Date.now() + DURACAO_CODIGO_MS).toISOString(),
    })
    if (!criado) return

    try {
      await this.enviarEmail({ para: email, tipo: tipoEmail, codigo }, tipo, contexto)
    } catch (falha) {
      // O motivo já foi registrado e persistido em enviarEmail; aqui só não deixa o código órfão.
      await this.repositorio.removerCodigoAutenticacao(email, tipo)
      // Problema do serviço de e-mail (chave, conta, rede) afeta qualquer endereço: pode ser dito à pessoa.
      // Problema do destinatário (endereço recusado) continua em 202 para não revelar contas.
      if (falha instanceof ErroEnvioEmail && this.falhaDoServicoDeEmail(falha)) throw new ErroAutenticacao('EMAIL_INDISPONIVEL')
      throw new ErroAutenticacao('EMAIL_ENVIO_FALHOU')
    }
  }

  async solicitarCadastro(nome: string, email: string, senha: string, ip: string, correlacao?: string) {
    const chave = `cadastro:${ip}`
    await this.verificarLimite(chave)
    await this.registrarTentativa(chave)
    const emailNormalizado = normalizarEmail(email)
    if (!this.enviadorEmail.estaConfigurado()) throw new ErroAutenticacao('EMAIL_NAO_CONFIGURADO')
    // O hash custa o mesmo para e-mail novo e já cadastrado: o tempo de resposta não revela quem tem conta.
    const senhaHash = await criarHashSenha(senha)
    if (await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)) return

    await this.solicitarCodigo(emailNormalizado, 'cadastro', 'confirmar-cadastro', {
      nome: nome.trim(),
      senhaHash,
    }, { ip, correlacao })
  }

  async confirmarCadastro(email: string, codigo: string) {
    const emailNormalizado = normalizarEmail(email)
    const desafio = await this.repositorio.verificarCodigoAutenticacao(
      emailNormalizado,
      'cadastro',
      this.hashCodigo(emailNormalizado, 'cadastro', codigo),
    )
    if (!desafio.valido || !desafio.dados?.nome || !desafio.dados.senhaHash) {
      throw new ErroAutenticacao('CODIGO_INVALIDO')
    }

    const usuario = await this.criarUsuario(
      desafio.dados.nome,
      emailNormalizado,
      desafio.dados.senhaHash,
      'usuario',
    )
    usuario.emailVerificado = true
    const endereco = this.criarEnderecoPortfolio(usuario.nome, usuario.id)
    const portfolio = criarPortfolioInicial(usuario.id, endereco, criarPortfolioInicialEmBranco())
    try {
      await this.repositorio.criarUsuarioComPortfolio(usuario, portfolio)
    } catch (erro) {
      if (!(erro instanceof Error) || !['EMAIL_EM_USO', 'ENDERECO_EM_USO', 'EMAIL_OU_ENDERECO_EM_USO'].includes(erro.message)) {
        throw erro
      }
      throw new ErroAutenticacao('CODIGO_INVALIDO')
    }
    void this.enviarBoasVindas(usuario)
    return usuarioPublico(usuario)
  }

  private async enviarBoasVindas(usuario:Usuario){
    try{
      if(!this.enviadorEmail.estaConfigurado())return
      const regra=(await carregarRegras(this.repositorio)).find(r=>r.evento==='boas-vindas')!
      if(regra.email)await this.enviadorEmail.enviar({para:usuario.email,tipo:'boas-vindas',personalizado:mensagemComercial(regra,usuario,{plano:'Gratuito'})})
    }catch{this.registrador.warn({operacao:'boas-vindas',situacao:'falhou'},'Conta criada; aviso comercial não enviado.')}
  }

  async autenticar(email: string, senha: string, ip: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `login:${ip}:${emailNormalizado}`
    await this.verificarLimite(chave)
    const usuario = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    let senhaValida = false
    if (usuario) {
      senhaValida = await conferirSenha(senha, usuario.senhaHash)
    } else {
      await scrypt(senha, Buffer.alloc(16), 64)
    }

    if (!usuario || !senhaValida) {
      await this.registrarTentativa(chave)
      throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    }
    if (usuario.status !== 'ativo') throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    if (usuario.emailVerificado === false) throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')

    await this.repositorio.limparTentativasAutenticacao(chave)
    return usuarioPublico(usuario)
  }

  async solicitarCodigoLogin(email: string, ip: string, correlacao?: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `codigo-login:${ip}`
    await this.verificarLimite(chave)
    await this.registrarTentativa(chave)
    if (!this.enviadorEmail.estaConfigurado()) throw new ErroAutenticacao('EMAIL_NAO_CONFIGURADO')
    const usuario = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    if (!usuario || usuario.status !== 'ativo' || usuario.emailVerificado === false) return
    await this.solicitarCodigo(emailNormalizado, 'login', 'codigo-login', undefined, { ip, correlacao })
  }

  async autenticarComCodigo(email: string, codigo: string, ip: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `verificar-login:${ip}`
    await this.verificarLimite(chave)
    await this.registrarTentativa(chave)
    const desafio = await this.repositorio.verificarCodigoAutenticacao(
      emailNormalizado,
      'login',
      this.hashCodigo(emailNormalizado, 'login', codigo),
    )
    if (!desafio.valido) throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    const usuario = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    if (!usuario || usuario.status !== 'ativo' || usuario.emailVerificado === false) {
      throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    }
    return usuarioPublico(usuario)
  }

  async solicitarRedefinicaoSenha(email: string, ip: string, correlacao?: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `redefinir-senha:${ip}`
    await this.verificarLimite(chave)
    await this.registrarTentativa(chave)
    if (!this.enviadorEmail.estaConfigurado()) throw new ErroAutenticacao('EMAIL_NAO_CONFIGURADO')
    const usuario = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    if (!usuario || usuario.status !== 'ativo' || usuario.emailVerificado === false) return
    await this.solicitarCodigo(emailNormalizado, 'redefinir_senha', 'redefinir-senha', undefined, { ip, correlacao })
  }

  async redefinirSenha(email: string, codigo: string, senhaNova: string, ip: string, correlacao?: string) {
    const emailNormalizado = normalizarEmail(email)
    const chave = `confirmar-redefinicao:${ip}`
    await this.verificarLimite(chave)
    await this.registrarTentativa(chave)
    const emailNotificacao = await this.repositorio.redefinirSenhaComCodigo(
      emailNormalizado,
      this.hashCodigo(emailNormalizado, 'redefinir_senha', codigo),
      await criarHashSenha(senhaNova),
    )
    if (!emailNotificacao) throw new ErroAutenticacao('CODIGO_INVALIDO')
    return this.enviarNotificacaoSenha(emailNotificacao, { ip, correlacao })
  }

  async registrarSessaoAssinada(id: string, usuarioId: string, token: string, expiraEm: string) {
    await this.repositorio.criarSessao({
      id,
      usuarioId,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiraEm,
    })
  }

  async alterarSenha(usuarioId: string, senhaAtual: string, senhaNova: string, ip?: string, correlacao?: string) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario) throw new ErroAutenticacao('CREDENCIAIS_INVALIDAS')
    // A pessoa já está autenticada: errar a senha atual não é "credencial inválida".
    // O erro próprio diz qual campo falhou e aponta a criação por código (contas Google sem senha).
    if (!(await conferirSenha(senhaAtual, usuario.senhaHash))) {
      throw new ErroAutenticacao('SENHA_ATUAL_INCORRETA')
    }
    await this.repositorio.atualizarSenha(usuarioId, await criarHashSenha(senhaNova))
    await this.repositorio.encerrarSessoesDoUsuario(usuarioId)
    return this.enviarNotificacaoSenha(usuario.email, { ip, correlacao })
  }

  private async enviarNotificacaoSenha(email: string, contexto: ContextoEnvio = {}) {
    if (!this.enviadorEmail.estaConfigurado()) {
      this.registrador.warn(
        { operacao: 'senha-alterada', situacao: 'nao-configurado', correlacao: contexto.correlacao },
        'Notificação de alteração de senha não enviada: o provedor não está configurado.',
      )
      return false
    }
    try {
      // A senha já foi alterada; a falha do e-mail é registrada e não desfaz a operação.
      await this.enviarEmail({ para: email, tipo: 'senha-alterada' }, 'senha-alterada', contexto)
      return true
    } catch {
      return false
    }
  }

  async autenticarGoogle(perfil: PerfilGoogle) {
    let usuario = await this.repositorio.buscarUsuarioPorGoogle(perfil.subject)
    if (usuario) {
      if (usuario.status !== 'ativo') throw new ErroAutenticacao('USUARIO_BLOQUEADO')
      return { usuario: usuarioPublico(usuario), senhaLocalPendente: false }
    }

    usuario = await this.repositorio.buscarUsuarioPorEmail(perfil.email)
    if (usuario) {
      if (usuario.status !== 'ativo') throw new ErroAutenticacao('USUARIO_BLOQUEADO')
      if (usuario.emailVerificado === false) throw new ErroAutenticacao('CONTA_NAO_VERIFICADA')
      await this.repositorio.vincularGoogle(usuario.id, perfil.subject, perfil.email)
      return { usuario: usuarioPublico(usuario), senhaLocalPendente: false }
    }

    const novo = await this.criarUsuario(
      perfil.nome,
      normalizarEmail(perfil.email),
      await criarHashSenha(randomBytes(32).toString('base64url')),
      'usuario',
    )
    novo.emailVerificado = true
    const portfolio = criarPortfolioInicial(
      novo.id,
      this.criarEnderecoPortfolio(novo.nome, novo.id),
      criarPortfolioInicialEmBranco(),
    )
    try {
      await this.repositorio.criarUsuarioGoogleComPortfolio(novo, portfolio, perfil.subject)
    } catch (erro) {
      if (!(erro instanceof Error) || ![
        'IDENTIDADE_GOOGLE_OU_EMAIL_EM_USO',
        'IDENTIDADE_GOOGLE_EM_USO',
        'EMAIL_OU_ENDERECO_EM_USO',
        'EMAIL_EM_USO',
      ].includes(erro.message)) {
        throw erro
      }
      const contaCriadaDuranteLogin = await this.repositorio.buscarUsuarioPorEmail(novo.email)
      if (!contaCriadaDuranteLogin) throw new ErroAutenticacao('GOOGLE_CONTA_NAO_CRIADA')
      await this.repositorio.vincularGoogle(contaCriadaDuranteLogin.id, perfil.subject, perfil.email)
      return { usuario: usuarioPublico(contaCriadaDuranteLogin), senhaLocalPendente: false }
    }
    void this.enviarBoasVindas(novo)
    return { usuario: usuarioPublico(novo), senhaLocalPendente: true }
  }

  async vincularContaGoogle(usuarioId: string, perfil: PerfilGoogle) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario || usuario.status !== 'ativo') throw new ErroAutenticacao('USUARIO_BLOQUEADO')
    if (usuario.email !== normalizarEmail(perfil.email)) throw new ErroAutenticacao('EMAIL_GOOGLE_DIFERENTE')
    await this.repositorio.vincularGoogle(usuarioId, perfil.subject, perfil.email)
  }

  // Garante a conta administradora no boot. A senha só é aplicada ao criar a conta; depois disso a que a
  // administradora trocou é preservada. Com `sincronizarSenha` (ADMIN_SINCRONIZAR_SENHA=true) o boot também
  // aplica ADMIN_PASSWORD, para recuperar o acesso quando o e-mail da conta é o mesmo que envia os códigos.
  async garantirAdministradora(nome: string, email: string, senha: string, opcoes: { sincronizarSenha?: boolean } = {}) {
    const emailNormalizado = normalizarEmail(email)
    let administradora = await this.repositorio.buscarUsuarioPorEmail(emailNormalizado)
    if (administradora) {
      if (administradora.papel !== 'administradora') {
        throw new Error('O ADMIN_EMAIL já pertence a uma conta comum.')
      }
    } else {
      const administradoras = (await this.repositorio.listarUsuarios()).filter(
        (usuario) => usuario.papel === 'administradora',
      )
      if (administradoras.length > 1) throw new Error('Existe mais de uma conta administradora.')
      administradora = administradoras[0]
      if (administradora) {
        await this.repositorio.atualizarEmailUsuario(administradora.id, emailNormalizado)
      } else {
        const usuario = await this.criarUsuario(nome, emailNormalizado, await criarHashSenha(senha), 'administradora')
        usuario.emailVerificado = true
        await this.repositorio.criarUsuarioComPortfolio(
          usuario,
          criarPortfolioInicial(usuario.id, 'ana', portfolioSeed, true),
        )
        return
      }
    }
    if (opcoes.sincronizarSenha) await this.aplicarSenhaDoAmbiente(administradora, senha)
  }

  // Senha curta demais nunca é aplicada: a conta administra todas as outras.
  private async aplicarSenhaDoAmbiente(administradora: Usuario, senha: string) {
    if (senha.length < 12) {
      this.registrador.warn({ operacao: 'sincronizar-senha-da-administradora' }, 'ADMIN_PASSWORD tem menos de 12 caracteres e não foi aplicada.')
      return
    }
    if (await conferirSenha(senha, administradora.senhaHash)) return
    await this.repositorio.atualizarSenha(administradora.id, await criarHashSenha(senha))
    this.registrador.info({ operacao: 'sincronizar-senha-da-administradora' }, 'A senha da administradora foi atualizada com o valor de ADMIN_PASSWORD. Desligue ADMIN_SINCRONIZAR_SENHA depois de entrar.')
  }

  async listarUsuarios() {
    return (await this.repositorio.listarUsuarios()).map(usuarioPublico)
  }

  async atualizarNome(usuarioId: string, nome: string) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario) throw new ErroAutenticacao('USUARIO_NAO_ENCONTRADO')
    const nomeLimpo = nome.trim()
    if (nomeLimpo.length < 2) throw new ErroAutenticacao('NOME_INVALIDO')
    await this.repositorio.atualizarNomeUsuario(usuarioId, nomeLimpo)
    return usuarioPublico({ ...usuario, nome: nomeLimpo })
  }

  // A pessoa já está autenticada; digitar o próprio e-mail evita exclusão por clique acidental
  // e funciona também para contas criadas só com Google, que não têm senha conhecida.
  async excluirConta(usuarioId: string, emailDeConfirmacao: string) {
    const usuario = await this.repositorio.buscarUsuarioPorId(usuarioId)
    if (!usuario) throw new ErroAutenticacao('USUARIO_NAO_ENCONTRADO')
    if (usuario.papel === 'administradora') throw new ErroAutenticacao('ADMIN_NAO_PODE_SER_EXCLUIDA')
    if (emailDeConfirmacao.trim().toLowerCase() !== usuario.email.toLowerCase()) throw new ErroAutenticacao('CONFIRMACAO_INVALIDA')
    await this.repositorio.excluirUsuario(usuarioId)
  }

  private criarEnderecoPortfolio(nome: string, usuarioId: string) {
    const base = nome.normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 60)
      .replace(/^-|-$/g, '') || 'portfolio'
    return `${base}-${usuarioId.slice(0, 8)}`
  }

  private async criarUsuario(nome: string, email: string, senhaHash: string, papel: PapelUsuario): Promise<Usuario> {
    return {
      id: randomUUID(),
      nome: nome.trim().slice(0, 120),
      email,
      senhaHash,
      emailVerificado: true,
      papel,
      status: 'ativo',
      criadoEm: new Date().toISOString(),
    }
  }
}
