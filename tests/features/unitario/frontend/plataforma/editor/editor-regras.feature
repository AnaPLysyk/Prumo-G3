# language: pt
@documentacao @unitario @frontend @edt @FEAT-EDT-11
Funcionalidade: Regras do editor de sites (testes unitários)
  # Identificador: FEAT-EDT-11
  # Módulo: plataforma/editor
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: que o site não perca conteúdo, não misture dados entre sites e não gaste cota de IA por engano
  # Cenários: 50 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento editor-regras.feature por tipo de teste e camada
  Como pessoa que monta o próprio site no editor
  Quero que as regras do editor (selecionar, alinhar, buscar, reaproveitar, gerar com IA) sejam exatas
  Para que o site não perca conteúdo, não misture dados entre sites e não gaste cota de IA por engano

  # O que este módulo faz
  #   O editor mexe num documento (site > páginas > seções > componentes, com filhos).
  #   Estes testes provam as regras puras desse documento e as poucas regras de servidor
  #   ligadas ao editor (limite de aninhamento ao salvar e geração por IA com cota).
  #   Nenhum abre navegador. O que depende de tela fica nos specs de tests/e2e/frontend/plataforma/editor/.
  # Onde está o código:
  #   frontend/plataforma/editor/ferramentas/, biblioteca/, paineis/, ia/
  #   frontend/sites-gerados/documento-do-site/ (modelo-site, colecoes, componentes-vinculados)
  #   frontend/compartilhado/prototipo/armazenamento-do-projeto.js
  #   backend/plataforma/editor/ (contrato, serviço e controlador da geração por IA)
  #   backend/compartilhado/banco/repositorio-plataforma.ts (reserva de cota)
  # Observação de pasta: os dois testes de servidor ficam em tests/unitario/integracao/plataforma/editor/
  #   (não existe tests/unitario/backend/plataforma/editor/).

  # ---------------------------------------------------------------------------
  # 1. SELEÇÃO, MOVIMENTO E ALINHAMENTO
  # ---------------------------------------------------------------------------

  Regra: Selecionar vários elementos nunca duplica nem perde filhos

    # prova: tests/steps/unitario/frontend/plataforma/editor/selecao-em-lote.test.mjs :: seleção de pai e filho não duplica descendente
    # por quê: se a pessoa seleciona um cartão e o texto dentro dele, a ação (copiar, mover) não pode tratar o texto duas vezes.
    # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @unitario @frontend @CT-EDT-083 @CT-EDT-084
    Cenário: Pai e filho selecionados contam como um só
      Dado uma seção com o cartão "pai" (que tem o filho "filho") e o texto "b"
      Quando seleciono "pai", "filho" e "b"
      Então a seleção efetiva é só "pai" e "b"

    # prova: tests/steps/unitario/frontend/plataforma/editor/selecao-em-lote.test.mjs :: colar recria ids de toda a árvore e preserva o original
    # por quê: ids repetidos quebram seleção, camadas e salvamento. A cópia precisa de ids novos até nos netos.
    # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @unitario @frontend @CT-EDT-085
    Cenário: Colar cria ids novos em toda a árvore
      Dado "pai" (com filho) e "b" copiados
      Quando colo na seção "z"
      Então a seção "z" ganha 3 elementos, o filho da cópia tem id diferente de "filho"
      E a página original não muda
      E os 2 ids devolvidos são distintos

    # prova: tests/steps/unitario/frontend/plataforma/editor/selecao-em-lote.test.mjs :: mover lote mantém ordem e não perde filhos nem outros elementos
    # por quê: mover vários itens é a operação que mais pode "comer" elementos silenciosamente.
    # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @unitario @frontend @CT-EDT-086
    Cenário: Mover em lote preserva ordem e filhos
      Dado "b", "pai" e "filho" selecionados
      Quando movo o lote para a posição 1 da seção "z"
      Então a seção de origem fica vazia e "z" fica com d, pai, b nessa ordem
      E o filho continua dentro de "pai"
      E a página original continua com 2 elementos na primeira seção

    # prova: tests/steps/unitario/frontend/plataforma/editor/selecao-em-lote.test.mjs :: destino inválido não altera a página
    # por quê: colar ou mover para uma seção que não existe (apagada em outra aba, por exemplo) não pode corromper nada.
    # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @unitario @frontend @CT-EDT-087
    Cenário: Destino inexistente não faz nada
      Quando movo "b" para uma seção que não existe
      Então recebo a mesma página, sem alteração
      E colar numa seção inexistente devolve nulo

    # prova: tests/steps/unitario/frontend/plataforma/editor/selecao-em-lote.test.mjs :: deslocamento em lote preserva distância e limita o grupo como unidade
    # por quê: setas e arraste do grupo não podem fazer um item bater na borda e os outros seguirem, desfazendo o desenho.
    # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @unitario @frontend @CT-EDT-088
    Cenário: O grupo anda como uma unidade e para na borda
      Dado um elemento já a 790 px do eixo X e outro a 0 px
      Quando desloco o lote em 25 px no X e 10 px no Y
      Então o primeiro para em 800 px e o segundo só chega a 10 px (a distância entre eles se mantém)
      E o estilo do filho não é recriado e o original não muda

    # prova: tests/steps/unitario/frontend/plataforma/editor/selecao-em-lote.test.mjs :: grupo persistente é expandido na seleção sem alterar a árvore
    # por quê: "agrupar" é só uma marca. Clicar num item do grupo seleciona todos, mas a estrutura da página não pode mudar.
    # origem: b3189d6 feat(editor): edita rodape e imagens com selecao retangular e grupos

  @unitario @frontend @CT-EDT-089
    Cenário: Grupo é marca, não estrutura
      Dado "b" e "d" agrupados
      Quando seleciono só "b"
      Então a seleção expande para "b" e "d"
      E as seções continuam com os mesmos elementos
      Mas ao desagrupar, "b" volta a ser selecionado sozinho
      E uma cópia colada não herda o grupo

    # prova: tests/steps/unitario/frontend/plataforma/editor/selecao-em-lote.test.mjs :: retângulo seleciona interseção real e não apenas bordas
    # por quê: o retângulo de seleção só pode pegar quem ele realmente cruza. Encostar na borda não conta.
    # origem: b3189d6 feat(editor): edita rodape e imagens com selecao retangular e grupos

  @unitario @frontend @CT-EDT-090
    Cenário: Retângulo cruza ou apenas encosta
      Quando comparo um retângulo com outro que o cobre em parte
      Então cruza
      Mas quando os dois só dividem uma aresta, não cruza

  Regra: Alinhar e distribuir usa as caixas reais dos elementos

    # prova: tests/steps/unitario/frontend/plataforma/editor/alinhamento-de-elementos.test.mjs :: alinhamento pelas seis bordas e centros usa caixas reais
    # por quê: a conta de alinhamento é matemática pura. Um sinal trocado joga o elemento para o lado errado.
    # origem: 85dec14 feat(editor): amplia particulas e adiciona alinhamento em lote

  @unitario @frontend @CT-EDT-091
    Cenário: Seis tipos de alinhamento
      Dado três caixas a, b, c com posições diferentes
      Quando alinho à esquerda, direita, centro horizontal, topo, base e centro vertical
      Então os deslocamentos (dx ou dy) de cada caixa são exatamente os esperados em cada caso

    # prova: tests/steps/unitario/frontend/plataforma/editor/alinhamento-de-elementos.test.mjs :: distribui intervalos iguais e não sobrepõe caixas quando não há espaço
    # por quê: distribuir com só 2 itens ou sem folga não pode sobrepor elementos.
    # origem: 85dec14 feat(editor): amplia particulas e adiciona alinhamento em lote

  @unitario @frontend @CT-EDT-092
    Cenário: Distribuição horizontal
      Quando distribuo três caixas em X
      Então o do meio recebe dx 10 e as pontas ficam paradas
      Mas com duas caixas, ou com caixas empilhadas sem espaço, nada é movido

    # prova: tests/steps/unitario/frontend/plataforma/editor/alinhamento-de-elementos.test.mjs :: atualiza o documento em lote com escala e preserva conteúdo, rejeita seção diferente
    # por quê: o alinhamento é medido em pixels da tela, mas gravado no documento. A escala do quadro precisa ser desfeita, e itens de seções diferentes não podem ser alinhados.
    # origem: 85dec14 feat(editor): amplia particulas e adiciona alinhamento em lote

  @unitario @frontend @CT-EDT-093
    Cenário: Gravar o alinhamento no documento
      Dado a, b e c na mesma seção e escala 2
      Quando alinho à esquerda
      Então os deslocamentos gravados são 0, -20 e -50 (dividido pela escala)
      E os títulos não mudam e o objeto original não é mexido
      Mas se os itens estão em seções diferentes o resultado é nulo

    # prova: tests/steps/unitario/frontend/plataforma/editor/guias-inteligentes.test.mjs :: encaixa bordas e centros na referência mais próxima
    # por quê: ao arrastar, a caixa "gruda" nas bordas e centros de outras. O erro seria grudar no ponto errado.
    # origem: d5282a6 feat(editor): guias inteligentes e enquadramento de fotografias

  @unitario @frontend @CT-EDT-094
    Cenário: Arraste gruda na referência próxima
      Dado uma caixa de 40x30 e uma referência em 100,100
      Quando arrasto para perto da borda e depois para perto do centro
      Então o deslocamento é corrigido para o encaixe e as linhas guia x=100 e y=100 aparecem

    # prova: tests/steps/unitario/frontend/plataforma/editor/guias-inteligentes.test.mjs :: mantém deslocamento livre fora da tolerância
    # por quê: longe da referência, o arrasto precisa ser livre, sem "puxão" invisível.
    # origem: d5282a6 feat(editor): guias inteligentes e enquadramento de fotografias

  @unitario @frontend @CT-EDT-095
    Cenário: Longe da referência não gruda
      Quando arrasto 15,11 px, longe de qualquer borda
      Então o deslocamento é mantido e não há guia

  Regra: A barra de ferramentas cabe dentro da prévia

    # prova: tests/steps/unitario/frontend/plataforma/editor/posicao-da-barra.test.mjs :: barra respeita a largura da prévia e a conta acima da seleção
    # por quê: a barra flutuante não pode ficar fora da moldura do celular nem cobrir outra barra (cabeçalho) acima do elemento.
    # origem: 098f979 feat(editor): organiza camadas e posiciona barra contextual

  @unitario @frontend @CT-EDT-096
    Cenário: Barra com largura limitada pela moldura
      Dado uma moldura de 390x320 e uma barra de 480 de largura
      Quando posiciono a barra para um elemento perto do topo
      Então a largura máxima fica em 374 e a barra sai abaixo da barra que já estava acima

    # prova: tests/steps/unitario/frontend/plataforma/editor/posicao-da-barra.test.mjs :: elemento fora da prévia não exibe barra
    # por quê: elemento rolado para fora não deve deixar uma barra "solta" na tela.
    # origem: 098f979 feat(editor): organiza camadas e posiciona barra contextual

  @unitario @frontend @CT-EDT-097
    Cenário: Elemento fora da prévia
      Quando o elemento está abaixo da moldura
      Então não há posição (nulo)

    # prova: tests/steps/unitario/frontend/plataforma/editor/posicao-da-barra.test.mjs :: quando não há margem vertical, tenta posicionar ao lado do elemento
    # por quê: elemento que ocupa a altura toda não deixa espaço acima nem abaixo.
    # origem: 098f979 feat(editor): organiza camadas e posiciona barra contextual

  @unitario @frontend @CT-EDT-098
    Cenário: Sem margem vertical, barra vai para o lado
      Dado um elemento de 490 de altura numa moldura de 500
      Quando posiciono uma barra de 180 de largura
      Então ela fica totalmente à esquerda ou à direita do elemento, sem cobri-lo

  Regra: O quadro de visualização ocupa a área de trabalho

    # prova: tests/steps/unitario/frontend/plataforma/editor/escala-do-quadro.test.mjs :: aparelho curto preenche a altura da área em vez de deixar faixa vazia embaixo
    # por quê: a faixa vazia embaixo do site foi um defeito visual real; a escala não pode ter teto 1.
    # origem: b2b42fa fix(editor): canvas ocupa a area inteira, sem faixa vazia embaixo

  @unitario @frontend @CT-EDT-099
    Cenário: Aparelho curto escala acima de 1
      Dado uma área de 1000x900 e um celular de 390x844
      Quando calculo a escala
      Então ela passa de 1, sobra no máximo 1 px na vertical e a largura cabe

    # prova: tests/steps/unitario/frontend/plataforma/editor/escala-do-quadro.test.mjs :: aparelho maior que a área continua reduzindo e nunca estoura nenhum eixo
    # por quê: com todos os perfis reais do emulador, o quadro nunca pode passar da área (cortaria o site).
    # origem: b2b42fa fix(editor): canvas ocupa a area inteira, sem faixa vazia embaixo

  @unitario @frontend @CT-EDT-100
    Cenário: Nenhum perfil estoura a área
      Dado todos os perfis de computador, tablet e celular e três tamanhos de área
      Quando calculo a escala de cada um
      Então a caixa cabe na área (com 1 px de tolerância) e a escala fica entre 0,05 e o cabimento máximo

    # prova: tests/steps/unitario/frontend/plataforma/editor/escala-do-quadro.test.mjs :: um dos dois eixos fica preenchido por inteiro
    # por quê: complementa o anterior: não basta caber, tem que encostar em pelo menos uma borda.
    # origem: b2b42fa fix(editor): canvas ocupa a area inteira, sem faixa vazia embaixo

  @unitario @frontend @CT-EDT-101
    Cenário: Quadro encosta em uma borda
      Dado todos os perfis e uma área de 1000x900
      Quando calculo a folga
      Então a menor folga entre largura e altura é no máximo 2 px

    # prova: tests/steps/unitario/frontend/plataforma/editor/escala-do-quadro.test.mjs :: sem área medida o quadro mantém o tamanho real do aparelho
    # por quê: antes do layout ser medido a área vale 0; dividir por zero daria escala inválida.
    # origem: b2b42fa fix(editor): canvas ocupa a area inteira, sem faixa vazia embaixo

  @unitario @frontend @CT-EDT-102
    Cenário: Medida zerada devolve escala 1
      Quando a largura da área, a altura da área ou a largura do aparelho é 0
      Então a escala é 1

  Regra: Elementos bloqueados não podem ser alterados por engano

    # prova: tests/steps/unitario/frontend/plataforma/editor/bloqueio-de-camadas.test.mjs :: bloqueio de pai é herdado e impede edição, remoção e mudança de seção
    # por quê: se a pessoa bloqueia um cartão, nenhum filho pode ser editado nem o cartão apagado ou levado para outra seção, nem por atalho ou IA.
    # origem: 6ba17a5 fix(editor): libera canvas e adiciona camadas com bloqueio

  @unitario @frontend @CT-EDT-103
    Cenário: Bloqueio do pai vale para os filhos
      Dado um cartão bloqueado com um filho e um elemento livre
      Quando comparo a versão antiga com uma em que o filho foi renomeado, outra em que o pai mudou de seção e outra em que o pai sumiu
      Então o filho conta como bloqueado e as três alterações são rejeitadas

    # prova: tests/steps/unitario/frontend/plataforma/editor/bloqueio-de-camadas.test.mjs :: elementos livres podem mudar, desbloqueio só é aceito pela ação explícita
    # por quê: o bloqueio não deve engessar o resto, mas só a ação "desbloquear" pode tirar a trava.
    # origem: 6ba17a5 fix(editor): libera canvas e adiciona camadas com bloqueio

    Cenário: Livres mudam, trava só sai pela ação explícita
      Quando altero o título de um elemento livre
      Então a mudança é aceita
      Mas desligar o bloqueio do pai é rejeitado
      E é aceito quando a ação informa explicitamente o id desbloqueado

  # ---------------------------------------------------------------------------
  # 2. BUSCA
  # ---------------------------------------------------------------------------

  Regra: A busca encontra o que a pessoa quer, em qualquer página

    # prova: tests/steps/unitario/frontend/plataforma/editor/busca-do-editor.test.mjs :: busca sem acentos e com termos independentes
    # por quê: quem digita "cartao" ou "zap" espera achar "Cartão" e "WhatsApp". É o filtro da lista de componentes.
    # origem: 25f54d0 feat(editor): refina canvas, camadas e busca contextual

  @unitario @frontend @CT-EDT-104 @CT-EDT-105
    Cenário: Texto sem acento, apelidos e termos soltos
      Quando busco "cartao" em "Cartão", "BENTO grade" em "Grade" (apelido), "zap" no apelido do WhatsApp
      Então todos casam
      E "imagem inexistente" não casa com Imagem
      E uma busca em branco casa com tudo

    # prova: tests/steps/unitario/frontend/plataforma/editor/busca-global.test.mjs :: procura em todas as páginas e devolve a página onde o alvo está
    # por quê: a busca global existe porque o item procurado quase nunca está na página aberta.
    # origem: f13ac92 feat(editor): busca global percorre todo o site

  @unitario @frontend @CT-EDT-106
    Cenário: Acha produto de outra página
      Dado um site de 3 páginas (Início, Cardápio, Contato)
      Quando busco "calabresa"
      Então o resultado aponta a página p2, a seção s2 e o produto pr1
      E o detalhe diz o nome da seção

    # prova: tests/steps/unitario/frontend/plataforma/editor/busca-global.test.mjs :: acha a página pelo nome e a seção pelo título
    # por quê: página e seção são alvos próprios. Seção não pode virar elemento.
    # origem: f13ac92 feat(editor): busca global percorre todo o site

  @unitario @frontend @CT-EDT-107
    Cenário: Página e seção como alvos
      Quando busco "contato" e "pizzas"
      Então "contato" leva à página p3 e "pizzas" à seção s2 sem componente

    # prova: tests/steps/unitario/frontend/plataforma/editor/busca-global.test.mjs :: responde por sinônimo e por nome do tipo, não só pelo texto digitado
    # por quê: o WhatsApp sem título só é achado por "zap" ou pelo nome do tipo.
    # origem: f13ac92 feat(editor): busca global percorre todo o site

  @unitario @frontend @CT-EDT-108
    Cenário: Sinônimo e nome do tipo
      Quando busco "zap" e "cardápio"
      Então acho o botão de WhatsApp da página 2 e o elemento do tipo cardápio

    # prova: tests/steps/unitario/frontend/plataforma/editor/busca-global.test.mjs :: mergulha nos elementos aninhados
    # por quê: textos dentro de cartões precisam de endereço próprio para o editor selecionar.
    # origem: f13ac92 feat(editor): busca global percorre todo o site

  @unitario @frontend @CT-EDT-109
    Cenário: Texto dentro de um cartão
      Quando busco "domingo"
      Então acho o texto filho, na seção s1, com id próprio

    # prova: tests/steps/unitario/frontend/plataforma/editor/busca-global.test.mjs :: camadas entram na busca com destino de painel
    # por quê: "degradê" e "partículas" são painéis de aparência, não elementos. O destino precisa dizer qual painel abrir.
    # origem: aa23bc8 feat(editor): edita itens internos e valida republicacao de produtos

  @unitario @frontend @CT-EDT-110
    Cenário: Camadas de fundo e partículas
      Quando busco "degradê" e "partículas"
      Então "Fundo do site" abre a camada fundo sem trocar de página
      E as partículas da seção s2 abrem a camada particulas e levam a página dela

    # prova: tests/steps/unitario/frontend/plataforma/editor/busca-global.test.mjs :: ordena do melhor para o pior e não devolve nada para consulta curta
    # por quê: uma letra gera ruído. A ordem por força decrescente é o que faz o melhor resultado aparecer primeiro.
    # origem: f13ac92 feat(editor): busca global percorre todo o site

    Cenário: Consulta curta e ordem dos resultados
      Quando busco vazio e "b"
      Então não há resultados
      E "on" acha "Onde estamos" com a força em ordem decrescente

  # ---------------------------------------------------------------------------
  # 3. BIBLIOTECA, REAPROVEITAMENTO E COMPONENTES VINCULADOS
  # ---------------------------------------------------------------------------

  Regra: Inserir da biblioteca gera ids únicos e é tudo-ou-nada

    # prova: tests/steps/unitario/frontend/plataforma/editor/insercao-da-biblioteca.test.mjs :: insere várias unidades da mesma categoria e gera ids únicos em toda a árvore
    # por quê: a biblioteca insere N cópias de uma receita. Ids repetidos corromperiam seleção e salvamento.
    # origem: ec1ec31 feat(editor): inventario e biblioteca ampliada com insercao multipla

  @unitario @frontend @CT-EDT-111 @CT-EDT-112
    Cenário: Várias unidades, ids distintos
      Dado uma página com 1 texto
      Quando insiro 3 cartões (com título dentro) e 2 botões
      Então foram inseridas 5 unidades, a seção tem 9 elementos com 9 ids distintos
      E a página original continua com 1 elemento

    # prova: tests/steps/unitario/frontend/plataforma/editor/insercao-da-biblioteca.test.mjs :: insere múltiplas seções novas e preserva o documento original
    # por quê: seções também são receitas e precisam de id próprio.
    # origem: ec1ec31 feat(editor): inventario e biblioteca ampliada com insercao multipla

  @unitario @frontend @CT-EDT-113
    Cenário: Várias seções novas
      Quando insiro 2 vezes a primeira seção do catálogo
      Então a página fica com 3 seções, com ids diferentes

    # prova: tests/steps/unitario/frontend/plataforma/editor/insercao-da-biblioteca.test.mjs :: rejeita lote excessivo sem inserir parcialmente
    # por quê: 101 ou -1 unidades devem falhar inteiros, sem deixar metade inserida.
    # origem: ec1ec31 feat(editor): inventario e biblioteca ampliada com insercao multipla

  @unitario @frontend @CT-EDT-114
    Cenário: Quantidade inválida
      Quando peço 101 ou -1 unidades
      Então recebo erro e a página não muda

    # prova: tests/steps/unitario/frontend/plataforma/editor/insercao-da-biblioteca.test.mjs :: variações adicionais têm chaves únicas e não contêm mídias ou contatos de clientes
    # por quê: o catálogo é público para todas as contas. Não pode vazar foto nem telefone de cliente real, nem ter chave repetida.
    # origem: ec1ec31 feat(editor): inventario e biblioteca ampliada com insercao multipla

  @unitario @frontend @CT-EDT-115
    Cenário: Catálogo limpo
      Quando leio variantes, blocos e aparências adicionais
      Então as chaves são únicas, há no mínimo 40 variantes, 10 blocos e 15 aparências
      E toda variante tem mídia vazia

    # prova: tests/steps/unitario/frontend/plataforma/editor/insercao-da-biblioteca.test.mjs :: inventário referencia todas as ocorrências de componentes e preserva os ids internos do cardápio
    # por quê: o inventário de modelos (docs/gerados/inventario-modelos-editor.json) é a prova de que nada nos modelos ficou fora das receitas.
    # origem: cb9f73b feat(editor): reutiliza composicoes e aparencia completa entre projetos

  @unitario @frontend @CT-EDT-116
    Cenário: Inventário bate com as receitas
      Dado o inventário JSON e o arquivo de receitas dos modelos
      Quando percorro todas as seções e elementos do inventário
      Então as contagens batem, não há tipos ausentes e cada item aponta uma receita existente do mesmo tipo
      E a receita de cardápio tem id de categoria e o mantém depois de inserida

    # prova: tests/steps/unitario/frontend/plataforma/editor/insercao-da-biblioteca.test.mjs :: inventário de projetos próprios distingue origens e componentes aninhados
    # por quê: ao reaproveitar de outros sites da conta, itens iguais de sites diferentes não podem colidir.
    # origem: cb9f73b feat(editor): reutiliza composicoes e aparencia completa entre projetos

  @unitario @frontend @CT-EDT-117
    Cenário: Mesmo conteúdo em dois projetos
      Dado dois projetos com o mesmo site
      Quando inventario as fontes
      Então saem 6 itens com 6 chaves únicas
      E o filtro por projeto "b" e tipo "titulo" devolve 1

    # prova: tests/steps/unitario/frontend/plataforma/editor/insercao-da-biblioteca.test.mjs :: reutilização de seções antigas preserva configurações efetivas e links entre cópias
    # por quê: seção de um modelo antigo (açaí, G3) deve ao ser reutilizada manter aparência, coleções resolvidas e links internos.
    # origem: cb9f73b feat(editor): reutiliza composicoes e aparencia completa entre projetos

  @unitario @frontend @CT-EDT-118
    Cenário: Remontar seções antigas
      Dado um site de origem com abertura de loja, lista ligada a coleção e marca animada
      Quando insiro as três seções numa página nova
      Então os ids mudam, a apresentação e o sobretítulo são preservados
      E o link da abertura aponta para a seção seguinte nova
      E a lista traz o item atualizado da coleção e sem vínculo
      E a marca mantém a ruptura na rolagem
      E o site de origem não é alterado

    # prova: tests/steps/unitario/frontend/plataforma/editor/miniaturas-editor.test.mjs :: cada tipo do catálogo possui uma miniatura renderizável, sem ações reais
    # por quê: toda opção da biblioteca precisa de prévia, e a prévia não pode ser um botão ou iframe vivo dentro do painel.
    # origem: 8ddb56a feat(editor): vitrines visuais de produtos e itens internos

  @unitario @frontend @CT-EDT-119
    Cenário: Uma miniatura inerte por tipo
      Dado o catálogo de componentes
      Quando renderizo a miniatura de cada tipo
      Então o catálogo cobre exatamente os tipos do modelo, sem repetição
      E cada miniatura é aria-hidden e não contém button, input, iframe, script ou canvas

    # prova: tests/steps/unitario/frontend/plataforma/editor/miniaturas-editor.test.mjs :: prévia de produto exibe foto e preço reais, sem executar conteúdo externo
    # por quê: a foto do produto vem do usuário. Endereços javascript:, protocolo relativo, API interna e data: não podem virar img.
    # origem: 8ddb56a feat(editor): vitrines visuais de produtos e itens internos

  @unitario @frontend @CT-EDT-120
    Cenário: Foto de produto só de origem segura
      Quando renderizo um produto com nome, preço e /assets/copo.webp
      Então aparecem nome, preço e src local
      Mas com javascript:, //externo, /api/v1/... ou data:image/svg nenhuma imagem é renderizada

  Regra: Componentes vinculados e coleções propagam só o que devem

    # prova: tests/steps/unitario/frontend/plataforma/editor/componentes-vinculados.test.mjs :: cópia vinculada em outra página propaga conteúdo e acabamento, mas não posição
    # por quê: o recurso "mesmo cabeçalho em várias páginas" depende de editar um e atualizar o outro, sem desfazer o layout de cada página.
    # origem: ad897e4 feat(editor): adiciona componentes reutilizaveis vinculados

  @unitario @frontend @CT-EDT-121
    Cenário: Editar a cópia atualiza a origem
      Dado um título na página 1 e uma cópia vinculada na página 2
      Quando altero título, cor e largura na cópia
      Então título e cor chegam à origem, a largura da origem continua 60 e a da cópia 90
      E ambos têm o mesmo vínculo e ids diferentes
      E o site anterior não foi mutado e o contador de vínculos é 2

    # prova: tests/steps/unitario/frontend/plataforma/editor/componentes-vinculados.test.mjs :: desvincular ou duplicar normalmente preserva independência
    # por quê: duplicar ou desvincular não pode deixar um fio escondido.
    # origem: ad897e4 feat(editor): adiciona componentes reutilizaveis vinculados

  @unitario @frontend @CT-EDT-122
    Cenário: Desvincular e duplicar
      Quando duplico um item vinculado
      Então a cópia nasce sem vínculo
      E depois de desvincular, mudar a origem não altera a outra
      E criar cópia vinculada numa página que não existe devolve nada

    # prova: tests/steps/unitario/frontend/plataforma/editor/componentes-vinculados.test.mjs :: alteração simultânea conflitante não sobrescreve arbitrariamente
    # por quê: se o mesmo passo muda os dois lados, a sincronização não pode apagar um deles.
    # origem: ad897e4 feat(editor): adiciona componentes reutilizaveis vinculados

  @unitario @frontend @CT-EDT-123
    Cenário: Mudança nos dois lados
      Quando origem vira "A" e cópia vira "B" no mesmo passo
      Então cada uma mantém o seu valor

    # prova: tests/steps/unitario/frontend/plataforma/editor/colecoes-e-recursos.test.mjs :: coleção sincroniza fonte e edições de componentes sem alterar estilo
    # por quê: lista e grade ligadas à mesma coleção "Produtos" devem mostrar os mesmos dados. Editar numa atualiza a fonte e a outra, sem apagar o estilo da outra.
    # origem: db46ed0 feat(editor): biblioteca externa e colecoes dinamicas por site

  @unitario @frontend @CT-EDT-124
    Cenário: Coleção alimenta duas visualizações
      Dado uma lista e uma grade ligadas à coleção "dados"
      Quando edito os itens da lista
      Então a coleção e a grade recebem os itens, o raio da borda da grade continua 12 e o original não muda

    # prova: tests/steps/unitario/frontend/plataforma/editor/colecoes-e-recursos.test.mjs :: edição central tem precedência e excluir coleção mantém dados
    # por quê: apagar a coleção não pode apagar o conteúdo dos componentes (perda de dados).
    # origem: db46ed0 feat(editor): biblioteca externa e colecoes dinamicas por site

  @unitario @frontend @CT-EDT-125
    Cenário: Fonte manda e excluir mantém dados
      Quando altero a coleção central e depois a excluo
      Então os componentes recebem os dados novos e, sem a coleção, ficam com os itens e sem o vínculo
      E o texto de linhas é limpo de linhas em branco

    # prova: tests/steps/unitario/frontend/plataforma/editor/colecoes-e-recursos.test.mjs :: biblioteca rejeita licença não suportada, host inseguro e respostas incompletas
    # por quê: imagens do Wikimedia Commons só entram com licença livre (CC0) e de host oficial. O host "upload.wikimedia.org.evil.example" é a pegadinha.
    # origem: db46ed0 feat(editor): biblioteca externa e colecoes dinamicas por site

  @unitario @backend @CT-EDT-126
    Cenário: Filtro de licença e host
      Dado quatro resultados: CC0 válido, CC BY-SA, host falso e item vazio
      Quando converto a resposta
      Então só 1 recurso passa e resposta vazia dá lista vazia

    # prova: tests/steps/unitario/frontend/plataforma/editor/colecoes-e-recursos.test.mjs :: download não aceita endereço fora do provedor
    # por quê: o baixar não pode virar proxy para qualquer URL.
    # origem: db46ed0 feat(editor): biblioteca externa e colecoes dinamicas por site

  @unitario @frontend @CT-EDT-127
    Cenário: Reserva atômica
      Quando 20 reservas simultâneas pedem limite 3 por conta e 5 global
      Então só 3 passam e o global registra 3
      E uma reserva que estouraria o global falha sem registrar a chave "outra"

  Regra: Preferências do assistente e carregamento do editor

    # prova: tests/steps/unitario/frontend/plataforma/editor/armazenamento-do-projeto.test.mjs :: assistentes de projetos diferentes não herdam nem apagam configurações
    # por quê: duas sites da mesma pessoa não podem compartilhar a configuração do assistente de IA do editor (o protótipo grava em localStorage global).
    # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @unitario @frontend @CT-EDT-128
    Cenário: Armazenamento isolado por site
      Dado dois projetos e um valor antigo global
      Quando cada projeto grava e remove a mesma chave
      Então um não enxerga nem apaga o do outro, o valor global fica intacto e reabrir o projeto devolve o que foi gravado

    # prova: tests/steps/unitario/frontend/plataforma/editor/armazenamento-do-projeto.test.mjs :: o visitante não lê o cache privado do editor e tema geral é preservado
    # por quê: no modo público o visitante não vê o cache privado do assistente, mas o tema escuro continua.
    # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @unitario @frontend @CT-EDT-129
    Cenário: Visitante não lê cache do editor
      Quando abro o mesmo projeto no modo público
      Então a chave do assistente vem vazia e "prumo-tema" é lido normalmente

    # prova: tests/steps/unitario/frontend/plataforma/editor/editor-sob-demanda.test.mjs :: entradas públicas carregam o editor só sob demanda
    # por quê: o editor pesa quase 1 MB. Se alguém voltar a importá-lo direto, login, exemplos e sites publicados ficam lentos.
    # origem: d1168b1 perf: editor sob demanda — login, exemplos e sites publicados não baixam mais o chunk do editor

  @unitario @frontend @CT-EDT-130
    Cenário: Editor só carrega quando necessário
      Dado App.tsx e site-generico.tsx
      Quando leio o código-fonte
      Então não há import estático do editor, há lazy com import dinâmico e há Suspense

    # prova: tests/steps/unitario/frontend/plataforma/editor/editor-sob-demanda.test.mjs :: modelos completos com imagens embutidas não são carregados pelo painel de Conteúdo
    # por quê: modelos com imagens embutidas são enormes; o painel de Conteúdo não pode importá-los.
    # origem: edb8c72 perf(editor): carrega modelos completos somente sob demanda

  @unitario @frontend @CT-EDT-131
    Cenário: Painel de Conteúdo não importa modelos pesados
      Quando leio PainelDeConteudo.tsx
      Então não aparece "modelo-mvp-acai" nem "modelo-g3-institucional"

  Regra: Compartilhar o site gera link seguro

    # prova: tests/steps/unitario/frontend/plataforma/editor/compartilhar-site.test.mjs :: cardapio copia titulo clicavel e fallback com URL
    # por quê: ao compartilhar, o título vira link clicável (HTML) com uma versão em texto para apps que não aceitam HTML.
    # origem: c732e35 feat(compartilhamento): copia nome do site como link clicavel

  @unitario @frontend @CT-EDT-132
    Cenário: Link do cardápio
      Quando preparo o compartilhamento de "MVP Açaí" tipo cardápio
      Então o HTML é um link com "Cardápio digital" e o texto traz título e URL em duas linhas

    # prova: tests/steps/unitario/frontend/plataforma/editor/compartilhar-site.test.mjs :: titulo e endereco nao injetam HTML
    # por quê: título digitado pela pessoa pode conter HTML; o endereço pode conter "/". Nada disso pode virar marcação ativa.
    # origem: 32b8c79 feat(publicacao): links publicos curtos sem prefixo p

    Cenário: Título malicioso
      Quando o título é "<img src=x> & "loja"" e o endereço é "a/b"
      Então o HTML sai escapado e o endereço codificado (a%2Fb)

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - Nenhuma redundância confirmada para "Editar a cópia atualiza a origem" (componentes-vinculados):
  #     nenhum e2e atual exercita vínculos, então o unitário é a única prova.
  #   - tests/e2e/.../selecao-em-lote.spec.ts (alinhamento em lote, bloqueio de camadas, seleção por retângulo)
  #     repete a ideia de alinhamento-de-elementos, bloqueio-de-camadas e selecao-em-lote unitários.
  #     Manter os dois: o unitário prova os números, o e2e prova que a tela chama a função. Não ampliar o e2e com contas.
  #   - tests/e2e/.../busca-global.spec.ts repete busca-global.test.mjs na parte do resultado (sinônimo, página, camada).
  #     O e2e deve ficar só com "troca de página e rola até o item"; o resto já está provado no unitário.
  #   - tests/e2e/.../canvas-sem-faixa.spec.ts e escala-do-quadro.test.mjs miram o mesmo defeito (faixa vazia).
  #     Manter os dois: um prova a conta, o outro o pixel real.
  #   - Dentro do mesmo arquivo, "Nenhum perfil estoura a área" e "Quadro encosta em uma borda" usam a
  #     mesma conta; poderiam ser um teste só (baixa prioridade).
  #   - elementos-aninhados "Quatro níveis" e "Filhos em elemento que não aceita" já são prova do contrato; não repetir no e2e.
  #
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - editor-sob-demanda.test.mjs lê o texto do código com expressões regulares. Quebra se renomearem
  #     a variável (carregarEditor) sem mudar o comportamento. O que importa (tamanho do pacote) só é medido no navegador.
  #   - insercao-da-biblioteca "inventário referencia...": depende de docs/gerados/inventario-modelos-editor.json, que é gerado.
  #     Se ficar velho, o teste falha por causa do arquivo e não do código.
  #   - miniaturas-editor: só confere "tem aria-hidden"; não prova que a miniatura se parece com o componente real.
  #   - posicao-da-barra: asserções por desigualdade (top>=58, top>=155) sem dizer quais são os limites reais.
  #     Faltaria afirmar a posição exata esperada.
  #   - selecao-em-lote "deslocamento em lote": uma única linha com 6 asserções; difícil de ler e de achar qual falhou.
  #   - geracao-ia "Fluxo completo de cota": um teste com ~25 asserções em sequência. Se falhar no meio, as seguintes
  #     não rodam. Mereceria ser dividido (cota, falha do provedor, mês novo, plano vencido).
  #   - geracao-ia usa provedor e relógio simulados: prova a regra, não a integração real com a OpenAI.
  #   - busca-do-editor: só 1 teste curto com 5 asserções; não cobre acento no termo digitado (só no alvo).
  #
  # c) LACUNAS
  #   - Não há unitário para a regra de salvamento do rascunho no editor (revisão esperada, conflito entre abas): fica só no e2e.
  #   - Não há unitário para desfazer/refazer, apesar de ser prometido nos e2e de "selecionar, copiar, colar, mover e desfazer".
  #   - Não há teste unitário do alinhamento "distribuir-y" (só distribuir-x).
  #   - Falta teste da regra de plano que decide quais recursos do editor cada conta pode usar
  #     (só existe o e2e recursos-do-editor-para-todas-as-contas.spec.ts).
  #   - Pastas de teste backend/plataforma/editor não existem: os testes de servidor do editor estão em
  #     tests/unitario/integracao/plataforma/editor/; o nome da pasta não bate com o tipo @backend.
  #   - "elementos-aninhados" mistura funções do frontend com rota do servidor num arquivo só, e a origem do
  #     arquivo é um commit de administração (22ee735), o que atrapalha achar a história pelo nome.

