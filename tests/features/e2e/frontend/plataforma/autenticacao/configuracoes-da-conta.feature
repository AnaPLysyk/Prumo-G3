# language: pt
@executavel @e2e @frontend @aut @FEAT-AUT-09 @autenticacao
Funcionalidade: Configurações da conta
  # Identificador: FEAT-AUT-09
  # Módulo: plataforma/autenticacao
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: cuidar da conta sem sair do editor e sem ativar a assinatura por conta própria
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/e2e/frontend/plataforma/autenticacao/
  Como pessoa logada no editor
  Quero editar meu nome, excluir minha conta e acompanhar minha assinatura pelo botão Minha conta
  Para cuidar da conta sem sair do editor e sem ativar a assinatura por conta própria

  Contexto:
    Dado que a pessoa usa uma tela de 1440 por 900 pixels

  @CT-AUT-044
  Cenário: Abrir Configurações, ver os dados da conta e salvar um novo nome
    Dado que o editor está aberto com a conta "Pessoa Teste" de e-mail "pessoa@teste.local"
    Quando ela abre o painel Minha conta
    Então o painel mostra o nome "Pessoa Teste" e o e-mail "pessoa@teste.local"
    E o botão Salvar não aparece enquanto o nome não muda
    Quando ela troca o nome para "Nome Novo" e salva
    Então o painel avisa "Nome atualizado."
    E a API recebeu PATCH com o nome "Nome Novo"

  @CT-AUT-045
  Cenário: Excluir a conta só habilita depois de digitar o e-mail e leva de volta ao login
    Dado que o editor está aberto com a conta "Pessoa Teste" de e-mail "pessoa@teste.local"
    Quando ela abre o painel Minha conta e escolhe Excluir conta
    Então o botão Excluir definitivamente está desabilitado
    Quando ela confirma com o e-mail "errado@teste.local"
    Então o botão Excluir definitivamente está desabilitado
    Quando ela confirma com o e-mail "PESSOA@teste.local"
    Então o botão Excluir definitivamente está habilitado
    Quando ela clica em Excluir definitivamente
    Então a API recebeu DELETE com o e-mail "PESSOA@teste.local"
    E o editor não aparece
    E o navegador não guarda token de sessão

  @CT-AUT-046
  Cenário: A conta da administradora não mostra a opção de excluir
    Dado que o editor está aberto com uma conta de papel "administradora"
    Quando ela abre o painel Minha conta
    Então o painel mostra o campo Nome
    E o painel não oferece Excluir definitivamente

  @CT-AUT-047
  Cenário: Ver o Pix, copiar a chave e informar o pagamento sem ativar a própria assinatura
    Dado que a assinatura da conta ainda não tem pagamento e o Pix da plataforma está configurado
    E que o editor está aberto com a conta "Pessoa Teste" de e-mail "pessoa@teste.local"
    Quando ela abre o painel Minha conta e a seção Minha assinatura
    Então o botão Contratar Site no ar está desabilitado
    Quando ela aceita a proposta e contrata
    Então o painel mostra o QR Code Pix e a chave "pix@teste.local"
    E a área de pagamento continua aberta com o botão Informar que paguei
    Quando ela informa "Maria da Silva" como quem fez o Pix e confirma o pagamento
    Então o painel mostra "Aguardando conferência"
    E o painel mostra "Pagamento informado. Aguarde a conferência da administradora."

  # ===== HISTÓRICO MIGRADO DA DOCUMENTAÇÃO ANTERIOR =====
  # Cenários que a documentação descrevia antes de este teste virar feature executável:
  # Editar o nome e excluir a conta exigem confirmação e protegem a administradora
  #   por quê: no painel da conta, contratar exige aceitar a proposta, mostra o QR e a chave Pix e informar pagamento só vira "Aguardando conferência", nunca ativa a assinatura sozinho. A API é simulada com page.route, então prova só a ligação da tela.
  #   origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
