# language: pt
@documentacao @e2e @frontend @car @FEAT-CAR-01
Funcionalidade: Cardápio com pedido por WhatsApp (açaí, sorvete e vitrine de loja)
  # Identificador: FEAT-CAR-01
  # Módulo: sites-gerados/componentes/cardapio-e-pedido
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: receber pedidos sem sistema de pagamento, sem erro de conta e sem misturar pedidos de visitantes ou de lojas
  # Cenários: 14 (identificados como CT-CAR-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento cardapio-e-pedido.feature por tipo de teste e camada
  Como dono de uma loja pequena (ex.: açaiteria) que monta o site no Prumo
  Quero que o visitante escolha produtos, veja o total certo e abra o WhatsApp com o pedido pronto
  Para receber pedidos sem sistema de pagamento, sem erro de conta e sem misturar pedidos de visitantes ou de lojas

  # O que este módulo faz
  #   Componente "Cardápio com pedido" + componente "WhatsApp": o visitante monta o pedido (tamanhos, complementos,
  #   combos, observações, entrega ou retirada, bairro, taxa, estoque, promoção, cupom demonstrativo) e o botão do WhatsApp
  #   leva a mensagem exata. Nada é salvo no servidor: o pedido só existe no navegador do visitante.
  #
  # Onde está o código:
  #   frontend/sites-gerados/componentes/cardapio-e-pedido/ (regras-do-cardapio-e-pedido.ts = contas e mensagem; telas React)
  #   frontend/sites-gerados/modelos/ (modelo-acai-da-thais.ts, modelo-mvp-acai.ts)
  #   frontend/plataforma/editor/componentes-do-site/cardapio-e-pedido/ (configuração no editor)
  #   backend: a validação do número do WhatsApp na publicação (backend/sites-gerados/publicacao/ + compartilhado/validacao)
  #
  # História: os testes nasceram em 2026-12-02 (d3b1150 "pedido, mensagem do WhatsApp, limite de sites e larguras"),
  # quando o site de açaí virou o caso real de uso. Depois cada regra de negócio nova trouxe seu teste:
  # MVP Açaí real com combos e complementos inclusos (7eff6bf), taxa de entrega (320f9a1), bairros (da52573),
  # vitrine com estoque e promoção (e47df69), cupom e economia (67fb065) e isolamento de cardápios duplicados (5dfd1a8).

  # ---------------------------------------------------------------- Dinheiro e pedido (regras puras)

  @e2e @integracao @frontend @CT-CAR-001 @CT-CAR-002
  Cenário: Uma conta tem até 5 sites e o WhatsApp ativo exige número válido
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: uma conta pode ter até 5 sites e o WhatsApp ativo exige número válido
    # por quê: o servidor (e não só a tela) recusa número inválido (400) e limita a 5 sites (409 no sexto). Cada site guarda o seu próprio conteúdo. Este teste é de API (não abre navegador) e fala mais de "publicação" do que de cardápio
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Dado uma conta nova com 1 site
    Quando se criam mais 4 sites e se tenta um sexto
    Então o sexto dá 409 e os 5 endereços são diferentes
    E publicar com WhatsApp ativo e número "", "123", "11999998888" ou "abc" dá 400
    E com número válido dá 200 e sem componente WhatsApp também dá 200
    E cada site mantém o seu WhatsApp (site 2 com, site 3 e site 1 sem)

  @e2e @frontend @CT-CAR-003
  Cenário: O visitante monta o pedido e o WhatsApp leva a mensagem exata; visitantes e sites não se misturam
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: visitante monta o pedido, confere os valores e o WhatsApp leva a mensagem exata; visitantes e sites não se misturam
    # por quê: é o teste de aceitação principal: mesma mensagem do teste unitário, mas clicando no site publicado de verdade, com três visitantes (dois no mesmo site, um em outro com outro número)
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Dado dois sites publicados com números diferentes (Loja A e Loja B)
    Quando o visitante 1 monta 2 açaís (um com morango), 1 sorvete e escreve a observação
    Então o total é R$ 48,00 e o link do WhatsApp tem a mensagem esperada e o número da Loja A
    E o visitante 2 e a Loja B continuam com o pedido vazio, e a Loja B aponta para o outro número
    E remover tudo esconde o resumo e o botão
    E o site publicado não contém o texto da observação do visitante

  @e2e @frontend @CT-CAR-004
  Cenário: O proprietário monta cardápio e WhatsApp no editor e o visitante pede pelo número novo
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: proprietário monta cardápio e WhatsApp no editor: número obrigatório, salvo no servidor e editável depois
    # por quê: prova a jornada do dono: criar produto e complemento pelo painel, adicionar o WhatsApp (botão desabilitado até o número ser válido; número inválido não substitui o anterior), publicar, reabrir, trocar o número e republicar; o visitante usa o número novo e vê o total R$ 16,00
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Dado um editor aberto em um site em branco
    Quando o dono cria um produto "Açaí 500 ml" por R$ 16,00 e um complemento
    E adiciona um WhatsApp com número "11999998888"
    Então o botão "Adicionar componente" fica desabilitado
    Quando digita "+55 (11) 99999-0003"
    Então o botão habilita e o painel mostra 5511999990003
    E um número inválido digitado depois mostra "O número anterior continua valendo"
    Quando publica, recarrega e troca o número para +55 21 98888-0004
    Então aparece "Salvo no site: +5521988880004"
    E o visitante vê o produto, o link começa com https://wa.me/5521988880004?text= e a mensagem tem "1) Açaí 500 ml" e "Total estimado: R$ 16,00"

  @e2e @frontend @CT-CAR-005
  Cenário: O site publicado não tem rolagem horizontal e a cascata não bloqueia cliques
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: site publicado não tem rolagem horizontal nas larguras principais e a cascata não bloqueia cliques
    # por quê: bug de layout visto em produção: em largura de celular o site estourava; o canvas de movimento ("cascata") não pode capturar cliques. Também confere textos fixos do modelo ("Açaí da Thaís", "Meu pedido", "Valores ilustrativos.") e nenhum erro de console/página
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Dado o modelo de açaí publicado
    Quando se abrem as larguras principais de tela
    Então o quadro e a página não têm rolagem horizontal
    E existe exatamente 1 canvas da cascata e o botão do cardápio continua clicável (total R$ 12,00 e quantidade 1)
    E não há erros de console

  @e2e @frontend @CT-CAR-006
  Cenário: Com "reduzir movimento" a cascata para; senão o visitante pode pausá-la
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: com "reduzir movimento" a cascata fica parada e o visitante pode pausar o movimento
    # por quê: acessibilidade (prefers-reduced-motion) e controle do visitante: o botão "Pausar movimento" alterna para "Ativar movimento" com aria-pressed; com reduzir movimento o botão nem aparece. É um teste do efeito visual, não do pedido
    # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design
    Dado o modelo de açaí com a cascata
    Quando o visitante clica em "Pausar movimento"
    Então o botão vira "Ativar movimento" com aria-pressed verdadeiro
    E com a preferência "reduzir movimento" o botão não existe e a cascata continua presente (parada)

  @e2e @frontend @CT-CAR-007
  Cenário: MVP Açaí: cardápio real com combos, preço riscado e limite de inclusos
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: MVP Açaí: cardápio real com combos, preço riscado e limite de complementos inclusos
    # por quê: confere no navegador tudo o que o teste unitário confere nos dados (preços, "Entrega grátis", complementos por copo, limite 2 de 2 com o terceiro desabilitado, Nutella paga livre, total R$ 25,90 e R$ 60,90 com combo, preço antigo "De R$ 39,00") e o tamanho da logo (56 px e 48 px)
    # origem: 7eff6bf feat(acai): cardápio real da MVP Açaí e regras de cardápio (inclusos, combos, preço antigo)
    Dado o modelo MVP Açaí publicado
    Então a marca e o tamanho da logo são os esperados em desktop e celular
    E "Entrega grátis" aparece como aviso e os preços do sorvete aparecem
    Quando o visitante escolhe o açaí de 330 ml
    Então "Complementos inclusos: 0 de 2" vira "2 de 2" e o "Amendoim" fica desabilitado
    E o total é R$ 25,90, e com um combo R$ 60,90 e o preço antigo riscado

  @e2e @frontend @CT-CAR-008
  Cenário: O editor simula o fluxo de pedido e o WhatsApp da seção respeita entrega e mensagem
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: fluxo visual: simulação no editor e WhatsApp na seção respeitam entrega e mensagem
    # por quê: liga editor e site publicado: o dono configura taxa e bairros no mapa do fluxo, salva (taxaEntregaCentavos = 600) e simula o pedido (total R$ 16,00 -> R$ 24,00 com taxa; "Nenhuma mensagem foi enviada"). No site publicado, "Abrir WhatsApp" fica desabilitado sem endereço e sem bairro, o foco vai ao campo faltante e o total fecha em R$ 24,00 com frete R$ 8,00 e R$ 16,00 na retirada, e o clique abre popup do wa.me
    # origem: da1cc02 feat(comercial): visualiza e simula fluxo de pedidos e pagamentos
    Dado um site com cardápio e WhatsApp no editor
    Quando o dono liga entrega, define taxa e bairros e salva
    Então o conteúdo salvo traz a taxa de R$ 6,00
    E a simulação mostra "Complete o pedido", total R$ 16,00, R$ 24,00 com entrega e R$ 16,00 com retirada
    E no site publicado o botão "Abrir WhatsApp" fica desabilitado até haver endereço e bairro, com foco no campo que falta
    E o texto da mensagem exibida é igual ao do link e o clique abre o wa.me sem enviar mensagem real

  @e2e @frontend @CT-CAR-009
  Cenário: Dois cardápios na mesma página mantêm pedidos e campos independentes
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: dois cardápios duplicados na mesma página mantêm pedidos e campos independentes
    # por quê: bug real de duplicar o componente: pedidos, tipo de entrega e ids dos itens se misturavam. Afirma que cada cardápio tem seu pedido, sua mensagem ("Copo especial QA" só no B), ids únicos, o link "pedir" aponta para o cardápio certo e remover um não afeta o outro
    # origem: 5dfd1a8 fix(cardapio): isola pedidos de componentes duplicados
    Dado uma página com dois cardápios
    Quando o visitante pede só no segundo
    Então o primeiro continua sem itens e a mensagem do primeiro não cita o item do segundo
    E os ids dos campos são únicos e o link de pedido leva ao cardápio certo
    E remover o segundo cardápio da página não apaga o pedido do primeiro

  @e2e @frontend @CT-CAR-010
  Cenário: Links de contato do cardápio abrem o WhatsApp fora do iframe
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: links de contato do cardapio abrem WhatsApp fora do iframe
    # por quê: o site roda dentro de um iframe e wa.me bloqueia ser aberto lá dentro; o link precisa de target="_blank"
    # origem: 62669c2 fix(cardapio): abre links de WhatsApp fora do iframe
    Dado o site publicado
    Então cada link de contato tem href "https://wa.me/<número>" e target "_blank"

  @e2e @frontend @CT-CAR-011
  Cenário: MVP Açaí: editor e publicado mostram uma marca e o mesmo título formatado
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: MVP Acai: editor e publicado exibem uma marca e o mesmo titulo formatado
    # por quê: bug visual: a marca aparecia duplicada no editor e o título da vitrine era diferente do publicado. Compara medidas do título no editor e no site publicado. É teste de renderizador, não de cardápio
    # origem: c2b3b47 fix(editor): corrige marca duplicada e unifica titulo da vitrine
    Dado o MVP Açaí aberto no editor e publicado
    Então há uma única imagem e um único texto editável na marca, sem legenda extra
    E o texto da marca é "MVP" e o título da vitrine está formatado
    E as medidas do título no editor e no publicado são iguais

  @e2e @frontend @CT-CAR-012
  Cenário: A cascata acompanha a rolagem em todos os dispositivos, no editor e na publicação
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: MVP Acai: cascata acompanha rolagem em todos os 12 dispositivos e na publicacao
    # por quê: corrige o canvas do movimento que não acompanhava a rolagem em alguns tamanhos; testa 12 dispositivos do emulador e a página publicada (dimensões do canvas = tela, imagem visível no topo e sumindo no fim, sem rolagem horizontal). É teste de efeito visual, não de cardápio
    # origem: 442edb0 fix(cardapio): ajusta cascata ao viewport e rolagem de cada dispositivo
    Dado o MVP Açaí no emulador do editor e publicado
    Quando se percorre cada um dos 12 dispositivos
    Então o canvas tem exatamente o tamanho da tela, a foto aparece no topo e some no fim, e o rodapé fica visível
    E não há rolagem horizontal

  @e2e @frontend @CT-CAR-013
  Cenário: Vitrine de loja: grade por modelo, estoque, promoção e expiração
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: vitrine de loja: grade por modelo, estoque, promoção e expiração
    # por quê: confere no navegador o que o unitário confere nas contas: tamanho esgotado desabilitado ("39 — esgotado"), etiqueta e prazo da promoção (15/12/2099), preço com desconto R$ 160,00, promoção expirada sem etiqueta e preço R$ 200,00, sacola com total R$ 320,00 e "Você economiza: R$ 80,00", e geometria dos cartões (títulos até 3 linhas, preço e botão alinhados)
    # origem: e47df69 feat(loja): grade de tamanhos estoque e campanhas promocionais
    Dado uma loja de tênis com modelo, tamanhos, estoque e promoções
    Então a grade mostra 2 produtos, tamanho esgotado desabilitado e promoção com etiqueta e prazo
    E a promoção expirada não mostra etiqueta e vende pelo preço cheio
    E a sacola mostra o total e "Você economiza"
    E em várias larguras os cartões não estouram e preço e botão ficam alinhados

  @e2e @frontend @CT-CAR-014
  Cenário: A vitrine não aplica o painel editorial de duas colunas dentro da grade de produtos
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/cardapio-pedido-whatsapp.spec.ts :: vitrine não aplica painel editorial de duas colunas dentro de uma grade de produtos
    # por quê: regressão de CSS: o estilo "editorial" da vitrine espremia os cartões. Mede título (largura > 140 px, até 3 linhas), foto (> 140 px), ordem foto-título e overflow em 4 larguras
    # origem: 6824d2f fix(vitrine): grade responsiva e composicao cinematografica lateral
    Dado uma vitrine com 3 produtos em grade
    Quando se testam 1366, 1024, 768 e 390 px
    Então título e foto têm mais de 140 px, o título tem até 3 linhas, a foto vem antes do título e nada transborda

  Cenário: Um usuário novo publica um site de açaí a partir de um modelo e o visitante o vê
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/cardapio-e-pedido/jornada-acai.spec.ts :: usuário novo publica um site de açaí a partir de um modelo pronto e o visitante o vê
    # por quê: jornada ponta a ponta de quem nunca usou o Prumo: criar conta pela tela, escolher modelo "Cardápio", trocar o nome na própria prévia, informar WhatsApp, trocar a paleta, publicar, copiar o link e abrir como visitante (marca, href wa.me/5551988887777 e nada de "Ana Paula"). Também confere que a aba Assistente continua abrindo
    # origem: c3f5d7d test(e2e): jornada de conta nova com site de açaí e fluxos do assistente
    Dado uma pessoa nova sem conta
    Quando cria a conta pela tela e escolhe o modelo "Cardápio"
    E renomeia a marca, informa o WhatsApp "51 98888-7777" e escolhe a paleta "Restaurante"
    E publica e copia o link do site
    Então o visitante vê "Açaí do Porto" e o botão do WhatsApp aponta para https://wa.me/5551988887777
    E o conteúdo da administradora ("Ana Paula") não aparece
    E a aba "Assistente" continua abrindo a configuração da IA
