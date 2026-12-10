# language: pt
@documentacao @e2e @frontend @inc @FEAT-INC-01
Funcionalidade: Protótipo incorporado no site
  # Identificador: FEAT-INC-01
  # Módulo: sites-gerados/componentes/incorporar
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: abrir, dentro de um site da conta, uma página entregue pelo próprio serviço (o protótipo do primeiro cliente)
  # Cenários: 4 (identificados como CT-INC-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @e2e @frontend @CT-INC-005
  Cenário: O site começa no topo e a gestão do proprietário abre só no modo de gestão
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/incorporar/prototipo-incorporado.spec.ts :: protótipo: modo só o site começa no topo e modo gestão abre o painel do proprietário sem o site público
    # por quê: o site público mostra só o site, com o cabeçalho colado no topo; agenda, equipe, mensagens e demais telas do gestor ficam no modo de gestão, usado na tela Desempenho
    # origem: pedido do cliente: o site fica só com o site e toda a informação do gestor fica no Desempenho
    Dado o protótipo aberto em "só o site" e depois em "gestão"
    Quando a página carrega
    Então o cabeçalho do site começa no topo, sem o vão da barra de simulação
    E a gestão abre no Proprietário, sem a barra do protótipo, o site público, a entrada nem o editor, e troca para Profissional, WhatsApp e o horário simulado por mensagem do Prumo

  @e2e @frontend @CT-INC-006
  Cenário: O anúncio de entrada cobre a tela toda e some ao pular
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/incorporar/prototipo-incorporado.spec.ts :: anúncio de entrada cobre a tela toda sem rolagem e some ao pular
    # por quê: o anúncio não pode deixar rolagem nem faixa em branco; enquanto toca, o quadro ocupa a tela inteira e a página não rola, e ao pular tudo volta ao lugar
    # origem: pedido do cliente: o anúncio aproveita todo o espaço ou a pessoa clica em pular
    Dado um site publicado só com o protótipo incorporado
    Quando o visitante abre a página pública e o anúncio de entrada começa
    Então o quadro cobre a janela inteira e a página não rola
    E ao clicar em Pular o anúncio some e a rolagem volta ao normal

  @e2e @frontend @CT-INC-008
  Cenário: Com o módulo Anúncio desligado o site publicado abre sem anúncio
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/incorporar/prototipo-incorporado.spec.ts :: módulo Anúncio desligado: o site publicado abre direto, sem anúncio de entrada
    # por quê: o dono pode desligar o anúncio em Conteúdo; o visitante não deve vê-lo
    # origem: pedido do cliente: o anúncio é um módulo (como campanhas e cupons) e só aparece no site publicado
    Dado um site publicado com o módulo Anúncio desligado
    Quando o visitante abre a página pública
    Então o anúncio de entrada não aparece e o site abre direto

