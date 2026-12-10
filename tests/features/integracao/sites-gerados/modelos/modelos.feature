# language: pt
@documentacao @integracao @integrada @mod @FEAT-MOD-02
Funcionalidade: Modelos de site de partida (portfólio, açaí, barbearia, G3 institucional, Studio)
  # Identificador: FEAT-MOD-02
  # Módulo: sites-gerados/modelos
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: que o modelo seja só um ponto de partida: editável, salvo na API e idêntico no site publicado
  # Cenários: 8 (identificados como CT-MOD-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @integracao @frontend @CT-MOD-012 @CT-MOD-013
  Cenário: Os três sites completos só usam estruturas, acabamentos e elementos que existem no painel
    # prova: tests/steps/integracao/sites-gerados/modelos/modelos-completos-do-editor.test.mjs :: os três sites completos usam somente estruturas disponíveis em Aparência
    # por quê: um modelo que use um acabamento sem botão no painel não seria editável. Varre todas as seções e componentes de Portfólio, G3 e Açaí contra ESTRUTURAS_DO_SITE, APRESENTACOES_DA_SECAO e TIPOS_DE_COMPONENTE.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado os três modelos completos
    Quando cada estrutura, acabamento e tipo de componente é procurado nas listas do editor
    Então todos existem

  @integracao @frontend @CT-MOD-014
  Cenário: A aba Conteúdo não oferece sites completos prontos
    # prova: tests/steps/integracao/sites-gerados/modelos/modelos-completos-do-editor.test.mjs :: Conteúdo não oferece sites completos prontos: o design de outra pessoa não fica à mão de qualquer conta
    # por quê: decisão de produto de 2026-12-09. É teste de texto-fonte: lê PainelDeConteudo.tsx e exige que não contenha "Modelos completos" nem as funções criarSite... dos modelos.
    # origem: b8966e8 refactor(editor): remove os sites completos prontos da aba Conteúdo
    Dado o código do painel Conteúdo
    Então ele não menciona "Modelos completos" nem os criadores de modelo completos

  @integracao @frontend @CT-MOD-015
  Cenário: O portfólio completo recebe acabamento pelo documento, não pelo id das seções
    # prova: tests/steps/integracao/sites-gerados/modelos/modelos-completos-do-editor.test.mjs :: o portfólio completo não depende dos ids das seções para receber acabamento
    # por quê: trocar o id das seções por "id-arbitrario-N" não pode mudar a ordem dos seis acabamentos.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado o modelo portfólio com todos os ids de seção trocados
    Então os acabamentos continuam na mesma ordem

  @integracao @backend @CT-MOD-016
  Cenário: O modelo Açaí nasce com o cardápio real e o número do WhatsApp informado
    # prova: tests/steps/integracao/sites-gerados/modelos/modelos-completos-do-editor.test.mjs :: o modelo Açaí nasce com o cardápio MVP e o número do site publicado da Thaís
    # por quê: o modelo precisa trazer cardápio e pedido por WhatsApp; confere 10 produtos, o combo e o complemento "Nutella Original®". Prende dados de negócio fixos: se o cardápio mudar de propósito, o teste tem de ser atualizado.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado criarSiteMvpAcai("555194053059")
    Então o componente whatsapp tem o número e o cardápio tem 10 produtos

  Cenário: A API aceita e devolve os três documentos completos sem remover estrutura
    # prova: tests/steps/integracao/sites-gerados/modelos/modelos-completos-do-editor.test.mjs :: a API aceita e devolve os três documentos completos sem remover estrutura
    # por quê: o contrato de PortfolioDocument tem schema fechado; sem este teste um campo de acabamento novo poderia ser descartado em silêncio pelo Fastify. Só confere que "estruturaDoSite" volta igual (checagem rasa).
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado uma conta recém-criada
    Quando cada modelo é salvo em "PUT /api/v1/me/sites/rascunho"
    Então a resposta é 200 e aparencia.estruturaDoSite é igual à enviada

  # ---------------------------------------------------------------------------
  # 2. Modelo de barbearia (segmento do tipo "serviços")
  # ---------------------------------------------------------------------------

  @integracao @frontend @CT-MOD-017 @CT-MOD-018
  Cenário: Barbearia oferece seções editáveis sem reservar horários fictícios
    # prova: tests/steps/integracao/sites-gerados/modelos/barbearia-editor.test.mjs :: barbearia oferece seções editáveis sem reservar horários fictícios
    # por quê: o modelo não pode vender agenda que não existe. Exige catálogo (itens com "min"), equipe, galeria, tabela, contato, mapa, faq e botão; o contato começa sem link e o campo "link" existe no editor; editar o link e o catálogo sobrevive a JSON.stringify → obterSite.
    # origem: e58e331 feat(editor): adiciona modelo editavel de barbearia
    Dado criarSite("servicos","barbearia")
    Quando contato e catálogo são editados e o documento passa por JSON e por obterSite
    Então os valores editados voltam iguais

  @integracao @backend @CT-MOD-019
  Cenário: O modelo tem acesso direto na biblioteca de sites vazios, e o segmento não altera o modelo padrão
    # prova: tests/steps/integracao/sites-gerados/modelos/barbearia-editor.test.mjs :: modelo tem acesso direto na biblioteca de sites vazios
    # prova: tests/steps/integracao/sites-gerados/modelos/barbearia-editor.test.mjs :: segmento não altera modelo padrão de serviços
    # por quê: o primeiro lê PainelDeConteudo.tsx e procura a chamada "aplicarModelo('servicos', '', 'barbearia')" (teste de texto-fonte, quebra se a chamada mudar de forma). O segundo garante que "consultoria" continua com 5 seções.
    # origem: e58e331 feat(editor): adiciona modelo editavel de barbearia
    Dado o painel de Conteúdo e o modelo de serviços
    Então a barbearia é oferecida e o segmento "consultoria" mantém cinco seções

  Cenário: A API conserva conteúdo e links do modelo de barbearia no rascunho
    # prova: tests/steps/integracao/sites-gerados/modelos/barbearia-editor.test.mjs :: API conserva conteúdo e links do modelo de barbearia no rascunho
    # por quê: salva pelo PUT e relê pelo GET: o segmento, o número de seções, o link do WhatsApp e os itens do catálogo precisam chegar iguais; é a prova de ida e volta para o link "wa.me" que a pessoa edita.
    # origem: e58e331 feat(editor): adiciona modelo editavel de barbearia
    Dado uma conta nova e o documento da barbearia com contato e catálogo reais
    Quando se salva o rascunho e se lê de volta
    Então segmento, seções, link e itens são iguais aos enviados

  # ---------------------------------------------------------------------------
  # 3. Modelo G3 institucional no editor
  # ---------------------------------------------------------------------------

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - O texto "Como criar um site?" → "Meus sites" é afirmado em tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/studio-prumo.test.mjs
  #     (motor determinístico) e dentro de tests/steps/e2e/frontend/sites-gerados/modelos/studio-prumo.spec.ts (widget). Manter o
  #     unitário para a resposta; no e2e só interessa que o widget abre e mostra uma resposta (a asserção é a mesma frase).
  #   - Cinco acabamentos do portfólio: ver revisão em sites-gerados/renderizador.feature (unitário SSR x integração x e2e).
  #   - Quatro cenários do e2e G3 usam o mesmo bloco de mock da rota /me/sites/rascunho copiado em cada teste; é duplicação
  #     de código de teste, não de asserção. Ver lacuna abaixo.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - "em um site em branco, escolher G3 Institucional..." mistura 40 passos e usa waitForTimeout(3500/500/800): é sensível
  #     a tempo; as capturas em test-results/comparacao/ não são comparadas com nada (evidência, não asserção).
  #   - "a API aceita e devolve os três documentos" só compara estruturaDoSite; um campo cortado na serialização passaria.
  #     Falta comparar o documento inteiro (deepEqual) ou ao menos contagem de seções e componentes.
  #   - barbearia-editor "modelo tem acesso direto..." e "Conteúdo não oferece..." leem código-fonte como texto.
  #   - studio-prumo.spec.ts é um teste único de ~190 linhas: uma falha esconde o resto; pula com BASE_URL.
  #   - prototipos-vesta valida apenas um arquivo e só status 200 (não confere conteúdo).
  # c) LACUNAS
  #   - Modelo Açaí e modelo portfólio não têm teste de "um clique monta" no editor atual (só o G3 e o Studio têm).
  #   - Sem teste de que cada modelo publicado passa nos critérios de qualidade (um h1, alt etc.): isso só vale para os exemplos semeados.
  #   - Sem teste do modelo barbearia no navegador (só documento e API).
  #   - Sem teste de recusa: modelo corrompido ou com acabamento inexistente salvo pela API (o que acontece com valor fora da lista
  #     só é provado para largura/rolagem/contornos, em tests/steps/integracao/compartilhado/api/platform.test.mjs).

