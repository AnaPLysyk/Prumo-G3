# Regras do backend — Prumo G3

Estas regras descrevem a API registrada hoje (106 operações em `docs/gerados/openapi.yaml`). Uma regra que citasse rota retirada foi reescrita contra a rota real; `npm run validate:api` e `npm run docs:inventario` são os instrumentos que medem a superfície.

## Guia rápido de API para a plataforma

A interface do Swagger está em `/docs`; o servidor padrão é o ambiente que serviu a documentação. Use uma homologação com banco e credenciais isolados para enviar escritas. Os exemplos são fictícios.

- `/api/v1/me/*`: identidade vinda da sessão, acesso à própria conta; quando a operação trata de um site específico, informe `?endereco=`.
- `/api/v1/admin/*`: administração, com papel verificado no backend. Editar o site de outra conta exige autorização específica ativa.
- `/api/v1/sites/{endereco}`: versão publicada do site, sem login, nunca o rascunho.

### Exemplo completo: da conta até a publicação

| Ação | Requisição | Corpo ou entrada | Arquivo |
| --- | --- | --- | --- |
| Entrar | POST /api/v1/auth/login | JSON com email e password; concluir MFA quando solicitado | backend/plataforma/autenticacao/controlador.ts |
| Listar sites | GET /api/v1/me/sites | Sem body; sessão autenticada | backend/sites-gerados/publicacao/controlador-usuario.ts |
| Criar site | POST /api/v1/me/sites | Sem body; devolve o novo endereço | backend/sites-gerados/publicacao/controlador-usuario.ts |
| Abrir o editor | GET /api/v1/me/sites/rascunho?endereco=meu-site | Sem body; o backend confere sessão e propriedade | backend/sites-gerados/publicacao/controlador-usuario.ts |
| Salvar | PUT /api/v1/me/sites/rascunho?endereco=meu-site | revisaoEsperada, conteudo completo devolvido pelo GET (com a alteração), publicado=false | backend/sites-gerados/publicacao/controlador-usuario.ts |
| Publicar | PUT /api/v1/me/sites/rascunho?endereco=meu-site | Mesma estrutura com publicado=true e a revisão atualizada; passa pela regra comercial | backend/sites-gerados/publicacao/servico-usuario.ts |
| Visitar | GET /api/v1/sites/{endereco} | Sem body nem JWT; troque {endereco} por meu-site | backend/sites-gerados/publicacao/controlador-usuario.ts |

A versão atual do rascunho é `revisao`; no PUT envie `revisaoEsperada`. Não envie conteúdo parcial ou vazio na gravação.


## 1. Separação de responsabilidades

### API HTTP
Fica em:

```text
backend/ (controladores de cada módulo)
```

Responsável por:
- método HTTP;
- URL;
- autenticação;
- schema de request;
- schema de response;
- status code;
- Swagger.

### Regras de negócio
Ficam em:

```text
backend/ (serviços de cada módulo)
```

Responsáveis por:
- atualização parcial sem perder o restante do documento;
- CRUD de recursos;
- validação de existência;
- validação de duplicidade;
- ordenação;
- interpretação dos contextos do assistente.

### Persistência

Fica em:

```text
backend/compartilhado/banco/repositorio-plataforma.ts
backend/compartilhado/banco/migracoes/
```

Existe **um** repositório de plataforma (`RepositorioPlataforma`), com a variante PostgreSQL e a variante em memória no mesmo arquivo; não há `banco/` por módulo nem repositório separado por assunto. Com `DATABASE_URL`, a persistência é PostgreSQL; sem ela, memória (testes locais). Em produção a API não sobe sem `DATABASE_URL`.

## 2. Leitura pública

Visualizar um site publicado nunca exige login.

