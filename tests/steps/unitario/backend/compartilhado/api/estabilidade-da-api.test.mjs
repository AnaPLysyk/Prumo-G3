import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria, criarRepositorioPlataforma } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { ErroEnvioEmail } = await import('../../../../../../backend/plataforma/autenticacao/servico-email.ts')

// Repositório que simula o PostgreSQL fora do ar: toda consulta falha, e só a verificação de saúde responde.
// Os dados ficam guardados no repositório de verdade, então dá para provar que nada se perdeu nem duplicou.
class RepositorioInstavel extends RepositorioPlataformaEmMemoria {
  foraDoAr = false
  // Só a consulta de saúde falha (o banco "engasgou"), mas as sessões ainda respondem: permite abrir o diagnóstico.
  saudeComFalha = false
  async verificarSaude() {
    return this.foraDoAr || this.saudeComFalha ? { tipo: 'postgres', ok: false, latenciaMs: 3000, erro: 'O banco não respondeu em 3 segundos.' } : { tipo: 'memoria', ok: true, latenciaMs: 0 }
  }
}

const repositorio = new RepositorioInstavel()
// Cada chamada ao repositório falha enquanto o banco "está fora".
const protegido = new Proxy(repositorio, {
  get(alvo, propriedade, receptor) {
    const valor = Reflect.get(alvo, propriedade, receptor)
    if (typeof valor !== 'function' || propriedade === 'verificarSaude' || propriedade === 'fechar') return typeof valor === 'function' ? valor.bind(alvo) : valor
    return (...args) => {
      if (alvo.foraDoAr) return Promise.reject(new Error('connection terminated: postgres://usuario:SENHA-SECRETA@host/db'))
      return valor.apply(alvo, args)
    }
  },
})

let emailFora = false
const enviador = {
  estaConfigurado: () => true,
  enviar: async () => {
    if (emailFora) throw new ErroEnvioEmail('rejeitado', 503, 'indisponivel', 'Provedor indisponível')
    return {}
  },
}

let app
let tokenAdmin
let tokenComum
const auth = (token) => ({ authorization: `Bearer ${token}` })

before(async () => {
  app = await buildApp({ repositorioPlataforma: protegido, autenticacao: { enviadorEmail: enviador, gerarCodigo: () => '123456' } })
  await app.ready()
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: '203.0.113.50', payload: { nome: 'Conta comum', email: 'comum@teste.local', password: 'senha-segura-123' } })
  const verificada = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email: 'comum@teste.local', codigo: '123456' } })
  tokenComum = verificada.json().accessToken
  tokenAdmin = (await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })).json().accessToken
})

after(async () => app.close())

test('liveness responde mesmo com o banco fora; readiness separa o que está pronto do que não está', async () => {
  repositorio.foraDoAr = true
  try {
    assert.equal((await app.inject({ method: 'GET', url: '/api/v1/health' })).statusCode, 200, 'o processo está de pé')
    const pronta = await app.inject({ method: 'GET', url: '/api/v1/health/ready' })
    assert.equal(pronta.statusCode, 503)
    assert.equal(pronta.json().status, 'indisponivel')
    assert.ok(!/postgres|SENHA|conexao|connection/i.test(pronta.body), 'a resposta pública não vaza detalhes do banco')
  } finally {
    repositorio.foraDoAr = false
  }
  const recuperada = await app.inject({ method: 'GET', url: '/api/v1/health/ready' })
  assert.equal(recuperada.statusCode, 200)
  assert.equal(recuperada.json().status, 'pronta')
})

test('banco fora do ar: erro controlado sem vazar credencial, e nada se perde nem duplica na volta', async () => {
  const usuariosAntes = (await repositorio.listarUsuarios()).length
  repositorio.foraDoAr = true
  let falha
  try {
    falha = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'comum@teste.local', password: 'senha-segura-123' } })
  } finally {
    repositorio.foraDoAr = false
  }
  assert.equal(falha.statusCode, 500)
  assert.equal(falha.json().code, 'INTERNAL_ERROR')
  assert.ok(!/postgres|SENHA-SECRETA|connection terminated/i.test(falha.body), 'a mensagem de erro não expõe a string de conexão')
  assert.equal((await repositorio.listarUsuarios()).length, usuariosAntes, 'nenhuma conta apareceu ou sumiu')
  const volta = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'comum@teste.local', password: 'senha-segura-123' } })
  assert.equal(volta.statusCode, 200, 'com o banco de volta, o login funciona sem reiniciar a API')
})

test('Brevo fora do ar: o envio de código falha de forma controlada e o resto da plataforma continua', async () => {
  emailFora = true
  try {
    const cadastro = await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: '203.0.113.51', payload: { nome: 'Outra', email: 'outra@teste.local', password: 'senha-segura-123' } })
    assert.equal(cadastro.statusCode, 503)
    assert.equal(cadastro.json().code, 'EMAIL_INDISPONIVEL')
    assert.equal((await app.inject({ method: 'GET', url: '/api/v1/health/ready' })).statusCode, 200, 'a plataforma continua pronta')
    const comSenha = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'comum@teste.local', password: 'senha-segura-123' } })
    assert.equal(comSenha.statusCode, 200, 'quem já tem conta entra normalmente')
    assert.equal((await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(tokenComum) })).statusCode, 200, 'o editor segue funcionando')
  } finally {
    emailFora = false
  }
})

