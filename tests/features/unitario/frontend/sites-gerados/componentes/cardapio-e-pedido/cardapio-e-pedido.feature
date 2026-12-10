# language: pt
@documentacao @unitario @frontend @car @FEAT-CAR-02
Funcionalidade: Cardápio com pedido por WhatsApp (açaí, sorvete e vitrine de loja)
  # Identificador: FEAT-CAR-02
  # Módulo: sites-gerados/componentes/cardapio-e-pedido
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: receber pedidos sem sistema de pagamento, sem erro de conta e sem misturar pedidos de visitantes ou de lojas
  # Cenários: 19 (identificados como CT-CAR-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @unitario @frontend @CT-CAR-015 @CT-CAR-016
  Cenário: Dinheiro é calculado em centavos, sem erro de ponto flutuante
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: valores em centavos são formatados em reais sem erro de precisão
    # por quê: 0,10 + 0,20 deve dar 0,30 exato; "abc" vira 0. Evita total errado na mensagem do WhatsApp
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Quando se formatam 1600, 5 e 123456 centavos
    Então saem "R$ 16,00", "R$ 0,05" e "R$ 1.234,56"
    E "R$ 12,50" vira 1250, "0,10" + "0,20" vira 30 e texto inválido vira 0

  @unitario @frontend @CT-CAR-017
  Cenário: Copos iguais com complementos diferentes, quantidades e total
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: cálculo do pedido: copos iguais com complementos diferentes, quantidades e total
    # por quê: o mesmo açaí pedido duas vezes vira duas linhas separadas (um com morango, outro sem); total = 2×(16+3) + 16 + 10 = R$ 64; quantidade fica entre 1 e 99; remover tudo zera
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Dado um pedido com 2 açaís de 500 ml e 1 sorvete de 300 ml, um açaí com morango
    Então o total é R$ 64,00
    E diminuir abaixo de 1 mantém 1 e aumentar além do máximo trava em 99
    E remover todos os itens deixa o pedido vazio com total 0

  @unitario @frontend @CT-CAR-018
  Cenário: Produto indisponível não entra no pedido nem permanece se ficar indisponível
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: produto indisponível não entra no pedido e some se ficar indisponível depois
    # por quê: se o dono marca "indisponível" depois do visitante montar o pedido, o item sai na revalidação
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Quando se tenta adicionar um produto indisponível
    Então o pedido continua vazio
    E um item já no pedido some quando o cardápio o marca indisponível

  @unitario @frontend @CT-CAR-019
  Cenário: Os complementos inclusos respeitam o limite do tamanho; os pagos entram sempre
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: complementos inclusos respeitam o limite do tamanho; os pagos entram sempre
    # por quê: regra comercial real da MVP Açaí: o copo de 330 ml inclui 2 complementos; o terceiro é recusado, desmarcar libera a vaga, e o premium (Nutella R$ 8,90) não conta no limite. Total 17,00 + 8,90 = R$ 25,90
    # origem: 7eff6bf feat(acai): cardápio real da MVP Açaí e regras de cardápio (inclusos, combos, preço antigo)
    Dado um copo de 330 ml que inclui 2 complementos
    Quando se marcam banana, granola e amendoim
    Então só banana e granola ficam marcados
    E desmarcando banana, amendoim e Nutella entram e o total é R$ 25,90

  @unitario @frontend @CT-CAR-020
  Cenário: Combos são vários copos, cada um com tamanho e complementos próprios
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: Combo Super 02 usa um copo de 700 ml e um de 500 ml, como no cardápio
    # por quê: o combo "Super 02" é um copo de 700 ml e um de 500 ml (conforme o cardápio impresso)
    # origem: 7eff6bf feat(acai): cardápio real da MVP Açaí e regras de cardápio (inclusos, combos, preço antigo)
    Quando o Combo Super 02 é adicionado
    Então os copos são de "700 ml" e "500 ml"

  @unitario @frontend @CT-CAR-021
  Cenário: No combo cada copo respeita o seu limite e a mensagem lista copo a copo
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: combo mostra cada copo com seu tamanho e complementos próprios, respeitando o limite de cada copo
    # por quê: Super 01 = 550 ml (3 inclusos) + 330 ml (2 inclusos). Tentar 3 complementos nos dois deixa 3 e 2; total 35,00 + 8,90 = R$ 43,90; a mensagem diz "Copo 1 (550 ml): ..."
    # origem: 7eff6bf feat(acai): cardápio real da MVP Açaí e regras de cardápio (inclusos, combos, preço antigo)
    Dado o Combo Super 01 no pedido
    Quando se marcam banana, morango e abacaxi nos dois copos e Nutella no segundo
    Então o primeiro copo tem 3 inclusos e o segundo 2, mais a Nutella paga
    E o total é R$ 43,90
    E a mensagem contém "Copo 1 (550 ml): Banana, Morango, Abacaxi" e "Copo 2 (330 ml): Banana, Morango, Nutella Original®"

  Cenário: O estoque limita a soma das linhas, a promoção entra no preço e o modelo agrupa linhas
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: grade: estoque limita a soma das linhas, reposição manual e tamanho esgotado
    # por quê: loja de tênis com tamanhos: estoque 3 vale para a soma das linhas do mesmo modelo, tamanho com estoque 0 não entra, estoque reduzido tira o excesso, e o preço com 25% sai R$ 75,00 por unidade (3 × 75 = 225)
    # origem: e47df69 feat(loja): grade de tamanhos estoque e campanhas promocionais
    Dado um produto com estoque 3, preço R$ 100,00 e promoção de 25%
    Quando se adicionam 3 unidades somando linhas diferentes
    Então o saldo é 0 e uma 4ª unidade é recusada
    E o total é R$ 225,00
    E com estoque reduzido para 1 o pedido é cortado para 1 unidade
    E produto com estoque 0 não entra
    E o agrupamento por modelo ignora tamanho e preço

  # ---------------------------------------------------------------- Promoção, economia e cupom

  @unitario @frontend @CT-CAR-022 @CT-CAR-023
  Cenário: Promoção em centavos, expira no horário de Brasília e não altera o preço base
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: promoção: desconto em centavos e expiração no horário de Brasília, sem alterar o preço base
    # por quê: 20% de R$ 349,90 = R$ 279,92; a promoção vale até 23:59:59.999 de 15/12 em Brasília (02:59:59.999 UTC do dia 16) e termina no milissegundo seguinte; data inexistente (30/02) nunca vale
    # origem: e47df69 feat(loja): grade de tamanhos estoque e campanhas promocionais
    Dado uma promoção de 20% até 2026-12-15
    Então o preço é 27992 centavos 1 ms antes do fim e 34990 no instante do fim
    E 2026-02-30 dá "-Infinity" e a promoção é ignorada
    E o preço base do produto continua 34990

  Cenário: Resumo de economia: preço original, ofertas, cupom e expiração
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: economia: preço original, ofertas, cupom cumulativo e expiração
    # por quê: "Você economiza" precisa somar desconto de preço riscado, desconto de promoção e cupom (VESTA10, 10%, sem diferenciar maiúsculas e espaços). Cupom inválido, expirado ou com compra demonstrativa desligada não conta; pedido vazio dá 0
    # origem: 67fb065 feat(loja): detalha economia e cupom demonstrativo na sacola
    Dado dois produtos (um com 20% e outro com preço original riscado) e o cupom VESTA10
    Então o resumo é { original: 105970, subtotal: 86774, descontos: 19196, descontoCupom: 8677, economia: 27873, liquido: 78097 }
    E o cupom "INVALIDO", o cupom com compra demonstrativa desligada ou vencido em 2100 não desconta
    E o pedido vazio tem líquido 0 e sem cupom o líquido é igual ao total

  # ---------------------------------------------------------------- Mensagem de WhatsApp

  @unitario @frontend @CT-CAR-024 @CT-CAR-025
  Cenário: A mensagem reflete exatamente o pedido e não traz o que foi removido
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: mensagem do WhatsApp reflete exatamente o pedido e não inclui o que foi removido
    # por quê: é o contrato com o dono da loja: o texto tem forma fixa (numeração, quantidade, adicionais, subtotal, observação, total). Observação com acento, & e % precisa chegar inteira pelo link (encode/decode)
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Dado um pedido com 2 açaís (um com morango), 1 sorvete e um item removido, e observação "Sem banana, por favor. Ação & coração 100%?"
    Então a mensagem tem exatamente o texto esperado, com total R$ 48,00
    E o link começa com https://wa.me/5511999998888?text=, decodifica para a mesma mensagem e não contém o item removido

  @unitario @frontend @CT-CAR-026
  Cenário: As opções do componente WhatsApp controlam o que entra na mensagem
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: opções do componente WhatsApp controlam o que entra na mensagem; número inválido não gera link
    # por quê: o dono pode desligar subtotais, total, observações, complementos e quantidades. Número inválido (123) não gera link; sem cardápio conectado, vale só a mensagem inicial
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Dado todas as opções de conteúdo desligadas
    Então a mensagem só tem a saudação e "1) Açaí 300 ml"
    E com número "123" o link é vazio
    E sem cardápio a mensagem é só a saudação

  @unitario @frontend @CT-CAR-027
  Cenário: O endereço opcional aparece codificado quando a opção está ligada
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: endereço opcional do pedido aparece codificado na mensagem do WhatsApp quando habilitado
    # por quê: com solicitarEndereco ligado, "Endereço de entrega: ..." vai na mensagem; desligado, o endereço digitado não vaza
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Dado a opção "solicitar endereço" ligada e um endereço digitado
    Então o link contém "Endereço de entrega: Rua das Flores, 123 - Centro" codificado
    E com a opção desligada o endereço não aparece na mensagem

  Cenário: Número do WhatsApp exige país e DDD e vira só dígitos
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: número do WhatsApp: exige código do país e DDD, e devolve só dígitos
    # por quê: wa.me só funciona com número internacional completo. "11999998888" sem 55, "5511", "55 99999-8888" (sem DDD), "abc" e DDD 01 são recusados
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Quando se valida "+55 (11) 99999-8888" e "55 11 3333-4444"
    Então os números saem como "5511999998888" e "551133334444"
    E os valores "", "   ", "11999998888", "5511", "55 99999-8888", "abc" e "5501999998888" são inválidos

  # ---------------------------------------------------------------- Entrega, taxa e bairros

  @unitario @frontend @CT-CAR-028 @CT-CAR-029
  Cenário: Entrega exige endereço; retirada não; a mensagem diz como receber
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: entrega: sem endereço o WhatsApp não abre; com endereço ou retirada a mensagem diz como receber
    # por quê: evita pedido de entrega sem endereço (link vazio). Sem a opção "perguntar entrega" a mensagem não muda
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade (commit amplo; a regra de entrega entrou ali)
    Dado a opção "perguntar entrega" ligada e entrega como padrão
    Então sem endereço o link é vazio
    E com endereço a mensagem tem "Recebimento: entrega no endereço" e o endereço
    E em retirada a mensagem tem "Recebimento: retirada na loja"
    E com a opção desligada a mensagem não fala de recebimento

  @unitario @frontend @CT-CAR-030
  Cenário: Taxa de entrega por pedido, frete grátis por subtotal e retirada sem taxa
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: taxa de entrega por pedido, promoção por subtotal e retirada sem taxa
    # por quê: taxa de R$ 5 soma uma vez por pedido (16 + 5 = 21); frete grátis a partir de R$ 30; retirada, loja desativada ou opção desligada não cobram taxa; pedido vazio vale 0
    # origem: 320f9a1 feat(cardapio): configura taxa de entrega e frete gratis
    Dado taxa de R$ 5,00 e frete grátis a partir de R$ 30,00
    Então um açaí de 16 com entrega custa 21 e a mensagem mostra "Taxa de entrega: R$ 5,00"
    E em retirada custa 16 sem linha de taxa
    E com 2 açaís (32) a taxa some
    E com a configuração desativada, sem perguntar entrega ou sem configuração, não há taxa

  Cenário: Bairros atendidos exigem escolha válida e usam a taxa do bairro
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: bairros atendidos exigem escolha válida e usam a taxa do bairro em vez da taxa fixa
    # por quê: com bairros cadastrados, entregar sem escolher bairro (ou com bairro que não existe) não gera link; a taxa vira a do bairro (R$ 7,00 e R$ 10,00), mantém frete grátis por subtotal e retirada continua livre
    # origem: da52573 feat(cardapio): configura entrega por bairros atendidos
    Dado bairros Centro (R$ 7,00) e Outro bairro (R$ 10,00)
    Então sem bairro ou com bairro inexistente o link é vazio
    E com Centro o total é 23 e a mensagem tem "Bairro: Centro" e "Taxa de entrega: R$ 7,00"
    E com Outro bairro o total é 26 e com 2 açaís a taxa some (32)
    E em retirada o link existe e o total é 16

  # ---------------------------------------------------------------- Modelos prontos (conteúdo)

  @unitario @frontend @CT-CAR-031 @CT-CAR-032
  Cenário: O modelo demonstrativo "Açaí da Thaís" traz os valores combinados e nenhum WhatsApp
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: o site demonstrativo traz os valores combinados e nenhum número de WhatsApp
    # por quê: protege o modelo de exemplo: preços de 300/500/600 ml, complementos de R$ 2 a R$ 4, título "Chuva de sabor em cada copo." e, principalmente, NENHUM número de WhatsApp (nem "wa.me") para um exemplo público não mandar pedido a terceiros
    # origem: d3b1150 test: pedido, mensagem do WhatsApp, limite de sites e larguras
    Quando o modelo é criado
    Então os 6 produtos e os 7 complementos têm os preços combinados
    E não existe componente "whatsapp" e o texto "wa.me" não aparece no site

  @unitario @frontend @CT-CAR-033
  Cenário: O modelo "MVP Açaí" reproduz o cardápio real
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: MVP Açaí: valores, combos e complementos do cardápio real
    # por quê: o modelo é um cardápio de cliente real (nomes iguais ao PDF, combos com preço antigo riscado, 4 complementos pagos, 10 grátis, WhatsApp com endereço). Funciona como teste de "dados não mudaram sem querer"
    # origem: 7eff6bf feat(acai): cardápio real da MVP Açaí e regras de cardápio (inclusos, combos, preço antigo) e 07c52d7 fix(acai): nomes e textos da MVP Açaí iguais aos do PDF
    Quando o modelo é criado
    Então os 10 produtos têm nome, tamanho, preço e preço original esperados
    E os três tamanhos têm 2, 3 e 4 complementos inclusos
    E os complementos pagos são Nutella, Bis Preto, Creme Leitinho e Creme Avelã, e há 10 grátis
    E existe a categoria "Combos" e o WhatsApp tem número e pede endereço

  Cenário: Os modelos de loja já nascem perguntando a entrega
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/cardapio-e-pedido/pedido-whatsapp.test.mjs :: os modelos da loja já nascem perguntando a entrega
    # por quê: o dono não precisa descobrir a opção para o pedido pedir entrega/retirada
    # origem: 22ee735 feat(admin): central administrativa... (commit amplo)
    Quando o modelo MVP Açaí é criado
    Então o componente WhatsApp tem perguntarEntrega verdadeiro e o número configurado

  # ---------------------------------------------------------------- Navegador: o visitante

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - A mensagem exata do pedido aparece três vezes: unitário "mensagem do WhatsApp reflete exatamente o pedido",
  #     e2e "visitante monta o pedido..." e (parcialmente) e2e do editor. O unitário prova a regra; o e2e prova que a tela
  #     entrega o mesmo texto. Manter os dois, mas o e2e do editor só precisa checar o número (hoje também confere "Total estimado").
  #   - "MVP Açaí: valores, combos..." (unitário) e "MVP Açaí: cardápio real..." (e2e) conferem preços duas vezes. Manter o unitário
  #     como prova dos dados; no e2e reduzir ao que só o navegador mostra (inclusos bloqueados, preço riscado, logo).
  #   - Os 12 dispositivos da cascata e o teste "sem rolagem horizontal" repetem a verificação de overflow. Manter o de 12 dispositivos.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - Os testes "o site demonstrativo traz os valores combinados" e "MVP Açaí: valores..." são fotografias de dados do modelo
  #     (preços, textos). Quebram a cada mudança de cardápio e não provam comportamento; valem só como alerta de mudança acidental.
  #   - "os modelos da loja já nascem perguntando a entrega" só afirma uma flag de modelo.
  #   - "links de contato abrem WhatsApp fora do iframe" só confere href e target; não clica de verdade.
  #   - Os e2e usam endereços e e-mails com Date.now() (únicos, não aleatórios), mas dependem de ambiente local (vários têm test.skip com BASE_URL).
  #   - Três e2e deste arquivo são sobre efeito visual/layout, não sobre cardápio ("reduzir movimento", "cascata 12 dispositivos",
  #     "marca duplicada"). Ficariam melhor em efeitos-visuais/renderizador.
  #   - "uma conta pode ter até 5 sites..." é teste de API de publicação dentro da pasta do cardápio.
  # c) LACUNAS
  #   - Não há teste do pedido persistir ao recarregar a página (hoje o pedido some; é desejado?).
  #   - Não há teste de acessibilidade por teclado do cardápio (adicionar, remover, marcar complemento).
  #   - Não há teste do limite de 99 unidades pela tela, nem de mensagem muito longa (limite de tamanho do link wa.me).
  #   - Não há teste de cupom pela tela do visitante (só o cálculo unitário).

