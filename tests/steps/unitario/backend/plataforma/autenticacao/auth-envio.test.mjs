import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'auth-envio-admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-inicial-admin-testes'
process.env.JWT_SECRET = 'segredo-dos-envios-com-mais-de-trinta-e-dois-caracteres'
// Sem AUTH_LIMITE_TENTATIVAS: este arquivo exercita o limite real de 5 tentativas por janela.

const { AutenticacaoService, conferirSenha } = await import('../../../../../../backend/plataforma/autenticacao/servico-autenticacao.ts')
const { BrevoEmailSender, ErroEnvioEmail } = await import('../../../../../../backend/plataforma/autenticacao/servico-email.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')

const CHAVE_FICTICIA = 'xkeysib-chave-ficticia-de-teste'
const REMETENTE = 'remetente@exemplo.test'

const hashDeTeste = (valor) => createHmac('sha256', process.env.JWT_SECRET).update(valor).digest('hex')

const enviadorQueAceita = (emails) => ({
  estaConfigurado: () => true,
  enviar: async (email) => { emails.push(email); return { identificadorProvedor: '<id-ficticio@brevo.test>' } },
})

const enviadorQueRejeita = (status, corpo) => ({
  estaConfigurado: () => true,
  enviar: async () => { throw new ErroEnvioEmail('rejeitado', status, 'unauthorized', corpo) },
})

const criarRegistrador = () => {
  const registros = []
  const anotar = (nivel) => (objeto, mensagem) => registros.push({ nivel, objeto, mensagem })
  return { registros, info: anotar('info'), warn: anotar('warn'), error: anotar('error') }
}

const desde = (ms) => new Date(Date.now() - ms).toISOString()

// Captura o que o pino realmente escreve, já depois dos serializers e do redact.
// Interceptar app.log.info gravaria o argumento cru (com o corpo da requisição),
// que nunca chega ao destino: mediria o instrumento, não o log do serviço.
const capturarLogSerializado = (app) => {
  const linhas = []
  const simboloStream = Object.getOwnPropertySymbols(app.log)
    .find((simbolo) => typeof app.log[simbolo]?.write === 'function')
  const streamOriginal = app.log[simboloStream]
  app.log[simboloStream] = {
    write: (texto) => { linhas.push(JSON.parse(texto)); return true },
    flushSync: () => {},
  }
  return { linhas, restaurar: () => { app.log[simboloStream] = streamOriginal } }
}

test('rejeição do provedor vira erro estruturado sem expor chave, endereço ou código', async () => {
  const corpoErro = JSON.stringify({
    code: 'unauthorized',
    message: `IP not authorized for key ${CHAVE_FICTICIA} sending to vitima@exemplo.test with code 123456`,
  })
  const sender = new BrevoEmailSender(CHAVE_FICTICIA, REMETENTE, 'Prumo G3', async () =>
    new Response(corpoErro, { status: 401 }))

  await assert.rejects(
    () => sender.enviar({ para: 'destino@exemplo.test', tipo: 'confirmar-cadastro', codigo: '123456' }),
    (erro) => {
      assert.ok(erro instanceof ErroEnvioEmail)
      assert.equal(erro.categoria, 'rejeitado')
      assert.equal(erro.statusHttp, 401)
      assert.equal(erro.codigoProvedor, 'unauthorized')
      // A causa continua legível para quem opera o serviço.
      assert.match(erro.mensagemSanitizada, /IP not authorized/)
      // Nada de segredo ou dado pessoal no que vai para log e banco.
      assert.equal(erro.mensagemSanitizada.includes('xkeysib'), false)
      assert.equal(erro.mensagemSanitizada.includes('vitima@exemplo.test'), false)
      assert.equal(erro.mensagemSanitizada.includes('123456'), false)
      assert.equal(JSON.stringify(erro.detalhes).includes(CHAVE_FICTICIA), false)
      assert.ok(erro.mensagemSanitizada.length <= 200)
      return true
    },
  )
})

