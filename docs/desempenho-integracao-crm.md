# Desempenho e integracao com CRM G3

## Escopo atual

O Prumo registra acessos, interacoes e encaminhamentos de pedidos a partir da pagina publicada. As consultas sao por site, periodo e turno, com horario de Brasilia. O proprietario pode exportar os registros de pedidos em CSV (ate 10 mil por exportacao). O administrador da plataforma recebe apenas agregados.

A aba WhatsApp inclui todos os encaminhamentos dos componentes nativos de WhatsApp, inclusive sites sem cardapio. O CSV de contatos inclui referencia, site, horario, tipo, origem e identificador do componente comercial; telefone permanece vazio. A referencia e acrescentada a mensagem no clique e pode ser removida pelo visitante.

Um clique em wa.me nao identifica o remetente, nao comprova o envio da mensagem e nao confirma venda. Por isso a coluna de telefone e o respectivo campo do CSV permanecem indisponiveis ate a integracao. Nunca preencher com o numero comercial destinatario ou dados estimados.

## Integracao proposta, ainda nao habilitada

Reutilizar o CRM existente no repositorio sistema-admin, dominio backend/src/domains/crm, sem cadastrar clientes em paralelo no Prumo. O WhatsAppLinkProvider atual abre um link assistido; nao recebe mensagens automaticamente.

1. Vincular, com autorizacao do titular, o site Prumo a uma empresa/tenant do CRM e ao identificador do numero comercial da Meta. Proibir vinculacao cruzada entre tenants.
2. Referencia opaca do evento Prumo na mensagem pre-preenchida: implementada localmente. O evento guarda o componente de origem validado pelo servidor. A referencia nao inclui dados pessoais. O envio continua sendo uma acao do visitante.
3. O CRM recebe notificacoes oficiais da WhatsApp Business Platform, valida assinatura e conta destinataria, deduplica pelo identificador da mensagem e procura a referencia na mensagem. Se ausente ou modificada, nao atribuir a origem automaticamente.
4. Criar ou atualizar o lead no CRM pelo servico de leads existente, respeitando as permissoes e regras de duplicidade. Guardar telefone somente se fornecido oficialmente; identificador da conta WhatsApp nao deve ser tratado como numero se nao for um telefone.
5. O Prumo consulta um resumo autorizado do CRM para mostrar o telefone permitido e o estado do contato, ou encaminha o proprietario ao lead correspondente. Nenhum cadastro paralelo, funil ou atendimento deve ser criado no Prumo.
6. Exportar os campos autorizados do periodo/turno selecionado. Registrar auditoria de exportacao com titular, site, data e quantidade. Evitar logs com telefone, dados de mensagens ou tokens. Permitir revogar a integracao e aplicar a politica de retencao de dados pessoais.

## Contrato a acordar com o CRM

- Identificador do evento/site e tenant vinculado, identificador do canal comercial, data/hora do encaminhamento.
- Identificador do evento de mensagem e lead CRM, estado recebido/nao confirmado, telefone (opcional, apenas quando disponivel e autorizado).
- Autenticacao servidor-servidor, escopo por tenant/site, assinatura das notificacoes, idempotencia e revogacao.
- Nenhum telefone deve ser retornado em endpoint publico ou na visao global da administracao.

A integracao exige configuracao da conta WhatsApp Business, definicao do contrato e credenciais seguras. Nao foi implementado webhook nem compartilhamento de dados entre os produtos nesta entrega. A referencia so pode ser usada apos validar canal e tenant; nao comprova origem da mensagem sozinha.

Referencias oficiais:
- https://faq.whatsapp.com/5913398998672934/
- https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- https://faq.whatsapp.com/2420735651780574/

## Evidencia de banco

Projeto Neon G3, branch dev, banco g3: migracao 027 aplicada em transacao e confirmada em nova consulta, com coluna canal_id e dois indices (chave primaria e periodo). A tabela foi criada vazia; nenhuma linha de usuarios ou sites existentes foi alterada. As consultas de turno, deduplicacao, isolamento por site e contatos WhatsApp foram testadas no PostgreSQL com dados sinteticos e tabelas temporarias. O fluxo persistente real pela aplicacao deve ser comprovado apos o deploy de homologacao, sem usar contatos reais nos testes.

## Limitacoes operacionais

O link nativo continua funcionando se a telemetria estiver indisponivel. A referencia adicionada no clique pode ser editada ou removida antes de enviar a mensagem; um encaminhamento nunca equivale a mensagem recebida. Aberturas por menu de contexto ou outros links externos podem nao ser registradas. A integracao com Meta/CRM depende da vinculacao autorizada do estabelecimento e do canal comercial; nenhuma credencial ou telefone de cliente deve ser armazenado no CSV atual.

## Indicadores de visitantes e permanencia (revisao ECharts)

