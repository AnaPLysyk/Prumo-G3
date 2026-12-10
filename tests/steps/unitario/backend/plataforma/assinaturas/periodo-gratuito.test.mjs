import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { ServicoAssinaturas } = await import('../../../../../../backend/plataforma/assinaturas/servico-assinaturas.ts')
const { montarEmailAutenticacao } = await import('../../../../../../backend/plataforma/autenticacao/servico-email.ts')

const DIA_MS = 86_400_000
const repositorio = new RepositorioPlataformaEmMemoria()
const contas = {}
const emails = []
let app
let tokenAdmin
let ip = 0
// Relógio controlado: o vencimento é medido avançando o tempo do servidor, nunca esperando de verdade.
let deslocamentoMs = 0
const relogio = () => new Date(Date.now() + deslocamentoMs)
const auth = (token) => ({ authorization: `Bearer ${token}` })
const enviador = { estaConfigurado: () => true, enviar: async (email) => { emails.push(email); return {} } }
// Mesmo repositório e relógio do app: a varredura de avisos aqui é a mesma que o agendador faz.
const servico = new ServicoAssinaturas(repositorio, { enviadorEmail: enviador, relogio })
const avisosDeVencimento = () => emails.filter((email) => email.tipo === 'trial-vencendo')

async function criarConta(chave) {
  const email = `${chave}@teste.local`
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: `203.0.113.${++ip}`, payload: { nome: `Conta ${chave}`, email, password: 'senha-segura-123' } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  contas[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id, email }
}

