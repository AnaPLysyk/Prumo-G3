# language: pt
@documentacao @integracao @integrada @api @FEAT-API-02
Funcionalidade: API da plataforma: isolamento entre contas, estabilidade e documentação Swagger
  # Identificador: FEAT-API-02
  # Módulo: compartilhado/api
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: que a plataforma multiusuário seja segura, previsível e aprendível
  # Cenários: 20 (identificados como CT-API-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento api.feature por tipo de teste e camada
  Como visitante, dona de site ou administradora da plataforma
  Quero que a API proteja os dados de cada conta, resista a falhas de banco e e-mail e se explique no Swagger
  Para que a plataforma multiusuário seja segura, previsível e aprendível

  # O que este módulo faz
  # É o conjunto de testes que exercita a API Fastify como um todo, sem pertencer a um recurso só:
  #   - platform.test.mjs (32 testes): o "contrato de ponta a ponta" da plataforma multiusuário sobre o repositório em memória:
  #     visitante, conta comum e administradora, rascunho x publicado, vários sites por conta, galeria de exemplos, assistente,
  #     segurança de entrada (links, HTML, tamanho, cabeçalhos), sessões, senha e limites de tentativa;
  #   - estabilidade-da-api.test.mjs (11 testes): comportamento quando o banco ou o e-mail caem, saúde da aplicação,
  #     diagnóstico de infraestrutura e formato dos erros de validação;
  #   - swagger-ui.spec.ts (5 testes de navegador): a documentação interativa em /docs mostra exatamente o contrato.
  #
  # Onde está o código: backend/compartilhado/aplicacao.ts (buildApp), backend/compartilhado/controlador-saude.ts,
  # backend/compartilhado/banco/repositorio-plataforma.ts, backend/plataforma/*, backend/sites-gerados/publicacao/*,
  # backend/compartilhado/documentos/ (OpenAPI) e docs/gerados/openapi.yaml.
  #
  # Origem comum: platform.test.mjs nasce em 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário
  # e ganha testes de 28 de novembro a 9 de dezembro de 2026; a última revisão grande foi 5cffb8e
  # fix: limites do assistente iguais aos do site, cadastro sem vazar existencia de e-mail e outros achados do QA de API.

  Contexto:
    Dado o app Fastify em memória com uma administradora, a conta A e a conta B

  # ---------------------------------------------------------------------------
  # 1. Quem enxerga o quê: visitante, conta comum e administradora
  # ---------------------------------------------------------------------------

  @integracao @backend @CT-API-005 @CT-API-006
  Cenário: O visitante lê o portfólio publicado da administradora sem login e não vê o que não foi publicado
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: visitante acessa o portfólio publicado da administradora sem login
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: visitante não acessa portfólio ainda não publicado
    # por quê: regra de ouro da plataforma: o endereço público só entrega versão publicada; "ana" é público (200, publicado=true) e um rascunho nunca vaza.
    # origem: 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário
    Dado o site "ana" publicado e o site de uma conta que só salvou rascunho
    Quando um visitante sem sessão os lê por "GET /api/v1/sites/{endereco}"
    Então o primeiro devolve 200 e o segundo não é entregue

  @integracao @backend @CT-API-007
  Cenário: Conta comum nasce vazia e não herda nada da administradora
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: conta comum nasce vazia e não herda informações da administradora
    # por quê: com a mudança de produto (plataforma multiusuário) o cadastro novo era um risco de vazamento. Compara o perfil inteiro com um objeto vazio, exige listas vazias, site "branco" sem seção e que nenhum texto de "Ana Paula", GitHub, LinkedIn ou "Testing Company" apareça no JSON.
    # origem: 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário
    Dado uma conta recém-criada
    Quando ela lê o próprio rascunho
    Então o conteúdo é vazio e o assistente vem ligado mas invisível

  @integracao @backend @CT-API-008
  Cenário: Cada conta edita e publica só o próprio site; escrever no alheio dá 404 e não 500
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: usuários editam e publicam apenas o próprio portfólio
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: salvar rascunho em endereço que não é da conta devolve 404, não 500
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: usuário comum não escreve nem apaga o site de outra conta
    # por quê: o isolamento é a promessa central do produto. A identidade vem da sessão, não de id enviado: salvar em endereço alheio ou inexistente devolve 404 "PORTFOLIO_NAO_ENCONTRADO"; DELETE e PUT no site da conta B feitos pela conta A nunca dão 204/200 e o site de B continua listado.
    # origem: 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário
    Dado as contas A e B, cada uma com seu site
    Quando A tenta salvar, apagar ou editar o site de B
    Então a resposta nunca é sucesso e o site de B continua intacto

  @integracao @backend @CT-API-009
  Cenário: Conta comum não acessa a administração, nem por URL codificada
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: usuário comum não acessa a administração
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: usuário comum não escreve na administração pela URL codificada nem com query string
    # por quê: 403 e não 404 (a rota existe e a portaria barra). "/%61pi/v1/admin/..." é lido pelo roteador como "/api"; a proteção precisa enxergar o caminho decodificado. Três variantes de URL com PUT devem dar 403.
    # origem: 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário (a variante codificada foi acrescentada depois; commit não localizado)
    Dado a conta A comum
    Quando tenta rotas "/api/v1/admin/..." e as variantes "%61pi" e com query
    Então todas respondem 403

  Cenário: A administradora lista usuários com busca e paginação, sem expor credencial
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: administradora lista usuários com busca e paginação
    # por quê: a lista administrativa nunca pode virar fonte de credencial (sem senha, hash nem token) e quem tem papel de administradora não é "cliente" e fica fora da lista.
    # origem: 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário
    Dado a administradora autenticada
    Quando pede a lista com busca e página
    Então recebe só contas comuns, paginadas, sem campos secretos

  # ---------------------------------------------------------------------------
  # 2. Rascunho, publicação, vários sites e galeria
  # ---------------------------------------------------------------------------

  @integracao @backend @CT-API-010 @CT-API-011
  Cenário: Documento de site genérico é validado, salvo e publicado, e o HTML entregue a robôs traz a identidade do site
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: documento de site genérico é validado, salvo e publicado sem alterar o site legado
    # por quê: o PUT aceita o documento do site e o valida pelo schema; salvar só o rascunho não tira o site do ar (despublicar tem rota própria); o HTML para rastreadores traz a identidade do site e nenhuma menção à Ana.
    # origem: 2456e3c feat(api): documento de site, rascunho separado da versão publicada e migração 004
    Dado um documento de site criado pelo modelo
    Quando é salvo, publicado e lido como visitante
    Então o site é entregue com a própria identidade

  @integracao @backend @CT-API-012
  Cenário: Rascunho é independente da versão publicada; republicar mantém o endereço
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: rascunho é independente da versão publicada: salvar não muda o site, publicar atualiza na mesma URL
    # por quê: o dono vê o rascunho, o visitante só vê a versão publicada; editar de novo e salvar não muda o que o visitante vê; republicar atualiza na mesma URL; conflito de revisão vale para qualquer destino; a identidade vem da sessão, não de id enviado.
    # origem: 2456e3c feat(api): documento de site, rascunho separado da versão publicada e migração 004
    Dado um site publicado na revisão 1
    Quando a dona edita e salva o rascunho e depois republica
    Então o visitante vê a versão 1 até a republicação e depois a nova

  @integracao @backend @CT-API-013
  Cenário: Uma conta tem vários sites isolados, com limite de 5, e o último nunca pode ser excluído
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: uma conta tem vários sites: cada um com rascunho e publicação próprios, isolados de outras contas
    # por quê: sem "?endereco=" vale o site principal; publicar o segundo não publica o principal; outra conta não enxerga os sites; limite de 5 por conta (a administradora não tem limite); excluir tira o site do ar e o último não pode ser excluído; o Studio só a administradora cria.
    # origem: origem não localizada no histórico (recurso de vários sites acrescentado depois da base 0091320)
    Dado uma conta comum
    Quando ela cria, publica, alterna e exclui sites
    Então cada site tem rascunho e publicação próprios, o sexto é recusado e o último fica

  @integracao @backend @CT-API-014
  Cenário: A galeria de exemplos mostra todo site publicado, e cada dona oculta o próprio
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: exemplos de sites: publicados aparecem por padrão e cada dona pode ocultar o próprio site
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: exemplos: os sites publicados da mesma conta compartilham o dono e sites de contas diferentes não
    # por quê: regras da lista pública: aparecem os publicados (administradora primeiro), conta bloqueada some na hora e volta ao desbloquear, rascunho nunca aparece, despublicar tira, salvar pelo editor não desfaz a escolha de ocultar, a lista não expõe o id da conta, e sem login não dá para mexer na escolha. Desmarcar "Em exemplos" tira só o site escolhido.
    # origem: origem não localizada no histórico (nasce com a galeria; versão atual em 717ba7c e commits seguintes)
    Dado vários sites publicados de contas diferentes
    Quando se lê "GET /api/v1/exemplos" e as donas ocultam sites
    Então a lista reflete publicação, bloqueio e escolha

  @integracao @backend @CT-API-015
  Cenário: Metadados do site, cache público e modelo G3 completo
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: largura da página, rolagem lateral e contornos: a API salva o modelo G3 completo e recusa valores inventados
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: metadados do site: o ícone da aba com endereço http(s) vale mais que o logotipo; importado (data:) fica de fora do HTML
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: o ícone do Prumo é só da plataforma: a página de um site publicado não herda o ícone do HTML base
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: cache publico revalida metadados e evita reler documento quando versao nao mudou
    # por quê: valores de largura, rolagem e contornos fora da lista são recusados com 400 e nada é gravado; o ícone importado não pode inchar o HTML; o ícone da plataforma não vaza para o site dos outros; o cache público usa ETag e não relê o documento quando a revisão não mudou.
    # origem: 59bed85 feat(g3): consolida passarela 3d, cache publico e testes
    Dado um site G3 completo e variações do documento
    Quando é salvo, lido e pedido ao servidor várias vezes
    Então a API recusa o inválido e entrega o público barato

  Cenário: A semeadura publica o G3 já verificado e é repetível
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: semeadura no modo banco publica o site G3 já verificado, sem e-mail, e é idempotente
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: aplicar o G3 numa conta existente publica só em site vazio e exige --substituir para trocar conteúdo
    # por quê: o script de semeadura é usado em homologação; precisa criar a conta já verificada (entra com senha, sem código), ser idempotente e não sobrescrever conteúdo existente sem "--substituir".
    # origem: origem não localizada no histórico
    Dado o script de semeadura do G3
    Quando é executado duas vezes e sobre um site com conteúdo
    Então o resultado é o mesmo e o conteúdo só é trocado com "--substituir"

  # ---------------------------------------------------------------------------
  # 3. Segurança de entrada e de saída
  # ---------------------------------------------------------------------------

  @integracao @backend @CT-API-016 @CT-API-017
  Cenário: Links só podem ser http ou https
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: links aceitam só http e https; javascript: e data: são recusados
    # por quê: um projeto com href "javascript:", "JAVASCRIPT:", "data:text/html" ou "vbscript:" seria um ataque a quem clica no site; todos devolvem 400.
    # origem: origem não localizada no histórico
    Dado um projeto com href perigoso
    Quando é salvo
    Então a API responde 400

  @integracao @backend @CT-API-018
  Cenário: HTML malicioso gravado no estado visual é limpo ao salvar e ao ler
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: HTML malicioso gravado no estado visual é limpo ao salvar e ao ler, inclusive para o visitante
    # por quê: o protótipo guarda HTML editável; "<img onerror=...>" e "position: fixed" são removidos, o link "javascript:" some e o "<b>você</b>" permanece, tanto na resposta do PUT quanto na releitura do dono e na leitura pública.
    # origem: origem não localizada no histórico
    Dado um estado visual com script e estilo perigosos
    Quando é salvo e lido pelo dono e por um visitante
    Então as três respostas trazem o HTML limpo

  Cenário: Corpo grande demais devolve 413, cabeçalhos de segurança saem sempre e respostas privadas não vão para cache
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: corpo grande demais devolve 413 com mensagem clara e cabeçalhos de segurança saem em toda resposta
    # por quê: 1,3 milhão de caracteres no login devolve 413 PAYLOAD_TOO_LARGE; "nosniff", "SAMEORIGIN" e "strict-origin-when-cross-origin" saem em toda resposta; rotas privadas (inclusive as que dão 401) saem com cache-control "no-store".
    # origem: origem não localizada no histórico
    Dado um corpo de 1,3 milhão de caracteres e rotas privadas
    Quando são enviados sem e com sessão
    Então 413 com código próprio e cabeçalhos de segurança presentes

  # ---------------------------------------------------------------------------
  # 4. Assistente do site
  # ---------------------------------------------------------------------------

  @integracao @backend @CT-API-019 @CT-API-020
  Cenário: O assistente migra conhecimentos, executa fluxos e publica só o snapshot liberado
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: assistente migra conhecimentos, executa fluxos e publica somente o snapshot liberado
    # por quê: é o maior teste do arquivo (cerca de 270 linhas): conhecimento antigo vira contexto, os fluxos visuais executam, e o que o visitante lê é o instantâneo publicado, não o rascunho (conhecimento privado não aparece no público). Detalhes do motor ficam em sites-gerados/assistente-do-site.
    # origem: 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário
    Dado uma conta com assistente configurado e conhecimento privado
    Quando o assistente é publicado e o visitante conversa
    Então só o snapshot publicado responde

  Cenário: Conta B não consulta nem altera o conhecimento privado da conta A
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: usuário B não consulta nem altera o conhecimento privado do usuário A
    # por quê: isolamento específico do assistente (nome, contextos, fluxos). É a continuação, para o assistente, do isolamento de sites.
    # origem: 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário
    Dado dois usuários com assistentes
    Quando B tenta ler ou alterar os dados de A
    Então não consegue

  # ---------------------------------------------------------------------------
  # 5. Sessão, senha e limites de abuso
  # ---------------------------------------------------------------------------

  @integracao @backend @CT-API-021 @CT-API-022
  Cenário: Login inválido não emite token, e sair revoga a sessão no servidor
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: login inválido não emite token
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: logout revoga a sessão no servidor
    # por quê: duas garantias básicas: senha errada não devolve accessToken; depois do logout o mesmo token deixa de funcionar (revogação no servidor, não só no navegador).
    # origem: 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário
    Dado uma conta com sessão
    Quando tenta entrar com senha errada e depois sai
    Então não recebe token e o token antigo é recusado

  @integracao @backend @CT-API-023
  Cenário: Trocar a senha revoga as sessões, exige a senha nova e avisa por e-mail
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: alteração de senha revoga sessões, exige a nova senha e notifica por e-mail
    # por quê: se alguém roubar a sessão, trocar a senha precisa derrubá-la; o e-mail de aviso permite perceber um uso indevido.
    # origem: origem não localizada no histórico
    Dado uma conta com duas sessões
    Quando troca a senha
    Então as sessões antigas caem, a senha antiga não entra e um e-mail é enviado

  @integracao @backend @CT-API-024
  Cenário: A senha da administradora só é sincronizada com o ambiente quando a opção está ligada
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: o boot preserva a senha alterada da administradora para permitir recuperação segura
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: ADMIN_SINCRONIZAR_SENHA aplica ADMIN_PASSWORD à administradora; sem a opção, ou com senha curta, nada muda
    # por quê: subir o app de novo não pode desfazer uma troca de senha feita pela administradora; "ADMIN_SINCRONIZAR_SENHA" é o único jeito de forçar a senha do ambiente, e só com 12 ou mais caracteres.
    # origem: origem não localizada no histórico
    Dado o boot do app com e sem a opção de sincronização
    Quando a variável ADMIN_PASSWORD é diferente da senha atual
    Então a troca só acontece com a opção e senha forte

  Cenário: Tentativas excessivas de login e criação abusiva de contas pelo mesmo IP são limitadas
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: tentativas excessivas de login são limitadas
    # prova: tests/steps/integracao/compartilhado/api/platform.test.mjs :: criação abusiva de contas pelo mesmo IP é limitada
    # por quê: protege contra força bruta e fábrica de contas. O limite do ambiente de teste se ajusta por AUTH_LIMITE_TENTATIVAS (aqui valores baixos); uma suíte e2e que termine com "MUITAS_TENTATIVAS" é falha de ambiente, não de produto.
    # origem: origem não localizada no histórico
    Dado o limitador de tentativas configurado
    Quando o mesmo IP excede o limite
    Então a API responde com o código de excesso de tentativas

  # (platform.test.mjs: os 32 testes acima estão todos cobertos: visitante, conta nasce vazia, 404, documento genérico, login inválido,
  #  editar/publicar próprio, rascunho inacessível, assistente, isolamento do assistente, administração, escrita alheia, URL codificada, links,
  #  HTML, 413, exemplos, usuários, logout, senha, boot da senha, sincronização, limites, rascunho x publicado, vários sites, exemplos por dono,
  #  semeadura, G3 em conta existente, G3 completo, metadados, ícone da plataforma, cache público.)

  # ---------------------------------------------------------------------------
  # 6. Estabilidade: saúde, banco fora do ar, e-mail fora do ar, diagnóstico
  # ---------------------------------------------------------------------------

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - O 401/403 e o isolamento entre contas aparecem em platform.test.mjs, contratos-de-corpo.test.mjs (negativos),
  #     cobertura-auditada.test.mjs (troca de endereço) e nos testes de cada módulo (publicacao, servicos, assinaturas).
  #     Manter o isolamento de ponta a ponta aqui e deixar nos módulos só a regra de cada recurso.
  #   - "visitante acessa o portfólio publicado da administradora" (platform.test.mjs) repete a asserção do e2e portfolio.spec.ts
  #     ("o portfólio da Ana abre pelo link público") e do e2e de homologação. Manter o unitário (barato).
  #   - O "limite de 5 sites" aparece em platform.test.mjs e no e2e portfolio.spec.ts apenas de forma indireta; manter só o unitário.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - platform.test.mjs concentra 32 testes que dependem de contas criadas antes (A, B, administradora) e de uma ordem de execução:
  #     um teste que falha no meio pode contaminar os seguintes. Alguns testes passam por dezenas de passos (assistente: ~270 linhas;
  #     "vários sites": ~60 linhas) e escondem qual regra reprovou.
  #   - "usuário comum não escreve nem apaga o site de outra conta" usa asserção negativa (notEqual 204/200): confirma "não foi sucesso",
  #     mas não qual erro. O teste de 404 do mesmo arquivo é mais exato; padronizar para assert.equal(404).
  #   - estabilidade-da-api.test.mjs simula "banco fora" com um Proxy em memória: prova o tratamento de erro do app, não o
  #     comportamento do PostgreSQL real (pool esgotado, timeout, reconexão).
  #   - swagger-ui.spec.ts compara contagem de operações, não o conteúdo de cada operação (exemplos, descrições). Uma operação
  #     sem exemplo só é detectada no endpoint "rascunho".
  # c) LACUNAS
  #   - Nenhum teste prova a mesma suíte contra PostgreSQL (paridade memória x banco), principal lacuna do roadmap.
  #   - Sem teste da CSP e do cache do Swagger em produção (Render) e sem teste de carga da escrita (publicar/salvar).
  #   - O limite de requisições por IP só é testado para login e cadastro; as demais rotas públicas (contato, telemetria) não.
  #   - Sem teste de expiração de sessão por tempo (só revogação por logout e troca de senha).
  #   - As superfícies de piloto (/api/v1/agenda/...) não aparecem no Swagger e, portanto, não são conferidas por swagger-ui.spec.ts;
  #     a cobertura delas é documentada à parte (sites-gerados/agendamento).

