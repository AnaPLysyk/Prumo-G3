# language: pt
@documentacao @unitario @backend @ban @FEAT-BAN-02
Funcionalidade: Migrations do banco PostgreSQL conferidas contra o inventário
  # Identificador: FEAT-BAN-02
  # Módulo: compartilhado/banco
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: que a troca da memória pelo PostgreSQL/Neon não esconda tabela, índice ou regra faltando
  # Cenários: 4 (identificados como CT-BAN-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento banco.feature por tipo de teste e camada
  Como mantenedora da plataforma
  Quero provar que as 37 migrations criam exatamente o schema que o inventário descreve e que as regras do banco funcionam de verdade
  Para que a troca da memória pelo PostgreSQL/Neon não esconda tabela, índice ou regra faltando

  # O que este módulo faz
  # Até aqui a suíte de API roda sobre o repositório em memória; nada cruzava o schema com um servidor real.
  # Este módulo tem duas metades que se completam:
  #   1. um comparador puro (contrato-migrations.mjs) que compara o inventário estático (docs/gerados/inventario-banco.json,
  #      gerado por "npm run db:inventario") com o catálogo lido de um PostgreSQL, e que audita o SQL do próprio cenário
  #      real contra o schema; ele é testado em unitário, sem banco, para provar que reprova quando algo diverge;
  #   2. um cenário real (migrations-postgres-ci.mjs) que só roda no GitHub Actions, num PostgreSQL descartável
  #      local ("migrations_ci"), aplica as migrations de verdade e tenta escritas que as constraints devem recusar.
  #
  # Onde está o código: backend/compartilhado/banco/migracoes/ (SQL e executar.ts), backend/compartilhado/banco/repositorio-plataforma.ts,
  # backend/compartilhado/validacao/inventario-banco.ts, docs/gerados/inventario-banco.json.
  #
  # Segurança do cenário real: recusa rodar sem CI=true, fora de 127.0.0.1 e fora do banco "migrations_ci", porque apaga o schema.
  # Por isso NÃO é executado em máquina de desenvolvimento nem por "npm test".

  @unitario @backend @CT-BAN-004 @CT-BAN-005
  Cenário: O inventário tem o formato que o comparador espera, e um catálogo fiel não gera divergência
    # prova: tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs :: baseline do inventário tem o formato que o comparador consome
    # prova: tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs :: catálogo fiel ao baseline não gera divergência
    # por quê: se o inventário perder um campo que o comparador lê (primárias, estrangeiras, únicas, checks), o cenário de CI compararia listas vazias e passaria. Estes dois testes quebram antes disso. Também exigem que toda PRIMARY KEY seja uma coluna listada e que todo índice aponte para tabela existente.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade (arquivo nasce nesse commit)
    Dado o docs/gerados/inventario-banco.json
    Quando se monta um catálogo idêntico a ele
    Então o comparador devolve zero divergências

  @unitario @backend @CT-BAN-006
  Cenário: O comparador nomeia cada tipo de divergência estrutural
    # prova: tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs :: o comparador é sensível a cada tipo de divergência estrutural
    # prova: tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs :: a ausência total de catálogo não passa como compatível
    # por quê: "um comparador que só diz 'divergiu' não aponta o que consertar". Injeta 11 mutações (coluna a mais, coluna sumida, tabela não aplicada, tabela fora das migrations, PRIMARY KEY trocada, ON DELETE que virou SET NULL, UNIQUE com nome diferente, CHECK a mais, índice parcial virando cheio, índice sem coluna, índice só no banco) e exige que a mensagem cite tabela e coluna. Catálogo vazio não é aceito como compatível.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado um catálogo fiel
    Quando uma mutação por vez é aplicada
    Então a divergência correspondente aparece com tabela e detalhe no texto

  @unitario @backend @CT-BAN-007
  Cenário: O auditor do cenário de CI percebe SQL fora do schema, INSERT sem NOT NULL e marcadores sem parâmetro
    # prova: tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs :: o SQL do cenário de PostgreSQL cabe no schema que as migrations criam
    # prova: tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs :: o auditor do cenário percebe SQL fora do schema
    # prova: tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs :: o auditor percebe SQL com marcadores sem parâmetro correspondente
    # prova: tests/steps/e2e/backend/compartilhado/banco/contrato-migrations.mjs :: (arquivo de apoio com funções puras: interpretarIndice, auditarCenarioSql, acaoAoApagar, compararComInventario; não é teste)
    # por quê: um INSERT com coluna que não existe, ou que esquece uma NOT NULL, é recusado pelo servidor antes da constraint testada (erro 23502/42703) e o cenário de CI "falharia pelo motivo errado". Este auditor lê o texto do cenário e confere cada INSERT, cada tabela citada e a contagem de $n contra o array de parâmetros, sem precisar de banco.
    # origem: 2ead908 fix(qualidade): zera os achados do SonarCloud no codigo novo (versão atual do comparador); criação em bea8cc5
    Dado o texto de migrations-postgres-ci.mjs e o inventário
    Quando o auditor lê os INSERTs e as chamadas com parâmetros
    Então não acha problema no cenário real e acha o problema injetado nos cenários sintéticos

  Cenário: Definições de índice e códigos de ação ao apagar do PostgreSQL são lidos sem erro
    # prova: tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs :: interpretarIndice lê definição real do pg_indexes
    # prova: tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs :: interpretarIndice cobre os índices que as migrations realmente criam
    # prova: tests/steps/unitario/backend/compartilhado/banco/migrations-postgres.test.mjs :: acaoAoApagar cobre todos os códigos de pg_constraint
    # por quê: o texto de "pg_indexes" chega do servidor (UNIQUE, USING btree, WHERE parcial, DESC, operadores); se algum formato não for lido, a comparação de índices passaria a comparar listas vazias. Também fixa a tradução a/r/c/n/d para NO ACTION, RESTRICT, CASCADE, SET NULL, SET DEFAULT.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado definições de índice reais e as que as migrations criam
    Quando são interpretadas
    Então nome, tabela, colunas, unicidade e predicado parcial saem corretos

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - nenhuma identificada. O unitário prova que o comparador reprova; o cenário de CI prova que o banco real aprova.
  #     São camadas que se completam: sem o unitário, o cenário real poderia ficar verde por comparar listas vazias.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - O cenário de CI nunca roda em máquina local nem em "npm test" (exige CI=true e banco migrations_ci). Uma regressão no
  #     SQL só aparece quando o GitHub Actions rodar; a fase "PostgreSQL/Neon de desenvolvimento" do roadmap não é coberta aqui.
  #   - O número 37 está fixo no cenário ("pendentes=37", "aplicadas=37"): ao criar a migration 38 o cenário reprova até alguém
  #     editar o arquivo (o outro lado do mesmo número é inventario.migrations, que é calculado). Trocar os dois "37" por inventario.migrations.
  #   - As duas constraints aceitas por dívida (cupom_codigo sem FK) afirmam que o defeito existe; se alguém corrigir o schema, o teste
  #     reprova e precisa ser invertido. É intencional, mas surpreende.
  # c) LACUNAS
  #   - Não há teste de que o RepositorioPlataformaPostgres devolve o mesmo que o em memória para as mesmas operações (paridade):
  #     as suítes de API correm só sobre a memória. A paridade é a principal lacuna do roadmap (etapa PostgreSQL).
  #   - Sem teste de migração em dados existentes (atualizar de versão N para N+1 com linhas) nem de reversão.
  #   - Sem teste de concorrência (dois cadastros com o mesmo e-mail ao mesmo tempo) no banco real; só a constraint.
  #   - Sem teste do pool (DATABASE_URL) x unpooled (DATABASE_URL_UNPOOLED) nem de timeout de conexão.

