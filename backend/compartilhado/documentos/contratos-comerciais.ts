// Contratos de resposta das rotas comerciais e administrativas, transcritos dos serviços que produzem
// cada corpo (ServicoAssinaturas, ServicoAdministracao, ServicoMonitoramento, gerar-documentacao-tecnica).
// No Fastify 5 o schema declarado em `response` também SERIALIZA: uma chave que o serviço devolve e não
// está aqui desaparece da resposta. Por isso cada objeto lista todas as chaves possíveis e usa
// `additionalProperties: false`; campos condicionais entram em `properties` sem ir para `required`.

const uuid = { type: 'string', format: 'uuid', description: 'Identificador interno, não credencial.' } as const
const dataHora = { type: 'string', format: 'date-time' } as const
const centavos = { type: 'integer', minimum: 0, description: 'Valor em centavos (1990 = R$ 19,90).' } as const
const inteiro = (minimo = 0) => ({ type: 'integer', minimum: minimo }) as const

export const SITUACOES_DA_ASSINATURA = ['sem_assinatura', 'pendente', 'ativa', 'vencida', 'cancelada'] as const
export const STATUS_DO_PAGAMENTO = ['pendente', 'informado', 'pago', 'falhou', 'estornado'] as const
const periodicidade = { type: 'string', enum: ['mensal', 'anual'] } as const
const statusDaConta = { type: 'string', enum: ['ativo', 'bloqueado', 'removido'] } as const

// ---- Planos ----

export const vitrineSchema = {
  type: 'object', additionalProperties: false, required: ['ordem', 'destaque', 'cor', 'textoBotao'],
  properties: {
    ordem: { type: 'integer', minimum: 0, maximum: 1000 },
    destaque: { type: 'string', maxLength: 40 },
    cor: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
    textoBotao: { type: 'string', minLength: 2, maxLength: 40 },
  },
} as const

export const planoSchema = {
  type: 'object',
  required: ['id', 'nome', 'descricao', 'valorCentavos', 'periodicidade', 'limiteSitesPublicados', 'valorCriacaoCentavos', 'limiteManutencao', 'servicosInclusos', 'disponivel'],
  // Os extras condicionais (designDisponivel, vitrine, limiteGeracoesIA...) ficam fora de `required`
  // porque um plano sem eles omite a chave no corpo — medir o corpo real, não o desejo, é a regra
  // deste arquivo (T-013: PUT /admin/comercial/planos/{id} devolve PLANO + limiteGeracoesIA apenas).
  additionalProperties: false,
  properties: {
    id: { type: 'string', examples: ['essencial'] },
    nome: { type: 'string', examples: ['Site no ar'] },
    descricao: { type: 'string' },
    valorCentavos: { type: 'integer', minimum: 0, description: 'Valor mensal em centavos (1990 = R$ 19,90). Editável pela administração.', examples: [1990] },
    periodicidade,
    limiteSitesPublicados: { type: 'integer', description: 'Quantos sites a conta pode ter publicados ao mesmo tempo.', examples: [1] },
    valorCriacaoCentavos: { ...centavos, description: 'Criação inicial pela equipe G3, combinada e cobrada à parte do valor mensal (0 = sem criação).' },
    limiteManutencao: { type: 'integer', description: 'Limite de solicitações de manutenção por período de assinatura (0 = sem manutenção).', examples: [4] },
    servicosInclusos: { type: 'array', items: { type: 'string' }, description: 'Serviços inclusos no plano, editáveis pela administração.' },
    designDisponivel: { type: 'boolean', description: 'Permissão explícita para solicitar criação e design.' },
    cardapioDisponivel: { type: 'boolean', description: 'Permite publicar páginas com cardápio interativo.' },
    whatsappDisponivel: { type: 'boolean', description: 'Permite publicar páginas com o componente WhatsApp.' },
    gamificacaoDisponivel: { type: 'boolean', description: 'Permite publicar missões.' },
    cena3dDisponivel: { type: 'boolean', description: 'Permite publicar cenas 3D.' },
    efeitosDisponiveis: { type: 'boolean', description: 'Permite publicar cascatas, marcas animadas e partículas.' },
    limiteGeracoesIA: { type: 'integer', minimum: 0, maximum: 100, description: 'Cota mensal UTC de tentativas de geração por IA; zero desativa.' },
    disponivel: { type: 'boolean', description: 'Se novas pessoas podem contratar este plano.' },
    dominioProprioDisponivel: { type: 'boolean', description: 'Permite conectar domínios personalizados ao site.' },
    limiteDominiosPorSite: { type: 'integer', minimum: 0, description: 'Máximo de domínios personalizados por site.' },
    limiteDominiosPorConta: { type: 'integer', minimum: 0, description: 'Máximo de domínios personalizados por conta.' },
    vitrine: vitrineSchema,
    atualizadoEm: dataHora,
  },
} as const