const meuSite = async (chave, endereco) => (await app.inject({ method: 'GET', url: `/api/v1/me/sites/rascunho${endereco ? `?endereco=${endereco}` : ''}`, headers: auth(contas[chave].token) })).json()
const salvar = async (chave, publicado, site) => {
  const atual = site ?? await meuSite(chave)
  return app.inject({
    method: 'PUT', url: `/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, headers: auth(contas[chave].token),
    payload: { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado },
  })
}
const minhaAssinatura = async (chave) => (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas[chave].token) })).json()
const visitar = (endereco) => app.inject({ method: 'GET', url: `/api/v1/sites/${endereco}` })
const pagar = async (chave) => {
  const pagamento = (await app.inject({ method: 'POST', url: '/api/v1/me/assinatura/pagamentos', headers: auth(contas[chave].token), payload: { aceitouAssinatura: true } })).json().pagamento
  await app.inject({ method: 'POST', url: `/api/v1/me/assinatura/pagamentos/${pagamento.id}/informar`, headers: auth(contas[chave].token), payload: { nomePagador: `Conta ${chave}` } })
  const confirmado = await app.inject({ method: 'POST', url: `/api/v1/admin/comercial/pagamentos/${pagamento.id}/confirmar`, headers: auth(tokenAdmin), payload: { referenciaBancaria: `REF-${pagamento.id}` } })
  assert.equal(confirmado.statusCode, 200, confirmado.body)
}

before(async () => {
  app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: enviador, gerarCodigo: () => '123456' },
    relogio,
  })
  await app.ready()
  for (const chave of ['nova', 'legado', 'manual', 'avisos', 'pagacomtrial', 'voltaa']) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })
  tokenAdmin = entrada.json().accessToken
  const pix = await app.inject({
    method: 'PUT', url: '/api/v1/admin/comercial/pix', headers: auth(tokenAdmin),
    payload: { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3 Teste', cidade: 'Sao Paulo', qrCode: 'https://exemplo.local/qr-code.png' },
  })
  assert.equal(pix.statusCode, 200, pix.body)
})

after(async () => app.close())

test('trial nasce na primeira publicação: 30 dias, 1 site, datas do servidor', async () => {
  const antes = await minhaAssinatura('nova')
  assert.equal(antes.periodoGratuito, null, 'conta que nunca publicou não tem período')
  const site = await meuSite('nova')
  site.conteudo.profile.name = 'Site da conta nova'
  const publicada = await salvar('nova', true, site)
  assert.equal(publicada.statusCode, 200, publicada.body)
  const minha = await minhaAssinatura('nova')
  assert.equal(minha.acesso.origem, 'trial')
  assert.equal(minha.acesso.limiteDeSitesPublicados, 1)
  assert.equal(minha.periodoGratuito.diasRestantes, 30)
  const dias = (Date.parse(minha.periodoGratuito.venceEm) - Date.parse(minha.periodoGratuito.iniciadoEm)) / DIA_MS
  assert.equal(dias, 30)
  assert.equal((await visitar(publicada.json().endereco)).statusCode, 200)
  // O segundo site nasce como rascunho, mas não cabe no limite de 1 publicado do trial.
  const segundo = await app.inject({ method: 'POST', url: '/api/v1/me/sites', headers: auth(contas.nova.token) })
  assert.equal(segundo.statusCode, 201)
  const tentativa = await salvar('nova', true, segundo.json())
  assert.equal(tentativa.statusCode, 409)
  assert.equal(tentativa.json().code, 'LIMITE_DE_PUBLICACAO')
})

test('vencido o trial, todas as rotas públicas caem juntas e nada é apagado', async () => {
  const endereco = (await meuSite('nova')).endereco
  assert.equal((await visitar(endereco)).statusCode, 200, 'aquece o cache público antes do vencimento')
  deslocamentoMs = 31 * DIA_MS
  try {
    const visita = await visitar(endereco)
    assert.equal(visita.statusCode, 403, 'o cache não pode sobreviver ao vencimento')
    assert.equal(visita.json().code, 'SITE_SUSPENSO')
    const assistente = await app.inject({ method: 'POST', url: `/api/v1/sites/${endereco}/assistant/messages`, payload: { message: 'Olá' } })
    assert.equal(assistente.statusCode, 403)
    assert.equal(assistente.json().code, 'SITE_SUSPENSO')
    const contato = await app.inject({ method: 'POST', url: `/api/v1/sites/${endereco}/contato`, payload: { nome: 'Visitante', email: 'v@exemplo.com', mensagem: 'Oi' } })
    assert.equal(contato.statusCode, 403)
    assert.equal(contato.json().code, 'SITE_SUSPENSO')
    const galeria = (await app.inject({ method: 'GET', url: '/api/v1/exemplos' })).json()
    assert.ok(!galeria.some((item) => item.endereco === endereco), 'site suspenso sai da galeria')
    // A dona continua com tudo: conteúdo, endereço, versão publicada e editor.
    const dona = await meuSite('nova')
    assert.equal(dona.endereco, endereco)
    assert.equal(dona.publicado, true)
    assert.equal(dona.conteudo.profile.name, 'Site da conta nova')
    const rascunho = await salvar('nova', false)
    assert.equal(rascunho.statusCode, 200, 'salvar rascunho nunca é bloqueado')
    const minha = await minhaAssinatura('nova')
    assert.equal(minha.periodoGratuito.diasRestantes, 0)
    assert.equal(minha.acesso.origem, 'nenhuma')
  } finally {
    deslocamentoMs = 0
  }
})

test('o trial nunca reinicia: despublicar, excluir ou recriar site não devolve os 30 dias', async () => {
  const endereco = (await meuSite('nova')).endereco
  deslocamentoMs = 31 * DIA_MS
  try {
    const atual = await meuSite('nova')
    const despublicar = await app.inject({
      method: 'POST', url: `/api/v1/me/sites/despublicar?endereco=${endereco}`, headers: auth(contas.nova.token),
      payload: { revisaoEsperada: atual.revisao },
    })
    assert.equal(despublicar.statusCode, 200)
    assert.equal((await salvar('nova', true)).statusCode, 402, 'republicar não reinicia o período')
    // Apagar o site publicado e publicar o outro da conta também não reinicia.
    const sites = (await app.inject({ method: 'GET', url: '/api/v1/me/sites', headers: auth(contas.nova.token) })).json()
    const outro = sites.find((item) => item.endereco !== endereco)
    const exclusao = await app.inject({ method: 'DELETE', url: `/api/v1/me/sites/${endereco}`, headers: auth(contas.nova.token) })
    assert.equal(exclusao.statusCode, 204)
    assert.equal((await salvar('nova', true, await meuSite('nova', outro.endereco))).statusCode, 402)
    const minha = await minhaAssinatura('nova')
    assert.equal(minha.periodoGratuito.diasRestantes, 0, 'a data de vencimento original permanece')
    // O repositório recusa um segundo início para a mesma conta.
    assert.equal(await repositorio.iniciarPeriodoGratuito({ usuarioId: contas.nova.id, iniciadoEm: relogio().toISOString(), venceEm: new Date(Date.now() + 60 * DIA_MS).toISOString() }), false)
  } finally {
    deslocamentoMs = 0
  }
})

test('pagamento confirmado libera publicar de novo, no mesmo endereço', async () => {
  const endereco = (await meuSite('nova')).endereco
  deslocamentoMs = 31 * DIA_MS
  try {
    assert.equal((await salvar('nova', true)).statusCode, 402)
    await pagar('nova')
    const minha = await minhaAssinatura('nova')
    assert.equal(minha.acesso.origem, 'assinatura')
    const republicada = await salvar('nova', true)
    assert.equal(republicada.statusCode, 200, republicada.body)
    assert.equal(republicada.json().endereco, endereco, 'o endereço é o mesmo de antes')
    assert.equal((await visitar(endereco)).statusCode, 200)
  } finally {
    deslocamentoMs = 0
  }
})

test('site suspenso pelo vencimento volta ao ar sozinho quando o pagamento é confirmado', async () => {
  const site = await meuSite('voltaa')
  site.conteudo.profile.name = 'Site que volta'
  const publicada = await salvar('voltaa', true, site)
  assert.equal(publicada.statusCode, 200)
  const endereco = publicada.json().endereco
  assert.equal((await visitar(endereco)).statusCode, 200, 'aquece o cache antes do vencimento')
  deslocamentoMs = 31 * DIA_MS
  try {
    assert.equal((await visitar(endereco)).statusCode, 403)
    await pagar('voltaa')
    // Sem republicar nada: a versão publicada guardada volta a ser servida no mesmo endereço.
    const visita = await visitar(endereco)
    assert.equal(visita.statusCode, 200, 'o cache suspenso foi invalidado pela confirmação')
    assert.equal(visita.json().endereco, endereco)
    assert.equal(visita.json().conteudo.profile.name, 'Site que volta')
  } finally {
    deslocamentoMs = 0
  }
})

test('cortesia de transição preserva o site legado mesmo revogada e muito depois', async () => {
  const url = `/api/v1/admin/comercial/clientes/${contas.legado.id}/cortesia`
  assert.equal((await app.inject({ method: 'POST', url, headers: auth(tokenAdmin), payload: { justificativa: 'Site publicado antes dos planos' } })).statusCode, 201)
  const publicada = await salvar('legado', true)
  assert.equal(publicada.statusCode, 200)
  assert.equal((await app.inject({ method: 'POST', url: `${url}/revogar`, headers: auth(tokenAdmin), payload: { justificativa: 'Transição encerrada' } })).statusCode, 200)
  deslocamentoMs = 400 * DIA_MS
  try {
    assert.equal((await visitar(publicada.json().endereco)).statusCode, 200, 'site legado nunca é suspenso pelo trial')
    assert.equal((await salvar('legado', true, publicada.json())).statusCode, 402, 'sem cortesia ativa não publica de novo')
  } finally {
    deslocamentoMs = 0
  }
})

test('suspensão manual exige papel e justificativa, derruba o acesso mesmo pago, e a reativação devolve', async () => {
  await pagar('manual')
  const publicada = await salvar('manual', true)
  assert.equal(publicada.statusCode, 200)
  const endereco = publicada.json().endereco
  const url = `/api/v1/admin/comercial/clientes/${contas.manual.id}/suspender`
  assert.equal((await app.inject({ method: 'POST', url, headers: auth(contas.nova.token), payload: { justificativa: 'Tentativa de conta comum' } })).statusCode, 403)
  assert.equal((await app.inject({ method: 'POST', url, headers: auth(tokenAdmin), payload: { justificativa: 'oi' } })).statusCode, 400)
  const suspensa = await app.inject({ method: 'POST', url, headers: auth(tokenAdmin), payload: { justificativa: 'Uso indevido comprovado' } })
  assert.equal(suspensa.statusCode, 200, suspensa.body)
  assert.equal((await app.inject({ method: 'POST', url, headers: auth(tokenAdmin), payload: { justificativa: 'De novo não' } })).statusCode, 409)
  assert.equal((await visitar(endereco)).statusCode, 403, 'assinatura ativa não vence a suspensão manual')
  assert.equal((await meuSite('manual')).publicado, true, 'o conteúdo da dona permanece')
  assert.equal((await minhaAssinatura('manual')).suspenso, true)
  const reativada = await app.inject({ method: 'POST', url: `/api/v1/admin/comercial/clientes/${contas.manual.id}/reativar`, headers: auth(tokenAdmin), payload: { justificativa: 'Situação regularizada' } })
  assert.equal(reativada.statusCode, 200, reativada.body)
  assert.equal((await visitar(endereco)).statusCode, 200, 'volta ao ar no mesmo endereço')
  assert.equal((await app.inject({ method: 'POST', url: `/api/v1/admin/comercial/clientes/${contas.manual.id}/reativar`, headers: auth(tokenAdmin), payload: { justificativa: 'Já reativada' } })).statusCode, 409)
  const auditoria = (await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/auditoria', headers: auth(tokenAdmin) })).json()
  const eventos = auditoria.filter((evento) => evento.alvo === contas.manual.id)
  assert.ok(eventos.some((evento) => evento.acao === 'conta_suspensa' && evento.detalhes.justificativa === 'Uso indevido comprovado'))
  assert.ok(eventos.some((evento) => evento.acao === 'conta_reativada' && evento.detalhes.justificativa === 'Situação regularizada'))
})

test('avisos de vencimento saem em 7, 3 e 1 dia, uma única vez por marco', async () => {
  const publicada = await salvar('avisos', true)
  assert.equal(publicada.statusCode, 200)
  // Quem já paga não recebe aviso de trial, mesmo tendo período registrado.
  await salvar('pagacomtrial', true)
  await pagar('pagacomtrial')
  const marcos = [[23, 7], [27, 3], [29, 1]]
  for (const [diasPassados, diasRestantes] of marcos) {
    deslocamentoMs = diasPassados * DIA_MS
    try {
      const antes = avisosDeVencimento().length
      // A varredura também manda o lembrete de renovação a quem já paga (coberto em comercial-reflexo-nos-usuarios);
      // aqui conta-se só o aviso de fim do período gratuito.
      await servico.processarNotificacoesDeVencimento()
      assert.equal(avisosDeVencimento().length, antes + 1, `marco de ${diasRestantes} dias envia um aviso de período gratuito`)
      const enviada = avisosDeVencimento().at(-1)
      assert.equal(enviada.para, contas.avisos.email)
      assert.equal(enviada.diasRestantes, diasRestantes)
      const repetida = await servico.processarNotificacoesDeVencimento()
      assert.equal(repetida.enviadas, 0, 'o mesmo marco nunca é reenviado')
      const minha = await minhaAssinatura('avisos')
      assert.equal(minha.periodoGratuito.diasRestantes, diasRestantes)
    } finally {
      deslocamentoMs = 0
    }
  }
  deslocamentoMs = 31 * DIA_MS
  try {
    assert.equal((await servico.processarNotificacoesDeVencimento()).enviadas, 0, 'depois de vencido não há aviso')
  } finally {
    deslocamentoMs = 0
  }
  const conteudo = montarEmailAutenticacao({ para: 'x@teste.local', tipo: 'trial-vencendo', diasRestantes: 7 })
  assert.ok(conteudo.assunto.includes('7 dias'))
  assert.ok(conteudo.texto.includes('7 dias'))
  assert.ok(!conteudo.html.includes('Se você não fez esta alteração'), 'o aviso não usa o texto de segurança de senha')
})

test('o corpo da API não altera o período: campo extra é descartado e o vencimento permanece', async () => {
  const antes = (await minhaAssinatura('avisos')).periodoGratuito
  const atual = await meuSite('avisos')
  const resposta = await app.inject({
    method: 'PUT', url: `/api/v1/me/sites/rascunho?endereco=${atual.endereco}`, headers: auth(contas.avisos.token),
    payload: { revisaoEsperada: atual.revisao, conteudo: atual.conteudo, publicado: false, periodoGratuito: { venceEm: '2099-01-01T00:00:00.000Z' } },
  })
  assert.equal(resposta.statusCode, 200)
  const depois = (await minhaAssinatura('avisos')).periodoGratuito
  assert.equal(depois.venceEm, antes.venceEm, 'o cliente não consegue esticar o próprio vencimento')
  assert.equal(depois.iniciadoEm, antes.iniciadoEm)
})

test('página HTML de site suspenso é neutra e sem índice', { skip: !existsSync(fileURLToPath(new URL('../../../../../../build/frontend/index.html', import.meta.url))) && 'frontend não construído; a rota HTML é coberta no e2e' }, async () => {
  const site = await meuSite('avisos')
  site.conteudo.profile.name = 'Site Suspenso Da Visita'
  await salvar('avisos', false, site)
  const publicada = await salvar('avisos', true)
  assert.equal(publicada.statusCode, 200)
  const endereco = publicada.json().endereco
  const original = repositorio.buscarPortfolioPublicado.bind(repositorio)
  let leituras = 0
  repositorio.buscarPortfolioPublicado = async e => { leituras++; return original(e) }
  try {
    const url = '/p/' + endereco
    const primeira = await app.inject({method:'GET',url})
    assert.equal(primeira.statusCode,200)
    assert.ok(primeira.body.includes('Site Suspenso Da Visita'))
    const feitas = leituras
    const segunda = await app.inject({method:'GET',url})
    assert.equal(segunda.body,primeira.body)
    assert.equal(leituras,feitas,'cache HTML nao rele o documento')
  } finally { repositorio.buscarPortfolioPublicado = original }
  deslocamentoMs = 31 * DIA_MS
  try {
    const pagina = await app.inject({ method: 'GET', url: `/p/${endereco}` })
    assert.equal(pagina.statusCode, 200)
    assert.ok(pagina.body.includes('noindex'), 'buscadores não indexam site suspenso')
    assert.ok(!pagina.body.includes('Site Suspenso Da Visita'), 'o título do site não vaza na página neutra')
    assert.ok(!pagina.body.toLowerCase().includes('r$'), 'sem informação financeira na página neutra')
  } finally {
    deslocamentoMs = 0
  }
})

test('regua comercial: permissao, boas-vindas, renovacao, deduplicacao e pausa na conferencia Pix', async () => {
  const url='/api/v1/admin/comercial/comunicacoes'
  const antes=(await app.inject({method:'GET',url,headers:auth(tokenAdmin)})).json()
  const regras=antes.map(r=>({...r,email:false,painel:false}))
  Object.assign(regras.find(r=>r.evento==='boas-vindas'),{email:true,painel:true,assunto:'Olá {{nome}}',mensagem:'Bem-vindo <teste> {{nome}}'})
  Object.assign(regras.find(r=>r.evento==='assinatura-vencendo'),{email:true,painel:true,dias:[2],mensagem:'Renove {{plano}} até {{vencimento}}'})
  Object.assign(regras.find(r=>r.evento==='assinatura-vencida'),{email:true,painel:true,dias:[1],mensagem:'Regularize {{plano}}'})
  const alterar=(payload,token=tokenAdmin)=>app.inject({method:'PUT',url,headers:auth(token),payload})
  assert.equal((await alterar(regras,contas.nova.token)).statusCode,403)
  assert.equal((await alterar(regras.map((r,i)=>i===0?{...r,mensagem:'{{invalida}}'}:r))).statusCode,400)
  const total=emails.length
  assert.equal((await alterar(regras)).statusCode,200)
  assert.equal(emails.length,total,'salvar regra nao envia mensagens')
  try {
    await criarConta('regua-g3')
    await criarConta('regua-pix')
    await new Promise(r=>setImmediate(r))
    const boas=emails.find(e=>e.para===contas['regua-g3'].email&&e.tipo==='boas-vindas')
    assert.ok(boas,'e-mail para nova conta')
    assert.match(boas.personalizado.assunto,/Conta regua-g3/)
    assert.ok(montarEmailAutenticacao(boas).html.includes('&lt;teste&gt;'),'HTML escapado')
    assert.ok((await minhaAssinatura('regua-g3')).avisosComerciais.some(a=>a.evento==='boas-vindas'))
    await pagar('regua-g3')
    await pagar('regua-pix')
    deslocamentoMs=28*DIA_MS+1000
    const pendente=await app.inject({method:'POST',url:'/api/v1/me/assinatura/pagamentos',headers:auth(contas['regua-pix'].token),payload:{aceitouAssinatura:true}})
    assert.equal(pendente.statusCode,200,`status: ${pendente.statusCode}`)
    const id=pendente.json().pagamento.id
    const informado=await app.inject({method:'POST',url:'/api/v1/me/assinatura/pagamentos/'+id+'/informar',headers:auth(contas['regua-pix'].token),payload:{nomePagador:'Conta regua-pix'}})
    assert.equal(informado.statusCode,200,informado.body)
    const lembretes=()=>emails.filter(e=>e.para===contas['regua-g3'].email&&e.tipo==='assinatura-vencendo')
    await servico.processarNotificacoesDeVencimento()
    assert.equal(lembretes().length,1)
    await servico.processarNotificacoesDeVencimento()
    assert.equal(lembretes().length,1)
    assert.ok(!emails.some(e=>e.para===contas['regua-pix'].email&&e.tipo==='assinatura-vencendo'))
    deslocamentoMs=31*DIA_MS+1000
    await servico.processarNotificacoesDeVencimento()
    assert.ok(emails.some(e=>e.para===contas['regua-g3'].email&&e.tipo==='assinatura-vencida'))
    assert.ok(!emails.some(e=>e.para===contas['regua-pix'].email&&e.tipo==='assinatura-vencida'))
  } finally { deslocamentoMs=0; await alterar(antes) }
})
