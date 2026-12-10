# language: pt
@documentacao @unitario @frontend @inc @FEAT-INC-02
Funcionalidade: Ajustes do protótipo incorporado
  # Identificador: FEAT-INC-02
  # Módulo: sites-gerados/componentes/incorporar
  # Tipo de teste: unitário · Camada: frontend
  # Objetivo: transformar os campos do editor (Conteúdo, Aparência, Desempenho) nos ajustes que o protótipo aplica na tela
  # Cenários: 3 (identificados como CT-INC-NNN; cada um lista em "# prova:" o teste que o executa)
  Como cliente comercial em demonstração
  Quero mudar dados, cores e regras do protótipo pelo editor
  Para o protótipo respeitar o que está em Conteúdo, Aparência e Desempenho

  @unitario @frontend @CT-INC-002
  Cenário: Itens de Conteúdo viram ajustes do site, dos módulos e das regras
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/incorporar-configuracao.test.mjs :: os itens de Conteúdo viram os ajustes do site, dos módulos e das regras do protótipo
    # por quê: cada linha "chave | valor" precisa chegar ao protótipo com o nome certo; módulo desconhecido e número inválido são ignorados em vez de quebrar a tela
    # origem: pedido do cliente: tudo do protótipo deve ser editável
    Dado itens com nome, telefone, comodidades, pagamento, módulos e regras
    Quando a configuração é montada
    Então site, módulos, regras e fidelidade saem com os valores certos e o que é inválido é ignorado

  @unitario @frontend @CT-INC-003
  Cenário: Ajustes iniciais trazem os dados reais da Gunzel
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/incorporar-configuracao.test.mjs :: os ajustes iniciais trazem os dados reais da Gunzel e os oito módulos ligados
    # por quê: o componente já nasce preenchido com endereço, CEP e os oito módulos ligados, sem inventar dados
    # origem: pedido do cliente: o site deve respeitar o que o protótipo tem
    Dado o componente recém-criado
    Quando a configuração é montada
    Então o endereço e o CEP são os da Gunzel, os oito módulos estão ligados e as regras são 5, 5 e 30 minutos

  @unitario @frontend @CT-INC-004
  Cenário: Só páginas do próprio serviço são aceitas
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/incorporar-configuracao.test.mjs :: só aceita páginas do próprio serviço em /prototipos/
    # por quê: impede que o componente abra páginas de terceiros ou caminhos fora de /prototipos/
    # origem: segurança do componente "Protótipo incorporado"
    Dado endereços de fora, com "..", com parâmetros extras e "javascript:"
    Quando o destino é validado
    Então todos são recusados e só /prototipos/*.html (com ?vista=site opcional) é aceito
