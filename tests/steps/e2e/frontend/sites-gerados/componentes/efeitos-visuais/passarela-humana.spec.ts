import {test,expect} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {criarSite} from '../../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'

// Homologacao opcional com video licenciado fornecido localmente; nenhuma midia de terceiro no repositorio.
test('video humano real: recorte local, IA e publicacao',async({request,page,context,baseURL})=>{
 test.setTimeout(180000)
 const arquivo=process.env.PRUMO_QA_VIDEO_REAL
 test.skip(!arquivo||!baseURL||!['localhost','127.0.0.1'].includes(new URL(baseURL).hostname),'fornecer arquivo local licenciado em PRUMO_QA_VIDEO_REAL')
 const email='humano-'+randomUUID()+'@teste.local'
 expect((await request.post('/api/v1/auth/register',{data:{nome:'Video Humano QA',email,password:'senha-segura-123'}})).status()).toBe(202)
 const ver=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}});expect(ver.status()).toBe(200)
 const token=(await ver.json()).accessToken,headers={Authorization:'Bearer '+token}
 const atual=await (await request.get('/api/v1/me/sites/rascunho',{headers})).json(),endereco=atual.endereco
 const url='/api/v1/me/sites/rascunho?endereco='+endereco
 const inicial=await request.put(url,{headers,data:{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website:criarSite('branco','','Video Humano QA')},publicado:false}})
 expect(inicial.status(),await inicial.text()).toBe(200)
 await page.goto('/')
 await page.evaluate(({token,endereco})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('prumo_site_atual',endereco)},{token,endereco})
 await page.reload()
 await expect(page.locator('.site-editor')).toBeVisible({timeout:25000})
 await page.getByRole('searchbox',{name:'Buscar ou criar no editor'}).fill('cena 3d')
 await page.getByRole('button',{name:'Inserir Cena 3D',exact:true}).click()
 await page.getByRole('button',{name:/Aparência/}).first().click()
 await page.getByLabel('Tipo de cena 3D').selectOption('passarela')
 await page.getByLabel('Fonte visual da passarela').selectOption('video')
 await page.locator('.video-importar input[type=file]').setInputFiles(arquivo!)
 await expect(page.getByRole('button',{name:'Compactar e usar trecho'})).toBeEnabled({timeout:15000})
 await page.getByLabel('Fim do trecho importado').fill('3')
 await page.getByRole('button',{name:'Compactar e usar trecho'}).click()
 await expect(page.getByRole('button',{name:'Compactar e usar trecho'})).toHaveCount(0,{timeout:25000})
 await expect(page.getByRole('button',{name:'Usar trecho inteiro'})).toBeEnabled({timeout:15000})
 await page.getByRole('button',{name:'Usar trecho inteiro'}).click()
 await page.getByLabel('Remover fundo do video').selectOption('ia')
 const cena=page.locator('.site-editor__moldura [data-motor-video=true]')
 await cena.scrollIntoViewIfNeeded()
 await expect(cena).toHaveAttribute('data-segmentacao-ia','pronta',{timeout:45000})
 const medir=(loc:typeof cena)=>loc.locator('canvas').evaluate((c:HTMLCanvasElement)=>{
  const d=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data
  let opacos=0,transparentes=0
  for(let i=3;i<d.length;i+=4){if(d[i]>200)opacos++;if(d[i]<30)transparentes++}
  return {opacos:opacos/(d.length/4),transparentes:transparentes/(d.length/4)}
 })
 await expect.poll(async()=>{const m=await medir(cena);return m.opacos>.015&&m.transparentes>.15},{timeout:15000}).toBe(true)
 const mascara=await medir(cena);console.log('MASCARA_HUMANA',JSON.stringify(mascara))
 await cena.screenshot({path:'test-results/evidencias/passarela-humana-editor.png',timeout:30000})
 await page.getByRole('button',{name:'Salvar rascunho'}).click()
 await expect.poll(async()=>{const r=await(await request.get(url,{headers})).json();return r.conteudo.website.paginas[0].secoes.flatMap(s=>s.componentes).find(c=>c.tipo==='cena-3d')?.cena3d?.passarela?.video?.recorte}).toBe('ia')
 await page.getByRole('button',{name:'Publicar',exact:true}).click()
 await expect.poll(async()=> (await request.get('/api/v1/sites/'+endereco)).status()).toBe(200)
 const publico=await context.newPage();await publico.setViewportSize({width:390,height:844});await publico.goto('/p/'+endereco)
 const p=publico.frameLocator('iframe.prototype-frame').locator('[data-motor-video=true]')
 await p.scrollIntoViewIfNeeded();await expect(p).toHaveAttribute('data-segmentacao-ia','pronta',{timeout:45000})
 await expect.poll(async()=>{const m=await medir(p);return m.opacos>.015&&m.transparentes>.15},{timeout:15000}).toBe(true)
 await p.screenshot({path:'test-results/evidencias/passarela-humana-mobile.png',timeout:30000})
 await publico.close()
})
