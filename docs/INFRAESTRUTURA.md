# Infraestrutura, monitoramento e recuperação

Documento único de operação. Nada aqui contrata serviço novo: o que depende de infraestrutura paga está marcado como **proposta**.

## 1. Como está hoje

| Peça | Situação |
| --- | --- |
| Homologação | Render Web Service `g3-api-hml` (plano Free, branch `dev`, deploy após checks de CI), descrito em `render.yaml`; https://g3-api-hml.onrender.com |
| Banco | PostgreSQL no Neon, `DATABASE_URL` (pooled) na aplicação e `DATABASE_URL_UNPOOLED` nas migrations |
| E-mails | Brevo, com timeout de 15 s; falha vira `EMAIL_INDISPONIVEL` sem derrubar o resto |
| Produção | Render Web Service `prumog3` (plano Free, branch `main`, deploy após checks de CI); https://prumog3.onrender.com |

Configuração dos dois serviços verificada em 07/12/2026. O fluxo oficial utiliza GitHub Actions e Render, sem Vercel. O dashboard do Render é a referência operacional; a separação das conexões Neon **não existe**: a responsável informou em 08/12/2026 que homologação e produção usam o mesmo banco. O código não tem prefixo nem schema por ambiente (as tabelas têm os mesmos nomes), então um deploy da `dev` roda `db:migrate` e grava no banco que a produção lê. Enquanto isso não for separado, não há teste com gravação em homologação e a promoção para `main` fica bloqueada.

### Fluxo da aplicação e arquivos responsáveis

Navegador → React/TypeScript → API REST Fastify no Render → serviço de negócio → repositório → PostgreSQL no Neon. O mesmo serviço web entrega os arquivos compilados do frontend e a API. O navegador nunca acessa SQL nem segredos diretamente.

| Etapa | Arquivo responsável |
| --- | --- |
| Carregar o site autorizado antes de montar o editor | `frontend/compartilhado/App.tsx` e `frontend/plataforma/autenticacao/sessao.ts` |
| Autenticação JWT e sessão ativa | `backend/compartilhado/aplicacao.ts` e `backend/plataforma/autenticacao/controlador.ts` |
| Leitura e gravação autenticadas | `backend/sites-gerados/publicacao/controlador-usuario.ts` |
| Propriedade, rascunho, regras de publicação | `backend/sites-gerados/publicacao/servico-usuario.ts` e `backend/plataforma/assinaturas/servico-assinaturas.ts` |
| Persistência e revisão | `backend/compartilhado/banco/repositorio-plataforma.ts` |
| Build, inicialização e migrations | `package.json`, `render.yaml`, `backend/compartilhado/servidor.ts`, `backend/compartilhado/banco/migracoes/executar.ts` |
| Estado atual, métricas e guia interno | `frontend/plataforma/administracao/abas/AbaInfraestrutura.tsx`, `frontend/plataforma/administracao/DocumentacaoTecnica.tsx`, `backend/compartilhado/controlador-saude.ts` |

O GET `/api/v1/me/sites/rascunho` verifica a sessão e consulta o site do usuário antes de o frontend montar o editor. O PUT revalida sessão, contrato e escopo da gravação; publicar também exige autorização comercial e controle de revisão. Centralizar autenticação adicional em hooks de rotas protegidas é uma proposta de melhoria, não uma alteração implementada aqui.

Observação: o plano Free do Render hiberna o serviço após inatividade, então a primeira visita depois de um tempo parado demora (partida a frio). Isso não é falha, mas é indisponibilidade percebida.

## 2. Saúde: liveness, readiness e diagnóstico

- `GET /api/v1/health` — **liveness**: o processo responde. Não consulta o banco. É o `healthCheckPath` do Render; manter assim evita reiniciar o serviço só porque o Neon engasgou.
- `GET /api/v1/health/ready` — **readiness**: confere o banco em até 3 s (`200` ou `503`). Use este no monitor externo.
- `GET /api/v1/admin/infraestrutura` — diagnóstico da administradora (aba Infraestrutura). Mostra só o que foi medido; o resto vem **"Não verificado"** (último deploy, backups, entrega real de e-mails).
- `PUT /api/v1/admin/infraestrutura/configuracao` — salva o inventário descritivo e editável da infraestrutura. A migration `019-inventario-infraestrutura.sql` persiste os componentes sem credenciais ou endereços privados; cada mudança entra na auditoria comercial.
- A mesma aba apresenta a documentação técnica da stack e incorpora o Swagger real servido em `/docs`.
- Limitação conhecida: com o banco fora, a aba Infraestrutura não abre, porque a sessão é conferida no banco. Nesse caso vale o `health/ready` do monitor externo.
- Incidentes e taxa de erros ficam na memória do processo: reiniciar zera.

