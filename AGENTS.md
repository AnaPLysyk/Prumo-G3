# AGENTS.md

Contrato permanente de desenvolvimento do repositório `ana-portifolio`.

## Objetivo do Projeto

Este projeto é o portfólio profissional real da Ana e evolui incrementalmente para uma plataforma multiusuário. A página inicial continua sendo o portfólio da administradora; cada conta comum possui dados, sessão e endereço público próprios. O código também tem finalidade didática: deve ser possível ler, entender, explicar e aprender com ele.

Não trate este projeto como sistema enterprise complexo.

## Antes de Alterar

Antes de qualquer mudança:

1. Leia a estrutura atual do projeto.
2. Leia `README.md`.
3. Leia os documentos em `docs/`.
4. Leia `package.json`.
5. Entenda frontend, API, backend, persistência e testes.
6. Não comece criando arquivos: primeiro investigue.

## Prioridade

O objetivo principal é colocar o portfólio em funcionamento completo rapidamente, sem destruir ou reescrever o que já funciona.

Ordem de prioridade:

funcionalidade > estabilidade > simplicidade > clareza > didática > abstrações sofisticadas

Não fazer engenharia excessiva.

## Frontend Protegido

O frontend visual já passou por muitas rodadas de refinamento. A aparência atual é baseline aprovada.

Não pode:

- redesenhar páginas sem solicitação;
- mudar layout por preferência própria;
- alterar cores, espaçamentos ou responsividade sem necessidade;
- substituir componentes funcionando só para "melhorar arquitetura";
- refazer o protótipo;
- remover comportamentos existentes;
- misturar grandes refactors visuais com tarefas de backend.

Mudanças no frontend só devem ocorrer para:

- concluir a migração para React;
- integrar o frontend à API;
- corrigir defeito;
- implementar funcionalidade explicitamente solicitada.

A aparência deve permanecer equivalente ao protótipo aprovado.

## React

O objetivo é chegar a um frontend React + TypeScript compreensível.

Preferir:

- componentes pequenos quando houver reutilização real;
- nomes claros;
- fluxo de dados fácil de acompanhar;
- poucas camadas;
- código explícito.

Evitar:

- abstrações prematuras;
- hooks genéricos sem necessidade;
- factories;
- wrappers desnecessários;
- providers para tudo;
- dezenas de componentes minúsculos sem benefício;
- bibliotecas novas quando React/TypeScript já resolvem.

Uma pessoa estudando React deve conseguir seguir o código.

## API e Backend

Stack atual:

- Node.js;
- TypeScript;
- Fastify.

Separação obrigatória:

- `routes`: contrato HTTP, autenticação, request, response, status e Swagger;
- `services`: regras de negócio;
- `repositories`: persistência;
- `domain`: tipos do domínio.

Uma route não deve concentrar regra de negócio. Um repository não deve decidir regra de negócio. Não criar novas camadas sem necessidade real.

Vocabulário de rota decidido e fechado na Etapa 6: o recurso é `site`, não `portfolio`. As rotas próprias são `/api/v1/me/sites/...` (`rascunho`, `endereco`, `endereco/disponibilidade`, `despublicar`, `exemplo`, `{endereco}`) e o público é `/api/v1/sites/{endereco}/...`. `PortfolioUsuario*` continua como nome interno de serviço/repositório, porque ali descreve o documento, não a URL.

Renomear rota não é busca e substituição de texto. Um literal de cliente que não contém a palavra antiga fica vivo depois do rename e vira 404 silencioso — foi o que aconteceu em `frontend/plataforma/autenticacao/sessao.ts` com `/me/endereco` e `/me/endereco/disponibilidade`. A checagem obrigatória depois de qualquer mudança de caminho é na direção inversa: percorrer as chamadas do frontend, do backend e dos testes e confirmar que cada uma casa com uma operação de `docs/gerados/openapi.yaml`, mais a cena de navegador que percorre a tela.

## Swagger / OpenAPI

O Swagger deve funcionar como material de aprendizado.

Cada endpoint deve deixar claro:

- o que faz;
- se exige autenticação;
- parâmetros;
- body;
- campos obrigatórios;
- exemplos de request e response;
- status possíveis;
- erros esperados.

O Swagger deve refletir o comportamento real da API. Não manter documentação mentindo sobre o código.

