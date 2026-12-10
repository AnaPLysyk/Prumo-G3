# language: pt
@documentacao @e2e @frontend @aut @FEAT-AUT-13 @autenticacao @seguranca
Funcionalidade: Nada sensível exposto no navegador
  # Identificador: FEAT-AUT-13
  # Módulo: plataforma/autenticacao
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: garantir que o front-end não mostre nem guarde senha, segredo, dado interno ou o que a pessoa escreveu depois que ela sai
  # Execução: Playwright (spec legado); as regras ficam em tests/utils/autenticacao/exposicao-no-navegador.ts e valem também na homologação
  Como dona de uma conta
  Quero que minha senha, meu token e o que escrevi não fiquem expostos no navegador nem em um computador compartilhado
  Para que o uso da plataforma não crie risco de segurança

  # O que este módulo faz
  # Confere o que um atacante ou a próxima pessoa do mesmo computador conseguiria ler: armazenamento do navegador, cookies
  # visíveis ao JavaScript, HTML da página, URLs, respostas da API, arquivos JS/CSS publicados e cabeçalhos de segurança.
  # Não substitui os testes adversariais de backend (tests/steps/seguranca): este olha só o que chega ao navegador.

  @e2e @frontend @seguranca @CT-AUT-055
  Cenário: Senha, segredo e dados internos não aparecem no navegador, na rede nem no aparelho depois de sair
    # prova: tests/steps/e2e/frontend/plataforma/autenticacao/exposicao-no-navegador.spec.ts :: nada sensível fica visível no navegador, na rede nem no aparelho depois de sair
    # por quê: o token fica no navegador por causa da sessão de 2 horas, mas a senha nunca pode ficar; e o rascunho escrito
    #   ficava em localStorage depois de "Sair", legível por quem usasse o mesmo computador (achado corrigido). O teste confere:
    #   campo de senha do tipo password; senha ausente de localStorage, sessionStorage, cookies legíveis, HTML e URLs; token só com
    #   id, papel, sessão, e-mail e datas; nenhuma resposta da API com campo de senha, hash ou segredo; nenhum segredo do servidor
    #   nem mapa de código nos arquivos JS/CSS; CSP, nosniff, X-Frame-Options, Referrer-Policy e Cache-Control no-store; e, ao sair,
    #   nenhum token, rascunho ou preferência da pessoa no aparelho.
    # origem: auditoria de segurança do front-end pedida na rodada de homologação
    Dado uma conta nova que escreveu um texto e salvou o rascunho
    Quando ela confere o navegador logada, sai e entra de novo
    Então nada sensível aparece e, depois de sair, o aparelho não guarda token nem o texto escrito
