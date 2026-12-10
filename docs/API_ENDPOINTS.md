# Endpoints — Prumo G3 API

Esta lista é gerada do Swagger realmente registrado (`npm run docs:inventario` mede 106 operações em 93 caminhos, 12 tags). Ela não descreve rotas previstas: uma linha que não exista em `docs/gerados/openapi.yaml` é defeito de documentação. A fumaça (`npm run validate:api`) falha se uma rota obrigatória sumir ou se uma rota legada de portfólio único voltar.

Base local:

```text
http://localhost:3333/api/v1
```

Swagger:

```text
http://localhost:3333/docs
```

Toda resposta traz `X-Request-Id` (aceita o enviado pelo cliente se for simples). O mesmo id aparece nos logs da requisição. `Auth` aqui é quem a rota exige: `Não` = pública, `Sim` = JWT da própria conta (a identidade nunca vem do corpo), `Administradora` = JWT com papel de administradora conferido a cada chamada.

Em desenvolvimento local, a administradora padrão usa `ana@ana.com` e `dev123`. Em produção, credenciais e segredo JWT são configurações privadas. Os códigos expiram em 10 minutos, aceitam até cinco tentativas e têm intervalo mínimo de 60 segundos para reenvio. OAuth usa state de uso único e PKCE; o ticket de login expira em 60 segundos.


## Health · 5 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| GET | `/api/v1/admin/documentacao-codigo` | Administradora | Índice de arquivos e declarações do código | 200 |
| GET | `/api/v1/admin/infraestrutura` | Administradora | Diagnóstico de infraestrutura (administradora) | 200 |
| GET | `/api/v1/health/ready` | Não | Readiness: verifica se a API está apta a receber requisições | 200 |
| GET | `/api/v1/health` | Não | Liveness: verifica se o processo da API está no ar | 200 |
| PUT | `/api/v1/admin/infraestrutura/configuracao` | Administradora | Atualiza o inventário da infraestrutura | 200 |

## Auth · 20 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| DELETE | `/api/v1/auth/account` | Sim | Exclui definitivamente a conta autenticada | 204 |
| DELETE | `/api/v1/auth/sessions/{id}` | Sim | Revoga uma sessão da conta | 204 |
| GET | `/api/v1/auth/google/callback` | Não | Recebe a resposta do Google OAuth | — |
| GET | `/api/v1/auth/google` | Não | Inicia o login com Google | — |
| GET | `/api/v1/auth/me` | Sim | Retorna a conta autenticada | 200 |
| GET | `/api/v1/auth/sessions` | Sim | Lista as sessões ativas da conta | 200 |
| PATCH | `/api/v1/auth/account` | Sim | Atualiza os dados da conta autenticada | 200 |
| POST | `/api/v1/auth/google/link` | Sim | Inicia a vinculação da conta Google autenticada | 200 |
| POST | `/api/v1/auth/google/session` | Não | Troca um ticket Google por uma sessão | 200/202 |
| POST | `/api/v1/auth/google/start` | Não | Prepara o login com Google | 200 |
| POST | `/api/v1/auth/login/code/verify` | Não | Valida o código de acesso | 200/202 |
| POST | `/api/v1/auth/login/code` | Não | Solicita um código para entrar | 202 |
| POST | `/api/v1/auth/login` | Não | Autentica uma conta com senha | 200/202 |
| POST | `/api/v1/auth/logout` | Sim | Encerra a sessão atual | 204 |
| POST | `/api/v1/auth/mfa/verify` | Não | Confirma o segundo fator administrativo | 200 |
| POST | `/api/v1/auth/password/forgot` | Não | Solicita a recuperação de senha | 202 |
| POST | `/api/v1/auth/password/reset` | Não | Redefine a senha com um código de e-mail | 200 |
| POST | `/api/v1/auth/register/verify` | Não | Confirma o cadastro e inicia uma sessão | 200 |
| POST | `/api/v1/auth/register` | Não | Solicita a criação de uma conta | 202 |
| PUT | `/api/v1/auth/password` | Sim | Altera a senha da conta autenticada | 200 |