## 3. Monitoramento externo (proposta, não contratado)

Um processo parado não se enxerga sozinho. Proposta: um monitor gratuito de terceiros (por exemplo UptimeRobot ou Better Stack, planos gratuitos) chamando a cada 5 minutos `/api/v1/health/ready` e `/p/ana`, com alerta por e-mail. Custo estimado: zero nos planos gratuitos (confirmar limites na página do fornecedor antes de configurar). Não depende do Render.

## 4. CI/CD

- Hoje o GitHub Actions (`api-validation.yml`) roda em push/PR para `main` e `dev` seis jobs: `contratos-e-unitarios` (build, smoke da API, OpenAPI, inventários, segurança, unitários e pilotos de agenda), `e2e-funcional` (a regressão Playwright inteira em 4 fatias paralelas com `--shard`), `e2e-comercial-e-sessoes` (regra real de publicação e MFA), `migrations-postgres`, `agenda-postgres` e o gate final `api`, que só passa se todos os anteriores terminarem com sucesso (cancelado ou ignorado reprova). A divisão existe porque a suíte única estourou o teto de 30 minutos quando o runner ficou ~2x mais lento (E2E medido: 17 min numa rodada, mais de 24 min nas seguintes; testes unitários 63 s → 145 s no mesmo intervalo). O SonarCloud roda como GitHub App, fora deste arquivo.
- O Render está configurado com *After CI Checks Pass* nos dois serviços, verificado em 07/12/2026. DEV → CI → homologação no Render → validação QA → merge MAIN → CI → produção no Render. Confirmar o commit publicado e health/readiness após cada deploy; CI verde não comprova CD concluído.
- Separação homologação × produção (checklist pendente de confirmação das conexões e segredos): serviço próprio, projeto/branch Neon próprios, `DATABASE_URL`, `JWT_SECRET`, `ADMIN_PASSWORD` e `BREVO_API_KEY` distintos, nenhum segredo repetido entre ambientes.

## 5. Migrations e rollback

- Migrations são só para frente e **aditivas** (colunas e tabelas novas, constraint ampliada). Rodam no `startCommand` (`npm run db:migrate && npm start`); se falharem, o deploy não sobe e o Render mantém a instância anterior.
- Compatibilidade na troca de versão: as migrations 018 e 019 só atualizam textos comerciais originais e criam o inventário de infraestrutura. O código anterior ignora a nova tabela e continua funcionando com o esquema novo.
- Antes de rodar migration em homologação ou produção, `npm run db:migrate:check` com a URL do alvo: ele responde em qual banco se está (`AMBIENTE | banco=...`) e o que falta, sem escrever — inclusive sem criar `migracoes_aplicadas`.
- A estrutura esperada é um arquivo commitado: `docs/gerados/inventario-banco.json`, gerado por `npm run db:inventario:json`. O CI roda `npm run db:inventario:check` e `tests/steps/e2e/backend/compartilhado/banco/migrations-postgres-ci.mjs` (PostgreSQL 16 descartável), então editar uma migration já aplicada ou divergir do banco real falha antes do deploy.
- Nunca rodar migration destrutiva em produção. Reversão manual de cada migration está nos comentários do próprio arquivo.
- **Rollback da aplicação:** Render → serviço → *Deploys* → escolher o deploy anterior → *Rollback*. O banco não volta junto; por serem aditivas, as migrations não impedem o código antigo.

## 6. Backups e recuperação do banco

