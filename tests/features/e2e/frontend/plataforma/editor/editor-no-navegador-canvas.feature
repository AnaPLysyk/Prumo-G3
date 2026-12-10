# language: pt
@documentacao @e2e @frontend @edt @FEAT-EDT-03
# Parte 2 de 5 do editor no navegador: a casca (layout), o canvas, a busca, a seleção e as camadas.

Funcionalidade: A casca do editor é utilizável em qualquer tela e o canvas responde ao que a pessoa faz
  # Identificador: FEAT-EDT-03
  # Módulo: plataforma/editor
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: editar com precisão no computador, no tablet e no celular sem a interface atrapalhar
  # Cenários: 15 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento editor-no-navegador-canvas.feature por tipo de teste e camada
  Como dona de um site
  Quero um editor sem sobreposição, sem faixas vazias, com busca global, seleção em lote e camadas
  Para editar com precisão no computador, no tablet e no celular sem a interface atrapalhar

  # O que este módulo faz
  #   Cobre o layout do editor (painel lateral, canvas, barra da conta, ferramentas flutuantes,
  #   rodapé Publicar), a busca universal, a seleção múltipla, o alinhamento, o bloqueio por
  #   camadas, as grades de aparência e o visual leve do painel.
  # Onde está o código: frontend/plataforma/editor/ (EditorDeSite.tsx, paineis/, ferramentas/,
  #   biblioteca/, estilos/) e o CSS preguiçoso do editor.

  # História: o canvas passou por muitas rodadas visuais. Em 04/12 (b2b42fa) o canvas passou a
  # ocupar a área inteira, sem faixa vazia embaixo; em 07/12 (d213f0c) veio o workspace compacto
  # para celular e tablet; em 05 e 08/12 (a9e8381, 3eb0b97, 68592a2, 4b5dcea) vários testes
  # foram corrigidos porque mediam o layout antes do CSS preguiçoso e da fonte assentarem.
  # AGENTS.md: a correção é de mecanismo (waitForFunction/fonts.ready), nunca de tolerância.

  Contexto:
    Dado o editor aberto com um site de teste servido por mock de GET /api/v1/me/sites/rascunho
    E um token de sessão falso no sessionStorage

  # prova: tests/steps/e2e/frontend/plataforma/editor/layout-editor.spec.ts :: casca do editor sem sobreposição em ${largura}px (1440, 1024, 390)
  # prova: tests/steps/e2e/frontend/plataforma/editor/layout-editor.spec.ts :: aba Assistente em ${largura}px tem um só Salvar e não é coberta pela barra
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: sem sobreposição: abas e elemento selecionado em ${largura}px (1440, 1024, 390)
  # por quê: as barras flutuantes (conta e ferramentas) já cobriram o painel e o rodapé
  #   Publicar/Salvar. O teste mede caixas (boundingBox) e exige: barra da conta sobre a prévia
  #   mas nunca sobre o painel, rodapé do painel sem cruzar o cabeçalho, sem rolagem
  #   horizontal, barra contextual sem tapar o elemento selecionado.
  #   O CSS do editor é um chunk preguiçoso: o teste espera o estilo calculado
  #   (position fixed, overflow auto) antes de medir.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-018 @CT-EDT-019
  Cenário: Barras e painéis não se sobrepõem em 1440, 1024 e 390 px
    Dado a janela com a largura em teste
    Quando a pessoa abre as abas "01 Conteúdo" e "02 Aparência" e seleciona um elemento
    Então a barra da conta não cobre o rodapé do painel nem o painel lateral
    E a página não rola na horizontal
    E no celular, a prévia não passa da altura da janela
    E a aba "03 Assistente" esconde o rodapé do editor, mostra um iframe largo e a barra da conta não o cobre

  # prova: tests/steps/e2e/frontend/plataforma/editor/layout-editor.spec.ts :: abrir o editor não marca alterações; só uma alteração real marca
  # por quê: abrir o editor não pode acender "Alterações não salvas" nem habilitar Cancelar: isso
  #   levaria a pessoa a salvar sem ter feito nada. Só clicar numa paleta marca.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-020
  Cenário: Abrir o editor não conta como alteração
    Quando o editor termina de abrir
    Então não existe o aviso "Alterações não salvas" e o botão Cancelar está desabilitado
    Quando a pessoa aplica a primeira paleta sugerida
    Então o aviso "Alterações não salvas" aparece

  # prova: tests/steps/e2e/frontend/plataforma/editor/layout-editor.spec.ts :: painel redimensionável, canvas livre e carrossel de inserção contextual
  # por quê: o painel lateral pode ser arrastado, recolhido e expandido (separador acessível por
  #   teclado) e o canvas ocupa o espaço que sobra. O teste também cobre o carrossel do painel
  #   "Acabamento" (botões Próximo/Anterior, setas, Home) e a inserção de seção "Bento editorial".
  #   A rolagem só é exigida na largura padrão, por isso o painel volta ao tamanho inicial antes de medir.
  # origem: 8de35a1 criação do arquivo; 68592a2 ajustou a largura do painel antes de medir a rolagem

  @e2e @frontend @CT-EDT-021
  Cenário: Redimensionar, recolher e expandir o painel lateral
    Quando a pessoa arrasta o separador 120 px para a esquerda
    Então o painel cresce mais de 90 px e o canvas diminui mais de 90 px
    Quando a pessoa clica em "Recolher painel"
    Então o painel some e o canvas ganha mais de 250 px
    Quando a pessoa expande e insere um Título, um Card e a seção "Bento editorial"
    Então o carrossel de acabamentos rola com os botões e navega por setas, Home e End
    E "Traço forte" marca o card como contornado

  # prova: tests/steps/e2e/frontend/plataforma/editor/layout-editor.spec.ts :: grades de aparência sem rolagem horizontal e com navegação por teclado
  # por quê: paletas e tipos de fundo são grades de botões. Em 1440, 1024 e 390 px elas não
  #   podem estourar o painel, e o teclado (setas, Home, End) tem que percorrer os botões.
  # origem: não localizada no histórico (o arquivo nasceu em 8de35a1)

  @e2e @frontend @CT-EDT-022
  Cenário: Grades de aparência são acessíveis por teclado em qualquer largura
    Quando a pessoa abre "Aparência" e percorre "Paletas sugeridas" e "Tipo de fundo" com o teclado
    Então a rolagem horizontal do trilho é no máximo 1 px
    E "Aurora" fica marcado como pressionado depois do clique

  # prova: tests/steps/e2e/frontend/plataforma/editor/layout-editor.spec.ts :: workspace compacto alterna editor e canvas sem perder a aba selecionada
  # prova: tests/steps/e2e/frontend/plataforma/editor/layout-editor.spec.ts :: observacao visual: rotacao, toque e controles desobstruidos
  # prova: tests/steps/e2e/frontend/plataforma/editor/layout-editor.spec.ts :: auditoria de UX: contraste, marca compacta e acesso ao conteudo do canvas
  # por quê: no celular o editor tem três modos (Editar, Canvas, Dividir). Ao alternar, a aba
  #   escolhida não pode ser esquecida, o botão Publicar tem que caber e receber toque, e girar
  #   a tela (390x844, 768x1024, 844x390, 320x568) não pode esconder nada. A auditoria de UX exige
  #   contraste mínimo 4,5 nos botões dos modos, em tema claro e escuro, e a marca compacta.
  # origem: d213f0c fix(editor): adapta workspace para celular e tablet

  @e2e @frontend @CT-EDT-023
  Cenário: Workspace compacto no celular e no tablet
    Dado um navegador móvel com toque
    Quando a pessoa alterna entre "Editar", "Canvas" e "Dividir" e gira a tela
    Então a aba escolhida continua marcada, não há rolagem horizontal e o botão Publicar fica dentro da janela e clicável
    E os botões dos modos têm contraste de pelo menos 4,5 nos dois temas
    E em 320 px o nome da marca tem no máximo 32 px de altura

  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: canvas integral e biblioteca aberta ${width} (1440, 1024, 390)
  # por quê: o canvas tem que usar a janela inteira (sem padding embaixo, painel encostado ao
  #   fundo) e a biblioteca "Inserção rápida" tem que funcionar com 8 destaques, trilho que rola e
  #   inserção seguida de edição direta de texto. Acima de 900 px a barra de ferramentas flutua;
  #   até 900 px ela ancora em fluxo (decisão de d213f0c).
  # origem: 25f54d0 feat(editor): refina canvas, camadas e busca contextual

  @e2e @frontend @CT-EDT-024
  Cenário: O canvas ocupa a janela inteira e a biblioteca rápida funciona
    Quando o editor abre em 1440, 1024 e 390 px
    Então o editor termina no fim da janela, sem padding embaixo, e o painel lateral encosta no fundo
    E acima de 900 px as ferramentas são "absolute"; até 900 px são "relative" e cabem na largura
    E "Elementos mais usados" tem 8 destaques e o trilho rola com Próximo/Anterior
    Quando a pessoa insere "Texto" e escreve no próprio site
    Então o texto aparece e o painel não tem campos de texto soltos, sem estouro horizontal

  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-sem-faixa.spec.ts :: sem faixa vazia embaixo do site no modo ${modo} (computador, tablet, celular)
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-sem-faixa.spec.ts :: controles inferiores flutuam sobre o site e não empurram o layout
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-sem-faixa.spec.ts :: prévia da publicação também não reserva faixa para as barras
  # por quê: bug visível: uma faixa de fundo vazia embaixo do site porque as barras reservavam
  #   espaço. O teste mede a folga entre a área e o quadro (no máximo 1 px) e exige padding 0 na
  #   prévia e no editor, nos três modos e também na prévia da publicação.
  # origem: b2b42fa fix(editor): canvas ocupa a area inteira, sem faixa vazia embaixo

  @e2e @frontend @CT-EDT-025
  Cenário: Nenhuma faixa vazia sob o site, em nenhum modo de aparelho
    Quando a pessoa escolhe computador, tablet ou celular e olha a prévia
    Então a distância entre o fim do quadro e o fim da área é no máximo 1 px
    E o padding inferior da prévia e do editor é "0px"
    E as ferramentas são "absolute", a barra da conta é "fixed" e as ferramentas ficam sobre o site
    E a prévia da publicação também não reserva faixa
    # Aviso de qualidade: nos dois primeiros cenários as asserções repetem as de canvas-integral.

  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: rodape fixo e rolagem integral do menu ${width}x${height} (5 tamanhos)
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: movimento continuo rola dentro do painel sem deslocar o rodape em 657x666
  # por quê: bug de 05/12: em janelas baixas (1366x636, 1024x600, 657x666) o conteúdo do painel
  #   empurrava o rodapé Publicar para fora ou o fim da lista ficava inalcançável. O teste
  #   percorre Conteúdo, Aparência e Conteúdo, rola até o fim e exige que o rodapé continue
  #   colado ao fundo do painel e visível. As correções posteriores (3eb0b97) reaplicam a
  #   rolagem até o fim ficar de fato visível, porque a aba pode re-renderizar e zerar a rolagem.
  # origem: a9e8381 fix(editor): estabiliza rodape e rolagem do menu lateral

  @e2e @frontend @CT-EDT-026
  Cenário: O rodapé Publicar fica fixo e todo o menu é alcançável por rolagem
    Dado janelas de 1440x900, 1366x636, 1024x600, 657x666 e 390x844
    Quando a pessoa percorre as abas e rola o painel até o fim
    Então o corpo do painel tem "flex: 1 1 0px", termina onde o rodapé começa e o rodapé tem menos de 65 px
    E o botão Publicar está na janela e "Recursos externos" é alcançável
    Quando se insere "Movimento" em 657x666
    Então o painel de composição rola por dentro sem deslocar o rodapé

  # prova: tests/steps/e2e/frontend/plataforma/editor/busca-global.spec.ts :: a busca acha um item de outra página, troca a página, seleciona e rola até ele
  # prova: tests/steps/e2e/frontend/plataforma/editor/busca-global.spec.ts :: a busca acha pelo sinônimo e pelo nome do tipo, não só pelo texto
  # prova: tests/steps/e2e/frontend/plataforma/editor/busca-global.spec.ts :: a busca acha a página pelo nome e abre a camada pedida
  # prova: tests/steps/e2e/frontend/plataforma/editor/busca-global.spec.ts :: a busca de camada da seção leva para a página e abre as partículas
  # prova: tests/steps/e2e/frontend/plataforma/editor/busca-global.spec.ts :: no celular a busca acha o elemento da outra página e leva até ele
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: busca por sinônimos, localização, ajustes e criação no editor
  # por quê: num site de 3 páginas, a busca resolve o que NÃO está na página aberta: acha pelo
  #   conteúdo do item ("calabresa" dentro de um cardápio), pelo sinônimo ("zap" -> WhatsApp), pelo
  #   tipo ("cardápio"), pela página ("contato") e pela camada ("degradê" -> Fundo do site,
  #   "partículas" -> Partículas · Pizzas). Ao clicar: troca a página, seleciona o alvo, rola até
  #   ele e abre o painel certo. Um "canário" no fixture falha cedo se o documento for recusado.
  #   O teste de canvas-integral acrescenta criar pela busca ("+ Seção ...", "+ Card ...").
  # origem: f13ac92 feat(editor): busca global percorre todo o site

  @e2e @frontend @CT-EDT-027
  Cenário: A busca global leva a qualquer elemento, página ou camada do site
    Dado um site com 3 páginas e a busca universal do editor
    Quando a pessoa busca "calabresa"
    Então o resultado mostra o item do cardápio da página "Cardápio" e, ao clicar, a página atual vira p2
    E o elemento fica dentro da área visível do canvas, selecionado, e a busca é limpa
    Quando a pessoa busca "zap", "cardápio", "contato", "degradê" e "partículas"
    Então cada termo leva ao elemento, à página ou à camada certa e a aba Aparência abre
    E o mesmo funciona em 390 px

  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: destino de inserção, navegação por teclado e foco de edição no site
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: fundo e partículas selecionáveis diretamente no canvas
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: duas mídias contínuas possuem renderização e seleção independentes
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: árvore acessa efeitos globais, de seção e de elemento
  # por quê: a pessoa deve poder editar clicando no próprio site: o destino de inserção segue o
  #   card selecionado (o Texto entra dentro do Card), "Editar conteúdo" leva o foco ao texto,
  #   Esc fecha configurações e devolve o foco; clicar no fundo abre "Ajustes do fundo";
  #   partículas desenhadas no canvas são clicáveis por pixel; duas mídias contínuas lado a lado
  #   são selecionadas separadamente; e a árvore de camadas chega ao cabeçalho, rodapé, cursor,
  #   animações, fundo, partículas da seção e animação do elemento.
  # origem: 25f54d0 feat(editor): refina canvas, camadas e busca contextual

  @e2e @frontend @CT-EDT-028
  Cenário: Editar clicando diretamente no canvas e navegar pela árvore de camadas
    Quando a pessoa insere um Card e depois um Texto
    Então o Texto entra dentro do Card, "Editar conteúdo" foca o texto e a edição fica salva no card
    Quando a pessoa clica numa área vazia da seção
    Então "Ajustes do fundo" abre e aplicar "#60378e" pinta o fundo em rgb(96, 55, 142)
    E clicar num pixel desenhado de partícula reabre "Ajustes das partículas" e trocar para "Hambúrguer" funciona
    E clicar em cada uma de duas mídias seleciona a camada "Posição e aparência" correspondente
    E a árvore abre Cabeçalho, Rodapé, Cursor e interação, Animações do site, fundo e partículas da seção

  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: conteúdo da seção controla identificação, navegação e visibilidade
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: textos legados da abertura do açaí podem ser removidos pelo conteúdo
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: textos especiais do modelo de acai podem ser selecionados e editados no canvas
  # por quê: o título de uma seção é só rótulo (AGENTS.md); o que identifica é o id. O painel da
  #   seção controla: nome, nome no menu, mostrar no cabeçalho/rodapé, texto acima, link de
  #   rolagem, faixa inferior e visibilidade (e a seção oculta some da prévia da publicação).
  #   Os textos legados do Açaí ("Deslize para escolher") eram impossíveis de apagar; os
  #   textos do pedido ("Monte seu pedido", etapas, mensagem vazia) agora são editáveis no canvas.
  # origem: 25f54d0 feat(editor): refina canvas, camadas e busca contextual

  @e2e @frontend @CT-EDT-029
  Cenário: Os textos de apoio de uma seção são editáveis e podem ser removidos
    Quando a pessoa renomeia a seção, dá um nome curto no menu e desmarca "Mostrar no cabeçalho"
    Então o link do menu muda para "Sobre QA" e some, volta ao marcar de novo
    E o texto acima, o link de rolagem e a faixa inferior aparecem na seção
    E ocultar a seção a tira da prévia da publicação
    Dado a abertura do modelo Açaí
    Então o link "Deslize para escolher" e o sobretítulo somem ao esvaziar o campo
    E o aviso do cardápio, o título do pedido, a etapa 2, a mensagem vazia e o rodapé são editáveis

  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: selecionar tudo, copiar, colar, mover e desfazer em lote
  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: seleção por Shift, Ctrl+A e deslocamento do grupo por setas e arraste
  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: selecionar por retângulo, agrupar e desagrupar sem alterar o layout
  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: alinhamento em lote usa as caixas do canvas e desfaz em uma operação
  # por quê: operações em vários elementos têm de ser atômicas: copiar+colar duplica os 3, mover
  #   para outra seção leva os 3 e cada Desfazer reverte um passo; Shift e Ctrl+A selecionam;
  #   setas e arraste deslocam o grupo (--dx 10px, depois 40px; desfazer volta a 10px);
  #   retângulo seleciona, agrupar faz clique num selecionar todos e desagrupar solta;
  #   "Alinhar ao topo" usa as caixas reais (diferença de y vai a no máximo 2 px) e desfaz de uma vez.
  # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @e2e @frontend @CT-EDT-030
  Cenário: Operações em lote sobre vários elementos e o Desfazer
    Dado uma seção com 3 elementos e outra seção vazia
    Quando a pessoa seleciona tudo, copia, cola e move a seleção para a segunda seção
    Então existem 6 elementos, 3 selecionados e 4 deles estão na segunda seção
    E dois "Desfazer" levam de volta a 3 elementos
    Quando a pessoa seleciona dois elementos com Shift e alinha ao topo
    Então os dois ficam com o mesmo "y" (±2 px) e um Desfazer restaura a posição original
    E colar texto de outro aplicativo cria um elemento de texto

  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: rodapé aceita edição direta, e a colagem de imagem cria elemento
  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: clique na área do rodapé abre suas opções de aparência
  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: barra de seleção não cobre o cabeçalho e aviso inicial desaparece ao digitar
  # por quê: cabeçalho e rodapé são partes do site, não do painel: escrever neles direto no
  #   canvas, clicar no rodapé abre "Conteúdo global do site", e uma imagem colada vira elemento.
  #   Num site em branco, a barra de seleção não cobre o cabeçalho e o aviso inicial some ao
  #   digitar o nome.
  # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @e2e @frontend @CT-EDT-031
  Cenário: Cabeçalho e rodapé se editam no próprio canvas
    Quando a pessoa escreve nos dois textos do rodapé e abre a prévia da publicação
    Então os textos aparecem sem campos editáveis
    Quando a pessoa clica na área do rodapé
    Então o painel "Conteúdo global do site" abre em "Editar rodapé" e "Aparência do rodapé" leva à aba Aparência
    E colar uma imagem cria um elemento de imagem com opções de redimensionar
    E num site em branco o aviso inicial desaparece ao digitar "Meu projeto"

  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: camadas permitem bloquear e desbloquear um elemento sem alterar sua apresentação
  # por quê: bloquear um elemento nas Camadas impede edição acidental (sem contenteditable, sem
  #   alça de mover) sem mudar como ele aparece; desbloquear devolve a edição.
  #   O teste também cobre miniaturas, recolher ramo e "Buscar camada".
  # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @e2e @frontend @CT-EDT-032
  Cenário: Bloquear e desbloquear um elemento pelas camadas
    Quando a pessoa clica em "Bloquear Título A"
    Então o elemento tem data-bloqueado-edicao e nenhum campo editável
    E clicar nele mostra "Elemento bloqueado · desbloqueie em Camadas" sem alça de mover
    Quando clica em "Desbloquear Título A"
    Então volta a editar e aceita "Título desbloqueado"

  # prova: tests/steps/e2e/frontend/plataforma/editor/editor-leve.spec.ts :: painel leve em tema ${tema}: grupos sem moldura, abas em texto e sem rolagem horizontal (escuro e claro)
  # prova: tests/steps/e2e/frontend/plataforma/editor/editor-leve.spec.ts :: no celular o painel leve cabe na tela
  # por quê: refinamento do sistema de design (6b7659f): painel mais leve, grupos recolhíveis
  #   sem borda com seta no fim da linha, abas em texto e botão Publicar até 38 px. O teste mede
  #   estilos computados (raio 14 px do diálogo, borda 0, setas ▸/▾, largura 32 px do botão
  #   fechar). Também confere por GET /auth/me que a conta criada pela API é a que abriu o editor.
  # origem: 6b7659f feat(design): sistema de design único, barra da conta enxuta e editor/Comercial mais leves

  Cenário: O painel leve do editor mantém o visual aprovado nos dois temas
    Dado uma conta nova criada pela API, o tema "escuro" ou "claro" e o modelo "Cardápio"
    Quando a pessoa abre "Configurações no site" e alterna um grupo
    Então o diálogo tem raio 14 px, cabeçalho "sticky" e botão de fechar com 32 px
    E o resumo do grupo não tem borda e a seta troca de ▸ para ▾ quando abre
    E o botão Publicar tem no máximo 38 px de altura e não há rolagem horizontal, também no celular

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - canvas-sem-faixa.spec.ts x canvas-integral.spec.ts (primeiro teste): os dois afirmam
#     padding-bottom 0 do editor e que o canvas chega ao fim da janela. Manter canvas-sem-faixa
#     (mede a folga real entre quadro e área nos 3 modos) e tirar do canvas-integral só o que for
#     duplicado. O restante de canvas-integral (biblioteca, trilho, texto) é outro comportamento.
#   - layout-editor.spec.ts "casca do editor sem sobreposição" x site-builder.spec.ts "sem
#     sobreposição: abas e elemento selecionado": ambos medem barra da conta x painel x rodapé em
#     1440/1024/390. Manter o de site-builder (mais pares e mede a barra contextual) e deixar no
#     layout-editor só o que é exclusivo (flutuar sobre a prévia, altura da prévia no celular).
#   - busca-global.spec.ts (partículas) x canvas-integral.spec.ts (busca por partículas): mesmo
#     caminho de busca por camada. Manter o de busca-global.
#   - canvas-integral.spec.ts "rodape fixo e rolagem integral" x layout-editor "casca do editor":
#     o rodapé do painel é medido nos dois, em alturas diferentes. Aceitável, pois as alturas
#     baixas só existem no primeiro.
# b) TESTES FRACOS OU ALEATÓRIOS
#   - layout-editor.spec.ts "observacao visual": só tem console.log e a asserção estranha de que a
#     cor do botão ativo é igual à de um botão inativo (não afirma que há destaque do ativo). O
#     resto (toque, não cobrir) é válido.
#   - editor-leve.spec.ts: grande parte é valor de CSS (14px, 32px, 38px, setas); as capturas de
#     tela são salvas mas não comparadas. Exige a região "Modelos prontos" e o botão "Cardápio".
#   - Vários testes salvam screenshot só como evidência (busca-global, canvas-sem-faixa,
#     canvas-integral): não são asserção.
#   - Medições de geometria dependem do CSS preguiçoso e das fontes; AGENTS.md exige gate de
#     mecanismo. canvas-sem-faixa.spec.ts NÃO tem esse gate (mede logo após o editor ficar
#     visível), então pode ficar intermitente como as correções de 68592a2 e 3eb0b97 evitaram.
# c) LACUNAS
#   - Nenhum teste prova arrastar elemento entre páginas pelo canvas ou o desfazer depois de
#     recarregar (histórico só em memória).
#   - Atalhos de teclado (Delete, Ctrl+C/V isolados) só são exercitados indiretamente.
#   - Acessibilidade além do contraste dos modos compactos: ordem de foco do painel inteiro.

