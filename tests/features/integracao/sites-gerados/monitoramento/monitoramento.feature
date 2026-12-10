# language: pt
@documentacao @integracao @integrada @mon @FEAT-MON-02
Funcionalidade: Medir o que acontece no site publicado (Desempenho)
  # Identificador: FEAT-MON-02
  # Módulo: sites-gerados/monitoramento
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: tomar decisões com números verdadeiros, sem que visitantes falsos ou terceiros distorçam ou vejam os dados
  # Cenários: 19 (identificados como CT-MON-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento monitoramento.feature por tipo de teste e camada
  Como dona de um site publicado
  Quero ver visitantes, interações, pedidos e contatos reais do meu site
  Para tomar decisões com números verdadeiros, sem que visitantes falsos ou terceiros distorçam ou vejam os dados

  # O que este módulo faz
  #   Recebe eventos do site publicado (POST /api/v1/sites/{endereco}/eventos), valida contra o que o site tem de fato,
  #   deduplica, limita abuso e resume em /api/v1/me/desempenho (dona) e /api/v1/admin/desempenho (administradora, sem detalhes de pedido).
  #   Também exporta CSV e mostra o painel "Desempenho" no editor.
  # Onde está o código:
  #   backend/sites-gerados/monitoramento/ (contrato-monitoramento, desempenho-periodo, desempenho-pedido, desempenho-tipos, desempenho-exportacao)
  #   frontend/sites-gerados/monitoramento/ (desempenho-publico.ts, quadro enviado pelo site publicado)
  #   frontend/plataforma/editor (painel Desempenho)
  # Testes cobertos neste arquivo: 80 (3 resumos de site, 8 regras de período/pedido/CSV, 4 contrato de componentes, 55 de API integrada incluindo 40 tipos e 10 modelos, 10 de navegador)

  Contexto:
    Dado uma API em memória com contas descartáveis, e-mail simulado e publicação sem assinatura

  # ---------------- Regras de período, resumo e pedido (funções puras) ----------------

  @unitario @backend @CT-MON-011
  Cenário: Turnos usam o horário de Brasília e intervalos semiabertos
    # prova: tests/steps/integracao/sites-gerados/monitoramento/desempenho-site.test.mjs :: turnos usam horario de Brasilia e intervalos semiabertos
    # por quê: a dona pensa em horário de Brasília; turno de madrugada (22h às 03h) cruza a meia-noite e datas inválidas precisam ser recusadas.
    # origem: fcf3955 feat(desempenho): registra pedidos e contatos por site e turno
    Então 06:00-12:00 vira 09:00Z-15:00Z, 22:00-03:00 cruza o dia e 7 dias geram 7 intervalos
    E datas impossíveis, futuras, 90 dias, hora sem fim, hora fim igual ao início ou 25:00 voltam null

  @unitario @backend @CT-MON-012
  Cenário: Gráfico atribui madrugada ao dia em que o turno começou
    # prova: tests/steps/integracao/sites-gerados/monitoramento/desempenho-site.test.mjs :: grafico atribui madrugada ao dia inicial do turno e agrupa visitantes por site
    # por quê: um acesso às 01h de domingo num turno que começou sábado às 22h pertence ao sábado.
    # origem: fcf3955 feat(desempenho): registra pedidos e contatos por site e turno
    Então dois acessos de sites diferentes dão 2 visitantes no dia inicial e na hora 1

  @unitario @backend @CT-MON-013
  Cenário: Pedido é calculado pelo catálogo publicado e não pelo que o navegador manda
    # prova: tests/steps/integracao/sites-gerados/monitoramento/desempenho-site.test.mjs :: pedido calcula adicionais e entrega usando catalogo publicado
    # por quê: o navegador é não confiável; subtotal, taxa de entrega, entrega grátis e limites de quantidade e complementos saem do servidor.
    # origem: fcf3955 feat(desempenho): registra pedidos e contatos por site e turno
    Então o total é 51,00 com taxa de 5,00, a retirada não cobra taxa e quantidade acima do limite ou complementos repetidos/inexistentes devolvem null

  @unitario @backend @CT-MON-014
  Cenário: CSV protege contra fórmulas e não inventa telefone
    # prova: tests/steps/integracao/sites-gerados/monitoramento/desempenho-site.test.mjs :: CSV inclui valores e protege formulas, sem inventar telefone
    # por quê: abrir o CSV no Excel não pode executar "=HYPERLINK"; o link do WhatsApp não revela o telefone do remetente.
    # origem: fcf3955 feat(desempenho): registra pedidos e contatos por site e turno
    Então o CSV tem BOM, valores "46,00";"5,00";"51,00", prefixa apóstrofo em fórmulas e diz "Nao disponivel via link"

  @unitario @backend @CT-MON-015
  Cenário: Histórico do WhatsApp soma pedidos e contatos sem duplicar e esconde detalhes da administração
    # prova: tests/steps/integracao/sites-gerados/monitoramento/desempenho-site.test.mjs :: historico WhatsApp inclui pedidos e contatos sem duplicar contagem e oculta detalhes da administracao
    # por quê: um pedido também é um contato; a administração não deve ver pedido de terceiros.
    # origem: fcf3955 feat(desempenho): registra pedidos e contatos por site e turno
    Então 2 contatos WhatsApp, 1 pedido, e o resumo de administração não traz contatos

  @unitario @frontend @backend @CT-MON-016
  Cenário: Referência opaca no link do WhatsApp
    # prova: tests/steps/integracao/sites-gerados/monitoramento/desempenho-site.test.mjs :: referencia opaca nao revela telefone do visitante e CSV de contatos permite correlacao futura
    # por quê: permite relacionar o contato recebido no WhatsApp ao evento medido sem coletar o telefone.
    # origem: fcf3955 feat(desempenho): registra pedidos e contatos por site e turno
    Então o texto ganha "Referencia Prumo: <uuid>", links não-WhatsApp ou ids inválidos ficam intactos e o CSV de contatos contém o id

  @unitario @backend @CT-MON-017
  Cenário: Visitante único e tempo médio
    # prova: tests/steps/integracao/sites-gerados/monitoramento/desempenho-site.test.mjs :: visitantes nao duplicam ao recarregar e tempo mede somente sessoes observadas
    # por quê: recarregar a página não pode inflar visitantes; tempo médio só considera sessões com medição.
    # origem: 7951fe5 feat(desempenho): monitora componentes publicados e visitantes com ECharts
    Então 4 acessos viram 3 visitantes, 2 sessões com tempo, média 15000 ms e origem agregada

  @unitario @frontend @CT-MON-018
  Cenário: Site aberto na galeria de exemplos não conta como visita
    # prova: tests/steps/integracao/sites-gerados/monitoramento/desempenho-site.test.mjs :: site aberto dentro da galeria /exemplos não conta como visita; visita real e janela sem topo contam
    # por quê: curiosos olhando a galeria inflavam as visitas da dona.
    # origem: cf8ae39 fix: site aberto na galeria de exemplos não conta como visita no Desempenho do dono
    Então /exemplos e /exemplos/ são prévia; /p/..., /endereço, janela sem topo e topo de outra origem são visita real

  # ---------------- Contrato: que ações cada componente pode medir ----------------

  @unitario @integracao @backend @CT-MON-019
  Cenário: Cada tipo da biblioteca tem contrato explícito
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-componentes.test.mjs :: cada tipo da biblioteca possui contrato explicito
    # por quê: se alguém criar um componente novo e esquecer o contrato de monitoramento, o teste falha.
    # origem: 7951fe5 feat(desempenho): monitora componentes publicados e visitantes com ECharts
    Então as chaves do catálogo de monitoramento são exatamente os tipos de componente do editor

  @unitario @integracao @backend @CT-MON-020
  Cenário: Ações dependem de configuração real
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-componentes.test.mjs :: acoes dependem de configuracao real, nao do modelo ou de exemplo
    # por quê: imagem sem mídia, vídeo vazio, formulário sem destino ou FAQ de exemplo não geram métricas falsas.
    # origem: 7951fe5 feat(desempenho): monitora componentes publicados e visitantes com ECharts
    Então título não mede nada, imagem decorativa não mede, vídeo mede 4 ações e FAQ de exemplo não mede

  @unitario @integracao @backend @CT-MON-021
  Cenário: Exibição e tempo de vídeo não inflam interações nem tempo da página
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-componentes.test.mjs :: exibicoes e tempo de video nao inflam interacoes ou tempo da pagina
    # por quê: observação (exibição) e interação (clique) são tipos separados nos números.
    # origem: 7951fe5 feat(desempenho): monitora componentes publicados e visitantes com ECharts
    Então com 4 eventos há 1 interação, tempo médio da página nulo e 4 medições; para a administração, nenhuma medição

  @unitario @integracao @backend @CT-MON-022
  Cenário: Links de WhatsApp não entram em cliques genéricos
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-componentes.test.mjs :: links de WhatsApp e chamada indireta nao entram em cliques genericos
    # por quê: clique em WhatsApp é um canal próprio, e links javascript: não são mensuráveis.
    # origem: 7951fe5 feat(desempenho): monitora componentes publicados e visitantes com ECharts
    Então botão com wa.me vira whatsapp_link, mapa mede exibição e clique, javascript: não mede

  # ---------------- API integrada (matriz de componentes) ----------------

  @unitario @integracao @backend @CT-MON-023
  Cenário: A matriz cobre exatamente todos os tipos cadastrados
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-integracao-catalogo.test.mjs :: matriz cobre exatamente todos os tipos cadastrados
    # por quê: guarda de completude; novo componente obriga a atualizar a matriz.
    # origem: f278631 test(desempenho): amplia cobertura integrada e isola limites de telemetria
    Então as chaves da matriz são iguais aos 41 tipos de componente

  @unitario @integracao @backend @CT-MON-024
  Esquema do Cenário: Cada tipo de componente: capacidades, persistência, rejeição e deduplicação
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-integracao-catalogo.test.mjs :: API integrada - <tipo>: capacidades, persistencia, rejeicao e deduplicacao
    # por quê: percorre os 41 tipos publicados num site real: o painel lista as ações esperadas, cada evento é aceito (204), enviado duas vezes conta uma vez, ação de outro tipo é 400 e a medição guarda duração só para video_tempo.
    # origem: f278631 test(desempenho): amplia cobertura integrada e isola limites de telemetria (revisado em bea8cc5)
    Dado um site com todos os componentes publicados
    Quando a API envia cada ação esperada duas vezes com o mesmo id de evento
    Então o painel lista as ações do tipo, cada medição tem quantidade 1 e uma ação inválida devolve 400
    Exemplos:
      | tipo |
      | os 41 tipos de TIPOS_DE_COMPONENTE (titulo, imagem, video, botao, galeria, formulario, cardapio, whatsapp, faq, missoes, cena-3d, incorporar...) |

  @unitario @integracao @backend @CT-MON-025
  Cenário: Página oculta e componente de outro site não recebem eventos
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-integracao-catalogo.test.mjs :: paginas ocultas e componentes de outro site nao recebem eventos
    # por quê: impede poluir métricas com eventos forjados e protege a leitura (404 outra conta, 403 admin, 401 sem login).
    # origem: f278631 test(desempenho): amplia cobertura integrada e isola limites de telemetria
    Então página oculta e componente inexistente dão 400, outra conta 404, rota admin 403 e sem login 401

  @unitario @integracao @backend @CT-MON-026
  Cenário: WhatsApp nativo e pedido validado ficam separados do total genérico
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-integracao-catalogo.test.mjs :: WhatsApp nativo e pedido validado permanecem separados do total generico
    # por quê: pedido e WhatsApp têm cálculo próprio (subtotal vindo do catálogo, 2 x 10,00 = 2000 centavos).
    # origem: f278631 test(desempenho): amplia cobertura integrada e isola limites de telemetria
    Então 2 contatos WhatsApp, 1 pedido e o primeiro registro com subtotal de 2000 centavos

  @unitario @integracao @backend @CT-MON-027
  Esquema do Cenário: Modelo de site não define o que é medido
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-integracao-catalogo.test.mjs :: modelo <tipo> usa capacidades publicadas, nao a categoria inicial
    # por quê: um site criado a partir do modelo "cardápio" sem cardápio publicado não pode mostrar pedidos; vale o que está publicado.
    # origem: f278631 test(desempenho): amplia cobertura integrada e isola limites de telemetria
    Dado um site do modelo <tipo> publicado só com um FAQ
    Então temPedidos e temWhatsapp são falsos e só o FAQ é monitorado
    Exemplos:
      | tipo |
      | os 10 valores de TIPOS_DE_SITE |

  @unitario @integracao @backend @CT-MON-028
  Cenário: Limite de 180 eventos por site e IP
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-integracao-catalogo.test.mjs :: limite preserva 180 eventos por site e IP sem bloquear outro site
    # por quê: protege o banco de inundação; o limite de um site não pode bloquear outro.
    # origem: f278631 test(desempenho): amplia cobertura integrada e isola limites de telemetria
    Então 180 eventos passam, o 181º dá 429 com Retry-After 60, outro site e outro IP continuam passando

  @unitario @integracao @backend @CT-MON-029
  Cenário: Teto global impede contornar o limite alternando endereços
    # prova: tests/steps/integracao/sites-gerados/monitoramento/monitoramento-integracao-catalogo.test.mjs :: teto global impede contornar limite alternando enderecos
    # por quê: um atacante poderia trocar o endereço a cada 180 chamadas; 1800 chamadas a endereços inexistentes (404) e a seguinte dá 429.
    # origem: f278631 test(desempenho): amplia cobertura integrada e isola limites de telemetria
    Então 1800 chamadas dão 404 e a próxima dá 429 com Retry-After 60

  # ---------------- Resumos e suspensão de sites (fica nesta pasta, mas é de outro assunto) ----------------

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - Rejeição de ação inválida / componente oculto e vídeo 31000 ms (400) aparece na matriz de integração (monitoramento-integracao-catalogo.test.mjs) e de novo em desempenho-site.spec.ts (monitoramento universal). Manter a matriz (mais rápida e cobre os 41 tipos) e deixar no e2e só a parte de navegador.
#   - Isolamento (outra conta 404, admin 403, sem login 401) é repetido em integracao-catalogo, desempenho-site.spec.ts (3 vezes) e desempenho-acesso.spec.ts. Manter na integração e no e2e só uma vez.
#   - O cálculo do pedido (subtotal 4000/2000) é conferido na unidade, na matriz e no e2e; manter a unidade e um e2e.
#   - A telemetria por medição em desempenho-site.spec.ts (monitoramento universal) e em monitoramento-navegador.spec.ts (vídeo/FAQ) se sobrepõem em FAQ; manter navegador.spec para FAQ.
# b) TESTES FRACOS OU ALEATÓRIOS
#   - desempenho-acesso.spec.ts não é sobre monitoramento: CSP, carregamento da IA e Swagger pertencem a plataforma/segurança ou documentação. Também só imprime MEDICAO_LOCAL_MS, nunca afirma limite de tempo.
#   - desempenho-resumos.test.mjs trata de resumo de site, suspensão e listagem "Meus sites" (publicacao/assinaturas), não de monitoramento.
#   - Capturas de tela (desempenho-*.png) são evidência, sem asserção visual.
#   - desempenho-site.spec.ts depende de esperas por polling e de rótulos de texto; o primeiro teste tem quase 100 linhas e prova muita coisa junta (difícil de diagnosticar).
#   - "Eventos DOM simulados" para o play do vídeo (monitoramento universal) não provam reprodução real.
#   - Os dados são semeados por requisição direta da API; o servidor de medição real do navegador só é conferido nos 5 cenários acima.
# c) LACUNAS
#   - Retenção/expurgo de eventos antigos e crescimento do banco não são testados.
#   - Persistência em PostgreSQL das medições (só repositório em memória).
#   - Cenários com visitantes de vários fusos, horário de verão e virada de ano.
#   - Falha da rede no navegador (sendBeacon) e comportamento offline.
#   - Nada afirma que o limite de 180/min não bloqueia visitantes legítimos atrás do mesmo IP (NAT).

