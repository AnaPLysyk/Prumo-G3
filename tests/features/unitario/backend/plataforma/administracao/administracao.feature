# language: pt
@documentacao @unitario @backend @adm @FEAT-ADM-02
Funcionalidade: Administrar contas, sites e administradoras
  # Identificador: FEAT-ADM-02
  # Módulo: plataforma/administracao
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: manter a plataforma segura sem apagar o que é das pessoas e sem esconder quem fez cada ajuste
  # Cenários: 19 (identificados como CT-ADM-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento administracao.feature por tipo de teste e camada
  Como administradora do Prumo G3
  Quero achar, bloquear, remover e dar papel às contas e suspender sites
  Para manter a plataforma segura sem apagar o que é das pessoas e sem esconder quem fez cada ajuste

  # O que este módulo faz
  #   Central administrativa: lista e ficha de usuários, bloquear/desbloquear, remoção lógica (90 dias), revogar sessões,
  #   trocar o plano de uma conta, suspender/reativar um site, marcar/desmarcar administradoras e histórico de quem fez cada ação.
  #   Também cobre como o que a administração decide no Comercial chega à pessoa comum (avisos, mensagens neutras).
  # Onde está o código:
  #   backend/plataforma/administracao/ (controlador-usuarios, servico-administracao)
  #   frontend/plataforma/administracao/ (central, abas, desempenho/GraficosDeDesempenho.tsx)
  #   regras de planos e pagamentos em backend/plataforma/assinaturas/ (ver assinaturas.feature)
  # Testes cobertos neste arquivo: 31 (22 unitários de back/front + 9 e2e)

  Contexto:
    Dado uma API em memória, a administradora principal "admin@teste.local" logada e o Pix da plataforma configurado

  # ---------------- Quem pode entrar na administração ----------------

  # prova: tests/steps/unitario/backend/plataforma/administracao/administracao-de-contas.test.mjs :: dado um usuário comum, quando chama a administração, então não passa (interface ou API direta)
  # por quê: a administração é a parte mais poderosa da API; uma conta comum nunca pode listar, bloquear, remover, trocar plano nem suspender site, e uma chamada sem login deve ser 401.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-ADM-005
  Cenário: Conta comum e visitante não passam em nenhuma rota de administração
    Quando uma conta comum chama 8 rotas administrativas (listar, ver, remover, revogar sessões, trocar plano, mudar status, listar sites e suspender site)
    Então cada uma responde 403
    E as mesmas chamadas sem token respondem 401
    E nenhuma tentativa indevida bloqueou a conta alvo

  # ---------------- Bloqueio e remoção ----------------

  # prova: tests/steps/unitario/backend/plataforma/administracao/administracao-de-contas.test.mjs :: bloqueio: sessão cai na hora, login e edição param, site sai do ar e o conteúdo fica
  # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: a administradora encontra, bloqueia, desbloqueia e remove uma conta pela central
  # por quê: bloquear é o freio de emergência: a pessoa perde acesso na hora, o site sai do ar (403 SITE_SUSPENSO), mas o conteúdo fica guardado e o desbloqueio devolve tudo, com justificativa registrada.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @e2e @backend @frontend @CT-ADM-006 @CT-ADM-007
  Cenário: Bloquear derruba o acesso e tira o site do ar sem apagar nada
    Dado uma conta com um site publicado
    Quando a administradora bloqueia a conta com justificativa
    Então o token que a pessoa já tinha devolve 401, gravar ou publicar também, e o login não entra
    E o site público responde 403 SITE_SUSPENSO mas o conteúdo publicado continua guardado
    E a ficha mostra status "bloqueado", o site "fora_do_ar" com o motivo "Conta bloqueada pela administração" e o evento "conta_bloqueada" com a justificativa e quem fez
    Quando a administradora desbloqueia
    Então a pessoa entra de novo e o site volta ao ar (período gratuito ainda vigente)
    E na tela o botão Bloquear fica desabilitado sem justificativa, a central mostra "Conta bloqueada: sessões encerradas" e o histórico exibe o motivo digitado

  # prova: tests/steps/unitario/backend/plataforma/administracao/administracao-de-contas.test.mjs :: a administradora principal não pode ser bloqueada nem removida
  # por quê: sem esta trava a administradora poderia se trancar para fora do próprio sistema.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @e2e @backend @frontend @CT-ADM-008
  Cenário: A administradora principal é protegida
    Quando a administradora tenta bloquear ou remover a própria conta principal
    Então a API responde 403 CONTA_PROTEGIDA e ela continua com acesso à lista de usuários

  # prova: tests/steps/unitario/backend/plataforma/administracao/administracao-de-contas.test.mjs :: remoção lógica exige confirmação e justificativa, preserva histórico e tira a conta do ar
  # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: a administradora encontra, bloqueia, desbloqueia e remove uma conta pela central
  # por quê: remover é grave: exige digitar o e-mail e uma justificativa, não apaga o registro financeiro, guarda a conta por 90 dias e não volta por "desbloquear".
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-ADM-009
  Cenário: Remover a conta é lógico, confirmado e auditado
    Dado uma conta com site publicado e um pagamento confirmado
    Quando a administradora tenta remover com justificativa curta ou com o e-mail errado
    Então a API responde 400 (CONFIRMACAO_INVALIDA no caso do e-mail) e nada muda
    Quando ela remove com o e-mail certo (maiúsculas não importam)
    Então a exclusão definitiva fica marcada para daqui a 90 dias, o login e a sessão antiga param e o site responde 403
    E remover de novo devolve 409 e "ativar" a conta removida também devolve 409
    E a conta some da lista padrão e aparece no filtro "removido", com o pagamento "pago" preservado e o evento "conta_removida" registrado
    E na tela o botão de confirmar só habilita com o e-mail e a conta aparece como "Conta removida" no filtro

  # prova: tests/steps/unitario/backend/plataforma/administracao/administracao-de-contas.test.mjs :: revogar sessões derruba o token sem bloquear a conta
  # por quê: em caso de suspeita de acesso indevido a administradora derruba as sessões sem impedir a pessoa de entrar de novo.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  Cenário: Revogar sessões derruba o token mas não bloqueia a conta
    Quando a administradora revoga as sessões de uma conta
    Então o token antigo devolve 401, o login funciona e o evento "sessoes_revogadas" fica no histórico

  # ---------------- Listas, planos e sites ----------------

  # prova: tests/steps/unitario/backend/plataforma/administracao/administracao-de-contas.test.mjs :: lista de usuários: busca, filtros, paginação, contagem por plano e nada de segredo
  # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: planos mostram quantos usuários têm, sites listam o proprietário e infraestrutura não finge saúde
  # por quê: a lista é a porta de entrada do trabalho diário; busca, filtros e contagens têm que bater, e a ficha nunca expõe senha, hash ou token.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @e2e @backend @frontend @CT-ADM-010 @CT-ADM-011
  Cenário: A lista de usuários busca, filtra, pagina e não vaza segredos
    Quando a administradora lista com 2 por página, busca por nome e por parte do e-mail e filtra por plano e por status
    Então a página traz 2 itens, o total de páginas é de 3 ou mais e a busca devolve só a conta esperada
    E a contagem por plano é a mesma do filtro por plano
    E a conta removida paga não entra na lista padrão
    E a ficha não contém "senha", "hash" nem "token" e cada item tem os campos esperados
    E na tela o plano Gratuito mostra "N usuários neste plano" e leva à aba Usuários já filtrada

  # prova: tests/steps/unitario/backend/plataforma/administracao/administracao-de-contas.test.mjs :: troca de plano: só com assinatura, sem pagamento novo e sem mexer no valor já pago
  # por quê: a administradora pode corrigir o plano de quem já paga, mas isso não gera cobrança falsa, não muda o vencimento e não reescreve o valor pago na época.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @e2e @backend @frontend @CT-ADM-012
  Cenário: Trocar o plano de uma conta paga não cria pagamento nem muda o vencimento
    Quando a administradora troca o plano de uma conta sem assinatura
    Então a API responde 409 SEM_ASSINATURA_CONTRATADA
    Quando a conta contrata e paga o plano "essencial" e a administradora tenta o mesmo plano, o gratuito, um inexistente e justificativa curta
    Então as respostas são 409, 400, 404 e 400
    Quando ela troca para "designer"
    Então o plano e o valor mensal da conta mudam, o vencimento e o número de pagamentos ficam iguais e o valor pago antes não é reescrito
    E o evento "plano_da_conta_alterado" guarda de qual plano para qual

  # prova: tests/steps/unitario/backend/plataforma/administracao/administracao-de-contas.test.mjs :: sites: lista com dono e plano, suspende um site só, e reativar respeita o resto
  # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: planos mostram quantos usuários têm, sites listam o proprietário e infraestrutura não finge saúde
  # por quê: suspender um site (por denúncia, por exemplo) não pode bloquear a conta, nem sumir com o editor da dona; a justificativa interna não pode vazar para a dona; e o site da administradora é intocável.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-ADM-013
  Cenário: Suspender e reativar um site é independente da conta
    Dado um site publicado de uma conta gratuita
    Quando a administradora suspende o site com justificativa curta e depois com justificativa válida
    Então a primeira recusa dá 400 e a segunda 200; suspender de novo dá 409
    E o público recebe 403 SITE_SUSPENSO e o site some da galeria de exemplos
    E o editor da dona continua funcionando, que vê "Suspenso pela administração" sem a justificativa interna
    Quando a administradora reativa
    Então o site volta ao ar e os eventos "site_suspenso" e "site_reativado" ficam na ficha
    E suspender o site da administradora devolve 403
    E na tela a lista de sites mostra o dono e a situação "Rascunho"

  # prova: tests/steps/unitario/backend/plataforma/administracao/administracao-de-contas.test.mjs :: desbloquear não libera assinatura vencida: com o período gratuito expirado o site continua fora do ar
  # por quê: desbloquear conta não pode ser um atalho para driblar o fim do período gratuito.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  Cenário: Desbloquear uma conta com período gratuito vencido não devolve o site
    Dado uma conta bloqueada e o relógio do servidor 31 dias à frente
    Quando a administradora a desbloqueia
    Então ela consegue entrar, mas o site continua 403 com o motivo "Período gratuito ou assinatura vencidos"

  # ---------------- Administradoras ----------------

  # prova: tests/steps/unitario/backend/plataforma/administracao/papel-de-administrador.test.mjs :: só administradora marca ou desmarca administradoras; a justificativa é obrigatória
  # prova: tests/steps/unitario/backend/plataforma/administracao/papel-de-administrador.test.mjs :: ao marcar como administradora: aparece em Administradores, sai da lista de clientes e o acesso muda ao entrar de novo
  # prova: tests/steps/unitario/backend/plataforma/administracao/papel-de-administrador.test.mjs :: ao desmarcar: perde a área administrativa na hora, volta a ser cliente e a ver assinatura
  # prova: tests/steps/e2e/frontend/plataforma/administracao/administradores.spec.ts :: marcar e desmarcar administrador: o Comercial aparece e some, a assinatura some e volta, e o histórico diz quem fez
  # por quê: promover alguém dá poder sobre dinheiro e contas; só administradora promove, com justificativa, a sessão antiga é derrubada (o papel vai dentro do token), e ao desmarcar o acesso some na hora e a pessoa volta a ser cliente.
  # origem: 951fdff feat(admin): marcar e desmarcar administrador na tela de Usuários; histórico mostra quem fez cada ajuste; 79bf490 fix(comercial): permite promover administrador sem justificativa previa

  @unitario @e2e @backend @frontend @CT-ADM-014 @CT-ADM-015
  Cenário: Marcar e desmarcar administradora muda o acesso na hora
    Quando uma conta comum tenta marcar outra como administradora ou ver a lista de administradores
    Então a API responde 403
    E uma justificativa curta responde 400
    Quando a administradora principal marca uma conta como administradora
    Então as sessões antigas dela caem, o novo login traz papel "administradora" e ela passa a ver a área administrativa
    E a conta aparece em Administradores (a principal marcada como principal) e sai da lista de clientes
    Quando a principal desmarca
    Então o token administrativo devolve 401, o novo login dá papel "usuario", a área administrativa devolve 403 e ela volta à lista de clientes
    E na tela o botão Comercial aparece e some, "Minha assinatura" some e volta, a sessão antiga mostra "suas permissões mudaram" e uma pessoa que não é administradora não acessa a administração (401 ou 403)
    E uma conta promovida consegue publicar um site sem precisar de pagamento

  # prova: tests/steps/unitario/backend/plataforma/administracao/papel-de-administrador.test.mjs :: regras de proteção: a principal não perde o papel, ninguém altera o próprio, só conta ativa é promovida
  # por quê: quatro travas contra acidente e abuso: administradora comum não rebaixa a principal, ninguém muda o próprio papel, conta bloqueada não vira administradora e repetir a marcação não polui o histórico.
  # origem: 951fdff feat(admin): marcar e desmarcar administrador na tela de Usuários

  @unitario @backend @CT-ADM-016
  Cenário: Regras que protegem a administradora principal e as contas inativas
    Quando uma administradora comum tenta rebaixar a principal
    Então a API responde 403 ADMINISTRADORA_PRINCIPAL
    E tentar mudar o próprio papel responde 409 CONTA_PROPRIA (inclusive a principal)
    E marcar uma conta bloqueada devolve 409 CONTA_INATIVA
    E marcar quem já é administradora devolve 204 sem mudar nada

  # prova: tests/steps/unitario/backend/plataforma/administracao/papel-de-administrador.test.mjs :: administradora não recebe fluxo de pagamento e assinatura; quem não é administradora recebe
  # por quê: administradora tem acesso total por ser administradora; não faz sentido (nem deve ser possível) ela contratar plano ou gerar cobrança.
  # origem: 69f9099 feat(assinatura): plano site no ar e confirmacao manual do Pix; 046a73c fix(comercial): isenta administradores e resolve cobrancas anteriores

  @unitario @e2e @backend @frontend @CT-ADM-017
  Cenário: Administradora não contrata assinatura; conta comum contrata
    Quando uma conta comum consulta a assinatura e pede um pagamento
    Então ela vê ofertas, o plano gratuito e recebe a cobrança (200)
    Quando uma administradora faz o mesmo
    Então o acesso vem como "administradora" sem limite de sites e o pedido de pagamento responde 400 CONTA_NAO_PERMITIDA

  # prova: tests/steps/unitario/backend/plataforma/administracao/papel-de-administrador.test.mjs :: o histórico mostra QUEM fez cada ajuste: promoção, plano e Pix
  # por quê: com mais de uma administradora, o histórico precisa dizer quem mudou o plano e o Pix, quem promoveu e quem rebaixou — responsabilidade e rastreabilidade.
  # origem: 951fdff feat(admin): marcar e desmarcar administrador na tela de Usuários; histórico mostra quem fez cada ajuste

  @unitario @backend @CT-ADM-018
  Cenário: O histórico diz quem fez cada ajuste
    Dado uma segunda administradora que altera o plano "essencial" e o Pix
    Quando a principal consulta a auditoria
    Então os eventos "plano_alterado" e "pix_alterado" trazem o nome e o e-mail da segunda administradora
    E "administrador_promovido" traz a principal, o e-mail do alvo e a justificativa, e "administrador_removido" também fica registrado
    E a ficha comercial de uma administradora devolve 403, a de um cliente devolve 200
    E na tela o histórico mostra "Plano configurado" com o nome do gestor, a promoção com "Responsável" e a remoção com a justificativa

  # prova: tests/steps/unitario/backend/plataforma/administracao/papel-de-administrador.test.mjs :: tudo o que a administração configura no Comercial chega a quem não é administradora
  # prova: tests/steps/unitario/backend/plataforma/administracao/papel-de-administrador.test.mjs :: a administradora recebe o aviso de Pix informado, e todas as ativas recebem
  # por quê: de nada adianta mudar valor, serviços, Pix ou disponibilidade de plano se a cliente continuar vendo o antigo; e o aviso "Pix informado" precisa chegar a todas as administradoras ativas.
  # origem: 951fdff feat(admin): marcar e desmarcar administrador na tela de Usuários; histórico mostra quem fez cada ajuste; aviso de Pix para todas as administradoras

  Cenário: O que a administradora configura aparece para a cliente na hora
    Quando a administradora muda o valor, a descrição e os serviços inclusos do plano "essencial", troca o Pix e deixa o plano "designer" indisponível
    Então a cliente vê o valor novo, os serviços novos e o Pix novo, e o plano indisponível some da vitrine
    E uma cobrança nova sai com o valor configurado agora
    E quando a cliente informa o Pix, as duas administradoras ativas recebem o e-mail "pagamento-informado"

  # ---------------- Como a decisão da administração chega à pessoa ----------------

  # prova: tests/steps/unitario/backend/plataforma/administracao/comercial-reflexo-nos-usuarios.test.mjs :: Pix recusado: a pessoa vê o motivo em Minha assinatura e recebe um e-mail com ele
  # por quê: recusar um Pix sem explicar deixa a pessoa sem saída; o motivo precisa aparecer na assinatura e no e-mail.
  # origem: 168ca47 feat(comercial): lembrete de vencimento da assinatura paga, motivo e e-mail da recusa de Pix, aviso claro em conta suspensa, mensagens neutras e limite de perguntas do assistente

  @unitario @backend @CT-ADM-019 @CT-ADM-020
  Cenário: Pix recusado mostra o motivo e manda e-mail
    Quando a administradora recusa um pagamento informado com justificativa
    Então o pagamento fica "falhou" com o motivo na assinatura da pessoa e ela recebe o e-mail "pagamento-recusado" com esse motivo

  # prova: tests/steps/unitario/backend/plataforma/administracao/comercial-reflexo-nos-usuarios.test.mjs :: assinatura paga perto de vencer: lembrete em 7, 3 e 1 dia, sem repetir, e de novo a cada ciclo
  # por quê: quem paga precisa ser lembrado antes do vencimento (7, 3 e 1 dia), uma vez por marco, e de novo no ciclo seguinte depois de renovar.
  # origem: 168ca47 feat(comercial): lembrete de vencimento da assinatura paga, motivo e e-mail da recusa de Pix, aviso claro em conta suspensa, mensagens neutras e limite de perguntas do assistente

  @unitario @backend @CT-ADM-021
  Cenário: Lembretes de renovação saem em 7, 3 e 1 dia, sem repetir
    Dado uma assinatura paga e o relógio do servidor avançando
    Quando a varredura roda logo após pagar, aos ~6 dias, aos ~3 dias e a ~1 dia do vencimento
    Então saem 0, 1, 2 e 3 lembretes, e rodar a varredura de novo no mesmo marco não duplica
    E depois de renovar, o ciclo seguinte é avisado de novo

  # prova: tests/steps/unitario/backend/plataforma/administracao/comercial-reflexo-nos-usuarios.test.mjs :: conta suspensa pela administração: publicar recebe explicação clara, mas o rascunho salva
  # por quê: quem teve a conta suspensa deve entender por que não publica (CONTA_SUSPENSA), sem ver o motivo interno, e continua podendo salvar rascunho.
  # origem: 168ca47 feat(comercial): lembrete de vencimento da assinatura paga, motivo e e-mail da recusa de Pix, aviso claro em conta suspensa, mensagens neutras e limite de perguntas do assistente

  @unitario @backend @CT-ADM-022
  Cenário: Conta suspensa não publica mas salva rascunho, e o motivo interno não vaza
    Quando a administradora suspende a conta e a pessoa tenta publicar
    Então a API responde 403 CONTA_SUSPENSA com mensagem "suspensa pela administração", sem a palavra do motivo interno
    E salvar como rascunho responde 200
    E depois de reativada a resposta já não é CONTA_SUSPENSA

  # prova: tests/steps/unitario/backend/plataforma/administracao/comercial-reflexo-nos-usuarios.test.mjs :: o 402 de publicação não diz "período gratuito terminou" para quem nunca teve período gratuito
  # por quê: a mensagem precisa ser verdadeira: cortesia revogada não é "período gratuito que terminou".
  # origem: 168ca47 feat(comercial): lembrete de vencimento da assinatura paga, motivo e e-mail da recusa de Pix, aviso claro em conta suspensa, mensagens neutras e limite de perguntas do assistente

  @unitario @backend @CT-ADM-023
  Cenário: A mensagem de 402 é fiel à situação da conta
    Dado uma conta que ganhou cortesia e a teve revogada
    Quando ela tenta publicar
    Então a API responde 402 sem "período gratuito terminou" e com "contrate um plano ou peça a liberação"

  # prova: tests/steps/unitario/backend/plataforma/administracao/comercial-reflexo-nos-usuarios.test.mjs :: conta bloqueada: o login não revela o motivo nem se a conta existe, e a sessão antiga cai na hora
  # por quê: o motivo do bloqueio é interno e não pode vazar na tela de login.
  # origem: 168ca47 feat(comercial): lembrete de vencimento da assinatura paga, motivo e e-mail da recusa de Pix, aviso claro em conta suspensa, mensagens neutras e limite de perguntas do assistente

  Cenário: A pessoa bloqueada não vê o motivo do bloqueio
    Quando a administradora bloqueia uma conta com um motivo
    Então a sessão antiga devolve 401 e a mensagem do login (401 ou 403) não contém o motivo

  # prova: tests/steps/unitario/backend/plataforma/administracao/comercial-reflexo-nos-usuarios.test.mjs :: assistente público: limite de perguntas por minuto devolve 429 com mensagem clara
  # por quê: o assistente do site público é aberto a qualquer um; o limite por minuto (3 no teste) protege contra abuso e custo. É regra do Assistente do site, não da administração.
  # origem: 168ca47 feat(comercial): ... limite de perguntas do assistente (mesmo commit dos demais testes deste arquivo)

  # ===== REVISÃO DE QUALIDADE =====
  #
  # a) REDUNDÂNCIAS
  #  - tests/steps/unitario/backend/plataforma/administracao/papel-de-administrador.test.mjs :: "administradora não recebe fluxo de pagamento..." e
  #    tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: "promoção com cobrança aberta..." conferem o mesmo par
  #    (acesso.origem "administradora" e 400 CONTA_NAO_PERMITIDA). Manter o de assinaturas (cobre a cobrança aberta) e tirar o duplicado daqui.
  #  - tests/steps/unitario/backend/plataforma/administracao/papel-de-administrador.test.mjs (marcar/desmarcar, histórico) e
  #    tests/steps/e2e/frontend/plataforma/administracao/administradores.spec.ts repetem as mesmas regras em dois níveis. O e2e também refaz asserções de
  #    API (planos, Pix). Manter o unitário para as regras e deixar no e2e só o que é da tela: botão Comercial, aviso de sessão expirada, histórico visível.
  #  - tests/steps/unitario/backend/plataforma/administracao/comercial-reflexo-nos-usuarios.test.mjs :: "conta bloqueada: o login não revela..." é mais fraco
  #    que administracao-de-contas.test.mjs :: "bloqueio: ..." e que autenticacao/auth-flows.test.mjs :: "login não revela se uma conta está bloqueada...".
  #    Remover este.
  #  - O lembrete em 7/3/1 dia aparece em comercial-reflexo-nos-usuarios.test.mjs (assinatura paga) e em plataforma/assinaturas/periodo-gratuito.test.mjs
  #    (período gratuito e "régua comercial"); são e-mails diferentes, mas o mecanismo de varredura é o mesmo: manter os dois só se o marco de cada tipo for distinto.
  #
  # b) TESTES FRACOS OU ALEATÓRIOS
  #  - comercial-reflexo-nos-usuarios.test.mjs :: "conta bloqueada..." termina com assert.ok(sessaoAntiga), que sempre passa (só confere que a variável existe).
  #  - comercial-reflexo-nos-usuarios.test.mjs :: "Pix recusado" e "papel-de-administrador.test.mjs :: aviso de Pix informado" esperam o e-mail com
  #    setTimeout de 30 e 50 ms. Dependem de tempo; se o servidor demorar, falham sem motivo. Deveriam esperar o e-mail chegar (aguardar o evento) em vez de dormir.
  #  - comercial-reflexo-nos-usuarios.test.mjs :: "assistente público: limite..." não é administração; pertence a sites-gerados/assistente-do-site.
  #  - tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts: seis testes de layout medem pixels (ex.: topo <= 55, filtro <= 32, linhas <= 65).
  #    Pegam regressão visual, não comportamento. Os de documentação conferem frases de texto do manual (ex.: "CI verde não comprova deploy concluído")
  #    e deveriam estar num módulo de documentação, não aqui. Quebram quando o texto do manual muda.
  #  - tests/steps/unitario/frontend/plataforma/administracao/graficos-de-desempenho.test.mjs: bom e objetivo, mas só cobre duas funções; os gráficos
  #    e indicadores em si não são testados.
  #
  # c) LACUNAS
  #  - Nenhum teste de PostgreSQL para a administração (suspensão, remoção lógica, histórico); tudo roda no repositório em memória.
  #  - A exclusão definitiva depois dos 90 dias (a rotina que apaga de fato) não tem teste.
  #  - Não há teste de que o histórico administrativo é só de leitura (nenhuma rota permite alterar ou apagar eventos).
  #  - O painel de desempenho (indicadores, origens, acessos por hora) só tem teste de duas funções puras, não da tela nem da rota que fornece os dados.
  #  - Filtros combinados da lista de usuários (plano + status + busca ao mesmo tempo) e ordenação não são testados.
  #  - Bloquear/remover várias contas em sequência ou duas administradoras agindo ao mesmo tempo na mesma conta não é testado.

