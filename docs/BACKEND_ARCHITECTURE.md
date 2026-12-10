# Arquitetura — API, backend e persistência

## Onde está cada coisa

```text
ana-portifolio/
├─ frontend/
│  ├─ main.tsx                  monta o React
│  ├─ prototipo.html            protótipo aprovado (página + editor), em um iframe
│  ├─ plataforma/               O PRUMO G3 COMO PRODUTO (telas que o usuário usa)
│  │  ├─ autenticacao/          tela inicial, Entrar/Criar conta, sessão
│  │  ├─ editor/                editor de sites
│  │  │  ├─ paineis/            painéis de aparência, conteúdo, camadas, itens…
│  │  │  ├─ biblioteca/         catálogo de componentes e variações
│  │  │  ├─ componentes-do-site/  configuração de cada componente (agendamento, cardapio-e-pedido, passarela-3d)
│  │  │  ├─ ia/                 geração de blocos por IA
│  │  │  ├─ ferramentas/        busca, alinhamento, seleção em lote, importações
│  │  │  ├─ estilos/            CSS do editor
│  │  │  └─ quadro-do-prototipo/  scripts que complementam o protótipo
│  │  ├─ assistente/            configuração do assistente (IA e conhecimento)
│  │  ├─ assinaturas/ e servicos/  assinatura, solicitações de serviço, autorizações
│  │  ├─ administracao/         central administrativa e comercial
│  │  └─ paginas-publicas/      Planos, Termos, Privacidade, Exemplos de sites
│  ├─ sites-gerados/            O QUE O PRUMO G3 GERA PARA AS EMPRESAS
│  │  ├─ renderizador/          desenha o site publicado
│  │  ├─ documento-do-site/     modelo do site (tipos, opções de design)
│  │  ├─ componentes/           agendamento, cardapio-e-pedido, missoes, assistente-do-site, efeitos-visuais, documentacao
│  │  ├─ monitoramento/         medição de acessos e ações
│  │  ├─ modelos/               modelos de site de partida
│  │  └─ demonstracoes/         demonstrações interativas (prumo-qa)
│  └─ compartilhado/            App.tsx, chamadas-ao-servidor/, visual/, prototipo/, recursos-3d/
│
├─ backend/
│  ├─ plataforma/               O PRUMO G3 COMO PRODUTO
│  │  ├─ autenticacao/          login, cadastro, sessão, MFA
│  │  ├─ administracao/         gestão de usuárias
│  │  ├─ assinaturas/           planos, assinaturas, pagamentos, cupons
│  │  ├─ servicos/              solicitações de serviço e autorizações de edição
│  │  └─ editor/                geração por IA (API HTTP)
│  ├─ sites-gerados/            O QUE O PRUMO G3 GERA
│  │  ├─ publicacao/            sites da conta (rascunho, publicação) e leitura pública de /sites/{endereco}
│  │  ├─ agendamento/           agenda, reservas, fila de encaixe, WhatsApp
│  │  ├─ assistente-do-site/    respostas do assistente do site
│  │  ├─ contato/               formulário de contato do site
│  │  ├─ monitoramento/         desempenho e acessos do site publicado
│  │  └─ modelos-e-exemplos/    modelos, exemplos e semente (sem repositório próprio)
│  └─ compartilhado/            BASE COMPARTILHADA
│     ├─ servidor.ts, aplicacao.ts, configuracao.ts, controlador-saude.ts
│     ├─ tipos.ts, contratos.ts usuários, sessões e portfólio do usuário
│     ├─ banco/                 repositorio-plataforma.ts (entrada), contrato-do-repositorio.ts, em-memoria/ e postgres/ (um arquivo por domínio: contas, sites, acesso, comercial, serviços), migracoes/ (SQL)
│     ├─ documentos/            schemas da API/Swagger, um arquivo por assunto (schemas-do-portfolio, schemas-do-assistente…)
│     └─ validacao/             fumaca-api, inventário e exportação do OpenAPI
│
├─ tests/
│  ├─ unitario/                 backend/, frontend/ e integracao/
│  ├─ e2e/                      Playwright
│  └─ carga/
│
└─ docs/
   ├─ openapi.yaml
   ├─ API_RULES.md
   ├─ API_ENDPOINTS.md
   └─ BACKEND_ARCHITECTURE.md
```

## API

API significa a camada HTTP.

Ela está em:

```text
backend/ (controladores de cada módulo)
```

É ali que ficam:

- URL;
- método HTTP;
- autenticação;
- request;
- response;
- status code;
- schema Swagger.

Exemplo:

```text
backend/sites-gerados/publicacao/controlador-usuario.ts
```

define, entre outras:

