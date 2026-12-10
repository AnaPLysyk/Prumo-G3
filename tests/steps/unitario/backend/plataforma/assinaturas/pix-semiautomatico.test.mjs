import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { validarBrCode, valorCentavosParaReais } = await import('../../../../../../backend/plataforma/assinaturas/br-code.ts')

const DIA_MS = 86_400_000
const repositorio = new RepositorioPlataformaEmMemoria()
const contas = {}
const emails = []
let app
let tokenAdmin
let ip = 0
let deslocamentoMs = 0
const relogio = () => new Date(Date.now() + deslocamentoMs)
const auth = (token) => ({ authorization: `Bearer ${token}` })
const enviador = { estaConfigurado: () => true, enviar: async (email) => { emails.push(email); return {} } }
// O aviso sai em segundo plano; um respiro curto basta com o enviador falso.
const esperarAvisos = () => new Promise((resolver) => setTimeout(resolver, 25))

async function criarConta(chave) {
  const email = `${chave}@teste.local`
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: `203.0.113.${++ip}`, payload: { nome: `Conta ${chave}`, email, password: 'senha-segura-123' } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  contas[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id, email }
}

const minhaAssinatura = async (chave) => (await app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas[chave].token) })).json()
const solicitar = async (chave) => app.inject({ method: 'POST', url: '/api/v1/me/assinatura/pagamentos', headers: auth(contas[chave].token), payload: { aceitouAssinatura: true } })
const informar = async (chave, id) => app.inject({ method: 'POST', url: `/api/v1/me/assinatura/pagamentos/${id}/informar`, headers: auth(contas[chave].token), payload: { nomePagador: `Conta ${chave}` } })
const confirmar = async (id, referenciaBancaria) => app.inject({ method: 'POST', url: `/api/v1/admin/comercial/pagamentos/${id}/confirmar`, headers: auth(tokenAdmin), payload: referenciaBancaria === undefined ? {} : { referenciaBancaria } })
const meuSite = async (chave) => (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(contas[chave].token) })).json()
const visitar = (endereco) => app.inject({ method: 'GET', url: `/api/v1/sites/${endereco}` })

before(async () => {
  app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: enviador, gerarCodigo: () => '123456' },
    relogio,
  })
  await app.ready()
  for (const chave of ['cliente', 'outro', 'colide', 'renova', 'reativa']) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })
  tokenAdmin = entrada.json().accessToken
})

after(async () => app.close())

