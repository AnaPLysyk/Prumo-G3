# language: pt
@documentacao @integracao @integrada @val @FEAT-VAL-02
Funcionalidade: Validação da própria suíte (inventário de testes, contratos de corpo e servidor de apoio)
  # Identificador: FEAT-VAL-02
  # Módulo: compartilhado/validacao
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: que "teste verde" signifique que a ferramenta foi realmente exercitada, e não que o teste não afirma nada
  # Cenários: 2 (identificados como CT-VAL-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @integracao @backend @CT-VAL-002 @CT-VAL-003
  Cenário: Nenhuma resposta de objeto fica aberta no Swagger, e tabela e schema descrevem as mesmas chaves
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: nenhuma resposta 2xx de objeto fica aberta no Swagger
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: todo corpo medido tem schema declarado e fechado nó a nó
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: o schema declarado e o corpo medido descrevem as mesmas chaves
    # prova: tests/utils/contrato-de-corpo.mjs :: (arquivo de apoio com a "lupa" conferir(), espécies S, T, N, B, I, D, U, X e ferramentas operacoesAbertas, nosAbertos, objetoDeResposta; não é teste)
    # por quê: com Fastify e fast-json-stringify, um campo que o handler devolve e o schema não declara some em silêncio da resposta; a tela quebra sem erro. O trabalho T-012 mediu 37 operações abertas; o T-014 as fechou com "additionalProperties: false". Estas três asserções impedem que o contrato reabra (schema aberto), que um objeto aninhado fique aberto, e que a tabela de corpos e o schema divirjam. A lupa é bidirecional: falta (Swagger promete, handler não devolve), sobra (handler devolve, ninguém mediu) e tipo (número no lugar de texto, data sem hora, UUID trocado por slug).
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado o documento Swagger e a tabela de formas medidas
    Quando os dois são comparados nó a nó
    Então nenhum nó está aberto e as chaves obrigatórias e opcionais coincidem

  Esquema do Cenário: Cada rota 2xx devolve um corpo com as chaves e espécies medidas, e a releitura confirma a escrita
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: cadastro e entrada devolvem sessão com o usuário público; o modo cookie troca accessToken por sessionId
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: código de acesso e recuperação de senha avisam sem entregar dado sensível
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: Google: início, vínculo e sessão por ticket
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: saúde e prontidão respondem com os campos que o balanceador lê
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: vitrine pública: exemplos, planos e campanha; administradora é 403 na rota de conta
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: comercial administra planos: criação, edição e a lista refletindo as duas escritas
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: sites da conta: resumo, galeria de exemplos e disponibilidade de endereço
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: desempenho: o resumo da conta vem com coleções medidas e o agregado administrativo tem sites
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: serviços: criação, duplicata, plano sem o serviço, resposta da administração e cancelamento
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: autorizações: conceder, duplicata ativa, listar e revogar ficam na leitura
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: contatos do site: o visitante escreve, a dona lê, marca como lida e a leitura confirma
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: assistente: a cota do editor é lida pela conta e exige sessão
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: salvar conteúdo com revisão antiga devolve 409 CONFLITO_REVISAO
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: remover conta devolve a data da exclusão definitiva e a conta sai da lista padrão
    # prova: tests/steps/integracao/compartilhado/validacao/contratos-de-corpo.test.mjs :: MFA administrativo: sem o segundo fator não há sessão, com ele a sessão volta a funcionar
    # por quê: cada cenário chama a rota de verdade (app em memória, dados montados como a suíte já monta) e confere o corpo com a lupa: chave faltando, chave sobrando e espécie errada reprovam. O status esperado vem do próprio id do contrato. Onde há escrita, relê (GET) e confere; onde há risco, confere o negativo com código próprio (401, 403, 409, VALIDATION_ERROR). O MFA fica por último porque ligar o segundo fator encerra as sessões administrativas do cenário. Este é o principal teste que prova que o Swagger não mente sobre o corpo.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado o app em memória com contas comum e administradora e dados de exemplo
    Quando se executa <fluxo>
    Então o corpo bate com o contrato medido e a leitura posterior confirma

    Exemplos:
      | fluxo |
      | cadastro e entrada |
      | planos e campanha |
      | sites da conta |
      | desempenho |
      | serviços e autorizações |
      | contatos do site |
      | remover conta |
      | MFA administrativo |