```http
GET    /api/v1/me/sites
POST   /api/v1/me/sites
GET    /api/v1/me/sites/rascunho
PUT    /api/v1/me/sites/rascunho
PUT    /api/v1/me/sites/endereco
POST   /api/v1/me/sites/despublicar
DELETE /api/v1/me/sites/:endereco
GET    /api/v1/sites/:endereco
```

Os controllers de portfólio único que existiam antes (`controlador-projetos.ts`, `controlador-perfil.ts`, `controlador-conteudo.ts`, `controlador-experiencia.ts`, `controlador-aparencia.ts`, `controlador-editor.ts`, `controlador-publico.ts`) foram retirados: as mesmas edições vivem no documento salvo por `PUT /api/v1/me/sites/rascunho`. `fumaca-api.ts` falha se alguma dessas rotas voltar.

A rota NÃO deve concentrar regra de negócio.

## Backend / regras

As regras ficam em:

```text
backend/ (serviços de cada módulo)
```

Exemplo:

```text
backend/sites-gerados/publicacao/servico-usuario.ts
```

É ali que o sistema decide:

- se o site pertence à conta da sessão (a identidade nunca vem do corpo);
- se o endereço pedido existe e está publicado;
- se a revisão enviada bate com a revisão guardada (conflito devolve 409);
- como preservar o restante do documento ao salvar;
- se publicar está liberado pelo plano, pela suspensão e pelo limite de sites.

As regras de telemetria e de propriedade do desempenho ficam em `backend/sites-gerados/monitoramento/servico-desempenho.ts`; a portaria de plano, cota e concorrência da geração por IA fica em `backend/plataforma/editor/servico-geracao-ia.ts`.

O assistente tem regra própria em:

```text
backend/sites-gerados/assistente-do-site/servico-assistente.ts
```

O mesmo serviço normaliza texto, calcula a correspondência determinística, valida referências e ciclos dos fluxos de quatro tipos de bloco, executa condições e ligações, roda os testes do editor e cria a versão publicada. A execução pública usa exclusivamente o snapshot publicado; o conhecimento do portfólio depende de `usePortfolioKnowledge`. As rotas identificam o proprietário exclusivamente pela sessão; o endereço público acessa somente o portfólio publicado.

## Persistência

### Estabilidade e saúde

- `GET /health` é liveness; `GET /health/ready` é readiness (consulta o banco com limite de 3 s); `GET /admin/infraestrutura` é o diagnóstico para a administradora. Números de latência e erros vêm de `compartilhado/monitoramento.ts`, na memória do processo (reiniciar zera). O inventário declarado fica em `configuracao_infraestrutura`, é validado por `compartilhado/servico-infraestrutura.ts` e editado por `PUT /admin/infraestrutura/configuracao`.
- O pool PostgreSQL tem `connectionTimeoutMillis` de 8 s, `statement_timeout` de 15 s e `idleTimeoutMillis` de 30 s. Operações de escrita não são repetidas automaticamente.
- Em produção (`NODE_ENV=production` ou `RENDER=true`) a API **não sobe** sem `DATABASE_URL`: não há fallback para memória.
- `SIGTERM`/`SIGINT` fecham o servidor (termina requisições em andamento) e o pool, com prazo de 25 s.
- Cada requisição tem `X-Request-Id` (correlação nos logs). Há `requestTimeout` de 60 s e `keepAliveTimeout` de 65 s. A chave do Brevo tem timeout de 15 s e a falha vira `EMAIL_INDISPONIVEL` sem derrubar o resto.
- Limite de requisições por IP: só nas rotas de autenticação e contato (persistente). Não há limitador global na API; ele é recomendado na borda (ver `docs/INFRAESTRUTURA.md`).

### Comercial e Pix manual

`backend/plataforma/assinaturas/controlador-assinaturas.ts` define o contrato HTTP e confere a sessão/papel. `servico-assinaturas.ts` concentra plano, solicitação Pix, cortesia, vencimento e auditoria. O repository guarda planos, configuração Pix, assinaturas, pagamentos e histórico em memória ou PostgreSQL.

A solicitação guarda o plano proposto e a data do aceite. O aviso do Pix guarda separadamente o nome do pagador. A confirmação manual bloqueia pagamento e assinatura na mesma transação, aceita somente o estado `informado`, marca o recebimento e soma um ciclo do plano uma única vez: 30 dias no mensal ou 365 dias no anual. As telas usam um contrato neutro de solicitação e o campo `metodo`; outro meio de pagamento poderá ser adicionado futuramente sem mudar a regra que autoriza publicar.

