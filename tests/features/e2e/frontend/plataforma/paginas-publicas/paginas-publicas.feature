# language: pt
@executavel @e2e @frontend @pag @FEAT-PAG-03 @paginas-publicas
Funcionalidade: Páginas públicas
  # Identificador: FEAT-PAG-03
  # Módulo: plataforma/paginas-publicas
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: entender a ferramenta e as regras antes de criar uma conta
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/e2e/frontend/plataforma/paginas-publicas/
  Como pessoa sem conta
  Quero ler a documentação, os planos, os termos e a privacidade sem entrar
  Para entender a ferramenta e as regras antes de criar uma conta

  @CT-PAG-016
  Esquema do Cenário: O link "<pagina>" abre a página certa, que rola até o fim em tela de <largura>x<altura>
    Dado que a pessoa usa uma tela de <largura> por <altura> pixels
    Quando ela abre "<pagina>" pelo rodapé da tela inicial
    Então a rota é "/<rota>"
    E a página não tem rolagem horizontal
    E a página rola até o fim, e só "planos" pode caber sem rolagem
    E o rodapé da página fica visível

    Exemplos:
      | largura | altura | pagina        | rota          |
      | 1280    | 600    | Como funciona | documentacao  |
      | 1280    | 600    | Planos        | planos        |
      | 1280    | 600    | Termos        | termos        |
      | 1280    | 600    | Privacidade   | privacidade   |
      | 390     | 640    | Como funciona | documentacao  |
      | 390     | 640    | Planos        | planos        |
      | 390     | 640    | Termos        | termos        |
      | 390     | 640    | Privacidade   | privacidade   |

  @CT-PAG-017
  Cenário: A documentação pública explica a ferramenta e não expõe termos técnicos internos
    Dado que a tela inicial está aberta
    Quando ela clica em "Entender como funciona"
    Então a rota é "/documentacao"
    E a página tem os títulos "Entenda o Prumo" e "Do cadastro ao site publicado"
    E a página explica que "Rascunho e publicação são separados"
    E a página não menciona token, JWT_SECRET nem DATABASE_URL

  @CT-PAG-018
  Cenário: A página de planos mostra só planos pagos disponíveis, sem login
    Dado que a API lista os planos públicos e todos estão disponíveis e são pagos
    Quando ela abre a página "/planos"
    Então o título "Planos e preços" aparece com um cartão por plano
    E o link "Termos de uso" está visível

  @CT-PAG-019
  Cenário: Termos e privacidade abrem sem login e ficam ligados na tela inicial
    Dado que a tela inicial está aberta
    Quando ela clica no link "Termos" do rodapé
    Então o título "Termos de uso" aparece
    Quando ela clica em "Política de privacidade"
    Então o título "Política de privacidade" aparece

  # ===== HISTÓRICO MIGRADO DA DOCUMENTAÇÃO ANTERIOR =====
  # Cenários que a documentação descrevia antes de este teste virar feature executável:
  # Documentação, Planos, Termos e Privacidade abrem pelo rodapé e rolam até o fim
  #   por quê: a documentação pública é a primeira explicação do produto para quem chega; precisa ter os títulos principais e não pode expor termos técnicos internos (token, JWT_SECRET, DATABASE_URL).
  #   origem: 3089a19 feat(documentacao): publica guia e central tecnica editavel
  # A documentação pública explica o produto sem vazar segredos
  #   por quê: a vitrine pública não pode mostrar o plano gratuito nem planos indisponíveis (como o "profissional" legado). Atenção: o teste compara a página com o que a própria API devolve; não garante sozinho que a API filtre certo.
  #   origem: e2e5f03 feat(institucional): páginas públicas de Planos, Termos de uso e Política de privacidade, com GET /api/v1/planos
  # A página de Planos lista só os planos pagos e disponíveis
  #   por quê: Termos e Privacidade são obrigatórios para pedir aceite de assinatura e dados pessoais; precisam estar acessíveis sem login e ligados entre si. O teste só confere os títulos, não o conteúdo.
  #   origem: e2e5f03 feat(institucional): páginas públicas de Planos, Termos de uso e Política de privacidade, com GET /api/v1/planos
  # Termos e Privacidade abrem sem login
  #   por quê: as páginas abertas usam os mesmos "tokens" do sistema de design (fundo e raio do botão vêm das variáveis, não de valores soltos) e o tema escolhido (claro/escuro) se mantém ao ir e voltar do login, em três larguras.
  #   origem: fcc3e8b feat(institucional): aplica design system nas paginas publicas