test('configuração exige cidade do recebedor; QR personalizado vira opcional', async () => {
  const semCidade = await app.inject({ method: 'PUT', url: '/api/v1/admin/comercial/pix', headers: auth(tokenAdmin), payload: { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3 Teste' } })
  assert.equal(semCidade.statusCode, 400)
  const completa = await app.inject({ method: 'PUT', url: '/api/v1/admin/comercial/pix', headers: auth(tokenAdmin), payload: { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3 Teste', cidade: 'São Paulo' } })
  assert.equal(completa.statusCode, 200, completa.body)
  assert.equal(completa.json().cidade, 'SAO PAULO', 'cidade normalizada para o BR Code')
  const leitura = await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/pix', headers: auth(tokenAdmin) })
  assert.equal(leitura.json().cidade, 'SAO PAULO')
  assert.equal((await minhaAssinatura('cliente')).contratacaoDisponivel, true)
})

test('cobrança nasce persistida com txid exclusivo e QR real com valor + txid', async () => {
  const resposta = await solicitar('cliente')
  assert.equal(resposta.statusCode, 200, resposta.body)
  const { pagamento, brCode } = resposta.json()
  assert.equal(pagamento.status, 'pendente')
  assert.match(pagamento.txid, /^[A-Z0-9]{1,25}$/, 'txid alfanumérico exclusivo')
  assert.ok(brCode, 'QR gerado junto da solicitação')
  assert.equal(validarBrCode(brCode.payload).valido, true, 'payload EMV com checksum válido')
  const valor = valorCentavosParaReais(pagamento.valorCentavos)
  assert.ok(brCode.payload.includes(valor), `payload carrega o valor ${valor}`)
  assert.ok(brCode.payload.includes(pagamento.txid), 'payload carrega o txid da cobrança')
  assert.equal(brCode.copiaECola, brCode.payload, 'copia e cola é o próprio payload')
  assert.ok(brCode.qrDataUrl.startsWith('data:image/png;base64,'), 'QR PNG gerado no servidor')
  // O txid aparece no histórico da conta e o QR também fica disponível em "Minha assinatura".
  const minha = await minhaAssinatura('cliente')
  assert.equal(minha.pagamentos.find((item) => item.id === pagamento.id).txid, pagamento.txid)
  assert.equal(minha.brCode.payload, brCode.payload)
  // Outra conta, outra cobrança: txid nunca se repete.
  const outra = (await solicitar('outro')).json()
  assert.notEqual(outra.pagamento.txid, pagamento.txid)
})

test('solicitação repetida reutiliza a cobrança aberta, sem duplicar', async () => {
  const antes = (await minhaAssinatura('cliente')).pagamentos.filter((item) => item.status === 'pendente' || item.status === 'informado')
  const resposta = await solicitar('cliente')
  assert.equal(resposta.statusCode, 200)
  assert.equal(resposta.json().pagamento.id, antes[0].id)
  assert.equal(resposta.json().pagamento.txid, antes[0].txid)
  const depois = (await minhaAssinatura('cliente')).pagamentos.filter((item) => item.status === 'pendente' || item.status === 'informado')
  assert.equal(depois.length, 1)
})

test('gerar o QR não confirma pagamento nem ativa assinatura', async () => {
  const minha = await minhaAssinatura('cliente')
  assert.equal(minha.situacao, 'pendente')
  assert.equal(minha.acesso.origem, 'nenhuma')
  assert.ok(minha.pagamentos.every((item) => item.status !== 'pago'))
})

test('informar o pagamento avisa a administração por e-mail', async () => {
  const aberto = (await minhaAssinatura('cliente')).pagamentos.find((item) => item.status === 'pendente')
  const resposta = await informar('cliente', aberto.id)
  assert.equal(resposta.statusCode, 200, resposta.body)
  assert.equal(resposta.json().status, 'informado')
  await esperarAvisos()
  const aviso = emails.find((email) => email.tipo === 'pagamento-informado')
  assert.ok(aviso, 'administração recebe o aviso')
  assert.equal(aviso.para, 'admin@teste.local')
  assert.equal(aviso.pagamento.valorCentavos, aberto.valorCentavos)
  assert.equal(aviso.pagamento.email, 'cliente@teste.local')
})

test('confirmação exige referência bancária, registra e avisa a conta', async () => {
  const aberto = (await minhaAssinatura('cliente')).pagamentos.find((item) => item.status === 'informado')
  assert.equal((await confirmar(aberto.id, undefined)).statusCode, 400, 'sem referência não confirma')
  assert.equal((await confirmar(aberto.id, 'ab')).statusCode, 400, 'referência curta demais')
  const resposta = await confirmar(aberto.id, 'REF-BANCO-001')
  assert.equal(resposta.statusCode, 200, resposta.body)
  assert.equal(resposta.json().status, 'pago')
  assert.equal(resposta.json().referenciaBancaria, 'REF-BANCO-001')
  const minha = await minhaAssinatura('cliente')
  assert.equal(minha.situacao, 'ativa')
  assert.equal(minha.acesso.origem, 'assinatura')
  await esperarAvisos()
  const aviso = emails.find((email) => email.tipo === 'pagamento-confirmado' && email.para === 'cliente@teste.local')
  assert.ok(aviso, 'conta recebe a confirmação')
  assert.ok(aviso.vencimento, 'aviso traz o novo vencimento')
  const auditoria = (await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/auditoria', headers: auth(tokenAdmin) })).json()
  const evento = auditoria.find((item) => item.acao === 'pagamento_confirmado' && item.alvo === aberto.id)
  assert.equal(evento.detalhes.referenciaBancaria, 'REF-BANCO-001', 'referência fica na auditoria')
})

test('a mesma referência bancária não aprova outra cobrança', async () => {
  const aberto = (await minhaAssinatura('colide')).pagamentos.find((item) => item.status === 'pendente')
    ?? (await solicitar('colide')).json().pagamento
  await informar('colide', aberto.id)
  const resposta = await confirmar(aberto.id, 'REF-BANCO-001')
  assert.equal(resposta.statusCode, 409, resposta.body)
  assert.equal(resposta.json().code, 'REFERENCIA_BANCARIA_EM_USO')
  assert.equal((await minhaAssinatura('colide')).pagamentos.find((item) => item.id === aberto.id).status, 'informado', 'recusa não altera a cobrança')
})

test('confirmações simultâneas da mesma cobrança: uma vence, a outra recebe 409', async () => {
  const aberto = (await minhaAssinatura('colide')).pagamentos.find((item) => item.status === 'informado')
  const [a, b] = await Promise.all([confirmar(aberto.id, 'REF-COLIDE-A'), confirmar(aberto.id, 'REF-COLIDE-B')])
  assert.deepEqual([a.statusCode, b.statusCode].sort(), [200, 409])
  const vencedora = a.statusCode === 200 ? a : b
  assert.ok(['REF-COLIDE-A', 'REF-COLIDE-B'].includes(vencedora.json().referenciaBancaria))
})

test('renovação antes do vencimento soma 30 dias ao período vigente', async () => {
  const primeira = (await solicitar('renova')).json().pagamento
  await informar('renova', primeira.id)
  assert.equal((await confirmar(primeira.id, 'REF-RENOVA-1')).statusCode, 200)
  const vencimento1 = Date.parse((await minhaAssinatura('renova')).proximoVencimento)
  const segunda = (await solicitar('renova')).json().pagamento
  assert.notEqual(segunda.id, primeira.id)
  await informar('renova', segunda.id)
  assert.equal((await confirmar(segunda.id, 'REF-RENOVA-2')).statusCode, 200)
  const vencimento2 = Date.parse((await minhaAssinatura('renova')).proximoVencimento)
  assert.equal((vencimento2 - vencimento1) / DIA_MS, 30, '30 dias somados, não reiniciados')
})

test('renovação depois do vencimento conta 30 dias da confirmação', async () => {
  // A assinatura de 'renova' vence em t0+60 (duas confirmações de 30 dias); o relógio passa disso.
  deslocamentoMs = 61 * DIA_MS
  const aberta = (await solicitar('renova')).json().pagamento
  await informar('renova', aberta.id)
  const resposta = await confirmar(aberta.id, 'REF-RENOVA-3')
  assert.equal(resposta.statusCode, 200, resposta.body)
  const pagoEm = Date.parse(resposta.json().pagoEm)
  const vencimento = Date.parse((await minhaAssinatura('renova')).proximoVencimento)
  assert.equal((vencimento - pagoEm) / DIA_MS, 30, 'período vencido não empilha datas passadas')
})

test('site suspenso por trial vencido reativa no mesmo endereço após a confirmação', async () => {
  // Publica agora (trial nasce), vence o trial, confirma o Pix: o site volta sozinho, sem tocar no conteúdo.
  const site = await meuSite('reativa')
  site.conteudo.profile.name = 'Site da conta reativa'
  const publicada = await app.inject({
    method: 'PUT', url: `/api/v1/me/sites/rascunho?endereco=${site.endereco}`, headers: auth(contas.reativa.token),
    payload: { revisaoEsperada: site.revisao, conteudo: site.conteudo, publicado: true },
  })
  assert.equal(publicada.statusCode, 200, publicada.body)
  const endereco = publicada.json().endereco
  deslocamentoMs = 92 * DIA_MS
  assert.equal((await visitar(endereco)).statusCode, 403, 'trial vencido suspende')
  const aberta = (await solicitar('reativa')).json().pagamento
  await informar('reativa', aberta.id)
  assert.equal((await confirmar(aberta.id, 'REF-REATIVA-1')).statusCode, 200)
  const visita = await visitar(endereco)
  assert.equal(visita.statusCode, 200, 'reativado no mesmo endereço')
  assert.equal(visita.json().endereco, endereco)
  assert.equal(visita.json().conteudo.profile.name, 'Site da conta reativa')
  assert.equal((await app.inject({ method: 'GET', url: `/p/${endereco}` })).statusCode, 200)
  const dona = await meuSite('reativa')
  assert.equal(dona.publicado, true, 'versão publicada preservada')
})


test('preparação do Asaas é privada e nunca ativa cobrança automática', async () => {
 const url='/api/v1/admin/comercial/modalidades-pagamento'
 const nomes=['ASAAS_AMBIENTE','ASAAS_API_KEY','ASAAS_WEBHOOK_TOKEN']
 const anterior=nomes.map(n=>process.env[n])
 try{
  for(const n of nomes)delete process.env[n]
  assert.equal((await app.inject({method:'GET',url})).statusCode,401)
  assert.equal((await app.inject({method:'GET',url,headers:auth(contas.cliente.token)})).statusCode,403)
  const ler=()=>app.inject({method:'GET',url,headers:auth(tokenAdmin)})
  const inicial=await ler()
  assert.equal(inicial.statusCode,200)
  assert.deepEqual(inicial.json(),{modalidadeAtiva:'manual',asaas:{ambiente:'nao_configurado',chaveConfigurada:false,webhookConfigurado:false,integrado:false}})
  process.env.ASAAS_AMBIENTE='sandbox'
  process.env.ASAAS_API_KEY='chave-ficticia-nao-expor'
  process.env.ASAAS_WEBHOOK_TOKEN='token-ficticio-nao-expor'
  const configurado=await ler()
  assert.equal(configurado.headers['cache-control'],'no-store')
  assert.deepEqual(configurado.json(),{modalidadeAtiva:'manual',asaas:{ambiente:'sandbox',chaveConfigurada:true,webhookConfigurado:true,integrado:false}})
  assert.ok(!configurado.body.includes('nao-expor'))
  assert.equal((await app.inject({method:'PUT',url,headers:auth(tokenAdmin),payload:{modalidadeAtiva:'asaas'}})).statusCode,404)
 }finally{nomes.forEach((n,i)=>{if(anterior[i]===undefined)delete process.env[n];else process.env[n]=anterior[i]})}
})
