# language: pt
@documentacao @e2e @frontend @mod @FEAT-MOD-01
Funcionalidade: Modelos de site de partida (portfólio, açaí, barbearia, G3 institucional, Studio)
  # Identificador: FEAT-MOD-01
  # Módulo: sites-gerados/modelos
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que o modelo seja só um ponto de partida: editável, salvo na API e idêntico no site publicado
  # Cenários: 11 (identificados como CT-MOD-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento modelos.feature por tipo de teste e camada
  Como dona de uma conta (ou administradora)
  Quero começar um site a partir de um modelo pronto e ainda poder editar cada pedaço
  Para que o modelo seja só um ponto de partida: editável, salvo na API e idêntico no site publicado

  # O que este módulo faz
  # Os modelos são funções que devolvem um documento de site completo (criarSitePortfolioProfissional,
  # criarSiteG3Institucional, criarSiteMvpAcai, criarSite('servicos','barbearia') e o modelo Studio, que a
  # administradora cria). O módulo prova três coisas: (1) o modelo só usa o que o painel Aparência e a
  # biblioteca de componentes realmente oferecem; (2) a API aceita e devolve o documento sem cortar estrutura;
  # (3) o editor consegue selecionar, editar e publicar cada pedaço do modelo e o visitante vê o resultado.
  #
  # Onde está o código: frontend/sites-gerados/modelos/ (modelo-*.ts), frontend/sites-gerados/documento-do-site/,
  # frontend/plataforma/editor/ (painéis e inspetor), backend/sites-gerados/modelos-e-exemplos/ (modelo-studio.json).
  #
  # Mudança de produto importante (b8966e8, 2026-12-09): os "sites completos prontos" saíram da aba Conteúdo do editor,
  # para que o design de uma pessoa não fique à mão de qualquer conta. Hoje os modelos completos entram no e2e
  # por tests/steps/e2e/frontend/plataforma/editor/modelo-no-editor.ts (aplicarModeloNoEditor), que grava o modelo na API
  # e recarrega o editor. Os nomes dos arquivos ainda dizem "modelos completos".

  Contexto:
    Dado a API de teste em memória (tests/config/servidor-teste.ts) ou o app Fastify em memória

  # ---------------------------------------------------------------------------
  # 1. Modelos completos usam só o que o produto oferece e a API os guarda inteiros
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-MOD-001 @CT-MOD-002
  Cenário: Em um site em branco, escolher G3 Institucional monta a página e a marca animada reage ao painel
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/modelo-g3-institucional.spec.ts :: em um site em branco, escolher G3 Institucional monta a página e a prévia anima a marca
    # por quê: um clique monta o protótipo aprovado. Prova que a marca animada é selecionável, que o painel "Composição da marca animada" muda efeito (Sem efeito, Estática, Flutuação, Imersiva), que a partícula da abertura é uma camada independente da marca, que o slider de largura muda a largura de verdade, e que a prévia da publicação traz os textos do modelo e 3 canvas. Contém esperas fixas (3,5 s e 0,5-0,8 s) e tira capturas em test-results/comparacao/ sem compará-las.
    # origem: f91c8c6 feat(editor): modelo pronto G3 Institucional (marca animada, fragmentos e seções do protótipo)
    Dado um rascunho G3 simulado pela API
    Quando a pessoa seleciona a marca, troca efeitos e aplica larguras
    Então canvas aparece e some conforme o efeito e a prévia mostra os textos do G3

  @e2e @frontend @CT-MOD-003
  Cenário: Auditoria G3: os 17 componentes podem ser selecionados e o texto editado aparece na prévia
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/modelo-g3-institucional.spec.ts :: auditoria G3: os 17 componentes têm seleção e edição de conteúdo refletida na prévia
    # por quê: garante que nenhum elemento do modelo fica "preso" na prévia. Para cada um dos 17 componentes clica, confere a classe "is-selecionado", digita "Auditoria G3 n" e exige o texto na prévia da publicação; os 8 rótulos de seção também. Prende os números 17 e 8.
    # origem: origem não localizada no histórico (o arquivo nasce em f91c8c6)
    Dado o modelo G3 no editor
    Quando cada componente é clicado e editado
    Então todos mostram o texto novo na prévia da publicação

  @e2e @frontend @CT-MOD-004
  Cenário: Aparência editada no G3 persiste no rascunho e no site público real
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/modelo-g3-institucional.spec.ts :: G3: aparência editada persiste no rascunho e no site público real local
    # por quê: tamanho do texto, largura da marca (arrastando a alça), cor do texto do produto e um rótulo editado têm de sobreviver a "Salvar rascunho", recarregar, publicar e abrir como visitante (cor rgb(255,136,0), rótulo "Crédito G3 QA", marca animada).
    # origem: origem não localizada no histórico (o arquivo nasce em f91c8c6)
    Dado uma conta nova com o modelo G3 aplicado
    Quando a pessoa edita aparência, salva, recarrega e publica
    Então o visitante vê a mesma cor, o mesmo rótulo e a marca animada

  Esquema do Cenário: O modelo G3 cabe sem rolagem lateral em várias larguras, na edição
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/modelo-g3-institucional.spec.ts :: o modelo G3 cabe sem rolagem horizontal em <largura>px
    # por quê: com o painel lateral aberto, o cabeçalho (marca + menu) tem de caber na moldura sem sobrepor, o título não pode estourar e a marca parada não passa da coluna. Contém espera fixa de 600 ms após redimensionar e grava capturas sem comparar.
    # origem: origem não localizada no histórico (o arquivo nasce em f91c8c6)
    Dado o editor com o modelo G3
    Quando a janela tem <largura> px
    Então cabeçalho, marca e título cabem, e o renderizador não rola para o lado

    Exemplos:
      | largura |
      | 320 |
      | 375 |
      | 390 |
      | 768 |
      | 1024 |
      | 1366 |
      | 1440 |
      | 1920 |

  # ---------------------------------------------------------------------------
  # 4. Modelos completos no editor real (cascata, produtos do cardápio, portfólio)
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-MOD-005 @CT-MOD-006
  Cenário: A cascata configurada usa o mesmo renderizador na edição e na prévia, e a imagem importada é gravada
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/modelos-completos-editor.spec.ts :: configured cascade uses the same renderer while editing and previewing
    # por quê: o efeito "fluxo/cascata" do modelo Açaí é um canvas; só os pixels visíveis devem selecionar a camada de origem ou textura. Depois de editar velocidade, desligar gotas e trocar a imagem da mão, o documento salvo e o público devolvem os mesmos valores e as imagens são data:image/ diferentes entre si.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado a conta com o modelo Açaí aplicado
    Quando a pessoa seleciona partes do fluxo, muda velocidade e troca a imagem da mão
    Então a prévia, o rascunho e o público mostram a mesma configuração e a imagem

  @e2e @frontend @CT-MOD-007
  Cenário: Produto individual do cardápio: selecionar, duplicar, mover, buscar e publicar
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/modelos-completos-editor.spec.ts :: produto individual: selecionar duplicar mover localizar e preservar na previa
    # por quê: o cardápio é o produto mais usado. Prova que um produto duplicado tem id novo, vai para o topo, é achado pela busca, tem os botões de editor ausentes na prévia e no público, e que republicar substitui o nome.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado o cardápio do modelo Açaí no editor
    Quando a pessoa duplica um produto e edita o nome
    Então o produto novo aparece no topo, é salvo, publicado e sem controles de edição no público

  @e2e @frontend @CT-MOD-008
  Cenário: O portfólio profissional funciona em desktop e celular
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/modelos-completos-editor.spec.ts :: o portfólio profissional funciona em desktop e celular
    # por quê: confere que a região "Modelos completos" não existe mais, que os cinco acabamentos e a estrutura "Portfólio profissional" estão marcados no painel e que o renderizador e o título da abertura não vazam do lado em cada largura.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado o modelo de portfólio profissional aplicado
    Quando se alterna desktop e celular
    Então não há sobra horizontal no renderizador nem no título

  @e2e @frontend @CT-MOD-009
  Cenário: A galeria visual de produtos seleciona, duplica e reordena dentro da mesma categoria
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/modelos-completos-editor.spec.ts :: galeria visual dos produtos seleciona, duplica e reordena a mesma categoria
    # por quê: a galeria de miniaturas é o jeito de achar um produto entre muitos; exige uma miniatura selecionada, a cópia com id novo, a trilha sem rolagem estourada, a categoria "Sorvetes" marcada junto na prévia e uma única miniatura selecionada ao fim.
    # origem: origem não localizada no histórico
    Dado o cardápio com várias categorias
    Quando a pessoa escolhe uma miniatura, duplica e muda de categoria
    Então só uma miniatura fica selecionada e a categoria acompanha a prévia

  @e2e @frontend @CT-MOD-010
  Cenário: A aparência individual de um produto é isolada e vai ao site publicado
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/modelos-completos-editor.spec.ts :: aparência individual do produto é isolada e persiste no site publicado
    # por quê: mudar fundo (rgb 25,60,50), raio (24 px) e foto no topo de um produto não pode afetar o vizinho; e a mudança tem de sobreviver a salvar e publicar.
    # origem: origem não localizada no histórico
    Dado o cardápio com dois produtos
    Quando só um muda de fundo, raio e foto
    Então o outro mantém o estilo padrão e o público mostra o estilo novo no primeiro

  Cenário: O cardápio responde à largura do próprio componente sem quebrar preços e botões
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/modelos-completos-editor.spec.ts :: cardápio responde à largura do próprio componente sem quebrar preços e botões
    # por quê: protege contra preço quebrado em duas linhas e botão "Adicionar" esmagado em contêineres estreitos; mede geometrias e exige "nowrap" e altura mínima de 43 px do botão disponível.
    # origem: origem não localizada no histórico
    Dado o cardápio em contêineres de várias larguras
    Então preço e botão ficam inteiros e o botão tem ao menos 43 px de altura

  # ---------------------------------------------------------------------------
  # 5. Prumo G3 Studio (modelo da administradora)
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-MOD-011
  Cenário: A administradora cria o Studio, edita pelo inspetor e publica um site independente
    # prova: tests/steps/e2e/frontend/sites-gerados/modelos/studio-prumo.spec.ts :: administradora cria o Studio, edita e publica um novo site independente
    # por quê: percorre o editor inteiro com um modelo complexo: criar por "Meus sites" (POST ?modelo=studio retorna 201), formato "Bento" da grade, vão de colunas/linhas, card em vidro/contorno só no card escolhido, entrada animada (850 ms, atraso 400 ms medidos com getAnimations), linha do tempo da seção, layout do produto, botão em pílula, ajustes de celular (75% e 85%), cópia vinculada de componente. Termina relendo o documento pela API (estiloDosCards, estiloDosBotoes, colunasOcupadas, larguraCelular) e abre o site público em quatro larguras conferindo colunas, sobra horizontal e posição do logotipo. Também abre o assistente do site e pergunta "Como criar um site?". É um teste único com mais de 150 passos.
    # origem: 8a16c1f feat(studio): cria demonstracao editavel com assistente e secoes avancadas
    Dado a administradora logada
    Quando ela cria o Studio e ajusta cards, botões, movimento e responsividade pelo inspetor
    Então o documento gravado traz os ajustes e o site público reproduz grade, animação e assistente em 4 larguras
