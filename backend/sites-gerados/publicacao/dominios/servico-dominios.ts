// Serviço de gerenciamento de domínios personalizados.
//
// Regras de negócio:
// - Unicidade global: um domínio só pode estar vinculado a um site por vez.
// - Verificação de propriedade obrigatória antes de ativar.
// - Limites por plano (domínios por site e por conta).
// - O provedor de hospedagem (Render) é chamado pela camada de abstração.
// - Nenhum registro de e-mail, MX ou outro serviço do domínio é alterado.
// - Credenciais do provedor ficam exclusivamente no backend.

import { randomUUID } from 'node:crypto'
import type { RepositorioPlataforma } from '../../../compartilhado/banco/contrato-do-repositorio.js'
import type { PortfolioUsuario, Plano, Assinatura } from '../../../compartilhado/contratos.js'
import { config } from '../../../compartilhado/configuracao.js'
import { dominioValido, normalizarDominio, tipoDeDominio, gerarCodigoVerificacao } from './validacao-dominio.js'
import { instrucoesDns, verificarRegistroTxt } from './instrucoes-dns.js'
import { criarProvedorHospedagem } from './provedor-render.js'
import type { ProvedorHospedagem } from './tipos-de-dominio.js'
import type {
  DominioPersonalizado,
  DiagnosticoDominio,
  ResultadoVerificacaoDominio,
  ResultadoVerificacaoDns,
} from './tipos-de-dominio.js'

export class ErroDominio extends Error {
  constructor(public readonly codigo: string, mensagem = codigo) {
    super(mensagem)
  }
}

/** Permissões de domínio do plano ativo da conta. */
interface PermissoesDominio {
  disponivel: boolean
  limitePorSite: number
  limitePorConta: number
}

export class ServicoDominios {
  private readonly provedor: ProvedorHospedagem

  constructor(
    private readonly repositorio: RepositorioPlataforma,
    provedor?: ProvedorHospedagem,
  ) {
    this.provedor = provedor ?? criarProvedorHospedagem()
  }

  /**
   * Calcula as permissões de domínio com base no plano e na assinatura da conta.
   * Planos legados (sem os campos de domínio) não têm o recurso disponível.
   */
  private async permissoesDoUsuario(usuarioId: string): Promise<PermissoesDominio> {
    const assinatura = await this.repositorio.buscarAssinatura(usuarioId)
    if (!assinatura) {
      return { disponivel: false, limitePorSite: 0, limitePorConta: 0 }
    }

    const plano = await this.repositorio.buscarPlano(assinatura.planoId)
    if (!plano) {
      return { disponivel: false, limitePorSite: 0, limitePorConta: 0 }
    }

    return {
      disponivel: plano.dominioProprioDisponivel === true,
      limitePorSite: plano.limiteDominiosPorSite ?? 0,
      limitePorConta: plano.limiteDominiosPorConta ?? 0,
    }
  }

  /** Verifica se o domínio não pertence à própria plataforma. */
  private dominioDaPlataforma(nome: string): boolean {
    if (config.dominioOficial && nome.toLowerCase() === config.dominioOficial.toLowerCase()) return true
    if (nome.toLowerCase().endsWith(`.${config.dominioOficial?.toLowerCase()}`)) return true
    // Bloqueia o subdomínio padrão do Render
    if (nome.toLowerCase().endsWith('.onrender.com')) return true
    return false
  }