- Os backups são do Neon (histórico de restauração por ponto no tempo; a janela depende do plano e deve ser conferida no painel). A aplicação não consegue consultá-los: aparecem como "Não verificado".
- Procedimento de recuperação: no Neon, criar um **branch** a partir do ponto no tempo desejado → validar os dados no branch → só então trocar `DATABASE_URL` do serviço para o branch e reiniciar.
- **Teste de restauração:** não executado (sem acesso ao Neon nesta máquina). Deve ser feito em um branch de teste autorizado, nunca na produção, e registrado aqui com data e resultado.
- Retenção de contas removidas: 90 dias guardadas sem acesso; exclusão definitiva é manual e depois dos 90 dias. Auditoria e registros financeiros não expiram.

## 7. Continuidade das publicações

**Dependências da entrega pública hoje:** navegador → Render (Fastify, também serve o HTML e os arquivos) → Neon. A página `/p/:endereco` e a API `/api/v1/sites/:endereco` leem o banco, e a portaria (conta, site, assinatura, período gratuito) é calculada a cada visita. Se o Render **ou** o Neon cair, todos os sites caem juntos.

**Já garantido (testado):** a publicação é uma transação única (rascunho e versão publicada mudam juntos, com checagem de revisão); se a gravação falhar, conflitar ou for recusada, a última versão válida continua no ar (`tests/steps/unitario/backend/sites-gerados/publicacao/publicacao-atomica.test.mjs`).

**Evolução incremental proposta (não implementada, sem contratação):**
1. Ao publicar, gerar um **snapshot** imutável (JSON/HTML da versão) com `validoAte` calculado a partir do vencimento da assinatura ou do período gratuito.
2. Guardar mídia e snapshots em armazenamento de objetos (Cloudflare R2 é a opção avaliada) e servir por CDN (Cloudflare).
3. Um manifesto de estado por site (`ativo`/`suspenso`/`removido` + `validoAte`) atualizado pelo backend a cada bloqueio, remoção, suspensão, vencimento ou pagamento.

**Política de invalidação e expiração (obrigatória antes de qualquer cache):**
- Nada é servido além do `validoAte` do snapshot, nem indefinidamente.
- Bloqueio, remoção, suspensão e vencimento disparam invalidação imediata (purge por URL/tag) e atualização do manifesto.
- **Falha fechada:** se a borda não conseguir confirmar o estado do manifesto por mais de 24 h, serve a página neutra, não o conteúdo.
- Hoje **nenhum cache de conteúdo publicado** é habilitado.

**Funcionalidades dinâmicas:** contato e assistente dependem do backend. Quando ele estiver fora, o site publicado deve mostrar a mensagem de indisponibilidade e oferecer WhatsApp/e-mail, sem quebrar a página.

**Custo estimado (valores de referência; confirmar nas páginas de preço, pois mudam):** monitor externo gratuito, R$ 0; Cloudflare CDN no plano gratuito, R$ 0; R2 tem cota gratuita mensal de armazenamento e operações e saída de dados sem tarifa, então para o volume atual tende a zero; o único custo provável é tirar o Render do plano Free para evitar hibernação (ordem de US$ 7/mês no plano inicial). Nada disso foi contratado.

## 8. Pagamento: manual agora, provedor depois

O fluxo ativo continua sendo Pix manual. A pessoa aceita a assinatura, a plataforma gera a cobrança e, depois do Pix, a pessoa informa o nome do pagador. A administradora só confirma depois de conferir o recebimento no banco. Não existe consulta bancária, assinatura automática nem webhook ativo. O sistema acrescenta um ciclo conforme a periodicidade contratada: 30 dias no mensal e 365 dias no anual.

**Evolução proposta, ainda não habilitada:** integrar um provedor que ofereça Pix, cartão, boleto, assinaturas e webhooks. O Asaas é o candidato inicial porque atende esse conjunto em uma única API, mas a escolha só deve ser confirmada depois de testar conta sandbox, tarifas, prazo de liquidação, estornos e suporte.

Implementação mínima quando houver conta e credenciais de homologação:

1. Criar ou reutilizar o cliente no provedor sem duplicar cadastro.
2. Criar cobrança ou assinatura com o `pagamento.id` em `externalReference`; guardar os identificadores do provedor em `referenciaExterna`.
3. Receber webhooks em uma rota pública própria, validar um token exclusivo do webhook e persistir o identificador do evento antes de processá-lo.
4. Tratar reenvios de forma idempotente: o mesmo evento ou pagamento nunca pode conceder acesso duas vezes.
5. Liberar o ciclo somente após evento de pagamento realmente recebido/confirmado; criação de cobrança ou assinatura não significa pagamento.
6. Reutilizar a transição atômica de pagamento e assinatura já existente, mantendo a confirmação manual como alternativa enquanto a integração estiver em homologação.
7. Cobrir pagamento, atraso, cancelamento, estorno, chargeback e falha temporária com testes de API antes de ativar em produção.

