import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'mfa-admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-admin-apenas-teste'
process.env.JWT_SECRET = 'segredo-ficticio-mfa-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '200'
const { buildApp } = await import('../../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { codigoTotp, passoTotpValido, segredoMfaAdmin } = await import('../../../../../../backend/plataforma/autenticacao/mfa-admin.ts')
const repo = new RepositorioPlataformaEmMemoria()
const email = process.env.ADMIN_EMAIL, password = process.env.ADMIN_PASSWORD
const segredo = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' // vetor público RFC; exclusivo de teste
let app, admin, antigo
const chamar = (method,url,payload,headers) => app.inject({method,url,payload,headers})
const auth = token => ({authorization:'Bearer '+token})
const login = (headers) => chamar('POST','/api/v1/auth/login',{email,password},headers)
const codigo = passo => codigoTotp(segredoMfaAdmin(admin.id),passo)
const confirmar = (desafio,codigo,headers) => chamar('POST','/api/v1/auth/mfa/verify',{desafio,codigo},headers)
before(async()=>{
  delete process.env.AUTH_MFA_ADMIN_OBRIGATORIA
  app = await buildApp({repositorioPlataforma:repo, autenticacao:{
    gerarCodigo:()=> '123456', enviadorEmail:{estaConfigurado:()=>true,enviar:async()=>({})},
    googleOAuth:{estaConfigurado:()=>true, criarUrlAutorizacao:(state)=>'https://accounts.google.com/mock?state='+state,
      obterPerfilGoogle:async()=>({subject:'mfa-google-admin',nome:'Admin MFA',email})}
  }})
  await app.ready()
  admin=await repo.buscarUsuarioPorEmail(email)
  antigo=(await login()).json().accessToken
  await repo.vincularGoogle(admin.id,'mfa-google-admin',email)
  process.env.AUTH_MFA_ADMIN_SEGREDOS=JSON.stringify({[admin.id]:segredo})
  process.env.AUTH_MFA_ADMIN_OBRIGATORIA='true'
})
after(async()=>{delete process.env.AUTH_MFA_ADMIN_OBRIGATORIA;delete process.env.AUTH_MFA_ADMIN_SEGREDOS;await app?.close()})

test('TOTP corresponde ao vetor RFC 6238 e segredo duplicado não é aceito',()=>{
  assert.equal(codigoTotp(Buffer.from('12345678901234567890'),1),'287082')
  assert.equal(passoTotpValido(Buffer.from('12345678901234567890'),'287082',59000),1)
  const original=process.env.AUTH_MFA_ADMIN_SEGREDOS
  process.env.AUTH_MFA_ADMIN_SEGREDOS=JSON.stringify({[admin.id]:segredo,outro:segredo})
  assert.equal(segredoMfaAdmin(admin.id),undefined)
  process.env.AUTH_MFA_ADMIN_SEGREDOS=original
})

test('admin exige TOTP e sessões antigas sem segundo fator não autorizam API',async()=>{
  assert.equal((await chamar('GET','/api/v1/auth/me',undefined,auth(antigo))).statusCode,401)
  const r=await login({'x-prumo-session':'cookie'})
  assert.equal(r.statusCode,202,r.body)
  const {desafio,mfaPendente,accessToken}=r.json()
  assert.equal(mfaPendente,true)
  assert.equal(accessToken,undefined)
  assert.equal(r.headers['set-cookie'],undefined)
  assert.equal((await login()).statusCode,429)
  const passo=Math.floor(Date.now()/30000)
  const correto=codigo(passo)
  const errado=String((Number(correto)+1)%1000000).padStart(6,'0')
  assert.equal((await confirmar(desafio,errado)).statusCode,401)
  const resultados=await Promise.all([confirmar(desafio,correto),confirmar(desafio,correto)])
  assert.deepEqual(resultados.map(r=>r.statusCode).sort(),[200,401])
  const token=resultados.find(r=>r.statusCode===200).json().accessToken
  assert.equal((await chamar('GET','/api/v1/auth/me',undefined,auth(token))).statusCode,200)
  assert.equal((await chamar('GET','/api/v1/admin/documentacao-codigo',undefined,auth(token))).statusCode,200)
  // Mesmo TOTP não é reutilizável em outro desafio. A próxima janela é aceita.
  const novo=(await login()).json().desafio
  assert.equal((await confirmar(novo,correto)).statusCode,401)
  // Encerrar o desafio sem esperar relógio real, usando a regra atômica do repositório.
  const hash=await import('node:crypto').then(c=>c.createHash('sha256').update(novo).digest('hex'))
  assert.equal(await repo.verificarDesafioMfa(hash,passo+1),true)
})

test('login administrativo por e-mail e Google não contornam TOTP; conta comum continua normal',async()=>{
  assert.equal((await chamar('POST','/api/v1/auth/login/code',{email})).statusCode,202)
  const codigoEmail=await chamar('POST','/api/v1/auth/login/code/verify',{email,codigo:'123456'})
  assert.equal(codigoEmail.statusCode,202,codigoEmail.body)
  assert.equal(codigoEmail.json().accessToken,undefined)
  const {createHash}=await import('node:crypto')
  const hash=createHash('sha256').update(codigoEmail.json().desafio).digest('hex')
  assert.equal(await repo.verificarDesafioMfa(hash,Math.floor(Date.now()/30000)+2),true)
  const inicio=await chamar('POST','/api/v1/auth/google/start',{})
  const state=new URL(inicio.json().authorizationUrl).searchParams.get('state')
  const callback=await chamar('GET','/api/v1/auth/google/callback?code=ficticio&state='+state)
  const ticket=new URL(callback.headers.location).searchParams.get('google_ticket')
  assert.ok(ticket)
  const google=await chamar('POST','/api/v1/auth/google/session',{ticket})
  assert.equal(google.statusCode,202,google.body)
  assert.equal(google.json().accessToken,undefined)
  const comum='mfa-comum@teste.local'
  assert.equal((await chamar('POST','/api/v1/auth/register',{nome:'Conta Comum',email:comum,password:'senha-comum-123'})).statusCode,202)
  assert.equal((await chamar('POST','/api/v1/auth/register/verify',{email:comum,codigo:'123456'})).statusCode,200)
  const normal=await chamar('POST','/api/v1/auth/login',{email:comum,password:'senha-comum-123'})
  assert.equal(normal.statusCode,200)
  assert.ok(normal.json().accessToken)
})

test('limite de cinco tentativas, expiração e falha fechada sem configuração',async()=>{
  const hash='a'.repeat(64), id='usuario-mfa-teste'
  assert.equal(await repo.criarDesafioMfa(id,hash,new Date(Date.now()+60000).toISOString()),true)
  for(let i=0;i<5;i++)assert.equal(await repo.verificarDesafioMfa(hash,null),false)
  assert.equal(await repo.buscarDesafioMfa(hash),undefined)
  assert.equal(await repo.verificarDesafioMfa(hash,999999999),false)
  assert.equal(await repo.criarDesafioMfa(id,'b'.repeat(64),new Date(Date.now()+60000).toISOString()),false)
  await repo.criarDesafioMfa('expirado','c'.repeat(64),new Date(Date.now()-1000).toISOString())
  assert.equal(await repo.buscarDesafioMfa('c'.repeat(64)),undefined)
  const original=process.env.AUTH_MFA_ADMIN_SEGREDOS
  delete process.env.AUTH_MFA_ADMIN_SEGREDOS
  try { assert.equal((await login()).statusCode,503) } finally {process.env.AUTH_MFA_ADMIN_SEGREDOS=original}
})


test('recuperação exige desafio, é atômica e não aceita código reutilizado; rotação invalida sessão',async()=>{
  const {createHash}=await import('node:crypto')
  const hash=v=>createHash('sha256').update(v).digest('hex')
  // Valores sintéticos, apenas no teste.
  const codigo1='a1'.repeat(16), codigo2='b2'.repeat(16)
  const original=process.env.AUTH_MFA_ADMIN_SEGREDOS
  process.env.AUTH_MFA_ADMIN_RECUPERACAO_HASHES=JSON.stringify({[admin.id]:[hash(codigo1),hash(codigo2)]})
  const recuperar=(desafio,codigo)=>chamar('POST','/api/v1/auth/mfa/verify',{desafio,codigo,recuperacao:true})
  try{
    assert.equal((await recuperar('z'.repeat(43),codigo1)).statusCode,401)
    // Encerra o desafio de Google iniciado no cenário anterior sem alterar o relógio.
    const atual=(await repo.buscarUsuarioPorEmail(email))
    const mfa=repo.desafiosMfa.get(atual.id)
    if(mfa&&!mfa.consumido) assert.equal(await repo.verificarDesafioMfa(mfa.hash,Math.floor(Date.now()/30000)+10),true)
    const desafio=(await login()).json().desafio
    const r=await Promise.all([recuperar(desafio,codigo1),recuperar(desafio,codigo1)])
    assert.deepEqual(r.map(v=>v.statusCode).sort(),[200,401])
    const token=r.find(v=>v.statusCode===200).json().accessToken
    assert.equal((await chamar('GET','/api/v1/auth/me',undefined,auth(token))).statusCode,200)
    const novo=(await login()).json().desafio
    assert.equal((await recuperar(novo,codigo1)).statusCode,401)
    assert.equal((await recuperar(novo,codigo2)).statusCode,200)
    process.env.AUTH_MFA_ADMIN_SEGREDOS=JSON.stringify({[admin.id]:'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'})
    assert.equal((await chamar('GET','/api/v1/auth/me',undefined,auth(token))).statusCode,401)
    delete process.env.AUTH_MFA_ADMIN_SEGREDOS
    assert.equal((await chamar('GET','/api/v1/auth/me',undefined,auth(token))).statusCode,401)
  } finally {
    process.env.AUTH_MFA_ADMIN_SEGREDOS=original
    delete process.env.AUTH_MFA_ADMIN_RECUPERACAO_HASHES
  }
})
