# language: pt
@documentacao @e2e @frontend @edt @FEAT-EDT-04
# Parte 4 de 5 do editor no navegador: o criador de sites (site-builder.spec.ts).

Funcionalidade: O criador de sites monta qualquer tipo de negócio sem herdar dados de outro
  # Identificador: FEAT-EDT-04
  # Módulo: plataforma/editor
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: ter um site meu, diferente do de outras pessoas, sem sobras do portfólio profissional da Ana
  # Cenários: 13 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento editor-no-navegador-site-builder.feature por tipo de teste e camada
  Como dona de um negócio (açaí, loja, serviço, produto, instituição)
  Quero escolher tipo e segmento, editar o texto direto na prévia e mudar o visual pelo painel
  Para ter um site meu, diferente do de outras pessoas, sem sobras do portfólio profissional da Ana

  # O que este módulo faz
  #   O arquivo site-builder.spec.ts nasceu com o criador genérico (8de35a1, 02/12/2026) e é o
  #   maior do editor (1252 linhas, 24 testes, um deles repetido em 3 larguras). Os nomes "CT01...CT12" vêm de uma lista de casos
  #   de teste da época (CT = caso de teste). Todos usam a API MOCKADA: o teste captura o PUT do
  #   rascunho em memória e lê o que seria gravado; nada vai a um servidor real. Por isso
  #   provam a interface e o conteúdo enviado, não a persistência.
  # Onde está o código: frontend/plataforma/editor/ (paineis/PainelDeConteudo.tsx, PainelDeAparencia),
  #   frontend/sites-gerados/renderizador/ e frontend/sites-gerados/documento-do-site/.

  Contexto:
    Dado um site em branco chamado "Site de teste" servido por mock de GET e PUT de /api/v1/me/sites/rascunho
    E um token de sessão falso

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: biblioteca visual monta seções dos três estilos e permite editar o conteúdo pelo painel
  # por quê: a biblioteca de "Modelos" (Abertura/Perfil profissional, Comercial/Vitrine de
  #   produtos, Abertura/Abertura de loja) insere seções com um estilo de apresentação
  #   identificável (data-apresentacao) e o painel edita o título delas.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-033 @CT-EDT-034
  Cenário: Seções de três estilos são inseridas pela biblioteca e editadas pelo painel
    Quando a pessoa insere "Perfil profissional", "Vitrine de produtos" e "Abertura de loja"
    Então cada uma aparece uma vez com o estilo "abertura-de-portfolio", "vitrine-de-paineis" e "abertura-de-loja"
    E o título de cada seção é alterado pelo painel e aparece no site
    E "Seção para estilizar" aceita o acabamento "Vitrine de painéis"

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: CT01/CT04: Produto não herda campos profissionais e site em branco não inicia com seções
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: CT02: site institucional não renderiza repositórios ou conteúdo profissional herdado
  # por quê: o produto nasceu como portfólio da Ana (cargo, empresa, GitHub, "Prumo QA"). Um site
  #   novo de outra pessoa NÃO pode mostrar nada disso. Prova que em branco não tem seções,
  #   "Produto" mostra "Benefícios" e nenhum campo "Cargo/Profissão/Senioridade" nem "Prumo QA" e
  #   "GitHub", e que institucional mostra "Quem somos" sem "Testing Company". Ctrl+Z e
  #   Ctrl+Shift+Z desfazem e refazem a troca de tipo.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-035
  Cenário: Tipos "produto" e "institucional" não herdam dados profissionais
    Quando a pessoa troca o tipo para "produto"
    Então o canvas tem data-tipo-site "produto", "Benefícios" e nenhum "Prumo QA", "GitHub" ou campos "Cargo"
    E Ctrl+Z volta ao tipo "branco" e Ctrl+Shift+Z volta a "produto"
    Quando a pessoa troca o tipo para "institucional"
    Então aparece "Quem somos" e não aparecem "Prumo QA", "Prumo QA Lab", "Testing Company" nem GitHub

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: CT03: cardápio de açaí usa a paleta do segmento e permite produtos, preços, tamanhos e pedidos sem dados herdados
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: CT07: trocar segmento confirma e preserva a estrutura, aplicando a nova sugestão visual
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: segmento personalizado é aceito e salvo
  # por quê: o tipo "cardápio" tem paletas por segmento (açaí: botão #512476 e destaque #8b44b6;
  #   pizzaria: #9c2f25). Trocar de segmento pede confirmação (cancelar mantém), preserva a
  #   estrutura e aplica o novo visual. "Segmento personalizado" (Floricultura) é aceito e salvo.
  #   Também cria produto (preço, foto, itens), catálogo e confere o JSON do PUT.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-036
  Cenário: Segmento do cardápio define a paleta e a troca pede confirmação
    Quando a pessoa escolhe o tipo "cardapio" (segmento padrão "acai")
    Então os estilos do canvas contêm "--site-button: #512476" e "--site-accent: #8b44b6" e o fundo é "degrade-radial"
    E um produto "Açaí 500 ml" a "R$ 22,00" com itens "Banana", "Granola" e "Leite em pó" vai no PUT
    Quando a pessoa tenta mudar para "pizzaria" e cancela o aviso
    Então o segmento continua "acai"
    Quando aceita o aviso
    Então vira "pizzaria", a seção "Combinações populares" continua e o botão fica #9c2f25
    E o tipo "loja" com segmento "Floricultura" é gravado como "Floricultura"

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: biblioteca de componentes renderiza tabelas e formulário de contato configurável
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: formatos de catálogo: o mesmo dado vira grade, lista, destaque e carrossel
  # por quê: componentes configuráveis: tabela com linhas "A | B", formulário com e-mail que
  #   recebe e campos (Nome, E-mail, Mensagem) e catálogo que muda de formato sem mudar os dados
  #   (grade, lista horizontal, destaque editorial, carrossel). O formulário também é conferido no
  #   site público (input type=email).
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-037
  Cenário: Tabela, formulário e catálogo em vários formatos
    Quando a pessoa preenche "Pequeno | R$ 15" e "Grande | R$ 22" numa tabela
    Então a tabela tem 2 linhas e mostra "R$ 22"
    Quando configura um formulário com "mailto:contato@example.test" e campos Nome, E-mail e Mensagem
    Então o canvas tem 1 input de e-mail e 1 textarea e o PUT guarda link e itens
    E o site público tem o formulário com o campo de e-mail
    E um catálogo de 3 produtos assume as classes "lista", "destaque", "carrossel" e "grade"

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: importar imagem de fundo reduz o arquivo e aplica sobreposição em degradê
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: CT05/CT06/CT10/CT12: edita estrutura e aparência, salva e publica o mesmo documento
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: arrastar e soltar reordena seções e páginas aparecem no menu do site
  # por quê: a pessoa edita estrutura (nova seção, lista, duplicar, mover, excluir, nova página)
  #   e aparência (fotografia, posição, enquadramento, sobreposição 35%, degradê) e o que foi
  #   salvo e publicado tem que ser exatamente o que o site público mostra. Inclui o fundo
  #   importado: a imagem é reduzida e salva como data:image/webp|png|jpeg e volta depois de
  #   recarregar; em 390 px as prévias de Tablet e Celular não rolam na horizontal.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-038
  Cenário: Estrutura e aparência editadas são as mesmas do documento publicado
    Quando a pessoa cria a seção "Benefícios extras" com uma lista, duplica, move e exclui a cópia
    E escolhe fundo "Fotografia" com posição "topo", enquadramento "conter", sobreposição 35% e degradê #112233 → #445566
    E publica
    Então o PUT tem publicado verdadeiro, imagemDeFundo, posicaoDoFundo "topo", ajusteDoFundo "conter" e opacidadeSobreposta 0,35
    E o site público tem data-tipo-site "produto", contém "Entrega rápida" e o degradê com as duas cores
    Quando a pessoa importa um PNG como fundo, aplica sobreposição #512476 a 35% e degradê final #2f6b3f
    Então o PUT guarda sobreposição "degrade" e a imagem em base64 e um reload mantém o fundo
    E arrastar a alça de uma seção muda a ordem e uma página nova aparece no menu do site

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: CT08: tipos e segmentos diferentes produzem composições realmente diferentes
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: mesma landing (hero, 3 destaques, catálogo, depoimento, contato) reaproveitada em 6 produtos
  # por quê: "criador genérico" só vale se dois negócios saem diferentes. O primeiro teste calcula
  #   uma assinatura (composição, fonte dos títulos, alinhamento, colunas, fundo, cor) para 5
  #   tipos e exige 5 assinaturas distintas e pelo menos 4 composições. O segundo reaproveita a
  #   MESMA landing para 6 negócios trocando só texto e opções do painel Aparência e exige 6
  #   assinaturas (fonte, cor, fundo, hero, botões ≥ 5 valores diferentes) com a estrutura
  #   (seções e tipos, na mesma ordem) intacta.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-039
  Cenário: Negócios diferentes ficam visualmente diferentes e a estrutura é reaproveitável
    Quando a pessoa percorre portfólio/tecnologia, cardápio/açaí, software/saas, loja/moda e institucional/empresa
    Então as 5 assinaturas visuais são todas diferentes e há pelo menos 4 composições
    Quando escolhe 6 combinações de paleta, fonte, hero, cards, botões e fundo na mesma landing
    Então as 6 assinaturas são distintas e as seções e componentes continuam os mesmos, na mesma ordem

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: barbearia mostra ideias de layout, deixa escolher as seções e só então monta o site
  # por quê: escolher "Barbearia" não monta o site na hora: abre as ideias de layout, cada seção mostra a área do
  #   Desempenho que alimenta, a apresentação é obrigatória e só "Usar este layout" monta as seções marcadas.
  # origem: pedido do primeiro cliente comercial (Gunzel Barber): ideias de layout por tipo de negócio

  @e2e @frontend @CT-EDT-134
  Cenário: Barbearia abre ideias de layout e monta só as seções escolhidas
    Quando a pessoa escolhe "Barbearia" em "Modelos prontos"
    Então nenhuma seção é montada e aparecem 4 ideias de layout com a área do Desempenho de cada seção
    Quando escolhe "Direto ao ponto", desmarca "Localização e contato" e usa o layout
    Então o site tem 3 seções e a região "Modelos prontos" desaparece

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: site do Gunzel Barber ocupa a tela e cada componente pode ser selecionado e removido
  # por quê: o site do primeiro cliente comercial abre no editor, em preto e dourado, com serviços, equipe, agenda e endereço reais.
  # origem: pedido do primeiro cliente comercial (Gunzel Barber): protótipo v36 levado para o editor

  @e2e @frontend @CT-EDT-135
  Cenário: Site do Gunzel Barber abre no editor com os dados reais
    Quando o editor abre o rascunho do Gunzel Barber
    Então a prévia mostra o título, os serviços, a equipe, a agenda e o endereço
    E o cabeçalho se reorganiza dentro do canvas sem sobreposição nem rolagem horizontal

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: modelo pronto, logotipo e WhatsApp: o site já nasce preenchido e o botão leva ao WhatsApp
  # por quê: ao escolher "Cardápio" em "Modelos prontos" o site nasce preenchido e o bloco de
  #   modelos some; com WhatsApp (51) 99999-0000 e um logotipo, o canvas mostra a marca com imagem
  #   e o botão de WhatsApp.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-040
  Cenário: Modelo pronto, logotipo e botão de WhatsApp
    Quando a pessoa escolhe "Cardápio" em "Modelos prontos"
    Então há seções e catálogo e a região "Modelos prontos" desaparece
    Quando informa o WhatsApp e envia um logotipo
    Então a marca mostra uma imagem e o botão ".site-renderer__whatsapp" aparece

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: dinamismo: entrada ao rolar, efeito ao passar, flutuação e paralaxe acontecem de verdade e respeitam reduzir movimento
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: cena sincronizada e progresso de rolagem no site público
  # por quê: animações são promessa visual: a última seção começa com opacidade 0 e transform e
  #   chega a opacidade 1 ao rolar; o botão cresce ao passar o mouse (matrix(1.0x...)); a "foto"
  #   do produto anima com "site-flutuar"; a paralaxe muda --site-paralaxe-y; nada cria rolagem
  #   horizontal. Quem pede "reduzir movimento" vê tudo parado e visível. A cena sincronizada
  #   usa gatilhos "seção" e "rolagem" e a animation-timeline; reduce-motion volta a 1.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design (dinamismo); 6828c60 feat(editor): sincroniza cenas e animacoes por rolagem (cena sincronizada)

  @e2e @frontend @CT-EDT-041
  Cenário: As animações do site acontecem de verdade e respeitam "reduzir movimento"
    Dado um site publicado com entrada "deslizar", efeito "ampliar", flutuação e paralaxe
    Então a última seção começa invisível e deslocada com duração 850 ms e fica visível ao rolar
    E o botão cresce no hover e nenhuma animação cria rolagem horizontal
    Dado um navegador com "reduzir movimento"
    Então todas as seções ficam visíveis, sem classes de animação e sem "site-flutuar"
    Dado uma cena com duas faixas por gatilho de seção e um bloco por progresso de rolagem
    Então as faixas ficam visíveis ao chegar à cena e a opacidade do bloco acompanha a rolagem entre 0,05 e 0,95

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: edição de texto direto na prévia entra no histórico e é salva
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: imagem: clique abre o seletor de arquivo, solta arquivo substitui e a barra remove
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: arrastar pela alça muda a ordem entre seções e entra no desfazer
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: posição livre e tamanho: arrastar, redimensionar, teclado e resultado igual no site publicado
  # por quê: a prévia é interativa: texto editado no canvas entra no histórico (Desfazer/Refazer)
  #   e o HTML colado vira texto puro; clicar numa imagem vazia abre o seletor, soltar arquivo
  #   troca e a barra contextual remove (exemplo = 0 depois de editar); a alça move um elemento
  #   entre seções (com Ctrl+Z/Ctrl+Shift+Z); "Mover livremente" grava deslocamento e largura em
  #   %, funciona com Shift+seta (10 px) e o site publicado repete a posição, mas no celular
  #   a posição livre é ignorada.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-042
  Cenário: Editar direto na prévia: texto, imagem, arrastar e posição livre
    Quando a pessoa escreve "Studio Aurora" na marca e "Corte" numa célula de tabela
    Então o aviso "Alterações não salvas" aparece, Desfazer remove "Corte" e Refazer devolve
    E publicar grava nome "Studio Aurora" e o título e a tabela editados
    Quando solta um arquivo em uma imagem vazia e remove pela barra
    Então a imagem entra e sai e o elemento deixa de ser exemplo ao salvar
    Quando arrasta um botão para outra seção
    Então ele troca de seção e Ctrl+Z o devolve
    Quando usa "Mover livremente" e a alça de largura
    Então o PUT tem posicaoLivre verdadeiro, deslocamentoX diferente de 0 e larguraPercentual menor que 100
    E o site publicado mantém a posição, e em 390 px a posição livre volta ao fluxo normal

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: prévia da publicação usa o renderizador público e não mostra exemplos nem ferramentas de edição
  # por quê: "Ver prévia da publicação" não pode ser uma maquete: usa o renderizador público, sem
  #   textos de exemplo, sem [data-cid] nem barra da conta; e a captura de tela do conteúdo e as
  #   dimensões precisam ser IGUAIS às da página pública gerada com o mesmo documento (comparação
  #   byte a byte do PNG).
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-043
  Cenário: A prévia da publicação é pixel a pixel o site publicado
    Dado um site "produto" com o título da lista editado e os itens de exemplo intactos
    Quando a pessoa abre a prévia da publicação
    Então o renderizador não tem classe de edição, [data-cid] nem [data-exemplo] e a barra da conta está oculta
    E o texto de exemplo "Outro benefício" não aparece
    Quando a pessoa publica e abre /site-generico.html?portfolio=site-teste
    Então as dimensões do conteúdo são iguais e o PNG capturado é idêntico ao da prévia

  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: opções de design: variações de bloco, tipografia, fundo e paletas persistem e aparecem no site publicado
  # prova: tests/steps/e2e/frontend/plataforma/editor/site-builder.spec.ts :: uma seção sobrescreve cards e botões do site e volta a herdar
  # por quê: o painel Aparência oferece variações (hero, cabeçalho, divisores Degrau/Zigue-zague,
  #   rodapé, cards, botões, par de fonte, escala, caixa alta, fundo Aurora/Grade, paletas, "Surpreenda-me").
  #   Cada escolha vira atributo data-* no renderizador, é salva no documento (varianteDoHero,
  #   estiloDosCards...) e o site publicado repete. Uma seção pode sobrescrever Cards e Botões do
  #   site e "Do site" volta a herdar.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design; a8fdfea (divisores Degrau e Zigue-zague)

  Cenário: Variações de design e herança por seção
    Quando a pessoa escolhe hero "Fundo cheio", cabeçalho "Lateral", divisores, rodapé "Colunas", cards "Vidro", botões "Gradiente", par "Luxo", escala "Grande" e fundo "Aurora"
    Então o canvas tem os atributos data-hero, data-cabecalho, data-divisor, data-rodape, data-cards, data-botoes, data-escala e data-fundo correspondentes
    E a fonte dos títulos contém "Didot" e o fundo é "radial-gradient"
    E o documento salvo tem os campos de aparência preenchidos e o site publicado usa o mesmo cabeçalho, fundo e cards
    Quando a pessoa muda os cards de uma seção para "Contornado"
    Então só aquela seção é "contornado" e "Do site" devolve a seção a "borda"

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - CT01/CT04 e CT02 verificam as mesmas ausências ("Prumo QA", "GitHub", agent-stage). Manter
#     um só teste parametrizado por tipo (produto, institucional, cardápio) em vez de repetir o
#     mesmo bloco de `toHaveCount(0)` em três testes (o CT03 também faz).
#   - "prévia da publicação usa o renderizador público" (site-builder) x canvas-sem-faixa
#     "prévia da publicação" x fidelidade-previa-publicacao: três testes comparam prévia e
#     público de maneiras diferentes (pixel, geometria, estilo). Manter fidelidade (comparação
#     estrutural, 4 telas) e o byte-a-byte do site-builder; o canvas-sem-faixa mede só a faixa.
# b) TESTES FRACOS OU ALEATÓRIOS
#   - O arquivo inteiro usa API mockada: o "publicar" confere o JSON que a tela enviou, não que
#     o servidor aceitou. A prova de servidor real está em editor-no-navegador (rascunho-e-publicacao).
#   - "dinamismo" usa matrix(1.0x ...) por regex e esperas por posição estável: sensível a
#     tempo e máquina lenta. O hover depende do movimento do paralaxe.
#   - "CT08" e "mesma landing" calculam assinaturas; o primeiro passa se QUALQUER detalhe
#     diferir (fonte, cor); pode passar mesmo com composições quase iguais. O contador
#     "composicoes >= 4" é o único limite estrutural.
#   - "prévia da publicação ... PNG idêntico": igualdade exata de pixels depende de fontes e do
#     renderizador do navegador; funciona por usar a mesma máquina. Fixar a fonte já foi preciso
#     (document.fonts.ready).
#   - Nomes "CT01..CT12" não explicam o comportamento a quem lê; a numeração tem lacunas (CT09, CT11).
# c) LACUNAS
#   - Nenhum teste de navegador cobre a troca de tipo com conteúdo já editado (perda de dados
#     além da confirmação de segmento).
#   - Fora da sessão do editor: acessibilidade do site gerado (alt de imagens, ordem de títulos).
#   - Contraste da paleta gerada pelo "Surpreenda-me" (pode gerar texto ilegível).