  /**
   * Adiciona um domínio personalizado a um site.
   *
   * Fluxo:
   * 1. Valida o formato do domínio.
   * 2. Verifica permissões do plano.
   * 3. Verifica unicidade global.
   * 4. Verifica se o domínio não é da plataforma.
   * 5. Gera código de verificação.
   * 6. Registra no provedor de hospedagem.
   * 7. Salva no repositório local.
   */
  async adicionarDominio(usuarioId: string, portfolioId: string, nomeBruto: string): Promise<DominioPersonalizado> {
    // 1. Validação de formato
    const validacao = dominioValido(nomeBruto)
    if (!validacao.valido) {
      throw new ErroDominio('DOMINIO_INVALIDO', validacao.motivo)
    }
    const nome = normalizarDominio(nomeBruto)

    // 2. Permissões do plano
    const permissoes = await this.permissoesDoUsuario(usuarioId)
    if (!permissoes.disponivel) {
      throw new ErroDominio('DOMINIO_NAO_DISPONIVEL', 'Seu plano atual não permite conectar domínios personalizados.')
    }

    // 3. Unicidade global
    const existente = await this.repositorio.buscarDominioPorNome(nome)
    if (existente) {
      throw new ErroDominio('DOMINIO_EM_USO', 'Este domínio já está vinculado a outra conta.')
    }

    // 4. Domínio da plataforma
    if (this.dominioDaPlataforma(nome)) {
      throw new ErroDominio('DOMINIO_RESERVADO', 'Este domínio é reservado e não pode ser utilizado.')
    }

    // 5. Limites
    const totalDoUsuario = await this.repositorio.contarDominiosDoUsuario(usuarioId)
    if (totalDoUsuario >= permissoes.limitePorConta) {
      throw new ErroDominio('LIMITE_DE_DOMINIOS_CONTA', `Você atingiu o limite de ${permissoes.limitePorConta} domínios na sua conta.`)
    }
    const totalDoSite = await this.repositorio.contarDominiosDoPortfolio(portfolioId)
    if (totalDoSite >= permissoes.limitePorSite) {
      throw new ErroDominio('LIMITE_DE_DOMINIOS_SITE', `Este site já atingiu o limite de ${permissoes.limitePorSite} domínios.`)
    }

    // 6. Verifica se o site pertence ao usuário
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId)
    if (!portfolio || portfolio.id !== portfolioId) {
      throw new ErroDominio('PORTFOLIO_NAO_ENCONTRADO')
    }

    // 7. Gera código de verificação
    const codigoVerificacao = gerarCodigoVerificacao()
    const tipo = tipoDeDominio(nome)

    // 8. Registra no provedor
    let idProvedor: string | undefined
    try {
      const resultado = await this.provedor.criarDominio(nome)
      idProvedor = resultado.id
    } catch (err) {
      // Se o provedor falhar, não bloqueia o registro local (o usuário pode configurar o DNS
      // e a verificação acontece depois). Mas registra o erro.
      console.warn(`Falha ao registrar domínio ${nome} no provedor:`, err)
    }

    // 9. Salva no repositório local
    const dominio: DominioPersonalizado = {
      id: randomUUID(),
      portfolioId,
      usuarioId,
      nome,
      tipoDominio: tipo,
      codigoVerificacao,
      statusVerificacao: 'pendente',
      statusCertificado: 'pendente',
      idProvedor,
      ehPrincipal: false,
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
    }

    await this.repositorio.criarDominioPersonalizado(dominio)

    // Se é o primeiro domínio do site, define como principal
    if (totalDoSite === 0) {
      await this.repositorio.definirDominioPrincipal(portfolioId, dominio.id)
      dominio.ehPrincipal = true
    }

