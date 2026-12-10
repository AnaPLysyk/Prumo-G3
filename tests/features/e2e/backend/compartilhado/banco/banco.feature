# language: pt
@documentacao @e2e @backend @ban @FEAT-BAN-01
Funcionalidade: Migrations do banco PostgreSQL conferidas contra o inventário
  # Identificador: FEAT-BAN-01
  # Módulo: compartilhado/banco
  # Tipo de teste: e2e · Camada: backend
  # Objetivo: que a troca da memória pelo PostgreSQL/Neon não esconda tabela, índice ou regra faltando
  # Cenários: 3 (identificados como CT-BAN-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @e2e @backend @CT-BAN-001 @CT-BAN-002
  Cenário: As 37 migrations se aplicam, são repetíveis e o catálogo real bate com o inventário
    # prova: tests/steps/e2e/backend/compartilhado/banco/migrations-postgres-ci.mjs :: (script, sem nome de teste; seções 1 a 3)
    # por quê: com um PostgreSQL vazio, "--check" sai com código 1 e "pendentes=37" sem criar a tabela de controle; a primeira execução grava 37 "MIGRATION_OK"; a segunda não reexecuta nenhuma ("MIGRATION_JA_APLICADA" 37x); o catálogo lido (tabelas, colunas, primárias, estrangeiras, únicas, checks e índices explícitos) é igual ao inventário; e a quantidade de tabelas bate.
    # origem: bf4bc5a fix(ci): sonda de plano inexistente usa conta sem assinatura (criação em bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade)
    Dado um PostgreSQL descartável do GitHub Actions
    Quando o runner aplica as migrations duas vezes e o catálogo é lido
    Então não há migrations pendentes, nada é reexecutado e o catálogo é o do inventário

  @e2e @backend @CT-BAN-003
  Cenário: As constraints recusam no servidor o que as regras de negócio proíbem
    # prova: tests/steps/e2e/backend/compartilhado/banco/migrations-postgres-ci.mjs :: (script, sem nome de teste; seção 4)
    # por quê: "a constraint existe" é só texto; aqui cada uma é tentada de verdade e o SQLSTATE é conferido (23505 duplicidade, 23514 check, 23503 chave estrangeira). Recusa: e-mail duplicado e com maiúscula, papel e status fora do conjunto, revisão zero, endereço de site repetido, site ou sessão de conta inexistente, segunda linha de configuração do Pix, segunda cortesia ativa na conta, aviso de vencimento repetido, dois pedidos de design abertos no mesmo site, assinatura de plano inexistente, cobrança de valor zero, referência bancária repetida, plano_id de 34 caracteres, permanência sem duração, acesso com duração e agenda cujos dados não são objeto. Aceita: cortesia nova depois de revogar a ativa, aviso em outro marco, manutenção junto com design aberto, referência bancária nula repetida (índice parcial), observação de vídeo com duração, agenda do site. Também documenta duas dívidas conhecidas: pagamento com cupom inexistente é ACEITO porque falta chave estrangeira em cupom_codigo, e pagamentos.plano_id é mais largo que planos.id.
    # origem: bf4bc5a fix(ci): sonda de plano inexistente usa conta sem assinatura (criação em bea8cc5)
    Dado o schema recém-migrado
    Quando cada escrita proibida (e cada permitida) é executada
    Então o PostgreSQL recusa com o código esperado ou aceita

  Cenário: Apagar uma conta propaga (CASCADE) ou anula (SET NULL) o que deve
    # prova: tests/steps/e2e/backend/compartilhado/banco/migrations-postgres-ci.mjs :: (script, sem nome de teste; seção 5)
    # por quê: confere que pagamentos.confirmado_por vira nulo ao apagar quem confirmou e que, ao apagar a conta, cada tabela filha em uma lista fixa fica sem linhas (sem registro órfão).
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado dados de uma conta em várias tabelas
    Quando a conta é apagada
    Então as linhas dependentes somem ou o vínculo vira nulo