// ---- Assinatura, pagamento e acesso ----

export const assinaturaSchema = {
  type: 'object', additionalProperties: false,
  required: ['id', 'usuarioId', 'planoId', 'valorCentavos', 'periodicidade', 'limiteSitesPublicados', 'status', 'criadaEm', 'atualizadaEm'],
  properties: {
    id: uuid,
    usuarioId: uuid,
    planoId: { type: 'string' },
    valorCentavos: centavos,
    periodicidade,
    limiteSitesPublicados: { type: 'integer', minimum: 0, maximum: 5 },
    status: { type: 'string', enum: ['pendente', 'ativa', 'cancelada'] },
    // Ausente enquanto não há ciclo pago; "vencida" é calculada pela data, nunca gravada.
    proximoVencimento: { ...dataHora, description: 'Fim do ciclo pago vigente; a situação "vencida" deriva desta data.' },
    criadaEm: dataHora,
    atualizadaEm: dataHora,
  },
} as const

export const acessoSchema = {
  type: 'object', additionalProperties: false, required: ['origem', 'limiteDeSitesPublicados'],
  properties: {
    origem: { type: 'string', enum: ['administradora', 'cortesia', 'assinatura', 'trial', 'nenhuma'], description: 'De onde vem o direito de publicar.' },
    limiteDeSitesPublicados: { type: ['integer', 'null'], minimum: 0, description: 'null = sem limite (administradora).' },
  },
} as const

export const periodoGratuitoSchema = {
  type: ['object', 'null'], additionalProperties: false, required: ['iniciadoEm', 'venceEm', 'diasRestantes'],
  properties: {
    iniciadoEm: { ...dataHora, description: 'Momento da primeira publicação.' },
    venceEm: dataHora,
    diasRestantes: { type: 'integer', minimum: 0 },
  },
  description: 'null para quem nunca publicou.',
} as const

// Uma cobrança Pix. `planoNome` e `motivoDaRecusa` são derivados: aparecem nas rotas que juntam
// planos e auditoria (Minha assinatura, Comercial), não são colunas da cobrança.
export const pagamentoSchema = {
  type: 'object', additionalProperties: false,
  required: ['id', 'assinaturaId', 'usuarioId', 'valorCentavos', 'moeda', 'status', 'metodo', 'criadoEm'],
  properties: {
    id: uuid,
    assinaturaId: uuid,
    usuarioId: uuid,
    valorCentavos: { ...centavos, description: 'Total cobrado, já com desconto do cupom quando houve.' },
    moeda: { type: 'string', const: 'BRL' },
    status: { type: 'string', enum: STATUS_DO_PAGAMENTO },
    metodo: { type: 'string', const: 'pix_manual' },
    // Snapshot do plano aceito no momento em que a cobrança foi aberta.
    planoId: { type: 'string' },
    aceiteAssinaturaEm: dataHora,
    cupomCodigo: { type: 'string' },
    descontoCentavos: centavos,
    planoValorCentavos: centavos,
    planoPeriodicidade: periodicidade,
    planoLimiteSites: { type: 'integer', minimum: 0 },
    nomePagador: { type: 'string', description: 'Nome informado para localizar o Pix no extrato.' },
    referenciaExterna: { type: 'string', description: 'Reservado para integração automática futura.' },
    txid: { type: 'string', description: 'Identificador único da cobrança no BR Code (campo 62/05).' },
    referenciaBancaria: { type: 'string', description: 'Referência do Pix no banco, registrada na confirmação; única entre pagamentos.' },
    criadoEm: dataHora,
    informadoEm: dataHora,
    pagoEm: dataHora,
    confirmadoPor: { ...uuid, description: 'Administradora que conferiu o recebimento e confirmou.' },
    planoNome: { type: 'string' },
    motivoDaRecusa: { type: 'string', description: 'Justificativa escrita pela administração quando a cobrança foi recusada.' },
  },
} as const

