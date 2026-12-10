# language: pt
@documentacao @unitario @backend @mex @FEAT-MEX-01
Funcionalidade: Modelos e exemplos de site prontos (lado do servidor)
  # Identificador: FEAT-MEX-01
  # Módulo: sites-gerados/modelos-e-exemplos
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: publicar sem erro de contrato e sem o assistente inventar respostas
  # Cenários: 5 (identificados como CT-MEX-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento modelos-e-exemplos.feature por tipo de teste e camada
  Como pessoa que cria um site novo
  Quero começar de um modelo e de um assistente já configurados que sejam válidos e honestos
  Para publicar sem erro de contrato e sem o assistente inventar respostas

  # O que este módulo faz
  #   Fornece documentos de partida: o portfólio em branco, o site "Studio" (demonstração do Prumo G3 com assistente),
  #   os fluxos do assistente do açaí e do Prumo G3, a galeria de exemplos e as imagens de exemplo.
  # Onde está o código: backend/sites-gerados/modelos-e-exemplos/ (semente-portfolio, modelo-studio.json, assistente-prumo-g3, assistente-do-acai, exemplos-de-sites, semear-exemplos, imagens-de-exemplo, gerar-modelo-studio)
  # Observação: os fluxos do açaí são exercitados em assistente-do-site.feature; o lado frontend de modelos (frontend/sites-gerados/modelos) fica com outro responsável.
  # Testes cobertos neste arquivo: 15 (1 VESTA + 14 Studio)

  @unitario @backend @CT-MEX-001
  Cenário: Protótipos VESTA preservados cumprem o contrato de publicação
    # prova: tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/prototipos-vesta.test.mjs :: protótipos VESTA preservados são documentos compatíveis com o contrato de publicação
    # por quê: o JSON em docs/exemplos/vesta foi recuperado e preservado como referência; se o contrato PortfolioDocument mudar, o exemplo deixaria de poder ser publicado sem que ninguém percebesse.
    # origem: 4b173ea docs(vesta): preserva prototipos recuperados e valida contrato (consolidado em 02123a6)
    Dado o arquivo docs/exemplos/vesta/vesta.json dentro de um portfólio em branco
    Quando uma rota de teste valida o corpo com o esquema PortfolioDocument
    Então o documento tem páginas e a resposta é 200

  @unitario @backend @CT-MEX-002
  Cenário: O site Studio usa seções editáveis e fluxos válidos
    # prova: tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/studio-prumo.test.mjs :: site studio usa seções e elementos editáveis e fluxos válidos
    # por quê: o Studio é a demonstração oficial; se perder seções, fluxos ou o componente animado, a demonstração quebra.
    # origem: 8a16c1f feat(studio): cria demonstracao editavel com assistente e secoes avancadas
    Então a primeira página tem 7 seções, o assistente tem 15 fluxos válidos, há um fluxo com Condição e existe um componente marca-animada

  @unitario @backend @CT-MEX-003
  Esquema do Cenário: O assistente do Studio responde do que sabe
    # prova: tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/studio-prumo.test.mjs :: Studio responde: <pergunta>
    # por quê: 11 perguntas típicas (o que é, como criar, cores, celular, publicar, preço, tipo de site) precisam ter fluxo e conter a palavra-chave da resposta correta.
    # origem: 8a16c1f feat(studio): cria demonstracao editavel com assistente e secoes avancadas
    Quando alguém pergunta <pergunta>
    Então não há fallback e a resposta contém <trecho>
    Exemplos:
      | pergunta | trecho |
      | O que é o Prumo G3? | editor visual |
      | Como criar um site? | Meus sites |
      | Quero um portfólio | competências |
      | Quero criar um cardápio | WhatsApp |
      | Como criar um site institucional? | vitrine de produtos |
      | Como mudar as cores? | Aparência |
      | Como testar no celular? | resolução |
      | Como funciona o assistente? | condições |
      | Como publicar? | Visitar |
      | Quanto custa? | condições vigentes |
      | Qual tipo de site devo escolher? | Institucional |

  @unitario @backend @CT-MEX-004
  Cenário: O Studio não inventa resposta para assunto externo
    # prova: tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/studio-prumo.test.mjs :: Studio não inventa resposta a assunto externo
    # por quê: "capital da Islândia" tem de cair no fallback "ainda não tenho".
    # origem: 8a16c1f feat(studio): cria demonstracao editavel com assistente e secoes avancadas
    Então há fallbackReason e a resposta diz "ainda não tenho"

  @unitario @backend @CT-MEX-005
  Cenário: Contexto de contato do assistente não escreve rótulos vazios
    # prova: tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/studio-prumo.test.mjs :: contexto de contato do assistente não escreve rótulos vazios quando o perfil não tem contato
    # por quê: bug real: o assistente respondia "Contato: . LinkedIn: ." quando o perfil não tinha contato. Esse caso fica neste arquivo, embora teste migracao-legada.ts do assistente-do-site.
    # origem: ed17d80 fix: assistente não escreve 'Contato: . LinkedIn: .' quando o perfil não tem contato
    Dado um perfil sem e-mail, LinkedIn nem GitHub
    Então o contexto diz "Nenhum contato público cadastrado."
    Quando o perfil passa a ter e-mail
    Então o contexto diz "Contato: dona@exemplo.test."

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - nenhuma identificada. A cobertura do assistente do açaí em assistente-do-site.feature não repete o Studio.
# b) TESTES FRACOS OU ALEATÓRIOS
#   - prototipos-vesta.test.mjs percorre uma lista com um só item ('vesta') e só valida o esquema; não confere conteúdo, imagens ou que o site renderiza.
#   - studio-prumo.test.mjs confere uma única palavra por pergunta ("Como publicar?" só exige "Visitar"); uma resposta errada que cite a palavra passaria.
#   - O teste de contexto de contato mora nesta pasta, mas exercita assistente-do-site/migracao-legada.ts (arquivo fora do lugar).
#   - Estes testes são do lado do servidor; o e2e do Studio (tests/steps/e2e/frontend/sites-gerados/modelos/studio-prumo.spec.ts) pertence ao outro responsável.
# c) LACUNAS
#   - Sem teste para exemplos-de-sites.ts e semear-exemplos.ts: a lista de /api/v1/exemplos e a opção "Em exemplos" só aparecem de passagem em enderecos.test.mjs (publicacao).
#   - Sem teste para imagens-de-exemplo.ts e gerar-modelo-studio.ts (o JSON do Studio pode divergir do gerador).
#   - Sem teste que valide modelo-studio.json contra PortfolioDocument (o VESTA é validado; o Studio não).
#   - assistente-prumo-g3.ts e documentacao-prumo-qa.jsonl só são exercitados por fluxo; nenhuma validação da documentação do Prumo QA.