test('em produção a plataforma não sobe em memória quando o PostgreSQL não está configurado', () => {
  const guardado = { url: process.env.DATABASE_URL, render: process.env.RENDER, node: process.env.NODE_ENV }
  delete process.env.DATABASE_URL
  try {
    process.env.RENDER = 'true'
    assert.throws(() => criarRepositorioPlataforma(), /DATABASE_URL não configurada/)
    delete process.env.RENDER
    process.env.NODE_ENV = 'production'
    assert.throws(() => criarRepositorioPlataforma(), /DATABASE_URL não configurada/)
    delete process.env.NODE_ENV
    assert.ok(criarRepositorioPlataforma() instanceof RepositorioPlataformaEmMemoria, 'em desenvolvimento local a memória continua valendo')
  } finally {
    for (const [chave, valor] of [['DATABASE_URL', guardado.url], ['RENDER', guardado.render], ['NODE_ENV', guardado.node]]) {
      if (valor === undefined) delete process.env[chave]
      else process.env[chave] = valor
    }
  }
})

test('cada resposta traz um identificador de correlação; o enviado pelo cliente só vale se for simples', async () => {
  const gerado = await app.inject({ method: 'GET', url: '/api/v1/health' })
  assert.match(gerado.headers['x-request-id'], /^[\w.-]{1,64}$/)
  const aceito = await app.inject({ method: 'GET', url: '/api/v1/health', headers: { 'x-request-id': 'suporte-123' } })
  assert.equal(aceito.headers['x-request-id'], 'suporte-123')
  const recusado = await app.inject({ method: 'GET', url: '/api/v1/health', headers: { 'x-request-id': 'com espaço\nquebra' } })
  assert.notEqual(recusado.headers['x-request-id'], 'com espaço\nquebra')
})

test('diagnóstico de infraestrutura: só a administradora vê, com números reais e "não verificado" no resto', async () => {
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/admin/infraestrutura' })).statusCode, 401)
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/admin/infraestrutura', headers: auth(tokenComum) })).statusCode, 403)

  const normal = await app.inject({ method: 'GET', url: '/api/v1/admin/infraestrutura', headers: auth(tokenAdmin) })
  assert.equal(normal.statusCode, 200, normal.body)
  const infra = normal.json()
  assert.equal(infra.aplicacao.liveness, 'ok')
  assert.equal(infra.aplicacao.readiness, 'ok')
  assert.equal(infra.banco.estado, 'ok')
  assert.equal(infra.email.estado, 'nao_verificado')
  assert.match(infra.email.detalhe, /Provedor configurado/)
  assert.equal(infra.backups.estado, 'nao_verificado')
  assert.equal(infra.aplicacao.ultimoDeploy.estado, 'nao_verificado')
  assert.equal(infra.email.entregaReal.estado, 'nao_verificado')
  assert.ok(infra.configuracao.itens.some((item) => item.provedor === 'Render Web Service'))
  assert.ok(infra.requisicoes.total > 0 && infra.requisicoes.latenciaMediaMs !== null, 'latência vem de requisições reais')
  assert.ok(!/DATABASE_URL|postgres:\/\/|BREVO_API_KEY|JWT_SECRET/i.test(normal.body), 'nenhuma credencial na resposta')
  assert.ok(infra.incidentes.some((incidente) => incidente.tipo === 'banco_indisponivel'), 'a queda simulada do banco virou incidente')

  // Quando o banco engasga, o diagnóstico não finge saúde: banco e readiness aparecem como falha.
  repositorio.saudeComFalha = true
  try {
    const doente = (await app.inject({ method: 'GET', url: '/api/v1/admin/infraestrutura', headers: auth(tokenAdmin) })).json()
    assert.equal(doente.banco.estado, 'falha')
    assert.equal(doente.aplicacao.readiness, 'falha')
    assert.equal(doente.aplicacao.liveness, 'ok', 'o processo continua de pé')
  } finally {
    repositorio.saudeComFalha = false
  }
})

