import type { EventoSite } from '../../../sites-gerados/monitoramento/desempenho-tipos.js'
import type { DominioPersonalizado } from '../../../sites-gerados/publicacao/dominios/tipos-de-dominio.js'
import type { Assinatura, ConfiguracaoPix, CampanhaComercial, CupomComercial, RegraComunicacaoComercial, ConfiguracaoInfraestrutura, Cortesia, EventoDeAuditoriaComercial, Pagamento, Plano, SuspensaoDeSite, PortfolioUsuario, DesafioCodigoAutenticacao, EstadoOAuthGoogle, EventoEnvioEmail, MensagemContato, MidiaDeModelo, MidiaDoSite, PeriodoGratuito, SessaoUsuario, SolicitacaoServico, AutorizacaoEdicao, SuspensaoAdministrativa, TicketLoginGoogle, Usuario } from '../../contratos.js'
import { configuracaoInicialDaInfraestrutura } from '../apoio-do-repositorio.js'

// Repositório em memória: usado nos testes e no desenvolvimento local, sem banco.
// Mesma retenção usada nas tabelas do PostgreSQL, para os dois repositórios se comportarem igual.
export const RETENCAO_TENTATIVAS_MS = 24 * 60 * 60 * 1000

export const RETENCAO_EVENTOS_ENVIO_MS = 7 * 24 * 60 * 60 * 1000

// Mesmos planos que as migrações 009, 014 e 018 criam no PostgreSQL. Valores mensais editáveis.
// O plano Profissional, descontinuado, fica indisponível para novas contratações; assinaturas existentes não mudam.
export const planosIniciais = (): Plano[] => {
  const agora = new Date().toISOString()
  return [
    { id: 'gratuito', nome: 'Gratuito', descricao: 'Criar, editar e salvar rascunhos à vontade. A primeira publicação inaugura 30 dias de período gratuito com 1 site no ar.', valorCentavos: 0, periodicidade: 'mensal', limiteSitesPublicados: 0, valorCriacaoCentavos: 0, limiteManutencao: 0, servicosInclusos: [], disponivel: true, atualizadoEm: agora, dominioProprioDisponivel: false, limiteDominiosPorSite: 0, limiteDominiosPorConta: 0 },
    { id: 'profissional', nome: 'Profissional', descricao: 'Tudo do Gratuito, mais a publicação de um site com hospedagem e endereço público exclusivo.', valorCentavos: 2990, periodicidade: 'mensal', limiteSitesPublicados: 1, valorCriacaoCentavos: 0, limiteManutencao: 0, servicosInclusos: [], disponivel: false, atualizadoEm: agora, dominioProprioDisponivel: false, limiteDominiosPorSite: 0, limiteDominiosPorConta: 0 },
    { id: 'essencial', nome: 'Site no ar', descricao: 'Mantenha um site publicado no Prumo e continue editando e republicando quando quiser.', valorCentavos: 1990, periodicidade: 'mensal', limiteSitesPublicados: 1, valorCriacaoCentavos: 0, limiteManutencao: 0, servicosInclusos: ['Hospedagem incluída', 'Endereço público no Prumo', 'Edições e republicações'], disponivel: true, atualizadoEm: agora, dominioProprioDisponivel: true, limiteDominiosPorSite: 3, limiteDominiosPorConta: 5 },
    { id: 'designer', nome: 'Sob medida', descricao: 'Tudo do Essencial, mais criação inicial personalizada e identidade visual pela equipe G3. A criação é orçada e cobrada à parte da mensalidade.', valorCentavos: 4990, periodicidade: 'mensal', limiteSitesPublicados: 1, valorCriacaoCentavos: 0, limiteManutencao: 0, servicosInclusos: ['Tudo do Essencial', 'Criação personalizada pela equipe G3', 'Identidade visual personalizada', 'Editor do proprietário'], disponivel: false, atualizadoEm: agora, dominioProprioDisponivel: true, limiteDominiosPorSite: 5, limiteDominiosPorConta: 10 },
    { id: 'designer-manutencao', nome: 'Sob medida + manutenção', descricao: 'Tudo do Sob medida, mais manutenção de conteúdo com solicitações acompanhadas pela plataforma.', valorCentavos: 9990, periodicidade: 'mensal', limiteSitesPublicados: 1, valorCriacaoCentavos: 0, limiteManutencao: 4, servicosInclusos: ['Tudo do Sob medida', 'Criação personalizada pela equipe G3', 'Manutenção de conteúdo', 'Solicitações pela plataforma'], disponivel: false, atualizadoEm: agora, dominioProprioDisponivel: true, limiteDominiosPorSite: 5, limiteDominiosPorConta: 10 },
  ]
}

export const criarEstado = () => ({
  eventosSite: new Map<string,EventoSite>(),
  usuarios: new Map<string, Usuario>(),
  portfolios: new Map<string, PortfolioUsuario>(),
  sessoes: new Map<string, SessaoUsuario>(),
  codigos: new Map<string, DesafioCodigoAutenticacao & { tentativas: number; criadoEm: string; consumido: boolean }>(),
  identidadesGoogle: new Map<string, { usuarioId: string; email: string }>(),
  estadosGoogle: new Map<string, EstadoOAuthGoogle & { consumido: boolean }>(),
  ticketsGoogle: new Map<string, TicketLoginGoogle & { consumido: boolean }>(),
  recuperacoesMfa: new Set<string>(),
  desafiosMfa: new Map<string, { hash: string; expiraEm: string; tentativas: number; consumido: boolean; ultimoPasso: number | null }>(),
  tentativasAutenticacao: new Map<string, number[]>(),
  eventosEnvioEmail: [] as (EventoEnvioEmail & { criadoEm: number })[],
  contatos: new Map<string, MensagemContato>(),
  midias: new Map<string, MidiaDoSite>(),
  midiasDeModelo: new Map<string, MidiaDeModelo>(),
  cotasIA: new Map<string,number>(),
  planos: new Map<string, Plano>(planosIniciais().map((plano) => [plano.id, plano])),
  assinaturas: new Map<string, Assinatura>(),
  pagamentos: new Map<string, Pagamento>(),
  configuracaoPix: { chave: '', nomeRecebedor: '', cidade: '', qrCode: '', atualizadoEm: new Date().toISOString() } as ConfiguracaoPix,
  configuracaoInfraestrutura: configuracaoInicialDaInfraestrutura() as ConfiguracaoInfraestrutura,
  campanhaComercial: null as CampanhaComercial | null,
  cupons: new Map<string, CupomComercial>(),
  comunicacoes: null as RegraComunicacaoComercial[] | null,
  cortesias: new Map<string, Cortesia>(),
  auditoriaComercial: [] as EventoDeAuditoriaComercial[],
  periodosGratuitos: new Map<string, PeriodoGratuito>(),
  notificacoesVencimento: new Map<string, string>(),
  suspensoes: new Map<string, SuspensaoAdministrativa>(),
  suspensoesDeSites: new Map<string, SuspensaoDeSite>(),
  criadosEm: new Map<string, string>(),
  solicitacoesServico: new Map<string, SolicitacaoServico>(),
  autorizacoesEdicao: new Map<string, AutorizacaoEdicao>(),
  aliasesEndereco: new Map<string, { portfolioId: string; usuarioId: string; criadoEm: string }>(),
  dominiosPersonalizados: new Map<string, DominioPersonalizado>(),
})

export type EstadoEmMemoria = ReturnType<typeof criarEstado>
