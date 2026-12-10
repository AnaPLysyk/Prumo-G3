# language: pt
@documentacao @e2e @frontend @ren @FEAT-REN-01
Funcionalidade: Site publicado desenhado pelo renderizador
  # Identificador: FEAT-REN-01
  # Módulo: sites-gerados/renderizador
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que o que a pessoa publica seja exatamente o que o público recebe
  # Cenários: 26 (identificados como CT-REN-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento renderizador.feature por tipo de teste e camada
  Como visitante de um site criado no Prumo G3 (e como dona do site que o edita)
  Quero ver o site publicado igual ao que foi desenhado no editor, rápido, sem vazar para o lado e sem dado de outra conta
  Para que o que a pessoa publica seja exatamente o que o público recebe

  # O que este módulo faz
  # O renderizador é o único desenhista do site: a prévia do editor, o site público (/p/<endereco> e /<endereco>)
  # e o portfólio da Ana usam o mesmo componente. Aqui estão os testes que provam o que o VISITANTE enxerga:
  # geometria, largura/rolagem, qualidade básica (h1, alt, nome acessível), metadados para buscadores,
  # leitura pública sem downloads repetidos, página neutra de site suspenso e desempenho sob carga.
  #
  # Onde está o código: frontend/sites-gerados/renderizador/ (RenderizadorDeSite.tsx), frontend/plataforma/autenticacao/sessao.ts
  # (existência e leitura pública), frontend/compartilhado/chamadas-ao-servidor/ponte-api.js (carregamento no quadro),
  # frontend/compartilhado/App.tsx (PortfolioPublico), backend/sites-gerados/publicacao/ (rota pública).
  #
  # Marcas de execução: os e2e abaixo sobem a API de teste em memória pelo tests/config/servidor-teste.ts
  # (ver compartilhado/validacao.feature). Vários pulam quando BASE_URL aponta para um ambiente remoto,
  # porque cadastram contas com o código de e-mail fixo 123456.

  Contexto:
    Dado que a API de teste roda em memória com o código de confirmação fixo "123456"

  # ---------------------------------------------------------------------------
  # 1. Quem é o dono do que aparece: portfólio da Ana x site de conta comum
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-REN-001 @CT-REN-002
  Cenário: A raiz do produto mostra Entrar e Criar conta, nunca o portfólio de ninguém
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: quem acessa o site vê Entrar e Criar conta, não o portfólio de ninguém
    # por quê: o produto virou plataforma multiusuário; a página inicial não pode voltar a ser o portfólio da Ana.
    # origem: ae9c70e feat(inicio): tela inicial com Entrar e Criar conta e link público /p/:endereco
    Dado um visitante sem sessão
    Quando ele abre "/"
    Então vê o título "Crie. Personalize. Publique." e as abas Entrar e Criar conta
    E não existe nenhum iframe do protótipo na página

  @e2e @frontend @CT-REN-003
  Cenário: Senha inválida mostra erro e não entra
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: senha inválida mostra erro e continua na tela inicial
    # por quê: garante que a falha de login aparece como alerta e não abre editor nem protótipo (asserção simples: alerta não vazio + sem iframe).
    # origem: ae9c70e feat(inicio): tela inicial com Entrar e Criar conta e link público /p/:endereco
    Dado um visitante na tela inicial
    Quando ele tenta entrar com senha errada
    Então um alerta com texto aparece e continua sem iframe de protótipo

  @e2e @frontend @CT-REN-004
  Cenário: O portfólio da Ana abre pelo link público com o mesmo renderizador dos demais sites, sem cadeado
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: o portfólio da Ana abre pelo link público com o mesmo renderizador dos demais sites, sem login
    # por quê: o portfólio da Ana foi migrado do protótipo para o renderizador genérico; o teste prova que ele é achado em /exemplos, abre sem login e sem o cadeado do protótipo, e que /exemplos não estoura a largura em 1440 e 390 px.
    # origem: ac58e6e feat(portfolio): portfólio da Ana abre pelo mesmo renderizador dos demais sites
    Dado um visitante sem sessão
    Quando ele abre a galeria "/exemplos" e escolhe o primeiro exemplo
    Então o site mostra ".site-renderer" com "Ana Paula" e não existe "#portfolioLock"
    E a página de exemplos não rola para o lado em 1440 px nem em 390 px

  @e2e @frontend @CT-REN-005
  Cenário: A Ana entra, cai no editor com o portfólio publicado e compartilha o link
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: a Ana entra, cai no editor com o portfólio publicado, vê Meus sites e consegue compartilhar
    # por quê: o que ela edita tem que ser exatamente o que está publicado (compara rascunho e versão pública, ignorando só o conhecimento privado do assistente) e o link copiado abre o portfólio dela.
    # origem: ae9c70e feat(inicio): tela inicial com Entrar e Criar conta e link público /p/:endereco
    Dado a administradora da Ana autenticada
    Quando ela entra
    Então o editor mostra "Publicado" e o botão "Meus sites"
    E o conteúdo do rascunho é igual ao público, exceto o conhecimento privado
    E o link de compartilhar termina em "/ana" e abre o portfólio para um visitante

  @e2e @frontend @CT-REN-006
  Cenário: Compartilhar copia um link clicável e uma alternativa em texto
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: compartilhar copia nome clicavel e alternativa em texto
    # por quê: quem cola o link em e-mail/WhatsApp precisa receber um <a> com nome e também texto puro; lê o clipboard de verdade.
    # origem: origem não localizada no histórico (arquivo nasce em ae9c70e; o teste foi acrescentado depois)
    Dado a Ana no editor
    Quando ela clica em "Compartilhar"
    Então o clipboard tem HTML com um link cujo href é o link mostrado e título contendo "Ana"
    E tem também o link em texto simples

  @e2e @frontend @CT-REN-007
  Cenário: Conta comum cria, publica e compartilha um site genérico sem herdar nada da Ana
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: conta comum cria, publica e compartilha um website genérico sem herdar dados da Ana
    # por quê: é o fluxo central da plataforma de ponta a ponta (cadastro, site em branco, escolher tipo cardápio, publicar, visitar, aparecer em /exemplos, sair e voltar com o conteúdo salvo). Prova isolamento: nunca aparece "Ana Paula" nem "Prumo QA" no site da conta.
    # origem: ae9c70e feat(inicio): tela inicial com Entrar e Criar conta e link público /p/:endereco
    Dado uma conta nova criada pela tela
    Quando ela monta um cardápio "Açaí da Maria", publica e copia o link
    Então o site público mostra "Açaí 500 ml" com data-tipo-site "cardapio"
    E a galeria de exemplos lista o site da Maria sem o rótulo "equipe"
    E depois de sair e entrar de novo, o editor devolve o nome e o conteúdo salvos

  @e2e @frontend @CT-REN-008
  Cenário: Trocar de conta não mostra o perfil anterior nem faz leitura pública
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: trocar de conta não exibe o perfil anterior enquanto o novo perfil carrega
    # por quê: bug de vazamento visual entre contas no mesmo navegador. O teste deixa a revogação remota lenta e exige que o login volte em até 1 s, que o sessionStorage fique sem chaves residuais e que a conta nova abra em branco sem tocar a leitura pública.
    # origem: origem não localizada no histórico
    Dado a conta Um com um perfil residual salvo
    Quando a sessão é encerrada com a revogação remota lenta e a conta Dois entra
    Então a tela de login aparece em até 1 s e o editor da conta Dois está em branco sem o texto "PERFIL RESIDUAL DA CONTA UM"

  @e2e @frontend @CT-REN-009
  Cenário: Conta nova abre o editor vazio, sem oscilar para o portfólio da Ana
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: conta nova abre o editor vazio, sem mostrar o portfólio da Ana nem oscilar
    # por quê: complementa o teste de cima no primeiro login; verifica que não há campos "Cargo"/"Profissão" nem o nome da Ana. Parte do conteúdo repete o fluxo "conta comum cria..." (asserções de site em branco).
    # origem: origem não localizada no histórico
    Dado uma conta recém-criada
    Quando o editor abre
    Então o site está "branco" com a mensagem "Este site está em branco."

  @e2e @frontend @CT-REN-010
  Cenário: Escolher um tipo monta a estrutura do segmento
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: escolher um tipo monta a estrutura e permite editar o segmento
    # por quê: garante que o tipo "cardápio" traz "Monte seu açaí"/"Tamanhos e adicionais" e não traz seções de portfólio ("Competências", "GitHub e projetos").
    # origem: origem não localizada no histórico
    Dado um site em branco
    Quando a pessoa escolhe o tipo cardápio
    Então a prévia mostra as seções do cardápio e nenhuma seção de portfólio

  @e2e @frontend @CT-REN-011
  Cenário: Site de segmento publicado mantém conteúdo e responsividade
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: site de segmento publicado mantém conteúdo e responsividade
    # por quê: confere que nome editado, conteúdo e tipo sobrevivem a publicar, recarregar e abrir como visitante, sem texto da Ana. A responsividade está dita no título mas os trechos de medição são curtos.
    # origem: origem não localizada no histórico
    Dado um cardápio editado como "Café Grão de Ouro"
    Quando a pessoa publica e um visitante abre o endereço
    Então o site público mostra "Café Grão de Ouro" e "Açaí 500 ml" e não mostra "Ana Paula"

  @e2e @frontend @CT-REN-012
  Cenário: Endereço inexistente mostra "Portfólio não encontrado"
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: endereço que não existe mostra portfólio não encontrado
    # por quê: o visitante de um link errado precisa de uma página clara, não de tela em branco.
    # origem: ae9c70e feat(inicio): tela inicial com Entrar e Criar conta e link público /p/:endereco
    Quando o visitante abre um endereço que nunca foi publicado
    Então vê o título "Portfólio não encontrado"

  @e2e @frontend @CT-REN-013
  Cenário: Conta com dois sites alterna entre eles e só o publicado tem "Visitar"
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: conta comum cria um segundo site, alterna entre os dois e visita o publicado
    # por quê: protege o menu "Meus sites": nomes completos ficam em linha própria (sem corte nem rolagem lateral, em duas larguras), o segundo site nasce rascunho e voltar ao primeiro recarrega o conteúdo dele.
    # origem: 717ba7c fix(editor): exibe nomes completos no menu meus sites
    Dado uma conta com um site publicado
    Quando ela cria um segundo site e abre "Meus sites"
    Então a lista mostra os dois nomes inteiros, só um link "Visitar" e sem rolagem horizontal
    E voltar ao primeiro devolve o conteúdo dele

  Cenário: Cada site publicado ganha o próprio quadrado em Exemplos e ocultar tira só aquele
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/portfolio.spec.ts :: exemplos: cada site publicado ganha o próprio quadrado e ocultar um tira só aquele
    # por quê: regra da galeria: dois sites da mesma pessoa viram dois quadrados independentes (sem carrossel/setas antigos) e a opção "Em exemplos" é por site.
    # origem: origem não localizada no histórico
    Dado a conta "Carla" com dois sites publicados
    Quando um visitante abre "/exemplos"
    Então há um quadrado "Carla Um" e outro "Carla Dois", sem botão "Próximo site"
    E ocultar o "Carla Dois" retira só o dele

  # ---------------------------------------------------------------------------
  # 2. Estrutura do portfólio profissional (modelo da Ana) no site publicado
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-REN-014 @CT-REN-015
  Cenário: No computador, a abertura, o filete dos links e o ritmo das seções batem com o protótipo aprovado
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/geometria-do-portfolio-publicado.spec.ts :: no computador a abertura, o filete dos links e o ritmo das seções batem com o protótipo
    # por quê: o frontend visual aprovado é baseline protegida. Mede no site publicado (1440x900): fonte 16 px, abertura com 94/86 px de respiro e altura 815 a 835 px, cabeçalho 74 px, duas colunas 0,94/1,06 com 42 px, filete de 17 px, seções de 76 px e quatro colunas "No meu dia a dia" lado a lado.
    # origem: ac58e6e feat(portfolio): portfólio da Ana abre pelo mesmo renderizador dos demais sites (nasce em 22ee735)
    Dado uma conta nova com o modelo "Portfólio profissional" publicado
    Quando um visitante abre o site em 1440 x 900
    Então todas as medidas acima batem e a página não vaza mais de 1 px para o lado

  @e2e @frontend @CT-REN-016
  Cenário: No celular a abertura deixa de ocupar a tela inteira e o site não vaza
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/geometria-do-portfolio-publicado.spec.ts :: no celular a abertura deixa de ocupar a tela inteira e o site não vaza para o lado
    # por quê: guarda a regra móvel (respiros 64/60 px, altura menor que a tela de 844 px).
    # origem: ac58e6e feat(portfolio): portfólio da Ana abre pelo mesmo renderizador dos demais sites
    Dado o mesmo site publicado
    Quando um visitante abre em 390 x 844
    Então a abertura tem 64 px em cima e 60 em baixo, menos de 844 px de altura, sem rolagem lateral

  Cenário: A situação do código do projeto (e não um preço) é gravada no documento publicado
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/projeto-do-portfolio.spec.ts :: o projeto não pede valor: tem situação do código como escolha e descrição em duas partes
    # por quê: projeto de portfólio nunca pode pedir "R$"; a situação é escolha entre três opções. O teste termina relendo o documento pela API pública e exige "preco":"código privado" (prova gravação, não só tela). Grava print em test-results/projeto-do-portfolio/ como evidência.
    # origem: 2415440 feat(editor): projeto sem "R$" (situação do código como escolha, descrição em duas partes) e barra sem bolinha
    Dado o modelo "Portfólio profissional" no editor
    Quando a pessoa escolhe "código privado" e publica
    Então não existe "R$ 0,00" no card, as três opções existem e a rota pública devolve "preco":"código privado"

  # ---------------------------------------------------------------------------
  # 3. Largura da página, rolagem e acabamento visual (G3 institucional como amostra)
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-REN-017 @CT-REN-018
  Cenário: Tela cheia leva fundos e cabeçalho até as bordas e o conteúdo respeita a largura escolhida
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/largura-e-rolagem-do-site.spec.ts :: tela cheia: fundos e cabeçalho vão até as bordas e o conteúdo respeita a largura escolhida
    # por quê: opção Aparência > Layout. Em 1920 px a seção ocupa a tela, a abertura tem pelo menos 1070 px de altura e 1720 px de conteúdo ficam centrados com 100 px de cada lado.
    # origem: 2f983af Agent host session 8c951778-3ee7-4f6f-a9c7-13c5c3c2a75b - baseline checkpoint
    Dado o modelo G3 institucional servido com a API mockada
    Quando um visitante abre em 1920 x 1080
    Então a seção ocupa a largura toda e o texto fica entre 99 e 1821 px

  @e2e @frontend @CT-REN-019
  Cenário: "Contida" mantém o site numa coluna
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/largura-e-rolagem-do-site.spec.ts :: "Contida" mantém o site numa coluna, como antes
    # por quê: a opção antiga não pode ter regredido; só exige largura da seção menor que 1760 px (limite folgado).
    # origem: 2f983af Agent host session 8c951778-3ee7-4f6f-a9c7-13c5c3c2a75b - baseline checkpoint
    Dado o site com largura "contida"
    Quando abre em 1920 px
    Então a seção tem menos de 1760 px

  @e2e @frontend @CT-REN-020
  Cenário: Rolagem para o lado passa de uma seção para outra por roda, setas, pontos e menu
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/largura-e-rolagem-do-site.spec.ts :: rolagem para o lado: roda do mouse, setas do teclado e pontos passam de uma seção para outra
    # por quê: a rolagem horizontal é uma navegação própria; o teste exige posições exatas (1440, 2880, 1440, 0, 4320), seção atual no ponto, página sem escorregar na vertical e menu sem abertura e fechamento.
    # origem: 2f983af Agent host session 8c951778-3ee7-4f6f-a9c7-13c5c3c2a75b - baseline checkpoint
    Dado o site com direção de rolagem "horizontal"
    Quando a pessoa usa roda, setas, pontos e menu
    Então a faixa se move de seção em seção e scrollTop continua 0

  @e2e @frontend @CT-REN-021
  Cenário: "Sem linhas" deixa cabeçalho e cartões sem bordas
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/largura-e-rolagem-do-site.spec.ts :: sem linhas: o cabeçalho e os cartões ficam sem bordas visíveis
    # por quê: confere cor de borda transparente no cabeçalho e no cartão de produto.
    # origem: 2f983af Agent host session 8c951778-3ee7-4f6f-a9c7-13c5c3c2a75b - baseline checkpoint
    Dado o modelo G3 com contornos "nenhum"
    Quando se mede a borda do cabeçalho e do cartão
    Então as duas são rgba(0, 0, 0, 0)

  @e2e @frontend @CT-REN-022
  Cenário: No editor a pessoa escolhe largura, rolagem, linhas e, por seção, altura e menu
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/largura-e-rolagem-do-site.spec.ts :: no editor, a pessoa escolhe largura, rolagem e linhas em Aparência > Layout
    # por quê: liga o painel ao atributo que o renderizador lê (data-largura, data-contornos, data-rolagem, data-altura) e confere 5 pontos de navegação.
    # origem: 2f983af Agent host session 8c951778-3ee7-4f6f-a9c7-13c5c3c2a75b - baseline checkpoint
    Dado o editor com um rascunho G3 simulado pela API
    Quando a pessoa clica nas opções do painel Layout
    Então o renderizador troca os atributos correspondentes

  @e2e @frontend @CT-REN-023
  Cenário: O fundo "fluido imersivo" acompanha a rolagem, não captura cliques e respeita movimento reduzido
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/largura-e-rolagem-do-site.spec.ts :: fluido imersivo acompanha rolagem e nao captura cliques
    # por quê: canvas decorativo precisa ter pointer-events none, pintar pixels de verdade (>1000 opacos), ficar preso à janela ao rolar e parar de animar com prefers-reduced-motion.
    # origem: c8a9112 feat(editor): adiciona fluido imersivo configuravel
    Dado um site com fundo "fluido"
    Quando a página rola e o movimento reduzido é ligado
    Então o canvas segue a janela e dois quadros consecutivos ficam idênticos

  Cenário: Fundo comum não cria o canvas do fluido
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/largura-e-rolagem-do-site.spec.ts :: fundo comum nao cria o canvas do fluido
    # por quê: custo zero: sites sem o efeito não pagam o canvas.
    # origem: c8a9112 feat(editor): adiciona fluido imersivo configuravel
    Dado um site com fundo sólido
    Então não existe ".site-fluido-imersivo"

  # ---------------------------------------------------------------------------
  # 4. Qualidade do site publicado para buscadores e acessibilidade
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-REN-024 @CT-REN-025
  Cenário: O HTML de cada site traz a própria identidade, sem metadados da Ana
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/qualidade-site-publicado.spec.ts :: o HTML de cada site traz a própria identidade, sem metadados do portfólio da Ana
    # por quê: robôs e pré-visualizações leem o HTML antes do React; antes todo site herdava o título/OG da Ana. Semeia todos os exemplos e exige título único, description (10+ caracteres) e og:title.
    # origem: 32b8c79 feat(publicacao): links publicos curtos sem prefixo p
    Dado os sites de exemplo semeados na API de teste
    Quando se baixa o HTML de "/p/<endereco>" de cada um
    Então nenhum menciona "Ana Paula Lysyk" e todos têm título diferente

  @e2e @frontend @CT-REN-026
  Cenário: Endereço não publicado pede para não ser indexado
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/qualidade-site-publicado.spec.ts :: endereço não publicado não vaza metadados e pede para não ser indexado
    # por quê: evita que buscadores guardem páginas vazias ou herdem metadados de outro site.
    # origem: 32b8c79 feat(publicacao): links publicos curtos sem prefixo p
    Quando se baixa o HTML de um endereço que não existe
    Então ele contém "noindex" e não contém o nome da Ana

  Esquema do Cenário: Responsividade e acessibilidade básica dos sites de exemplo
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/qualidade-site-publicado.spec.ts :: responsividade e acessibilidade básica em <largura>px
    # por quê: bug de h1 duplicado, menu invisível no celular e salto de layout (c040980). Para cada site semeado e cada largura exige: sem rolagem lateral, nenhum elemento fora da tela (exceto carrosséis), todo botão/link com nome acessível, toda imagem com alt, exatamente um h1 e nenhum erro de console. Não mede contraste nem foco por teclado.
    # origem: c040980 fix(site-publico): um único h1, menu visível no celular e sem salto de layout ao carregar
    Dado os sites de exemplo semeados
    Quando abertos com <largura> px de largura
    Então cumprem as cinco regras acima

    Exemplos:
      | largura |
      | 320 |
      | 375 |
      | 390 |
      | 768 |
      | 1024 |
      | 1366 |
      | 1920 |

  # ---------------------------------------------------------------------------
  # 5. Leitura pública barata e correta (HEAD, ETag, uma busca só)
  # ---------------------------------------------------------------------------

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - Os cinco acabamentos do portfólio profissional (abertura, competências, projetos, trajetória, contato)
  #     são afirmados em três lugares: tests/steps/unitario/frontend/sites-gerados/renderizador/portfolio-profissional-publicado.test.mjs,
  #     tests/steps/integracao/sites-gerados/modelos/modelos-completos-do-editor.test.mjs e o laço em
  #     tests/steps/e2e/frontend/sites-gerados/modelos/modelos-completos-editor.spec.ts. Manter o unitário (rápido, SSR);
  #     tirar o laço do e2e. A geometria só o e2e de geometria prova e deve ficar.
  #   - "Sem rolagem lateral" aparece em geometria-do-portfolio-publicado.spec.ts, qualidade-site-publicado.spec.ts (7 larguras,
  #     todos os exemplos) e modelo-g3-institucional.spec.ts (8 larguras, modo edição). Manter qualidade-site-publicado
  #     (cobre mais sites e acessibilidade); os demais só ficam pela geometria específica que medem.
  #   - tests/e2e/.../portfolio.spec.ts "conta nova abre o editor vazio" repete as asserções iniciais de "conta comum cria,
  #     publica e compartilha" (site "branco", "Este site está em branco.", sem Cargo/Profissão, sem "Ana Paula").
  #     Manter só a primeira ocorrência e deixar este teste apenas no que acrescenta (nome vazio na marca).
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - site-suspenso-pagina-neutra.test.mjs (3º teste) lê App.tsx como texto: passa mesmo que a página nunca renderize.
  #     Falta renderizar PortfolioPublico com situação "suspenso" e afirmar o DOM.
  #   - portfolio-profissional-publicado.test.mjs (fundo estrelado) amarra literais de CSS; qualquer retoque de cor reprova sem defeito.
  #   - portfolio.spec.ts "site de segmento publicado mantém conteúdo e responsividade": o título promete responsividade, mas
  #     não há asserção de largura relevante; e vários fluxos usam sleeps/esperas de 20 s.
  #   - largura-e-rolagem "no editor..." só confere atributos data-*; não prova que a largura mudou visualmente.
  #   - Quase todo o arquivo portfolio.spec.ts pula com BASE_URL: contra homologação só rodam 5 dos 13.
  # c) LACUNAS
  #   - Nenhum teste prova o renderizador de cada tipo de componente (galeria, mapa, faq, etc.) em publicado; a cobertura
  #     é por modelos completos e por componente nos módulos próprios.
  #   - Sem teste de contraste de cor, foco por teclado e ordem de tabulação no site publicado.
  #   - Sem teste de carga para escrita (publicar/salvar rascunho) nem para o assistente; a carga cobre só leitura.
  #   - Site suspenso: só há prova do texto; falta e2e do visitante vendo a página neutra a partir de um site realmente suspenso.