O contrato publicado cobre a plataforma padrão. As superfícies condicionais de piloto — `/api/v1/agenda/...` e `/api/v1/agenda-webhook/whatsapp` — só existem quando o chamador liga a flag (`buildApp({ agendaPiloto: true })` / `registrarAgenda`) e por isso não entram em `docs/gerados/openapi.yaml`. Consequência obrigatória: todo número de inventário (operações, caminhos, tags) descreve a plataforma padrão e precisa dizer isso junto; a cobertura do piloto é documentada à parte, com os cenários que a exercitam. Não usar a ausência no contrato como evidência de que a rota é morta.

## Persistência

Estado local de testes: repository em memória.

Persistência da plataforma: PostgreSQL, preferencialmente Neon, com migrations versionadas em `backend/compartilhado/banco/migracoes/`.

A seleção memória/PostgreSQL acontece no repository, sem SQL nas routes ou services. `DATABASE_URL` é usada pela aplicação e `DATABASE_URL_UNPOOLED` pelas migrations.

Não espalhar SQL pelo projeto. Não criar ORM ou estrutura complexa sem avaliar necessidade. Escolher a solução mais simples que satisfaça o projeto e seja fácil de explicar em entrevista.

## Testes

Ordem planejada:

API multiusuário funcional -> PostgreSQL -> editor integrado -> testes API/UI -> homologação no Render -> regressão completa

Para Playwright, manter separação clara entre API e UI. A organização dos testes espelha a dos módulos do código e vale para todo teste novo:

```text
tests/
  features/<tipo>/<frontend|backend>/<plataforma|sites-gerados|compartilhado>/<módulo>/*.feature   (Gherkin em português)
  steps/<tipo>/[<frontend|backend>/]<plataforma|sites-gerados|compartilhado>/<módulo>/              (código executável)
  pom/<plataforma|sites-gerados|compartilhado>/<módulo>/                                           (Page Objects, só UI)
  utils/                                                                                           (suporte: api/, autenticacao/)
  fixtures/index.ts                                                                                (fixtures e os nomes Dado/Quando/Entao)
  config/servidor-teste.ts                                                                         (sobe API + front para o Playwright)
```

- `<tipo>` é `unitario`, `e2e`, `integracao`, `api`, `carga` ou `seguranca`; `integracao`, `api`, `carga` e `seguranca` não têm o nível `frontend|backend`. O módulo repete o nome do módulo do código.
- Em `steps/`: `*.spec.ts` é teste Playwright ainda escrito sem Gherkin (projeto `legado`); `*.test.ts`/`*.test.mjs` é teste unitário do runner do Node; `*.steps.ts` são os passos de uma feature executável (`playwright-bdd`, `npm run test:e2e:features`). Teste unitário simples não ganha BDD.
- Feature tem sempre `# language: pt`, `# Identificador: FEAT-…`, módulo, tipo e camada, história, objetivo, regras, cenários positivos e negativos com `@CT-…`, critérios de aceitação e rastreabilidade para o arquivo de teste. `@executavel` roda no Playwright; `@documentacao` descreve um spec/teste que continua em código e não é gerado por `bddgen`. A feature nunca é fonte de resultado: status vem do último relatório real (`test-results/`), sem número inventado.
- Ao migrar um spec para feature executável, o spec antigo é removido, nunca mantido em duplicidade. Ao criar, mover ou apagar teste, atualize a feature do módulo, os imports, `package.json`, o CI e o inventário (`npm run test:inventario`) na mesma mudança.
- Não reduzir cobertura nem enfraquecer asserção para mover teste; sem `retries` nem timeout inflado para esconder instabilidade; isolamento de banco e de ambiente do `servidor-teste.ts` é preservado.

POM é somente para UI. Não misturar automação de API com Page Object. Testes devem validar comportamento, não detalhes internos desnecessários.

Asserção de geometria e de rolagem mede só depois do layout assentar. O CSS do editor é chunk preguiçoso (nenhuma regra `.site-editor` vem no CSS inicial) e a webfont de `index.html` é `display=swap`, então existe uma janela em que o elemento já está visível e ainda não tem o layout que a asserção descreve — medir nesse instante inverte o resultado e produz falha intermitente. A correção é de mecanismo (`waitForFunction` no estilo calculado, `document.fonts.ready` antes do scroll), nunca de tolerância, `expect.soft` ou skip: a exigência geométrica continua exatamente a mesma.