test('pedido inválido é recusado antes de chamar o provedor', async () => {
  let chamadas = 0
  const sender = new BrevoEmailSender(CHAVE_FICTICIA, REMETENTE, 'Prumo G3', async () => {
    chamadas += 1
    return new Response(null, { status: 201 })
  })

  await assert.rejects(
    () => sender.enviar({ para: 'nao-e-um-endereco', tipo: 'codigo-login', codigo: '123456' }),
    (erro) => { assert.equal(erro.categoria, 'validacao'); assert.equal(erro.statusHttp, undefined); return true },
  )
  assert.equal(chamadas, 0)

  // Remetente malformado é configuração, não tentativa de envio.
  assert.equal(new BrevoEmailSender(CHAVE_FICTICIA, 'remetente-invalido').estaConfigurado(), false)
  assert.equal(new BrevoEmailSender('', REMETENTE).estaConfigurado(), false)
  assert.equal(sender.estaConfigurado(), true)
})

test('envio não segue redirecionamento, tem tempo limite e devolve o identificador do provedor', async () => {
  let opcoes
  const sender = new BrevoEmailSender(CHAVE_FICTICIA, REMETENTE, 'Prumo G3', async (_url, init) => {
    opcoes = init
    return new Response(JSON.stringify({ messageId: '<id-ficticio@brevo.test>' }), { status: 201 })
  })

  const resultado = await sender.enviar({ para: 'destino@exemplo.test', tipo: 'codigo-login', codigo: '123456' })
  assert.equal(opcoes.redirect, 'error')
  assert.ok(opcoes.signal, 'o envio precisa de tempo limite para não prender a requisição')
  assert.equal(resultado.identificadorProvedor, '<id-ficticio@brevo.test>')
  assert.equal(opcoes.headers['api-key'], CHAVE_FICTICIA)
})

test('timeout e falha de rede têm categorias próprias, sem status HTTP inventado', async () => {
  const erroTimeout = new Error('The operation was aborted due to timeout')
  erroTimeout.name = 'TimeoutError'
  const comTimeout = new BrevoEmailSender(CHAVE_FICTICIA, REMETENTE, 'Prumo G3', async () => { throw erroTimeout })
  await assert.rejects(
    () => comTimeout.enviar({ para: 'destino@exemplo.test', tipo: 'codigo-login', codigo: '123456' }),
    (erro) => { assert.equal(erro.categoria, 'tempo-esgotado'); assert.equal(erro.statusHttp, undefined); return true },
  )

  const comFalhaDeRede = new BrevoEmailSender(CHAVE_FICTICIA, REMETENTE, 'Prumo G3', async () => { throw new TypeError('fetch failed') })
  await assert.rejects(
    () => comFalhaDeRede.enviar({ para: 'destino@exemplo.test', tipo: 'codigo-login', codigo: '123456' }),
    (erro) => { assert.equal(erro.categoria, 'rede'); assert.equal(erro.statusHttp, undefined); return true },
  )
})

test('o limite de tentativas continua valendo em uma nova instância do serviço', async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  const emails = []
  const registrador = criarRegistrador()
  const servico = new AutenticacaoService(repositorio, enviadorQueAceita(emails), () => '123456', registrador)
  const ip = '203.0.113.10'
  const email = 'contador@teste.local'

  await servico.solicitarCadastro('Pessoa Teste', email, 'senha-segura-123', ip)
  await servico.confirmarCadastro(email, '123456')

  for (let tentativa = 0; tentativa < 5; tentativa += 1) {
    await assert.rejects(
      () => servico.autenticar(email, 'senha-errada', ip),
      (erro) => { assert.equal(erro.codigo, 'CREDENCIAIS_INVALIDAS'); return true },
    )
  }

  // Um reinício do processo cria outro serviço; o contador mora no repositório e não pode zerar.
  const depoisDoReinicio = new AutenticacaoService(repositorio, enviadorQueAceita(emails), () => '123456', criarRegistrador())
  await assert.rejects(
    () => depoisDoReinicio.autenticar(email, 'senha-errada', ip),
    (erro) => { assert.equal(erro.codigo, 'MUITAS_TENTATIVAS'); return true },
  )
  assert.equal(await repositorio.contarTentativasAutenticacao(`login:${ip}:${email}`, 15 * 60 * 1000), 5)
})

