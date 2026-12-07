# Regras da API — Prumo G3

## Guia rápido de API para a plataforma

A interface do Swagger está em `/docs`; seu servidor padrão é o ambiente que serviu a documentação. Utilize uma homologação com banco e credenciais isolados para enviar requisições de escrita. Os exemplos são fictícios; códigos de e-mail, revisões, endereços e identificadores devem ser obtidos das respostas reais da conta de teste.

- `/api/v1/me/*`: identidade obtida da sessão, acesso à própria conta; informe explicitamente o endereço quando a operação tratar de um site específico.
- `/api/v1/admin/*`: administração, com papel verificado no backend. Edição de site de outra conta exige autorização específica ativa.
- `/api/v1/portfolios/{endereco}`: consulta a versão pública do site, nunca o rascunho.
- As rotas do portfólio original (por exemplo `/api/v1/portfolio`, `/profile`, `/projects`) ficam no grupo **Legado**. Não servem para escolher o site de uma conta comum. Escritas legadas são exclusivas da administração.

### Exemplo completo: da conta até a publicação

| Ação | Requisição | Corpo ou entrada | Arquivo |
| --- | --- | --- | --- |
| Entrar | POST /api/v1/auth/login | JSON com email e password; concluir MFA quando solicitado | backend/autenticacao/controlador.ts |
| Listar sites | GET /api/v1/me/portfolios | Sem body; sessão autenticada | backend/site-publico/controlador-usuario.ts |
| Criar site | POST /api/v1/me/portfolios | Sem body; retorna 201 com o novo endereço | backend/site-publico/controlador-usuario.ts |
| Abrir editor | GET /api/v1/me/portfolio?endereco=meu-site | Sem body; backend verifica sessão e propriedade | backend/site-publico/controlador-usuario.ts |
| Salvar | PUT /api/v1/me/portfolio?endereco=meu-site | revisaoEsperada, conteudo completo retornado pelo GET (com a alteração), publicado=false | backend/site-publico/controlador-usuario.ts |
| Publicar | PUT /api/v1/me/portfolio?endereco=meu-site | Mesma estrutura, publicado=true, com revisão atualizada; autorização comercial | backend/site-publico/servico-usuario.ts |
| Visitar | GET /api/v1/portfolios/meu-site | Sem body ou JWT | backend/site-publico/controlador-usuario.ts |

A versão atual do rascunho é `revisao`; no PUT envie `revisaoEsperada`. Os campos em inglês `revision` e `expectedRevision` abaixo são o contrato legado. Não envie conteúdo parcial ou vazio na gravação agregada. A estrutura inteira vem do GET; o servidor valida o schema, limita a operação à conta autenticada e controla a concorrência. Salvar rascunho não publica. Publicar verifica também as condições comerciais.

### Evolução recomendada (não implementada)

