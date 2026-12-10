# language: pt
@documentacao @e2e @frontend @inc @FEAT-INC-01
Funcionalidade: Protótipo incorporado no site
  # Identificador: FEAT-INC-01
  # Módulo: sites-gerados/componentes/incorporar
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: abrir, dentro de um site da conta, uma página entregue pelo próprio serviço (o protótipo do primeiro cliente)
  # Cenários: 1 (identificados como CT-INC-NNN; cada um lista em "# prova:" o teste que o executa)
  Como cliente comercial em demonstração
  Quero abrir o protótipo dentro do meu site
  Para avaliar, publicar e testar antes de levar cada parte para os componentes do sistema

  @e2e @frontend @CT-INC-001
  Cenário: Site com o protótipo incorporado publica, ocupa a tela toda e obedece aos ajustes do editor
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/incorporar/prototipo-incorporado.spec.ts :: site com o protótipo incorporado: publica, abre como visitante e o protótipo roda dentro da página
    # por quê: garante que o protótipo, entregue isolado e sem acesso à sessão, roda de verdade dentro da página pública (sem violação de segurança nem erro de script), em tela cheia e sem a barra de simulação, e que Conteúdo (telefone), Desempenho (módulo de fidelidade desligado) e Aparência (cor de destaque) chegam até ele
    # origem: pedido do cliente: o site deve ser respeitado visualmente e os ajustes ficarem em Conteúdo, Aparência e Desempenho
    Dado uma conta nova que publicou um site só com o protótipo incorporado, com telefone, módulo de fidelidade desligado e destaque verde
    Quando o visitante abre a página pública
    Então a resposta do protótipo traz política de segurança isolada (sandbox) e sem rede
    E a página não tem cabeçalho, título de seção nem rodapé da plataforma e o quadro ocupa a largura toda
    E o protótipo abre só o site público, sem a barra de simulação
    E o telefone digitado aparece em Local, a carteira de fidelidade some e a cor de destaque é a escolhida
    E nenhum erro de script nem violação de segurança é registrado
