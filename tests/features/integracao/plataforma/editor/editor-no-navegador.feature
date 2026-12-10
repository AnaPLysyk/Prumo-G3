# language: pt
@documentacao @integracao @integrada @edt @FEAT-EDT-07
# Parte 1 de 5 do editor no navegador: salvar, publicar, continuidade e fidelidade.
# Outras partes: editor-no-navegador-canvas, -biblioteca, -site-builder e -assistente-e-ia.
# Regras de unidade do editor ficam em editor-regras*.feature (outro agente).

Funcionalidade: O editor salva, publica e não perde o trabalho da pessoa
  # Identificador: FEAT-EDT-07
  # Módulo: plataforma/editor
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: que o visitante veja só o que eu publiquei, que o site público seja igual à prévia
  # Cenários: 2 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento editor-no-navegador.feature por tipo de teste e camada
  Como dona de uma conta comum do Prumo G3
  Quero editar meu site, salvar o rascunho e publicar quando eu decidir
  Para que o visitante veja só o que eu publiquei, que o site público seja igual à prévia
  e que uma queda de rede ou de servidor nunca apague o que eu escrevi

  # O que este módulo faz
  #   O editor é a tela onde a pessoa monta o site (painel lateral + canvas).
  #   Esta parte cobre o ciclo de vida do documento: rascunho x publicado, endereço,
  #   troca de sites, estabilidade quando a API falha e fidelidade da prévia.
  # Onde está o código: frontend/plataforma/editor/ (EditorDeSite.tsx e paineis/),
  #   frontend/sites-gerados/renderizador/ e backend/sites-gerados/publicacao/

  # História: o editor nasceu em 02/12/2026 (8de35a1, "criador de sites genérico com modelos,
  # prévia interativa e opções de design"). Na mesma semana vieram a central administrativa com
  # estabilidade (22ee735), a troca de sites (19882be) e a fidelidade da prévia (6dc70e5).
  # Em 08/12 a rodada "auditor de rotas" (bea8cc5) renomeou rotas para /me/sites/... e
  # reorganizou os testes. Em 09/12 (b8966e8) os sites completos prontos saíram da aba Conteúdo;
  # por isso existe o ajudante modelo-no-editor.ts, que grava o modelo no rascunho pela API.

  Contexto:
    Dado que o servidor de teste está no ar com repositório em memória
    E o código de confirmação de e-mail do ambiente de teste é 123456

  # prova: tests/steps/e2e/frontend/plataforma/editor/modelo-no-editor.ts :: (ajudante, não é teste)
  # por quê: depois que o editor deixou de oferecer sites completos, os testes de modelo (G3,
  #   Açaí) precisam colocar o modelo no rascunho como uma conta faria ao salvar. O ajudante
  #   lê a revisão atual, faz PUT em /api/v1/me/sites/rascunho e recarrega o editor.
  # origem: b8966e8 refactor(editor): remove os sites completos prontos da aba Conteúdo

  @e2e @frontend @CT-EDT-061 @integracao @backend @CT-EDT-062
  Cenário: Dois sites publicados de uma conta aparecem na galeria de exemplos
    Dado uma conta nova com o modelo G3 publicado e um segundo site criado em "+ Novo site" com o modelo Açaí publicado
    Quando um visitante abre /exemplos
    Então a galeria tem um cartão para cada endereço (G3 e Açaí) e os dois sites abrem com seus textos sem erro de página

  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: PUT sem filhos continua funcionando como antes
  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: PUT com 3 níveis de elementos é aceito e os filhos voltam na leitura
  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: PUT com 4 níveis devolve 400 com mensagem clara
  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: PUT com filhos em elemento que não é recipiente devolve 400
  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: PUT com mais de 50 filhos ou mais de 300 elementos na página devolve 400
  # por quê: o editor permite colocar elementos dentro de cartão/colunas/container. O
  #   servidor (e não só a tela) precisa impor profundidade máxima 3, só recipientes com filhos,
  #   no máximo 50 filhos e 300 elementos por página, com mensagem clara, para que um cliente
  #   mal-intencionado não grave um documento gigante.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  Cenário: O servidor impõe os limites de elementos aninhados
    Dado uma conta ativa e a API em memória
    Quando a conta salva seções com 3 níveis de elementos
    Então o PUT responde 200 e a leitura devolve o neto "n-folha"
    Quando salva 4 níveis
    Então responde 400 "aninhados demais ... 3 níveis"
    Quando salva filhos dentro de um "texto"
    Então responde 400 "não aceita elementos dentro"
    Quando salva 51 filhos num container ou mais de 300 elementos numa página
    Então responde 400 e a mensagem cita "300 elementos"

  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: a busca por id acha o elemento em qualquer nível
  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: alterar, remover e inserir funcionam dentro dos filhos sem mexer no resto
  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: colocar um elemento dentro de um exemplo tira o exemplo do pai
  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: mover respeita recipientes, profundidade e não deixa um elemento entrar nele mesmo
  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: duplicar gera ids novos no elemento e em todos os filhos
  # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: todosOsComponentes segue a ordem da página e pula exemplos (com o que há dentro) quando pedido
  # por quê: funções puras da árvore de elementos (frontend/sites-gerados/documento-do-site/
  #   modelo-site.ts) que o editor usa para inserir, mover e duplicar. O arquivo está na pasta
  #   "integracao" por conter também o teste do servidor acima; estes seis são, na prática,
  #   testes de unidade (sem rede nem banco).
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