    return dominio
  }

  /**
   * Verifica a propriedade do domínio via DNS TXT.
   * O usuário deve ter criado um registro TXT em _prumo-verify.<domínio> com o código esperado.
   */
  async verificarPropriedade(usuarioId: string, dominioId: string): Promise<ResultadoVerificacaoDominio> {
    const dominio = await this.repositorio.buscarDominioPersonalizado(dominioId)
    if (!dominio) throw new ErroDominio('DOMINIO_NAO_ENCONTRADO')
    if (dominio.usuarioId !== usuarioId) throw new ErroDominio('SEM_PERMISSAO')

    if (dominio.statusVerificacao === 'verificado') {
      return { verificado: true }
    }

    // Verifica o registro TXT via DNS over HTTPS
    const hostTxt = dominio.tipoDominio === 'apex'
      ? `_prumo-verify.${dominio.nome}`
      : `_prumo-verify.${dominio.nome.split('.').slice(0, -2).join('.')}`

    const encontrado = await verificarRegistroTxt(hostTxt, dominio.codigoVerificacao)

    if (encontrado) {
      await this.repositorio.atualizarDominioPersonalizado(dominioId, {
        statusVerificacao: 'verificado',
        ultimaFalha: undefined,
      })
      return { verificado: true }
    }

    await this.repositorio.atualizarDominioPersonalizado(dominioId, {
      statusVerificacao: 'falhou',
      ultimaFalha: `Registro TXT não encontrado em ${hostTxt}. Verifique se o registro foi criado corretamente.`,
    })

    return {
      verificado: false,
      motivo: `Registro TXT não encontrado em ${hostTxt}. Adicione um registro TXT com o valor ${dominio.codigoVerificacao} e aguarde alguns minutos para a propagação.`,
    }
  }

  /**
   * Verifica se os registros DNS de roteamento (CNAME/A) estão configurados.
   */
  async verificarDns(usuarioId: string, dominioId: string): Promise<ResultadoVerificacaoDns> {
    const dominio = await this.repositorio.buscarDominioPersonalizado(dominioId)
    if (!dominio) throw new ErroDominio('DOMINIO_NAO_ENCONTRADO')
    if (dominio.usuarioId !== usuarioId) throw new ErroDominio('SEM_PERMISSAO')

    const instrucoes = instrucoesDns(dominio.nome, dominio.tipoDominio, dominio.codigoVerificacao)

    // Em ambiente de desenvolvimento/testes, não verifica DNS real
    if (this.provedor.nome === 'memoria') {
      return {
        configurado: true,
        registrosEsperados: instrucoes.registros,
      }
    }

    // Verifica o registro CNAME ou A alvo
    // Para simplificação, considera configurado se o domínio está verificado no provedor
    const statusProvedor = await this.provedor.buscarDominio(dominio.nome)
    const configurado = statusProvedor?.statusVerificacao === 'verificado'

    return {
      configurado,
      registrosEsperados: instrucoes.registros,
      motivo: configurado ? undefined : 'Os registros DNS ainda não foram detectados. Aguarde a propagação (pode levar até 48h).',
    }
  }

  /**
   * Diagnóstico completo do domínio: verificação, DNS, certificado e instruções.
   */
  async diagnosticar(usuarioId: string, dominioId: string): Promise<DiagnosticoDominio> {
    const dominio = await this.repositorio.buscarDominioPersonalizado(dominioId)
    if (!dominio) throw new ErroDominio('DOMINIO_NAO_ENCONTRADO')
    if (dominio.usuarioId !== usuarioId) throw new ErroDominio('SEM_PERMISSAO')

    const [verificacao, dns] = await Promise.all([
      this.verificarPropriedade(usuarioId, dominioId),
      this.verificarDns(usuarioId, dominioId),
    ])

    const instrucoes = instrucoesDns(dominio.nome, dominio.tipoDominio, dominio.codigoVerificacao)

    return {
      dominio: await this.repositorio.buscarDominioPersonalizado(dominioId) ?? dominio,
      verificacao,
      dns,
      certificado: {
        status: dominio.statusCertificado,
        detalhes: dominio.statusCertificado === 'ativo'
          ? 'Certificado SSL/TLS ativo. O site é servido via HTTPS.'
          : dominio.statusCertificado === 'em_emissao'
            ? 'Certificado em emissão. Aguarde alguns minutos.'
            : dominio.statusCertificado === 'falhou'
              ? 'Falha na emissão do certificado. Verifique os registros DNS.'
              : 'Aguardando verificação DNS para iniciar a emissão do certificado.',
      },
      instrucoesDns: instrucoes.registros,
    }
  }

  /**
   * Remove um domínio personalizado.
   *
   * Fluxo:
   * 1. Verifica permissão (dono do domínio).
   * 2. Remove do provedor de hospedagem.
   * 3. Remove do repositório local.
   * 4. Se era o principal, define outro como principal (se existir).
   */
  async removerDominio(usuarioId: string, dominioId: string): Promise<void> {
    const dominio = await this.repositorio.buscarDominioPersonalizado(dominioId)
    if (!dominio) throw new ErroDominio('DOMINIO_NAO_ENCONTRADO')
    if (dominio.usuarioId !== usuarioId) throw new ErroDominio('SEM_PERMISSAO')

    // Remove do provedor
    try {
      if (dominio.idProvedor) {
        await this.provedor.removerDominio(dominio.idProvedor)
      } else {
        await this.provedor.removerDominio(dominio.nome)
      }
    } catch (err) {
      // Se o provedor falhar (ex.: domínio já removido), continua com a remoção local
      console.warn(`Falha ao remover domínio ${dominio.nome} do provedor:`, err)
    }

    // Remove do repositório local
    await this.repositorio.removerDominioPersonalizado(dominioId)

    // Se era o principal, define outro como principal
    if (dominio.ehPrincipal) {
      const restantes = await this.repositorio.listarDominiosDoPortfolio(dominio.portfolioId)
      if (restantes.length > 0) {
        await this.repositorio.definirDominioPrincipal(dominio.portfolioId, restantes[0].id)
      }
    }
  }

  /**
   * Define um domínio como o principal do site.
   */
  async definirPrincipal(usuarioId: string, dominioId: string): Promise<void> {
    const dominio = await this.repositorio.buscarDominioPersonalizado(dominioId)
    if (!dominio) throw new ErroDominio('DOMINIO_NAO_ENCONTRADO')
    if (dominio.usuarioId !== usuarioId) throw new ErroDominio('SEM_PERMISSAO')
    if (dominio.statusVerificacao !== 'verificado') {
      throw new ErroDominio('DOMINIO_NAO_VERIFICADO', 'Somente domínios verificados podem ser definidos como principal.')
    }

    await this.repositorio.definirDominioPrincipal(dominio.portfolioId, dominioId)
  }

  /**
   * Configura o redirecionamento de um domínio para outro.
   */
  async configurarRedirecionamento(usuarioId: string, dominioId: string, redirecionaPara: string | null): Promise<DominioPersonalizado> {
    const dominio = await this.repositorio.buscarDominioPersonalizado(dominioId)
    if (!dominio) throw new ErroDominio('DOMINIO_NAO_ENCONTRADO')
    if (dominio.usuarioId !== usuarioId) throw new ErroDominio('SEM_PERMISSAO')

    if (redirecionaPara) {
      const validacao = dominioValido(redirecionaPara)
      if (!validacao.valido) {
        throw new ErroDominio('DOMINIO_INVALIDO', validacao.motivo)
      }
    }

    const atualizado = await this.repositorio.atualizarDominioPersonalizado(dominioId, {
      redirecionaPara: redirecionaPara ?? undefined,
    })

    if (!atualizado) throw new ErroDominio('DOMINIO_NAO_ENCONTRADO')
    return atualizado
  }

  /** Lista os domínios de um site. */
  async listarDoPortfolio(usuarioId: string, portfolioId: string): Promise<DominioPersonalizado[]> {
    // Verifica se o site pertence ao usuário
    const portfolio = await this.repositorio.buscarPortfolioPorUsuario(usuarioId)
    if (!portfolio || portfolio.id !== portfolioId) {
      throw new ErroDominio('PORTFOLIO_NAO_ENCONTRADO')
    }
    return this.repositorio.listarDominiosDoPortfolio(portfolioId)
  }

  /** Lista todos os domínios do usuário. */
  async listarDoUsuario(usuarioId: string): Promise<DominioPersonalizado[]> {
    return this.repositorio.listarDominiosDoUsuario(usuarioId)
  }

  /** Lista todos os domínios da plataforma (admin). */
  async listarTodos(): Promise<DominioPersonalizado[]> {
    return this.repositorio.listarTodosDominios()
  }

  /**
   * Resolve o site pelo domínio HTTP (resolução multi-tenant).
   * Retorna o portfolio se o domínio estiver verificado e vinculado a um site.
   */
  async resolverPorDominio(nomeDominio: string): Promise<PortfolioUsuario | undefined> {
    const nome = normalizarDominio(nomeDominio)
    return this.repositorio.buscarPortfolioPorDominio(nome)
  }

  /**
   * Busca as instruções de DNS para apresentar ao usuário.
   */
  async instrucoesParaDominio(usuarioId: string, dominioId: string) {
    const dominio = await this.repositorio.buscarDominioPersonalizado(dominioId)
    if (!dominio) throw new ErroDominio('DOMINIO_NAO_ENCONTRADO')
    if (dominio.usuarioId !== usuarioId) throw new ErroDominio('SEM_PERMISSAO')

    return instrucoesDns(dominio.nome, dominio.tipoDominio, dominio.codigoVerificacao)
  }
}
