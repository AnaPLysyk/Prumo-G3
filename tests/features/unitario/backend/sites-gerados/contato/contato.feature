# language: pt
@documentacao @unitario @backend @cnt @FEAT-CNT-01
Funcionalidade: Formulário de contato do site publicado
  # Identificador: FEAT-CNT-01
  # Módulo: sites-gerados/contato
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: pedir um orçamento sem expor meus dados e sem que a dona perca a mensagem
  # Cenários: 14 (identificados como CT-CNT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento contato.feature por tipo de teste e camada
  Como visitante de um site publicado
  Quero enviar uma mensagem para a dona do site
  Para pedir um orçamento sem expor meus dados e sem que a dona perca a mensagem

  # O que este módulo faz
  #   Recebe a mensagem pública (POST /api/v1/sites/{endereco}/contato), valida, limpa HTML, limita abuso,
  #   grava e avisa a dona por e-mail em segundo plano. A dona lista e marca como lida em /api/v1/me/contatos.
  # Onde está o código: backend/sites-gerados/contato/ (controlador-contato.ts, servico-contato.ts)
  # Testes cobertos neste arquivo: 14

  Contexto:
    Dado uma API em memória com e-mail simulado e donas de sites publicados

  @unitario @backend @CT-CNT-001
  Cenário: Visitante envia a mensagem e a dona é avisada sem expor o IP
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: visitante envia a mensagem: responde 202, grava e avisa a dona com Reply-To e sem IP
    # por quê: caminho feliz completo; privacidade do visitante (o IP só existe como hash de 64 caracteres, nunca na resposta nem no e-mail).
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando o visitante envia nome, e-mail e mensagem
    Então a API responde 202 e a dona vê a mensagem não lida
    E a resposta não contém o IP nem ipHash
    E um e-mail "novo-contato" sai para a dona com os dados do visitante e o assunto fala de mensagem
    E depois o contato fica com avisoEnviado verdadeiro e ipHash em hexadecimal

  @unitario @backend @CT-CNT-002
  Cenário: Campo-armadilha para robôs
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: campo-armadilha preenchido responde 202 igual, mas não grava nem envia nada
    # por quê: robôs preenchem o campo escondido "empresa"; respondendo igual a robô não aprende que foi barrado.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando o campo "empresa" vem preenchido
    Então a resposta é 202, mas o total não muda e nenhum e-mail sai

  @unitario @backend @CT-CNT-003
  Cenário: Dados inválidos
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: dados inválidos devolvem 400
    # por quê: protege banco e e-mail contra campos vazios, enormes ou sem sentido.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando nome vazio/longo/em branco, e-mail ruim ou longo, mensagem vazia/longa/só HTML ou campo ausente
    Então cada caso responde 400

  @unitario @backend @CT-CNT-004
  Cenário: Site inexistente ou não publicado
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: site inexistente ou não publicado devolve 404
    # por quê: rascunho não pode receber mensagem nem confirmar que existe.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando o visitante escreve para um endereço inexistente ou de rascunho
    Então a resposta é 404

  @unitario @backend @CT-CNT-005
  Cenário: HTML na mensagem vira texto puro
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: mensagem com HTML vira texto puro
    # por quê: a caixa de entrada da dona e o e-mail não podem executar script do visitante.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando nome e mensagem trazem b, script e img onerror
    Então ficam "Ana" e "Oi tudo bem?" com a quebra de linha preservada

  @unitario @backend @CT-CNT-006
  Cenário: Limite por IP
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: o limite por IP devolve 429 depois de 3 mensagens em 10 minutos
    # por quê: impede que uma pessoa encha a caixa da dona.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando o mesmo IP envia 4 mensagens
    Então a quarta responde 429 MUITAS_MENSAGENS com Retry-After e outro IP ainda passa

  @unitario @backend @CT-CNT-007
  Cenário: Limite por site
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: o limite por site devolve 429 depois de 10 mensagens na hora, mesmo vindo de IPs diferentes
    # por quê: ataque distribuído (vários IPs) também precisa ser contido.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando 11 IPs diferentes escrevem para o mesmo site
    Então a 11ª recebe 429

  @unitario @backend @CT-CNT-008
  Cenário: Cada dona vê só as suas mensagens, ordenadas e paginadas
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: cada dona lista só as mensagens do próprio site, mais recentes primeiro, com paginação
    # por quê: isolamento entre contas e usabilidade da caixa de entrada.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Então as listas não se cruzam, vêm da mais recente para a mais antiga, limite e deslocamento funcionam, limite 1000 dá 400 e sem login dá 401

  @unitario @backend @CT-CNT-009
  Cenário: Uma conta não vê o site da outra
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: uma conta não vê o site da outra: endereço alheio ou inexistente devolve 404
    # por quê: isolamento; a conta 2 pede o endereço da conta 1 e recebe 404.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando a conta 2 lista os contatos do endereço da conta 1
    Então a resposta é 404

  @unitario @backend @CT-CNT-010
  Cenário: Marcar como lida e como não lida
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: a dona marca a mensagem como lida e de volta como não lida
    # por quê: a data de leitura não pode ser reescrita ao repetir; corpo vazio e falta de login devem ser recusados.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando a dona marca lida duas vezes e depois não lida
    Então lidaEm é preservada na repetição e volta a null, corpo vazio dá 400 e sem login dá 401

  @unitario @backend @CT-CNT-011
  Cenário: Isolamento na alteração
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: isolamento: outra conta não consegue alterar a mensagem e recebe 404
    # por quê: impede alterar mensagem alheia por id adivinhado.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando outra conta tenta alterar a mensagem, ou o id não existe
    Então 404 nos dois casos e a mensagem continua não lida

  @unitario @backend @CT-CNT-012
  Cenário: E-mail fora do ar não perde a mensagem
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: se o envio do e-mail falhar, a resposta continua 202 e a mensagem fica salva sem aviso
    # por quê: o provedor de e-mail (Brevo) pode falhar; o visitante não pode ver erro e a mensagem não pode sumir.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando o provedor lança erro
    Então a resposta é 202 e o contato fica com avisoEnviado falso

  @unitario @backend @CT-CNT-013
  Cenário: E-mail não configurado
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: com o e-mail não configurado a mensagem é gravada e a resposta é 202
    # por quê: ambiente sem chave (local ou homologação) continua usável.
    # origem: 1d069d0 feat(contato): formulário de contato no servidor (envio público, aviso por e-mail e caixa de mensagens da dona)
    Quando estaConfigurado devolve falso
    Então a mensagem é gravada, a resposta é 202 e nenhum e-mail sai

  @unitario @backend @CT-CNT-014
  Cenário: Teto diário de avisos por e-mail
    # prova: tests/steps/unitario/backend/sites-gerados/contato/contato.test.mjs :: passado o teto diário de avisos, a mensagem é gravada mas o e-mail não sai
    # por quê: protege a cota do provedor de e-mail; semeia 50 avisos já enviados.
    # origem: 5cffb8e fix: limites do assistente iguais aos do site, cadastro sem vazar existencia de e-mail e outros achados do QA de API (arquivo criado em 1d069d0)
    Dado 50 avisos já enviados no dia
    Quando mais uma mensagem chega
    Então ela é gravada (total 1) e nenhum e-mail novo sai

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - nenhuma identificada. "Uma conta não vê o site da outra" e "Isolamento na alteração" cobrem rotas diferentes (GET e PATCH).
# b) TESTES FRACOS OU ALEATÓRIOS
#   - Vários testes usam setTimeout fixo de 50 ms para provar que algo NÃO aconteceu (e-mail não saiu); pode dar falso verde se o envio for mais lento.
#   - "Teto diário" semeia contatos num portfólio fictício direto no repositório; prova a regra, mas não o caminho de gravação real.
#   - O teste do e-mail só confere o assunto com /mensagem/i; não confere o texto do corpo.
# c) LACUNAS
#   - Nada prova o contato por e-mail real (Brevo); o provedor é simulado.
#   - Não há teste e2e do formulário no navegador (preenchimento, mensagem de sucesso/erro).
#   - Nenhum teste de exclusão ou retenção de mensagens antigas.
#   - O teto diário não cobre a virada do dia.