export const cortesiaSchema = {
  type: 'object', additionalProperties: false, required: ['id', 'usuarioId', 'limiteSitesPublicados', 'justificativa', 'concedidaEm'],
  properties: {
    id: uuid,
    usuarioId: uuid,
    tipo: { type: 'string', enum: ['cortesia', 'demonstracao_comercial'], description: 'demonstracao_comercial = conta testando tudo antes de confirmar a compra.' },
    limiteSitesPublicados: { type: 'integer', minimum: 1, maximum: 5 },
    justificativa: { type: 'string' },
    // Vazio na cortesia de transição criada pela migração para sites que já estavam publicados.
    concedidaPor: { ...uuid, description: 'Administradora que concedeu; ausente na cortesia de transição.' },
    concedidaEm: dataHora,
    revogadaEm: dataHora,
    revogadaPor: uuid,
    justificativaRevogacao: { type: 'string' },
  },
} as const

export const configuracaoPixSchema = {
  type: 'object', additionalProperties: false, required: ['chave', 'nomeRecebedor', 'cidade', 'qrCode', 'atualizadoEm'],
  properties: {
    chave: { type: 'string', description: 'Chave Pix do recebedor (prefira aleatória).' },
    nomeRecebedor: { type: 'string' },
    cidade: { type: 'string', description: 'Cidade normalizada para o campo 59 do BR Code.' },
    qrCode: { type: 'string', description: 'QR com imagem própria (URL HTTPS ou data URL); vazio = gerar por cobrança.' },
    atualizadoEm: dataHora,
  },
} as const

export const brCodeSchema = {
  type: ['object', 'null'], additionalProperties: false, required: ['payload', 'copiaECola', 'qrDataUrl'],
  properties: {
    payload: { type: 'string', description: 'Payload EMV completo, com o campo 63 (CRC16).' },
    copiaECola: { type: 'string', description: 'Pix Copia e Cola: o próprio payload textual.' },
    qrDataUrl: { type: 'string', description: 'QR Code PNG em data URL, gerado localmente.' },
  },
  description: 'null quando não há cobrança aberta ou o Pix ainda não foi configurado.',
} as const

const avisoComercialSchema = {
  type: 'object', additionalProperties: false, required: ['evento', 'titulo', 'mensagem'],
  properties: {
    evento: { type: 'string', enum: ['boas-vindas', 'trial-vencendo', 'assinatura-vencendo', 'assinatura-vencida', 'pagamento-confirmado'] },
    titulo: { type: 'string' },
    mensagem: { type: 'string' },
  },
} as const

// O corpo de "Minha assinatura" e de POST /me/assinatura/cancelar (que devolve a assinatura atualizada).
export const minhaAssinaturaSchema = {
  type: 'object', additionalProperties: false,
  required: ['avisosComerciais', 'plano', 'valorCentavos', 'periodicidade', 'situacao', 'acesso', 'sitesPublicados', 'pagamentos', 'oferta', 'ofertas', 'pix', 'brCode', 'contratacaoDisponivel', 'periodoGratuito', 'suspenso'],
  properties: {
    avisosComerciais: { type: 'array', items: avisoComercialSchema, description: 'Avisos internos vigentes, escritos pelas regras de comunicação comercial.' },
    plano: { type: 'object', additionalProperties: false, required: ['id', 'nome'], properties: { id: { type: 'string' }, nome: { type: 'string' } } },
    valorCentavos: centavos,
    periodicidade,
    situacao: { type: 'string', enum: SITUACOES_DA_ASSINATURA },
    proximoVencimento: dataHora,
    acesso: acessoSchema,
    sitesPublicados: inteiro(),
    pagamentos: { type: 'array', items: pagamentoSchema },
    oferta: { anyOf: [planoSchema, { type: 'null' }], description: 'Oferta principal da vitrine (a mais barata).' },
    ofertas: { type: 'array', items: planoSchema, description: 'Vitrine completa ordenada por vitrine.ordem e preço.' },
    pix: { anyOf: [configuracaoPixSchema, { type: 'null' }] },
    brCode: brCodeSchema,
    contratacaoDisponivel: { type: 'boolean', description: 'Se o Pix está configurado e a conta pode contratar.' },
    periodoGratuito: periodoGratuitoSchema,
    suspenso: { type: 'boolean', description: 'Suspensão manual pela administração.' },
  },
} as const

