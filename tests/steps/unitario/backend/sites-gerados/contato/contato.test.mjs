import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'contato-admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-inicial-admin-contato'
process.env.JWT_SECRET = 'segredo-do-contato-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '200'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

const repositorio = new RepositorioPlataformaEmMemoria()
const emailsEnviados = []
// 'ok' envia, 'falha' simula o Brevo fora do ar, 'sem-configuracao' simula ambiente sem chave de e-mail.
let modoDoEmail = 'ok'
let app
let contadorDeIp = 0

const enviadorEmail = {
  estaConfigurado: () => modoDoEmail !== 'sem-configuracao',
  enviar: async (email) => {
    if (modoDoEmail === 'falha') throw new Error('provedor fora do ar')
    if (email.tipo === 'novo-contato') emailsEnviados.push(email)
  },
}

const novoIp = () => `203.0.113.${++contadorDeIp}`
const auth = (token) => ({ authorization: `Bearer ${token}` })

const enviarContato = (endereco, corpo = {}, ip = novoIp()) =>
  app.inject({
    method: 'POST',
    url: `/api/v1/sites/${endereco}/contato`,
    remoteAddress: ip,
    payload: { nome: 'João Pereira', email: 'joao@exemplo.com', mensagem: 'Quero um orçamento.', empresa: '', ...corpo },
  })

// O aviso por e-mail sai em segundo plano: espera até a condição valer.
const esperar = async (condicao) => {
  for (let tentativa = 0; tentativa < 100; tentativa++) {
    if (await condicao()) return
    await new Promise((resolver) => setTimeout(resolver, 10))
  }
  assert.fail('A condição esperada não aconteceu a tempo.')
}

async function criarConta(nome, email, publicar) {
  const solicitacao = await app.inject({
    method: 'POST', url: '/api/v1/auth/register', remoteAddress: novoIp(),
    payload: { nome, email, password: 'senha-segura-123' },
  })
  assert.equal(solicitacao.statusCode, 202, solicitacao.body)
  const confirmacao = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(confirmacao.statusCode, 200, confirmacao.body)
  const { accessToken, usuario } = confirmacao.json()
  const rascunho = (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(accessToken) })).json()
  if (publicar) {
    const salvo = await app.inject({
      method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(accessToken),
      payload: { revisaoEsperada: rascunho.revisao, conteudo: rascunho.conteudo, publicado: true },
    })
    assert.equal(salvo.statusCode, 200, salvo.body)
  }
  return { token: accessToken, usuarioId: usuario.id, endereco: rascunho.endereco, portfolioId: rascunho.id, email }
}

let dona1
let dona2
let donaSemSite
let donaDosLimites
let donaDoTeto

before(async () => {
  app = await buildApp({
    // Este teste não trata de planos: publicar fica livre.
    publicacaoSemAssinatura: true,
    repositorioPlataforma: repositorio,
    autenticacao: {
      // Cadastro também passa por aqui; só os avisos de contato são guardados em emailsEnviados.
      enviadorEmail,
      gerarCodigo: () => '123456',
    },
  })
  await app.ready()
  dona1 = await criarConta('Dona Um', 'dona1@teste.local', true)
  dona2 = await criarConta('Dona Dois', 'dona2@teste.local', true)
  donaSemSite = await criarConta('Dona Rascunho', 'rascunho@teste.local', false)
  donaDosLimites = await criarConta('Dona Limites', 'limites@teste.local', true)
  donaDoTeto = await criarConta('Dona Teto', 'teto@teste.local', true)
})

after(async () => app.close())

const listar = (dona, consulta = '') =>
  app.inject({ method: 'GET', url: `/api/v1/me/contatos?endereco=${dona.endereco}${consulta}`, headers: auth(dona.token) })

test('visitante envia a mensagem: responde 202, grava e avisa a dona com Reply-To e sem IP', async () => {
  const ip = novoIp()
  const resposta = await enviarContato(dona1.endereco, {}, ip)
  assert.equal(resposta.statusCode, 202, resposta.body)

  const lista = (await listar(dona1)).json()
  assert.equal(lista.total, 1)
  assert.equal(lista.itens[0].nome, 'João Pereira')
  assert.equal(lista.itens[0].mensagem, 'Quero um orçamento.')
  assert.equal(lista.itens[0].lida, false)
  assert.equal(JSON.stringify(lista).includes(ip), false, 'a resposta não pode conter o IP')
  assert.equal('ipHash' in lista.itens[0], false)

  await esperar(() => emailsEnviados.length === 1)
  const aviso = emailsEnviados[0]
  assert.equal(aviso.para, 'dona1@teste.local')
  assert.deepEqual(aviso.contato, { nome: 'João Pereira', email: 'joao@exemplo.com', mensagem: 'Quero um orçamento.', site: dona1.endereco })
  const { montarEmailAutenticacao } = await import('../../../../../../backend/plataforma/autenticacao/servico-email.ts')
  const conteudo = montarEmailAutenticacao(aviso)
  assert.match(conteudo.assunto, /mensagem/i)
  assert.equal(`${conteudo.texto}${conteudo.html}`.includes(ip), false)

  await esperar(async () => (await listar(dona1)).json().itens[0].avisoEnviado === true)
  const guardado = (await repositorio.listarContatos(dona1.portfolioId, 10, 0)).itens[0]
  assert.match(guardado.ipHash, /^[a-f0-9]{64}$/)
  assert.notEqual(guardado.ipHash, ip)
})

