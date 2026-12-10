# language: pt
@documentacao @unitario @backend @aut @FEAT-AUT-03
Funcionalidade: Entrar, manter a sessão e proteger a conta
  # Identificador: FEAT-AUT-03
  # Módulo: plataforma/autenticacao
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: que só eu acesse meus dados e ninguém descubra se um e-mail tem conta
  # Cenários: 23 (identificados como CT-AUT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento autenticacao.feature por tipo de teste e camada
  Como pessoa que usa o Prumo G3 (conta comum ou administradora)
  Quero criar a conta, entrar, recuperar a senha e sair com segurança
  Para que só eu acesse meus dados e ninguém descubra se um e-mail tem conta

  # O que este módulo faz
  #   Cadastro com código por e-mail, login por senha, por código e por Google, troca e recuperação de senha,
  #   sessões (lista, revogação, logout), sessão HttpOnly opcional, segundo fator (TOTP) obrigatório para administradora,
  #   limites de tentativas e de envio de e-mail, edição e exclusão da própria conta.
  # Onde está o código:
  #   backend/plataforma/autenticacao/ (controlador, servico-autenticacao, servico-email, servico-google, sessao-http, mfa-admin)
  #   frontend/plataforma/autenticacao/ (tela inicial, Entrar/Criar conta, barra da conta, sessão)
  # Testes cobertos neste arquivo: 79 (54 unitários de back/front + 25 e2e, sendo 8 deles o mesmo teste repetido por tamanho de tela)
  # Atenção: o servidor de teste usa e-mail falso e código fixo "123456"; nenhum e-mail real sai nestes testes.

  Contexto:
    Dado uma API em memória com o repositório de teste, e-mail simulado e código de confirmação "123456"

  # ---------------- Cadastro, login e códigos ----------------

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: cadastro aguarda confirmação, não revela conta existente e consome o código uma única vez
  # por quê: quem tenta se cadastrar com e-mail alheio não pode descobrir que a conta existe; a conta só nasce depois do código e o código vale uma vez.
  # origem: e8911aa feat: implement complete Prumo authentication

  @unitario @backend @CT-AUT-011 @CT-AUT-012
  Cenário: O cadastro só cria a conta depois do código e não revela e-mail já cadastrado
    Quando alguém pede cadastro com um e-mail novo e outra pessoa pede cadastro com o e-mail da administradora
    Então as duas respostas são idênticas (202, sem token) e só o e-mail novo recebe mensagem
    E a conta nova ainda não existe no repositório
    E um código errado devolve 401, o código certo cria a conta com e-mail verificado e usar o mesmo código de novo devolve 401

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: login não revela se uma conta está bloqueada ou não existe
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-login-invalido.test.mjs :: senha inválida: 401 CREDENCIAIS_INVALIDAS e nenhum token emitido
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-login-invalido.test.mjs :: login exige e-mail e não aceita o campo legado de usuário
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-login-invalido.test.mjs :: após a falha, token inventado não abre rota protegida
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-login-invalido.test.mjs :: controle positivo: credencial correta emite token que a rota protegida aceita
  # por quê: o erro de login tem que ser sempre o mesmo (senha errada, conta bloqueada ou e-mail inexistente), sem token no corpo; o controle positivo garante que o teste negativo não passa por acaso.
  # origem: e8911aa feat: implement complete Prumo authentication (login por e-mail); auth-login-invalido nasceu como caso do Prumo em 0091320

  @unitario @backend @CT-AUT-013
  Cenário: Login inválido responde sempre igual e não entrega token
    Quando alguém entra com senha errada
    Então a API responde 401 CREDENCIAIS_INVALIDAS, sem accessToken e sem JWT no corpo
    E uma conta bloqueada recebe exatamente a mesma mensagem que um e-mail que não existe
    E o campo antigo "username" é recusado com 400 (o login exige e-mail)
    E um token inventado devolve 401 na rota protegida, enquanto a credencial correta recebe um token aceito

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: código de acesso é reenviado com limite, autentica e não pode ser reutilizado
  # por quê: o login por código precisa ter intervalo entre reenvios (evita spam de e-mail) e o código não pode servir duas vezes.
  # origem: e8911aa feat: implement complete Prumo authentication

  @unitario @backend @CT-AUT-014
  Cenário: Login por código do e-mail tem reenvio limitado e o código vale uma vez
    Dado uma conta confirmada
    Quando ela pede o código de acesso duas vezes seguidas
    Então só um e-mail é enviado e as duas respostas são iguais (202)
    E o código certo autentica e usá-lo de novo devolve 401

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: códigos expirados e tentativas acima do limite não podem ser aceitos
  # por quê: um código antigo ou adivinhado por força bruta não pode abrir a conta (limite de 5 tentativas erradas).
  # origem: e8911aa feat: implement complete Prumo authentication

  Cenário: Código expirado ou com tentativas esgotadas é recusado
    Quando um código já vencido é verificado
    Então ele é inválido
    E depois de 5 tentativas erradas até o código correto passa a ser inválido

  # ---------------- Troca e recuperação de senha ----------------

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: recuperação de senha revoga sessões e confirma notificação
  # por quê: quem recupera a senha quer ter certeza de que sessões antigas (possivelmente de invasor) caíram e que a senha velha parou de valer.
  # origem: e8911aa feat: implement complete Prumo authentication

  @unitario @backend @CT-AUT-015 @CT-AUT-016
  Cenário: Recuperar a senha derruba sessões antigas e avisa por e-mail
    Dado uma conta com uma sessão aberta
    Quando ela pede a recuperação, erra o código e depois usa o código certo com a senha nova
    Então o código errado devolve 401 e o certo devolve 200 com notificationSent verdadeiro
    E o e-mail de "senha alterada" é enviado e a sessão antiga passa a devolver 401
    E a senha antiga não entra mais, a nova entra e o mesmo código não pode redefinir de novo

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/alterar-senha-recuperacao.test.mjs :: senha atual errada devolve erro próprio, não credencial genérica
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/alterar-senha-recuperacao.test.mjs :: senha atual correta troca a senha e revoga as sessões
  # por quê: no painel "Minha conta" errar a senha atual precisa dizer "Senha atual incorreta" (e não "e-mail, senha ou código inválidos") sem deslogar a pessoa; acertar troca a senha e revoga as sessões.
  # origem: e884814 fix: senha atual errada ganha erro próprio e contas Google criam a primeira senha pelo código do e-mail

  @unitario @backend @CT-AUT-017
  Cenário: Trocar a senha pelo painel tem erro próprio e revoga sessões ao acertar
    Quando a administradora informa a senha atual errada
    Então a API responde 401 SENHA_ATUAL_INCORRETA, a mensagem aponta o código por e-mail e a sessão continua válida
    Quando ela informa a senha atual correta
    Então a senha muda, a sessão antiga devolve 401 e o login com a senha nova funciona

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/alterar-senha-recuperacao.test.mjs :: conta Google sem senha local cria a primeira senha pelo código e entra com ela
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: Google usa state de uso único, PKCE e ticket curto em vez de colocar JWT na URL
  # por quê: conta nascida no Google não tem senha conhecida; "trocar senha" nunca pode funcionar para ela, mas o código por e-mail deve permitir criar a primeira senha e entrar direto.
  # origem: e884814 fix: senha atual errada ganha erro próprio e contas Google criam a primeira senha pelo código do e-mail; 9b81910 feat: senha própria do Prumo após cadastro pelo Google

  Cenário: Conta criada pelo Google cria a primeira senha pelo código do e-mail
    Dado uma conta que entrou pelo Google e ainda não tem senha local
    Quando ela tenta trocar a senha informando uma "senha atual" qualquer
    Então a API responde 401 SENHA_ATUAL_INCORRETA
    Quando ela pede o código por e-mail e define uma senha nova
    Então o login com e-mail e essa senha funciona sem passar pelo Google

  # ---------------- Google ----------------

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: OAuth Google valida a resposta por userinfo e usa redirect e PKCE configurados
  # por quê: o cliente Google deve montar a URL com redirect_uri, state e PKCE (S256) corretos e buscar o perfil pelo token (sem confiar no navegador).
  # origem: e8911aa feat: implement complete Prumo authentication

  @unitario @backend @CT-AUT-018 @CT-AUT-019
  Cenário: O cliente Google monta a autorização com PKCE e lê o perfil pelo servidor
    Dado um cliente Google com respostas simuladas
    Quando ele gera a URL de autorização e troca o código pelo perfil
    Então a URL tem redirect_uri, state e code_challenge S256 e o perfil volta com subject, nome e e-mail
    E a troca do código envia o code_verifier e o perfil é pedido com Bearer do token recebido

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: Google usa state de uso único, PKCE e ticket curto em vez de colocar JWT na URL
  # por quê: o JWT nunca pode aparecer na URL de retorno do Google (fica em histórico e logs); só um ticket curto, de uso único, e o state não se reutiliza.
  # origem: e8911aa feat: implement complete Prumo authentication; 9b81910 feat: senha própria do Prumo após cadastro pelo Google

  @unitario @backend @CT-AUT-020
  Cenário: O retorno do Google leva um ticket de uso único, nunca o token
    Quando o Google devolve a pessoa ao callback com o state correto
    Então o redirecionamento (302) leva google_ticket e nenhum accessToken na URL
    E trocar o ticket por sessão funciona uma vez e a segunda vez devolve 401
    E reutilizar o mesmo state redireciona com google_error

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: Google vincula somente conta autenticada com o mesmo e-mail verificado
  # por quê: vincular o Google a uma conta exige estar logada e o e-mail do Google ser o mesmo; senão alguém poderia sequestrar a conta de outra pessoa.
  # origem: e8911aa feat: implement complete Prumo authentication

  Cenário: Só se vincula o Google à conta logada com o mesmo e-mail
    Dado uma conta com senha, logada
    Quando ela vincula o Google com o mesmo e-mail
    Então o vínculo é gravado e o login pelo Google entra na mesma conta
    Quando outra tentativa chega com um Google de e-mail diferente
    Então o callback volta com google_error e nenhum vínculo novo é criado

  # ---------------- Sessões ----------------

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: sessões não expõem tokens e uma conta não pode revogar sessão de outra
  # por quê: a lista de sessões não pode vazar o hash do token; revogar sessão alheia não pode derrubar a outra pessoa.
  # origem: e8911aa feat: implement complete Prumo authentication

  @unitario @backend @CT-AUT-021 @CT-AUT-022
  Cenário: A lista de sessões não vaza tokens e a revogação é restrita à própria conta
    Dado uma conta com duas sessões e outra conta com uma sessão
    Quando a primeira lista as sessões
    Então vê 2 sessões, exatamente uma marcada como atual, sem tokenHash
    E revogar o id da sessão de outra conta responde 204 mas a outra conta continua autenticada
    E revogar a outra sessão da própria conta derruba só aquele token (401)

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: cadastro confirmado pela API sobrevive a uma nova instância do app: conta, sessão e portfólio lidos por GET
  # por quê: provar que o que o cadastro grava (conta, sessão, primeiro site) vem do repositório e não da memória do processo que respondeu o POST.
  # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade

  Cenário: Conta, sessão e primeiro site continuam lidos depois de reiniciar a aplicação
    Quando uma pessoa conclui o cadastro e a aplicação é fechada e aberta de novo sobre o mesmo repositório
    Então GET /auth/me devolve a conta com papel "usuario", GET /auth/sessions devolve 1 sessão atual e GET /me/sites devolve 1 site não publicado
    E a mesma leitura sem token devolve 401

  # ---------------- Sessão HttpOnly (cookie) ----------------

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: sessão HTTP opcional não expõe o token no JSON e exige origem compatível
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: Google e código por e-mail emitem sessão HttpOnly sem JWT no JSON
  # prova: tests/features/e2e/frontend/plataforma/autenticacao/sessao-http.feature :: transporte HTTP optativo protege a sessão do JavaScript do navegador
  # por quê: no modo cookie o JWT não pode ficar ao alcance do JavaScript (XSS); a sessão só vale com cookie + id da sessão e com origem do próprio site.
  # origem: 9c03fcd feat(security): prepara sessao HttpOnly com piloto de interface; cda11ab fix(security): conclui CSP do assistente e amplia testes de sessao e carga

  @e2e @frontend @CT-AUT-023 @CT-AUT-024
  Cenário: A barra cabe no celular e Esc fecha os painéis
    Quando a página abre em 390x844
    Então a largura do documento não passa da janela
    Quando a pessoa abre "Minha conta" e "Meus sites" e aperta Esc em cada um
    Então os dois painéis somem

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: a pessoa altera o próprio nome e exclui a conta digitando o e-mail; o site e as sessões somem
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: a conta da administradora não pode ser excluída pela tela de configurações
  # prova: tests/features/e2e/frontend/plataforma/autenticacao/configuracoes-da-conta.feature :: a pessoa abre Configurações, vê os dados da conta e salva um novo nome
  # prova: tests/features/e2e/frontend/plataforma/autenticacao/configuracoes-da-conta.feature :: excluir a conta só habilita depois de digitar o e-mail e leva de volta ao login
  # prova: tests/features/e2e/frontend/plataforma/autenticacao/configuracoes-da-conta.feature :: a conta da administradora não mostra a opção de excluir
  # por quê: excluir a conta é irreversível: exige digitar o e-mail (sem diferenciar maiúsculas), apaga conta, site e sessões, e a administradora principal nunca pode se excluir. No front o botão só habilita com o e-mail certo.
  # origem: 8b18fd3 feat(conta): botão Configurações com edição de nome e exclusão da conta

  Cenário: Na tela, informar o Pix deixa o pagamento "Aguardando conferência"
    Dado uma conta aberta no editor e respostas de assinatura simuladas no navegador
    Quando a pessoa aceita a proposta, contrata, vê o QR e a chave e informa o nome de quem pagou
    Então o botão Contratar só habilita depois do aceite
    E aparece "Aguardando conferência" e o aviso de que a administradora vai conferir

  # ---------------- Limites e envio de e-mail ----------------

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: o limite de tentativas continua valendo em uma nova instância do serviço
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: login bem-sucedido limpa o contador persistido
  # por quê: o contador de senhas erradas mora no repositório; reiniciar o servidor não pode zerar o limite, e acertar a senha limpa o contador.
  # origem: a5f392e feat(auth): expor a causa real da falha de envio e persistir os limites

  @unitario @backend @CT-AUT-025 @CT-AUT-026
  Cenário: O limite de senhas erradas sobrevive a reinício e some ao acertar
    Quando alguém erra a senha 5 vezes e o serviço é recriado
    Então a sexta tentativa devolve MUITAS_TENTATIVAS
    Mas se a pessoa acerta na quinta tentativa, o contador volta a 0 e uma tentativa errada seguinte é só CREDENCIAIS_INVALIDAS

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: cada envio real de código acumula um evento por conta, e o limite bloqueia em silêncio
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: limites por IP e global também bloqueiam o envio e registram o escopo
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: envios aceitos mas não gravados no banco continuam contando para o limite por e-mail
  # por quê: proteger a cota do provedor de e-mail e as caixas postais das pessoas: 3 envios em 10 min por e-mail, 30 por hora por IP e 40 por hora no total; o bloqueio é silencioso para o público e aparece no log interno com o escopo.
  # origem: a5f392e feat(auth): expor a causa real da falha de envio e persistir os limites; ebfb28d fix(auth): separar aceite do Brevo da gravação do evento

  @unitario @backend @CT-AUT-027
  Cenário: Limites de envio por e-mail, por IP e global bloqueiam sem avisar quem pediu
    Quando uma conta atinge o limite de envios do próprio e-mail
    Então o novo pedido não envia nada, não cria código e o log interno registra "bloqueado-por-limite" com escopo "email-10min"
    E com um envio a menos o mesmo pedido é enviado normalmente (controle)
    E o e-mail só é gravado como resumo HMAC, nunca em texto
    E 30 envios do mesmo IP e 40 no total bloqueiam com escopos "ip-hora" e "global-hora"
    E se o banco falha ao gravar o evento, os envios ainda contam e o quarto pedido não envia

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: rejeição do provedor vira erro estruturado sem expor chave, endereço ou código
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: pedido inválido é recusado antes de chamar o provedor
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: envio não segue redirecionamento, tem tempo limite e devolve o identificador do provedor
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: timeout e falha de rede têm categorias próprias, sem status HTTP inventado
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: o cliente Brevo envia os campos transacionais e o código com identidade visual do Prumo
  # por quê: a falha de envio precisa ter causa legível para quem opera (rejeitado, validação, tempo esgotado, rede) sem vazar chave, e-mail ou código no log; o cliente não segue redirecionamento e tem tempo limite.
  # origem: a5f392e feat(auth): expor a causa real da falha de envio e persistir os limites; e8911aa feat: implement complete Prumo authentication

  @unitario @backend @CT-AUT-028
  Cenário: O cliente de e-mail classifica as falhas sem vazar segredos
    Quando o provedor rejeita o envio com uma mensagem que contém chave, endereço e código
    Então o erro é estruturado (categoria "rejeitado", status 401) e a mensagem guardada não contém a chave, o endereço nem o código e tem no máximo 200 caracteres
    E um destinatário inválido nunca chega a chamar o provedor e remetente ou chave inválidos deixam o serviço "não configurado"
    E o envio usa redirect "error", tem sinal de timeout, devolve o identificador do provedor e leva a api-key e os campos transacionais com a marca "PRUMO · G3"
    E timeout e falha de rede viram categorias "tempo-esgotado" e "rede", sem status HTTP inventado

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: recusa do endereço pelo provedor mantém 202 público e liga o log do provedor à requisição pela correlação
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: falha do serviço de e-mail responde 503 e limpa o código; falha só do destinatário segue em 202
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: falha no envio não cria conta nem permite confirmar código inexistente
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: envio aceito pelo provedor não vira falha quando o banco não grava o evento
  # por quê: distinguir "o provedor recusou o endereço" (resposta pública 202 para não revelar nada) de "o serviço de e-mail caiu" (503 EMAIL_INDISPONIVEL); nos dois casos o código não pode ficar válido sem e-mail enviado; e se o e-mail saiu mas o banco falhou, o cadastro continua possível.
  # origem: ebfb28d fix(auth): separar aceite do Brevo da gravação do evento e informar indisponibilidade do e-mail; a5f392e feat(auth): expor a causa real da falha de envio e persistir os limites

  @unitario @backend @CT-AUT-029
  Cenário: Falha de e-mail devolve 202 ou 503 conforme a causa e não deixa código válido
    Quando o provedor recusa só o endereço do destinatário
    Então a API responde 202 igual ao sucesso e o log liga a falha do provedor ao pedido pela mesma correlação, sem e-mail, senha, código nem IP no texto do log
    Quando o serviço de e-mail está fora do ar
    Então a API responde 503 EMAIL_INDISPONIVEL, nenhuma conta é criada e confirmar com o código falso devolve 401
    E a tentativa que falhou continua contando para o limite
    E se o e-mail saiu e só a gravação do evento falhou, o cadastro continua possível com o código

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: notificação de senha alterada com falha não desfaz a alteração e fica registrada
  # por quê: se o aviso "sua senha mudou" falhar, a senha nova já vale (retorna false) e a falha é registrada com a correlação do pedido.
  # origem: a5f392e feat(auth): expor a causa real da falha de envio e persistir os limites

  @unitario @backend @CT-AUT-030
  Cenário: Falha no aviso de senha alterada não desfaz a troca
    Quando a troca de senha é feita e o e-mail de aviso é rejeitado
    Então o serviço devolve false, a senha nova passa a valer e o log traz a operação "senha-alterada" com a correlação

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: a migração dos limites persistentes só cria estrutura, nunca altera ou apaga dados
  # por quê: a migração 006 roda em produção; ela não pode conter DROP, TRUNCATE, DELETE, ALTER ou UPDATE. Lê o texto do SQL, não executa no PostgreSQL.
  # origem: a5f392e feat(auth): expor a causa real da falha de envio e persistir os limites

  Cenário: O papel e o status do banco valem mais que o que está no token
    Quando uma conta comum é promovida, uma conta é bloqueada ou uma administradora é rebaixada, sem apagar as sessões
    Então o token antigo passa a devolver 401 nas rotas de assinatura e do Comercial

  # ---------------- Segundo fator da administradora ----------------

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/mfa-administrativa.test.mjs :: TOTP corresponde ao vetor RFC 6238 e segredo duplicado não é aceito
  # por quê: o gerador de código de 6 dígitos precisa bater com o vetor oficial da RFC 6238; um segredo repetido para duas pessoas deve ser ignorado.
  # origem: e9bba42 feat(security): adiciona piloto TOTP administrativo e gates de sessao

  @unitario @backend @CT-AUT-031 @e2e @frontend @CT-AUT-032
  Cenário: O TOTP segue o padrão e rejeita segredo duplicado
    Quando o código é calculado para o segredo e o passo do vetor da RFC
    Então o resultado é "287082" e o passo válido é 1
    E o mesmo segredo configurado para dois usuários não vale para nenhum

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/mfa-administrativa.test.mjs :: admin exige TOTP e sessões antigas sem segundo fator não autorizam API
  # prova: tests/steps/unitario/backend/plataforma/autenticacao/mfa-administrativa.test.mjs :: login administrativo por e-mail e Google não contornam TOTP; conta comum continua normal
  # prova: tests/features/e2e/frontend/plataforma/autenticacao/segundo-fator-administrativo.feature :: segundo fator administrativo protege Comercial e não grava JWT no navegador
  # por quê: a administradora é a conta mais perigosa; com a obrigatoriedade ligada, nenhum caminho de login (senha, código por e-mail, Google) entrega sessão sem o segundo fator, e a mesma senha não pode ser tentada com desafio aberto.
  # origem: e9bba42 feat(security): adiciona piloto TOTP administrativo e gates de sessao

  @unitario @backend @CT-AUT-033
  Cenário: A administradora só entra depois do código do autenticador
    Dado a obrigatoriedade do segundo fator ligada e um segredo de teste
    Quando a administradora entra com senha, com código por e-mail ou pelo Google
    Então a resposta é 202 com "mfaPendente" e um desafio, sem token e sem cookie
    E uma sessão aberta antes da obrigatoriedade passa a devolver 401
    E um novo login com desafio aberto devolve 429
    E o código errado devolve 401 e, em duas confirmações simultâneas do código certo, uma devolve 200 e a outra 401
    E o mesmo código não serve em outro desafio e uma conta comum continua entrando normalmente
    E na tela aparece "Verificação em dois fatores", um código errado mostra "Código inválido", o certo abre o editor e o botão Administrador, sem JWT no navegador e com cookie HttpOnly
    # O e2e é pulado sem E2E_MFA_ADMIN=1 e VITE_PRUMO_SESSAO_HTTP=true e sem servidor local.

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/mfa-administrativa.test.mjs :: limite de cinco tentativas, expiração e falha fechada sem configuração
  # por quê: o desafio do segundo fator aceita 5 tentativas, expira, só existe um por conta e, se a configuração do segredo sumir, o login da administradora falha fechado (503) em vez de abrir.
  # origem: e9bba42 feat(security): adiciona piloto TOTP administrativo e gates de sessao

  Cenário: O desafio do segundo fator tem limite, expiração e falha fechada
    Quando o código do desafio é errado 5 vezes
    Então o desafio é encerrado e nem um passo válido o reabre
    E criar segundo desafio para a mesma conta é recusado e um desafio vencido não é encontrado
    E sem segredo configurado o login da administradora devolve 503

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/mfa-administrativa.test.mjs :: recuperação exige desafio, é atômica e não aceita código reutilizado; rotação invalida sessão
  # prova: tests/features/e2e/frontend/plataforma/autenticacao/segundo-fator-administrativo.feature :: recuperação do administrador pela interface é de uso único
  # por quê: perder o celular não pode trancar a administradora nem abrir uma porta: o código de recuperação exige um desafio válido e vale uma vez, mesmo com dois pedidos simultâneos; trocar o segredo derruba as sessões.
  # origem: c4db35c feat(security): recuperacao MFA de uso unico e CSP do Swagger

  # ===== REVISÃO DE QUALIDADE =====
  #
  # a) REDUNDÂNCIAS
  #  - tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: "Google usa state de uso único..." e
  #    tests/steps/unitario/backend/plataforma/autenticacao/alterar-senha-recuperacao.test.mjs :: "conta Google sem senha local..." repetem o mesmo trecho
  #    (Google -> código por e-mail -> redefinir -> login local). Manter o de alterar-senha-recuperacao (é o que prova o erro SENHA_ATUAL_INCORRETA
  #    da conta Google) e deixar o de auth-flows só com state, PKCE e ticket.
  #  - tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: "o cliente Brevo envia os campos transacionais..." e
  #    auth-envio.test.mjs :: "envio não segue redirecionamento..." montam o mesmo BrevoEmailSender e conferem a api-key. Juntar num só teste
  #    (manter o de auth-envio, que é mais completo) e levar a conferência da marca "PRUMO · G3" para ele.
  #  - tests/steps/unitario/backend/plataforma/autenticacao/auth-login-invalido.test.mjs :: "após a falha, token inventado não abre rota protegida" não
  #    prova nada que o login falho tenha causado (o token inventado seria recusado de qualquer jeito) e já está coberto por
  #    mfa-administrativa.test.mjs (sessão antiga devolve 401). Remover.
  #  - tests/e2e/frontend/plataforma/autenticacao/sessao-http.spec.ts :: "transporte HTTP optativo..." repete boa parte de
  #    tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: "sessão HTTP opcional...". O unitário é mais forte (origem, Max-Age,
  #    Strict). Do e2e vale manter só o que só o navegador prova: cookie fora de document.cookie e cookie sumindo no logout.
  #  - tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: "login não revela se uma conta está bloqueada..." também aparece
  #    em plataforma/administracao (comercial-reflexo-nos-usuarios.test.mjs :: "conta bloqueada: o login não revela...", que é mais fraco). Manter este.
  #
  # b) TESTES FRACOS OU ALEATÓRIOS
  #  - tests/steps/unitario/frontend/plataforma/autenticacao/editor-auth.test.mjs: lê o código-fonte com expressões regulares (ids, z-index, nomes de
  #    função, "exatamente 5 chamadas"). Não executa o login nem a tela. Quebra se alguém renomear uma variável e não detecta um login quebrado.
  #    Está na pasta errada: pertence ao Assistente (plataforma/assistente). O teste de "sem senha escrita no código" é o único de autenticação.
  #    Faltaria: abrir a tela de login no navegador e provar que a senha/usuário não vêm do bundle.
  #  - tests/e2e/frontend/plataforma/autenticacao/sessao-http.spec.ts :: "carga autenticada local..." só imprime o p95 no console; não afirma limite
  #    de tempo. Prova isolamento entre contas, não desempenho. Faltaria um limite (ex.: p95 abaixo de X ms) ou renomear para "isolamento sob concorrência".
  #  - tests/e2e/frontend/plataforma/autenticacao/configuracoes-da-conta.spec.ts :: "a pessoa vê o Pix..." simula toda a API no navegador; prova só a
  #    ligação da tela. O fluxo real de pagamento é provado em plataforma/assinaturas. Está no módulo errado.
  #  - playwright/features/ui/plataforma/autenticacao/acesso.feature: os 8 testes "acesso adaptado em NxM" medem layout da tela de login; o
  #    arquivo é sobre sessão. O teste "passadas as 2 horas" só confere o vencimento no navegador (token com exp no passado); o servidor
  #    rejeitar token vencido não é provado em nenhum teste.
  #  - tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: "a migração dos limites persistentes..." lê o texto do SQL com regex;
  #    não executa a migração no PostgreSQL. Útil como trava barata, mas não prova que as tabelas existem de verdade.
  #  - tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: "cadastro confirmado ... sobrevive a uma nova instância" usa o repositório
  #    em memória compartilhado; prova que o GET lê do repositório, não que sobrevive a um reinício do banco real.
  #  - tests/steps/unitario/backend/plataforma/autenticacao/auth-envio.test.mjs :: dois testes ("envio aceito ... não grava o evento" e "envios aceitos mas não gravados ...") dependem
  #    de substituir métodos do repositório em memória; quebram se o nome do método mudar, sem que o comportamento mude.
  #  - tests/e2e/frontend/plataforma/autenticacao/mfa-administrativa.spec.ts: os dois testes são pulados quando não há E2E_MFA_ADMIN=1 e o build
  #    piloto de sessão HTTP; na execução padrão eles "passam" sem rodar. Ficar de olho no relatório (skipped).
  #
  # c) LACUNAS
  #  - Nenhum teste prova que o servidor recusa um JWT vencido (só o frontend descarta o token vencido).
  #  - Não há teste de senha curta/fraca no cadastro e na troca (regra de tamanho mínimo).
  #  - Não há teste de PostgreSQL para contas, sessões, códigos e limites (tudo roda no repositório em memória); a migração só é lida como texto.
  #  - A resposta 503 GOOGLE_NAO_CONFIGURADO (Google sem configuração no ambiente) não tem teste de comportamento nesta pasta.
  #  - Telas de Criar conta (formulário, confirmação do código), "Esqueci a senha" e o botão Google não têm teste de navegador; só o login por senha e por código no piloto.