export const solicitacaoDePagamentoSchema = {
  type: 'object', additionalProperties: false, required: ['pagamento', 'pix', 'brCode'],
  properties: {
    pagamento: pagamentoSchema,
    pix: configuracaoPixSchema,
    brCode: { ...brCodeSchema, description: 'QR da cobrança: payload com valor e txid, copia e cola e imagem PNG.' },
  },
} as const

// ---- Área Comercial da administradora ----

export const visaoGeralSchema = {
  type: 'object', additionalProperties: false,
  required: ['mes', 'receitaDoMesCentavos', 'receitaRecorrenteCentavos', 'assinaturasAtivas', 'pagamentosPendentes', 'assinaturasVencidas', 'sitesPublicados', 'trialsAtivos', 'trialsVencendoEm7Dias', 'contasSuspensas'],
  properties: {
    mes: { type: 'string', examples: ['2026-12'], description: 'Mês de referência em UTC.' },
    receitaDoMesCentavos: { ...centavos, description: 'Pagamentos efetivamente recebidos no mês (UTC); cortesia nunca entra.' },
    receitaRecorrenteCentavos: { ...centavos, description: 'Assinaturas ativas; planos anuais divididos por 12.' },
    assinaturasAtivas: inteiro(),
    pagamentosPendentes: { ...inteiro(), description: 'Cobranças pendentes ou informadas aguardando conferência.' },
    assinaturasVencidas: inteiro(),
    sitesPublicados: inteiro(),
    trialsAtivos: inteiro(),
    trialsVencendoEm7Dias: inteiro(),
    contasSuspensas: inteiro(),
  },
} as const

export const clienteComercialSchema = {
  type: 'object', additionalProperties: false,
  required: ['id', 'nome', 'email', 'statusDaConta', 'criadoEm', 'ultimoAcessoEm', 'cortesiasConcedidas', 'pagamentosPendentes', 'plano', 'situacao', 'valorCentavos', 'acesso', 'sitesTotal', 'sitesPublicados', 'pagamentos', 'cortesias', 'periodoGratuito', 'suspenso', 'demonstracaoComercial'],
  properties: {
    id: uuid,
    nome: { type: 'string' },
    email: { type: 'string', format: 'email' },
    statusDaConta,
    criadoEm: dataHora,
    ultimoAcessoEm: { type: ['string', 'null'], format: 'date-time', description: 'null quando a conta nunca entrou.' },
    cortesiasConcedidas: { ...inteiro(), description: 'Cortesias do histórico, ativas e revogadas.' },
    pagamentosPendentes: { ...inteiro(), description: 'Cobranças pendentes ou informadas desta conta.' },
    plano: { type: 'object', additionalProperties: false, required: ['id', 'nome'], properties: { id: { type: 'string' }, nome: { type: 'string' } } },
    situacao: { type: 'string', enum: SITUACOES_DA_ASSINATURA },
    proximoVencimento: dataHora,
    valorCentavos: centavos,
    acesso: acessoSchema,
    sitesTotal: inteiro(),
    sitesPublicados: inteiro(),
    pagamentos: { type: 'array', items: pagamentoSchema },
    cortesias: { type: 'array', items: cortesiaSchema, description: 'Histórico de cortesias: quem concedeu/revogou e por quê.' },
    periodoGratuito: periodoGratuitoSchema,
    suspenso: { type: 'boolean' },
    demonstracaoComercial: { type: 'boolean', description: 'Conta em demonstração comercial: usa tudo e aguarda a confirmação da compra.' },
  },
} as const