test('campo-armadilha preenchido responde 202 igual, mas não grava nem envia nada', async () => {
  const antes = (await listar(dona1)).json().total
  const emailsAntes = emailsEnviados.length
  const resposta = await enviarContato(dona1.endereco, { empresa: 'Robôs S.A.' })
  assert.equal(resposta.statusCode, 202)
  assert.equal((await listar(dona1)).json().total, antes)
  await new Promise((resolver) => setTimeout(resolver, 50))
  assert.equal(emailsEnviados.length, emailsAntes)
})

test('dados inválidos devolvem 400', async () => {
  const invalidos = [
    { nome: '' },
    { nome: 'x'.repeat(81) },
    { email: 'isto-nao-e-email' },
    { email: `${'a'.repeat(250)}@x.com` },
    { mensagem: '' },
    { mensagem: 'm'.repeat(2001) },
    { mensagem: '<b></b>   ' }, // sobra nada depois de tirar o HTML
    { nome: '   ' },
  ]
  for (const alteracao of invalidos) {
    const resposta = await enviarContato(dona1.endereco, alteracao)
    assert.equal(resposta.statusCode, 400, JSON.stringify(alteracao))
  }
  const semCampo = await app.inject({
    method: 'POST', url: `/api/v1/sites/${dona1.endereco}/contato`, remoteAddress: novoIp(),
    payload: { nome: 'Fulano' },
  })
  assert.equal(semCampo.statusCode, 400)
})

test('site inexistente ou não publicado devolve 404', async () => {
  assert.equal((await enviarContato('nao-existe-mesmo')).statusCode, 404)
  assert.equal((await enviarContato(donaSemSite.endereco)).statusCode, 404)
})

test('mensagem com HTML vira texto puro', async () => {
  const resposta = await enviarContato(dona2.endereco, {
    nome: '<b>Ana</b>',
    mensagem: 'Oi <script>alert(1)</script><img src=x onerror=alert(2)>tudo bem?\r\nLinha 2',
  })
  assert.equal(resposta.statusCode, 202, resposta.body)
  const item = (await listar(dona2)).json().itens[0]
  assert.equal(item.nome, 'Ana')
  assert.equal(item.mensagem, 'Oi tudo bem?\nLinha 2')
  await esperar(() => emailsEnviados.some((email) => email.para === 'dona2@teste.local'))
})

test('o limite por IP devolve 429 depois de 3 mensagens em 10 minutos', async () => {
  const ip = novoIp()
  for (let i = 0; i < 3; i++) assert.equal((await enviarContato(dona2.endereco, {}, ip)).statusCode, 202)
  const bloqueada = await enviarContato(dona2.endereco, {}, ip)
  assert.equal(bloqueada.statusCode, 429)
  assert.equal(bloqueada.json().code, 'MUITAS_MENSAGENS')
  assert.ok(bloqueada.headers['retry-after'])
  // Outro IP continua passando.
  assert.equal((await enviarContato(dona2.endereco)).statusCode, 202)
})

test('o limite por site devolve 429 depois de 10 mensagens na hora, mesmo vindo de IPs diferentes', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await enviarContato(donaDosLimites.endereco)).statusCode, 202)
  assert.equal((await enviarContato(donaDosLimites.endereco)).statusCode, 429)
})

test('cada dona lista só as mensagens do próprio site, mais recentes primeiro, com paginação', async () => {
  const doUm = (await listar(dona1)).json()
  const doDois = (await listar(dona2)).json()
  assert.ok(doUm.total >= 1 && doDois.total >= 2)
  const idsDoUm = new Set(doUm.itens.map((item) => item.id))
  assert.equal(doDois.itens.some((item) => idsDoUm.has(item.id)), false)

  const datas = doDois.itens.map((item) => item.criadaEm)
  assert.deepEqual(datas, [...datas].sort().reverse())

  const pagina = (await listar(dona2, '&limite=1&deslocamento=1')).json()
  assert.equal(pagina.itens.length, 1)
  assert.equal(pagina.itens[0].id, doDois.itens[1].id)
  assert.equal(pagina.total, doDois.total)

  assert.equal((await listar(dona2, '&limite=1000')).statusCode, 400)
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/me/contatos' })).statusCode, 401)
})