## Sites · 15 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| DELETE | `/api/v1/me/sites/{endereco}` | Sim | Exclui um site da conta | 204 |
| GET | `/api/v1/admin/sites` | Administradora | Lista todos os sites da plataforma | 200 |
| GET | `/api/v1/exemplos` | Não | Lista os sites de exemplo | 200 |
| GET | `/api/v1/me/sites/endereco/disponibilidade` | Sim | Consulta se um endereço público pode ser usado | 200 |
| GET | `/api/v1/me/sites/rascunho` | Sim | Retorna o rascunho do site da conta autenticada | 200 |
| GET | `/api/v1/me/sites` | Sim | Lista os sites da conta autenticada | 200 |
| GET | `/api/v1/sites/{endereco}` | Não | Exibe um site publicado | 200 |
| GET | `/p/{endereco}` | Não | Página HTML de um site publicado | 200 |
| POST | `/api/v1/admin/sites/{id}/reativar` | Administradora | Reativa um site suspenso | 200 |
| POST | `/api/v1/admin/sites/{id}/suspender` | Administradora | Suspende um site | 200 |
| POST | `/api/v1/me/sites/despublicar` | Sim | Tira o próprio site do ar | 200 |
| POST | `/api/v1/me/sites` | Sim | Cria um novo site na conta | 201 |
| PUT | `/api/v1/me/sites/endereco` | Sim | Personaliza o endereço público do próprio site | 200 |
| PUT | `/api/v1/me/sites/exemplo` | Sim | Escolhe se o próprio site aparece na página de exemplos | 200 |
| PUT | `/api/v1/me/sites/rascunho` | Sim | Salva o rascunho e, se pedido, publica o próprio site | 200 |

## Desempenho · 5 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| GET | `/api/v1/admin/desempenho` | Administradora | Indicadores agregados da plataforma | 200 |
| GET | `/api/v1/me/desempenho/contatos/exportar` | Sim | Exporta encaminhamentos WhatsApp do próprio site em CSV | 200 |
| GET | `/api/v1/me/desempenho/exportar` | Sim | Exporta os pedidos encaminhados do próprio site em CSV | 200 |
| GET | `/api/v1/me/desempenho` | Sim | Indicadores do próprio site | 200 |
| POST | `/api/v1/sites/{endereco}/eventos` | Não | Registra interação anônima de site publicado | 204 |

## Contact · 3 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| GET | `/api/v1/me/contatos` | Sim | Lista as mensagens de contato recebidas pelo site | 200 |
| PATCH | `/api/v1/me/contatos/{id}` | Sim | Marca uma mensagem de contato como lida ou não lida | 200 |
| POST | `/api/v1/sites/{endereco}/contato` | Não | Envia uma mensagem pelo formulário de contato de um site publicado | 202 |

## Assistant · 7 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| GET | `/api/v1/me/assistant` | Sim | Retorna o rascunho do assistente da conta | 200 |
| POST | `/api/v1/me/assistant/gerar-fluxos` | Sim | Adiciona conversas a partir do portfólio | 200 |
| POST | `/api/v1/me/assistant/lab/message` | Sim | Testa uma mensagem no rascunho | 200 |
| POST | `/api/v1/me/assistant/lab/tests` | Sim | Executa os cenários do laboratório | 200 |
| POST | `/api/v1/me/assistant/publish` | Sim | Publica o rascunho do assistente | 200 |
| POST | `/api/v1/sites/{endereco}/assistant/messages` | Não | Conversa com o assistente publicado de um portfólio | 200 |
| PUT | `/api/v1/me/assistant` | Sim | Salva o rascunho do assistente | 200 |

## Editor · 2 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| GET | `/api/v1/editor/geracao-ia` | Sim | Consulta disponibilidade e cota mensal UTC de geração por IA | 200 |
| POST | `/api/v1/editor/geracao-ia` | Sim | Gera proposta editável por IA respeitando as cotas do plano e do ambiente | 200 |

