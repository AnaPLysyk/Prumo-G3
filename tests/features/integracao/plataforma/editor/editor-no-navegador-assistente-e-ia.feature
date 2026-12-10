# language: pt
@documentacao @integracao @integrada @edt @FEAT-EDT-06
# Parte 5 de 5 do editor no navegador: o Assistente do site (plataforma/assistente) e a criação por IA.

Funcionalidade: A dona configura o assistente do site e cria blocos com IA com controle de custo
  # Identificador: FEAT-EDT-06
  # Módulo: plataforma/editor
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: atender visitantes sem mexer em código e sem que a IA gaste além do meu plano
  # Cenários: 3 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento editor-no-navegador-assistente-e-ia.feature por tipo de teste e camada
  Como dona de um site
  Quero ensinar meu assistente (fluxos de pergunta e resposta, nome, ícone) e, se meu plano permitir,
  pedir à IA uma proposta de bloco ou de página que eu reviso antes de inserir
  Para atender visitantes sem mexer em código e sem que a IA gaste além do meu plano

  # O que este módulo faz
  #   A aba "03 Assistente" do editor abre um quadro (iframe "Configurações do Assistente do
  #   site") onde se criam fluxos, escolhe-se o personagem e se publica o assistente; o visitante
  #   conversa no site publicado. A criação por IA é outro painel (Assistente > Criar site com IA)
  #   que gera uma PROPOSTA revisável, validada, e só insere depois de confirmar.
  # Onde está o código:
  #   frontend/plataforma/assistente/ e frontend/sites-gerados/componentes/assistente-do-site/
  #   frontend/plataforma/editor/ia/ (geracao-de-layout.ts) e frontend/plataforma/editor/componentes-do-site/
  #   backend/plataforma/editor/ (contrato-geracao-ia.ts, servico-geracao-ia.ts, controlador-geracao-ia.ts)
  #   backend/sites-gerados/assistente-do-site/ (respostas do visitante)
  # Observação: não existe pasta de testes tests/*/plataforma/assistente. Toda a cobertura do
  #   assistente de configuração está nos e2e do editor (fluxos-da-ia.spec.ts) e a das respostas
  #   do visitante está nos testes de sites-gerados/assistente-do-site (outro agente).

  # História: a aba de IA nasceu em 03/12/2026 (2415440) e ganhou fluxos em tela cheia, carrossel
  # de 14 personagens e janelas integradas ao editor. A geração por IA veio em 04/12
  # (ed76d68, "proposta revisável e piloto controlado") e, no mesmo dia, o limite por plano e a
  # cota persistida (27568b6). Em 08/12 (d2dab8c) o teste do site publicado passou a esperar o
  # sinal "robô pronto" porque o canvas do robô 3D aparecia depois da hora.

  # prova: tests/steps/e2e/frontend/plataforma/editor/fluxos-da-ia.spec.ts :: a aba Assistente é legível/ e cria 3 fluxos que continuam depois de recarregar
  # por quê: criar e guardar fluxos é o uso principal. Prova que uma conta nova começa sem
  #   fluxos e com o robô Sannsa padrão, que cada personagem escolhido (Androide, Prumo, QA Geral,
  #   Sannsa) fica "Em uso", que o painel cabe sem rolagem num notebook 1366x740, que o título tem
  #   contraste com o fundo, que 3 fluxos criados continuam depois de recarregar.
  # origem: 2415440 feat(editor): projeto sem "R$"... (a primeira versão do arquivo; o teste evoluiu depois)

  @e2e @frontend @assistente @CT-EDT-058 @unitario @backend @CT-EDT-059
  Cenário: A IA só propõe e a pessoa decide; sem cota nem dispara
    Dado a rota GET /api/v1/editor/geracao-ia respondendo "disponivel" com 10 de 10 restantes
    Quando a pessoa descreve "Crie um título para serviços de QA" e gera a proposta
    Então a proposta aparece no painel e o canvas ainda não tem "Título gerado QA"
    Quando clica em "Inserir proposta"
    Então o título aparece no canvas
    Dado uma cota com 0 tentativas restantes
    Então o botão "Gerar proposta" está desabilitado e nenhuma chamada POST foi feita

  # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: contratos frontend e backend permanecem idênticos
  # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: valida proposta e rejeita tipos e propriedades arbitrárias
  # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: aplicação preserva páginas, aparência e conteúdo anterior; gera IDs próprios
  # por quê: a resposta da IA é dado não confiável. O contrato (lista de tipos e campos aceitos)
  #   vive em duas cópias (frontend e backend); o primeiro teste compara os textos dos dois arquivos
  #   para garantir que sejam idênticos. O validador recusa tipo "script" e propriedade extra "url".
  #   Aplicar a proposta nunca apaga páginas nem aparência existentes, gera ids novos e
  #   respeita o limite de páginas (erro quando já há 50).
  # origem: ed76d68 feat(editor): geracao por IA com proposta revisavel e piloto controlado

  @unitario @backend @CT-EDT-060
  Cenário: A proposta da IA é validada e aplicada sem destruir o site
    Dado um plano gerado com uma página "Serviços" e um título
    Quando o plano traz o tipo "script" ou uma chave "url"
    Então o validador responde falso
    Quando o plano é aplicado a um site com uma página
    Então o site passa a ter 2 páginas, a primeira idêntica e a aparência com o mesmo objeto
    E num site de 50 páginas a aplicação devolve erro

  # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: provedor desativado por padrão; chamada estruturada não armazena resposta
  # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: rota exige autenticação, papel administrativo e ativação explícita
  # por quê: proteção de custo e de privacidade. Sem PRUMO_IA_GERACAO_ATIVA e sem configuração
  #   explícita nada é chamado; quando chamado, o pedido ao provedor vai com store:false e
  #   saída estruturada estrita; resposta fora do formato é rejeitada. A rota: 401 sem token, 403
  #   para usuário comum (com a IA para clientes desligada), 503 para a administradora quando a
  #   geração está desativada.
  # origem: ed76d68 feat(editor): geracao por IA com proposta revisavel e piloto controlado

  Cenário: A IA vem desligada, não guarda a resposta e só a administradora a usa no piloto
    Dado "configGeracaoIA" sem o interruptor de ativação
    Então não há provedor configurado
    Quando "gerarPlanoIA" é chamada com um provedor falso
    Então o corpo enviado tem store falso e formato estrito e o plano devolvido é o esperado
    E uma resposta vazia faz a função falhar
    Quando a rota recebe pedidos com geração desativada
    Então sem token vem 401, usuário comum 403 e administradora 503

  # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: cotas persistidas por conta e ambiente; falhas do provedor também consomem tentativa
  # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: reserva concorrente não ultrapassa cotas nem consome parcialmente
  # por quê: o limite mensal por plano precisa ser real: cada conta tem a própria cota; uma falha
  #   do provedor (502) também gasta tentativa (senão alguém forçaria a falha para gastar a
  #   conta do dono); reiniciar a aplicação não zera a cota (persistida); a administradora tem cota
  #   própria; virar o mês (UTC) renova; plano com cota 0, assinatura vencida, conta bloqueada e
  #   papel inválido recebem 403. A reserva simultânea de 20 pedidos com limite 3 deixa passar
  #   exatamente 3 e, se uma das cotas (conta ou global) está cheia, nenhuma é consumida.
  # origem: 27568b6 feat(ia): limita geracao por plano e persiste cotas de consumo
