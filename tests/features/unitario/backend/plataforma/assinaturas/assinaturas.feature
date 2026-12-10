# language: pt
@documentacao @unitario @backend @ass @FEAT-ASS-03
Funcionalidade: Período gratuito, planos, Pix e assinatura
  # Identificador: FEAT-ASS-03
  # Módulo: plataforma/assinaturas
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: que o site fique no ar enquanto o acesso é válido, saia do ar sem apagar nada quando vence e volte quando regulariza
  # Cenários: 20 (identificados como CT-ASS-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento assinaturas.feature por tipo de teste e camada
  Como dona de um site e como administradora do Prumo G3
  Quero testar grátis por 30 dias, contratar um plano pagando por Pix e ter o acesso liberado só quando o pagamento for conferido
  Para que o site fique no ar enquanto o acesso é válido, saia do ar sem apagar nada quando vence e volte quando regulariza

  # O que este módulo faz
  #   Período gratuito de 30 dias (nasce na primeira publicação e nunca reinicia), planos e preços, cobrança por Pix manual
  #   (QR e "copia e cola" no padrão BR Code), aviso de pagamento, confirmação ou recusa pela administradora, renovação,
  #   cortesia, suspensão manual, cupons, campanhas, régua de comunicação, permissões por plano (cardápio, WhatsApp, efeitos, IA).
  # Onde está o código:
  #   backend/plataforma/assinaturas/ (controlador-assinaturas, servico-assinaturas, br-code, comunicacoes-comerciais)
  #   frontend: painel "Minha conta > Minha assinatura" e o Comercial em frontend/plataforma/assinaturas/ e frontend/plataforma/administracao/
  # Testes cobertos neste arquivo: 69 (57 unitários/de integração + 12 e2e)
  # Atenção: os testes avançam o relógio do servidor (deslocamentoMs) em vez de esperar dias de verdade.

  Contexto:
    Dado uma API em memória, a administradora principal logada, o Pix configurado e um relógio do servidor que pode andar para frente

  # ---------------- Período gratuito ----------------

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: trial nasce na primeira publicação: 30 dias, 1 site, datas do servidor
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: primeira publicação inaugura o trial de 30 dias; vencido, publicar recebe 402 sem perder conteúdo
  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: trial nasce na publicação, link público funciona e a área da conta tem evidências claro/escuro/mobile
  # por quê: a regra de negócio central: o teste grátis só começa quando a pessoa publica, dura 30 dias contados pelo servidor, permite 1 site e depois dele exige assinatura (402 ASSINATURA_NECESSARIA) sem apagar o que ela escreveu.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @e2e @backend @frontend @CT-ASS-010 @CT-ASS-011
  Cenário: O teste grátis nasce na primeira publicação e dura 30 dias
    Dado uma conta que nunca publicou
    Então ela não tem período gratuito
    Quando ela publica o site
    Então o acesso vem como "trial", com limite de 1 site publicado e 30 dias restantes
    E a diferença entre início e vencimento é exatamente 30 dias
    E um segundo site, criado como rascunho, não publica: 409 LIMITE_DE_PUBLICACAO
    E depois de 31 dias, publicar de novo responde 402 ASSINATURA_NECESSARIA, o rascunho e a versão publicada ficam preservados
    E na tela a área da conta mostra "Período gratuito" e "30 dias restantes"
    # O teste e2e só roda com E2E_COM_ASSINATURA=1 (regra real de publicação ligada).

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: vencido o trial, todas as rotas públicas caem juntas e nada é apagado
  # por quê: quando o período acaba, o site público, o assistente, o contato e a galeria de exemplos têm que cair juntos (inclusive o cache); mas a dona continua com tudo no editor e pode salvar rascunho.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-ASS-012
  Cenário: Vencido o período, o site público cai inteiro e nada é apagado
    Dado um site publicado com o cache público aquecido
    Quando o relógio avança 31 dias
    Então o site, o assistente e o contato respondem 403 SITE_SUSPENSO e o site sai da galeria
    E a dona ainda vê o conteúdo, o endereço e a versão publicada, salva rascunho e vê 0 dias restantes e acesso "nenhuma"

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: o trial nunca reinicia: despublicar, excluir ou recriar site não devolve os 30 dias
  # por quê: sem esta regra bastaria despublicar ou apagar o site para ganhar mais 30 dias grátis.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-ASS-013
  Cenário: Despublicar, excluir ou recriar site não reinicia o teste grátis
    Dado um período gratuito já vencido
    Quando a dona despublica e tenta republicar, e depois exclui o site e tenta publicar o outro
    Então as duas tentativas respondem 402 e a data de vencimento original permanece
    E o repositório recusa registrar um segundo início para a mesma conta

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: o corpo da API não altera o período: campo extra é descartado e o vencimento permanece
  # por quê: o cliente não pode esticar o próprio vencimento mandando "periodoGratuito" no corpo do salvamento.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-ASS-014
  Cenário: Mandar o período gratuito no corpo da requisição não muda nada
    Quando a dona salva o rascunho com um campo "periodoGratuito" falso
    Então a API responde 200 e início e vencimento continuam os mesmos

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: avisos de vencimento saem em 7, 3 e 1 dia, uma única vez por marco
  # por quê: a pessoa precisa saber que o teste grátis vai acabar (7, 3 e 1 dia), sem repetir, sem avisar quem já paga e sem avisar depois de vencido; o e-mail não pode usar o texto de segurança de senha.
  # origem: 168ca47 feat(comercial): lembrete de vencimento da assinatura paga, motivo e e-mail da recusa de Pix, aviso claro em conta suspensa, mensagens neutras e limite de perguntas do assistente

  @unitario @backend @CT-ASS-015
  Cenário: O aviso de fim do teste grátis sai em 7, 3 e 1 dia
    Dado uma conta no teste grátis e outra que já pagou
    Quando a varredura roda aos 23, 27 e 29 dias
    Então sai um aviso "trial-vencendo" em cada marco, com os dias restantes certos, e rodar de novo no mesmo marco envia 0
    E a conta que paga não recebe aviso de teste grátis e depois de vencido não sai aviso nenhum
    E o e-mail menciona "7 dias" e não traz o texto de segurança de senha

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: página HTML de site suspenso é neutra e sem índice
  # por quê: a visita a /p/<endereço> de um site suspenso mostra uma página neutra (sem nome do site, sem valores em reais) e com "noindex"; e a versão em cache da página normal não relê o banco a cada visita. Pulado se o frontend não foi construído.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; cf05465 perf(publico): otimiza cache HTML e carregamento dos avatares

  Cenário: A página de site suspenso é neutra e não é indexada
    Quando um visitante abre /p/<endereço> duas vezes antes do vencimento
    Então a segunda resposta é igual e não relê o documento no repositório
    Quando o período vence e ele abre de novo
    Então vê uma página 200 com "noindex", sem o título do site e sem "R$"

  # ---------------- Pix: cobrança, aviso, confirmação ----------------

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: configuração exige cidade do recebedor; QR personalizado vira opcional
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: cobrança nasce persistida com txid exclusivo e QR real com valor + txid
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: solicitação repetida reutiliza a cobrança aberta, sem duplicar
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: gerar o QR não confirma pagamento nem ativa assinatura
  # por quê: o Pix é pagamento manual: a cobrança precisa de chave, nome e cidade do recebedor, ter um QR com o valor e um identificador exclusivo (txid), e pedir de novo não pode criar duas cobranças; só gerar o QR não dá acesso.
  # origem: 69f9099 feat(assinatura): plano site no ar e confirmacao manual do Pix; 22ee735 feat(admin): central administrativa...

  @unitario @backend @CT-ASS-016 @e2e @frontend @CT-ASS-017
  Cenário: A cobrança Pix nasce com QR, valor e txid exclusivos e ainda não libera acesso
    Quando a administradora configura o Pix sem cidade
    Então a API responde 400, e com cidade ela grava "SAO PAULO" normalizado e libera a contratação
    Quando a conta pede um pagamento
    Então a cobrança fica "pendente", o txid é alfanumérico e diferente do de outra conta e o QR tem valor e txid dentro de um payload válido
    E pedir de novo devolve a mesma cobrança (uma só)
    E a assinatura continua "pendente" com acesso de origem "nenhuma"

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: Pix manual só ativa após aviso e confirmação administrativa, por 30 dias
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: informar o pagamento avisa a administração por e-mail
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: confirmação exige referência bancária, registra e avisa a conta
  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: Pix semiautomático: administração confirma, plano libera serviço e a resposta chega para a dona
  # por quê: a regra do dinheiro: aceitar a proposta -> cobrança -> a pessoa informa o nome de quem pagou -> só então a administradora confere e confirma com uma referência bancária; só a confirmação libera 30 dias de acesso. Dois avisos por e-mail (administração e cliente) e auditoria.
  # origem: 69f9099 feat(assinatura): plano site no ar e confirmacao manual do Pix; 22ee735 feat(admin): central administrativa...

  @unitario @backend @CT-ASS-018
  Cenário: A assinatura só ativa depois que a administradora confirma o Pix informado
    Quando a conta pede o pagamento sem aceitar a proposta
    Então a API responde 400 VALIDATION_ERROR
    Quando ela aceita, recebe a cobrança de R$ 19,90 do plano "essencial" e tenta a administradora confirmar antes do aviso
    Então a confirmação responde 409 e o próprio aviso não aprova
    Quando ela informa o pagamento sem nome ou só com espaços
    Então a API responde 400 (VALIDATION_ERROR e NOME_PAGADOR_INVALIDO)
    Quando ela informa o nome do pagador e a administradora confirma com a referência bancária
    Então a cobrança fica "pago" com a referência, a situação da conta passa a "ativa", o acesso vem da "assinatura" por 30 dias e publicar funciona
    E sem referência ou com referência curta a confirmação devolve 400, a segunda confirmação devolve 409 e o evento guarda a referência
    E a administração recebe um e-mail ao ser informado e a conta recebe a confirmação com o novo vencimento
    E na tela a cobrança mostra "Aguardando aviso" sem o botão de confirmar, depois da informação surge "Confirmar recebimento" e ao confirmar vira "Confirmado"

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: a mesma referência bancária não aprova outra cobrança
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: duas confirmações simultâneas produzem uma única ativação
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: confirmações simultâneas da mesma cobrança: uma vence, a outra recebe 409
  # por quê: um mesmo comprovante não pode pagar duas cobranças (REFERENCIA_BANCARIA_EM_USO) e dois cliques simultâneos de confirmação não podem somar 60 dias.
  # origem: 22ee735 feat(admin): central administrativa...; 69f9099 feat(assinatura): plano site no ar e confirmacao manual do Pix

  @unitario @backend @CT-ASS-019
  Cenário: Confirmar duas vezes nunca soma dias nem reaproveita comprovante
    Dado duas cobranças informadas
    Quando a administradora tenta confirmar a segunda com a referência já usada na primeira
    Então a API responde 409 REFERENCIA_BANCARIA_EM_USO e a cobrança segue "informado"
    Quando duas confirmações da mesma cobrança chegam ao mesmo tempo
    Então uma devolve 200 e a outra 409 e o acesso soma 30 dias, não 60

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: renovação mensal soma 30 dias sem retirar dias já pagos
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: renovação antes do vencimento soma 30 dias ao período vigente
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: renovação depois do vencimento conta 30 dias da confirmação
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: plano anual libera 365 dias após a confirmação manual
  # por quê: renovar cedo não pode desperdiçar dias já pagos; renovar tarde não pode empilhar datas passadas; plano anual dura 365 dias.
  # origem: 69f9099 feat(assinatura): plano site no ar e confirmacao manual do Pix

  @unitario @backend @CT-ASS-020
  Cenário: A renovação soma 30 dias ao que sobra e o plano anual dura 365
    Quando a conta renova antes do vencimento
    Então o novo vencimento é exatamente 30 dias depois do anterior
    Quando a conta renova depois de vencida
    Então o período conta 30 dias a partir da confirmação
    E um plano anual confirmado libera 365 dias

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: recusa fica no histórico e permite uma nova solicitação
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: histórico registra as mutações administrativas comerciais
  # por quê: recusar um Pix é registrado (status "falhou") e a pessoa pode tentar de novo com outra cobrança; toda ação comercial vira evento de auditoria.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-ASS-021
  Cenário: Pix recusado abre caminho para nova cobrança e tudo fica na auditoria
    Quando a administradora recusa um pagamento informado com justificativa
    Então a cobrança fica "falhou" e um novo pedido gera outra cobrança
    E a auditoria tem "pix_alterado", "pagamento_confirmado", "pagamento_recusado", "cortesia_concedida" e "cortesia_revogada"

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: usuário não configura Pix, não confirma pagamentos e não acessa outra conta
  # por quê: conta comum nunca configura Pix nem confirma pagamento (403) e o id de uma cobrança alheia responde 404 para não revelar que existe.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-ASS-022
  Cenário: Conta comum não mexe em dinheiro nem enxerga cobrança alheia
    Quando uma conta comum tenta configurar o Pix, confirmar um pagamento ou informar o pagamento de outra conta
    Então as duas primeiras ações respondem 403 e a terceira 404

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: promoção com cobrança aberta: administração não contrata, publica sem assinatura e pode encerrar o teste sem simular pagamento
  # por quê: uma conta promovida a administradora com cobrança aberta não pode ficar com cobrança zumbi: perde ofertas e Pix, publica sem assinatura, a cobrança não pode ser confirmada (409) mas pode ser recusada e a assinatura vira "cancelada".
  # origem: 046a73c fix(comercial): isenta administradores e resolve cobrancas anteriores

  @unitario @backend @CT-ASS-023
  Cenário: Uma conta promovida com cobrança aberta é isentada sem simular pagamento
    Dado uma conta com cobrança Pix aberta
    Quando a administradora promove essa conta a administradora
    Então a sessão antiga cai, a nova assinatura traz acesso "administradora", valor 0, sem Pix, sem ofertas e a cobrança segue "pendente"
    E pedir nova cobrança responde 400 CONTA_NAO_PERMITIDA e publicar funciona
    E confirmar a cobrança responde 409 e recusá-la deixa a assinatura "cancelada" sem registrar pagamento

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: preparação do Asaas é privada e nunca ativa cobrança automática
  # por quê: o Asaas (cobrança automática) só está preparado: a leitura exige login e papel, nunca devolve a chave e a modalidade "asaas" não pode ser ativada (404).
  # origem: b14c7ba feat(comercial): compacta pagamentos e prepara modalidade Asaas

  Cenário: A preparação do Asaas não ativa cobrança automática nem vaza a chave
    Quando a rota de modalidades é lida sem token e com conta comum
    Então a API responde 401 e 403
    E com a administradora a modalidade ativa é "manual" e o Asaas não está integrado
    E depois de configurar o ambiente o corpo traz só indicadores, sem o valor da chave, e tentar ativar "asaas" devolve 404

  # ---------------- Suspensão e retorno ao ar ----------------

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: pagamento confirmado libera publicar de novo, no mesmo endereço
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: site suspenso pelo vencimento volta ao ar sozinho quando o pagamento é confirmado
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/pix-semiautomatico.test.mjs :: site suspenso por trial vencido reativa no mesmo endereço após a confirmação
  # por quê: pagar depois de vencer deve devolver o site ao mesmo endereço, sem republicar e sem perder conteúdo (inclusive invalidando o cache de "suspenso").
  # origem: 22ee735 feat(admin): central administrativa...; 69f9099 feat(assinatura): plano site no ar e confirmacao manual do Pix

  @unitario @backend @CT-ASS-024 @CT-ASS-025
  Cenário: Pagar depois de vencer devolve o site ao mesmo endereço
    Dado um site com o teste grátis vencido e suspenso
    Quando a conta paga e a administradora confirma
    Então a assinatura passa a ser a origem do acesso, o site volta com o mesmo endereço e o mesmo conteúdo sem republicar e a versão publicada foi preservada

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: cortesia libera publicação e sua revogação preserva o site já publicado
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: cortesia de transição preserva o site legado mesmo revogada e muito depois
  # por quê: a administradora pode liberar uma conta sem cobrar (cortesia); revogar não derruba o que já estava no ar, mas impede novas publicações.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @e2e @frontend @CT-ASS-026
  Cenário: A cortesia libera publicar e, revogada, preserva o que já estava no ar
    Quando a administradora concede cortesia com justificativa e a conta publica
    E a cortesia é revogada (inclusive 400 dias depois)
    Então o site continua no ar, mas uma nova publicação responde 402

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: suspensão manual exige papel e justificativa, derruba o acesso mesmo pago, e a reativação devolve
  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: suspensão manual: visitante vê página neutra sem dados financeiros e o conteúdo é preservado
  # por quê: a suspensão manual vence a assinatura: mesmo paga, a conta suspensa tem o site fora do ar; só administradora faz isso, com justificativa, e o visitante vê uma página neutra sem informação financeira.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @e2e @frontend @CT-ASS-027
  Cenário: A campanha só aparece na vigência e só a administradora a configura
    Quando a administradora salva e publica uma campanha
    Então a vitrine pública e o painel da conta mostram o aviso
    E sem login a leitura da configuração devolve 401 e conta comum recebe 403 ao alterar
    E fim antes do início responde 400 e, com início no futuro ou fim no passado, a campanha pública volta nula

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: regua comercial: permissao, boas-vindas, renovacao, deduplicacao e pausa na conferencia Pix
  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: comunicacoes: mensagem de boas-vindas configurada pela administracao
  # por quê: a régua de mensagens é configurada pela administradora e vira e-mail e aviso no painel: só ela edita, variáveis inválidas são recusadas, o texto vem escapado (sem HTML injetado), cada marco sai uma vez e quem tem Pix em conferência não recebe cobrança de vencimento.
  # origem: eca0c22 feat(comercial): integra campanhas, cupons, combos e comunicacoes

  Cenário: O Comercial abre as 12 abas em qualquer tema e tamanho e navega por teclado
    Quando a administradora percorre as abas em claro/escuro e larguras de 1440, 768 e 390
    Então cada aba mostra seu painel, o indicador tem cor e 7px e nada ultrapassa a largura
    E em telas pequenas as abas têm pelo menos 44px, só uma tem tabindex 0 e Home/End movem o foco para a primeira e a última
    E a prévia de campanha e de comunicação mostra o texto digitado

  # ---------------- BR Code (QR do Pix) ----------------

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/br-code.test.mjs :: CRC16-CCITT FALSE bate com vetores conhecidos (check value e payload oficial BCB)
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/br-code.test.mjs :: payload oficial do BCB passa na validação estrutural e de checksum
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/br-code.test.mjs :: payload de referência confere campo a campo e CRC contra construção independente
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/br-code.test.mjs :: round-trip: payload gerado valida; adulteração de checksum ou conteúdo é rejeitada
  # por quê: um QR Pix com um dígito errado não é aceito pelo banco e o dinheiro não chega. O teste compara com o exemplo oficial do Banco Central e com uma segunda implementação independente do CRC, e prova que o validador detecta alteração de valor, truncamento e CRC adulterado.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @backend @CT-ASS-028 @CT-ASS-029
  Cenário: O payload do QR Pix bate com o padrão do Banco Central e detecta adulteração
    Quando o CRC é calculado para "123456789" e para o payload oficial
    Então saem "29B1" e "1D3D", iguais ao cálculo independente
    E o payload montado tem os campos na ordem, no formato ID+tamanho+valor, e é igual à construção manual
    E mudar o último dígito, o valor, truncar, remover um campo obrigatório, usar CRC minúsculo ou "lixo" torna o payload inválido

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/br-code.test.mjs :: centavos → reais exato: 1 centavo, valores grandes e omissão do campo 54
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/br-code.test.mjs :: normalização: acentos removidos, maiúsculas e limites de nome/cidade
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/br-code.test.mjs :: txid: sanitizado, limitado a 25 alfanuméricos, padrão *** e exclusivo quando solicitado
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/br-code.test.mjs :: entradas inválidas são rejeitadas na montagem
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/br-code.test.mjs :: QR data URL PNG gerado localmente e Copia e Cola é o próprio payload
  # por quê: o valor em centavos vira "29.90" sem erro de arredondamento; nome e cidade viram maiúsculas sem acento e com o tamanho que o padrão aceita; o txid é seguro e exclusivo; entradas inválidas falham cedo; o QR é um PNG gerado dentro do servidor (sem serviço externo) e o "copia e cola" é o próprio payload.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  Cenário: Valores, nomes, txid e imagem do QR são gerados com segurança
    Quando valores de 1 centavo a 999999999999 são convertidos e o nome "José Conceição" é normalizado
    Então saem "0.01" até "9999999999.99", "JOSE CONCEICAO" e valor zero omite o campo 54
    E chave vazia ou longa, nome vazio e cidade só com símbolos lançam erro
    E o txid "_pedido-42 çã!" vira "pedido42ca", vazio vira "***" e dois txids gerados nunca se repetem
    E o QR é um PNG válido (assinatura 89 50 4E 47) e um payload corrompido não gera QR

  # ===== REVISÃO DE QUALIDADE =====
  #
  # a) REDUNDÂNCIAS
  #  - tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: "primeira publicação inaugura o trial de 30 dias..." repete
  #    periodo-gratuito.test.mjs :: "trial nasce na primeira publicação..." e "vencido o trial...". Manter o de periodo-gratuito (mais completo,
  #    cobre também o limite de 1 site e os 403 nas rotas públicas) e remover o de assinaturas.
  #  - assinaturas.test.mjs :: "renovação mensal soma 30 dias sem retirar dias já pagos" repete pix-semiautomatico.test.mjs :: "renovação antes do
  #    vencimento soma 30 dias...". Manter o de pix-semiautomatico (tem também o caso "depois do vencimento").
  #  - assinaturas.test.mjs :: "duas confirmações simultâneas produzem uma única ativação" e pix-semiautomatico.test.mjs :: "confirmações
  #    simultâneas da mesma cobrança..." provam a mesma corrida (200 + 409). Manter o de assinaturas (confere que o acesso não soma 60 dias, que é o
  #    efeito que importa) e levar para ele a asserção da referência vencedora.
  #  - Três testes provam "pagar depois de vencer devolve o site": periodo-gratuito :: "pagamento confirmado libera publicar de novo",
  #    periodo-gratuito :: "site suspenso pelo vencimento volta ao ar sozinho..." e pix-semiautomatico :: "site suspenso por trial vencido reativa...".
  #    Manter só o segundo de periodo-gratuito (prova o retorno sem republicar e o cache invalidado); o de pix só acrescenta a rota /p/<endereço>.
  #  - assinaturas.test.mjs :: "cortesia libera publicação e sua revogação preserva..." sobrepõe periodo-gratuito.test.mjs :: "cortesia de transição
  #    preserva o site legado...". Manter o de periodo-gratuito (testa também 400 dias depois) e a asserção de 402 após revogar.
  #  - planos.test.mjs :: "aceite sem cupom recusa preço desatualizado" e o e2e "checkout sem cupom: exige novo aceite" provam a mesma regra
  #    PRECO_ALTERADO em dois níveis. Aceitável (regra no servidor, ligação na tela); o e2e pode ficar só com o que é da tela.
  #  - Os testes e2e "beneficios comerciais", "campanha", "combo e cupom" e "comunicacoes" repetem, por interface, regras já provadas em planos.test.mjs
  #    e periodo-gratuito.test.mjs. Úteis como prova de que a tela salva o que a API aceita; não devem repetir os números de negócio.
  #  - tests/e2e/frontend/plataforma/autenticacao/configuracoes-da-conta.spec.ts :: "a pessoa vê o Pix..." (API simulada) repete o fluxo real de Pix
  #    do e2e "Pix semiautomático". Está no módulo de autenticação; manter apenas o real.
  #
  # b) TESTES FRACOS OU ALEATÓRIOS
  #  - comercial-g3.spec.ts :: "trial nasce na publicação..." e "suspensão manual..." são pulados sem E2E_COM_ASSINATURA=1; o resto é pulado
  #    com BASE_URL. Em execução padrão parte do arquivo "passa" sem rodar.
  #  - comercial-g3.spec.ts :: "navegacao administrativa: indicadores coloridos" e "refinamento comercial" afirmam coisas como "cor diferente de
  #    transparente" e "12 abas" (número fixo). Quebram quando se acrescenta uma aba e não detectam cor errada.
  #  - periodo-gratuito.test.mjs :: "regua comercial" é um teste de ~50 linhas que mistura permissão, boas-vindas, escape de HTML, vencendo,
  #    vencida e pausa de Pix; se falhar no meio, não diz qual regra quebrou. Dividir por regra.
  #  - periodo-gratuito.test.mjs :: "página HTML de site suspenso" é pulado quando o frontend não foi construído (build/frontend/index.html).
  #  - planos.test.mjs :: "permissões de cardápio e WhatsApp..." (70+ linhas) mistura cardápio, WhatsApp, efeitos e histórico num teste só.
  #  - comercial-reflexo-nos-usuarios.test.mjs (módulo administração) e periodo-gratuito.test.mjs usam esperas fixas com setTimeout/setImmediate
  #    para aguardar e-mails; dependem de tempo, não de evento.
  #  - assinaturas.test.mjs :: "histórico registra as mutações administrativas comerciais" só confere que a ação aparece na lista, não o autor nem o
  #    conteúdo (isso é coberto em administracao/papel-de-administrador).
  #
  # c) LACUNAS
  #  - POST /me/assinatura/cancelar (cancelar a assinatura) não tem teste de comportamento (só aparece na auditoria de rotas).
  #  - GET /admin/comercial/visao-geral e GET /admin/comercial/clientes (indicadores e lista do Comercial) não têm teste que confira os números.
  #  - POST /admin/comercial/planos (criar plano novo a partir de outro, usado pelo combo) só é exercitado pela tela; não há teste de API para as
  #    validações (nome repetido, origem inexistente).
  #  - Não há teste de PostgreSQL para assinaturas, pagamentos, cupons e planos (tudo é repositório em memória).
  #  - Não há teste de vencimento da assinatura paga em si (conta paga que vence e perde o site), só do período gratuito e dos lembretes de vencimento.
  #  - Não há teste de reembolso/estorno nem de pagamento duplicado pelo banco (dois Pix para a mesma cobrança).
  #  - A integração automática (Asaas) só tem o teste de que ela não liga; o webhook e a conciliação não existem nem são testados.