## Assinatura · 8 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| GET | `/api/v1/me/assinatura/campanha` | Sim | Aviso vigente na área da conta | 200 |
| GET | `/api/v1/me/assinatura` | Sim | Mostra o plano, a situação e os pagamentos da própria conta | 200 |
| GET | `/api/v1/planos/campanha` | Não | Banner público vigente da vitrine | 200 |
| GET | `/api/v1/planos` | Não | Lista os planos pagos disponíveis para contratação | 200 |
| POST | `/api/v1/me/assinatura/cancelar` | Sim | Cancela a assinatura da própria conta | 200 |
| POST | `/api/v1/me/assinatura/cupom` | Sim | Simula desconto de um cupom sem criar cobrança | 200 |
| POST | `/api/v1/me/assinatura/pagamentos/{id}/informar` | Sim | Informa que o Pix foi realizado | 200 |
| POST | `/api/v1/me/assinatura/pagamentos` | Sim | Cria ou reutiliza uma solicitação de pagamento Pix | 200 |

## Comercial · 27 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| GET | `/api/v1/admin/comercial/auditoria` | Administradora | Lista o histórico das ações administrativas | 200 |
| GET | `/api/v1/admin/comercial/autorizacoes` | Administradora | Lista as autorizações de edição de todas as contas | 200 |
| GET | `/api/v1/admin/comercial/campanha` | Administradora | Consulta configuração da campanha | 200 |
| GET | `/api/v1/admin/comercial/clientes` | Administradora | Lista as contas comuns com plano, situação, acesso e pagamentos | 200 |
| GET | `/api/v1/admin/comercial/comunicacoes` | Administradora | Consulta regras de comunicação comercial | 200 |
| GET | `/api/v1/admin/comercial/cupons` | Administradora | Lista cupons configurados | 200 |
| GET | `/api/v1/admin/comercial/modalidades-pagamento` | Administradora | Consulta as modalidades de pagamento e preparação do Asaas | 200 |
| GET | `/api/v1/admin/comercial/pagamentos` | Administradora | Lista todas as cobranças e avisos de pagamento | 200 |
| GET | `/api/v1/admin/comercial/pix` | Administradora | Lê a configuração do Pix semiautomático | 200 |
| GET | `/api/v1/admin/comercial/planos` | Administradora | Lista os planos configuráveis | 200 |
| GET | `/api/v1/admin/comercial/servicos` | Administradora | Lista as solicitações de serviço de todas as contas | 200 |
| GET | `/api/v1/admin/comercial/sites/{endereco}` | Administradora | Lê o rascunho de um site com autorização de edição ativa | 200 |
| GET | `/api/v1/admin/comercial/visao-geral` | Administradora | Indicadores comerciais | 200 |
| POST | `/api/v1/admin/comercial/clientes/{id}/cortesia/revogar` | Administradora | Revoga o acesso cortesia | 200 |
| POST | `/api/v1/admin/comercial/clientes/{id}/cortesia` | Administradora | Concede acesso cortesia para publicar | 201 |
| POST | `/api/v1/admin/comercial/clientes/{id}/reativar` | Administradora | Reativa uma conta suspensa | 200 |
| POST | `/api/v1/admin/comercial/clientes/{id}/suspender` | Administradora | Suspende o acesso público aos sites da conta | 200 |
| POST | `/api/v1/admin/comercial/pagamentos/{id}/confirmar` | Administradora | Confirma um Pix recebido, registrando a referência bancária | 200 |
| POST | `/api/v1/admin/comercial/pagamentos/{id}/recusar` | Administradora | Recusa uma solicitação de pagamento | 200 |
| POST | `/api/v1/admin/comercial/planos` | Administradora | Cria plano ou combo indisponível a partir de plano pago | 201 |
| PUT | `/api/v1/admin/comercial/campanha` | Administradora | Configura campanha de banner e aviso da conta | 200 |
| PUT | `/api/v1/admin/comercial/comunicacoes` | Administradora | Configura eventos, mensagens e dias de envio | 200 |
| PUT | `/api/v1/admin/comercial/cupons` | Administradora | Cria ou atualiza cupom pelo código | 200 |
| PUT | `/api/v1/admin/comercial/pix` | Administradora | Configura o Pix semiautomático | 200 |
| PUT | `/api/v1/admin/comercial/planos/{id}` | Administradora | Altera um plano | 200 |
| PUT | `/api/v1/admin/comercial/servicos/{id}` | Administradora | Responde ou muda o status de uma solicitação de serviço | 200 |
| PUT | `/api/v1/admin/comercial/sites/{endereco}` | Administradora | Edita um site com autorização de edição ativa da dona | 200 |