Em testes locais sem banco, a variante `RepositorioPlataformaEmMemoria` — no mesmo arquivo de `RepositorioPlataformaPostgres` — mantém contas, sites e documento em memória para execução rápida. Não existe repositório separado por módulo.

Na plataforma multiusuário:

```text
backend/compartilhado/banco/repositorio-plataforma.ts
backend/compartilhado/banco/migracoes/
```

O repository seleciona PostgreSQL quando `DATABASE_URL` existe. As migrations criam 33 tabelas e 232 colunas — a lista exata está em `docs/gerados/inventario-banco.json`, gerada por `npm run db:inventario:json` — e conteúdo e estado visual ficam isolados por `usuario_id`. A frase anterior desta linha citava quatro tabelas (`usuarios`, `portfolios`, `sessoes`, `midias`) num domínio de 33: `midias` não aparece em SQL algum da aplicação.

A API e as regras NÃO devem precisar mudar quando o banco entrar.

Fluxo esperado:

```text
Front
  ↓ HTTP
Route
  ↓
Service
  ↓
Repository
  ↓
PostgreSQL
```

### Inventário do schema e dívida medida — 7 de dezembro de 2026

Nenhum teste unitário toca um PostgreSQL: todos correm sobre `RepositorioPlataformaEmMemoria`. Antes desta etapa, a estrutura do banco existia apenas como texto nas migrations. `backend/compartilhado/validacao/inventario-banco.ts` reproduz as 36 migrations na mesma ordem do runner (`001-plataforma.sql .. 041-agenda-persistente.sql`, 123 sentenças, 16 delas de dados) e mede o schema resultante: 33 tabelas, 232 colunas, 33 PKs, 38 FKs, 6 UNIQUE, 34 CHECK e 27 índices explícitos. Sobre o schema medido ele cruza o SQL escrito em `compartilhado/banco/repositorio-plataforma.ts`, `sites-gerados/agendamento/repositorio.ts` e `sites-gerados/modelos-e-exemplos/semear-exemplos.ts`.

- `npm run db:inventario` mostra o resumo e falha (código 1) em inconsistência dura: FK apontando tabela ou coluna inexistente, índice duplicado, ALTER antes do CREATE, migration editada depois do commit ou SQL da aplicação citando tabela/coluna que ninguém criou.
- `npm run db:inventario:json` grava o baseline commitado. Com problema estrutural aberto ele **não** regrava: apagar a própria evidência para ficar verde está bloqueado no script.
- `npm run db:inventario:check` compara o estado medido com o baseline campo a campo. É o passo do CI: editar uma migration já aplicada deixa de ser invisível, porque `migracoes_aplicadas` guarda só o nome, sem checksum.
- `npm run db:migrate:check` consulta um banco real sem escrever nada: quantas migrations estão aplicadas, quais faltam e em qual banco se está (`AMBIENTE | banco=... | controle=...`). Existe para que "homologação ou produção?" seja respondido com leitura antes de qualquer gravação.

O job `migrations-postgres` de `.github/workflows/api-validation.yml` aplica as 36 migrations num PostgreSQL 16 descartável do Actions, roda o runner uma segunda vez (deve reportar 36 `MIGRATION_JA_APLICADA` e zero `MIGRATION_OK`), confere que `--check` não criou `migracoes_aplicadas`, compara o catálogo do servidor (`pg_constraint`, `pg_indexes`, `information_schema.columns`) com o inventário estático através de `tests/steps/e2e/backend/compartilhado/banco/contrato-migrations.mjs` e exercita as constraints com escritas reais conferindo o SQLSTATE: 23505 para unique, 23514 para CHECK, 23503 para foreign key. `tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs` cobre o comparador e audita o SQL do cenário contra o schema medido, sem depender de servidor.

Dívida medida, registrada em `docs/gerados/inventario-banco.json` e não consertada às pressas nesta etapa:

