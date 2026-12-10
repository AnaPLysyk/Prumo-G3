import {chromium,test,expect} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {criarSite} from '../../../../../../../frontend/sites-gerados/documento-do-site/modelo-site'
// GLB original e autocontido com animação Walk; sem CDN nem credenciais.
function modelo(){
 const bin=Buffer.alloc(68);[-.3,0,0,.3,0,0,0,1.8,0,0,1,0,0,0,0,.1,0].forEach((v,i)=>bin.writeFloatLE(v,i*4))
 const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:'LookQA'}],meshes:[{primitives:[{attributes:{POSITION:0},material:0}]}],materials:[{pbrMetallicRoughness:{baseColorFactor:[.7,.1,.1,1]},doubleSided:true}],buffers:[{byteLength:68}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:8},{buffer:0,byteOffset:44,byteLength:24}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-.3,0,0],max:[.3,1.8,0]},{bufferView:1,componentType:5126,count:2,type:'SCALAR',min:[0],max:[1]},{bufferView:2,componentType:5126,count:2,type:'VEC3'}],animations:[{name:'Walk',samplers:[{input:1,output:2}],channels:[{sampler:0,target:{node:0,path:'translation'}}]}]}
 const j=Buffer.from(JSON.stringify(doc)),n=Math.ceil(j.length/4)*4,b=Buffer.alloc(28+n+bin.length,32)
 b.writeUInt32LE(0x46546c67,0);b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);b.writeUInt32LE(n,12);b.writeUInt32LE(0x4e4f534a,16);j.copy(b,20);b.writeUInt32LE(bin.length,20+n);b.writeUInt32LE(0x004e4942,24+n);bin.copy(b,28+n);return b
}
test('passarela nativa: editor, GLB animado, publicação, movimento, mobile e telemetria',async({request,baseURL})=>{
 test.setTimeout(150000)
 test.skip(!baseURL||!['localhost','127.0.0.1'].includes(new URL(baseURL).hostname),'conta descartável local')
 const email='passarela-'+randomUUID()+'@teste.local'
 expect((await request.post('/api/v1/auth/register',{data:{nome:'Passarela QA',email,password:'senha-segura-123'}})).status()).toBe(202)
 const ver=await request.post('/api/v1/auth/register/verify',{data:{email,codigo:'123456'}});expect(ver.status()).toBe(200)
 const token=(await ver.json()).accessToken,headers={Authorization:'Bearer '+token}
 const atual=await (await request.get('/api/v1/me/sites/rascunho',{headers})).json(),endereco=atual.endereco
 const website=criarSite('branco','','Passarela QA')
 const url='/api/v1/me/sites/rascunho?endereco='+endereco
 const inicial=await request.put(url,{headers,data:{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website},publicado:false}});expect(inicial.status(),await inicial.text()).toBe(200)
 const navegador=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 try{
  const page=await navegador.newPage({baseURL,viewport:{width:1440,height:900}})
  await page.route('**/qa-modelo.glb',r=>r.fulfill({status:200,contentType:'model/gltf-binary',body:modelo()}))
  await page.goto('/');await page.evaluate(({token,endereco})=>{sessionStorage.setItem('portfolio_access_token',token);sessionStorage.setItem('prumo_site_atual',endereco)},{token,endereco});await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({timeout:25000})
  await page.getByRole('searchbox',{name:'Buscar ou criar no editor'}).fill('cena 3d')
  await page.getByRole('button',{name:'Inserir Cena 3D',exact:true}).click()
  await page.getByRole('button',{name:/Aparência/}).first().click()
  const estudio=page.getByRole('region',{name:'Estúdio 3D'})
  await estudio.getByLabel('Tipo de cena 3D').selectOption('passarela')
  await estudio.getByLabel('Feminino modelo GLB').fill('/qa-modelo.glb')
  await estudio.getByLabel('Feminino modelo GLB').press('Enter')
  const cena=page.locator('.site-editor__moldura .site-passarela')
  await expect(cena).toHaveAttribute('data-motor-3d','3d',{timeout:25000})
  await expect(cena).toHaveAttribute('data-modelos-carregados','1',{timeout:25000})
  await expect(cena).toHaveAttribute('data-modelos-animados','1')
  await estudio.getByRole('button',{name:'Usar acervo de moda 3D'}).click()
  await expect(cena).toHaveAttribute('data-modelos-carregados','2',{timeout:30000})
  await expect(cena).toHaveAttribute('data-modelos-animados','2')
  await page.getByRole('button',{name:'Salvar rascunho'}).click()
  await expect.poll(async()=>{const a=await (await request.get(url,{headers})).json();return a.conteudo.website.paginas[0].secoes.flatMap(s=>s.componentes).find(c=>c.tipo==='cena-3d')?.cena3d?.passarela?.modelos?.[0]}).toBe('/compartilhado/recursos-3d/vestido-editorial.glb')
  await page.getByRole('button',{name:'Publicar',exact:true}).click()
  await expect.poll(async()=> (await request.get('/api/v1/sites/'+endereco)).status()).toBe(200)
  // O editor já foi validado: liberar sua cena WebGL antes de abrir a publicação.
  await page.close()
  const publico=await navegador.newPage({baseURL,viewport:{width:1366,height:900}})
  await publico.route('**/qa-modelo.glb',r=>r.fulfill({status:200,contentType:'model/gltf-binary',body:modelo()}))
  await publico.goto('/p/'+endereco)
  const p=publico.frameLocator('iframe.prototype-frame').locator('.site-passarela')
  await expect(p).toHaveAttribute('data-modelos-animados','2',{timeout:30000})
  await p.scrollIntoViewIfNeeded()
  const antes=await p.locator('canvas').screenshot();await publico.waitForTimeout(800);const depois=await p.locator('canvas').screenshot();expect(antes.equals(depois)).toBe(false)
  await p.getByRole('button',{name:'Pausar desfile'}).click();await expect(p.getByRole('button',{name:'Retomar desfile'})).toBeVisible()
  await expect.poll(async()=>{const r=await request.get('/api/v1/me/desempenho?endereco='+endereco,{headers});return (await r.json()).medicoes.some(m=>m.acao==='cena_interacao')}).toBe(true)
  await publico.setViewportSize({width:390,height:844});await expect(p).toBeVisible();expect(await publico.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391)
  await publico.emulateMedia({reducedMotion:'reduce'});await publico.reload();await expect(p).toHaveAttribute('data-motor-3d','3d',{timeout:25000});await expect(p.getByRole('button',{name:/desfile/})).toHaveCount(0)
  await expect(p).toHaveAttribute('data-modelos-carregados','2',{timeout:30000})
  await expect(p.locator('canvas')).toBeVisible()
  // SwiftShader no CI pode demorar na composição da imagem, mesmo com a cena pronta.
  await publico.screenshot({path:'test-results/evidencias/passarela-mobile.png',timeout:30000})
 }finally{await navegador.close()}
})