## Users · 8 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| GET | `/api/v1/admin/administradores` | Administradora | Lista quem administra a plataforma | 200 |
| GET | `/api/v1/admin/usuarios/{id}` | Administradora | Detalha uma conta | 200 |
| GET | `/api/v1/admin/usuarios` | Administradora | Lista as contas com busca, filtros e paginação | 200 |
| POST | `/api/v1/admin/usuarios/{id}/plano` | Administradora | Troca o plano de uma conta com assinatura contratada | 200 |
| POST | `/api/v1/admin/usuarios/{id}/remover` | Administradora | Remove a conta (exclusão lógica) | 200 |
| POST | `/api/v1/admin/usuarios/{id}/revogar-sessoes` | Administradora | Encerra todas as sessões da conta | 204 |
| PUT | `/api/v1/admin/usuarios/{id}/papel` | Administradora | Marca ou desmarca uma conta como administradora | 204 |
| PUT | `/api/v1/admin/usuarios/{id}/status` | Administradora | Bloqueia ou desbloqueia uma conta | 204 |

## Servicos · 3 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| GET | `/api/v1/me/servicos` | Sim | Mostra os serviços previstos no plano e as solicitações da própria conta | 200 |
| POST | `/api/v1/me/servicos/{id}/cancelar` | Sim | Cancela uma solicitação de serviço ainda não atendida | 200 |
| POST | `/api/v1/me/servicos` | Sim | Solicita um serviço de design ou manutenção para um site da conta | 201 |

## Autorizacao · 3 operações
| Método | Endpoint | Auth | Objetivo | 2xx |
|---|---|---:|---|---|
| GET | `/api/v1/me/autorizacoes` | Sim | Lista as autorizações de edição concedidas pela própria conta | 200 |
| POST | `/api/v1/me/autorizacoes/{id}/revogar` | Sim | Revoga uma autorização de edição concedida pela conta | 200 |
| POST | `/api/v1/me/autorizacoes` | Sim | Concede à administração autorização para editar UM site, com prazo | 201 |

## Regras transversais

