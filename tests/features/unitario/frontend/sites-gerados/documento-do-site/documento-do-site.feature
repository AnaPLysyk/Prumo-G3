# language: pt
@documentacao @unitario @frontend @doc @FEAT-DOC-01
Funcionalidade: Documento do site (o modelo de dados de qualquer site criado no Prumo)
  # Identificador: FEAT-DOC-01
  # Módulo: sites-gerados/documento-do-site
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: que o mesmo JSON sirva ao editor, à API e ao site publicado sem surpresas
  # Cenários: 14 (identificados como CT-DOC-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento documento-do-site.feature por tipo de teste e camada
  Como dona de um site (e como o editor e o renderizador que leem o documento)
  Quero que o documento do site nasça coerente, aceite edição sem inventar conteúdo e abra sites antigos sem mudá-los
  Para que o mesmo JSON sirva ao editor, à API e ao site publicado sem surpresas

  # O que este módulo faz
  # O "documento do site" é o JSON (tipo, segmento, páginas, seções, componentes e aparência) que o editor edita,
  # a API guarda e o renderizador desenha. Este módulo cuida de: criar sites por tipo/segmento, promover
  # conteúdo de exemplo quando a pessoa edita, migrar o estado legado do protótipo, dinamismo (animações) por
  # segmento, catálogo de design (estilos, fontes, paletas) e acabamento de seções antigas do G3 e do Açaí.
  #
  # Onde está o código: frontend/sites-gerados/documento-do-site/modelo-site.ts e opcoes-de-design.ts
  # Observação: há um único arquivo de teste, com 12 testes, todos unitários e sem navegador.

  Contexto:
    Dado o modelo de site carregado em Node, sem rede, sem API e sem navegador

  @unitario @frontend @CT-DOC-001 @CT-DOC-002
  Cenário: Site em branco nasce sem seção e sem nada do portfólio da Ana
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: site em branco começa sem seção e sem aparência do portfólio da Ana
    # por quê: toda conta nova começa em branco; o documento não pode herdar tipo, seção ou cor do portfólio original.
    # origem: 2456e3c feat(api): documento de site, rascunho separado da versão publicada e migração 004 (o arquivo nasce nesse commit)
    Quando se cria um site sem argumentos
    Então o tipo é "branco", a primeira página não tem seções e o fundo é sólido branco "#ffffff"

  @unitario @frontend @CT-DOC-003
  Cenário: Editar um elemento de exemplo promove só o conteúdo que a pessoa alterou
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: editar um elemento de exemplo promove só o conteúdo alterado
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: editar uma célula de exemplo não publica as outras células fictícias da linha
    # por quê: modelos trazem textos fictícios ("Item de exemplo | R$ 20,00"). Se a pessoa edita só o nome, o preço e a descrição fictícios não podem ir ao site publicado como se fossem dela.
    # origem: b56fca3 fix: align editor preview with published sites (a regra de promoção de exemplo foi acrescentada em commit posterior não localizado)
    Dado um catálogo marcado como exemplo
    Quando a pessoa troca o título e acrescenta um item real
    Então "exemplo" vira falso, o item real fica e os itens fictícios desaparecem
    E editar só o nome de uma linha de exemplo publica só o nome

  @unitario @frontend @CT-DOC-004
  Cenário: Cada tipo de site sugere uma composição própria, sem misturar campos profissionais
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: modelos sugerem composições próprias sem misturar campos profissionais
    # por quê: um cardápio de açaí não pode vir com "Competências"; produto traz preço mas não experiência; pizzaria difere de açaí em seções e cor de destaque; loja de moda tem "Guia de medidas"; software SaaS tem "Planos". Fixa cores do açaí (#512476, #8b44b6).
    # origem: b56fca3 fix: align editor preview with published sites
    Quando se criam portfólio, cardápio açaí, cardápio pizzaria, produto, loja de moda e software SaaS
    Então as seções e os componentes de cada um são diferentes e adequados ao segmento

  @unitario @frontend @CT-DOC-005
  Cenário: Estado legado do protótipo é migrado e o original é preservado
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: migração converte seções de texto e preserva o estado legado para recuperação
    # por quê: contas antigas guardaram o editor em "ana_portfolio_editor_v106". A migração tem que virar seções reais e guardar o JSON original em legacyBackup para recuperação.
    # origem: 2456e3c feat(api): documento de site, rascunho separado da versão publicada e migração 004
    Dado um estado legado com uma seção "História"
    Quando o site é aberto por obterSite
    Então a seção existe com o texto "Conteúdo preservado." e o backup tem "customSections"

  @unitario @frontend @CT-DOC-006
  Cenário: Dinamismo é sugerido por segmento e sites antigos continuam parados
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: dinamismo: cada segmento sugere movimento próprio e sites antigos ficam parados
    # por quê: animação nova não pode surgir em site já publicado. Documento salvo antes do dinamismo é reaberto com "nenhuma" entrada, sem flutuação nem paralaxe e duração 600 ms.
    # origem: b56fca3 fix: align editor preview with published sites
    Quando se pedem sugestões de açaí, software, portfólio e loja
    Então cada uma devolve o seu movimento
    E um site salvo sem esses campos reabre parado

  @unitario @frontend @CT-DOC-007
  Cenário: O catálogo de design é grande e coerente entre estilos, pares de fonte e paletas
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: catálogo de design: 27 estilos iniciais, 12+ pares de fonte e 24+ paletas
    # por quê: o painel Aparência oferece 3 estilos por tipo; cada estilo referencia par de fonte e paleta que precisam existir e os três estilos do mesmo tipo têm que se distinguir por variações de bloco, não só por cor. Prende o número exato de 9 tipos x 3 = 27 (se o catálogo crescer, o teste deve ser atualizado de propósito).
    # origem: b56fca3 fix: align editor preview with published sites (catálogo acrescentado depois; commit exato não localizado)
    Quando se lê o catálogo
    Então há 27 estilos, 12 ou mais pares de fonte e 24 ou mais paletas, todos referenciando chaves existentes

  @unitario @frontend @CT-DOC-008
  Cenário: O estilo escolhido manda em cores, fontes e variações, e o site antigo não ganha variações novas
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: estilo escolhido manda em cores, fontes e variações; sem escolha só as variações entram
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: site antigo não ganha variações novas ao ser aberto
    # por quê: duas regras de compatibilidade: com estilo "rústico" as fontes e o fundo papel entram; sem estilo só as variações entram (açaí mantém o botão #512476); um site salvo sem as variações é reaberto com esses campos ainda indefinidos.
    # origem: b56fca3 fix: align editor preview with published sites
    Dado um cardápio de açaí criado com estilo "rustico"
    E um portfólio salvo sem variações de design
    Então o primeiro usa título "slab" e fundo "papel"
    E o segundo reabre com varianteDoHero e demais campos indefinidos

  @unitario @frontend @CT-DOC-009
  Cenário: Paleta por cor e "Surpreenda-me" geram cores válidas e determinísticas
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: paleta a partir de uma cor e "Surpreenda-me" geram cores válidas e coerentes
    # por quê: as quatro harmonias geram 5 cores hexadecimais com fundo mais claro que o texto; com o mesmo sorteio (função fixa 0.42) o resultado é igual; paleta escura vira tema escuro.
    # origem: b56fca3 fix: align editor preview with published sites
    Quando se gera paleta por análogas, complementar, tríade e monocromática
    Então todas têm 5 cores "#rrggbb" e luminância do fundo maior que a do texto

  @unitario @frontend @CT-DOC-010
  Cenário: Seção antiga do G3 recebe o acabamento por identificador e o campo preenchido manda
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: seção antiga do G3 recebe o acabamento por identificador e o campo preenchido manda
    # por quê: sites G3 e Açaí antigos não têm campos de acabamento; o padrão por id ("g3-produtos") entrega o mesmo visual. Preencher o campo (mesmo vazio ou 0) desliga o padrão antigo; seção com outro id não ganha nada. Também fixa como estruturaDoSite é decidida (institucional, loja, padrão).
    # origem: efabd58 feat(site): layout e tema da G3 e do Açaí viram campos do documento (sem mudar a aparência)
    Dado uma seção "g3-produtos" sem acabamento e outra com campos vazios
    Então a primeira recebe "vitrine-de-paineis" e rótulo "02 / PRODUTOS"
    E a segunda mantém os valores vazios que a pessoa escolheu

  @unitario @frontend @CT-DOC-011
  Cenário: Barbearia oferece ideias de layout em vez de um site pronto
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/ideias-de-layout.test.mjs :: barbearia oferece ideias de layout diferentes entre si, e tipos sem ideias não oferecem nenhuma
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/ideias-de-layout.test.mjs :: toda seção de toda ideia existe no modelo da barbearia e tem área do Desempenho
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/ideias-de-layout.test.mjs :: a ideia respeita a ordem e só traz as seções marcadas, mantendo sempre a apresentação
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/ideias-de-layout.test.mjs :: a ideia mantém as cores da barbearia e muda só as variações de bloco
    # por quê: escolher o tipo de negócio mostra formas de organizar o site, não o site de ninguém; cada seção diz que área do Desempenho alimenta, a apresentação é obrigatória e as cores do segmento são mantidas.
    # origem: pedido do primeiro cliente comercial (Gunzel Barber): ideias de layout por tipo de negócio
    Dado as ideias de layout da barbearia
    Quando a pessoa escolhe uma ideia e desmarca seções
    Então o site traz só as seções marcadas, na ordem da ideia, com a apresentação sempre presente
    E as cores continuam as da barbearia

  @unitario @frontend @CT-DOC-012
  Cenário: O site do Gunzel Barber nasce com os dados reais e a identidade da marca
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/modelo-gunzel-barber.test.mjs :: o site do Gunzel nasce com os 23 serviços reais, a equipe e o endereço, sem texto de exemplo
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/modelo-gunzel-barber.test.mjs :: a agenda do Gunzel é demonstrativa, tem os mesmos serviços e profissionais e os dois links distintos do Instagram
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/modelo-gunzel-barber.test.mjs :: a identidade é preto, branco e dourado e cada seção tem âncora própria
    # por quê: o primeiro cliente comercial precisa abrir o site com os 23 serviços, a equipe e o endereço reais, agenda demonstrativa e dois links identificados para o Instagram, em preto, branco e dourado, sem texto de modelo.
    # origem: pedido do primeiro cliente comercial (Gunzel Barber): protótipo v36 levado para o editor
    Dado o modelo do Gunzel Barber
    Então tem 23 serviços, 3 profissionais, endereço e agenda demonstrativa, sem texto de exemplo
    E a aparência é preto, branco e dourado

  @unitario @frontend @CT-DOC-013
  Cenário: Cada pessoa da equipe tem um id que não muda quando o nome muda
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/equipe-e-agenda.test.mjs :: cada pessoa da equipe ganha um id estável que sobrevive à troca de nome
    # por quê: o agendamento é guardado pelo id; se o id mudasse com o nome, a agenda da pessoa se perderia
    # origem: pedido do cliente: editar nome e foto da equipe refletindo na agenda
    Dado uma equipe com duas pessoas de mesmo nome e uma já com id
    Quando os ids são garantidos e depois um nome é trocado
    Então cada pessoa tem id único e o id da pessoa renomeada continua o mesmo

  @unitario @frontend @CT-DOC-014
  Cenário: Equipe e agenda do site são a mesma lista de pessoas
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/equipe-e-agenda.test.mjs :: nome, ordem e foto da equipe viram os profissionais da agenda, sem perder os dados deles
    # por quê: quem edita Equipe não deve ter que repetir nomes na agenda, nem deixar a agenda com pessoas desatualizadas
    # origem: pedido do cliente: o nome e a foto da pessoa refletem na agenda dela
    Dado o site da Gunzel com equipe e agenda
    Quando uma pessoa é renomeada, a ordem muda e alguém entra
    Então os profissionais da agenda seguem nome e ordem da equipe, mantendo o id e os dados de cada um

  Cenário: Os modelos G3 e Açaí carregam o acabamento nos próprios campos
    # prova: tests/steps/unitario/frontend/sites-gerados/documento-do-site/site-document.test.mjs :: os modelos G3 e Açaí preenchem os campos de acabamento sem depender dos identificadores antigos
    # por quê: etapa seguinte ao teste anterior; prova que mudar o id da seção não muda o acabamento (G3 com 5 seções e rótulo "01 / A EMPRESA"; Açaí com abertura de loja e último título destacado, mas um site antigo sem o campo continua destacando).
    # origem: efabd58 feat(site): layout e tema da G3 e do Açaí viram campos do documento (sem mudar a aparência)
    Dado os modelos G3 institucional e Açaí da Thaís recém-criados
    Quando o id de cada seção é trocado por "outro-id"
    Então o acabamento calculado é igual ao gravado no estilo da seção

  # (O arquivo tem 12 funções test(); o contador estático conta 12 e cobriu todas acima:
  #  1 em branco, 2 promoção de exemplo, 3 célula de exemplo, 4 composições, 5 migração, 6 dinamismo,
  #  7 catálogo, 8 estilo escolhido, 9 site antigo, 10 paleta, 11 G3 por id, 12 modelos G3/Açaí.)

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - O último teste (modelos G3/Açaí com campos de acabamento) e tests/steps/integracao/sites-gerados/modelos/modelos-completos-do-editor.test.mjs
  #     ("o portfólio completo não depende dos ids...") afirmam a mesma ideia ("acabamento não depende do id") para modelos
  #     diferentes (G3/Açaí aqui; portfólio lá). Não é redundância real: manter os dois.
  #   - Nenhuma outra redundância real identificada neste módulo.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - "modelos sugerem composições próprias" confere presença de alguns títulos e cores, não o conjunto completo; um segmento
  #     poderia perder uma seção sem reprovar.
  #   - "catálogo de design" prende números exatos (27/12/24). Quebra quando se acrescenta um estilo, sem que haja defeito.
  #   - O teste de dinamismo repete import dinâmico dentro do teste (ruído), mas funciona.
  #   - O teste 2 e o 3 não conferem o que acontece com campos não alterados em componentes que não são de exemplo.
  # c) LACUNAS
  #   - Sem teste para criar componente por tipo (criarComponente) além de "cena-3d" (coberto em efeitos-visuais) e sem
  #     teste de que todo TIPO_DE_COMPONENTE tem campos editáveis (isso só é provado em tests/unitario/integracao/.../barbearia-editor para 'contato').
  #   - Sem teste de documento corrompido/parcial (campos ausentes, tipos errados) em obterSite além do legado de protótipo.
  #   - Sem teste do limite de tamanho do documento nem de unicidade de ids de componentes gerados.