São públicos:
- `GET /api/v1/sites/{endereco}` — o documento publicado de um site (nunca o rascunho);
- `GET /p/{endereco}` — a página HTML do mesmo site;
- `GET /api/v1/exemplos` — a vitrine curada de sites de exemplo;
- `GET /api/v1/planos` e `GET /api/v1/planos/campanha` — a vitrine comercial;
- `GET /api/v1/health` e `GET /api/v1/health/ready`;
- `POST /api/v1/sites/{endereco}/contato`, `/eventos` e `/assistant/messages` — as ações do visitante;
- as rotas de autenticação (cadastro, login, códigos, recuperação, Google).

O visitante não recebe o rascunho privado nem o sinal de alterações não publicadas, e endereço de conta comum que não está publicado responde 404.

## 3. Escrita autenticada

Criar, atualizar, remover ou reordenar exige JWT.

Header:

```http
Authorization: Bearer <token>
```

Na plataforma multiusuário, a sessão contém `usuarioId`, `papel` e `sessaoId`. Endpoints `/me/*` obtêm a identidade exclusivamente da sessão e não aceitam ID de outro usuário no body ou na URL. O logout e a alteração de senha revogam sessões no servidor.

Visitantes recebem somente sites com `publicado = true`. Além das conferências de cada rota, `aplicacao.ts` tem uma portaria global `onRequest` com **allowlist de caminhos**: uma escrita (POST/PUT/DELETE) em `/api/v1/...` que não esteja sob `/api/v1/auth/`, `/api/v1/me/`, `/api/v1/admin/`, `/api/v1/editor/geracao-ia`, `/api/v1/agenda/*` do piloto ou sob as três rotas de visitante (`/api/v1/sites/{endereco}/contato`, `/api/v1/sites/{endereco}/eventos`, `/api/v1/sites/{endereco}/assistant/messages`) exige papel de administradora e responde `403` para conta comum — falha fechada. Uma rota nova de escrita fora dessa lista é recusada antes de qualquer efeito; ler o caminho real na fonte antes de assumir que ela está aberta.

O token vem de:

```http
POST /api/v1/auth/login
```

O login aceita e-mail e senha, código enviado por e-mail ou Google OAuth. Contas comuns só são criadas depois da confirmação do endereço de e-mail. Cadastro, login por código e recuperação usam códigos temporários de uso único; códigos expiram em 10 minutos, aceitam até cinco tentativas e têm intervalo mínimo de 60 segundos para reenvio.

Solicitações de cadastro, login por código e recuperação respondem de forma equivalente para endereços existentes e inexistentes. Falhas no envio de código também não confirmam se o endereço possui conta. Alteração e recuperação de senha encerram as sessões anteriores e enviam uma notificação de segurança; o estado do código, a nova senha e a revogação de sessões são atualizados na mesma transação PostgreSQL durante a recuperação.

O Google OAuth é executado pelo backend com `state` de uso único, PKCE e e-mail Google verificado. Vincular uma identidade exige uma sessão Prumo ativa e o mesmo endereço de e-mail. O JWT não é colocado na URL: o callback cria um ticket curto e de uso único, trocado por sessão no backend.

No primeiro login de uma conta nova via Google, a interface oferece a criação de uma senha própria do Prumo usando um código enviado ao e-mail verificado. A senha do Google não é solicitada nem recebida. Depois de criada, a senha permite entrar pelo formulário de e-mail e senha sem autenticar no Google.

Sessões JWT expiram em duas horas. O banco guarda somente o hash do token, e a conta pode listar e revogar sessões individualmente.

Em desenvolvimento local, a administradora usa `ana@ana.com` / `dev123`. Fora do ambiente local, `ADMIN_EMAIL`, `ADMIN_PASSWORD` e o segredo JWT devem existir apenas em variáveis privadas do servidor.