Segredos necessários no ambiente futuro: chave de API do provedor e token de autenticação do webhook, diferentes entre homologação e produção. O token do webhook não deve ser a própria chave da API. Nenhum segredo deve ir para o frontend ou para o repositório.


## Documentação do código na central administrativa

A aba Documentação técnica foi substituída por um manual de 11 capítulos e uma referência navegável dos arquivos de frontend, backend, migrations, configurações e testes. A referência é gerada pelo script `backend/compartilhado/validacao/gerar-documentacao-tecnica.mjs` antes do build da API, com metadados do compilador TypeScript (declarações, parâmetros, linhas, importações e chamadas identificadas) e referências HTTP/SQL. Não inclui o conteúdo literal dos arquivos, credenciais ou dados de contas. O arquivo gerado não entra no bundle público.

- `npm run docs:codigo`: gera o índice no backend de origem e compilado.
- `npm run docs:codigo:check`: detecta índice de origem desatualizado.
- `GET /api/v1/admin/documentacao-codigo`: consulta exclusiva da administradora (401 sem sessão, 403 para conta comum, 503 quando o índice está indisponível). Resposta sem cache.
- `DocumentacaoTecnica.tsx`: capítulos, busca por módulo/arquivo/função/rota, explicações das rotinas principais e links para o código no GitHub. Quando o Render informa o commit, os links apontam para aquela revisão.
- O índice automático não equivale à revisão semântica de todas as linhas, nem à aprovação dos testes identificados. As descrições gerais complementam as explicações manuais. Swagger permanece separado para o contrato HTTP.

### Modalidades de pagamento — preparação do Asaas

Comercial → Pagamentos → Configurar pagamentos separa Pix manual (operacional) da preparação do Asaas. A consulta administrativa `GET /api/v1/admin/comercial/modalidades-pagamento` informa somente o ambiente e a presença das variáveis privadas `ASAAS_AMBIENTE` (sandbox ou producao), `ASAAS_API_KEY` e `ASAAS_WEBHOOK_TOKEN`. Esses nomes são o contrato interno de preparação; os valores nunca são retornados. A presença não comprova conexão. A modalidade automática permanece desabilitada mesmo com as variáveis informadas. Não há criação de checkout, cobrança, webhook ou ativação financeira nesta etapa. O Pix existente e o fluxo de conciliação não mudam.

Próxima etapa: homologar integração em Sandbox, criação de checkout por cobrança e vínculo de identificadores, webhook autenticado com deduplicação, conciliação de valores/conta/plano, expiração e cancelamento. Só permitir ativação após validação e autorização explícita. Documentação oficial: https://docs.asaas.com/docs/checkout-asaas e https://docs.asaas.com/docs/sandbox.

### Segurança e desempenho do acesso

As respostas privadas da API usam Cache-Control: no-store. Documentos HTML recebem CSP mínima (object-src 'none'; base-uri 'self'; frame-ancestors 'self') e política de scripts em Report-Only, sem coleta remota de relatórios. A política de scripts ainda não é aplicada de forma bloqueante devido ao protótipo legado. Comercial e quadro do Assistente são carregados sob demanda; o quadro permanece montado após a primeira abertura. Regressão local: 4 cenários existentes de sessão/assistente aprovados e novo cenário de desempenho aprovado no reteste após correção do seletor. Amostra local com repositório em memória: tela de login 377 ms, entrada até editor 2075 ms, abertura do assistente 548 ms. Esses tempos não representam latência do Neon ou Render. Migração de sessão para cookies HttpOnly, CSP completa, 2FA administrativo e medições em homologação continuam pendentes.

### Reforço de CSP, sessões entre abas e carga local