test('inventário da infraestrutura é editável só pela administradora e fica auditado', async () => {
  const url = '/api/v1/admin/infraestrutura/configuracao'
  const payload = { itens: [{ id: 'app', categoria: 'Aplicação', nome: 'Aplicação web', provedor: 'Render', descricao: 'Frontend e API do ambiente atual.' }], observacoes: 'Inventário de teste.' }
  assert.equal((await app.inject({ method: 'PUT', url, payload })).statusCode, 401)
  assert.equal((await app.inject({ method: 'PUT', url, headers: auth(tokenComum), payload })).statusCode, 403)
  assert.equal((await app.inject({ method: 'PUT', url, headers: auth(tokenAdmin), payload: { itens: [] } })).statusCode, 400)
  const salvo = await app.inject({ method: 'PUT', url, headers: auth(tokenAdmin), payload })
  assert.equal(salvo.statusCode, 200, salvo.body)
  assert.equal(salvo.json().itens[0].provedor, 'Render')
  const consulta = (await app.inject({ method: 'GET', url: '/api/v1/admin/infraestrutura', headers: auth(tokenAdmin) })).json()
  assert.equal(consulta.configuracao.observacoes, 'Inventário de teste.')
  const auditoria = await repositorio.listarAuditoriaComercial()
  assert.ok(auditoria.some((evento) => evento.acao === 'infraestrutura_alterada'))
})


test('índice técnico exige administradora, não contém código ou segredos e identifica arquivos reais', async () => {
  const url='/api/v1/admin/documentacao-codigo'
  assert.equal((await app.inject({method:'GET',url})).statusCode,401)
  assert.equal((await app.inject({method:'GET',url,headers:auth(tokenComum)})).statusCode,403)
  const resposta=await app.inject({method:'GET',url,headers:auth(tokenAdmin)})
  assert.equal(resposta.statusCode,200)
  assert.equal(resposta.headers['cache-control'],'no-store')
  const dados=resposta.json()
  assert.ok(Array.isArray(dados)&&dados.length>300)
  const editor=dados.find(a=>a.caminho==='frontend/plataforma/editor/EditorDeSite.tsx')
  assert.ok(editor.simbolos.some(s=>s.nome==='atualizarSite'&&s.linha>0&&s.fim>=s.linha))
  const authFile=dados.find(a=>a.caminho==='backend/plataforma/autenticacao/servico-autenticacao.ts')
  assert.ok(authFile.simbolos.some(s=>s.nome==='autenticar'&&s.pai==='AutenticacaoService'))
  assert.ok(dados.some(a=>a.tipo==='sql'&&a.tabelas.length>0))
  assert.ok(!dados.some(a=>a.caminho.startsWith('.env')||'fonte' in a||'conteudo' in a))
  assert.ok(!resposta.body.includes(process.env.ADMIN_PASSWORD))
  assert.ok(!resposta.body.includes(process.env.JWT_SECRET))
})


test('documentação dos testes exige administradora e liga requisito, cenário, código e resultado', async () => {
  const url='/api/v1/admin/documentacao-testes'
  assert.equal((await app.inject({method:'GET',url})).statusCode,401)
  assert.equal((await app.inject({method:'GET',url,headers:auth(tokenComum)})).statusCode,403)
  const resposta=await app.inject({method:'GET',url,headers:auth(tokenAdmin)})
  assert.equal(resposta.statusCode,200)
  assert.equal(resposta.headers['cache-control'],'no-store')
  const dados=resposta.json()
  assert.ok(dados.resumo.features>50&&dados.resumo.cenarios>400)
  assert.equal(dados.resumo.aprovados+dados.resumo.falhas+dados.resumo.pulados+dados.resumo.naoExecutados,dados.resumo.cenarios)
  const feature=dados.features.find(f=>f.id==='FEAT-PUB-03')
  assert.ok(feature.historia.quero&&feature.cenarios.some(c=>c.id==='CT-PUB-003'&&c.provas.length>0&&c.passos.length>0))
  const arquivo=dados.arquivos.find(a=>a.caminho==='tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs')
  assert.ok(arquivo.fonte.includes('node:test')&&arquivo.casos.length>5&&arquivo.relacionados.includes(feature.caminho))
  assert.ok(dados.rastreabilidade.some(r=>r.feature==='FEAT-PUB-03'&&r.cenario==='CT-PUB-003'&&r.codigo.length>0))
})
test('corpo vazio ou JSON malformado é erro do cliente (400 REQUISICAO_INVALIDA), não falha do servidor', async () => {
  for (const corpo of ['', '{x']) {
    const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { 'content-type': 'application/json' }, payload: corpo })
    assert.equal(resposta.statusCode, 400)
    assert.equal(resposta.json().code, 'REQUISICAO_INVALIDA')
  }
})

test('cadastro com nome só de espaços é recusado já no cadastro, não depois do código', async () => {
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { nome: '    ', email: 'so-espacos@teste.local', password: 'senha-segura-123' } })
  assert.equal(resposta.statusCode, 400)
  assert.equal(resposta.json().code, 'VALIDATION_ERROR')
})

test('erro de validação diz qual campo está errado e por quê, sem esconder o detalhe técnico', async () => {
  const curto = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { nome: 'A', email: 'curto@teste.local', password: 'senha-segura-123' } })
  assert.equal(curto.statusCode, 400)
  assert.match(curto.json().message, /campo "nome" precisa ter pelo menos 2 caracteres/)
  assert.equal(curto.json().details.validation[0].keyword, 'minLength')

  const faltando = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { nome: 'Maria' } })
  assert.match(faltando.json().message, /campo "(email|password)" é obrigatório/)
})