Para novos recursos multissite, preferir nomes consistentes, escopo explícito do site e contratos de resposta tipados. Avaliar rotas canônicas por recurso (por exemplo /me/sites/{id}) somente após mapear clientes existentes, implementar compatibilidade e testar isolamento entre contas. Não renomear rotas em uso de forma abrupta. A documentação gerada indica o controlador de cada operação, campos, status e exemplos; respostas genéricas ainda exigem revisão individual do contrato.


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
backend/ (banco/ de cada módulo)
```

Com `DATABASE_URL`, a persistência é PostgreSQL. Sem ela, é memória (testes locais).

## 2. Leitura pública

Visualizar o portfólio nunca exige login.

São públicos:
- portfólio completo;
- perfil;
- conteúdo;
- projetos;
- experiência;
- aparência;
- estado visual necessário para renderização;
- configuração pública do assistente;
- mensagens do assistente.

## 3. Escrita autenticada

Criar, atualizar, remover ou reordenar exige JWT.

Header:

```http
Authorization: Bearer <token>
```

Na plataforma multiusuário, a sessão contém `usuarioId`, `papel` e `sessaoId`. Endpoints `/me/*` obtêm a identidade exclusivamente da sessão e não aceitam ID de outro usuário no body ou na URL. O logout e a alteração de senha revogam sessões no servidor.

Visitantes recebem somente portfólios com `publicado = true`. Contas comuns não podem usar os endpoints legados de escrita do portfólio da administradora.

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

Toda alteração usa optimistic locking.

Exemplo:

```json
{
  "expectedRevision": 8,
  "data": {}
}
```

Se a revisão atual for 8:
- grava;
- revisão passa para 9.

Se a revisão atual já for 9:
- não grava;
- retorna 409.

Resposta:

```json
{
  "code": "REVISION_CONFLICT",
  "message": "O portfólio foi alterado depois que esta edição começou.",
  "details": {
    "expectedRevision": 8,
    "currentRevision": 9
  }
}
```

Nenhum endpoint de escrita pode ignorar essa regra.

## 5. Documento agregado e APIs granulares

Existem dois níveis.

### Documento completo

```http
GET /api/v1/portfolio
PUT /api/v1/portfolio
```

Serve para:
- carregar tudo de uma vez;
- confirmar uma edição completa;
- sincronizar o front após gravações.

### Recursos específicos

Existem endpoints separados para:
- perfil;
- Home;
- Sobre;
- competências;
- formação;
- destaques;
- projetos;
- experiência;
- aparência;
- layouts;
- ícones;
- estilos de texto;
- elementos livres;
- layout do assistente;
- configuração/contextos do assistente.

Isso permite testar cada regra separadamente.

## 6. Projetos

Regras:
- ID precisa ser único;
- POST com ID existente retorna 409;
- GET/PUT/DELETE de ID inexistente retorna 404;
- ID da URL e ID do payload devem ser iguais;
- alteração exige revisão atual;
- ordenação deve conter exatamente todos os IDs atuais;
- ordem duplicada/incompleta retorna 400.

## 7. Experiência

Mesmas regras de coleção aplicadas a projetos:
- ID único;
- recurso precisa existir para update/delete;
- ID URL = ID body;
- revisão obrigatória;
- ordenação precisa representar exatamente a coleção atual.

## 8. Conteúdo editável

Conteúdos estruturados têm endpoints próprios.

Textos que o editor altera diretamente na página usam:

```http
GET /api/v1/content-blocks
PUT /api/v1/content-blocks
```

Cada texto deve usar uma chave estável.

A API não deve depender do texto visível como identificador.

## 9. Aparência

A aparência persistida contém:
- tema;
- idioma;
- cor principal;
- intensidade;
- espaçamento;
- formato da página;
- assinatura do rodapé.

Responsividade não é regra do backend.

O backend persiste configuração.

O front decide como ela se comporta em Desktop/Tablet/Celular.

## 10. Editor visual

Estado persistido:
- layouts por seção;
- ícones por seção;
- estilos de texto;
- elementos livres;
- ordem, visibilidade e conteúdo de seções simples de texto;
- posição do robô;
- posição do CTA.

Correspondência com o localStorage temporário está documentada em:

```text
docs/API_ENDPOINTS.md
```

Depois da integração, o servidor vira a fonte de verdade.

## 11. Foto

Na etapa sem storage:
- API aceita URL ou data URL temporária.

Endpoint:

```http
PUT /api/v1/profile/photo
```

Na arquitetura final:
- arquivo deve ir para storage;
- banco guarda referência/URL;
- não devemos persistir imagem base64 em PostgreSQL como solução definitiva.

## 12. Assistente

Mensagem pública:

```http
POST /api/v1/assistant/messages
```

Configuração:

```http
GET /api/v1/assistant/config
PUT /api/v1/assistant/config
```

Nesta fase:
- resposta é determinística e não usa IA externa;
- seleciona blocos pelos fluxos ativos e segue suas conexões;
- aplica o percentual mínimo configurado ao resultado real da correspondência;
- usa o conteúdo público do portfólio somente quando `usePortfolioKnowledge` está ligado;
- sem snapshot publicado, o chat público responde que o assistente não foi publicado;
- contexts legados são preservados para migração, mas não substituem os fluxos ativos.

## 13. Assinatura e pagamento manual

O Pix é apenas instrução de pagamento: o sistema não consulta banco e não movimenta dinheiro. A conta precisa aceitar explicitamente a proposta antes de criar a solicitação. Depois do Pix, informa o nome do pagador, mas não pode confirmar o recebimento. A administradora confere o extrato e confirma; o repositório muda pagamento e assinatura na mesma transação. Aceite, aviso de pagamento e ativação são três eventos separados.

Cada confirmação acrescenta um ciclo da periodicidade contratada: 30 dias no plano mensal ou 365 dias no anual. Se ainda há acesso pago vigente, o ciclo é somado ao vencimento atual; se já venceu, começa na confirmação.

Vencimento bloqueia novas publicações, mas não apaga rascunho nem despublica conteúdo existente. Cortesia é autorização separada de receita. O contrato de solicitação e o campo `metodo` isolam a forma de pagamento, para que uma integração futura não altere a regra de acesso nem exija reconstruir as telas.

### Administração de contas e sites

Uma regra por assunto, em `backend/administracao/servico-administracao.ts`: bloquear, desbloquear, revogar sessões, remover (lógico) e suspender site. O estado da conta (`ativo`/`bloqueado`/`removido`), a assinatura (situação financeira) e a publicação (site no ar) são independentes. A portaria pública é uma só, `ServicoAssinaturas.motivoDaSuspensao`: conta removida ou bloqueada vale acima de tudo, depois a suspensão do site, a suspensão da conta e, por fim, o acesso por data (cortesia, assinatura, período gratuito). Por isso desbloquear nunca libera assinatura vencida.

Remoção lógica exige justificativa de 5 a 300 caracteres e o e-mail da conta digitado. Retenção: a conta e os registros ficam guardados por 90 dias (`exclusaoDefinitivaApos`); a exclusão definitiva depois disso é manual, o sistema não apaga sozinho. A conta removida mantém o e-mail reservado (não dá para recadastrar com ele). Troca de plano pela administração só vale para quem já contratou, muda plano e valor daqui para frente, mantém o vencimento e nunca cria nem altera pagamento. Toda ação vai para `auditoria_comercial`, com a administradora, o alvo e a justificativa.

## 14. Infraestrutura e documentação

O diagnóstico administrativo separa o que foi medido do que não pode ser confirmado pela aplicação. Liveness, readiness, banco, leitura pública e métricas vêm do processo atual; deploy, backups e entrega final de e-mail podem aparecer como `nao_verificado`.

O inventário editável descreve componentes, provedores e responsabilidades, mas não deve receber credenciais, tokens, chaves ou endereços privados. Somente administradoras podem consultar e alterar essa configuração, e cada alteração entra na auditoria. A documentação técnica aparece na interface administrativa e o Swagger em `/docs` continua sendo gerado pelo contrato real das rotas.

## 15. Erros

Formato:

```json
{
  "code": "CODE",
  "message": "Mensagem legível.",
  "details": {}
}
```

Códigos principais:
- `VALIDATION_ERROR` — 400;
- `INVALID_ORDER` — 400;
- `RESOURCE_ID_MISMATCH` — 400;
- `CREDENCIAIS_INVALIDAS` — 401;
- `CODIGO_INVALIDO` — 401;
- `MUITAS_TENTATIVAS` — 429;
- `UNAUTHORIZED` — 401;
- `RESOURCE_NOT_FOUND` — 404;
- `REVISION_CONFLICT` — 409;
- `RESOURCE_ALREADY_EXISTS` — 409;
- `AUTH_NOT_CONFIGURED` — 503;
- `INTERNAL_ERROR` — 500.

## 15. Banco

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

Já implementado: modelo relacional, migrations, PostgreSQL e repository SQL.

Pendente: testes de integração com banco.

## 16. Playwright

Os testes E2E já rodam em `tests/e2e/` (`npm run test:e2e`, executado no CI).

A estrutura abaixo, separando API e UI, continua sendo o destino planejado e ainda não foi criada.

Estrutura planejada:

```text
playwright/
├─ features/
│  ├─ api/
│  └─ ui/
├─ steps/
│  ├─ api/
│  └─ ui/
├─ pom/
│  └─ ui/
├─ utils/
│  ├─ api/
│  ├─ auth/
│  ├─ data/
│  └─ evidence/
└─ fixtures/
```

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
