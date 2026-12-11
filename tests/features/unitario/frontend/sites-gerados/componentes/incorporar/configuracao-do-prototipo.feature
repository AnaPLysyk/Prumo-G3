# language: pt
@documentacao @unitario @frontend @inc @FEAT-INC-02
Funcionalidade: Ajustes do protótipo incorporado
  # Identificador: FEAT-INC-02
  # Módulo: sites-gerados/componentes/incorporar
  # Tipo de teste: unitário · Camada: frontend
  # Objetivo: transformar os campos do editor (Conteúdo, Aparência, Desempenho) nos ajustes que o protótipo aplica na tela
  # Cenários: 4 (identificados como CT-INC-NNN; cada um lista em "# prova:" o teste que o executa)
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
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/incorporar-configuracao.test.mjs :: os ajustes iniciais trazem os dados reais da Gunzel e os dez módulos ligados
    # por quê: o componente já nasce preenchido com endereço, CEP e os dez módulos ligados, sem inventar dados
    # origem: pedido do cliente: o site deve respeitar o que o protótipo tem
    Dado o componente recém-criado
    Quando a configuração é montada
    Então o endereço e o CEP são os da Gunzel, os dez módulos estão ligados e as regras são 5, 5 e 30 minutos

  @unitario @frontend @CT-INC-004
  Cenário: Só páginas do próprio serviço são aceitas
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/incorporar-configuracao.test.mjs :: só aceita páginas do próprio serviço em /prototipos/
    # por quê: impede que o componente abra páginas de terceiros ou caminhos fora de /prototipos/
    # origem: segurança do componente "Protótipo incorporado"
    Dado endereços de fora, com "..", com parâmetros extras e "javascript:"
    Quando o destino é validado
    Então todos são recusados e só /prototipos/*.html (com ?vista=site opcional) é aceito

  @unitario @frontend @CT-INC-007
  Cenário: O anúncio de entrada leva duração e vídeos e o módulo liga ou desliga
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/incorporar-configuracao.test.mjs :: o anúncio de entrada leva duração e vídeos, com limites, e o módulo liga ou desliga
    # por quê: a edição do anúncio no Desempenho grava linhas em Conteúdo; o protótipo só recebe valores válidos (5 a 60 s, ids de vídeo inteiros)
    # origem: pedido do cliente: o anúncio é um módulo editável no Desempenho
    Dado as linhas de Conteúdo com módulo do anúncio desligado, duração 90 e vídeos "0, 2, x, -1, 5"
    Quando a configuração do protótipo é montada
    Então o módulo do anúncio fica desligado, a duração fica em 60 segundos e os vídeos válidos são 0, 2 e 5

  @unitario @frontend @CT-INC-009
  Cenário: As pessoas da equipe viram profissionais do protótipo
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/incorporar-configuracao.test.mjs :: as pessoas da equipe viram profissionais do protótipo (nome, função, foto e id), sem nome sem pessoa
    # por quê: o nome e a foto escritos no editor precisam chegar à agenda e ao Desempenho; linha sem nome não cria profissional
    # origem: pedido do cliente: clicar na pessoa da equipe e poder trocar foto e nome, refletindo no Desempenho
    Dado as linhas de Conteúdo com uma pessoa completa, uma sem nome e uma linha de outro tipo
    Quando a configuração do protótipo é montada
    Então só a pessoa com nome vira profissional, com função, foto e id

