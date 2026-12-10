# language: pt
@documentacao @unitario @backend @srv @FEAT-SRV-01
Funcionalidade: Pedidos de serviço e autorização de edição
  # Identificador: FEAT-SRV-01
  # Módulo: plataforma/servicos
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: receber ajuda sem entregar a conta e sem que ninguém mexa no que eu não autorizei
  # Cenários: 13 (identificados como CT-SRV-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento servicos.feature por tipo de teste e camada
  Como dona de um site com plano que inclui criação ou manutenção
  Quero pedir um serviço à equipe e autorizar a administração a editar meu site por um tempo
  Para receber ajuda sem entregar a conta e sem que ninguém mexa no que eu não autorizei

  # O que este módulo faz
  #   Solicitações de serviço (design e manutenção): quem pode pedir conforme o plano, limites de pedidos abertos, cancelamento,
  #   resposta e mudança de situação pela administração, avisos por e-mail e auditoria.
  #   Autorizações de edição: a dona autoriza, por site e com prazo, que a administração leia e edite o rascunho; pode revogar a qualquer hora.
  # Onde está o código:
  #   backend/plataforma/servicos/ (controlador-servicos, servico-servicos, controlador-autorizacao, servico-autorizacao)
  #   telas: painel "Minha conta" (dona) e abas Serviços e Autorizações do Comercial (administração)
  # Testes cobertos neste arquivo: 16 (todos unitários de back; as telas são provadas por testes de assinaturas.feature)

  Contexto:
    Dado uma API em memória, a administradora principal logada, relógio do servidor controlável e e-mail simulado
    E contas com planos diferentes: "designer", "designer + manutenção", "essencial", em teste grátis, com cobrança pendente e vencida

  # ---------------- Quem pode pedir o quê ----------------

  # prova: tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: os serviços seguem o plano contratado: designer, designer+manutenção, essencial, trial, pendente e vencida
  # prova: tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: permissao explicita de design prevalece sobre texto e preco, sem mudar o contrato
  # por quê: serviço é um benefício do plano pago e em dia. Plano essencial, teste grátis, cobrança só pendente ou assinatura vencida não podem pedir. E a permissão "design" é um interruptor explícito do plano: valer pela marcação, não por texto ou preço, sem mexer no contrato de quem já assina.
  # origem: a39422b feat(comercial): avisos de pagamentos e permissoes reais dos planos; 69f9099 feat(assinatura): plano site no ar e confirmacao manual do Pix

  @unitario @backend @CT-SRV-001 @CT-SRV-002
  Cenário: O serviço disponível acompanha o plano contratado e em dia
    Quando cada conta consulta seus serviços
    Então "designer" tem design e não tem manutenção, "designer + manutenção" tem os dois com o limite do plano
    E essencial, teste grátis, cobrança pendente e assinatura vencida não têm design nem manutenção e não veem solicitações
    E pedir um serviço que o plano não inclui responde 403 SERVICO_NAO_INCLUSO
    Quando a administradora desliga "designDisponivel" no plano
    Então a conta do plano vê design indisponível e pedir design responde 403
    Quando ela liga de novo
    Então o design volta, só para quem tem assinatura em dia, e o valor do contrato da conta não mudou

  # prova: tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: validação de entrada e papéis: descricao, tipo, administradora e não administradora
  # por quê: pedido sem descrição útil, tipo inventado, feito por administradora (que não é cliente) ou sem login não pode virar registro; e conta comum não responde pedidos.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  Cenário: Pedido inválido e papel errado são recusados
    Quando alguém pede serviço com descrição curta, só espaços ou tipo inexistente
    Então a API responde 400 (DESCRICAO_INVALIDA no caso dos espaços)
    E uma administradora pedindo serviço recebe 400 CONTA_NAO_PERMITIDA e sem token recebe 401
    E uma conta comum não lista nem responde pedidos da administração (403)

  # ---------------- Pedido, limites e cancelamento ----------------

  # prova: tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: solicitação de design cria o registro, avisa a administração e aparece na lista comercial
  # por quê: pedir design tem que gerar o registro no site certo, aparecer para a dona e para a administração com os dados do cliente e avisar a administradora por e-mail; e a resposta não pode ter campo fora do contrato do Swagger (o Fastify calaria esse campo sem erro).
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-SRV-003 @CT-SRV-004
  Cenário: Pedir design cria o registro, avisa a administração e respeita o contrato da API
    Quando a dona do plano designer pede um design para o seu site
    Então a API responde 201 com situação "solicitado", tipo "design", o dono e o endereço do site
    E o pedido aparece na lista da dona e na lista administrativa com nome e e-mail do cliente
    E todos os campos devolvidos estão declarados no Swagger e todos os obrigatórios vieram preenchidos
    E a administração recebe um e-mail do novo pedido

  # prova: tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: design tem no máximo 1 aberta por site; concluir libera e a dona cancela enquanto solicitado
  # prova: tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: manutenção respeita o limite de abertas do plano; cancelar libera a vaga
  # por quê: evita pedidos duplicados e fila infinita: só 1 design aberto por site e as manutenções abertas não passam do limite do plano; concluir ou cancelar libera a vaga.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-SRV-005
  Cenário: Há limite de pedidos abertos e a vaga volta ao concluir ou cancelar
    Dado um design aberto no site
    Quando a dona pede outro design no mesmo site
    Então a API responde 409 SOLICITACAO_ABERTA
    Quando a administração conclui o primeiro
    Então um novo design pode ser pedido, e a dona consegue cancelá-lo enquanto está "solicitado"
    E cancelar de novo responde 409 SOLICITACAO_NAO_CANCELAVEL
    E pedir manutenção além do limite do plano responde 409 LIMITE_DE_SOLICITACOES e, depois de cancelar uma, o próximo pedido passa

  # prova: tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: a dona só cancela enquanto solicitado; solicitação alheia não existe para ela
  # por quê: depois que a equipe começa o trabalho a dona não cancela mais; e o pedido de outra pessoa responde "não encontrado" para não revelar que existe.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-SRV-006
  Cenário: A dona só cancela o que ainda não foi atendido e só o que é dela
    Quando a administração coloca o pedido em atendimento e a dona tenta cancelar
    Então a API responde 409 SOLICITACAO_NAO_CANCELAVEL
    E cancelar o pedido de outra conta ou um id inexistente responde 404 SOLICITACAO_NAO_ENCONTRADA

  # prova: tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: endereco explícito mira o segundo site; endereco desconhecido ou de outra conta responde 404
  # por quê: quem tem mais de um site precisa dizer em qual quer o serviço; o pedido vai para o site indicado, e um endereço que não é da conta responde 404 PORTFOLIO_NAO_ENCONTRADO.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  Cenário: O pedido vai para o site escolhido e não aceita site alheio
    Dado uma conta com dois sites
    Quando ela pede design indicando o endereço do segundo
    Então o pedido fica ligado ao segundo site (endereço e id)
    E um endereço desconhecido ou de outra conta responde 404 PORTFOLIO_NAO_ENCONTRADO

  # ---------------- Resposta da administração ----------------

  # prova: tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: transições da administração, estados finais, auditoria antes/depois e aviso à cliente
  # por quê: a administração responde ao pedido (solicitado -> em andamento -> concluído ou cancelado) com texto de resposta; estados finais não reabrem; cada resposta fica na auditoria com antes e depois e a cliente é avisada por e-mail; concluir libera vaga de manutenção.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; a39422b feat(comercial): avisos de pagamentos e permissoes reais dos planos

  @unitario @backend @CT-SRV-007 @CT-SRV-008
  Cenário: A administração responde, muda a situação e tudo fica registrado
    Quando a administradora tenta "voltar" um pedido para "solicitado", mandar corpo vazio ou resposta curta
    Então a API responde 400 (DADOS_INVALIDOS e RESPOSTA_INVALIDA nos dois últimos casos)
    Quando ela coloca em andamento e depois conclui
    Então concluir devolve 200 e reabrir devolve 409 TRANSICAO_INVALIDA
    E repetir a situação atual só para acrescentar resposta é permitido e guarda quem respondeu
    E a auditoria guarda a situação antes e depois, o alvo e a administradora, e a cliente recebe e-mail
    E concluir uma manutenção libera a vaga para um novo pedido
    # A tela (aba Serviços e a resposta que chega à dona) é provada em assinaturas.feature, pelo teste e2e "Pix semiautomático: administração confirma, plano libera serviço e a resposta chega para a dona".

  # prova: tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: historico financeiro independente da lista de clientes, com autorizacao administrativa
  # por quê: a lista de pagamentos da administração não depende da lista de clientes (continua mostrando pagamentos de contas que viraram administradoras) e exige papel. Este teste é de pagamentos e está no módulo de serviços por ter nascido no mesmo commit.
  # origem: a39422b feat(comercial): avisos de pagamentos e permissoes reais dos planos

  Cenário: A lista administrativa de pagamentos é própria e protegida
    Quando conta comum e visitante pedem a lista de pagamentos
    Então a API responde 403 e 401
    E a administradora vê o pagamento "pago" e o "pendente" com o cliente
    E depois que o cliente vira administradora o pagamento "pendente" continua listado com o papel "administradora"

  # ---------------- Autorização de edição ----------------

  # prova: tests/steps/unitario/backend/plataforma/servicos/autorizacao-edicao.test.mjs :: a dona concede autorização por site com prazo futuro; validações, duplicata e papéis
  # por quê: a dona só autoriza por site e com data futura; não se duplica autorização ativa do mesmo site; administradora não "concede a si mesma"; a concessão avisa a administração e fica na auditoria.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-SRV-009 @CT-SRV-010
  Cenário: A dona concede autorização por site, com prazo futuro e sem duplicar
    Quando ela envia um prazo no passado ou uma data inválida
    Então a API responde 400 (PRAZO_INVALIDO no passado)
    Quando concede com prazo futuro
    Então a API responde 201 e a autorização guarda o endereço, a dona e quem concedeu
    E conceder de novo para o mesmo site responde 409 AUTORIZACAO_JA_ATIVA e um site inexistente responde 404
    E administradora concedendo responde 400 CONTA_NAO_PERMITIDA
    E a administração recebe o e-mail "edicao-autorizada" e a auditoria registra "edicao_autorizada"

  # prova: tests/steps/unitario/backend/plataforma/servicos/autorizacao-edicao.test.mjs :: a administração lê e edita só o site autorizado, com as mesmas regras da dona
  # por quê: com autorização ativa a administradora lê e grava o rascunho como a dona (conflito de revisão devolve 409), a dona é avisada, a edição fica na auditoria e publicar segue as regras da conta da dona (inaugura o teste grátis).
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-SRV-011
  Cenário: Com autorização, a administração edita como a dona e deixa rastro
    Quando a administradora lê o site autorizado
    Então recebe o conteúdo e a revisão
    Quando ela salva uma edição
    Então a dona vê o conteúdo novo e recebe o e-mail "edicao-administrativa"
    E salvar com revisão antiga responde 409 CONFLITO_REVISAO
    E o evento "edicao_administrativa" guarda a administradora, a autorização e a dona
    E publicar pela rota administrativa inaugura o período gratuito da dona, como se ela tivesse publicado

  # prova: tests/steps/unitario/backend/plataforma/servicos/autorizacao-edicao.test.mjs :: sem autorização ativa, outro site responde 403 e endereço inexistente 404; rotas admin exigem papel
  # por quê: a autorização é por site: sem ela a administração não lê nem edita (403 AUTORIZACAO_NECESSARIA), e conta comum ou visitante não usam as rotas administrativas.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-SRV-012
  Cenário: Sem autorização a administração não toca no site
    Quando a administradora tenta ler ou editar um site sem autorização ativa
    Então a API responde 403 AUTORIZACAO_NECESSARIA
    E um endereço inexistente responde 404 SITE_NAO_ENCONTRADO
    E conta comum recebe 403 nas rotas administrativas e sem token recebe 401

  # prova: tests/steps/unitario/backend/plataforma/servicos/autorizacao-edicao.test.mjs :: revogação encerra o acesso na hora; isolamento, histórico e nova concessão
  # prova: tests/steps/unitario/backend/plataforma/servicos/autorizacao-edicao.test.mjs :: prazo vencido encerra o acesso; nova concessão encerra a vencida e reabre o site
  # por quê: a dona retoma o controle quando quiser: revogar ou o prazo vencer fecha leitura e edição na hora; só a dona da autorização revoga; revogar de novo é 409; e dá para conceder de novo (a vencida é encerrada).
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-SRV-013
  Cenário: Revogar ou vencer o prazo fecha o acesso na hora
    Quando outra conta tenta revogar a autorização da dona
    Então a API responde 404 AUTORIZACAO_NAO_ENCONTRADA
    Quando a dona revoga
    Então a leitura e a edição da administração passam a responder 403, a revogação registra quem revogou e o e-mail "edicao-revogada" sai
    E revogar de novo responde 409 AUTORIZACAO_JA_REVOGADA
    E a dona pode conceder de novo e a administração volta a ler
    Quando o prazo vence com o relógio do servidor avançado
    Então leitura e edição respondem 403, e uma nova concessão marca a vencida como revogada e reabre o acesso

  # prova: tests/steps/unitario/backend/plataforma/servicos/autorizacao-edicao.test.mjs :: listas e auditoria: dona vê só as suas; administração vê cliente e situação
  # por quê: a dona só vê as próprias autorizações; a administração vê cliente e situação ("ativa", "revogada"); a resposta não tem campos fora do contrato e a auditoria tem os três eventos.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  Cenário: As listas mostram só o que cada papel deve ver
    Quando a dona e outra conta listam suas autorizações e a administradora lista todas
    Então a dona vê só as dela e a outra conta vê lista vazia
    E a administração vê o cliente e a situação "revogada" ou "ativa"
    E cada campo devolvido está no contrato do Swagger e os obrigatórios vieram
    E a auditoria tem "edicao_autorizada", "edicao_revogada" e "edicao_administrativa"

  # ===== REVISÃO DE QUALIDADE =====
  #
  # a) REDUNDÂNCIAS
  #  - tests/steps/unitario/backend/plataforma/servicos/servicos.test.mjs :: "a dona só cancela enquanto solicitado..." repete em parte
  #    "design tem no máximo 1 aberta por site; concluir libera e a dona cancela enquanto solicitado" (ambos conferem SOLICITACAO_NAO_CANCELAVEL).
  #    Manter os dois só se um deles ficar com a prova do 404 de pedido alheio; o resto pode ser fundido.
  #  - Os 403 de "conta comum não usa rota administrativa" aparecem em cada arquivo de teste deste módulo e também em administracao-de-contas.test.mjs
  #    e seguranca-adversarial.test.mjs. Um teste de matriz (rota x papel) cobriria todos.
  #
  # b) TESTES FRACOS OU ALEATÓRIOS
  #  - servicos.test.mjs :: "historico financeiro independente da lista de clientes" é sobre pagamentos (módulo assinaturas) e fica aqui só por ter nascido
  #    no mesmo commit. O nome não diz o que prova; mudar de lugar e de nome.
  #  - servicos.test.mjs usa esperas curtas com setTimeout para os e-mails em segundo plano ("a espera curta só drena a fila"); se a máquina estiver lenta
  #    o aviso não chega a tempo e o teste falha sem erro de produto.
  #  - servicos.test.mjs :: "os serviços seguem o plano contratado..." mistura seis planos e vários asserts num só teste; quando falha, não diz qual plano.
  #  - Não há teste de interface neste módulo: a tela de pedido de serviço e a aba Autorizações só aparecem dentro de comercial-g3.spec.ts (módulo
  #    assinaturas), e a aba Serviços da administração só é exercitada ali também.
  #
  # c) LACUNAS
  #  - Nenhum teste para renovar ou estender o prazo de uma autorização sem revogar e conceder de novo.
  #  - Nenhum teste de e-mail real (todo e-mail é simulado) e nenhum de PostgreSQL para solicitações e autorizações.
  #  - Pedido de serviço de conta bloqueada ou suspensa não é testado.
  #  - Edição administrativa de um site cuja dona foi removida ou cujo site foi suspenso não é testada.
  #  - Não há teste de que a administração só edita o rascunho e nunca lê dados da conta (senha, sessões, pagamentos) pela rota de autorização.