export const pagamentoComercialSchema = {
  ...pagamentoSchema,
  required: [...pagamentoSchema.required, 'cliente'],
  properties: {
    ...pagamentoSchema.properties,
    cliente: {
      type: 'object', additionalProperties: false, required: ['id', 'nome', 'email'],
      properties: {
        id: uuid,
        nome: { type: 'string', description: '"Conta indisponível" quando a conta saiu da plataforma.' },
        email: { type: 'string', description: 'Vazio quando a conta não está mais disponível.' },
        papel: { type: 'string', enum: ['administradora', 'usuario'] },
        status: statusDaConta,
      },
    },
  },
} as const

const acoesDeAuditoria = [
  'cortesia_concedida', 'cortesia_revogada', 'demonstracao_concedida', 'compra_confirmada', 'plano_alterado', 'pix_alterado', 'pagamento_confirmado', 'pagamento_recusado',
  'conta_suspensa', 'conta_reativada', 'servico_atualizado', 'edicao_autorizada', 'edicao_revogada', 'edicao_administrativa',
  'conta_bloqueada', 'conta_desbloqueada', 'conta_removida', 'sessoes_revogadas', 'plano_da_conta_alterado', 'site_suspenso',
  'site_reativado', 'site_transferido', 'administrador_promovido', 'administrador_removido', 'infraestrutura_alterada',
  'campanha_alterada', 'cupom_alterado', 'plano_criado', 'comunicacao_alterada',
] as const

// Cada evento guarda QUEM fez e, quando o alvo é uma conta, o nome e o e-mail dela. `administradoraId`
// fica na resposta porque é a chave original do registro: `administradora` é o mesmo autor resolvido.
export const auditoriaSchema = {
  type: 'object', additionalProperties: false,
  required: ['id', 'administradoraId', 'acao', 'alvo', 'detalhes', 'criadaEm'],
  properties: {
    id: uuid,
    administradoraId: uuid,
    acao: { type: 'string', enum: acoesDeAuditoria },
    alvo: { type: 'string', description: 'Id da conta-alvo, id da cobrança, ou rótulo fixo ("pix_manual", "vitrine", "regua").' },
    // Muda com a ação: antes/depois de um plano, justificativa de uma recusa, referência de um Pix.
    detalhes: { type: 'object', additionalProperties: true, description: 'Detalhes específicos da ação, como antes/depois e justificativa.' },
    criadaEm: dataHora,
    administradora: {
      anyOf: [
        { type: 'object', additionalProperties: false, required: ['id', 'nome', 'email'], properties: { id: uuid, nome: { type: 'string' }, email: { type: 'string' } } },
        { type: 'null' },
      ],
      description: 'null quando a administradora que agiu não está mais na plataforma.',
    },
    alvoNome: { type: 'string' },
    alvoEmail: { type: 'string' },
  },
} as const

// ---- Administração de sites e contas ----

export const siteAdministrativoSchema = {
  type: 'object', additionalProperties: false,
  required: ['id', 'usuarioId', 'endereco', 'nome', 'tipo', 'publicado', 'criadoEm', 'atualizadoEm', 'proprietario', 'planoId', 'disponibilidade', 'suspensoPelaAdministracao'],
  properties: {
    id: uuid,
    usuarioId: uuid,
    endereco: { type: 'string' },
    nome: { type: 'string' },
    tipo: { type: 'string', description: 'Origem do site (modelo usado na criação).' },
    publicado: { type: 'boolean', description: 'Se a dona publicou; independe de estar no ar.' },
    criadoEm: dataHora,
    atualizadoEm: dataHora,
    proprietario: {
      anyOf: [
        { type: 'object', additionalProperties: false, required: ['id', 'nome', 'email'], properties: { id: uuid, nome: { type: 'string' }, email: { type: 'string' } } },
        { type: 'null' },
      ],
      description: 'null quando a conta dona não está mais na plataforma.',
    },
    planoId: { type: 'string', description: 'Plano em vigor para a publicação; "gratuito" sem assinatura contratada.' },
    disponibilidade: { type: 'string', enum: ['no_ar', 'fora_do_ar'], description: '"no_ar" exige publicado E aprovação na portaria de acesso.' },
    // Só em site publicado e só quando há motivo: vencimento, suspensão de conta ou do próprio site.
    motivoDaSuspensao: { type: 'string' },
    suspensoPelaAdministracao: { type: 'boolean', description: 'Suspensão específica deste site.' },
  },
} as const