test('login bem-sucedido limpa o contador persistido', async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  const emails = []
  const servico = new AutenticacaoService(repositorio, enviadorQueAceita(emails), () => '123456', criarRegistrador())
  const ip = '203.0.113.11'
  const email = 'limpa-contador@teste.local'

  await servico.solicitarCadastro('Pessoa Teste', email, 'senha-segura-123', ip)
  await servico.confirmarCadastro(email, '123456')
  for (let tentativa = 0; tentativa < 4; tentativa += 1) {
    await assert.rejects(() => servico.autenticar(email, 'senha-errada', ip))
  }
  await servico.autenticar(email, 'senha-segura-123', ip)
  assert.equal(await repositorio.contarTentativasAutenticacao(`login:${ip}:${email}`, 15 * 60 * 1000), 0)

  const depoisDoReinicio = new AutenticacaoService(repositorio, enviadorQueAceita(emails), () => '123456', criarRegistrador())
  await assert.rejects(
    () => depoisDoReinicio.autenticar(email, 'senha-errada', ip),
    (erro) => { assert.equal(erro.codigo, 'CREDENCIAIS_INVALIDAS'); return true },
  )
})

test('cada envio real de código acumula um evento por conta, e o limite bloqueia em silêncio', async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  const emails = []
  const registrador = criarRegistrador()
  const servico = new AutenticacaoService(repositorio, enviadorQueAceita(emails), () => '123456', registrador)
  const ip = '203.0.113.12'
  const email = 'tres-envios@teste.local'

  await servico.solicitarCadastro('Pessoa Teste', email, 'senha-segura-123', ip)
  await servico.confirmarCadastro(email, '123456')
  await servico.solicitarCodigoLogin(email, ip)
  await servico.solicitarRedefinicaoSenha(email, ip)

  const emailHash = hashDeTeste(email)
  assert.equal(emails.length, 3)
  assert.equal(await repositorio.contarEventosEnvioEmail({ emailHash, desde: desde(10 * 60 * 1000) }), 3)
  // O endereço em texto não é a chave do registro: só o resumo HMAC.
  assert.equal(await repositorio.contarEventosEnvioEmail({ emailHash: email, desde: desde(10 * 60 * 1000) }), 0)
  assert.equal(registrador.registros.filter((item) => item.objeto.situacao === 'aceito-pelo-provedor').length, 3)

  // Com o limite já atingido, um novo pedido não envia e não cria código, mas também não revela nada.
  const bloqueado = new RepositorioPlataformaEmMemoria()
  const emailsBloqueados = []
  const registradorBloqueado = criarRegistrador()
  for (let evento = 0; evento < 3; evento += 1) {
    await bloqueado.registrarEventoEnvioEmail({ emailHash, ipHash: hashDeTeste(ip), operacao: 'cadastro', situacao: 'aceito' })
  }
  const servicoBloqueado = new AutenticacaoService(bloqueado, enviadorQueAceita(emailsBloqueados), () => '123456', registradorBloqueado)
  await servicoBloqueado.solicitarCadastro('Outra Pessoa', email, 'senha-segura-123', ip, 'req-teste')

  assert.equal(emailsBloqueados.length, 0)
  assert.equal((await bloqueado.verificarCodigoAutenticacao(email, 'cadastro', 'qualquer')).valido, false)
  const aviso = registradorBloqueado.registros.find((item) => item.objeto.situacao === 'bloqueado-por-limite')
  assert.ok(aviso, 'o bloqueio precisa aparecer no log interno')
  assert.equal(aviso.objeto.escopo, 'email-10min')
  assert.equal(aviso.objeto.correlacao, 'req-teste')

  // Controle: com um evento a menos o mesmo pedido é enviado. Sem o limite, este ramo falharia.
  const liberado = new RepositorioPlataformaEmMemoria()
  const emailsLiberados = []
  for (let evento = 0; evento < 2; evento += 1) {
    await liberado.registrarEventoEnvioEmail({ emailHash, operacao: 'cadastro', situacao: 'aceito' })
  }
  const servicoLiberado = new AutenticacaoService(liberado, enviadorQueAceita(emailsLiberados), () => '123456', criarRegistrador())
  await servicoLiberado.solicitarCadastro('Outra Pessoa', email, 'senha-segura-123', ip)
  assert.equal(emailsLiberados.length, 1)
})