| Medido | Origem | Por que não virou migration nesta rodada |
| --- | --- | --- |
| `pagamentos.plano_id` é VARCHAR(40) e `planos.id` é VARCHAR(30) | 009 | A largura maior não protege nada: o cenário de CI insere 34 caracteres e o servidor recusa com 23503 na FK. Ajustar tipo de coluna com dados exige medir o banco real. |
| `pagamentos.cupom_codigo` sem FOREIGN KEY para `cupons_comerciais.codigo` | 009 e 014 | O cenário prova o defeito aceitando cupom inexistente. Acrescentar a FK pressupõe que nenhum pagamento histórico aponta cupom apagado — isso se verifica em homologação. |
| 18 colunas de FK sem índice cobrindo a coluna local | várias | Índice novo é barato em tabela pequena e caro em tabela grande; sem contagem de linhas do ambiente real a ordem não é decidida aqui. |
| `eventos_desempenho_componentes_idx` é prefixo de `eventos_desempenho_site_periodo_idx` | 034 | Um dos dois é redundante; remover exige confirmar que nenhuma consulta depende do plano do índice retirado. |
| 5 colunas de enum sem CHECK: `auditoria_comercial.acao`, `eventos_desempenho_site.origem`, `eventos_envio_email.operacao`, `midias.tipo`, `notificacoes_vencimento.marco` | várias | CHECK novo falha se houver valor fora da lista gravado hoje. `ENUMS_DECLARADOS` no inventário trava a criação desordenada e some quando o CHECK existir. |
| `midias` não aparece em SQL algum da aplicação | 001 | Retirar uma tabela é decisão de produto, não limpeza automática. |
| `eventos_desempenho_site` nunca recebe DELETE | 034 | Telemetria sem poda cresce sem limite; a política de retenção é decisão de produto e fica registrada em vez de improvisada. |
| Numeração 035–039 ausente | — | O runner ordena por nome, então pular número não quebra nada; a lacuna só impede saber se uma migration se perdeu no caminho. |

O que ainda **não** está provado: nada foi executado contra o PostgreSQL de homologação ou de produção — o acesso a esses bancos não foi liberado nesta sessão e escrever neles exige confirmação explícita. A prova de catálogo existe como job de CI com banco descartável, e as dívidas acima ficaram como registro medido em lugar de migration arriscada.

## Auditoria dos módulos — 7 de dezembro de 2026

A revisão abaixo usa os arquivos e as execuções atuais da `dev`, não os números históricos do pedido de trabalho. “Contrato” significa os schemas das rotas, os tipos de `compartilhado/contratos.ts` e `compartilhado/tipos.ts` e, quando aplicável, contratos próprios do módulo.