- **Sites da conta.** `GET /api/v1/me/sites` lista; as demais rotas `/me/sites/*` aceitam `?endereco=` e, sem ele, usam o site principal da conta. `POST /api/v1/me/sites` cria (aceita `?modelo=studio`); a conta nunca fica sem site (`409 ULTIMO_SITE` no último `DELETE`).
- **Leitura pública.** `GET /api/v1/sites/{endereco}` devolve somente o documento publicado — sem rascunho e sem o sinal de alterações não publicadas. `/p/{endereco}` é a página HTML.
- **Endereço.** `endereco-publico.ts` normaliza (3 a 60 caracteres); `GET /api/v1/me/sites/endereco/disponibilidade` antecipa o slug e `PUT /api/v1/me/sites/endereco` aplica a troca. Endereços anteriores voltam na leitura do rascunho e na troca, nunca no salvamento.
- **Publicar exige conta.** Fora de teste, publicar consulta `ServicoAssinaturas` (plano, cortesia, período gratuito, suspensão e limite de sites). Sem autorização: `402`/`409` conforme o caso.
- **Escrita com autorização de edição.** As rotas `/api/v1/admin/comercial/sites/{endereco}` só funcionam com grant ativo da dona para aquele site (`403 AUTORIZACAO_NECESSARIA`); cada acesso confere o grant de novo.
- **Contrato de resposta fechado.** Os schemas `2xx` declaram campo a campo. Um campo que o serviço devolva sem estar no schema é calado pelo serializador do Fastify, e as listas administrativas de serviços e autorizações têm asserção que pega os dois sentidos.
- **Contato do visitante.** `POST /api/v1/sites/{endereco}/contato` responde `202` também quando o campo-armadilha `empresa` vem preenchido (o robô não descobre a armadilha). Limites: 3 por IP em 10 minutos, 10 por IP por dia, 10 por site por hora, 30 por site por dia; só o resumo HMAC do IP é guardado; o aviso por e-mail à dona tem teto de 50 por dia e a mensagem continua salva depois dele. Não há captcha.
- **Telemetria.** `POST /api/v1/sites/{endereco}/eventos` é anônimo, aceita `origem` do enum e repete o mesmo `id` sem contar duas vezes; componente fora do site publicado não gera indicador.
- **Assistente.** `PUT /api/v1/me/assistant` exige `revisaoEsperada`, `identidade`, `conhecimentos`, `fluxos` e `testes`. Cada fluxo tem blocos de `pergunta`, `resposta`, `condicao` ou `ligacao`, com conexões `sim`/`nao` e `targetFlowId`. O `matchScore` devolvido é a pontuação real do algoritmo determinístico, não uma probabilidade. A conversa pública lê exclusivamente o snapshot publicado.

## Revisão otimista (contrato real)

Toda escrita de conteúdo ou configuração envia a revisão que a leitura devolveu:

```json
{
  "revisaoEsperada": 5,
  "conteudo": {},
  "publicado": false
}
```

Sucesso: `200` com a nova `revisao`. Conflito:

```http
409
```

```json
{
  "code": "CONFLITO_REVISAO",
  "message": "O portfólio mudou. Recarregue antes de salvar."
}
```

Não há `details.expectedRevision`: o corpo de erro é `{ code, message }` em toda a API.

## Status usados

- 200 — leitura/atualização; 201 — criação; 202 — aceito sem corpo (cadastro, aviso de pagamento, contato); 204 — sem corpo (logout, revogar sessões, evento de telemetria, excluir site);
- 400 — corpo/consulta fora do contrato; 401 — token ausente, inválido ou sessão revogada; 402 — publicação sem assinatura vigente;
- 403 — fora do papel ou sem autorização de edição; 404 — recurso inexistente (inclusive site de outra conta, para não revelar existência);
- 409 — conflito de revisão, endereço em uso, último site da conta, transição comercial inválida;
- 429 — limite de autenticação ou de contato; 503 — autenticação não configurada.

## Como conferir

```text
npm run docs:inventario      # operações, tags, descrições, contratos 2xx e citações de rota da documentação
npm run docs:openapi         # regrava docs/gerados/openapi.yaml a partir do Swagger registrado
npm run docs:openapi:check   # falha se o YAML estiver diferente do código
npm run validate:api         # fumaça HTTP real: rotas, isolamento, revisão, telemetria, administração
npx playwright test swagger-ui   # interface /docs: grupos, busca, deep link, schema, exemplo e CSP
```

`npm run docs:inventario` sai com `INVENTARIO_API_FALHOU` quando README, `AGENTS.md`, `docs/*.md` ou a tela de documentação técnica citam uma rota `/api/v1/...` que não existe no Swagger registrado. Na primeira vez que foi ligado encontrou sete citações mortas no README e um caminho errado na regra de allowlist; a única exceção declarada é `/api/v1/agenda/*`, pela lacuna em `docs/BACKEND_ARCHITECTURE.md`.
