# Matriz de rastreabilidade

Gerada por `npm run docs:operacoes` a partir do código. Não edite à mão: mude o código e regrave.

Como ler: **Tela** → **Endpoint** → **Controlador** (contrato HTTP) → **Serviço** (regra) → **Repositório** (persistência) → **Tabela** → **Regra de negócio** (o `summary` do Swagger) → **Testes** que citam a rota. `—` quer dizer que o elo não foi encontrado no código; isso não prova que ele não existe.

O repositório é um só (`backend/compartilhado/banco/repositorio-plataforma.ts`): em memória nos testes e PostgreSQL em produção. As tabelas vêm do SQL da classe PostgreSQL. A coluna de testes conta arquivos que citam a rota; teste não é consumidor funcional.

## Administração de contas

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| telas/assinatura/assinatura.ts | `PUT /admin/usuarios/{id}/status` | controlador-usuarios.ts | servico-administracao.ts › bloquearConta | atualizarStatusUsuario, encerrarSessoesDoUsuario | sessoes, usuarios | Bloqueia ou desbloqueia uma conta | — |
| telas/assinatura/assinatura.ts | `GET /admin/usuarios` | controlador-usuarios.ts | servico-administracao.ts › listarUsuarios | — | — | Lista as contas com busca, filtros e paginação | 5: e2e/administradores.spec.ts, unitario/administracao-de-contas.test.mjs, unitario/assinaturas.test.mjs… |
| telas/assinatura/assinatura.ts | `GET /admin/usuarios/{id}` | controlador-usuarios.ts | servico-administracao.ts › detalharUsuario | listarAuditoriaComercial, listarSessoes, listarSitesAdministrativos, listarSuspensoesDeSites | auditoria_comercial, portfolios, sessoes, sites_suspensos | Detalha uma conta | 2: unitario/administracao-de-contas.test.mjs, unitario/papel-de-administrador.test.mjs |
| telas/assinatura/assinatura.ts | `GET /admin/administradores` | controlador-usuarios.ts | servico-administracao.ts › listarAdministradores | listarUsuarios | usuarios | Lista quem administra a plataforma | 1: unitario/papel-de-administrador.test.mjs |
| telas/assinatura/assinatura.ts | `PUT /admin/usuarios/{id}/papel` | controlador-usuarios.ts | servico-administracao.ts › definirPapel | atualizarPapelUsuario, encerrarSessoesDoUsuario, listarUsuarios | sessoes, usuarios | Marca ou desmarca uma conta como administradora | — |
| telas/assinatura/assinatura.ts | `POST /admin/usuarios/{id}/revogar-sessoes` | controlador-usuarios.ts | servico-administracao.ts › revogarSessoes | encerrarSessoesDoUsuario | sessoes | Encerra todas as sessões da conta | 1: unitario/administracao-de-contas.test.mjs |
| telas/assinatura/assinatura.ts | `POST /admin/usuarios/{id}/remover` | controlador-usuarios.ts | servico-administracao.ts › removerConta | atualizarStatusUsuario, encerrarSessoesDoUsuario | sessoes, usuarios | Remove a conta (exclusão lógica) | 1: unitario/administracao-de-contas.test.mjs |
| telas/assinatura/assinatura.ts | `POST /admin/usuarios/{id}/plano` | controlador-usuarios.ts | servico-assinaturas.ts › alterarPlanoDaConta | buscarAssinatura, buscarPlano, salvarAssinatura | assinaturas, planos | Troca o plano de uma conta com assinatura contratada | 1: unitario/administracao-de-contas.test.mjs |

