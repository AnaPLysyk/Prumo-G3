# language: pt
@documentacao @unitario @backend @edt @FEAT-EDT-09
# Parte 5 de 5 do editor no navegador: o Assistente do site (plataforma/assistente) e a criação por IA.

Funcionalidade: A dona configura o assistente do site e cria blocos com IA com controle de custo
  # Identificador: FEAT-EDT-09
  # Módulo: plataforma/editor
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: atender visitantes sem mexer em código e sem que a IA gaste além do meu plano
  # Cenários: 1 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @unitario @backend @CT-EDT-081
  Cenário: A cota mensal da IA é por conta, persistida e à prova de pedidos simultâneos
    Dado duas contas de usuário e uma administradora, cota 2 por conta e relógio controlado
    Quando a conta A pede 3 vezes (a 2ª falha no provedor)
    Então vêm 200, 502 e 429 e o provedor foi chamado só 2 vezes
    E depois de reiniciar a aplicação a conta A continua com 429 e a conta B ainda tem 2 tentativas
    E ao virar o mês a conta A volta a ter cota; plano com cota 0, assinatura vencida e conta bloqueada recebem 403
    Quando 20 reservas simultâneas disputam limite 3 (conta) e 5 (global)
    Então exatamente 3 passam e a cota "outra" não é consumida por uma reserva que falhou