Antes de rodar uma suíte sensível a tempo, confirme que não há servidor de teste órfão. Com `reuseExistingServer: false`, um processo pai morto deixa o `tests/config/servidor-teste.ts` vivo, e alguns deles chegam a ocupar a máquina sem aparecer no resultado da rodada. O limitador de cadastro do ambiente de teste se ajusta pela variável de ambiente `AUTH_LIMITE_TENTATIVAS` do processo; uma rodada que termine com `MUITAS_TENTATIVAS` ou "A API limitou os cadastros" é evidência de ambiente, não de produto, e não pode ser reportada como verde nem como falha de contrato.

## Organização

Regra central:

NÃO CRIAR UMA NOVA PASTA OU ARQUIVO SEM PRIMEIRO VERIFICAR SE O CONTEÚDO CABE EM ALGO QUE JÁ EXISTE.

Evitar:

- pastas com apenas um arquivo sem motivo;
- arquivos duplicados;
- versões `v1`, `v2`, `final`, `final2`;
- `utils` genéricos sem domínio claro;
- helpers que só escondem uma linha;
- código morto;
- arquivos temporários;
- documentação duplicada.

Antes de criar, pesquise. Antes de duplicar, reutilize. Antes de abstrair, prove a necessidade.

### Higiene obrigatória do workspace

- Trabalhe no checkout principal, na branch `dev`. Use worktree auxiliar somente se houver necessidade de isolamento comprovada; remova-o ao concluir, depois de confirmar que os commits foram integrados e que não existem alterações pendentes.
- Não crie cópias de código, snapshots de versões, arquivos de diagnóstico, scripts descartáveis, capturas ou logs na raiz ou em pastas de código. Use o diretório temporário do sistema ou a saída padrão dos testes, limpe os artefatos gerados ao final e preserve apenas evidências exigidas.
- O Git é o histórico de versões. Mantenha uma única fonte de verdade para cada componente, modelo, fixture e documento; não crie backups redundantes nem arquivos com sufixos de versão ou temporários. Reutilize os recursos existentes.
- Antes de concluir, verifique `git status --short`, `git diff --check` e os worktrees criados na tarefa. Não use `git add .` indiscriminadamente; versione apenas arquivos necessários. Não apague alterações de terceiros, dados únicos ou credenciais.
- Mantenha apenas `dev` e `main` como branches permanentes. Valide em `dev` antes de promover para `main`, conforme autorização e critérios de entrega.

## Organização Modular (obrigatória)

Esta organização é obrigatória para toda implementação futura: arquivo novo nasce na pasta da sua responsabilidade; mover ou renomear exige atualizar imports, as listas de carregamento, os testes e a documentação na mesma mudança.

O código tem duas metades, no front e no back, com a mesma divisão. Quem abre o repositório deve entender só pelo nome da pasta se algo é **o Prumo G3 como produto** ou **o que o Prumo G3 gera para as empresas**:

- `plataforma/` — o Prumo G3 em si: as telas e as regras que a pessoa usa para criar e administrar seus sites (entrar, editar, assinar, administrar). Só existe pasta aqui se existir tela ou rota correspondente para o usuário; não se inventa tela.
- `sites-gerados/` — o que o Prumo produz: o site publicado e o catálogo de componentes que o editor oferece para qualquer estabelecimento (agendamento, cardápio e pedido, missões, passarela 3D, assistente do site, efeitos), os modelos de partida e as demonstrações. Um componente novo (por exemplo, agendamento para uma barbearia) nasce em `sites-gerados/componentes/<nome>/`; a tela de configuração dele dentro do editor fica em `plataforma/editor/componentes-do-site/<nome>/`.
- `compartilhado/` — só o que as duas metades usam: servidor, banco e validação no back; ponte com a API, identidade visual e recursos 3D no front.

Frontend (`frontend/`):