## Assistente do site

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| compartilhado/assistente/gerenciador-ia.js | `GET /me/assistant` | controlador.ts | servico-usuario.ts › buscarProprio | buscarPortfolioPorUsuario, listarAliases | aliases_endereco, portfolios, usuarios | Retorna o rascunho do assistente da conta | 5: e2e/assistente-do-acai.spec.ts, e2e/assistente-funcional.spec.ts, e2e/fluxos-da-ia.spec.ts… |
| compartilhado/assistente/gerenciador-ia.js | `PUT /me/assistant` | controlador.ts | servico-usuario.ts › buscarProprio | buscarPortfolioPorUsuario, listarAliases | aliases_endereco, portfolios, usuarios | Salva o rascunho do assistente | 1: e2e/fluxos-da-ia.spec.ts |
| compartilhado/assistente/gerenciador-ia.js | `POST /me/assistant/gerar-fluxos` | controlador.ts | servico-usuario.ts › buscarProprio | buscarPortfolioPorUsuario, listarAliases | aliases_endereco, portfolios, usuarios | Adiciona conversas a partir do portfólio | — |
| compartilhado/assistente/gerenciador-ia.js | `POST /me/assistant/publish` | controlador.ts | servico-usuario.ts › buscarProprio | buscarPortfolioPorUsuario, listarAliases | aliases_endereco, portfolios, usuarios | Publica o rascunho do assistente | — |
| compartilhado/assistente/gerenciador-ia.js | `POST /me/assistant/lab/message` | controlador.ts | servico-usuario.ts › buscarProprio | buscarPortfolioPorUsuario, listarAliases | aliases_endereco, portfolios, usuarios | Testa uma mensagem no rascunho | — |
| compartilhado/assistente/gerenciador-ia.js | `POST /me/assistant/lab/tests` | controlador.ts | servico-usuario.ts › buscarProprio | buscarPortfolioPorUsuario, listarAliases | aliases_endereco, portfolios, usuarios | Executa os cenários do laboratório | — |
| compartilhado/assistente/chat-conversacional.js<br>telas/site-publico/AssistenteDoSite.tsx | `POST /sites/{endereco}/assistant/messages` | controlador.ts | servico-usuario.ts › buscarPublicado | buscarPortfolioPublicado | aliases_endereco, portfolios | Conversa com o assistente publicado de um portfólio | 1: e2e/assistente-funcional.spec.ts |

## Autenticação e conta

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| compartilhado/ponte-api.js<br>telas/login/sessao.ts | `POST /auth/register` | controlador.ts | servico-autenticacao.ts › solicitarCadastro | buscarUsuarioPorEmail | usuarios | Solicita a criação de uma conta | 2: carga/leitura-publica.mjs, unitario/contato.test.mjs |
| telas/login/sessao.ts | `POST /auth/register/verify` | controlador.ts | servico-autenticacao.ts › confirmarCadastro | criarUsuarioComPortfolio, verificarCodigoAutenticacao | aliases_endereco, codigos_autenticacao, portfolios, usuarios | Confirma o cadastro e inicia uma sessão | 2: carga/leitura-publica.mjs, unitario/contratos-de-corpo.test.mjs |
| compartilhado/ponte-api.js<br>telas/login/sessao.ts | `POST /auth/login` | controlador.ts | servico-autenticacao.ts › autenticar | buscarUsuarioPorEmail, limparTentativasAutenticacao | tentativas_autenticacao, usuarios | Autentica uma conta com senha | — |
| telas/login/sessao.ts | `POST /auth/login/code` | controlador.ts | servico-autenticacao.ts › solicitarCodigoLogin | buscarUsuarioPorEmail | usuarios | Solicita um código para entrar | — |
| telas/login/sessao.ts | `POST /auth/login/code/verify` | controlador.ts | servico-autenticacao.ts › autenticarComCodigo | buscarUsuarioPorEmail, verificarCodigoAutenticacao | codigos_autenticacao, usuarios | Valida o código de acesso | — |
| telas/login/sessao.ts | `POST /auth/password/forgot` | controlador.ts | servico-autenticacao.ts › solicitarRedefinicaoSenha | buscarUsuarioPorEmail | usuarios | Solicita a recuperação de senha | — |
| telas/login/sessao.ts | `POST /auth/password/reset` | controlador.ts | servico-autenticacao.ts › redefinirSenha | redefinirSenhaComCodigo | codigos_autenticacao, sessoes, usuarios | Redefine a senha com um código de e-mail | — |
| — (sem-consumidor-comprovado) | `GET /auth/google` | controlador.ts | — | — | — | Inicia o login com Google | 1: unitario/cobertura-auditada.test.mjs |
| telas/login/sessao.ts | `POST /auth/google/start` | controlador.ts | — | — | — | Prepara o login com Google | 1: unitario/auth-flows.test.mjs |
| telas/login/sessao.ts | `POST /auth/google/link` | controlador.ts | — | — | — | Inicia a vinculação da conta Google autenticada | — |
| — (integracao-externa) | `GET /auth/google/callback` | controlador.ts | URL › toString | consumirEstadoOAuthGoogle, criarTicketLoginGoogle | estados_oauth_google, tickets_login_google | Recebe a resposta do Google OAuth | 5: unitario/alterar-senha-recuperacao.test.mjs, unitario/auth-flows.test.mjs, unitario/cobertura-auditada.test.mjs… |
| telas/login/sessao.ts | `POST /auth/google/session` | controlador.ts | — | buscarUsuarioPorId, consumirTicketLoginGoogle | tickets_login_google, usuarios | Troca um ticket Google por uma sessão | — |
| telas/login/sessao.ts | `POST /auth/mfa/verify` | controlador.ts | — | buscarDesafioMfa, buscarUsuarioPorId, consumirRecuperacaoMfa, verificarDesafioMfa | mfa_administrativa, mfa_recuperacao_consumida, usuarios | Confirma o segundo fator administrativo | — |
| telas/login/sessao.ts | `GET /auth/me` | controlador.ts | — | buscarUsuarioPorId | usuarios | Retorna a conta autenticada | 8: e2e/comercial-g3.spec.ts, e2e/editor-leve.spec.ts, e2e/importacao-de-imagens.spec.ts… |
| telas/login/sessao.ts | `GET /auth/sessions` | controlador.ts | — | listarSessoes | sessoes | Lista as sessões ativas da conta | — |
| telas/login/sessao.ts | `DELETE /auth/sessions/{id}` | controlador.ts | — | encerrarSessao | sessoes | Revoga uma sessão da conta | — |
| compartilhado/ponte-api.js<br>telas/login/sessao.ts | `POST /auth/logout` | controlador.ts | — | encerrarSessao | sessoes | Encerra a sessão atual | 1: e2e/sessao-http.spec.ts |
| compartilhado/ponte-api.js<br>telas/login/sessao.ts | `PUT /auth/password` | controlador.ts | servico-autenticacao.ts › alterarSenha | atualizarSenha, buscarUsuarioPorId, encerrarSessoesDoUsuario | sessoes, usuarios | Altera a senha da conta autenticada | — |
| telas/login/sessao.ts | `DELETE /auth/account` | controlador.ts | servico-autenticacao.ts › excluirConta | buscarUsuarioPorId, excluirUsuario | usuarios | Exclui definitivamente a conta autenticada | — |
| telas/login/sessao.ts | `PATCH /auth/account` | controlador.ts | servico-autenticacao.ts › atualizarNome | atualizarNomeUsuario, buscarUsuarioPorId | usuarios | Atualiza os dados da conta autenticada | — |