CSP bloqueante para scripts de mesma origem apenas e sem manipuladores inline nos documentos React e fallback da SPA. Protótipo legado e Swagger permanecem com CSP mínima e diagnóstico de scripts. O editor aceita mensagens do assistente apenas do iframe correspondente. A saída ou substituição da sessão compartilhada limpa a sessão antiga em outras abas; o servidor mantém a revogação. Regressão inicial 10/10 PASS, reteste de sessão e acesso 3/3 PASS, reteste final de CSP 1/1 PASS. Última amostra local: tela 403 ms, entrada até editor 1573 ms, assistente 506 ms. Carga pública local: 14 cenários, 10 e 30 concorrentes, 2 s por etapa, 28 etapas aprovadas, p95 máximo 288 ms, 0% de erros; não é teste de capacidade do Render/Neon. Homologação: nove consultas HTTP 200, HTML 315–698 ms, health 301–320 ms, readiness 347–694 ms. Migração HttpOnly, 2FA administrativo, carga autenticada e métricas privadas seguem pendentes.

### Sessão HttpOnly — implantação gradual

O backend aceita explicitamente `X-Prumo-Session: cookie` nas rotas de emissão de sessão. Em vez de devolver o JWT no JSON, devolve `tokenType: Cookie`, `sessionId`, `expiresAt` e `usuario`. O cookie é HttpOnly, SameSite=Strict e dura duas horas; fora do desenvolvimento local é Secure e usa prefixo __Host-. Requisições privadas nesse modo exigem também X-Prumo-Session-Id, correspondente à sessão autenticada, para impedir que uma aba antiga use o cookie de outra conta. A API rejeita origens diferentes, solicitações cross-site e mistura de Bearer com o transporte por cookie. Sem o cabeçalho explícito, o cookie não autentica nenhuma operação. Logout revoga no banco e expira o cookie. O contrato Bearer continua funcionando para integrações existentes.

A interface React e a ponte do assistente reconhecem a referência não secreta da sessão. O piloto é habilitado no build por VITE_PRUMO_SESSAO_HTTP=true, somente com frontend e API na mesma origem. Sem essa opção, novos logins ainda usam Bearer; sessões antigas podem continuar até vencer. O piloto não representa ativação em homologação ou produção. Validação HTTPS real, login Google e código por e-mail pela interface, regressão integral, CSP do protótipo legado e 2FA administrativo ainda são requisitos antes da migração padrão.

### Ampliação dos testes de segurança e carga autenticada

Piloto HttpOnly: senha, código de acesso por e-mail (interface local com envio simulado) e troca de ticket Google (provedor simulado) aprovados. A suíte unitária completa passou 423/423 após corrigir a montagem isolada do teste de leitura do protótipo (carrega os auxiliares reais de autenticação). Carga autenticada local: duas contas independentes, 270 consultas GET /api/v1/auth/me, concorrências 10/30/50, p95 48/170/166 ms, zero erros, isolamento e revogação seletiva aprovados. Não representa capacidade de produção. Os dois scripts inline do protótipo foram separados em arquivos da mesma origem para estender CSP bloqueante ao assistente; Swagger permanece em diagnóstico. Piloto HTTP continua desativado por padrão até validação HTTPS, OAuth e e-mail reais em homologação. 2FA administrativo continua pendente.

Reteste com CSP bloqueante no protótipo: 8/8 testes unitários direcionados e 5/5 E2E (assistente, publicação, login e código de e-mail). Tempos locais desta amostra: login visível 378 ms, entrada no editor 1707 ms, assistente 538 ms. A execução CI anterior 47527817140 tinha 420/421 unitários aprovados; a correção do teste isolado foi validada na suíte completa local. Novo CI a confirmar.

### Segundo fator administrativo (piloto TOTP)

O backend pode exigir autenticação em dois fatores para todas as contas administradoras, independentemente de senha, código por e-mail ou Google. O primeiro fator devolve HTTP 202 e um desafio aleatório de cinco minutos, sem JWT nem cookie novo. A confirmação usa TOTP de seis dígitos, passo de 30 segundos e tolerância de um passo para diferença de relógio. A migração 025 cria a tabela mfa_administrativa, com hash do desafio, limite de cinco tentativas, consumo atômico e último passo aceito para impedir reutilização. Sessões administrativas anteriores sem confirmação MFA deixam de ser aceitas enquanto a política estiver habilitada. Contas comuns continuam com o fluxo existente. A tela de login mostra a etapa do autenticador; a sessão final mantém o transporte escolhido (HttpOnly ou Bearer).