- `plataforma/autenticacao/` — tela inicial, Entrar/Criar conta, sessão e cadeado do protótipo;
- `plataforma/editor/` — o editor: `EditorDeSite.tsx`, `paineis/`, `biblioteca/`, `ferramentas/`, `estilos/`, `ia/`, `quadro-do-prototipo/` (scripts do protótipo) e `componentes-do-site/<nome>/` (configuração de cada componente);
- `plataforma/assistente/` — configuração do assistente (gerenciador de IA e conhecimento);
- `plataforma/assinaturas/` e `plataforma/servicos/` — assinatura da conta, solicitações de serviço e autorizações de edição;
- `plataforma/administracao/` — central administrativa/comercial (`abas/`, `desempenho/`);
- `plataforma/paginas-publicas/` — Planos, Termos, Privacidade e Exemplos de sites;
- `sites-gerados/renderizador/` — desenha o site publicado e o site genérico (`RenderizadorDeSite.tsx`, `tema-claro/`);
- `sites-gerados/documento-do-site/` — o modelo do site (tipos, opções de design, coleções);
- `sites-gerados/componentes/` — um componente por pasta: `agendamento/`, `cardapio-e-pedido/`, `missoes/`, `assistente-do-site/`, `efeitos-visuais/` (inclui `orbita/`), `documentacao/`;
- `sites-gerados/monitoramento/` — medição de acessos e ações do site publicado;
- `sites-gerados/modelos/` — modelos de site de partida (portfólio, açaí, barbearia, G3 institucional…);
- `sites-gerados/demonstracoes/prumo-qa/` — demonstração interativa do Prumo QA (e sua `midia/`);
- `compartilhado/` — `App.tsx`, `chamadas-ao-servidor/` (ponte com a API), `visual/` (base, identidade visual, sistema de design), `prototipo/` (carregamento do protótipo), `recursos-3d/`;
- `prototipo.html` — protótipo visual aprovado (página + editor), carregado em um iframe.

Backend (`backend/`), com os mesmos nomes:

- `plataforma/autenticacao/` — login, cadastro e sessão;
- `plataforma/administracao/` — gestão de usuárias;
- `plataforma/assinaturas/` e `plataforma/servicos/` — planos, pagamentos, cupons, solicitações de serviço e autorizações de edição;
- `plataforma/editor/` — geração de blocos por IA no editor;
- `sites-gerados/publicacao/` — rascunho, publicação e leitura do site (controlador e serviço do usuário, endereço público, resumo, sanitização);
- `sites-gerados/agendamento/` — agenda, fila de encaixe, WhatsApp e webhook;
- `sites-gerados/assistente-do-site/` — respostas do assistente do site (motor, serviço, controlador, contratos);
- `sites-gerados/contato/` — formulário de contato do site;
- `sites-gerados/monitoramento/` — desempenho e acessos do site publicado;
- `sites-gerados/modelos-e-exemplos/` — sementes de modelos, exemplos de sites e imagens de exemplo;
- `compartilhado/` — servidor, aplicação, configuração, contratos da plataforma (usuárias, sessões, portfólios), banco/migrações, documentos e validação.

Onde procurar cada problema:

| Problema | Onde procurar |
| --- | --- |
| Tela de login | `frontend/plataforma/autenticacao/` |
| Autenticação | `backend/plataforma/autenticacao/` |
| Edição de páginas | `frontend/plataforma/editor/` |
| Configurar agenda, cardápio ou passarela no editor | `frontend/plataforma/editor/componentes-do-site/<nome>/` |
| Componente que aparece no site (agenda, cardápio, missões…) | `frontend/sites-gerados/componentes/<nome>/` |
| Salvamento e publicação | `backend/sites-gerados/publicacao/` |
| Site publicado | `frontend/sites-gerados/renderizador/` |
| Agenda e agendamentos (regras) | `backend/sites-gerados/agendamento/` |
| Exemplos de sites (lista e opção "Em exemplos") | `frontend/plataforma/paginas-publicas/` e `backend/sites-gerados/modelos-e-exemplos/` |
| Planos públicos, Termos e Privacidade | `frontend/plataforma/paginas-publicas/` e `GET /api/v1/planos` em `backend/plataforma/assinaturas/` |
| Respostas da IA no site | `backend/sites-gerados/assistente-do-site/` |
| Identidade visual | `frontend/compartilhado/visual/` |
| Cores, raios, tamanhos e estados das telas do editor, do Comercial e do pagamento (sistema de design) | `frontend/compartilhado/visual/sistema-de-design.css` |

Regras de nomes e identificação:

- nomes de pastas e arquivos descrevem a responsabilidade real (`edicao-contextual-de-texto.js`, `toolbar-espaco-livre.js`), nunca números de versão (`v182`, `refinements-v171`) nem títulos editáveis das páginas dos usuários;
- páginas e blocos editáveis são identificados dinamicamente por chaves estáveis derivadas da estrutura (`section[id]`, `editorStableKey`, `blockStableV182`), nunca pelo título que a usuária escolheu — título é rótulo de exibição, não identidade;
- arquivos compartilhados ficam centralizados em `compartilhado/`, sem duplicidade entre telas;
- a ordem de carregamento do protótipo é uma sequência explícita em `frontend/prototipo.html` e em `frontend/compartilhado/App.tsx` — renomear arquivo exige atualizar as duas listas, os testes e a documentação;
- rotas HTTP e contratos da API não dependem de nomes de arquivo; renomear não pode alterá-los;
- `.github/` mantém o nome exigido pelo GitHub.

## Refactor

Se algo funciona, não refatorar apenas porque existe uma maneira mais elegante.

Refactor precisa de motivo concreto:

- bug;
- duplicação relevante;
- dificuldade real de manutenção;
- impedimento para próxima funcionalidade;
- violação deste contrato.

Não misturar refactor amplo com implementação funcional.

## Menor Mudança

Para qualquer tarefa, faça a menor alteração que resolva corretamente o problema.

Não modificar arquivos sem relação com a tarefa. Não aproveitar uma tarefa pequena para reorganizar metade do projeto.

## Requisitos

Não inventar funcionalidades porque "seria interessante".

Se algo não estiver solicitado ou previsto pela arquitetura atual, não implementar. Pode sugerir ao final, mas não incluir automaticamente.

## Dependências

Não instalar pacote novo automaticamente.

Antes de adicionar dependência:

1. verifique se já existe solução no projeto;
2. verifique se Node, Fastify, React ou TypeScript já resolvem;
3. justifique a necessidade.

Evitar aumentar a stack sem ganho real.

## Segurança Contra Regressão

Antes de editar, entenda o comportamento existente. Depois de editar, execute as validações relacionadas.

Quando aplicável:

```bash
npm run build:front
npm run build:api
npm run validate:api
npm run build
```

Não declarar uma tarefa concluída se build/testes relacionados estiverem falhando. Não "resolver" teste removendo validação.

## Commits

Cada implementação deve ser pequena e coerente.

Evitar commits gigantes misturando frontend, backend, documentação, refactor e testes quando não fazem parte da mesma necessidade.

Mensagens devem explicar o propósito da mudança.

## Como Trabalhar

Antes de implementar:

1. entenda o pedido;
2. localize onde isso pertence na arquitetura;
3. verifique o código existente;
4. identifique a menor mudança necessária;
5. implemente;
6. valide;
7. informe objetivamente o que mudou.

## Escolha Entre Soluções

Quando houver duas soluções, escolher preferencialmente:

- a mais simples;
- a que usa menos arquivos;
- a que introduz menos conceitos;
- a que mantém o padrão existente;
- a que seja mais fácil de explicar;
- a que tenha menor risco de regressão.

Não escolher arquitetura mais complexa apenas porque seria comum em sistemas grandes.

## Finalidade Didática

Código inteligente não é código difícil.

Neste projeto, qualidade significa:

- clareza;
- nomes bons;
- responsabilidades visíveis;
- fluxo fácil de seguir;
- pouca duplicação;
- testabilidade;
- comportamento previsível.

Uma pessoa em aprendizado deve conseguir abrir uma route e entender para onde a chamada vai depois.

## Linguagem e Legibilidade

Português simples é o idioma principal do projeto sempre que isso melhorar a compreensão.

Usar português, quando fizer sentido, em documentação, Swagger, mensagens de erro, descrições, textos de negócio, nomes ligados ao domínio, cenários de teste, features BDD e nomes criados pelo próprio projeto. A intenção é permitir que alguém leia o código e entenda o fluxo sem traduzir mentalmente termos desnecessários.

Não traduzir o que pertence à tecnologia: GET, POST, PUT, DELETE, HTTP, JSON, JWT, API, React, Fastify, Playwright, TypeScript, PostgreSQL, palavras reservadas, APIs externas e nomes exigidos por bibliotecas. Português deve melhorar a compreensão, não criar uma convenção artificial.

Preferir linguagem de negócio antes de linguagem técnica. Nomes devem explicar intenção, como `buscarExperiencias`, `criarProjeto`, `atualizarPerfil`, `removerExperiencia` e `validarRevisao`, em vez de nomes vagos como `handleData`, `processItem`, `executeAction`, `doStuff`, `helper` ou `manager`.