## Autorização de edição

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| telas/assinatura/assinatura.ts | `GET /me/autorizacoes` | controlador-autorizacao.ts | servico-autorizacao.ts › minhasAutorizacoes | listarAutorizacoesEdicao | autorizacao_edicao | Lista as autorizações de edição concedidas pela própria conta | 1: unitario/autorizacao-edicao.test.mjs |
| telas/assinatura/assinatura.ts | `POST /me/autorizacoes` | controlador-autorizacao.ts | servico-autorizacao.ts › conceder | buscarPortfolioPorUsuario, buscarUsuarioPorId, criarAutorizacaoEdicao, registrarAuditoriaComercial | auditoria_comercial, autorizacao_edicao, portfolios, usuarios | Concede à administração autorização para editar UM site, com prazo | — |
| telas/assinatura/assinatura.ts | `POST /me/autorizacoes/{id}/revogar` | controlador-autorizacao.ts | servico-autorizacao.ts › revogar | buscarAutorizacaoEdicao, buscarUsuarioPorId, registrarAuditoriaComercial, salvarAutorizacaoEdicao | auditoria_comercial, autorizacao_edicao, usuarios | Revoga uma autorização de edição concedida pela conta | — |

## Comercial e pagamentos (administração)

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| telas/assinatura/assinatura.ts | `GET /admin/comercial/campanha` | controlador-assinaturas.ts | servico-assinaturas.ts › buscarCampanha | buscarCampanhaComercial | campanha_comercial | Consulta configuração da campanha | 1: e2e/comercial-g3.spec.ts |
| telas/assinatura/assinatura.ts | `PUT /admin/comercial/campanha` | controlador-assinaturas.ts | servico-assinaturas.ts › atualizarCampanha | buscarConfiguracaoPix, salvarCampanhaComercial | campanha_comercial, configuracao_pix | Configura campanha de banner e aviso da conta | — |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/comunicacoes` | controlador-assinaturas.ts | servico-assinaturas.ts › buscarComunicacoes | — | — | Consulta regras de comunicação comercial | 2: e2e/comercial-g3.spec.ts, unitario/periodo-gratuito.test.mjs |
| telas/assinatura/assinatura.ts | `PUT /admin/comercial/comunicacoes` | controlador-assinaturas.ts | servico-assinaturas.ts › atualizarComunicacoes | listarCupons, salvarComunicacoes | comunicacoes_comerciais, cupons_comerciais | Configura eventos, mensagens e dias de envio | — |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/cupons` | controlador-assinaturas.ts | servico-assinaturas.ts › listarCupons | listarCupons | cupons_comerciais | Lista cupons configurados | — |
| telas/assinatura/assinatura.ts | `PUT /admin/comercial/cupons` | controlador-assinaturas.ts | servico-assinaturas.ts › atualizarCupom | buscarCupom, buscarPlano, salvarCupom | cupons_comerciais, planos | Cria ou atualiza cupom pelo código | — |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/visao-geral` | controlador-assinaturas.ts | servico-assinaturas.ts › visaoGeral | contarSitesPorUsuario, listarAssinaturas, listarPagamentos, listarPeriodosGratuitos, listarSuspensoesAdministrativas | assinaturas, pagamentos, periodo_gratuito, portfolios, suspensoes_administrativas | Indicadores comerciais | — |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/clientes` | controlador-assinaturas.ts | servico-assinaturas.ts › listarClientes | contarSitesPorUsuario, listarAssinaturas, listarCortesias, listarPagamentos, listarPeriodosGratuitos, listarPlanos, listarSuspensoesAdministrativas, listarUsuarios, ultimosAcessos | assinaturas, cortesias, pagamentos, periodo_gratuito, planos, portfolios, sessoes, suspensoes_administrativas, usuarios | Lista as contas comuns com plano, situação, acesso e pagamentos | — |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/pagamentos` | controlador-assinaturas.ts | servico-assinaturas.ts › listarPagamentosComerciais | listarPagamentos, listarPlanos, listarUsuarios | pagamentos, planos, usuarios | Lista todas as cobranças e avisos de pagamento | 2: unitario/assinaturas.test.mjs, unitario/servicos.test.mjs |
| telas/assinatura/assinatura.ts | `POST /admin/comercial/clientes/{id}/cortesia` | controlador-assinaturas.ts | servico-assinaturas.ts › concederCortesia | salvarCortesia | cortesias | Concede acesso cortesia para publicar | — |
| telas/assinatura/assinatura.ts | `POST /admin/comercial/clientes/{id}/cortesia/revogar` | controlador-assinaturas.ts | servico-assinaturas.ts › revogarCortesia | buscarCortesiaAtiva, salvarCortesia | cortesias | Revoga o acesso cortesia | — |
| telas/assinatura/assinatura.ts | `POST /admin/comercial/clientes/{id}/suspender` | controlador-assinaturas.ts | servico-assinaturas.ts › suspenderConta | buscarSuspensaoAdministrativa, salvarSuspensaoAdministrativa | suspensoes_administrativas | Suspende o acesso público aos sites da conta | — |
| telas/assinatura/assinatura.ts | `POST /admin/comercial/clientes/{id}/reativar` | controlador-assinaturas.ts | servico-assinaturas.ts › reativarConta | buscarSuspensaoAdministrativa, salvarSuspensaoAdministrativa | suspensoes_administrativas | Reativa uma conta suspensa | — |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/modalidades-pagamento` | controlador-assinaturas.ts | — | — | — | Consulta as modalidades de pagamento e preparação do Asaas | 2: e2e/central-administrativa.spec.ts, unitario/pix-semiautomatico.test.mjs |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/pix` | controlador-assinaturas.ts | servico-assinaturas.ts › buscarConfiguracaoPix | buscarConfiguracaoPix | configuracao_pix | Lê a configuração do Pix semiautomático | 3: e2e/administradores.spec.ts, e2e/central-administrativa.spec.ts, unitario/inventario-testes.test.mjs |
| telas/assinatura/assinatura.ts | `PUT /admin/comercial/pix` | controlador-assinaturas.ts | servico-assinaturas.ts › atualizarConfiguracaoPix | salvarConfiguracaoPix | configuracao_pix | Configura o Pix semiautomático | 1: e2e/administradores.spec.ts |
| telas/assinatura/assinatura.ts | `POST /admin/comercial/pagamentos/{id}/confirmar` | controlador-assinaturas.ts | servico-assinaturas.ts › confirmarPagamento | buscarAssinatura, buscarPagamento, confirmarPagamentoManual | assinaturas, comunicacoes_comerciais, pagamentos | Confirma um Pix recebido, registrando a referência bancária | — |
| telas/assinatura/assinatura.ts | `POST /admin/comercial/pagamentos/{id}/recusar` | controlador-assinaturas.ts | servico-assinaturas.ts › recusarPagamento | buscarPagamento, encerrarPagamento | assinaturas, pagamentos | Recusa uma solicitação de pagamento | — |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/auditoria` | controlador-assinaturas.ts | servico-assinaturas.ts › listarAuditoria | listarAuditoriaComercial | auditoria_comercial | Lista o histórico das ações administrativas | 2: e2e/comercial-g3.spec.ts, unitario/papel-de-administrador.test.mjs |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/planos` | controlador-assinaturas.ts | servico-assinaturas.ts › listarPlanos | listarPlanos | planos | Lista os planos configuráveis | 2: e2e/administradores.spec.ts, e2e/comercial-g3.spec.ts |
| telas/assinatura/assinatura.ts | `POST /admin/comercial/planos` | controlador-assinaturas.ts | servico-assinaturas.ts › criarPlanoPersonalizado | buscarPlano, criarPlano | planos | Cria plano ou combo indisponível a partir de plano pago | — |
| telas/assinatura/assinatura.ts | `PUT /admin/comercial/planos/{id}` | controlador-assinaturas.ts | servico-assinaturas.ts › atualizarPlano | buscarPlano, salvarPlano | planos | Altera um plano | 1: e2e/administradores.spec.ts |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/servicos` | controlador-servicos.ts | servico-servicos.ts › listarParaAdministracao | listarSolicitacoesServico, listarUsuarios | solicitacoes_servico, usuarios | Lista as solicitações de serviço de todas as contas | 1: unitario/servicos.test.mjs |
| telas/assinatura/assinatura.ts | `PUT /admin/comercial/servicos/{id}` | controlador-servicos.ts | servico-servicos.ts › responder | buscarSolicitacaoServico, buscarUsuarioPorId, registrarAuditoriaComercial, salvarSolicitacaoServico | auditoria_comercial, solicitacoes_servico, usuarios | Responde ou muda o status de uma solicitação de serviço | — |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/autorizacoes` | controlador-autorizacao.ts | servico-autorizacao.ts › listarParaAdministracao | listarAutorizacoesEdicao, listarUsuarios | autorizacao_edicao, usuarios | Lista as autorizações de edição de todas as contas | 1: unitario/autorizacao-edicao.test.mjs |
| telas/assinatura/assinatura.ts | `GET /admin/comercial/sites/{endereco}` | controlador-autorizacao.ts | servico-autorizacao.ts › lerSite | — | — | Lê o rascunho de um site com autorização de edição ativa | 1: unitario/autorizacao-edicao.test.mjs |
| telas/assinatura/assinatura.ts | `PUT /admin/comercial/sites/{endereco}` | controlador-autorizacao.ts | servico-autorizacao.ts › editarSite | buscarUsuarioPorId, registrarAuditoriaComercial | auditoria_comercial, usuarios | Edita um site com autorização de edição ativa da dona | — |

## Contato do site publicado

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| — (sem-consumidor-comprovado) | `POST /sites/{endereco}/contato` | controlador-contato.ts | servico-contato.ts › receber | buscarPortfolioPublicado, criarContato | aliases_endereco, mensagens_contato, portfolios | Envia uma mensagem pelo formulário de contato de um site publicado | — |
| — (sem-consumidor-comprovado) | `GET /me/contatos` | controlador-contato.ts | servico-contato.ts › listarDaDona | buscarPortfolioPorUsuario, listarContatos | mensagens_contato, portfolios | Lista as mensagens de contato recebidas pelo site | 2: unitario/contato.test.mjs, unitario/contratos-de-corpo.test.mjs |
| — (sem-consumidor-comprovado) | `PATCH /me/contatos/{id}` | controlador-contato.ts | servico-contato.ts › marcarLida | buscarContato, definirContatoLido, listarPortfoliosDoUsuario | mensagens_contato, portfolios | Marca uma mensagem de contato como lida ou não lida | — |

## Desempenho e medição

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| — (frontend) | `POST /sites/{endereco}/eventos` | controlador-desempenho.ts | servico-desempenho.ts › registrarEvento | registrarEventoSite | eventos_desempenho_site | Registra interação anônima de site publicado | — |
| telas/comercial/Desempenho.tsx | `GET /me/desempenho` | controlador-desempenho.ts | servico-desempenho.ts › consultarProprio | buscarPortfolioPorUsuario, resumoEventoSite | criado_em, eventos_desempenho_site, portfolios | Indicadores do próprio site | 5: e2e/desempenho-site.spec.ts, e2e/monitoramento-navegador.spec.ts, e2e/passarela-3d.spec.ts… |
| — (frontend) | `GET /me/desempenho/exportar` | controlador-desempenho.ts | servico-desempenho.ts › exportarPedidos | — | — | Exporta os pedidos encaminhados do próprio site em CSV | 1: e2e/desempenho-site.spec.ts |
| — (frontend) | `GET /me/desempenho/contatos/exportar` | controlador-desempenho.ts | servico-desempenho.ts › exportarContatos | — | — | Exporta encaminhamentos WhatsApp do próprio site em CSV | 1: e2e/desempenho-site.spec.ts |
| — (administracao) | `GET /admin/desempenho` | controlador-desempenho.ts | servico-desempenho.ts › consultarAdministracao | listarSitesAdministrativos, resumoEventoSite | criado_em, eventos_desempenho_site, portfolios | Indicadores agregados da plataforma | 1: e2e/desempenho-site.spec.ts |

## Geração de conteúdo por IA

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| telas/editor/PainelDeGeracaoIA.tsx | `GET /editor/geracao-ia` | controlador-geracao-ia.ts | servico-geracao-ia.ts › consultar | — | — | Consulta disponibilidade e cota mensal UTC de geração por IA | 1: unitario/contratos-de-corpo.test.mjs |
| telas/editor/PainelDeGeracaoIA.tsx | `POST /editor/geracao-ia` | controlador-geracao-ia.ts | servico-geracao-ia.ts › gerar | — | — | Gera proposta editável por IA respeitando as cotas do plano e do ambiente | 1: unitario/geracao-ia.test.mjs |

## Planos e assinatura

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| compartilhado/App.tsx<br>telas/comercial/AbaCampanhas.tsx<br>telas/comercial/Comercial.tsx<br>telas/institucional/PaginasPublicas.tsx<br>telas/login/TelaInicial.tsx | `GET /planos` | controlador-assinaturas.ts | servico-assinaturas.ts › listarPlanos | listarPlanos | planos | Lista os planos pagos disponíveis para contratação | 3: e2e/comercial-g3.spec.ts, e2e/paginas-publicas.spec.ts, unitario/contratos-de-corpo.test.mjs |
| telas/institucional/PaginasPublicas.tsx | `GET /planos/campanha` | controlador-assinaturas.ts | servico-assinaturas.ts › campanhaVisivel | — | — | Banner público vigente da vitrine | 3: e2e/comercial-g3.spec.ts, unitario/cobertura-auditada.test.mjs, unitario/contratos-de-corpo.test.mjs |
| telas/assinatura/assinatura.ts | `GET /me/assinatura/campanha` | controlador-assinaturas.ts | servico-assinaturas.ts › campanhaVisivel | — | — | Aviso vigente na área da conta | 1: unitario/cobertura-auditada.test.mjs |
| telas/assinatura/assinatura.ts | `POST /me/assinatura/cupom` | controlador-assinaturas.ts | servico-assinaturas.ts › simularCupom | buscarCampanhaComercial, buscarPlano, buscarUsuarioPorId, listarPagamentos | campanha_comercial, pagamentos, planos, usuarios | Simula desconto de um cupom sem criar cobrança | — |
| telas/assinatura/assinatura.ts | `GET /me/assinatura` | controlador-assinaturas.ts | servico-assinaturas.ts › minhaAssinatura | buscarAssinatura, buscarConfiguracaoPix, buscarPeriodoGratuito, buscarSuspensaoAdministrativa, buscarUsuarioPorId, contarSitesPorUsuario, listarAuditoriaComercial, listarPagamentos, listarPlanos | assinaturas, auditoria_comercial, configuracao_pix, pagamentos, periodo_gratuito, planos, portfolios, suspensoes_administrativas, usuarios | Mostra o plano, a situação e os pagamentos da própria conta | 4: e2e/comercial-g3.spec.ts, unitario/cobertura-auditada.test.mjs, unitario/comercial-reflexo-nos-usuarios.test.mjs… |
| telas/assinatura/assinatura.ts | `POST /me/assinatura/pagamentos` | controlador-assinaturas.ts | servico-assinaturas.ts › solicitarPagamento | buscarAssinatura, buscarConfiguracaoPix, buscarPagamento, buscarPlano, buscarUsuarioPorId, criarCobranca, definirTxidSeAusente, listarPagamentos, registrarAceiteDaAssinatura | assinaturas, configuracao_pix, pagamentos, planos, usuarios | Cria ou reutiliza uma solicitação de pagamento Pix | 2: e2e/administradores.spec.ts, unitario/planos.test.mjs |
| telas/assinatura/assinatura.ts | `POST /me/assinatura/pagamentos/{id}/informar` | controlador-assinaturas.ts | servico-assinaturas.ts › informarPagamento | buscarPagamento, informarPagamento | pagamentos | Informa que o Pix foi realizado | — |
| telas/assinatura/assinatura.ts | `POST /me/assinatura/cancelar` | controlador-assinaturas.ts | servico-assinaturas.ts › cancelar | buscarAssinatura, salvarAssinatura | assinaturas | Cancela a assinatura da própria conta | — |

## Serviços contratados

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| telas/assinatura/assinatura.ts | `GET /me/servicos` | controlador-servicos.ts | servico-servicos.ts › minhasSolicitacoes | listarSolicitacoesServico | solicitacoes_servico | Mostra os serviços previstos no plano e as solicitações da própria conta | 3: e2e/comercial-g3.spec.ts, unitario/contratos-de-corpo.test.mjs, unitario/servicos.test.mjs |
| telas/assinatura/assinatura.ts | `POST /me/servicos` | controlador-servicos.ts | servico-servicos.ts › solicitar | buscarPortfolioPorUsuario, buscarUsuarioPorId, criarSolicitacaoServico | portfolios, solicitacoes_servico, usuarios | Solicita um serviço de design ou manutenção para um site da conta | — |
| telas/assinatura/assinatura.ts | `POST /me/servicos/{id}/cancelar` | controlador-servicos.ts | servico-servicos.ts › cancelar | buscarSolicitacaoServico, salvarSolicitacaoServico | solicitacoes_servico | Cancela uma solicitação de serviço ainda não atendida | — |

## Sites: editor, publicação e exemplos

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| telas/assinatura/assinatura.ts | `GET /admin/sites` | controlador-usuarios.ts | servico-administracao.ts › listarSites | listarSitesAdministrativos, listarSuspensoesDeSites, listarUsuarios | portfolios, sites_suspensos, usuarios | Lista todos os sites da plataforma | 1: unitario/administracao-de-contas.test.mjs |
| telas/assinatura/assinatura.ts | `POST /admin/sites/{id}/suspender` | controlador-usuarios.ts | servico-administracao.ts › suspenderSite | buscarSuspensaoDeSite, salvarSuspensaoDeSite | sites_suspensos | Suspende um site | — |
| telas/assinatura/assinatura.ts | `POST /admin/sites/{id}/reativar` | controlador-usuarios.ts | servico-administracao.ts › reativarSite | buscarAssinatura, buscarSuspensaoDeSite, buscarUsuarioPorId, salvarSuspensaoDeSite | assinaturas, sites_suspensos, usuarios | Reativa um site suspenso | — |
| compartilhado/ponte-api.js<br>telas/login/sessao.ts | `GET /sites/{endereco}` | controlador-usuario.ts | servico-usuario.ts › buscarMetadadosPublicados | buscarMetadadosPortfolioPublicado | aliases_endereco, portfolios | Exibe um site publicado | 18: carga/leitura-publica.mjs, e2e/cardapio-pedido-whatsapp.spec.ts, e2e/exemplos-galeria.spec.ts… |
| compartilhado/App.tsx<br>telas/editor/modelo-prumo-g3.ts<br>telas/institucional/PaginasPublicas.tsx<br>telas/login/sessao.ts<br>telas/login/TelaInicial.tsx<br>telas/site-publico/desempenho-publico.ts | `GET /exemplos` | controlador-usuario.ts | servico-usuario.ts › listarExemplos | listarExemplos | portfolios, usuarios | Lista os sites de exemplo | 9: e2e/exemplos-galeria.spec.ts, e2e/portfolio.spec.ts, e2e/prototipos-aprovados.spec.ts… |
| telas/login/sessao.ts | `PUT /me/sites/exemplo` | controlador-usuario.ts | servico-usuario.ts › definirEmExemplos | definirEmExemplos | portfolios | Escolhe se o próprio site aparece na página de exemplos | — |
| telas/login/sessao.ts | `GET /me/sites` | controlador-usuario.ts | servico-usuario.ts › listarDaConta | listarResumosDoUsuario | portfolios | Lista os sites da conta autenticada | 5: e2e/barra-da-conta.spec.ts, e2e/importacao-de-imagens.spec.ts, e2e/troca-de-sites.spec.ts… |
| telas/login/sessao.ts | `POST /me/sites` | controlador-usuario.ts | servico-usuario.ts › criarSite | buscarUsuarioPorId, criarPortfolio | aliases_endereco, portfolios, usuarios | Cria um novo site na conta | 2: carga/leitura-publica.mjs, e2e/studio-prumo.spec.ts |
| telas/login/sessao.ts | `DELETE /me/sites/{endereco}` | controlador-usuario.ts | servico-usuario.ts › excluirSite | excluirPortfolio, listarPortfoliosDoUsuario | portfolios | Exclui um site da conta | — |
| compartilhado/ponte-api.js<br>telas/login/sessao.ts | `GET /me/sites/rascunho` | controlador-usuario.ts | servico-usuario.ts › buscarProprio | buscarPortfolioPorUsuario, listarAliases | aliases_endereco, portfolios, usuarios | Retorna o rascunho do site da conta autenticada | 47: carga/leitura-publica.mjs, e2e/assistente-do-acai.spec.ts, e2e/assistente-funcional.spec.ts… |
| compartilhado/ponte-api.js<br>telas/login/sessao.ts | `PUT /me/sites/rascunho` | controlador-usuario.ts | servico-usuario.ts › salvar | — | — | Salva o rascunho e, se pedido, publica o próprio site | 2: carga/leitura-publica.mjs, e2e/modelo-no-editor.ts |
| telas/login/sessao.ts | `GET /me/sites/endereco/disponibilidade` | controlador-usuario.ts | servico-usuario.ts › consultarEndereco | buscarPortfolioPorUsuario, enderecoDisponivel | aliases_endereco, portfolios | Consulta se um endereço público pode ser usado | 2: unitario/contratos-de-corpo.test.mjs, unitario/enderecos.test.mjs |
| telas/login/sessao.ts | `PUT /me/sites/endereco` | controlador-usuario.ts | servico-usuario.ts › alterarEndereco | buscarPortfolioPorUsuario, listarAliases, renomearEndereco | aliases_endereco, portfolios, usuarios | Personaliza o endereço público do próprio site | — |
| — (sem-consumidor-comprovado) | `POST /me/sites/despublicar` | controlador-usuario.ts | servico-usuario.ts › despublicar | — | — | Tira o próprio site do ar | — |
| — (frontend) | `GET /p/{endereco}` | — | — | — | — | Página HTML de um site publicado | 20: carga/leitura-publica.mjs, e2e/assistente-do-acai.spec.ts, e2e/assistente-funcional.spec.ts… |

## Infraestrutura (sondas de saúde)

Detalhes de hospedagem, banco e deploy ficam em `docs/INFRAESTRUTURA.md`, separados dos módulos de negócio.

| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |
|---|---|---|---|---|---|---|---|
| sondas da hospedagem | `GET /health` | controlador-saude.ts | — | — | — | Liveness: verifica se o processo da API está no ar | 4: e2e/sessao-http.spec.ts, unitario/contratos-de-corpo.test.mjs, unitario/estabilidade-da-api.test.mjs… |
| telas/login/sessao.ts | `GET /health/ready` | controlador-saude.ts | — | verificarSaude | — | Readiness: verifica se a API está apta a receber requisições | 2: unitario/contratos-de-corpo.test.mjs, unitario/estabilidade-da-api.test.mjs |
| telas/assinatura/assinatura.ts | `GET /admin/infraestrutura` | controlador-saude.ts | servico-infraestrutura.ts › buscar | buscarConfiguracaoInfraestrutura, buscarPortfolioPublicado, verificarSaude | aliases_endereco, configuracao_infraestrutura, portfolios | Diagnóstico de infraestrutura (administradora) | 1: unitario/estabilidade-da-api.test.mjs |
| telas/assinatura/assinatura.ts | `GET /admin/documentacao-codigo` | controlador-saude.ts | — | — | — | Índice de arquivos e declarações do código | 2: unitario/estabilidade-da-api.test.mjs, unitario/platform.test.mjs |
| telas/assinatura/assinatura.ts | `PUT /admin/infraestrutura/configuracao` | controlador-saude.ts | servico-infraestrutura.ts › salvar | registrarAuditoriaComercial, salvarConfiguracaoInfraestrutura | auditoria_comercial, configuracao_infraestrutura | Atualiza o inventário da infraestrutura | — |