export const detalheUsuarioSchema = {
  ...clienteComercialSchema,
  required: [...clienteComercialSchema.required, 'sessoesAtivas', 'sites', 'acoes'],
  properties: {
    ...clienteComercialSchema.properties,
    sessoesAtivas: { ...inteiro(), description: 'Contagem de sessões vivas; tokens nunca são listados.' },
    sites: { type: 'array', items: siteAdministrativoSchema },
    acoes: { type: 'array', items: auditoriaSchema, description: 'Histórico administrativo desta conta, da mais recente para a mais antiga.' },
  },
} as const

export const suspensaoDeSiteSchema = {
  type: 'object', additionalProperties: false, required: ['portfolioId', 'motivo', 'suspensoEm'],
  properties: {
    portfolioId: uuid,
    motivo: { type: 'string' },
    suspensoPor: uuid,
    suspensoEm: dataHora,
    reativadoEm: dataHora,
    reativadoPor: uuid,
    justificativaReativacao: { type: 'string' },
  },
} as const

export const suspensaoDeContaSchema = {
  type: 'object', additionalProperties: false, required: ['usuarioId', 'justificativa', 'suspensaEm'],
  properties: {
    usuarioId: uuid,
    justificativa: { type: 'string' },
    suspensaPor: uuid,
    suspensaEm: dataHora,
    reativadaEm: dataHora,
    reativadaPor: uuid,
    justificativaReativacao: { type: 'string' },
  },
} as const

// ---- Infraestrutura ----

const estado = { type: 'string', enum: ['ok', 'falha', 'nao_verificado'], description: 'nao_verificado = a aplicação não tem como conferir de dentro dela.' } as const