test('limites por IP e global também bloqueiam o envio e registram o escopo', async () => {
  const ip = '203.0.113.13'
  const email = 'limite-ip@teste.local'

  const porIp = new RepositorioPlataformaEmMemoria()
  for (let evento = 0; evento < 30; evento += 1) {
    await porIp.registrarEventoEnvioEmail({
      emailHash: hashDeTeste(`pessoa-${evento}@teste.local`),
      ipHash: hashDeTeste(ip),
      operacao: 'cadastro',
      situacao: 'aceito',
    })
  }
  const emailsIp = []
  const registradorIp = criarRegistrador()
  const servicoIp = new AutenticacaoService(porIp, enviadorQueAceita(emailsIp), () => '123456', registradorIp)
  await assert.rejects(servicoIp.solicitarCadastro('Pessoa Teste', email, 'senha-segura-123', ip), { codigo: 'MUITAS_TENTATIVAS' })
  assert.equal(emailsIp.length, 0)
  assert.equal(registradorIp.registros.find((item) => item.objeto.situacao === 'bloqueado-por-limite').objeto.escopo, 'ip-hora')

  const global = new RepositorioPlataformaEmMemoria()
  for (let evento = 0; evento < 40; evento += 1) {
    await global.registrarEventoEnvioEmail({
      emailHash: hashDeTeste(`outra-${evento}@teste.local`),
      ipHash: hashDeTeste(`198.51.100.${evento}`),
      operacao: 'cadastro',
      situacao: 'aceito',
    })
  }
  const emailsGlobal = []
  const registradorGlobal = criarRegistrador()
  const servicoGlobal = new AutenticacaoService(global, enviadorQueAceita(emailsGlobal), () => '123456', registradorGlobal)
  await assert.rejects(servicoGlobal.solicitarCadastro('Pessoa Teste', email, 'senha-segura-123', '203.0.113.14'), { codigo: 'MUITAS_TENTATIVAS' })
  assert.equal(emailsGlobal.length, 0)
  assert.equal(registradorGlobal.registros.find((item) => item.objeto.situacao === 'bloqueado-por-limite').objeto.escopo, 'global-hora')
})

test('recusa do endereço pelo provedor mantém 202 público e liga o log do provedor à requisição pela correlação', async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  const app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: {
      enviadorEmail: enviadorQueRejeita(400, 'recipient refused'),
      gerarCodigo: () => '123456',
    },
  })
  await app.ready()

  const { linhas, restaurar } = capturarLogSerializado(app)

  try {
    const resposta = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { nome: 'Pessoa Teste', email: 'falha-401@teste.local', password: 'senha-segura-123' },
    })
    assert.equal(resposta.statusCode, 202)
    assert.deepEqual(resposta.json(), {
      message: 'Se a solicitação puder ser atendida, enviaremos um código para o e-mail informado.',
    })

    const erroDoProvedor = linhas.find((item) => item.level === 50 && item.statusHttp === 400)
    assert.ok(erroDoProvedor, 'a rejeição do provedor precisa ser registrada com o status original')
    assert.equal(erroDoProvedor.provedor, 'brevo')
    assert.equal(erroDoProvedor.operacao, 'cadastro')
    assert.equal(erroDoProvedor.codigoProvedor, 'unauthorized')
    assert.equal(erroDoProvedor.categoria, 'rejeitado')
    assert.equal(erroDoProvedor.situacao, 'rejeitado')
    assert.match(erroDoProvedor.correlacao, /^req-/)

    const avisoPublico = linhas.find((item) => item.situacao === 'solicitacao-aceita-sem-envio')
    assert.ok(avisoPublico, 'a aceitação pública da solicitação precisa ser distinguível do envio')
    assert.equal(avisoPublico.correlacao, erroDoProvedor.correlacao)
    assert.equal(avisoPublico.statusPublico, 202)

    // Nada de endereço, senha, código ou IP no que sai para o log.
    const textoDosRegistros = JSON.stringify(linhas)
    assert.equal(textoDosRegistros.includes('falha-401@teste.local'), false)
    assert.equal(textoDosRegistros.includes('senha-segura-123'), false)
    assert.equal(textoDosRegistros.includes('123456'), false)
    assert.equal(textoDosRegistros.includes('127.0.0.1'), false)

    const emailHash = hashDeTeste('falha-401@teste.local')
    assert.equal(await repositorio.contarEventosEnvioEmail({ emailHash, desde: desde(60_000) }), 1)
    // Esconder o IP do log não pode esconder o IP do limite de envio: ele continua real.
    assert.equal(
      await repositorio.contarEventosEnvioEmail({ ipHash: hashDeTeste('127.0.0.1'), desde: desde(60_000) }),
      1,
    )
    // O código não pode ficar utilizável depois de um envio que falhou.
    assert.equal((await repositorio.verificarCodigoAutenticacao('falha-401@teste.local', 'cadastro', 'qualquer')).valido, false)
  } finally {
    restaurar()
    await app.close()
  }
})

