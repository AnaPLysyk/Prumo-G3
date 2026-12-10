# language: pt
@documentacao @e2e @frontend @ass @FEAT-ASS-01
Funcionalidade: Período gratuito, planos, Pix e assinatura
  # Identificador: FEAT-ASS-01
  # Módulo: plataforma/assinaturas
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que o site fique no ar enquanto o acesso é válido, saia do ar sem apagar nada quando vence e volte quando regulariza
  # Cenários: 3 (identificados como CT-ASS-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @integracao @e2e @backend @frontend @CT-ASS-001 @unitario @CT-ASS-002
  Cenário: O cupom desconta no servidor, vale uma vez e não muda o preço recorrente
    Quando uma conta comum tenta criar um cupom ou a administradora o cria com valor inválido
    Então a API responde 403 e 400
    E um cupom vencido ou inexistente, ou aplicado a outro plano, é recusado (400)
    E a simulação devolve o total certo, contratar com valor aceito errado devolve 409 e várias contratações simultâneas criam uma só cobrança
    E a cobrança guarda o código do cupom e o desconto, mas a assinatura mantém o preço cheio
    E depois de confirmado o pagamento, o cupom não vale de novo para a mesma conta
    E na tela o cupom "COMBO30" mostra o total R$ 27,93, o Pix sai com 27.93 e o histórico de pagamentos cita o código

  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: campanha comercial: configuracao, exibicao, permissoes e vigencia
  # por quê: a campanha (banner comercial) só aparece dentro da vigência, só a administradora a configura (conta comum 403, sem login 401), data de fim antes do início é recusada e fora do período a vitrine vem sem campanha.
  # origem: eca0c22 feat(comercial): integra campanhas, cupons, combos e comunicacoes

  Cenário: A régua comercial manda boas-vindas e lembretes sem duplicar nem cobrar quem está em conferência
    Quando uma conta comum tenta salvar a régua ou a administradora usa uma variável inexistente
    Então a API responde 403 e 400 e salvar a régua não envia mensagem
    E uma conta nova recebe a boas-vindas personalizada (assunto com o nome, "<teste>" escapado) e um aviso no painel
    E a assinatura vencendo e vencida saem nos dias configurados, uma vez, e a conta com Pix informado não recebe nenhum dos dois
    E na tela a mensagem de boas-vindas aparece em "Minha conta" depois de salva

  # ---------------- Telas do Comercial ----------------

  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: Comercial: aba Autorizações permite editar só o site autorizado, com evidências claro/escuro/mobile
  # por quê: a administradora só pode abrir o rascunho do site que a dona autorizou; a edição é auditada ("edicao_administrativa") e o conteúdo chega na conta da dona. (Regra detalhada em servicos.feature.)
  # origem: e7397ff ci: testes do Comercial rodam no CI com a regra real de publicação (E2E_COM_ASSINATURA=1); 22ee735 feat(admin): central administrativa...

  @e2e @frontend @CT-ASS-003
  Cenário: A aba Autorizações edita só o site autorizado
    Dado uma dona que concedeu autorização pela API
    Quando a administradora abre a aba Autorizações e salva uma edição
    Então a linha mostra "Ativa", a revisão e "Rascunho salvo. A dona foi avisada"
    E a auditoria traz "edicao_administrativa" e o site da dona tem o conteúdo editado

  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: navegacao administrativa: indicadores coloridos em todas as abas nos dois temas
  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: refinamento comercial: previa, filtros, variaveis e responsividade
  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: navegacao responsiva dos modulos administrativos sem corte horizontal
  # por quê: o Comercial tem 12 abas; estes testes garantem que todas abrem (painel certo, ARIA correto), têm a cor do indicador no tema claro e escuro, cabem em celular/tablet/desktop, navegam por teclado (setas, Home/End) e que a prévia de campanha e comunicação reflete o texto digitado. Medem layout e acessibilidade, não regra de negócio.
  # origem: 3bdac78 fix(ui): melhora responsividade e valida toque e rotacao; 6d31cfa fix(ci): corrige regressao responsiva e espera das abas