export const infraestruturaSchema = {
  type: 'object', additionalProperties: false,
  required: ['verificadoEm', 'aplicacao', 'banco', 'email', 'leituraPublica', 'requisicoes', 'incidentes', 'backups', 'configuracao'],
  properties: {
    verificadoEm: dataHora,
    aplicacao: {
      type: 'object', additionalProperties: false,
      required: ['liveness', 'readiness', 'iniciadoEm', 'uptimeSegundos', 'ambiente', 'versao', 'commit', 'ultimoDeploy'],
      properties: {
        liveness: estado,
        readiness: { ...estado, description: 'Acompanha a resposta do banco.' },
        iniciadoEm: dataHora,
        uptimeSegundos: { type: 'number', minimum: 0 },
        ambiente: { type: 'string' },
        versao: { type: ['string', 'null'], description: 'null fora de um build empacotado pelo npm.' },
        commit: { type: ['string', 'null'], description: 'null quando o ambiente não expõe o commit do deploy.' },
        ultimoDeploy: { type: 'object', additionalProperties: false, required: ['estado'], properties: { estado } },
      },
    },
    banco: {
      type: 'object', additionalProperties: false, required: ['estado', 'tipo', 'latenciaMs'],
      properties: { estado, tipo: { type: 'string' }, latenciaMs: { type: 'number', minimum: 0 }, erro: { type: 'string' } },
    },
    email: {
      type: 'object', additionalProperties: false, required: ['estado', 'detalhe', 'entregaReal'],
      properties: { estado, detalhe: { type: 'string' }, entregaReal: { type: 'object', additionalProperties: false, required: ['estado'], properties: { estado } } },
    },
    leituraPublica: {
      type: 'object', additionalProperties: false, required: ['estado', 'latenciaMs'],
      properties: { estado, latenciaMs: { type: 'number', minimum: 0 } },
    },
    requisicoes: {
      type: 'object', additionalProperties: false,
      required: ['janelaMinutos', 'total', 'errosDeServidor', 'taxaDeErros', 'latenciaMediaMs', 'latenciaP95Ms'],
      properties: {
        janelaMinutos: { type: 'number', minimum: 1, description: 'Janela medida na memória do processo: reiniciar zera.' },
        total: inteiro(),
        errosDeServidor: inteiro(),
        taxaDeErros: { type: ['number', 'null'], minimum: 0, maximum: 1, description: 'null sem tráfego na janela.' },
        latenciaMediaMs: { type: ['integer', 'null'], minimum: 0 },
        latenciaP95Ms: { type: ['integer', 'null'], minimum: 0 },
      },
    },
    incidentes: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['id', 'tipo', 'descricao', 'em'],
        properties: { id: { type: 'integer', minimum: 1 }, tipo: { type: 'string' }, descricao: { type: 'string' }, em: dataHora },
      },
      description: 'Incidentes desde a última inicialização; repetições do mesmo problema viram um registro por minuto.',
    },
    backups: { type: 'object', additionalProperties: false, required: ['estado', 'detalhe'], properties: { estado, detalhe: { type: 'string' } } },
    configuracao: {
      type: 'object', additionalProperties: false, required: ['itens', 'observacoes', 'atualizadoEm'],
      properties: {
        itens: {
          type: 'array',
          items: {
            type: 'object', additionalProperties: false, required: ['id', 'categoria', 'nome', 'provedor', 'descricao'],
            properties: { id: { type: 'string' }, categoria: { type: 'string' }, nome: { type: 'string' }, provedor: { type: 'string' }, descricao: { type: 'string' } },
          },
        },
        observacoes: { type: 'string' },
        atualizadoEm: dataHora,
      },
    },
  },
} as const

export const configuracaoInfraestruturaSchema = { ...infraestruturaSchema.properties.configuracao } as const

// Índice técnico estático gerado no build por `backend/compartilhado/validacao/gerar-documentacao-tecnica.mjs` (metadados, nunca conteúdo).
// Documentação dos testes gerada por `npm run docs:testes` (features, código de teste, cobertura e último resultado).
// Os itens internos são abertos de propósito: o formato completo é definido por documentacao-de-testes.ts.
const listaDeObjetos = (descricao: string) => ({ type: 'array', description: descricao, items: { type: 'object', additionalProperties: true } }) as const
export const documentacaoDeTestesSchema = {
  type: 'object', additionalProperties: false,
  required: ['geradoEm', 'resumo', 'execucao', 'arvore', 'features', 'arquivos', 'regras', 'cobertura', 'comparacao', 'duplicidades', 'desativados', 'rastreabilidade'],
  properties: {
    geradoEm: { type: 'string', format: 'date-time', description: 'Momento em que o JSON foi gerado.' },
    resumo: {
      type: 'object', additionalProperties: false,
      required: ['features', 'cenarios', 'arquivosDeTeste', 'casos', 'assercoes', 'rotasCitadas', 'aprovados', 'falhas', 'pulados', 'naoExecutados'],
      properties: {
        features: { type: 'integer' }, cenarios: { type: 'integer' }, arquivosDeTeste: { type: 'integer' }, casos: { type: 'integer' },
        assercoes: { type: 'integer' }, rotasCitadas: { type: 'integer' }, aprovados: { type: 'integer' }, falhas: { type: 'integer' },
        pulados: { type: 'integer' }, naoExecutados: { type: 'integer', description: 'Cenários sem resultado em test-results/. Nunca é tratado como aprovado.' },
      },
    },
    execucao: {
      type: 'object', additionalProperties: true,
      description: 'Último resultado lido de test-results/ (unitarios e playwright são null quando o arquivo não existe) e as falhas com mensagem e anexos.',
    },
    arvore: listaDeObjetos('Tipo > camada > módulo > funcionalidade > cenário.'),
    features: listaDeObjetos('Funcionalidades (.feature): história, tags, cenários, passos, provas e revisão de qualidade.'),
    arquivos: listaDeObjetos('Arquivos de tests/ com código-fonte, casos, asserções, rotas, imports e arquivos relacionados.'),
    regras: listaDeObjetos('Regras de negócio (campo "por quê" de cada cenário).'),
    cobertura: listaDeObjetos('Cobertura por módulo: features, cenários, arquivos, casos, asserções e rotas.'),
    comparacao: { type: 'object', additionalProperties: true, description: 'Testes sem feature, provas que apontam para arquivo ou caso inexistente.' },
    duplicidades: { type: 'object', additionalProperties: true },
    desativados: listaDeObjetos('skip, fixme, only e tags de cenário desativado.'),
    rastreabilidade: listaDeObjetos('Requisito (@FEAT) > cenário (@CT) > arquivo e caso > resultado.'),
  },
} as const