test('notificação de senha alterada com falha não desfaz a alteração e fica registrada', async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  const emails = []
  const registrador = criarRegistrador()
  const servico = new AutenticacaoService(repositorio, enviadorQueAceita(emails), () => '123456', registrador)
  const email = 'notificacao@teste.local'
  const ip = '203.0.113.15'

  await servico.solicitarCadastro('Pessoa Teste', email, 'senha-segura-123', ip)
  const usuario = await servico.confirmarCadastro(email, '123456')

  const servicoComFalha = new AutenticacaoService(
    repositorio,
    enviadorQueRejeita(401, 'IP not authorized'),
    () => '123456',
    registrador,
  )
  const enviou = await servicoComFalha.alterarSenha(usuario.id, 'senha-segura-123', 'senha-nova-segura', ip, 'req-notificacao')
  assert.equal(enviou, false)

  const usuarioAtualizado = await repositorio.buscarUsuarioPorId(usuario.id)
  assert.equal(await conferirSenha('senha-nova-segura', usuarioAtualizado.senhaHash), true)
  assert.equal(await repositorio.contarEventosEnvioEmail({ emailHash: hashDeTeste(email), desde: desde(60_000) }), 2)
  const registro = registrador.registros.at(-1)
  assert.equal(registro.objeto.operacao, 'senha-alterada')
  assert.equal(registro.objeto.correlacao, 'req-notificacao')
})

test('a migração dos limites persistentes só cria estrutura, nunca altera ou apaga dados', async () => {
  const caminho = fileURLToPath(new URL('../../../../../../backend/compartilhado/banco/migracoes/006-limites-persistentes.sql', import.meta.url))
  const sql = await readFile(caminho, 'utf8')
  const comandos = sql.replace(/--[^\n]*/g, '').toUpperCase()

  assert.equal(/\b(DROP|TRUNCATE|DELETE|ALTER|UPDATE)\b/.test(comandos), false)
  assert.match(comandos, /CREATE TABLE IF NOT EXISTS TENTATIVAS_AUTENTICACAO/)
  assert.match(comandos, /CREATE TABLE IF NOT EXISTS EVENTOS_ENVIO_EMAIL/)
  assert.match(comandos, /CREATE INDEX IF NOT EXISTS TENTATIVAS_AUTENTICACAO_CHAVE_IDX/)
  assert.match(comandos, /CREATE INDEX IF NOT EXISTS EVENTOS_ENVIO_EMAIL_EMAIL_IDX/)
})
test('envio aceito pelo provedor não vira falha quando o banco não grava o evento', async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  repositorio.registrarEventoEnvioEmail = async () => { throw new Error('banco indisponível') }
  const emails = []
  const registrador = criarRegistrador()
  const servico = new AutenticacaoService(repositorio, enviadorQueAceita(emails), () => '123456', registrador)
  const email = 'evento-sem-banco@teste.local'

  await servico.solicitarCadastro('Pessoa Teste', email, 'senha-segura-123', '203.0.113.30')

  assert.equal(emails.length, 1)
  assert.ok(registrador.registros.some((item) => item.objeto.situacao === 'aceito-sem-registro'))
  assert.ok(!registrador.registros.some((item) => item.objeto.situacao === 'falha'))
  // O código continua válido: a pessoa recebeu o e-mail e consegue confirmar o cadastro.
  await servico.confirmarCadastro(email, '123456')
})

