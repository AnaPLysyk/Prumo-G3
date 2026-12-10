# language: pt
@documentacao @e2e @frontend @hom @FEAT-HOM-01
Funcionalidade: Homologação no Render igual à produção
  # Identificador: FEAT-HOM-01
  # Módulo: compartilhado/homologacao
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que a migração para o Web Service não mude nada que o público vê
  # Cenários: 4 (identificados como CT-HOM-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento homologacao.feature por tipo de teste e camada
  Como mantenedora do projeto
  Quero comparar o portfólio da Ana publicado na homologação com o que está no ar hoje
  Para que a migração para o Web Service não mude nada que o público vê

  # O que este módulo faz
  # Prova, contra um ambiente remoto, que o portfólio da Ana em "/p/ana" é idêntico ao da produção, que nenhum arquivo
  # do portfólio falha ao carregar e que a API da homologação o publica. Só roda com BASE_URL apontando para a
  # homologação (a produção de referência vem de PRODUCAO_URL, padrão https://ana-portifolio-0ie8.onrender.com).
  # Sem BASE_URL a suíte inteira é pulada; por isso, na rodada local normal, este módulo NÃO prova nada.
  #
  # Onde está o código: o que é medido é frontend/sites-gerados/renderizador/ e a rota pública de backend/sites-gerados/publicacao/;
  # a infraestrutura (Render Web Service e Static Site) é descrita em docs/.
  #
  # Roadmap: etapa "homologar o Web Service no Render sem remover o Static Site" (AGENTS.md).

  Contexto:
    Dado a variável BASE_URL apontando para o ambiente de homologação

  @e2e @frontend @CT-HOM-001 @CT-HOM-002
  Cenário: O portfólio da Ana na homologação tem o mesmo texto que na produção
    # prova: tests/steps/e2e/frontend/compartilhado/homologacao/homologacao.spec.ts :: portfólio da Ana na homologação é idêntico ao da produção
    # por quê: a regra de ouro da migração é "nada pode mudar para a Ana". Abre "/p/ana" nos dois ambientes, tira o balão "Fale comigo" (aparece com atraso por animação) e compara o texto visível inteiro. Compara texto e não aparência: uma mudança só de CSS passaria. Há uma espera fixa de 1,5 s antes de ler.
    # origem: 7a2e8a8 refactor: separa backend e frontend com módulos correspondentes
    Dado o portfólio da Ana na produção e na homologação
    Quando o texto visível de cada um é lido
    Então os dois textos são iguais

  @e2e @backend @CT-HOM-003
  Cenário: Nenhum arquivo do portfólio falha ao carregar na homologação
    # prova: tests/steps/e2e/frontend/compartilhado/homologacao/homologacao.spec.ts :: nenhum arquivo do portfólio falha ao carregar
    # por quê: pega o bug típico de deploy: um JS/CSS com hash que não existe no servidor. Escuta toda resposta da própria origem fora de "/api/" e exige que nenhuma tenha status 400 ou mais.
    # origem: 7a2e8a8 refactor: separa backend e frontend com módulos correspondentes
    Dado a página "/p/ana" aberta na homologação
    Quando todos os arquivos terminam de carregar
    Então nenhum retorna erro

  Cenário: A API da homologação publica o portfólio da Ana
    # prova: tests/steps/e2e/frontend/compartilhado/homologacao/homologacao.spec.ts :: a API da homologação publica o portfólio da Ana
    # por quê: confirma que a semeadura/migração deixou o site "ana" no ar: "GET /api/v1/sites/ana" retorna 200 e publicado=true.
    # origem: 7a2e8a8 refactor: separa backend e frontend com módulos correspondentes
    Dado a API da homologação
    Quando se lê "/api/v1/sites/ana"
    Então responde 200 com publicado verdadeiro

  @e2e @frontend @CT-HOM-004
  Cenário: A jornada completa de uma pessoa nova funciona na homologação, do cadastro à exclusão da conta
    # prova: tests/steps/e2e/frontend/compartilhado/homologacao/jornada-do-publico.spec.ts :: a jornada inteira: cadastro, login, edição de um site novo, publicação, visitante e exclusão da conta
    # por quê: os outros três cenários só leem o portfólio da Ana; este usa o produto como a cliente usa. Cadastra com código recebido por e-mail real (HML_EMAIL e HML_CODIGO_ARQUIVO), confere os cabeçalhos de segurança, que nenhum arquivo público tem segredo e que senha e token não ficam expostos, sai e entra de novo, monta um site que não existe no catálogo (modelo, textos, paleta e fonte), confere que o rascunho não é público, publica, abre como visitante no computador e no celular (sem rolagem lateral nem arquivo quebrado), edita e republica na mesma URL, recarrega o editor, sai e confere que o aparelho não guarda token nem o texto escrito, e apaga a conta de teste, conferindo que o site some e o login deixa de funcionar. Só roda com BASE_URL e HML_EMAIL.
    # origem: rodada de homologação no Render depois da reorganização modular
    Dado uma conta nova criada com um e-mail real de teste na homologação
    Quando ela sai, entra de novo, monta um site novo, publica e abre como visitante
    Então o visitante vê o site publicado, a edição republicada aparece na mesma URL e a conta de teste é removida

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - O terceiro cenário repete, contra ambiente remoto, o que tests/steps/integracao/compartilhado/api/platform.test.mjs
  #     ("visitante acessa o portfólio publicado da administradora sem login") afirma em memória. É de propósito: aqui o alvo é o
  #     ambiente real, lá é o código.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - Os três testes pulam sem BASE_URL: na rodada normal contam como "pulados", não como "verdes". Uma suíte "verde" não diz nada sobre a homologação.
  #   - A comparação de texto falha por qualquer diferença de dado vivo (contador, data, texto dinâmico) entre produção e homologação,
  #     e ignora a aparência. Há espera fixa de 1,5 s (sensível a máquina e rede lenta).
  #   - O teste "nenhum arquivo falha" ignora as chamadas de "/api/" de propósito: um erro de API no portfólio não é percebido.
  # c) LACUNAS
  #   - Não há teste de homologação para o fluxo de conta (cadastro, entrada, publicar um site): só o portfólio da Ana é medido.
  #   - Não há medição de desempenho nem de cabeçalhos de segurança/cache na homologação (a carga existe em
  #     tests/steps/carga/sites-gerados/publicacao/leitura-publica.mjs com BASE_URL, mas é um comando à parte, não faz parte do e2e).
  #   - Sem teste do Static Site que deve continuar de pé durante a homologação do Web Service.
  #   - Sem teste de que as variáveis (DATABASE_URL, JWT_SECRET, e-mail) da homologação estão configuradas (o diagnóstico de infraestrutura
  #     cobre isso só em memória, em tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs).