- O total principal e o numero de sessoes de navegador distintas por site no intervalo. Nao representa pessoas identificadas; recarregar na mesma aba nao cria novo visitante.
- As series de visitantes contam sessoes distintas em cada intervalo de hora/dia; nao somar os pontos para inferir o total unico do periodo. A origem corresponde ao primeiro acesso observado da sessao no periodo.
- A permanencia soma intervalos de visibilidade observados e calcula a media apenas das sessoes com medicao. A coleta pausa em segundo plano e tenta enviar o ultimo intervalo na saida. Falhas de rede, encerramento abrupto, fronteiras de turno e suspensao do navegador podem afetar a estimativa. Nao representa atencao humana.
- Os cliques de WhatsApp incluem os encaminhamentos com pedido; nao somar os dois indicadores. Mensagens recebidas, telefone e vendas confirmadas exigem integracao autorizada.
- Os indicadores comerciais dependem dos componentes publicados, nao do modelo inicial. Eventos anteriores continuam preservados. Formulario, video, agendamento e checkout requerem medicao especifica antes de aparecer.
- ECharts 6.1.0 (Apache-2.0), com importacao modular e lazy loading quando existem dados. Usa os tokens do Design System, reduz animacoes conforme preferencia de acessibilidade e oferece seletor de pontos para teclado.
- Migracao 029 cria duracao_ms e permite evento permanencia, sem reescrever historico. Validacao SQL com tabelas temporarias no Neon: 3 aberturas, 2 visitantes, 15 segundos de media nas 2 sessoes medidas. A migracao definitiva e a homologacao ainda exigem validacao.

## Monitoramento universal dos componentes publicados

O contrato `backend/sites-gerados/monitoramento/contrato-monitoramento.ts` cobre todos os tipos do catálogo do editor. A verificação de paridade entre catálogo e contrato é obrigatória nos testes. Cada capacidade depende da configuração publicada, não do tipo de site escolhido inicialmente. A API resolve coleções e componentes aninhados, rejeita ações incompatíveis, preserva o histórico e retorna detalhes dos componentes atuais somente ao proprietário.

- Botões, links, contatos, CTAs, projetos e produtos: cliques em controles efetivos, com links WhatsApp contabilizados no canal WhatsApp sem duplicação em interações gerais.
- Imagens, galerias, catálogos e outros conteúdos não decorativos: exibição observada no viewport, uma vez por montagem/página; não significa atenção ou leitura. Rolagem horizontal da galeria: deslocamentos observados.
- Vídeos nativos: início/retomada, conclusão e tempo de reprodução visível observado; não representa tempo exato assistido.
- Formulários genéricos: encaminhamento ao cliente de e-mail (mailto), nunca mensagem entregue. A rota de contato persistido do produto é uma funcionalidade separada.
- FAQ: abertura de pergunta. Missões: conclusão validada pelo código local da jornada. Cena 3D: interação real no motor quando disponível. Marca animada: uso dos controles configurados.
- Textos, fundos, fluxos decorativos, ícones, divisórias e contêineres não recebem indicadores próprios; seus filhos monitoráveis são avaliados individualmente.
- A aba Componentes apresenta o nome da página, indicadores disponíveis, resultados e gráfico comparativo com ECharts. Componentes removidos ou exemplos ocultos deixam de aparecer após republicação, sem apagar eventos históricos. Os agregados gerais do intervalo preservam o histórico.
- Não capturamos conteúdo digitado, resposta de missão, URL completa clicada, telefone ou identidade do visitante. A coleta de navegador é best effort; não comprova recebimento, download concluído, pagamento, agendamento externo, visualização humana ou conversão. Links indiretos/externos fora dos componentes nativos podem não ser atribuídos.
- Migrações 029 e 040: adicionam duração, ações e identificadores de componente/página sem reescrever eventos antigos. Eventos legados sem identificadores não são atribuídos retroativamente a um componente.
- Testes: paridade do catálogo, ações válidas/inválidas, isolamento, exclusão de exemplos, publicação e republicação, eventos de FAQ/visibilidade/missões, vínculo de vídeo com eventos DOM simulados, gráficos, filtros e WhatsApp simulado. Consultas SQL verificadas em tabelas temporárias do Neon. Não houve envio real de mensagem nem validação de todos os componentes individualmente em navegador real.

## Regressão ampliada de integração (05/12/2026)

- Matriz independente de 55 cenários: 40 tipos individuais pela API real em memória, 10 modelos, isolamento/autorização, pedidos, paridade do catálogo e limites por site/IP e global. Não utiliza o contrato como oráculo da própria regra.
- Regressão unitária do workspace: 502/502 PASS, incluindo alterações comerciais simultâneas que não pertencem a esta entrega.
- Regressão Playwright inicial: 48 PASS, 2 FAIL e 2 NOT_RUN de 52; reteste dos dois cenários com falha, seis cenários de desempenho e dois novos testes de mídia/carrossel: 10/10 PASS. Mídia WebM produzida e reproduzida pelo Chromium, sem CDN; carrossel rolado de fato, FAQ aberto/fechado e painel validado em 390, 768 e 1366 px.
- Limite de telemetria: 180/min por site/IP e 1800/min globais por IP, mapas limitados a 10 mil chaves cada; HTTP 429 com Retry-After quando excedido. Testes verificam as duas cotas sem tráfego real.
- Neon homologação: migrations 029 e 040 confirmadas; teste SQL em tabela temporária com a estrutura efetiva do banco, deduplicação, isolamento por site e separação de tempo de vídeo e página.
- CI do SHA 7951fe5: build, smoke, OpenAPI e unit PASS; E2E 334 PASS, 1 FAIL (seta do painel escuro, conteúdo CSS ::after), 9 SKIP. Não tratar como homologação integral aprovada.
- As verificações de API usam repositório em memória, e WhatsApp é simulado. A validação de persistência de ponta a ponta por conta descartável na homologação e a confirmação de mensagens pelo WhatsApp Business permanecem pendentes.