| Módulo | Controller e contratos | Service e dependências | Repository e segurança | Testes atuais e conclusão |
| --- | --- | --- | --- | --- |
| Autenticação | `plataforma/autenticacao/controlador.ts`; bodies de cadastro, login, códigos, Google, MFA, sessão e conta | `servico-autenticacao.ts`, `servico-google.ts`, `servico-email.ts`, `mfa-admin.ts` | `RepositorioPlataforma`; JWT com sessão ativa, papel conferido, MFA e cookie com origem/sessão | `auth-flows`, `auth-envio`, `auth-login-invalido`, `alterar-senha-recuperacao`, `mfa-administrativa`, `papel-de-administrador`, `sessao-http`. A coordenação HTTP de desafios/tickets ainda chama persistência no controller; dívida média, sem SQL na camada HTTP. |
| Administração | `plataforma/administracao/controlador-usuarios.ts`; filtros, IDs e justificativas no schema | `servico-administracao.ts`, com `ServicoAssinaturas` para visão comercial | `RepositorioPlataforma`; papel administrativo verificado a cada operação e sessões revogadas ao bloquear/rebaixar | `administracao-de-contas`, `comercial-reflexo-nos-usuarios`, `papel-de-administrador`. A listagem não expõe credenciais e deixa de fora as contas de administradora; o parâmetro de repositório que o controller não usava foi removido. |
| Sites | `sites-gerados/publicacao/controlador-usuario.ts` (sites da conta + leitura pública de `/api/v1/sites/{endereco}`), `controlador-contato.ts`, `controlador-desempenho.ts`; schemas de documento, revisão e endereço | `servico-usuario.ts`, `servico-contato.ts`, `servico-desempenho.ts`; publicação consulta `ServicoAssinaturas` | `RepositorioPlataforma` para conta, sites e documento; propriedade pela sessão e revisão otimista | `platform`, `publicacao-atomica`, `enderecos`, `elementos-aninhados`, `compartilhar-site`, `site-suspenso-pagina-neutra`. Não há SQL nos services. As rotas de portfólio único (`/me/portfolio`, `/profile`, `/hero`, `/projects`, `/experience`, `/appearance`) e os controllers/services/repositório legados correspondentes foram retirados; `fumaca-api.ts` falha se alguma delas voltar ou se uma rota obrigatória sumir. |
| Assinaturas | `plataforma/assinaturas/controlador-assinaturas.ts`; planos, assinatura, cortesia e cupom | `servico-assinaturas.ts`; usa relógio, envio de e-mail e repository | Planos, assinaturas, trials e cortesias em `RepositorioPlataforma`; regras comerciais fora do SQL | `assinaturas`, `planos`, `periodo-gratuito`, `comercial-reflexo-nos-usuarios`. |
| Pagamentos | O mesmo controller comercial; solicitação, informação e confirmação têm operações distintas | `servico-assinaturas.ts` e `br-code.ts` | `criarCobranca` e `confirmarPagamentoManual` garantem atomicidade, estado informado e referência única; a decisão de confirmar é da administradora | `pix-semiautomatico`, `assinaturas`, `br-code`. Informar pagamento não é apresentado como confirmação. |
| Assistente | `sites-gerados/assistente-do-site/controlador.ts`; `contratos.ts` e schemas de configuração, chat, rascunho e publicação | `servico-assistente.ts`, `motor-de-respostas.ts`, `migracao-legada.ts`; acesso a sites por `PortfolioUsuarioService` | Configuração fica no documento do site; o visitante recebe somente snapshot sanitizado | `fluxos-do-portfolio`, `assistente-do-acai`, `portfolio-profissional-publicado`, `seguranca-adversarial`. O chat público passou a ser lido/gravado por `/api/v1/sites/{endereco}/assistant/messages`; os testes que ainda apontavam para rota removida foram corrigidos, não relaxados. |
| Agendamentos | `sites-gerados/agendamento/controlador.ts` e `webhook.ts`; comandos e filtros validados na entrada | `servico.ts`, `gestao.ts`, `fluxo.ts`, `processador.ts`; WhatsApp é integração externa isolada | `AgendaPostgres.alterar` usa transação, inserção idempotente da linha e `SELECT ... FOR UPDATE`; `AgendaMemoria` é apenas teste/desenvolvimento | `agendamento`, `api-agenda-real`, `agenda-persistente`, `encaixe`, `encaixe-persistente`, `fila-agenda`, `processador-agenda`, `webhook-agenda`. **Lacuna crítica medida:** `buildApp` só chama `registrarAgenda` dentro de `options.agendaPiloto`, que exige `NODE_ENV=test` sem `DATABASE_URL`. Fora do piloto a API real não monta nenhuma rota `/api/v1/agenda/*` — o Swagger tem 0 operações de agenda — enquanto `frontend/sites-gerados/componentes/agendamento/AgendaReal.tsx` chama `/api/v1/agenda/{endereco}` para formulário com `agendamento.demonstrativo === false`. A migration `041-agenda-persistente.sql` existe, mas nada a conecta à aplicação. Habilitar em produção é decisão de produto e não foi tomada nesta etapa. |
| Serviços | `plataforma/servicos/controlador-servicos.ts`; pedido, transição e filtros | `servico-servicos.ts`; consulta plano e envia comunicações | `RepositorioPlataforma`; escopo da conta ou administradora | `servicos`, `planos`. Sem SQL ou autorização comercial no repository. |
| Autorizações | `plataforma/servicos/controlador-autorizacao.ts`; concessão por site, prazo e revogação | `servico-autorizacao.ts`; reutiliza `PortfolioUsuarioService` para salvar com as mesmas regras | Grants e auditoria em `RepositorioPlataforma`; permissão conferida no backend | `autorizacao-edicao`. Não há segunda implementação de salvamento. |
| Desempenho | `sites-gerados/monitoramento/controlador-desempenho.ts`; evento, período e exportação | `servico-desempenho.ts`; valida componente publicado, pedido, propriedade, filtros e agregação | `registrarEventoSite` e `resumoEventoSite`; consultas da conta usam `buscarPortfolioPorUsuario` | `desempenho-site`, `desempenho-resumos`, `graficos-de-desempenho`, `monitoramento-componentes`, `monitoramento-integracao-catalogo`. As regras foram retiradas do controller sem mudar o contrato. |
| Infraestrutura | `compartilhado/controlador-saude.ts` e rotas administrativas; configuração e saúde têm contratos próprios | `servico-infraestrutura.ts` e `monitoramento.ts`; configuração vem de `configuracao.ts` | `verificarSaude`, configuração e auditoria em `RepositorioPlataforma`; diagnóstico exige administradora | `estabilidade-da-api`, `auth-envio`, testes de saúde no smoke. Configuração e auditoria são gravações separadas; risco médio de consistência, sem perda automática de dados. |
| Persistência | Sem rotas próprias; tipos persistidos ficam em `compartilhado/contratos.ts` | Services não importam `pg`, não montam SQL nem recebem `Pool` | `compartilhado/banco/repositorio-plataforma.ts` (memória e PostgreSQL no mesmo arquivo), `sites-gerados/agendamento/repositorio.ts` e migrations; constraints/transações ficam no repository | `platform`, `publicacao-atomica`, `agenda-persistente`. A auditoria de PK/FK/índices está na seção "Inventário do schema e dívida medida" acima (`npm run db:inventario`); `tests/steps/e2e/backend/compartilhado/banco/migrations-postgres-ci.mjs` aplica as 36 migrations num PostgreSQL real no CI. |

