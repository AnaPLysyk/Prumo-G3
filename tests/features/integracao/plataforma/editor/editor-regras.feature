# language: pt
@documentacao @integracao @integrada @edt @FEAT-EDT-08
Funcionalidade: Regras do editor de sites (testes unitários)
  # Identificador: FEAT-EDT-08
  # Módulo: plataforma/editor
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: que o site não perca conteúdo, não misture dados entre sites e não gaste cota de IA por engano
  # Cenários: 18 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento editor-regras.feature por tipo de teste e camada
  Como pessoa que monta o próprio site no editor
  Quero que as regras do editor (selecionar, alinhar, buscar, reaproveitar, gerar com IA) sejam exatas
  Para que o site não perca conteúdo, não misture dados entre sites e não gaste cota de IA por engano

  # O que este módulo faz
  #   O editor mexe num documento (site > páginas > seções > componentes, com filhos).
  #   Estes testes provam as regras puras desse documento e as poucas regras de servidor
  #   ligadas ao editor (limite de aninhamento ao salvar e geração por IA com cota).
  #   Nenhum abre navegador. O que depende de tela fica nos specs de tests/e2e/frontend/plataforma/editor/.
  # Onde está o código:
  #   frontend/plataforma/editor/ferramentas/, biblioteca/, paineis/, ia/
  #   frontend/sites-gerados/documento-do-site/ (modelo-site, colecoes, componentes-vinculados)
  #   frontend/compartilhado/prototipo/armazenamento-do-projeto.js
  #   backend/plataforma/editor/ (contrato, serviço e controlador da geração por IA)
  #   backend/compartilhado/banco/repositorio-plataforma.ts (reserva de cota)
  # Observação de pasta: os dois testes de servidor ficam em tests/unitario/integracao/plataforma/editor/
  #   (não existe tests/unitario/backend/plataforma/editor/).

  # ---------------------------------------------------------------------------
  # 1. SELEÇÃO, MOVIMENTO E ALINHAMENTO
  # ---------------------------------------------------------------------------

  Regra: Selecionar vários elementos nunca duplica nem perde filhos

    # prova: tests/steps/unitario/frontend/plataforma/editor/selecao-em-lote.test.mjs :: seleção de pai e filho não duplica descendente
    # por quê: se a pessoa seleciona um cartão e o texto dentro dele, a ação (copiar, mover) não pode tratar o texto duas vezes.
    # origem: 95d5d2b feat(editor): selecao em lote e preferencias isoladas por site

  @unitario @frontend @CT-EDT-063
    Cenário: Download só do provedor
      Quando tento baixar https://example.org/arquivo.png
      Então a operação falha com erro de "Origem"

  # ---------------------------------------------------------------------------
  # 4. ÁRVORE DE ELEMENTOS ANINHADOS (regra do modelo + limite no servidor)
  # ---------------------------------------------------------------------------

  Regra: Elementos podem ter filhos, até 3 níveis

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: a busca por id acha o elemento em qualquer nível
    # por quê: tudo no editor (selecionar, mover) começa achando o elemento pelo id, mesmo a 3 níveis de profundidade.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade (primeira versão do arquivo); reescrito em bea8cc5

  @unitario @integracao @frontend @CT-EDT-064 @CT-EDT-065
    Cenário: Achar em qualquer nível
      Dado seção com cartão > título e colunas > texto-a e texto-b, mais um botão
      Quando busco por id, caminho e pai
      Então acho o neto, o caminho é cartão > colunas > texto-b e o pai é "colunas"

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: alterar, remover e inserir funcionam dentro dos filhos sem mexer no resto
    # por quê: edições imutáveis (o irmão continua o mesmo objeto) mantêm desfazer e renderização corretos.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; reescrito em bea8cc5

  @unitario @integracao @frontend @CT-EDT-066
    Cenário: Alterar, remover e inserir
      Quando altero, removo e insiro dentro de filhos
      Então o original não muda, o irmão é o mesmo objeto, pai sem filhos perde o campo filhos
      E o novo entra na posição pedida

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: colocar um elemento dentro de um exemplo tira o exemplo do pai
    # por quê: texto de exemplo ("Cartão") não pode ficar misturado com conteúdo real da pessoa.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; reescrito em bea8cc5

  @unitario @integracao @frontend @CT-EDT-067
    Cenário: Exemplo vira conteúdo real
      Dado um cartão marcado como exemplo
      Quando coloco um texto dentro dele
      Então o cartão deixa de ser exemplo e perde o título de modelo

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: mover respeita recipientes, profundidade e não deixa um elemento entrar nele mesmo
    # por quê: sem esta regra a pessoa poderia criar ciclos ou árvores de 4 níveis que o servidor depois recusaria no salvamento.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; reescrito em bea8cc5

  @unitario @integracao @frontend @CT-EDT-068
    Cenário: Regras de encaixe
      Quando movo o botão para o cartão, para um texto, o cartão para o seu descendente, e cartão com filhos para um container de nível 2
      Então só o primeiro é aceito, os outros são recusados e tirar um texto do cartão o põe na seção

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: duplicar gera ids novos no elemento e em todos os filhos
    # por quê: ver "colar" acima. Aqui para a duplicação do modelo.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; reescrito em bea8cc5

  @unitario @integracao @frontend @CT-EDT-069
    Cenário: Duplicar com ids novos
      Quando duplico o cartão (5 elementos)
      Então todos os 5 ids são novos e o conteúdo é copiado

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: todosOsComponentes segue a ordem da página e pula exemplos (com o que há dentro) quando pedido
    # por quê: contagem de elementos (limite de 300, inventário, busca) depende dessa lista plana.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; reescrito em bea8cc5

  @integracao @backend @CT-EDT-070
    Cenário: Lista plana em ordem
      Quando listo todos os componentes, com e sem exemplos
      Então a ordem é a da página e exemplos saem com seus filhos

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: PUT sem filhos continua funcionando como antes
    # por quê: a regra nova de aninhamento não pode quebrar sites antigos, sem filhos.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; reescrito em bea8cc5

  @integracao @backend @CT-EDT-071
    Cenário: Site antigo continua salvando
      Dado uma conta nova (cadastro com código) e seu rascunho
      Quando salvo uma seção com título e cartão sem filhos
      Então a API responde 200

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: PUT com 3 níveis de elementos é aceito e os filhos voltam na leitura
    # por quê: o limite é 3, então 3 precisa passar e ser devolvido inteiro (provas que a sanitização não corta filhos).
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; reescrito em bea8cc5

  @integracao @backend @CT-EDT-072
    Cenário: Três níveis são aceitos
      Quando salvo uma cadeia de 3 recipientes e leio o rascunho
      Então o neto "n-folha" volta no lugar certo

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: PUT com 4 níveis devolve 400 com mensagem clara
    # por quê: protege o servidor de árvores profundas, com mensagem que explica o limite.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; reescrito em bea8cc5

  @integracao @backend @CT-EDT-073
    Cenário: Quatro níveis são recusados
      Quando salvo uma cadeia de 4 níveis
      Então a API responde 400 com "aninhados demais" e "3 níveis"

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: PUT com filhos em elemento que não é recipiente devolve 400
    # por quê: texto não pode ter filhos (o front já impede, o servidor não confia no front).
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; reescrito em bea8cc5

  @integracao @backend @CT-EDT-074
    Cenário: Filhos em elemento que não aceita
      Quando salvo um texto com filho
      Então a API responde 400 com "não aceita elementos dentro"

    # prova: tests/steps/integracao/plataforma/editor/elementos-aninhados.test.mjs :: PUT com mais de 50 filhos ou mais de 300 elementos na página devolve 400
    # por quê: limite de tamanho para um site não derrubar o editor nem o banco.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; reescrito em bea8cc5

    Cenário: Limites de quantidade
      Quando salvo um container com 51 filhos e depois uma página com 301 elementos
      Então ambos dão 400 e o segundo cita "300 elementos"

  # ---------------------------------------------------------------------------
  # 5. GERAÇÃO DE PÁGINAS COM IA (regras, contrato e cota)
  # ---------------------------------------------------------------------------

  Regra: A proposta da IA é validada e não destrói o site

    # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: contratos frontend e backend permanecem idênticos
    # por quê: o contrato existe em duas pastas (front e back). Se divergirem, a validação aceita no front o que o back recusa.
    # origem: ed76d68 feat(editor): geracao por IA com proposta revisavel e piloto controlado

  @unitario @integracao @CT-EDT-075 @backend @CT-EDT-076
    Cenário: Contrato duplicado igual
      Quando comparo os dois arquivos contrato-geracao-ia.ts (sem quebra de linha)
      Então o texto é idêntico

    # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: valida proposta e rejeita tipos e propriedades arbitrárias
    # por quê: o que a IA devolve é entrada externa. Tipo "script" ou propriedade extra não podem entrar no site.
    # origem: ed76d68 feat(editor): geracao por IA com proposta revisavel e piloto controlado

  @unitario @backend @CT-EDT-077
    Cenário: Proposta fora do contrato
      Quando valido uma proposta correta, uma com tipo "script" e uma com campo "url"
      Então só a correta passa

    # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: provedor desativado por padrão; chamada estruturada não armazena resposta
    # por quê: IA custa dinheiro e envolve dados. Sem a chave e o modelo configurados, desligada. Quando liga, a chamada pede store=false e formato estrito.
    # origem: ed76d68 feat(editor): geracao por IA com proposta revisavel e piloto controlado

  @integracao @backend @CT-EDT-078
    Cenário: Desligada por padrão e chamada sem armazenar
      Quando a configuração só tem chave e modelo (sem ativação)
      Então a configuração é nula
      Quando chamo o provedor simulado
      Então a URL é a de responses, store é false, o formato é estrito e a proposta volta igual
      E uma resposta vazia do provedor gera erro

    # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: rota exige autenticação, papel administrativo e ativação explícita
    # por quê: sem login 401; usuário comum 403; administradora com a flag desligada 503.
    # origem: ed76d68 feat(editor): geracao por IA com proposta revisavel e piloto controlado

  @unitario @frontend @CT-EDT-079
    Cenário: Porta da rota
      Dado a ativação desligada
      Quando chamo POST /api/v1/editor/geracao-ia sem token, como usuário e como administradora
      Então as respostas são 401, 403 e 503

    # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: aplicação preserva páginas, aparência e conteúdo anterior; gera IDs próprios
    # por quê: aceitar a proposta nunca pode apagar o que a pessoa já fez.
    # origem: ed76d68 feat(editor): geracao por IA com proposta revisavel e piloto controlado

  @integracao @backend @CT-EDT-080
    Cenário: Aplicar sem perder o existente
      Quando aplico a proposta como site e como componente
      Então a página original e a aparência ficam intactas, a nova página é somada e o componente entra na seção
      E o site de origem não é mutado
      E um site com 50 páginas devolve erro

  Regra: A cota de IA é por conta, por ambiente e não estoura em concorrência

    # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: cotas persistidas por conta e ambiente; falhas do provedor também consomem tentativa
    # por quê: é a regra de negócio mais importante da IA: plano limita uso, falha do provedor conta, bloqueio e plano vencido negam.
    # origem: 27568b6 feat(ia): limita geracao por plano e persiste cotas de consumo

    Cenário: Fluxo completo de cota
      Dado repositório em memória, dois usuários e a administradora, cota 2 por plano
      Quando a conta "a" gera, falha no provedor e tenta de novo
      Então 403 com clientes desativados, depois 200, 502 e 429 (a falha gastou tentativa)
      E o provedor foi chamado só 2 vezes e restantes é 0
      E reiniciando o app a cota continua gasta
      E a conta "b" tem cota própria e a administradora tem a sua
      E em novo mês a conta volta a gerar
      E cota 0, plano vencido, conta bloqueada e papel errado dão 403

    # prova: tests/steps/integracao/plataforma/editor/geracao-ia.test.mjs :: reserva concorrente não ultrapassa cotas nem consome parcialmente
    # por quê: 20 pedidos simultâneos não podem passar do limite, e a reserva de duas chaves é tudo-ou-nada.
    # origem: 27568b6 feat(ia): limita geracao por plano e persiste cotas de consumo