test('falha do serviço de e-mail responde 503 e limpa o código; falha só do destinatário segue em 202', async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  const app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: enviadorQueRejeita(401, 'IP not authorized'), gerarCodigo: () => '123456' },
  })
  await app.ready()
  try {
    const resposta = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { nome: 'Pessoa Teste', email: 'servico-fora@teste.local', password: 'senha-segura-123' },
    })
    assert.equal(resposta.statusCode, 503)
    assert.equal(resposta.json().code, 'EMAIL_INDISPONIVEL')
    assert.equal((await repositorio.verificarCodigoAutenticacao('servico-fora@teste.local', 'cadastro', '123456')).valido, false)
    // O pedido que falhou foi registrado e conta para o limite: não dá para repetir sem fim e gastar cota.
    assert.equal(await repositorio.contarEventosEnvioEmail({ emailHash: hashDeTeste('servico-fora@teste.local'), desde: desde(60_000) }), 1)
  } finally {
    await app.close()
  }
})

test('cadastro confirmado pela API sobrevive a uma nova instância do app: conta, sessão e portfólio lidos por GET', async () => {
  // Os outros casos deste arquivo escrevem e conferem o repositório por dentro. Este fecha o ciclo pela
  // API e fecha depois que a instância que respondeu já morreu: o que os GET devolvem tem que vir do
  // repositório, não da memória de quem atendeu o POST.
  const repositorio = new RepositorioPlataformaEmMemoria()
  const emails = []
  const email = 'sessao-persistida@teste.local'
  const abrirApp = async () => {
    const app = await buildApp({
      repositorioPlataforma: repositorio,
      autenticacao: { enviadorEmail: enviadorQueAceita(emails), gerarCodigo: () => '123456' },
    })
    await app.ready()
    return app
  }

  let sessao
  const origem = await abrirApp()
  try {
    const cadastro = await origem.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { nome: 'Pessoa Persistida', email, password: 'senha-segura-123' },
    })
    assert.equal(cadastro.statusCode, 202)
    const confirmada = await origem.inject({
      method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' },
    })
    assert.equal(confirmada.statusCode, 200, confirmada.body)
    sessao = confirmada.json()
    assert.ok(sessao.accessToken, 'sem token não há como reler pela API')
    assert.equal(sessao.usuario.email, email)
  } finally {
    await origem.close()
  }

  const depois = await abrirApp()
  try {
    const auth = { authorization: `Bearer ${sessao.accessToken}` }
    const conta = await depois.inject({ method: 'GET', url: '/api/v1/auth/me', headers: auth })
    assert.equal(conta.statusCode, 200, conta.body)
    assert.equal(conta.json().email, email)
    assert.equal(conta.json().papel, 'usuario')

    const sessoes = await depois.inject({ method: 'GET', url: '/api/v1/auth/sessions', headers: auth })
    assert.equal(sessoes.statusCode, 200, sessoes.body)
    assert.equal(sessoes.json().length, 1, 'a escrita abriu uma sessão só')
    assert.equal(sessoes.json()[0].atual, true)

    // O portfólio é efeito colateral do cadastro: se a conta persistiu mas o site não, a pessoa entra num
    // editor vazio — e isso só aparece relendo pela API.
    const sites = await depois.inject({ method: 'GET', url: '/api/v1/me/sites', headers: auth })
    assert.equal(sites.statusCode, 200, sites.body)
    assert.equal(sites.json().length, 1, 'o portfólio criado pelo cadastro está no repositório')
    assert.equal(sites.json()[0].publicado, false)

    // Controle: a mesma leitura sem o token da sessão escrita não existe.
    const anonimo = await depois.inject({ method: 'GET', url: '/api/v1/auth/me' })
    assert.equal(anonimo.statusCode, 401)
    assert.equal(anonimo.json().code, 'UNAUTHORIZED')
  } finally {
    await depois.close()
  }
})

test('envios aceitos mas não gravados no banco continuam contando para o limite por e-mail', async () => {
  const repositorio = new RepositorioPlataformaEmMemoria()
  repositorio.registrarEventoEnvioEmail = async () => { throw new Error('banco indisponível') }
  const emails = []
  const servico = new AutenticacaoService(repositorio, enviadorQueAceita(emails), () => '123456', criarRegistrador())
  for (let pedido = 0; pedido < 5; pedido += 1) {
    // Remove o código anterior só para ultrapassar o intervalo de um minuto entre reenvios.
    await repositorio.removerCodigoAutenticacao('sem-registro@teste.local', 'cadastro')
    await servico.solicitarCadastro('Pessoa Teste', 'sem-registro@teste.local', 'senha-segura-123', '203.0.113.31')
  }
  assert.equal(emails.length, 3)
})
