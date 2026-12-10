import { expect, test } from '@playwright/test'

test('player real isolado: login opcional e busca bidirecional por etapa', async ({page,request}) => {
  test.setTimeout(120000)
  const url='/sites-gerados/demonstracoes/prumo-qa/index.html'
  const r=await request.get(url)
  expect(r.status()).toBe(200)
  const html=await r.text()
  const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1])
  const preloads=[...html.matchAll(/<link rel="preload" as="script" href="([^"]+)">/g)].map(m=>m[1])
  expect(scripts.length).toBeGreaterThan(40)
  expect(preloads).toEqual(scripts)

  const csp=r.headers()['content-security-policy']
  expect(csp).toContain("connect-src 'none'")
  expect(csp).toContain('sandbox allow-scripts allow-forms')
  const host='/__qa_player_host'
  await page.route('**'+host, route=>route.fulfill({status:200,contentType:'text/html',body:`<iframe style="width:1400px;height:820px" sandbox="allow-scripts allow-forms" src="${url}"></iframe><script>window.last=null;window.readyCount=0;addEventListener('message',e=>{if(e.source===document.querySelector('iframe').contentWindow&&e.origin==='null'&&e.data?.tipo==='estado'){if(e.data.estado?.pronto&&!window.last?.pronto)window.readyCount++;window.last=e.data.estado}})</script>`}))
  await page.setViewportSize({width:1440,height:900})
  await page.emulateMedia({reducedMotion:'reduce'})
  const requisicoes:string[]=[]
  page.on('request',r=>requisicoes.push(r.url()))
  await page.goto(host)
  const iframe=page.frameLocator('iframe')
  await page.waitForFunction(()=>Boolean((window as any).last?.pronto),null,{timeout:30000})
  await expect(iframe.locator('#entrada-login')).toHaveValue('')
  await expect(iframe.locator('#entrada-senha')).toHaveValue('')
  const readyBefore=await page.evaluate(()=>(window as any).readyCount)
  await iframe.locator('#entrada-enviar').click()
  await expect(iframe.locator('#entrada[open]')).toHaveCount(0,{timeout:20000})
  await expect(iframe.locator('#conteudo[data-tela-renderizada]')).toBeVisible()
  expect(await page.evaluate(()=>(window as any).readyCount)).toBe(readyBefore)
  const enviar=(tipo:string,extra:Record<string,unknown>={})=>page.evaluate(({tipo,extra})=>document.querySelector('iframe')!.contentWindow!.postMessage({prumoDemo:1,tipo,...extra},'*'),{tipo,extra})
  await enviar('ir-direto',{indice:3,livre:false,tocar:false})
  await page.waitForFunction(()=>{const e=(window as any).last;return e?.pronto&&e.indice===3&&e.buscando===null&&e.pausado},null,{timeout:30000})
  await enviar('ir-direto',{indice:1,livre:false,tocar:false})
  await page.waitForFunction(()=>{const e=(window as any).last;return e?.pronto&&e.indice===1&&e.buscando===null&&e.pausado},null,{timeout:30000})
  // A regressão de produção ocorria ao arrastar para a etapa 48.
  await enviar('ir-direto',{indice:47,livre:false,tocar:false})
  await page.waitForFunction(()=>{const e=(window as any).last;return e?.pronto&&e.indice===47&&e.buscando===null&&e.pausado},null,{timeout:40000})
  await enviar('ir-direto',{indice:19,livre:false,tocar:false})
  await page.waitForFunction(()=>{const e=(window as any).last;return e?.pronto&&e.indice===19&&e.buscando===null&&e.pausado},null,{timeout:30000})
  await enviar('modo-direto',{livre:true})
  await page.waitForFunction(()=>Boolean((window as any).last?.livre))
  // Nova janela, também aceita campos fictícios preenchidos.
  await page.goto('about:blank')
  await page.goto(host)
  await page.waitForFunction(()=>Boolean((window as any).last?.pronto),null,{timeout:30000})
  await iframe.locator('#entrada-login').fill('pessoa@example.test')
  await iframe.locator('#entrada-senha').fill('apenas-ficticia')
  await iframe.locator('#entrada-enviar').click()
  await expect(iframe.locator('#entrada[open]')).toHaveCount(0,{timeout:20000})
  const origem=new URL(page.url()).origin
  expect(requisicoes.filter(u=>u.startsWith('http')&&(!u.startsWith(origem+'/')||u.includes('/api/v1/')))).toEqual([])
})
