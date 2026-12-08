import { expect, test } from '@playwright/test'

test('transporte HTTP optativo protege a sessão do JavaScript do navegador', async ({ page, context }) => {
  test.skip(Boolean(process.env.BASE_URL), 'Apenas ambiente local descartável')
  await page.goto('/')
  const resultado = await page.evaluate(async () => {
    const email = 'http-qa.' + Date.now() + '@teste.local'
    const post = (path: string, data: unknown, extra = {}) => fetch('/api/v1/auth/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(data)
    })
    const cadastro = await post('register', { nome: 'QA HTTP', email, password: 'senha-segura-123' })
    const resposta = await post('register/verify', { email, codigo: '123456' }, { 'x-prumo-session': 'cookie' })
    const sessao = await resposta.json()
    const headers = { 'x-prumo-session': 'cookie', 'x-prumo-session-id': sessao.sessionId }
    const conta = await fetch('/api/v1/auth/me', { headers })
    const semModo = await fetch('/api/v1/auth/me')
    const site = await fetch('/api/v1/me/sites/rascunho', { headers })
    return {
      cadastro: cadastro.status, login: resposta.status, modo: sessao.tokenType,
      tokenNoJson: Object.hasOwn(sessao, 'accessToken'), sessaoId: sessao.sessionId,
      conta: conta.status, emailCorreto: (await conta.json()).email === email,
      semModo: semModo.status, site: site.status, cookieVisivel: document.cookie.includes('prumo_sessao')
    }
  })
  expect(resultado).toMatchObject({ cadastro:202, login:200, modo:'Cookie', tokenNoJson:false, conta:200, emailCorreto:true, semModo:401, site:200, cookieVisivel:false })
  const cookie = (await context.cookies()).find(c => c.name === 'prumo_sessao_dev' || c.name === '__Host-prumo_sessao')
  expect(cookie).toMatchObject({ httpOnly:true, sameSite:'Strict', path:'/' })
  const nova = await context.newPage()
  await nova.goto('/')
  const depois = await nova.evaluate(async (id) => {
    const headers = { 'x-prumo-session': 'cookie', 'x-prumo-session-id': id }
    const antes = await fetch('/api/v1/auth/me', { headers })
    const logout = await fetch('/api/v1/auth/logout', { method: 'POST', headers })
    const conta = await fetch('/api/v1/auth/me', { headers })
    return [antes.status, logout.status, conta.status]
  }, resultado.sessaoId)
  expect(depois).toEqual([200,204,401])
  expect((await context.cookies()).some(c => c.name === cookie?.name)).toBeFalsy()
})


test('piloto HTTP entra pela interface, abre editor e assistente e encerra outras abas', async ({page,request,context})=>{
  test.skip(Boolean(process.env.BASE_URL)||process.env.VITE_PRUMO_SESSAO_HTTP!=='true','Exige build local piloto HTTP')
  test.setTimeout(90000)
  const email='piloto-http.'+Date.now()+'@teste.local',password='senha-segura-123'
  expect((await request.post('/api/v1/auth/register',{data:{nome:'QA Piloto',email,password}})).status()).toBe(202)
  expect((await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}})).status()).toBe(200)
  await page.goto('/')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(password)
  await page.getByRole('button',{name:'Entrar',exact:true}).click()
  await expect(page.locator('.site-editor')).toBeVisible({timeout:20000})
  const estado=await page.evaluate(()=>({
    jwt:sessionStorage.getItem('portfolio_access_token'),
    ref:sessionStorage.getItem('portfolio_session_ref'),
    persistida:JSON.parse(localStorage.getItem('prumo_sessao')||'{}'),
    cookieVisivel:document.cookie.includes('prumo_sessao')
  }))
  expect(estado.jwt).toBeNull()
  expect(estado.ref).toMatch(/^http:/)
  expect(estado.persistida.token).toBeUndefined()
  expect(estado.persistida.referencia).toBe(estado.ref)
  expect(estado.cookieVisivel).toBe(false)
  const carregarAssistente=page.waitForResponse(r=>r.url().includes('/api/v1/me/assistant')&&r.request().method()==='GET'&&r.status()===200,{timeout:30000})
  await page.getByRole('button',{name:'Assistente',exact:true}).click()
  const resposta=await carregarAssistente
  expect(resposta.request().headers()['x-prumo-session']).toBe('cookie')
  expect(resposta.request().headers()['authorization']).toBeUndefined()
  const segunda=await context.newPage()
  await segunda.goto('/')
  await expect(segunda.locator('.site-editor')).toBeVisible({timeout:20000})
  await segunda.getByRole('button',{name:'Minha conta'}).click()
  await segunda.getByRole('button',{name:'Sair'}).click()
  await expect(segunda.getByRole('button',{name:'Entrar',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'Entrar',exact:true})).toBeVisible({timeout:5000})
  // A interface volta ao login na hora e a revogação no servidor (que apaga o cookie HttpOnly) termina em segundo plano:
  // a condição final é a mesma, só espera a resposta do logout em vez de lê-la antes de ela chegar.
  await expect.poll(async()=>(await context.cookies()).some(c=>c.name==='prumo_sessao_dev'||c.name==='__Host-prumo_sessao'),{timeout:10000}).toBe(false)
})