**Correções desta etapa:** as regras de telemetria/propriedade saíram de `controlador-desempenho.ts` para `servico-desempenho.ts`; permissão por plano, reserva de cota e exclusão mútua da geração de IA saíram de `controlador-geracao-ia.ts` para `ServicoGeracaoIA`, no service já existente. Nenhuma rota, resposta, dependência externa ou regra comercial foi acrescentada.

**Pendências deliberadamente não mascaradas:** constraints e índices foram medidos (seção "Inventário do schema e dívida medida"), e a dívida encontrada ficou registrada em `docs/gerados/inventario-banco.json` em vez de virar migration sem medir o banco real. A busca estática não encontrou SQL em controllers ou services, mas isso não substitui os testes HTTP com PostgreSQL da Etapa 8. A Agenda continua fora da API real (linha Agendamentos acima) — lacuna crítica registrada, não corrigida nesta etapa por exigir decisão de produto e montagem de um domínio inteiro em produção.

## Inventário da suíte de testes e lacunas por risco — 7 de dezembro de 2026

A frase "temos 595 testes" não dizia o que eles cobrem. `backend/compartilhado/validacao/auditoria-de-testes.ts` mede a suíte a partir dos arquivos reais (varredura recursiva de `tests/unitario`, `tests/e2e` e `tests/carga`, mais o servidor de teste) contra o Swagger construído por `buildApp()`; `backend/compartilhado/validacao/inventario-testes.ts` é só o CLI que liga as duas coisas e imprime.

- `npm run test:inventario` — resumo por natureza e a lista das lacunas;
- `npm run test:inventario:json` — grava o baseline `docs/gerados/inventario-testes.json` e **recusa** regravá-lo enquanto houver problema aberto; apagar a própria evidência para ficar verde está bloqueado no script;
- `npm run test:inventario:check` — compara campo a campo com o baseline commitado (cada divergência sai como `medido.casos: 9999 -> 812`, não como "mudou"). É passo do CI em `.github/workflows/api-validation.yml`: sumir com um arquivo de teste, perder cobertura ou relaxar uma asserção deixa de ser invisível.

Estado medido nesta data: 185 arquivos, 814 casos, 5.995 asserções, 24.393 linhas, 87 dos 93 caminhos do Swagger citados (106 operações).

| Natureza | Arquivos | Casos | Asserções | Linhas |
| --- | --- | --- | --- | --- |
| unit-http — sobe a Fastify e injeta requisição | 25 | 251 | 1832 | 6635 |
| unit-unidade | 54 | 254 | 1250 | 3758 |
| playwright | 62 | 309 | 2804 | 11609 |
| piloto-local | 3 | 0 | 66 | 299 |
| piloto-neon | 1 | 0 | 13 | 37 |
| postgres-ci | 2 | 0 | 30 | 266 |
| carga | 1 | 0 | 0 | 167 |
| sonda (reprodução) | 35 | 0 | 0 | 1458 |
| apoio | 2 | 0 | 0 | 164 |

Pilotos, carga e sondas não declaram `test()`: são scripts que sobem, agem e conferem. O inventário diz isso em vez de fingir que são casos — a classificação por natureza existe justamente porque um número único trataria 309 cenários de navegador e 35 sondas como a mesma coisa.

**Falhas duras — a suíte mentindo sobre si mesma — medidas como zero:**

| Classe | O que pega | Medido |
| --- | --- | --- |
| `semAssercao` | arquivo declara casos e não afirma nada | 0 |
| `citacoesQuebradas` | teste chama rota que o Swagger não registra — foi exatamente assim que T-004 morreu | 0 |
| `withOnly` | `test.only`/`grepInvert` reduzindo a suíte em silêncio | 0 |

Três citações esperam 404 de propósito (rota morta como produto, não como defeito: `tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs`, `tests/steps/e2e/backend/sites-gerados/agendamento/agenda-piloto-local.mjs` e a isca do próprio auditor) e 8 arquivos citam rotas que só existem sob o piloto de agenda — aceitos porque o marcador de montagem (`agendaPiloto`/`registrarAgenda`) está no mesmo arquivo, e não por uma allowlist aberta.

**Lacunas por risco — medidas, não bloqueiam, e são a fila da Etapa 8:**