Implantação controlada: AUTH_MFA_ADMIN_OBRIGATORIA=true ativa a política; AUTH_MFA_ADMIN_SEGREDOS contém um objeto JSON privado que associa o UUID de cada administrador a um segredo Base32 individual de pelo menos 160 bits. Não colocar valores no repositório, navegador, logs ou documentação. Não usar o vetor público dos testes em ambientes reais. Antes de ativar: aplicar e validar a migração em homologação, provisionar cada autenticador por canal seguro, testar recuperação/revogação e acesso de todas as contas administrativas. Sem segredo válido, o acesso administrativo falha fechado (503); desafio ativo não pode ser substituído por outro até consumir ou expirar, inclusive após recarregar a página. O piloto não oferece autoenrollment nem códigos de recuperação. Não ativado no Render nesta rodada; PostgreSQL real não exercitado pelos testes em memória. Alterações de papéis continuam revogando as sessões anteriores.

A validação do piloto foi incluída no CI existente, sem novos workflows, com contas descartáveis e segredo público exclusivo de teste. O CI do commit anterior cda11ab (execução 47528482437) terminou com sucesso. Os 19 testes direcionados de autenticação e MFA passaram localmente. Contrato OpenAPI atualizado.

Reteste final do piloto MFA: 1/1 E2E aprovado no Chromium com HttpOnly (código inválido, código correto, Comercial protegido); 427/427 testes unitários da suíte completa aprovados. O primeiro E2E falhou apenas no seletor exato do campo de senha e passou após ajuste. A execução CI do novo commit e a migração PostgreSQL em homologação ainda não foram verificadas.

### Recuperação administrativa e rotação do segundo fator

O desafio de MFA aceita código de recuperação de 128 bits (32 caracteres hexadecimais, com hífens opcionais), somente após autenticação primária. O operador provisiona hashes SHA-256 dos códigos aleatórios individuais na variável privada AUTH_MFA_ADMIN_RECUPERACAO_HASHES (JSON por UUID de administrador, até 20 hashes por conta); os códigos originais devem ser entregues ao titular por canal seguro e armazenados offline. Não reutilizar códigos entre contas, não enviar por e-mail e não versionar valores. A migração 026 cria mfa_recuperacao_consumida; a transação bloqueia a linha do desafio, incrementa o mesmo contador de tentativas do TOTP e consome o código uma única vez. A assinatura da versão do segredo TOTP é conferida nas sessões administrativas: remover ou trocar o segredo invalida sessões da versão anterior enquanto a política MFA estiver ativa. Após perda do dispositivo, usar um código de recuperação, solicitar reprovisionamento seguro e substituir também os hashes restantes. O piloto ainda não oferece autoenrollment nem geração de códigos pela interface.

CSP de scripts bloqueante estendida ao Swagger: script-src 'self'; script-src-attr 'none'; mantém a política base já aplicada a todos os documentos. Trata-se de proteção de scripts, não de uma política completa de restrição de todas as origens de imagens, estilos e conexões.

Validação: 5/5 testes específicos de MFA e 428/428 unitários da suíte completa aprovados localmente, incluindo recuperação concorrente, rejeição de reutilização e invalidação por rotação. OPENAPI_SYNC_OK. Homologação consultada somente por leitura: HTML 700 ms, health 314 ms, readiness 1627 ms, Swagger 349 ms; todos HTTP 200. Amostras individuais, não representam carga sustentada. Ativação dos pilotos reais depende de provisionamento individual, verificação HTTPS/Google/Brevo e validação de migrações PostgreSQL; métricas privadas ainda não verificadas.

Reteste final: 4/4 E2E aprovados, incluindo Swagger com CSP bloqueante, login, segundo fator e recuperação pela interface. A compilação inicialmente encontrou fechamento JSX e tipagem do novo parâmetro booleano, corrigidos antes do reteste. Medição local final: tela de login 3251 ms, entrada no editor 1793 ms, assistente 570 ms; a variação no login exige monitoramento, não é prova de melhora sustentada. Os avisos de chunks maiores que 500 kB permanecem. CI e deploy deste commit a confirmar.