No Render, a autenticação base permanece indisponível sem `ADMIN_PASSWORD` de pelo menos 16 caracteres e `JWT_SECRET` de pelo menos 32 caracteres. Cadastro e recuperação por e-mail exigem `BREVO_API_KEY` e `EMAIL_FROM`; OAuth exige `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. As rotas públicas continuam acessíveis sem login.

## 4. Controle de revisão

Toda alteração usa optimistic locking. O campo enviado é `revisaoEsperada`, com o número que a última leitura devolveu em `revisao`.

Exemplo:

```json
{
  "revisaoEsperada": 8,
  "conteudo": {},
  "publicado": false
}
```

Se a revisão atual for 8:
- grava;
- revisão passa para 9.

Se a revisão atual já for 9:
- não grava;
- retorna 409 antes de qualquer efeito.

Resposta:

```json
{
  "code": "CONFLITO_REVISAO",
  "message": "O portfólio mudou. Recarregue antes de salvar."
}
```

Não existe `details` com `expectedRevision`/`currentRevision`: o corpo de erro é `{ code, message }`. A mesma regra vale para `PUT /api/v1/me/sites/rascunho`, `POST /api/v1/me/sites/despublicar`, `PUT /api/v1/admin/comercial/sites/{endereco}` e `PUT /api/v1/me/assistant`.

## 5. Um documento por site

Não existem mais endpoints por parte do site. O documento inteiro (`conteudo.website`, com páginas, seções e componentes) entra e sai por:

```http
GET /api/v1/me/sites/rascunho?endereco=
PUT /api/v1/me/sites/rascunho?endereco=
```

Isso vale para:
- carregar tudo de uma vez;
- confirmar uma edição completa;
- sincronizar a interface após gravações.

A API **não** tem endpoint de campo isolado, e o editor reenvia exatamente o documento que recebeu. Daí o contrato de resposta ser campo a campo: campo fora do schema é conteúdo perdido no ida e volta. A fumaça compara o documento enviado com o devolvido, caminho a caminho, usando duas fontes que não passaram por schema nenhum (o site legado da administradora e o modelo Studio em JSON).

## 6. Vários sites da mesma conta

- `GET /api/v1/me/sites` lista os sites da conta com `endereco`, `revisao` e `publicado`;
- toda rota `/me/sites/*` aceita `?endereco=` e, sem ele, usa o site principal;
- `POST /api/v1/me/sites` cria (a administradora pode pedir `?modelo=studio`);
- o limite é `LIMITE_DE_SITES_POR_CONTA` = 5 para conta comum (a administradora não tem teto), conferido **no repositório, na mesma operação da criação**, para pedidos simultâneos não o ultrapassarem;
- o último site da conta não é removível (`409 ULTIMO_SITE`);
- site de outra conta responde como se não existisse (`404`), para não revelar existência.

## 7. Coleções dentro do documento

Cartões, itens de lista, galerias, carrosséis e produtos vivem dentro do documento, não em endpoints próprios. As regras que antes eram dos endpoints de coleção continuam válidas aqui:

- `id` único dentro da coleção — repetição é `400`;
- `cartao`, `container`, `colunas` e `grade` são os únicos tipos que aceitam `filhos`: até `LIMITE_DE_NIVEIS_DE_ELEMENTOS` = 3 níveis, `LIMITE_DE_FILHOS_POR_ELEMENTO` = 50 filhos por elemento e `LIMITE_DE_ELEMENTOS_POR_PAGINA` = 300 por página, senão `400 ELEMENTOS_INVALIDOS`;
- os mesmos números existem no editor (`frontend/sites-gerados/documento-do-site/modelo-site.ts`); mudar um exige mudar o outro;
- estrutura fora desses limites é recusada antes de gravar, nunca "limpa" o excesso.

## 8. Endereço público

- `endereco-publico.ts` normaliza e valida (3 a 60 caracteres);
- `GET /api/v1/me/sites/endereco/disponibilidade?desejado=` antecipa o slug;
- `PUT /api/v1/me/sites/endereco` aplica a troca e exige confirmação quando há consequência (`400 CONFIRMACAO_NECESSARIA`); endereço em uso é `409 ENDERECO_EM_USO`;
- os endereços anteriores aparecem na leitura do rascunho e na troca, nunca no salvamento;
- endereço de outra conta não é atribuível.

## 9. Publicar

Salvar e publicar são a mesma rota com decisões distintas: `publicado: false` só grava rascunho; `publicado: true` grava e põe no ar, sujeito a `ServicoAssinaturas` — `402 ASSINATURA_NECESSARIA` quando o plano não libera, `409 LIMITE_DE_PUBLICACAO` quando o teto de publicados foi atingido, `403 CONTA_SUSPENSA`/`SITE_SUSPENSO` e `403 RECURSO_NAO_INCLUSO` quando o site usa componente fora do plano. `POST /api/v1/me/sites/despublicar` retira do ar sem perder o rascunho.

## 10. Aparência e estado visual

Aparência global, estilo por seção, layouts, ícones, textos e elementos fazem parte do documento salvo por `PUT /api/v1/me/sites/rascunho`; não há endpoint próprio. O backend persiste configuração; responsividade (Desktop/Tablet/Celular) é decisão da interface. `sanitizar-estado-visual.ts` normaliza o que vem do editor antes de gravar.

## 11. Imagens

Não há upload gerenciado pela API: o documento guarda URL ou data URL. Isso é etapa intermediária — em definitivo o arquivo deve ir para storage e o banco guardar referência, não base64 em PostgreSQL.

## 12. Assistente

- rascunho e publicação são da conta: `GET`/`PUT /api/v1/me/assistant` (corpo com `revisaoEsperada`, `identidade`, `conhecimentos`, `fluxos`, `testes`, `enabled`), `POST /api/v1/me/assistant/publish`, `POST /api/v1/me/assistant/gerar-fluxos`;
- o laboratório testa sem publicar: `POST /api/v1/me/assistant/lab/message` e `/lab/tests`;
- a conversa pública é `POST /api/v1/sites/{endereco}/assistant/messages`;
- a resposta é determinística e não usa IA externa: seleciona blocos pelos fluxos ativos e segue suas conexões (`sim`/`nao`, `targetFlowId`), aplica o percentual mínimo ao resultado real da correspondência e usa o conteúdo do site somente com `usePortfolioKnowledge`;
- sem snapshot publicado, o chat público responde que o assistente não foi publicado;
- `matchScore` é pontuação do algoritmo, não probabilidade.

## 13. Assinatura e pagamento manual

O Pix é apenas instrução de pagamento: o sistema não consulta banco e não movimenta dinheiro. A conta precisa aceitar explicitamente a proposta antes de criar a solicitação. Depois do Pix, informa o nome do pagador, mas não pode confirmar o recebimento. A administradora confere o extrato e confirma; o repositório muda pagamento e assinatura na mesma transação. Aceite, aviso de pagamento e ativação são três eventos separados.

Cada confirmação acrescenta um ciclo da periodicidade contratada: 30 dias no plano mensal ou 365 dias no anual. Se ainda há acesso pago vigente, o ciclo é somado ao vencimento atual; se já venceu, começa na confirmação.

Vencimento bloqueia novas publicações, mas não apaga rascunho nem despublica conteúdo existente. Cortesia é autorização separada de receita. O contrato de solicitação e o campo `metodo` isolam a forma de pagamento, para que uma integração futura não altere a regra de acesso nem exija reconstruir as telas.

### Administração de contas e sites

Uma regra por assunto, em `backend/plataforma/administracao/servico-administracao.ts`: bloquear, desbloquear, revogar sessões, remover (lógico) e suspender site. O estado da conta (`ativo`/`bloqueado`/`removido`), a assinatura (situação financeira) e a publicação (site no ar) são independentes. A portaria pública é uma só, `ServicoAssinaturas.motivoDaSuspensao`: conta removida ou bloqueada vale acima de tudo, depois a suspensão do site, a suspensão da conta e, por fim, o acesso por data (cortesia, assinatura, período gratuito). Por isso desbloquear nunca libera assinatura vencida.

Remoção lógica exige justificativa de 5 a 300 caracteres e o e-mail da conta digitado. Retenção: a conta e os registros ficam guardados por 90 dias (`exclusaoDefinitivaApos`); a exclusão definitiva depois disso é manual, o sistema não apaga sozinho. A conta removida mantém o e-mail reservado (não dá para recadastrar com ele). Troca de plano pela administração só vale para quem já contratou, muda plano e valor daqui para frente, mantém o vencimento e nunca cria nem altera pagamento. Toda ação vai para `auditoria_comercial`, com a administradora, o alvo e a justificativa.

## 14. Infraestrutura e documentação

O diagnóstico administrativo separa o que foi medido do que não pode ser confirmado pela aplicação. Liveness, readiness, banco, leitura pública e métricas vêm do processo atual; deploy, backups e entrega final de e-mail podem aparecer como `nao_verificado`.

O inventário editável descreve componentes, provedores e responsabilidades, mas não deve receber credenciais, tokens, chaves ou endereços privados. Somente administradoras podem consultar e alterar essa configuração, e cada alteração entra na auditoria. A documentação técnica aparece na interface administrativa e o Swagger em `/docs` continua sendo gerado pelo contrato real das rotas.

## 15. Erros

Formato (`ErrorResponse#` no Swagger, usado por todo 4xx/5xx):

```json
{
  "code": "CODE",
  "message": "Mensagem legível."
}
```

Códicos por camada, medidos no código:

- validação e contrato: `VALIDATION_ERROR` — 400, `PAYLOAD_TOO_LARGE` — 413, `NOT_FOUND` — 404, `INTERNAL_ERROR` — 500;
- sessão e papel: `UNAUTHORIZED` — 401, `CREDENCIAIS_INVALIDAS` — 401, `CODIGO_INVALIDO` — 401, `FORBIDDEN` — 403, `MUITAS_TENTATIVAS` — 429, `AUTH_NOT_CONFIGURED` — 503, `MFA_INVALIDO`/`MFA_AGUARDAR`/`MFA_NAO_CONFIGURADO`, `TICKET_INVALIDO`, `GOOGLE_NAO_CONFIGURADO`;
- sites (mapa único `RESPOSTA_DO_ERRO_DE_SITE` em `aplicacao.ts`, o mesmo dos controladores): `PORTFOLIO_NAO_ENCONTRADO` — 404, `ULTIMO_SITE` — 409, `SITE_NAO_PERMITIDO` — 403, `LIMITE_DE_SITES` — 409, `LIMITE_DE_PUBLICACAO` — 409, `CONFLITO_REVISAO` — 409, `ENDERECO_INVALIDO` — 400, `ENDERECO_EM_USO` — 409, `CONFIRMACAO_NECESSARIA` — 400, `ELEMENTOS_INVALIDOS` — 400, `ASSINATURA_NECESSARIA` — 402, `RECURSO_NAO_INCLUSO` — 403, `CONTA_SUSPENSA` — 403, `SITE_SUSPENSO` — 403;
- contas e comercial (`mensagens` dos controladores administrativos): `CONTA_NAO_ENCONTRADA` — 404, `CONTA_PROTEGIDA` — 403, `CONTA_REMOVIDA` — 409, `JUSTIFICATIVA_INVALIDA` — 400, `CONFIRMACAO_INVALIDA` — 400, `SITE_NAO_ENCONTRADO` — 404, `SITE_JA_SUSPENSO`/`SITE_NAO_SUSPENSO` — 409, `PLANO_NAO_ENCONTRADO` — 404, `PLANO_JA_CONTRATADO` — 409, `SEM_ASSINATURA_CONTRATADA` — 409, `CONTA_NAO_PERMITIDA`, `CONTA_PROPRIA`, `CONTA_INATIVA`, `ADMINISTRADORA_PRINCIPAL`, `ULTIMA_ADMINISTRADORA`;
- autorização de edição: `AUTORIZACAO_JA_ATIVA` — 409, `AUTORIZACAO_NAO_ENCONTRADA` — 404, `AUTORIZACAO_JA_REVOGADA` — 409, `AUTORIZACAO_NECESSARIA` — 403, `PRAZO_INVALIDO` — 400;
- serviços e assistente: `TRANSICAO_INVALIDA` — 409, `SOLICITACAO_NAO_ENCONTRADA` — 404, `FLUXO_INVALIDO` — 400, `MUITAS_PERGUNTAS` — 429, `DOCUMENTACAO_INDISPONIVEL` — 503.

Um código novo de regra de site entra em `RESPOSTA_DO_ERRO_DE_SITE`, fora dos controladores, para uma rota sem tratamento próprio não responder 500 nem inventar código.

## 16. Banco

PostgreSQL já está conectado (`DATABASE_URL`, migrations em `backend/compartilhado/banco/migracoes/`). A migration `005-autenticacao-completa.sql` adiciona o estado de verificação de e-mail e as tabelas para códigos temporários, identidades Google, state OAuth e tickets de login.

Critérios que foram cumpridos antes de ligar o banco:

1. TypeScript do backend compila;
2. Swagger abre;
3. smoke passa;
4. CRUD passa;
5. autenticação passa;
6. 400/401/404/409 passam;
7. editor visual pode ser representado pelo contrato;
8. contrato não está mudando a cada execução.

Já implementado: modelo relacional, 36 arquivos de migration numerados de `001` a `041` (035–039 não existem; a numeração é medida, não contada), PostgreSQL e repository SQL.

Regras de estrutura, verificadas por ferramenta e não por memória:

- `npm run db:inventario` reproduz as migrations na ordem do runner e mede o schema (33 tabelas, 232 colunas, 33 PKs, 38 FKs, 6 UNIQUE, 34 CHECK, 27 índices). `npm run db:inventario:json` grava esse estado em `docs/gerados/inventario-banco.json` e **recusa** regravação enquanto houver problema estrutural aberto.
- Migration aplicada não se edita: `migracoes_aplicadas` guarda só o nome, sem checksum, então quem fecha essa porta é `npm run db:inventario:check` — o CI falha se o hash de qualquer arquivo mudar em relação ao baseline commitado. Precisa de mudança estrutural? Crie uma migration nova, versionada, testada isoladamente.
- Antes de gravar em qualquer ambiente, `npm run db:migrate:check` responde em que banco se está e o que falta aplicar, sem escrever (o cenário de CI exige que `migracoes_aplicadas` continue inexistente depois de rodá-lo).
- A dívida encontrada na medição — FK de largura divergente em `pagamentos.plano_id`, `pagamentos.cupom_codigo` sem FK, 18 FKs sem índice, um índice redundante, 5 enums sem CHECK, `midias` sem uso e `eventos_desempenho_site` sem poda — está registrada em `docs/gerados/inventario-banco.json` e descrita em `docs/BACKEND_ARCHITECTURE.md`. Não virou migration automática: mexer em coluna com dados exige medir homologação.

Pendente e medido: ainda não há teste que atravesse `RepositorioPlataformaPostgres` pelo HTTP — a suíte unitária roda sobre `RepositorioPlataformaEmMemoria`. Com banco real existem dois cenários no CI: `tests/steps/e2e/backend/sites-gerados/agendamento/encaixe-postgres-ci.mjs` (concorrência da agenda) e `tests/steps/e2e/backend/compartilhado/banco/migrations-postgres-ci.mjs`, que aplica as 36 migrations num PostgreSQL 16 descartável, confere que rodar de novo não reexecuta nada, compara o catálogo do servidor com o inventário estático e prova cada constraint pelo SQLSTATE da recusa (23505, 23514, 23503). O que continua em aberto é a jornada HTTP com PostgreSQL, não a estrutura.

## 17. Playwright

Os testes E2E já rodam em `tests/steps/e2e/` e nas features de `tests/features/` (`npm run test:e2e`, executado no CI). A interface de documentação tem cobertura própria: `tests/steps/e2e/backend/compartilhado/api/swagger-ui.spec.ts` compara o `/docs/json` servido com `docs/gerados/openapi.yaml` e confere no navegador os grupos, a busca, o deep link, os códigos de resposta, o schema e o exemplo pré-preenchido, além de exigir zero requisição para fora da origem; a CSP bloqueante do `/docs` é provada em `tests/steps/e2e/frontend/sites-gerados/monitoramento/desempenho-acesso.spec.ts`.

A suíte é medida, não contada de memória: `npm run test:inventario` classifica os 185 arquivos por natureza (25 unit-http, 54 unit-unidade, 62 playwright, 3 piloto-local, 1 piloto-neon, 2 postgres-ci, 1 carga, 35 sonda, 2 apoio), cruza cada citação de rota com o Swagger construído por `buildApp()` e grava o estado em `docs/gerados/inventario-testes.json`. `npm run test:inventario:check` é passo do CI e falha campo a campo quando o número se move; `test:inventario:json` recusa regravar o baseline com problema aberto. As falhas duras medidas hoje são zero (caso sem asserção, rota fora do Swagger, `.only`) e as lacunas ficam registradas: 2 escritas sem teste (`PUT /api/v1/me/sites/endereco`, `POST /api/v1/me/assinatura/cancelar`), 2 leituras sem teste (`GET /api/v1/auth/google`, `GET /api/v1/me/assinatura/campanha`), 18 arquivos que escrevem e não releem, 19 arquivos com skip e 25 rotas citadas por mais de três arquivos. A tabela completa está em `docs/BACKEND_ARCHITECTURE.md`.

A estrutura vigente separa features (Gherkin), passos, Page Objects (só UI), úteis e fixtures, com os mesmos módulos do código; ela está descrita em `AGENTS.md` (seção Testes) e no `README.md`.

POM é apenas para UI.


### Conta promovida à administração e cobranças anteriores
- O papel administrativo dá acesso integral aos recursos comerciais e à publicação, sem assinatura, proposta, QR Pix ou prazo pago obrigatório. As suspensões de segurança e as decisões administrativas explícitas continuam sendo respeitadas.
- Promover ou remover o papel revoga as sessões anteriores. Em operação autenticada com HTTP 401, a interface orienta a entrar novamente; não repete uma mutação automaticamente. A recuperação do rascunho local fica isolada pela conta e pelo endereço do site.
- Cobranças anteriores permanecem no histórico (inclusive para administradoras). A conta pode informar um Pix anterior realmente efetuado; uma cobrança não paga pode ser encerrada no Comercial com justificativa, sem marcar recebimento. Encerrar a última cobrança de uma proposta nunca paga cancela a proposta; uma assinatura paga e seu vencimento são preservados.
- Avisar um pagamento não ativa assinatura. A conferência administrativa exige aviso prévio e referência bancária verificada; a confirmação é atômica e não pode ser repetida. A conta comum vê a área da cobrança aberta sem precisar expandir um segundo menu.
- Meus sites e Comercial → Sites exibem o olho/Visitar na versão pública disponível. O link abre /p/:endereco em nova aba, sem editor; rascunhos e sites suspensos não recebem atalho de visita.

### Configuração comercial
- Novos planos e combos são cópias independentes de um plano pago e nascem indisponíveis para contratação; devem ser revisados antes da publicação.
- Vitrine: posição, destaque, cor e texto do botão são configuráveis. Planos indisponíveis não aparecem na página pública.
- Cupons: o servidor valida elegibilidade, período, tipo e valor do desconto. O valor aceito é recalculado antes de criar a cobrança. O desconto afeta a cobrança, não o valor recorrente; cobranças abertas não são recalculadas. Não é permitido gerar Pix de valor zero por cupom.
- Comunicações: regras por evento com e-mail, painel e dias configuráveis. Salvar a regra não dispara mensagens. Avisos automáticos de cobrança são omitidos quando há pagamento informado aguardando conferência. Variáveis são substituídas no servidor e escapadas no HTML.
- A configuração de campanha atual aceita uma campanha por vez. Os combos são ofertas com preço próprio; adicionais avulsos e integração Asaas permanecem fora deste fluxo.
- Uma nova cobrança registra as condições da oferta. A troca de plano, preço recorrente e limite de publicação só altera a assinatura após a confirmação do Pix. Cobranças antigas preservam a compatibilidade com o contrato anterior.
- Migrações 030 a 034 devem ser aplicadas e verificadas em homologação antes da publicação.
