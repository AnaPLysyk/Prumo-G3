// Tipos do domínio personalizado e contratos da camada de provedor de hospedagem.

/** Situação da verificação de propriedade do domínio. */
export type StatusVerificacaoDominio = 'pendente' | 'verificado' | 'falhou'

/** Situação do certificado SSL/TLS no provedor. */
export type StatusCertificadoDominio = 'pendente' | 'em_emissao' | 'ativo' | 'falhou'

/** Tipo do domínio: raiz (marca.com.br) ou subdomínio (www.marca.com.br). */
export type TipoDominio = 'apex' | 'subdomain'

/** Registro de domínio personalizado vinculado a um site. */
export interface DominioPersonalizado {
  id: string
  portfolioId: string
  usuarioId: string
  /** Nome do domínio em ASCII (Punycode para IDN). */
  nome: string
  tipoDominio: TipoDominio
  /** Código que o usuário deve colocar em _prumo-verify.<domínio> (TXT). */
  codigoVerificacao: string
  statusVerificacao: StatusVerificacaoDominio
  statusCertificado: StatusCertificadoDominio
  /** Identificador do domínio no provedor (ex.: cd-abcdef123456 no Render). */
  idProvedor?: string
  /** Quando verdadeiro, é o domínio principal do site. */
  ehPrincipal: boolean
  /** Domínio para o qual redireciona (quando aplicável). */
  redirecionaPara?: string
  /** Mensagem da última falha conhecida. */
  ultimaFalha?: string
  criadoEm: string
  atualizadoEm: string
}

/** Dados para criar um novo domínio personalizado. */
export interface NovoDominio {
  portfolioId: string
  usuarioId: string
  nome: string
}

/** Resultado da verificação de propriedade via DNS. */
export interface ResultadoVerificacaoDominio {
  verificado: boolean
  /** Descrição do problema quando não verificado. */
  motivo?: string
}

/** Resultado da verificação de propagação DNS (CNAME/A records). */
export interface ResultadoVerificacaoDns {
  configurado: boolean
  /** Registros DNS esperados para o domínio. */
  registrosEsperados: RegistroDnsEsperado[]
  /** Descrição do problema quando não configurado. */
  motivo?: string
}

/** Registro DNS que o usuário deve configurar no provedor de domínio. */
export interface RegistroDnsEsperado {
  tipo: 'TXT' | 'CNAME' | 'A' | 'ALIAS'
  /** Nome do host (ex.: '_prumo-verify', 'www', '@'). */
  nome: string
  /** Valor esperado do registro. */
  valor: string
  /** Instrução legível para o usuário. */
  instrucao: string
}

/** Diagnóstico completo de um domínio personalizado. */
export interface DiagnosticoDominio {
  dominio: DominioPersonalizado
  verificacao: ResultadoVerificacaoDominio
  dns: ResultadoVerificacaoDns
  certificado: {
    status: StatusCertificadoDominio
    detalhes?: string
  }
  /** Instruções de configuração DNS para apresentar ao usuário. */
  instrucoesDns: RegistroDnsEsperado[]
}

/** Resposta do provedor ao criar um domínio. */
export interface DominioDoProvedor {
  id: string
  nome: string
  tipoDominio: TipoDominio
  statusVerificacao: StatusVerificacaoDominio
  /** Servidor/alvo para o CNAME (ex.: meu-servico.onrender.com). */
  servidorAlvo?: string
  /** IP para registro A (apex), quando aplicável. */
  ipAlvo?: string
  criadoEm: string
}

/**
 * Camada de abstração do provedor de hospedagem.
 *
 * Permite substituir o Render (ou qualquer outro provedor) sem reconstruir a lógica de negócio.
 * Cada método representa uma operação no provedor; a implementação concreta (Render, Cloudflare, etc.)
 * fica em um arquivo separado.
 */
export interface ProvedorHospedagem {
  readonly nome: string

  /** Registra o domínio no provedor e devolve os dados iniciais (ID, alvo DNS). */
  criarDominio(nome: string): Promise<DominioDoProvedor>

  /** Consulta o status atual do domínio no provedor (verificação, certificado). */
  buscarDominio(idOuNome: string): Promise<DominioDoProvedor | undefined>

  /** Lista todos os domínios registrados no provedor para o serviço configurado. */
  listarDominios(): Promise<DominioDoProvedor[]>

  /** Remove o domínio do provedor. */
  removerDominio(idOuNome: string): Promise<void>

  /** Dispara nova verificação de DNS no provedor. */
  verificarDominio(idOuNome: string): Promise<DominioDoProvedor>
}

/** Instruções de DNS para apresentar ao usuário, conforme o tipo de domínio. */
export interface InstrucoesConfiguracaoDns {
  dominio: string
  tipoDominio: TipoDominio
  registros: RegistroDnsEsperado[]
  /** URL da documentação do provedor de hospedagem. */
  documentacaoUrl: string
}
