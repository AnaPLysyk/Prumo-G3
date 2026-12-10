# language: pt
@documentacao @e2e @frontend @edt @FEAT-EDT-02
# Parte 3 de 5 do editor no navegador: a biblioteca de elementos, os componentes e os recursos.

Funcionalidade: A biblioteca do editor oferece todos os elementos e cada um é editável de ponta a ponta
  # Identificador: FEAT-EDT-02
  # Módulo: plataforma/editor
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: montar qualquer site sem pedir ajuda e sem ver conteúdo de outra pessoa
  # Cenários: 13 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento editor-no-navegador-biblioteca.feature por tipo de teste e camada
  Como dona de um site
  Quero encontrar na biblioteca todo tipo de elemento, editar cada campo, importar imagens
  e reaproveitar o que já criei em outros sites meus
  Para montar qualquer site sem pedir ajuda e sem ver conteúdo de outra pessoa

  # O que este módulo faz
  #   Biblioteca de elementos e de modelos (Inserção rápida, Biblioteca ampliada, biblioteca de
  #   estilos), edição de campos e itens internos, importação de imagens, coleções dinâmicas,
  #   recursos externos, cena 3D, marca animada, movimento contínuo e gamificação.
  # Onde está o código: frontend/plataforma/editor/biblioteca/, paineis/ e componentes-do-site/<nome>/;
  #   o que aparece no site fica em frontend/sites-gerados/componentes/<nome>/.

  # História: a biblioteca visual e a galeria ampliada vieram em 29bc71f (04/12); a reutilização
  # entre projetos em cb9f73b (05/12); as coleções e recursos externos em db46ed0 (04/12);
  # a auditoria por tipo de elemento em 2e4e34f (04/12). Em 09/12 (b8966e8) os sites completos
  # prontos saíram da aba Conteúdo; "Modelos prontos" hoje só aparece para site em branco e
  # oferece tipos (barbearia + nove tipos), não sites de outras marcas.

  Contexto:
    Dado o editor aberto numa conta de teste

  # prova: tests/steps/e2e/frontend/plataforma/editor/auditoria-componentes.spec.ts :: auditoria de edição: ${tipo} (um teste por tipo de TIPOS_DE_COMPONENTE)
  # por quê: cada tipo de componente tem campos declarativos (camposDoComponente). Para CADA tipo
  #   o teste insere pela busca, abre cada campo no painel, grava um valor e confere que o valor
  #   permanece ao fechar e reabrir; depois muda opacidade, espaçamento e arredondamento,
  #   confere que persistem ao trocar de aba, move para cima, duplica (ids distintos) e exclui.
  #   Para "divisor" confere a cor, opacidade e padding computados também na prévia.
  #   É o teste que evita um tipo novo nascer sem poder ser editado.
  # origem: 2e4e34f feat(editor): conclui refinamentos de cursor, movimento e auditoria visual

  @e2e @frontend @CT-EDT-005 @CT-EDT-006
  Cenário: Todo tipo de elemento pode ser inserido, editado, movido, duplicado e excluído
    Dado um site com uma âncora e API mockada
    Quando a pessoa insere o tipo pela busca (WhatsApp pede o número no diálogo)
    Então o elemento aparece uma vez no canvas e a camada correspondente fica selecionada
    E cada campo do catálogo aceita um valor e o mantém ao reabrir
    E opacidade 72, espaço interno 16 e arredondamento 12 permanecem depois de trocar de aba
    E mover, duplicar e excluir pelas configurações do site funcionam e as cópias têm ids diferentes

  # prova: tests/steps/e2e/frontend/plataforma/editor/auditoria-componentes.spec.ts :: publicacao individual: ${tipo} (um teste por tipo)
  # por quê: editar não basta; o que foi editado tem que sobreviver à publicação. Para cada tipo
  #   cria conta real pela API, grava no rascunho TODOS os campos do tipo com valores diferentes
  #   do padrão, mais estilo (cor de borda, opacidade, espaçamento, raio, animação, efeito),
  #   publica, tira o site da galeria e compara o JSON público com toMatchObject.
  # origem: 2e4e34f feat(editor): conclui refinamentos de cursor, movimento e auditoria visual

  @e2e @frontend @CT-EDT-007
  Cenário: Todo tipo de elemento sobrevive à publicação com todos os campos
    Dado uma conta nova pela API e um site descartável com um único componente do tipo
    Quando o rascunho é salvo e publicado e o site sai de "Em exemplos"
    Então GET /api/v1/sites/<endereço> devolve o componente com id, tipo, campos e estilo iguais ao enviado
    # É pulado quando BASE_URL aponta para ambiente remoto (só roda em servidor local descartável).

  # prova: tests/steps/e2e/frontend/plataforma/editor/recursos-do-editor-para-todas-as-contas.spec.ts :: todo tipo de elemento existente está na biblioteca de elementos
  # prova: tests/steps/e2e/frontend/plataforma/editor/recursos-do-editor-para-todas-as-contas.spec.ts :: uma conta nova encontra, no editor, os recursos usados no G3: elementos, fragmentos, fundos e importação
  # por quê: os recursos que montaram o site G3 da Ana não podem ser privilégio da administradora:
  #   toda conta nova precisa encontrá-los. Primeiro uma conferência pura (cada tipo existe numa
  #   categoria da biblioteca), depois o navegador: Título, Texto, Lista, Marca animada, Imagem,
  #   Vídeo, Produto, o modelo avançado "Bento editorial" (4 cards, span 3), os grupos de
  #   Aparência do site e da seção, e a ausência do botão "G3 Institucional".
  # origem: 196c585 test(editor): garante que toda conta nova tem os recursos do G3 no Conteúdo e na Aparência

  @e2e @frontend @CT-EDT-008
  Cenário: Uma conta nova tem os mesmos recursos que montaram o site G3
    Dado um site em branco de uma conta comum
    Então todo item de TIPOS_DE_COMPONENTE está em alguma categoria da biblioteca
    E não existe o botão "G3 Institucional" (sites completos de outras marcas não são oferecidos)
    Quando a pessoa percorre as categorias Básicos, Mídia e Comercial
    Então encontra Título, Texto, Lista, Marca animada, Imagem, Vídeo e Produto
    E "Bento editorial" insere 4 cards com o primeiro ocupando "span 3"
    E a aparência do site tem Cores, Fundo, Tipografia, Layout, Partículas e fragmentos e Movimento
    E a aparência da seção tem Fundo da seção, Layout da seção e Partículas e fragmentos

  # prova: tests/steps/e2e/frontend/plataforma/editor/biblioteca-entre-projetos.spec.ts :: reutilização entre sites da própria conta preserva origem e rejeita conta externa
  # por quê: a conta pode reaproveitar seções e a aparência completa de OUTRO site seu. O teste
  #   exige: outra conta não lê o rascunho (401/403/404), a biblioteca lista "2 projetos
  #   carregados", insere só o elemento escolhido no destino, salva, aplica "aparência completa"
  #   preservando conteúdo e, no fim, o site de origem continua com a mesma revisão e o mesmo documento.
  # origem: 9f82dc0 test(editor): valida isolamento e reutilizacao entre projetos

  @e2e @frontend @CT-EDT-009
  Cenário: Reaproveitar elementos e aparência de outro site da mesma conta
    Dado uma conta com dois sites (origem com fundo de imagem e destino com outro conteúdo)
    E uma segunda conta que tenta ler o rascunho da origem
    Então a segunda conta recebe 401, 403 ou 404
    Quando a dona busca "nos meus sites salvos" na biblioteca ampliada e insere "Título exclusivo da origem"
    Então o título aparece no destino e, depois de "Salvar rascunho", está no rascunho do servidor
    Quando aplica "aparência completa" do projeto de origem
    Então a aparência do destino fica igual à da origem, o nome do destino não muda
    E a origem permanece idêntica e com a mesma revisão

  # prova: tests/steps/e2e/frontend/plataforma/editor/biblioteca-entre-projetos.spec.ts :: remontagem de seções pela biblioteca: ${modelo} (portfolio, cardapio, institucional)
  # por quê: prova forte de que um site pode ser reconstruído pela interface a partir de outro:
  #   o destino nasce vazio, as seções, a identidade, o cabeçalho, o rodapé e o WhatsApp são
  #   copiados pela biblioteca e pelo painel, a aparência completa é aplicada, e então o documento
  #   gravado deve ser igual ao original, campo a campo (ids novos, links remapeados #s1 -> #novo-id).
  #   Depois publica e compara os estilos computados do site de origem com os do remontado em
  #   4 larguras.
  # origem: cb9f73b feat(editor): reutiliza composicoes e aparencia completa entre projetos

  @e2e @frontend @CT-EDT-010
  Cenário: Um site remontado pela interface é igual ao original em estrutura e em estilos
    Dado uma conta com o site de origem publicado a partir de um modelo e um destino vazio
    Quando a pessoa insere as seções, copia identidade e rodapé, aplica a aparência completa, salva e publica
    Então as seções copiadas têm os mesmos títulos e componentes, com ids novos e links remapeados
    E o site de origem continua com a mesma revisão
    E o site de origem e o remontado têm estilos e tamanhos idênticos em 1440, 1280, 768 e 390 px

  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: biblioteca ampliada acumula unidades e categorias em uma inserção
  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: biblioteca de aparência aplica estilos sem substituir componentes
  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: biblioteca de aparência local restringe as opções ao tipo selecionado
  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: galeria visual mostra prévias antes dos filtros e insere uma variação diretamente
  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: galeria ampliada permite comparar prévias maiores, inserir e retornar ao editor
  # por quê: a biblioteca é o atalho principal do editor. Prova que a seleção acumula itens de
  #   várias categorias e quantidades (2 botões arredondados + 1 com contorno + 1 foto = 4 inserções),
  #   que um único Desfazer desfaz a inserção, que aplicar estilo ou paleta não troca componentes
  #   ("O conteúdo foi preservado"), que o estilo local mostra só opções do tipo selecionado
  #   (sem "Foto panorâmica" para um título), que a galeria mostra prévias antes dos filtros, que
  #   ampliar a galeria deixa a prévia maior e que Esc devolve o foco ao botão.
  # origem: 29bc71f feat(editor): biblioteca visual de componentes e galeria ampliada

  @e2e @frontend @CT-EDT-011
  Cenário: Biblioteca ampliada e de estilos inserem e aplicam sem trocar o conteúdo
    Quando a pessoa seleciona "Botão arredondado" (2x), "Botão com contorno" e "Foto panorâmica" e insere na seção
    Então o canvas ganha 3 botões e 1 imagem e um "Desfazer" volta aos 3 elementos originais
    Quando aplica a paleta "Grafite e petróleo" e o acabamento "Cartões de vidro"
    Então a mensagem diz "O conteúdo foi preservado" e os 3 elementos continuam
    E com um título selecionado só aparecem estilos de título
    E ampliar a galeria aumenta a altura da prévia, Esc fecha e devolve o foco, e em 390 px não há rolagem horizontal

  # prova: tests/steps/e2e/frontend/plataforma/editor/itens-internos-editor.spec.ts :: itens de lista e galeria: seleção individual, duplicação, ordem e prévia
  # prova: tests/steps/e2e/frontend/plataforma/editor/itens-internos-editor.spec.ts :: carrossel identificado no conteúdo: editar título, adicionar e selecionar imagens
  # por quê: itens dentro de lista, galeria e carrossel precisam ser selecionados um a um no
  #   canvas, duplicados, reordenados ("Subir item") e ter prévia limpa (sem marcações de
  #   edição). Garante que clicar numa foto abre o item certo e que o carrossel ganha a nova imagem.
  # origem: aa23bc8 feat(editor): edita itens internos e valida republicacao de produtos

  @e2e @frontend @CT-EDT-012
  Cenário: Itens internos de lista, galeria e carrossel se editam individualmente
    Dado uma lista com 2 itens, uma galeria com 2 fotos e um carrossel com 2 imagens
    Quando a pessoa clica no segundo item, duplica, edita a cópia e a sobe
    Então a ordem na lista muda e a galeria aceita duplicar e mover fotos
    E o carrossel mostra 3 imagens depois de "Incluir imagem"
    E a prévia da publicação tem 3 itens e nenhum atributo de edição

  # prova: tests/steps/e2e/frontend/plataforma/editor/itens-internos-editor.spec.ts :: conteúdo contextual das seções e elementos do modelo ${modelo} (portfolio, cardapio, institucional; opcionalmente 3 sites reais)
  # por quê: auditoria de navegação: para cada seção, elemento e filho de um modelo, o painel
  #   "Conteúdo" precisa abrir o item certo (data-conteudo-cid e data-tipo-conteudo) e voltar ao
  #   pai. Detecta elemento que não abre editor ou que abre o editor de outro tipo.
  #   Com E2E_AUDITORIA_PUBLICA=1 baixa 3 sites reais do ambiente de homologação (rede externa).
  # origem: aa23bc8 feat(editor): edita itens internos e valida republicacao de produtos

  @e2e @frontend @CT-EDT-013
  Cenário: O painel de conteúdo abre o elemento certo para tudo que existe nos modelos
    Dado um modelo carregado no rascunho
    Quando a pessoa percorre páginas, seções, elementos e filhos
    Então o painel mostra o mesmo id e o mesmo tipo do item clicado e "Voltar ao elemento pai" funciona
    # Pulado quando BASE_URL aponta para ambiente remoto.

  # prova: tests/steps/e2e/frontend/plataforma/editor/importacao-de-imagens.spec.ts :: ícone e logotipo são reduzidos ao tamanho de cada uso
  # prova: tests/steps/e2e/frontend/plataforma/editor/importacao-de-imagens.spec.ts :: na galeria, uma imagem inválida não derruba as boas e a pessoa vê o que ficou de fora
  # por quê: uma imagem de 1500x1500 enviada como ícone não pode ir inteira para o documento
  #   (peso e limite do servidor). Cada uso reduz ao tamanho que precisa (logotipo até 800 px,
  #   ícone até 192 px). Em um lote da galeria, um arquivo inválido não pode derrubar os bons e
  #   a pessoa precisa ver o aviso "1 de 3 ... ruim.txt ... Use uma imagem PNG, JPG, WebP ou GIF".
  # origem: 19882be feat(editor): importação de imagens mais profissional e troca de sites sem perder a aba

  @e2e @frontend @CT-EDT-014
  Cenário: Imagens importadas são reduzidas e o lote com arquivo ruim é aproveitado
    Dado um PNG sólido de 1500x1500 criado no próprio teste e uma conta nova
    Quando a pessoa o envia como logotipo e como ícone da aba
    Então o logotipo tem no máximo 800 px e o ícone no máximo 192 px
    Quando envia a.png, ruim.txt e b.png para a galeria
    Então a galeria mostra 2 miniaturas e o alerta cita 1 de 3 e "ruim.txt"
    # A conta é criada por POST e relida por GET /auth/me e /me/sites (o POST sozinho não prova nada).

  # prova: tests/steps/e2e/frontend/plataforma/editor/colecoes-e-recursos.spec.ts :: coleção alimenta duas visualizações e atualiza ambas
  # prova: tests/steps/e2e/frontend/plataforma/editor/colecoes-e-recursos.spec.ts :: pesquisa externa filtra licença e importa imagem incorporada
  # por quê: uma coleção dinâmica é um dado só que alimenta grade e lista; alterar o dado muda as
  #   duas e o documento salvo guarda a coleção e 2 componentes com colecaoId. A pesquisa externa
  #   (Wikimedia, simulada) só mostra licença permitida (CC0) e oculta a restrita, e a importação
  #   embute a imagem (data:image/...) para não depender de servidor de terceiros.
  # origem: db46ed0 feat(editor): biblioteca externa e colecoes dinamicas por site

  @e2e @frontend @CT-EDT-015
  Cenário: Coleções dinâmicas e recursos externos
    Dado o painel "Coleções dinâmicas" e o servidor de rascunho capturando o PUT
    Quando a pessoa cria "Produtos QA" com "Produto Alfa" e "Produto Beta" e insere uma grade e uma lista
    Então "Produto Alfa" aparece 2 vezes no canvas
    Quando troca os registros por "Produto Gama"
    Então as duas visualizações mostram "Produto Gama" e nenhuma mostra "Produto Alfa"
    E o rascunho salvo tem a coleção com ["Produto Gama"] e 2 componentes ligados a ela
    Dado uma busca externa que devolve uma imagem CC0 e outra restrita
    Então só a CC0 aparece e importar embute a imagem no site

  # prova: tests/steps/e2e/frontend/plataforma/editor/colecoes-e-recursos.spec.ts :: gamificação com pergunta pontua somente após resposta correta
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: gamificação: inserir, editar e experimentar jornada sem pontuar duas vezes
  # por quê: o componente "Missões e conquistas" calcula XP. Prova que um desafio só pontua uma
  #   vez (botão desabilitado depois de concluir), que 3 missões somam 500 XP e desbloqueiam a
  #   conquista, que "Reiniciar jornada" zera, que uma pergunta errada dá "Ainda não" e 0 XP e a
  #   correta dá 100 XP, e que sair da prévia volta ao modo de edição com o título editado.
  # origem: db46ed0 feat(editor): biblioteca externa e colecoes dinamicas por site (colecoes); 25f54d0 (canvas-integral)

  @e2e @frontend @CT-EDT-016
  Cenário: Gamificação pontua uma única vez e só pela resposta correta
    Quando a pessoa insere "Missões e conquistas" e adiciona um desafio com pergunta
    E abre a prévia da publicação
    Então a alternativa errada mostra "Ainda não. Tente novamente." e 0 XP
    E a correta mostra "Resposta correta!", 100 XP e retira o botão de responder
    E concluir as 3 missões mostra 500 XP e "Conquista desbloqueada!"
    E "Reiniciar jornada" volta a 0 XP

  # prova: tests/steps/e2e/frontend/plataforma/editor/colecoes-e-recursos.spec.ts :: estúdio 3D permite escolher forma e persistir configuração na prévia
  # prova: tests/steps/e2e/frontend/plataforma/editor/colecoes-e-recursos.spec.ts :: cena 3D publicada preserva todas as propriedades e isola o rascunho
  # prova: tests/steps/e2e/frontend/plataforma/editor/colecoes-e-recursos.spec.ts :: WebGL renderiza as sete miniaturas e a cena interativa; perda do contexto usa alternativa
  # por quê: a cena 3D é o recurso mais pesado. O estúdio escolhe forma, material, câmera,
  #   movimento e até 3 objetos, sem rolagem horizontal em 1440/1024/390; o salvo carrega todas as
  #   propriedades; "Restaurar cena 3D" volta ao padrão; publicar e depois editar o rascunho NÃO
  #   altera o que o visitante vê até republicar; as sete miniaturas são geradas por WebGL
  #   (imagens diferentes) e, se o contexto WebGL é perdido, aparece a alternativa estática.
  #   Com E2E_GPU_3D=1 exige GPU física (não SwiftShader).
  # origem: 6f12279 fix(editor): padroniza grades e valida renderizacao WebGL

  @e2e @frontend @CT-EDT-017
  Cenário: Cena 3D: configurar, publicar sem vazar rascunho e cair para a alternativa sem WebGL
    Quando a pessoa insere "Cena 3D" e escolhe a forma "Anel"
    Então a árvore de camadas abre Geometria, Material, Iluminação e câmera e Movimento, um de cada vez
    E o rascunho salvo contém forma anel, cor #704080, 3 objetos, metal 70 e interativo falso
    Dado uma cena publicada com forma "anel"
    Quando o rascunho passa a "esfera" sem publicar
    Então o visitante continua vendo "anel" e, depois de republicar, vê "esfera"
    Dado um navegador com WebGL por software
    Então as 7 miniaturas são imagens PNG diferentes e, ao perder o contexto, aparece a alternativa sem canvas

  # prova: tests/steps/e2e/frontend/plataforma/editor/colecoes-e-recursos.spec.ts :: marca animada legada respeita controles e permite reutilizar malha personalizada
  # prova: tests/steps/e2e/frontend/plataforma/editor/colecoes-e-recursos.spec.ts :: cascata genérica aceita sobreposição criada pelo usuário sem foto de modelo
  # prova: tests/steps/e2e/frontend/plataforma/editor/canvas-integral.spec.ts :: duas mídias contínuas possuem renderização e seleção independentes
  # por quê: a "marca animada" do G3 e o "movimento contínuo" (cascata de mídia) eram atrelados a
  #   fotos do modelo da Ana. O teste prova que uma conta qualquer controla "Sequência de
  #   formação", "Rompe ao rolar", força e raio, exporta e importa malha (rejeita malha inválida
  #   sem perder a anterior), que "Sem efeito" mostra só a imagem, e que a cascata aceita origem,
  #   mão e textura criadas pela pessoa.
  # origem: db46ed0 feat(editor): biblioteca externa e colecoes dinamicas por site

  Cenário: Marca animada e movimento contínuo funcionam com mídia da própria pessoa
    Dado uma marca animada com malha de 2 triângulos e uma seção com id "g3-abertura"
    Quando a pessoa liga a sequência de formação e a ruptura automática e desliga os botões
    Então o rascunho salvo guarda abertura, ruptura, rupturaNaRolagem falso e controlesFora falso
    E importar uma malha mostra "2 triângulos personalizados" e uma malha inválida mostra "Malha inválida"
    E "Sem efeito" desliga o canvas e deixa a imagem com opacidade 1
    Dado um "Movimento contínuo" do tipo cascata
    Então origem, mão e textura escritas pela pessoa são gravadas no rascunho

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - colecoes-e-recursos.spec.ts "gamificação com pergunta" x canvas-integral.spec.ts
#     "gamificação: inserir, editar e experimentar": os dois inserem "Missões e conquistas" e
#     passam pela prévia, mas conferem regras diferentes (pergunta x jornada). Não são redundantes;
#     apenas repetem a preparação.
#   - recursos-do-editor-para-todas-as-contas.spec.ts (primeiro teste) e auditoria-componentes.spec.ts:
#     ambos garantem que todo tipo está disponível. O primeiro confere categoria, o segundo
#     insere pela busca; manter o segundo e transformar o primeiro em unidade de frontend.
#   - biblioteca-entre-projetos.spec.ts (1º) x (remontagem): o 1º cobre isolamento e um elemento;
#     o 2º já passa por inserir seções e aplicar aparência. O trecho "aparência completa" é
#     repetido; manter o 1º só para isolamento + um elemento.
#   - itens-internos "conteúdo contextual" x auditoria-componentes: ambos percorrem editores de
#     conteúdo. Um navega pelos modelos, outro cria cada tipo; boa complementaridade.
# b) TESTES FRACOS OU ALEATÓRIOS
#   - recursos-do-editor-para-todas-as-contas.spec.ts "todo tipo ... está na biblioteca" não usa
#     navegador: é teste unitário na pasta e2e.
#   - itens-internos-editor.spec.ts "conteúdo contextual": só afirma atributos data-* de
#     navegação, não que o campo salva. O modelo "portfolio/cardapio/institucional" é carregado de
#     arquivos do próprio frontend (sem prova de que são os mesmos do produto).
#   - colecoes-e-recursos.spec.ts WebGL: depende de GPU ou SwiftShader e do tempo do contexto
#     (25 s); a comparação de duas capturas de tela (imagemAntes != imagemDepois) pode mudar por
#     motivo alheio ao teclado.
#   - estúdio 3D (mesmo arquivo): dezenas de passos num único teste; a falha não aponta onde.
#   - Vários testes salvam capturas de tela em test-results/evidencias sem comparar.
# c) LACUNAS
#   - Não há teste de navegador para excluir ou renomear um site, nem para "Em exemplos".
#   - Importação: só PNG; nada para GIF animado, WebP, imagem acima do limite de bytes ou vídeo.
#   - Biblioteca: busca não cobre acentos ("degrade" x "degradê") nem termos em inglês.
#   - Não há teste de que um tipo desconhecido (documento antigo) abre sem quebrar o editor.