export const indiceDeCodigoSchema = {
  type: 'array',
  items: {
    type: 'object', additionalProperties: false,
    required: ['caminho', 'grupo', 'linhas', 'tipo', 'simbolos', 'dependencias', 'rotas', 'tabelas', 'operacoes', 'casos', 'regras'],
    properties: {
      caminho: { type: 'string', description: 'Caminho relativo à raiz do repositório.' },
      grupo: { type: 'string', description: 'Agrupamento usado no índice (ex.: Build e infraestrutura).' },
      linhas: { type: 'integer', minimum: 0 },
      tipo: { type: 'string', description: 'Extensão do arquivo, ou "biblioteca" para pacote minificado.' },
      simbolos: {
        type: 'array',
        items: {
          type: 'object', additionalProperties: false,
          required: ['nome', 'pai', 'classe', 'linha', 'fim', 'parametros', 'membros', 'chamadas', 'exportado'],
          properties: {
            nome: { type: 'string' },
            pai: { type: 'string', description: 'Vazio para declaração de nível de módulo.' },
            classe: { type: 'string', enum: ['função', 'classe', 'método', 'constante', 'interface', 'tipo'] },
            linha: { type: 'integer', minimum: 1 },
            fim: { type: 'integer', minimum: 1 },
            parametros: { type: 'array', items: { type: 'string' } },
            membros: { type: 'array', items: { type: 'string' }, description: 'Campos declarados em interface.' },
            chamadas: { type: 'array', items: { type: 'string' }, description: 'Até 30 chamadas feitas pela declaração.' },
            exportado: { type: 'boolean' },
          },
        },
      },
      dependencias: { type: 'array', items: { type: 'string' }, description: 'Módulos importados ou exportados pelo arquivo.' },
      rotas: { type: 'array', items: { type: 'string' }, description: 'Rotas no formato "MÉTODO /caminho" declaradas no arquivo.' },
      tabelas: { type: 'array', items: { type: 'string' }, description: 'Tabelas citadas em SQL e queries.' },
      operacoes: { type: 'array', items: { type: 'string' }, description: 'Operações de banco (CREATE TABLE, ALTER TABLE...).' },
      casos: { type: 'array', items: { type: 'integer', minimum: 1 }, description: 'Linhas de casos de teste no arquivo.' },
      regras: { type: 'integer', minimum: 0, description: 'Contagem de blocos de chaves: medida bruta de densidade de regras.' },
    },
  },
} as const

// ---- Paginação ----

export const paginaDe = (item: unknown, extras: Record<string, unknown> = {}) => ({
  type: 'object', additionalProperties: false,
  required: ['itens', 'total', 'pagina', 'porPagina', 'totalDePaginas', ...Object.keys(extras)],
  properties: {
    itens: { type: 'array', items: item },
    total: { ...inteiro(), description: 'Itens que passaram pelos filtros, antes da paginação.' },
    pagina: inteiro(1),
    porPagina: { ...inteiro(1), description: 'Ajustado para 1..100.' },
    totalDePaginas: { ...inteiro(1), description: 'Sempre ao menos 1, mesmo com a lista vazia.' },
    ...extras,
  },
}) as const