test('uma conta não vê o site da outra: endereço alheio ou inexistente devolve 404', async () => {
  const resposta = await app.inject({
    method: 'GET', url: `/api/v1/me/contatos?endereco=${dona1.endereco}`, headers: auth(dona2.token),
  })
  assert.equal(resposta.statusCode, 404)
})

test('a dona marca a mensagem como lida e de volta como não lida', async () => {
  const id = (await listar(dona1)).json().itens[0].id
  const lida = await app.inject({ method: 'PATCH', url: `/api/v1/me/contatos/${id}`, headers: auth(dona1.token), payload: { lida: true } })
  assert.equal(lida.statusCode, 200, lida.body)
  assert.equal(lida.json().lida, true)
  assert.ok(lida.json().lidaEm)
  const repetida = await app.inject({ method: 'PATCH', url: `/api/v1/me/contatos/${id}`, headers: auth(dona1.token), payload: { lida: true } })
  assert.equal(repetida.json().lidaEm, lida.json().lidaEm, 'marcar como lida de novo não muda a data em que foi lida')
  assert.equal((await listar(dona1)).json().itens[0].lida, true)

  const naoLida = await app.inject({ method: 'PATCH', url: `/api/v1/me/contatos/${id}`, headers: auth(dona1.token), payload: { lida: false } })
  assert.equal(naoLida.json().lida, false)
  assert.equal(naoLida.json().lidaEm, null)

  const semCorpo = await app.inject({ method: 'PATCH', url: `/api/v1/me/contatos/${id}`, headers: auth(dona1.token), payload: {} })
  assert.equal(semCorpo.statusCode, 400)
  const semLogin = await app.inject({ method: 'PATCH', url: `/api/v1/me/contatos/${id}`, payload: { lida: true } })
  assert.equal(semLogin.statusCode, 401)
})

test('isolamento: outra conta não consegue alterar a mensagem e recebe 404', async () => {
  const id = (await listar(dona1)).json().itens[0].id
  const invasora = await app.inject({ method: 'PATCH', url: `/api/v1/me/contatos/${id}`, headers: auth(dona2.token), payload: { lida: true } })
  assert.equal(invasora.statusCode, 404)
  assert.equal((await listar(dona1)).json().itens[0].lida, false)

  const inexistente = await app.inject({
    method: 'PATCH', url: '/api/v1/me/contatos/00000000-0000-4000-8000-000000000000', headers: auth(dona1.token), payload: { lida: true },
  })
  assert.equal(inexistente.statusCode, 404)
})

test('se o envio do e-mail falhar, a resposta continua 202 e a mensagem fica salva sem aviso', async () => {
  modoDoEmail = 'falha'
  try {
    const resposta = await enviarContato(dona1.endereco, { mensagem: 'Mensagem com e-mail fora do ar.' })
    assert.equal(resposta.statusCode, 202)
    await new Promise((resolver) => setTimeout(resolver, 50))
    const item = (await listar(dona1)).json().itens.find((m) => m.mensagem === 'Mensagem com e-mail fora do ar.')
    assert.ok(item)
    assert.equal(item.avisoEnviado, false)
  } finally {
    modoDoEmail = 'ok'
  }
})

test('com o e-mail não configurado a mensagem é gravada e a resposta é 202', async () => {
  modoDoEmail = 'sem-configuracao'
  const emailsAntes = emailsEnviados.length
  try {
    const resposta = await enviarContato(dona1.endereco, { mensagem: 'Mensagem sem e-mail configurado.' })
    assert.equal(resposta.statusCode, 202)
    const item = (await listar(dona1)).json().itens.find((m) => m.mensagem === 'Mensagem sem e-mail configurado.')
    assert.ok(item)
    assert.equal(item.avisoEnviado, false)
    await new Promise((resolver) => setTimeout(resolver, 50))
    assert.equal(emailsEnviados.length, emailsAntes)
  } finally {
    modoDoEmail = 'ok'
  }
})

test('passado o teto diário de avisos, a mensagem é gravada mas o e-mail não sai', async () => {
  for (let i = 0; i < 50; i++) {
    await repositorio.criarContato({
      id: `teto-${i}`, portfolioId: 'site-ficticio', nome: 'x', email: 'x@x.com', mensagem: 'x',
      ipHash: 'a'.repeat(64), criadaEm: new Date().toISOString(), avisoEnviado: true,
    })
  }
  const emailsAntes = emailsEnviados.length
  const resposta = await enviarContato(donaDoTeto.endereco)
  assert.equal(resposta.statusCode, 202)
  assert.equal((await listar(donaDoTeto)).json().total, 1)
  await new Promise((resolver) => setTimeout(resolver, 50))
  assert.equal(emailsEnviados.length, emailsAntes)
})
