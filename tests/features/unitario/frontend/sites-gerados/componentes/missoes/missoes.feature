# language: pt
@documentacao @unitario @frontend @mis @FEAT-MIS-01
Funcionalidade: Jornada de missões (gamificação do site)
  # Identificador: FEAT-MIS-01
  # Módulo: sites-gerados/componentes/missoes
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: dar uma experiência de jogo (pontos, níveis e conquista) sem permitir trapaça simples
  # Cenários: 5 (identificados como CT-MIS-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento missoes.feature por tipo de teste e camada
  Como dono de um site que quer engajar visitantes
  Quero listar missões com pontos e perguntas, e o visitante ganhar pontos uma única vez
  Para dar uma experiência de jogo (pontos, níveis e conquista) sem permitir trapaça simples

  # O que este módulo faz
  #   O componente "Jornada de missões" lê linhas de texto no formato "Título | pontos | pergunta | opção certa | opção | opção",
  #   mostra a lista, soma pontos, define o nível e dá a conquista quando todas as missões acabam.
  #   O progresso do visitante fica guardado no navegador, numa chave própria de cada site e de cada componente.
  #
  # Onde está o código:
  #   frontend/sites-gerados/componentes/missoes/ (missoes.ts = regras puras; JornadaDeMissoes.tsx = tela)
  #   frontend/sites-gerados/documento-do-site/modelo-site.ts (criarComponente / atualizarConteudoDoComponente)
  #
  # História: o componente nasceu em 43c9e3b (2026-12-04, "jornadas gamificadas"). O bug em que editar o título apagava as
  # missões foi corrigido em 5c31521 e ganhou teste. Em 00f7b5d vieram os desafios com pergunta e os níveis.
  # Rodado agora: os 5 testes passam (node --import tsx --test).

  @unitario @frontend @CT-MIS-001 @CT-MIS-002
  Cenário: Linhas inválidas são ignoradas, mas as válidas mantêm o seu número de origem
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/missoes/missoes.test.mjs :: missões válidas preservam índices e rejeitam pontuação inválida
    # por quê: o progresso do visitante guarda o índice da missão. Se uma linha inválida no meio mudasse os índices, o progresso de quem já jogou trocaria de missão. Pontuação negativa, acima de 1000, decimal ("3.5"), notação científica ("1e2"), título em branco e pontuação vazia são recusados; máximo de 100 missões
    # origem: 43c9e3b feat(editor): adiciona jornadas gamificadas e consolida canvas integral
    Dado 8 linhas, entre elas "Explorar | 100" e "Criar | 250" válidas e as demais inválidas
    Quando as linhas são lidas
    Então só ficam as missões ids 0 e 2, com título e pontos
    E uma lista de 101 linhas válidas devolve 100 missões

  @unitario @frontend @CT-MIS-003
  Cenário: Cada missão dá pontos só uma vez e ids desconhecidos não pontuam
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/missoes/missoes.test.mjs :: uma missão concede pontos apenas uma vez e ids desconhecidos não pontuam
    # por quê: impedir ganhar pontos clicando várias vezes ou adulterando o armazenamento do navegador. Concluir de novo devolve o MESMO array (sem mudança). Progresso com repetidos ou id 99 conta só a missão 0: 100 de 350 pontos
    # origem: 43c9e3b feat(editor): adiciona jornadas gamificadas e consolida canvas integral
    Dado duas missões de 100 e 250 pontos
    Quando a missão 0 é concluída duas vezes e a missão 99 (inexistente) uma vez
    Então a lista de concluídas não muda nas repetições
    E o progresso de [0,0,99] é pontos 100, máximo 350, 1 de 2 feitas, sem conquista

  @unitario @frontend @CT-MIS-004
  Cenário: A conquista exige todas as missões e não existe para lista vazia
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/missoes/missoes.test.mjs :: conquista exige todas as missões e não existe para lista vazia
    # por quê: a conquista não pode aparecer logo no início por "zero de zero"
    # origem: 43c9e3b feat(editor): adiciona jornadas gamificadas e consolida canvas integral
    Quando as duas missões (10 e 20 pontos) são concluídas
    Então o progresso é 30 de 30, 2 de 2 e conquista verdadeira
    E sem nenhuma concluída a conquista é falsa
    E uma lista de missões vazia nunca tem conquista

  @unitario @frontend @CT-MIS-005
  Cenário: Editar o título da jornada preserva as missões configuradas
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/missoes/missoes.test.mjs :: editar título da jornada funcional preserva as missões configuradas
    # por quê: bug corrigido em 5c31521: ao personalizar a jornada pelo editor as missões sumiam. O componente novo nasce como funcional (exemplo falso) e a soma das 3 missões padrão dá 500 pontos
    # origem: 5c31521 fix(editor): preserva missoes ao personalizar jornada gamificada
    Dado um componente "missoes" recém-criado, que não é exemplo
    Quando o dono troca só o título para "Nova jornada"
    Então os itens (as missões) continuam idênticos
    E concluir as 3 missões padrão soma 500 pontos

  Cenário: Desafios com pergunta exigem resposta correta e os níveis acompanham o progresso
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/missoes/missoes.test.mjs :: desafios com pergunta exigem resposta válida e níveis respeitam progresso
    # por quê: uma missão com pergunta só pontua se a resposta bate (sem diferenciar maiúsculas e espaços); linha com pergunta mas sem resposta certa é descartada. A chave do progresso muda com o site, o componente e o conteúdo (mudou as linhas, o progresso antigo não vale). Progresso adulterado ([0,0,1,99,"1"]) é limpo para [0,1]
    # origem: 00f7b5d feat(editor): estudio 3d e gamificacao com desafios
    Dado a linha "Quiz | 200 | Capital do RS? | Porto Alegre | Canoas | Ivoti" e uma linha com pergunta sem resposta
    Quando os desafios são lidos
    Então só 2 são válidos e o quiz tem 3 opções
    E "  porto alegre " é resposta correta e "Ivoti" não é
    E com 300 de 300 pontos o nível é "Mestre" e com 120 de 300 é "Explorador"
    E a chave de progresso difere entre sites e entre conteúdos diferentes
    E progresso com duplicados, ids inexistentes e texto vira [0,1]

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - nenhuma identificada.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - Os testes de níveis só conferem dois níveis ("Mestre" e "Explorador"); os outros níveis, se existirem, não são afirmados.
  #   - O teste "editar título..." soma 500 pontos como valor fixo: se o texto padrão mudar, o teste quebra sem que o comportamento tenha mudado.
  #   - Todos são testes de funções puras. A tela JornadaDeMissoes.tsx nunca é aberta num navegador por teste algum.
  # c) LACUNAS
  #   - Nenhum e2e: clicar numa missão, responder a pergunta, ver pontos, nível e conquista na tela.
  #   - Nenhum teste de que o progresso persiste ao recarregar (localStorage) e de que dois sites ou dois componentes não compartilham progresso (só a chave é conferida).
  #   - Nenhum teste de que a jornada aparece no site publicado nem de que a edição dela pelo editor (campo de linhas) salva.
  #   - Nenhum teste de reduced-motion ou de teclado para a jornada.