| Risco | Medido | Onde |
| --- | --- | --- |
| Escrita sem teste algum | 2 | `PUT /api/v1/me/sites/endereco`, `POST /api/v1/me/assinatura/cancelar` |
| Leitura sem teste | 2 | `GET /api/v1/auth/google`, `GET /api/v1/me/assinatura/campanha` |
| Escreveu e não releu | 18 | 12 cenários Playwright e 6 unitários, entre eles `tests/steps/e2e/frontend/plataforma/administracao/administradores.spec.ts` e `tests/steps/unitario/backend/sites-gerados/agendamento/webhook-agenda.test.mjs` |
| Arquivos com skip | 19 | concentrados em `comercial-g3.spec.ts` (10), `portfolio.spec.ts` (8), `cardapio-pedido-whatsapp.spec.ts` (4), `sessao-http.spec.ts` (4) |
| Mesma rota citada por mais de 3 arquivos | 25 | `/api/v1/auth/login` em 23 arquivos, `/api/v1/admin/comercial/pix` em 12 |
| Asserção rala (<1 por caso), retries, mocks | 0 | nenhum arquivo |

A duplicidade conta `login` em 23 arquivos porque quase todo cenário precisa de sessão, e não porque alguém decidiu testar login 23 vezes: repetir a entrada não é repetir a cobertura de regra. Por isso o número fica como dívida de estrutura, e o contrato por rota vai para a Etapa 8 junto com as 4 operações sem teste.

**Auto-referência controlada.** A isenção é estreita de propósito: só um arquivo que importa `auditoria-de-testes.ts` (ou `contrato-migrations.ts`) deixa de contar as próprias rotas de teste, e a isenção vale para a região de texto — template, string, comentário — e não para o arquivo inteiro. Hoje são 3 arquivos fixture e 9 ocorrências de `.only` presas em texto, todas contadas no baseline (`medido.onlyPresoEmTexto`). Um `test.only` de verdade dentro do próprio `tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs` falha o gate; os 20 testes desse arquivo injetam cada defeito e exigem que a classe dispare, inclusive o caso `/api/v1/agenda/*` que hoje só existe sob piloto e a mutação `itens[m].length` que zerava as operações registradas.

**O que o inventário não prova.** Contar asserções não mede se a asserção é a certa; "rota citada" não é "resposta verificada"; e nada aqui substitui atravessar o `RepositorioPlataformaPostgres` pelo HTTP — a suíte unitária inteira continua correndo sobre repositório em memória (linha Persistência da tabela acima e `docs/API_RULES.md` §16). As 2 escritas sem teste, as 2 leituras sem teste e as 18 escritas sem reconsulta são a lista de entrada da Etapa 8.

## Controle de revisão

Toda gravação recebe:

```json
{
  "revisaoEsperada": 3,
  "conteudo": {},
  "publicado": false
}
```

Se a revisão atual ainda for 3:

```text
salva → revisão 4
```

Se a revisão atual já for 4:

```http
409 CONFLITO_REVISAO
```

Isso impede uma aba/edição antiga de sobrescrever uma versão mais nova. O mesmo campo vale para despublicar (`revisaoEsperada` sozinho) e para o assistente.

## Autenticação

Leitura pública:

- não exige token.

Edição:

- exige JWT.

Fluxo:

```text
POST /api/v1/auth/login
        ↓
accessToken
        ↓
Authorization: Bearer <token>
        ↓
PUT / POST / DELETE
```

O login recebe e-mail e senha. Contas comuns são criadas por `POST /api/v1/auth/register`. Em desenvolvimento local, a administradora usa `ana@ana.com` / `dev123`. Nos demais ambientes, `ADMIN_EMAIL`, `ADMIN_PASSWORD` e o segredo JWT vêm de configuração privada do servidor. A recuperação de senha usa código enviado por e-mail e a conta também pode entrar por código de login ou Google OAuth; MFA TOTP é obrigatório para a administração quando habilitado pelo ambiente.

Nenhuma senha do editor permanece no React ou no HTML público.

## Swagger

Com a API rodando:

```text
http://localhost:3333/docs
```

O Swagger é construído a partir das rotas reais nos controladores em `backend/` e dos schemas em `backend/compartilhado/documentos/`. A interface monta `uiConfig` com `docExpansion: list`, `deepLinking: true` e `filter: true` — sem `filter` o Swagger UI esconde a caixa de busca, e ninguém rola 106 operações para achar uma.

O documento servido é o mesmo contrato commitado: `/docs/json` e `docs/gerados/openapi.yaml` têm a mesma contagem de operações, e `tests/steps/e2e/backend/compartilhado/api/swagger-ui.spec.ts` mede isso no navegador (grupos com descrição, busca, parâmetros, códigos de resposta, schema e exemplo pré-preenchido do corpo). A CSP que já bloqueava script inline no `/docs` está em `tests/steps/e2e/frontend/sites-gerados/monitoramento/desempenho-acesso.spec.ts`.

## Validação antes do Playwright

Primeiro:

```powershell
npm run build:api
npm run validate:api
npm run docs:inventario
npm run db:inventario:check
npm run test:inventario:check
npm run test:unit
```

O smoke usa `Fastify.inject`, então testa as rotas reais sem navegador e sem precisar subir uma porta. `docs:inventario` exige que a documentação cite rotas que a API realmente registra; `db:inventario:check` exige que o schema medido pelas migrations continue igual ao baseline commitado; `test:inventario:check` exige que a suíte continue sendo o que o baseline diz — 185 arquivos, 814 casos, 5.995 asserções e 87/93 rotas citadas (seção "Inventário da suíte de testes e lacunas por risco" acima). Nenhum dos três precisa de banco.

Os testes E2E já rodam em `tests/steps/e2e/` e nas features de `tests/features/` (`npm run test:e2e`).

## Playwright

A suíte vigente está em `tests/steps/e2e/` (specs) e `tests/features/` (features executáveis), com configuração em `playwright.config.ts` e servidor de teste em `tests/config/servidor-teste.ts`. Sem `BASE_URL`, o Playwright compila e sobe a aplicação local com repositório em memória; portanto, essa suíte valida UI/integração HTTP, mas não é apresentada como E2E backend com PostgreSQL. Com `BASE_URL`, ela aponta para o ambiente informado e não sobe um servidor local. Testes de escrita em homologação exigem dados isolados e nunca são tratados como autorização para produção.

`tests/steps/e2e/backend/compartilhado/api/swagger-ui.spec.ts` é a cobertura da interface de documentação: ela compara o `/docs/json` servido com `docs/gerados/openapi.yaml` e com o DOM (106 operações, 12 grupos descritos, busca, deep link, códigos de resposta, schema `PortfolioDocument`/`ErrorResponse`, exemplo executável e zero requisição fora da origem).

## Rastreabilidade e consumidores das operações — 8 de dezembro de 2026

Dois arquivos gerados por `npm run docs:operacoes` (e conferidos no CI por `npm run docs:operacoes -- --check`) respondem "quem usa isto e por onde passa":

- [`docs/gerados/MATRIZ_DE_RASTREABILIDADE.md`](MATRIZ_DE_RASTREABILIDADE.md): por módulo funcional, tela (arquivo do front) → endpoint → controlador → serviço → repositório → tabela → regra de negócio → testes. A infraestrutura (sondas de saúde) fica numa seção à parte; hospedagem e deploy estão em `INFRAESTRUTURA.md`.
- [`docs/gerados/auditoria-operacoes.json`](auditoria-operacoes.json): cada uma das 106 operações classificada como frontend, administração, integração externa, automação, infraestrutura, redundante comprovada, sem consumidor comprovado ou inconclusiva. Teste e documentação são listados, mas não contam como consumo.

Resultado atual: 56 frontend, 42 administração, 2 infraestrutura, 1 integração externa, 5 sem consumidor comprovado; nenhuma inconclusiva nem redundante comprovada.

### As 5 operações sem consumidor no front — nenhuma foi removida

| Operação | Conclusão | Candidata ao backlog |
|---|---|---|
| `GET /auth/google` | Entrada por redirecionamento do navegador, mesma `criarUrlGoogle` do `POST /auth/google/start`; testada. Não é regra duplicada. | Remover só se a dona do produto abrir mão do login por link direto. |
| `POST /me/sites/despublicar` | Única forma de tirar um site do ar (`PUT /me/sites/rascunho` com `publicado:false` só grava o rascunho). Regra viva e testada. | Botão "Despublicar" no editor. |
| `POST /sites/{endereco}/contato` | Backend completo (tabela `mensagens_contato`, antispam, limites, e-mail). Nenhum site publicado envia o formulário. | Formulário de contato no site publicado. |
| `GET /me/contatos` | Isolamento por conta testado. Nenhuma tela de gestão nem CRM a usa. | Caixa de entrada de contatos. |
| `PATCH /me/contatos/{id}` | Marca como lida ou não lida; mensagem de outra conta responde 404. | Junto da caixa de entrada. |

### Clientes HTTP do front

A regra "em `localhost:5173` a API é `127.0.0.1:3333`" estava copiada em três lugares; agora a parte TypeScript usa `frontend/compartilhado/chamadas-ao-servidor/origem-da-api.ts` (`sessao.ts`, `desempenho-publico.ts`, `AgendaReal.tsx`). Só a URL é comum: sessão, cabeçalhos, erros e timeout continuam em cada cliente, porque requisição pública, autenticada e administrativa têm necessidades diferentes. `ponte-api.js` e `chat-conversacional.js` ficam como estão: são scripts do protótipo em iframe, sem bundler, e o chat precisa funcionar também no site publicado sem a ponte.
