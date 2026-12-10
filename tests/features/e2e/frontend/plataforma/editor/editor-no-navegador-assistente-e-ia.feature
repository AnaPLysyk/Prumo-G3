# language: pt
@documentacao @e2e @frontend @edt @FEAT-EDT-01
# Parte 5 de 5 do editor no navegador: o Assistente do site (plataforma/assistente) e a criação por IA.

Funcionalidade: A dona configura o assistente do site e cria blocos com IA com controle de custo
  # Identificador: FEAT-EDT-01
  # Módulo: plataforma/editor
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: atender visitantes sem mexer em código e sem que a IA gaste além do meu plano
  # Cenários: 4 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @e2e @frontend @assistente @CT-EDT-001 @CT-EDT-002
  Cenário: Criar três fluxos e escolher personagem, e tudo continua depois de recarregar
    Dado uma conta nova criada pela API e a aba "Assistente" aberta
    Então a lista diz "Nenhum fluxo criado" e o ícone padrão é "/portfolio-social.png"
    Quando a pessoa escolhe os personagens "Androide", "Prumo", "QA Geral" e "Sannsa"
    Então cada um mostra "Em uso" e o ícone certo (imagem, animação, canvas 3D)
    E em 1366x740 o painel não precisa de rolagem e o título contrasta com o fundo
    Quando a pessoa cria "Horários de atendimento", "Formas de pagamento" e "Como pedir orçamento"
    E recarrega a página
    Então os três fluxos continuam abrindo pelo nome

  # prova: tests/steps/e2e/frontend/plataforma/editor/fluxos-da-ia.spec.ts :: lista de fluxos compacta pagina sem cortar linhas e pesquisa em todas as páginas
  # prova: tests/steps/e2e/frontend/plataforma/editor/fluxos-da-ia.spec.ts :: os 14 personagens cabem inteiros no carrossel, inclusive em janela baixa
  # por quê: com muitos fluxos a lista não pode cortar linhas nem recarregar o iframe (o contador de
  #   "framenavigated" tem de ficar em 0). Cria 12 fluxos esperando o PUT em /me/assistant com o nome
  #   salvo, pagina e confere que os 12 apareceram, e que a pesquisa por título acha só um e
  #   desabilita a paginação. Os 14 slides do carrossel têm figura quadrada, afastada pelo menos
  #   10 px das bordas em 1440x900, 1366x740 e 1024x600, e o palco é transparente.
  # origem: 2415440 (arquivo criado); lista e carrossel sem commit próprio localizado

  @e2e @frontend @assistente @CT-EDT-003
  Cenário: A lista de fluxos pagina e o carrossel de personagens cabe em qualquer janela
    Quando a pessoa cria 12 fluxos em 1366x740
    Então o iframe do assistente nunca recarrega e cada página da lista cabe sem rolagem
    E as páginas mostram os 12 nomes e a busca por "Fluxo teste 01" deixa 1 item e desabilita Próxima/Anterior
    Dado o tema escuro e "reduzir movimento"
    Então os 14 personagens têm mais de 70 px, são quadrados e ficam a 10 px ou mais das bordas em três tamanhos de janela

  # prova: tests/steps/e2e/frontend/plataforma/editor/fluxos-da-ia.spec.ts :: o fluxo abre em tela cheia: bloco novo pelo menu e edição passo a passo, com Pular
  # prova: tests/steps/e2e/frontend/plataforma/editor/fluxos-da-ia.spec.ts :: renomeia e exclui um fluxo em janelas integradas ao editor
  # por quê: editar um fluxo exige espaço: o iframe cobre a janela inteira enquanto o fluxo está
  #   aberto e volta ao normal ao sair. O bloco novo abre um assistente de passos
  #   ("Passo 1 de N", "Próximo", "Pular" em passo vazio, "Concluir"), Esc fecha só o modal.
  #   Renomear rejeita título em branco ("Informe um título para continuar.") e excluir pede
  #   confirmação ("Essa ação não pode ser desfeita.") e cancelar não apaga.
  # origem: 2415440 (arquivo criado); fluxos em tela cheia e janelas integradas sem commit próprio localizado

  @e2e @frontend @assistente @CT-EDT-004
  Cenário: Editar um fluxo em tela cheia, renomear e excluir com confirmação
    Quando a pessoa abre "Novo fluxo"
    Então o quadro do assistente cobre a janela inteira e a paleta de tipos só aparece em "Adicionar bloco"
    E um bloco de resposta abre no "Passo 1 de" e o botão muda entre "Pular", "Próximo" e "Concluir"
    E Esc fecha o modal sem sair do fluxo e ao voltar para a lista o quadro volta ao tamanho normal
    Quando a pessoa renomeia o fluxo para "   "
    Então aparece "Informe um título para continuar." e com "Horários" o nome muda
    Quando pede para excluir e cancela
    Então o fluxo continua; ao confirmar a lista volta a "Nenhum fluxo criado"

  # prova: tests/steps/e2e/frontend/plataforma/editor/fluxos-da-ia.spec.ts :: a dona configura ícone e personalidade, publica 3 fluxos e o visitante conversa no site
  # por quê: é o teste de ponta a ponta do assistente. A dona liga o assistente, muda nome e ícone
  #   (envia PNG), escolhe "Playwright", cria 3 fluxos com pergunta e resposta, publica o
  #   assistente, e o teste relê GET /me/assistant: 3 fluxos, identidade "Duda", interruptor ligado e
  #   publicadoEm gravado. Em seguida publica o site e um visitante vê o ícone "Abrir Duda" com
  #   canvas 3D, sem fundo, no canto inferior direito, pergunta "Quais formas de pagamento..." e recebe
  #   "Aceitamos Pix e cartão de crédito.".
  # origem: d2dab8c test(e2e): espera o sinal de robô pronto antes de conferir o canvas do ícone no site publicado

  Cenário: A dona publica o assistente e o visitante recebe a resposta certa no site
    Dado que uma conta nova começa com o assistente desligado
    Quando a dona liga o assistente, chama de "Duda", envia um ícone e cria 3 fluxos com pergunta e resposta
    E publica o assistente
    Então GET /me/assistant tem 3 fluxos, identidade "Duda", enabled verdadeiro e publicadoEm preenchido
    Quando publica o site e um visitante anônimo abre /p/<endereço>
    Então vê "Abrir Duda" no canto inferior direito, com canvas 3D pronto, sem fundo, sem borda e sem sombra
    E ao perguntar sobre pagamento recebe "Aceitamos Pix e cartão de crédito."

  # prova: tests/steps/e2e/frontend/plataforma/editor/colecoes-e-recursos.spec.ts :: IA apresenta proposta revisável e insere apenas após confirmação
  # prova: tests/steps/e2e/frontend/plataforma/editor/colecoes-e-recursos.spec.ts :: IA sem cota não permite disparar geração pelo painel
  # por quê: a IA custa dinheiro e pode errar. O painel só aparece depois de abrir "Criar site com
  #   IA", mostra uma PROPOSTA ("Título gerado QA") sem tocar no canvas e só "Inserir proposta"
  #   altera o site. Sem cota ("0 de 2 tentativas restantes no mês (UTC)") o botão "Gerar proposta"
  #   fica desabilitado e o POST nunca é enviado (contador de POSTs = 0). As duas rotas da IA são
  #   simuladas com page.route.
  # origem: ed76d68 feat(editor): geracao por IA com proposta revisavel e piloto controlado

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - fluxos-da-ia.spec.ts: "a aba Assistente ... cria 3 fluxos ... recarregar" e "a dona
#     configura ícone e personalidade, publica 3 fluxos" criam três fluxos pelo mesmo caminho. O
#     primeiro prova só a persistência pelo navegador; o segundo prova a persistência pela API
#     (GET /me/assistant) e o visitante. Manter o segundo e deixar no primeiro só personagem e
#     contraste.
#   - Escolha de personagem aparece nos dois primeiros testes; manter só no do carrossel.
#   - geracao-ia.test.mjs: "rota exige autenticação, papel administrativo e ativação" e "cotas
#     persistidas" repetem o 403 do usuário comum. O segundo é o mais completo; o primeiro
#     continua útil só para 401 e 503.
# b) TESTES FRACOS OU ALEATÓRIOS
#   - fluxos-da-ia.spec.ts "os 14 personagens" é quase todo geometria (70 px, 10 px de margem,
#     fundo transparente): detecta defeito visual, não funcional; vários nomes de seletor têm
#     "V163" (versão no nome, contra o AGENTS.md).
#   - "robô pronto" (fluxos-da-ia) já falhou por tempo (d2dab8c): o canvas 3D depende de WebGL e
#     de dois scripts. Hoje espera o atributo, o que é correto.
#   - colecoes-e-recursos.spec.ts "IA ... proposta": o corpo da resposta é fixo no teste; prova a
#     interface, não que o servidor real gera uma proposta válida (só o unitário prova o validador).
#   - "contratos frontend e backend permanecem idênticos" compara texto de arquivos: é uma checagem
#     de cópia, não de comportamento; se um dia os arquivos forem unificados o teste fica sem sentido.
#   - Quase nenhum teste de assistente afirma o CONTEÚDO da resposta além de uma frase: não há prova
#     da escolha entre fluxos com perguntas parecidas.
# c) LACUNAS
#   - Nada prova no navegador a recusa da IA por papel/assinatura (403) nem a mensagem para a pessoa.
#   - Não há teste da IA com provedor real (nem deveria ser automático) nem de falha 502 no painel.
#   - O assistente do visitante sem fluxo correspondente (pergunta sem resposta) e o "assistente
#     desligado" no site publicado não são exercitados aqui.
#   - Não existe teste de unidade de frontend dos fluxos (frontend/plataforma/assistente/): tudo
#     depende do navegador.