test('piloto HTTP entra por código de e-mail pela interface', async ({page,request})=>{
  test.skip(Boolean(process.env.BASE_URL)||process.env.VITE_PRUMO_SESSAO_HTTP!=='true','Exige build local piloto HTTP')
  const email='codigo-http.'+Date.now()+'@teste.local'
  expect((await request.post('/api/v1/auth/register',{data:{nome:'QA Código',email,password:'senha-segura-123'}})).status()).toBe(202)
  expect((await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}})).status()).toBe(200)
  await page.goto('/')
  await page.getByLabel('E-mail').fill(email)
  await page.getByRole('button',{name:'Entrar com código por e-mail'}).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button',{name:'Confirmar e entrar'}).click()
  await expect(page.locator('.site-editor')).toBeVisible({timeout:20000})
  expect(await page.evaluate(()=>sessionStorage.getItem('portfolio_access_token'))).toBeNull()
  expect(await page.evaluate(()=>sessionStorage.getItem('portfolio_session_ref'))).toMatch(/^http:/)
})

test('carga autenticada local mantém isolamento e revogação de duas contas',async({request})=>{
  test.skip(Boolean(process.env.BASE_URL),'Apenas ambiente local descartável')
  test.setTimeout(90000)
  async function criar(n:number){
    const email='carga-http.'+n+'.'+Date.now()+'@teste.local'
    expect((await request.post('/api/v1/auth/register',{data:{nome:'QA Carga '+n,email,password:'senha-segura-123'}})).status()).toBe(202)
    const sessao=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'},headers:{'x-prumo-session':'cookie'}})
    expect(sessao.status()).toBe(200)
    const dados=await sessao.json()
    return {email,headers:{'x-prumo-session':'cookie','x-prumo-session-id':dados.sessionId,cookie:sessao.headers()['set-cookie'].split(';')[0]}}
  }
  // Contextos HTTP independentes evitam compartilhar o cookie de duas contas.
  const {request:apiRequest}=await import('@playwright/test')
  const contextos=await Promise.all([apiRequest.newContext(),apiRequest.newContext()])
  try{
    const contas=await Promise.all([criar(1),criar(2)])
    const base=(await request.get('/api/v1/health')).url()
    const url=(p:string)=>new URL(p,base).href
    for(const concorrencia of [10,30,50]){
      const tempos:number[]=[]
      for(let rodada=0;rodada<3;rodada++){
        await Promise.all(Array.from({length:concorrencia},async(_,i)=>{
          const idx=i%2,c=contas[idx],inicio=performance.now()
          const r=await contextos[idx].get(url('/api/v1/auth/me'),{headers:c.headers})
          expect(r.status()).toBe(200)
          expect((await r.json()).email).toBe(c.email)
          expect(r.headers()['cache-control']).toBe('no-store')
          tempos.push(performance.now()-inicio)
        }))
      }
      tempos.sort((a,b)=>a-b)
      console.log('CARGA_HTTP_LOCAL',JSON.stringify({concorrencia,amostras:tempos.length,p95:Math.round(tempos[Math.ceil(tempos.length*.95)-1]),max:Math.round(tempos.at(-1)??0),erros:0}))
    }
    expect((await contextos[0].post(url('/api/v1/auth/logout'),{headers:contas[0].headers})).status()).toBe(204)
    expect((await contextos[0].get(url('/api/v1/auth/me'),{headers:contas[0].headers})).status()).toBe(401)
    expect((await contextos[1].get(url('/api/v1/auth/me'),{headers:contas[1].headers})).status()).toBe(200)
  }finally{await Promise.all(contextos.map(c=>c.dispose()))}
})