Código deve ser lido quase como uma frase: o que entra, o que acontece e o que sai. Evitar código compacto ou "inteligente" que exija conhecimento avançado para ser compreendido.

Usar BDD como referência de clareza, mesmo fora de Gherkin: dado um contexto, quando uma ação acontece, então um resultado é esperado. Isso deve influenciar testes, regras de negócio, nomes de funções e organização dos fluxos.

Comentários não devem explicar código ruim ou óbvio. Primeiro melhore nomes e fluxo. Comente apenas decisão não óbvia, restrição, motivo de solução ou comportamento externo importante. O código explica "o que"; o comentário, quando necessário, explica "por quê".

Manter estrutura simples. Não criar `controllers`, `use-cases`, `adapters`, `facades`, `managers`, `providers`, `mappers` ou `factories` apenas porque esses padrões existem. Criar camada nova somente quando houver necessidade concreta demonstrável.

Não fazer renomeação em massa. O projeto já possui código funcional com nomes em inglês. Aplicar esta convenção progressivamente em código novo, áreas já alteradas ou renomeações que realmente melhorem compreensão sem causar regressão.

Antes de finalizar, perguntar: "Uma pessoa que conhece o básico de programação conseguiria entender o que isso faz?" Se a resposta for não, simplificar antes de adicionar documentação ou abstrações.

A arquitetura deve ajudar a autora a explicar em entrevista onde começa uma requisição, por onde ela passa, onde está a regra, onde os dados são armazenados, como o frontend recebe a resposta e como o comportamento é testado.

## Roadmap Atual

Até o usuário alterar explicitamente, seguir esta direção:

1. estabilizar autenticação, usuários, sessões e isolamento;
2. validar migrations em PostgreSQL/Neon de desenvolvimento;
3. integrar todo o editor existente ao portfólio da sessão;
4. consolidar os refinamentos somente após regressão visual comparativa;
5. implementar testes Playwright API e UI;
6. homologar o Web Service no Render sem remover o Static Site;
7. executar regressão completa;
8. publicar somente com autorização explícita.

Não inverter esta ordem sem justificativa concreta.

## Regra de Parada

Se uma tarefa exigir:

- reescrever grande parte do frontend;
- trocar framework;
- criar várias novas camadas;
- mudar contrato público da API;
- remover funcionalidade;
- adicionar infraestrutura relevante;
- alterar arquitetura estabelecida;

PARE.

Explique primeiro o que precisa mudar, por quê, qual impacto e qual alternativa mais simples existe.

## Definição de Pronto

Uma tarefa só está pronta quando:

- atende exatamente o solicitado;
- não criou complexidade desnecessária;
- respeita a arquitetura;
- não regrediu comportamento existente;
- passou nas validações aplicáveis;
- não deixou código temporário;
- não duplicou documentação;
- é possível explicar o que foi feito de maneira simples.

## Filosofia Final

"Se for difícil de explicar, provavelmente ainda pode ser simplificado."

"Primeiro entender. Depois mudar. Sempre pela solução mais simples que preserve o que já funciona."


## Regra permanente - estrutura unica e economia de disco

- E proibido criar clones, worktrees, pastas, arquivos, backups, scripts ou artefatos duplicados ou alem do estritamente necessario. Reutilize o repositorio, os componentes, testes e a estrutura existentes; mantenha uma unica copia de trabalho por projeto.
- Antes de criar qualquer arquivo ou pasta, verifique se ja existe equivalente. Excecoes temporarias indispensaveis devem ter finalidade definida, ficar fora do codigo versionado quando apropriado e ser removidas ao concluir a tarefa.
- Nao versione dependencias instaladas, caches, builds, capturas, videos, logs ou resultados descartaveis; preserve somente evidencias exigidas, fontes, configuracoes, lockfiles e dados necessarios.
- Antes de limpar, confira Git status, branches/remotos, commits locais, stashes e arquivos nao rastreados; nunca descarte trabalho unico, dados, configuracoes ou evidencias obrigatorias. Nao use limpeza global forcada.
- A revisao final de cada entrega deve conferir duplicidades e residuos temporarios, remover apenas o que for comprovadamente dispensavel e informar pendencias. Esta regra vale para todos os agentes, IAs e automacoes; nao pode ser flexibilizada sem autorizacao humana.
