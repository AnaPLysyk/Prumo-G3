# language: pt
@documentacao @e2e @backend @val @FEAT-VAL-01
Funcionalidade: Validação da própria suíte (inventário de testes, contratos de corpo e servidor de apoio)
  # Identificador: FEAT-VAL-01
  # Módulo: compartilhado/validacao
  # Tipo de teste: e2e · Camada: backend
  # Objetivo: que "teste verde" signifique que a ferramenta foi realmente exercitada, e não que o teste não afirma nada
  # Cenários: 1 (identificados como CT-VAL-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento validacao.feature por tipo de teste e camada
  Como mantenedora do projeto
  Quero que a suíte seja medida e fiscalizada por auditores que reprovam quando o defeito volta
  Para que "teste verde" signifique que a ferramenta foi realmente exercitada, e não que o teste não afirma nada

  # O que este módulo faz
  # Três instrumentos protegem a qualidade dos testes:
  #   1. o INVENTÁRIO DE TESTES (backend/compartilhado/validacao/inventario-testes.ts + auditoria-de-testes.ts) lê todos
  #      os arquivos de teste, conta casos e asserções, descobre quais rotas do Swagger cada teste cita e aponta lacunas
  #      (rota sem teste, escrita sem releitura, teste sem asserção, .only esquecido, rota citada que não existe);
  #   2. os CONTRATOS DE CORPO conferem que o corpo 2xx que cada rota devolve tem as mesmas chaves e espécies que o
  #      Swagger promete (falta, sobra e tipo), porque o serializador do Fastify apaga em silêncio o campo que o schema não declara;
  #   3. o SERVIDOR DE TESTE (tests/config/servidor-teste.ts) é a API em memória que os e2e do Playwright usam.
  # Arquivos de apoio ficam em tests/compartilhado/ de propósito: o inventário varre tests/unitario, tests/e2e e tests/carga
  # contando arquivos de teste, e um arquivo sem test() entraria na contagem como se fosse cenário.
  #
  # Onde está o código: backend/compartilhado/validacao/ (inventario-testes.ts, auditoria-de-testes.ts, auditoria-de-operacoes.ts,
  # inventario-api.ts, inventario-banco.ts, fumaca-api.ts), docs/gerados/inventario-testes.json (linha de base), docs/gerados/openapi.yaml,
  # backend/compartilhado/documentos/ (schemas e documento OpenAPI). Comandos: npm run test:inventario, test:inventario:check.

  # ---------------------------------------------------------------------------
  # 1. Servidor de teste (apoio)
  # ---------------------------------------------------------------------------

  @e2e @backend @CT-VAL-001
  Cenário: O servidor de teste sobe a API real em memória com e-mail falso e código fixo
    # prova: tests/config/servidor-teste.ts :: (arquivo de apoio, não é teste; é iniciado por playwright.config.ts e por tests/carga/.../leitura-publica.mjs)
    # por quê: cada e2e cadastra a própria conta; o código de confirmação fixo "123456" e o enviador de e-mail falso permitem isso sem rede. O repositório de teste não registra os envios de e-mail, porque o limite real (40 por hora) derrubaria a suíte em cascata (o limite é coberto em unitário). Variáveis: E2E_COM_ASSINATURA=1 liga a regra real de assinatura; E2E_AGENDA_REAL=1 liga o piloto de agenda; E2E_MFA_ADMIN=1 liga MFA de administradora (só em NODE_ENV=test e sem DATABASE_URL); G3_DIST_TESTE serve o build de uma pasta temporária.
    # origem: e8911aa feat: implement complete Prumo authentication (versão atual em cbb5516 feat(agenda): piloto integrado e E2E em dois navegadores)
    Dado as variáveis de ambiente do Playwright
    Quando o servidor é iniciado
    Então a API responde em memória, com senha de administradora de teste e sem enviar e-mail
    # Atenção operacional (AGENTS.md): um processo pai morto pode deixar este servidor órfão ocupando a porta;
    # confira antes de rodar suítes sensíveis a tempo. "MUITAS_TENTATIVAS" é evidência de ambiente, não de produto.

  # ---------------------------------------------------------------------------
  # 2. Inventário de testes: o auditor precisa reprovar quando o defeito volta
  # ---------------------------------------------------------------------------

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs e tests/steps/integracao/compartilhado/api/platform.test.mjs
  #     chamam as mesmas rotas de cadastro, rascunho e exemplos. Não é redundância de asserção (um confere o formato do corpo,
  #     o outro as regras de negócio), mas as montagens de dados se repetem; manter os dois.
  #   - tests/steps/unitario/backend/compartilhado/validacao/cobertura-auditada.test.mjs "recusa com código próprio" repete recusas 401/404 que
  #     outros arquivos de publicacao já afirmam; o que ele acrescenta é o corpo 200 fechado e o 409. Manter, só não somar mais 401/404.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - inventario-testes.test.mjs "baseline commitado tem corpo" prende pisos numéricos (150 arquivos, 80 rotas); o piso foi
  #     escolhido pelo tamanho da suíte de hoje e não por uma regra de negócio; alerta mais do que protege.
  #   - Os testes do auditor trabalham com fontes sintéticas (strings). Nenhum prova que o auditor roda sobre a suíte real; isso é
  #     coberto só por "npm run test:inventario:check" no CI, não por "node --test".
  #   - cobertura-auditada.test.mjs mistura três temas (endereço, assinatura, Google) e um aviso: o nome do arquivo não diz o
  #     assunto; seria mais legível por módulo (publicacao, assinaturas, autenticacao). Não mover sem atualizar o inventário.
  # c) LACUNAS
  #   - Os contratos de corpo cobrem apenas corpo 2xx de objeto. Não conferem corpos de erro (formato do ErrorResponse em cada código)
  #     rota por rota; só alguns códigos aparecem como negativo.
  #   - Não há teste de que todo Swagger "required" de entrada é realmente exigido pela rota (contrato de corpo de ENTRADA).
  #   - O servidor de teste (servidor-teste.ts) não tem teste próprio: se mudar o código de confirmação ou o limite, só os e2e reclamam.
  #   - Sem teste de que "docs/gerados/openapi.yaml" é igual ao gerado pelo app (isso roda como "docs:openapi:check", fora de node --test).

