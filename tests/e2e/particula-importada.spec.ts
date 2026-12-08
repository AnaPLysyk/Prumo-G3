import { deflateSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'

// Partícula personalizada (PRIORIDADE 3): a imagem que a pessoa importa vira a partícula do fundo.
// Aqui se prova o caminho inteiro — o arquivo entra, é reduzido, vira data:, o canvas desenha aquela
// imagem (não a forma metálica de sempre) e o documento salvo carrega a configuração.

const site = {
  versao: 1, nome: 'G3', tipo: 'institucional', segmento: 'empresa',
  paginas: [{ id: 'p1', titulo: 'Início', slug: '/', secoes: [
    { id: 's1', titulo: 'Abertura', visivel: true, componentes: [{ id: 'c1', tipo: 'titulo', titulo: 'Desenvolvemos software.', texto: '', link: '', midia: '', itens: [], preco: '' }] },
  ] }],
  aparencia: {
    tipoDeFundo: 'solido', corDeFundo: '#050a0b', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
    corDoTexto: '#e8f2f1', corDosTitulos: '#e8f2f1', corDeDestaque: '#005862', inicioDoDegrade: '#050a0b', fimDoDegrade: '#0a1d20',
    fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3,
    raioDaBorda: 16, movimento: 'suave',
  },
}

// PNG sólido de verdade (assinatura + IHDR + IDAT + IEND com CRC), na cor pedida.
function png(largura: number, altura: number, cor: [number, number, number]) {
  const tabela = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  const crc = (dados: Buffer) => { let c = 0xffffffff; for (const byte of dados) c = tabela[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const bloco = (tipo: string, dados: Buffer) => {
    const cabeca = Buffer.alloc(4); cabeca.writeUInt32BE(dados.length)
    const corpo = Buffer.concat([Buffer.from(tipo), dados]); const fim = Buffer.alloc(4); fim.writeUInt32BE(crc(corpo))
    return Buffer.concat([cabeca, corpo, fim])
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(largura, 0); ihdr.writeUInt32BE(altura, 4); ihdr[8] = 8; ihdr[9] = 2
  const linha = Buffer.concat([Buffer.from([0]), Buffer.concat(Array.from({ length: largura }, () => Buffer.from(cor)))])
  const pixels = Buffer.concat(Array.from({ length: altura }, () => linha))
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(pixels)), bloco('IEND', Buffer.alloc(0))])
}

const VERMELHO: [number, number, number] = [230, 30, 40]

async function abrirEditor(page: Page, captura?: { corpo?: any }, documento=site) {
  const portfolio = { endereco: 'g3-teste', publicado: false, emExemplos: false, revisao: 1, conteudo: { website: documento, profile: { name: '' } } }
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, async (rota) => {
    if (rota.request().method() === 'PUT' && captura) {
      const corpo = rota.request().postDataJSON()
      captura.corpo = corpo
      await rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...portfolio, revisao: 2, conteudo: corpo.conteudo }) })
      return
    }
    await rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(portfolio) })
  })
  await page.route(/\/api\/v1\/me\/sites$/,r=>r.request().method()==='GET'?r.fulfill({json:[]}):r.fallback())
 await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
}

// Abre Aparência e escolhe a forma "Imagem": é aí que aparece o campo de arquivo.
async function abrirCampoDeParticula(page: Page) {
  await page.getByRole('button', { name: /Aparência/ }).click()
  const formas = page.getByRole('group', { name: 'Forma das partículas' })
  await expect(formas).toBeVisible()
  await formas.getByRole('button', { name: 'Imagem' }).click()
  await expect(formas.getByRole('button', { name: 'Imagem' })).toHaveAttribute('aria-pressed', 'true')
  return page.getByLabel('Importar imagem de partícula')
}

// Quantos pixels do canvas têm a cor da partícula importada. O metal padrão é verde-água (#7fb9b6),
// então vermelho só aparece se foi a imagem que foi desenhada.
function contarCor(canvas: ReturnType<Page['locator']>, cor: [number, number, number]) {
  return canvas.evaluate((el: HTMLCanvasElement, alvo: [number, number, number]) => {
    const dados = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data
    let total = 0
    for (let i = 0; i < dados.length; i += 4) {
      if (dados[i + 3] === 0) continue
      if (Math.abs(dados[i] - alvo[0]) <= 14 && Math.abs(dados[i + 1] - alvo[1]) <= 14 && Math.abs(dados[i + 2] - alvo[2]) <= 14) total += 1
    }
    return total
  }, cor)
}

test('a imagem importada é a partícula: o canvas desenha a cor dela', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditor(page)
  await expect(page.locator('canvas.site-fragmentos')).toHaveCount(0)
  const campo = await abrirCampoDeParticula(page)
  await campo.setInputFiles({ name: 'particula.png', mimeType: 'image/png', buffer: png(120, 120, VERMELHO) })

  const amostra = page.locator('.particula-amostra')
  await expect(amostra).toBeVisible()
  await expect(amostra).toHaveAttribute('src', /^data:image\/png/)
  await expect(page.locator('.particula-propria .deslizante', { hasText: 'Rotação' })).toBeVisible()

  const canvas = page.locator('canvas.site-fragmentos')
  await expect(canvas).toHaveCount(1)
  await expect.poll(() => contarCor(canvas, VERMELHO), { timeout: 15_000 }).toBeGreaterThan(300)
  await page.screenshot({ path: 'test-results/evidencias/particula-importada.png' })
})

test('imagem grande é reduzida e mantém a proporção antes de entrar no site', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditor(page)
  const campo = await abrirCampoDeParticula(page)
  await campo.setInputFiles({ name: 'enorme.png', mimeType: 'image/png', buffer: png(1500, 500, VERMELHO) })
  const amostra = page.locator('.particula-amostra')
  await expect(amostra).toBeVisible()
  const medida = await amostra.evaluate(async (img: HTMLImageElement) => { await img.decode(); return { largura: img.naturalWidth, altura: img.naturalHeight, caracteres: img.getAttribute('src')!.length } })
  expect(medida.largura).toBeLessThanOrEqual(256)
  // 3:1 tem que continuar 3:1: a partícula não pode virar quadrado.
  expect(medida.largura / medida.altura).toBeGreaterThan(2.8)
  expect(medida.largura / medida.altura).toBeLessThan(3.2)
  expect(medida.caracteres).toBeLessThan(650_000)
})

test('svg com script é recusado e nada muda no site', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditor(page)
  const campo = await abrirCampoDeParticula(page)
  await campo.setInputFiles({ name: 'perigoso.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><circle cx="4" cy="4" r="3" fill="#fff"/></svg>') })
  await expect(page.locator('.site-editor__erro[role="alert"]')).toContainText(/código ou referência externa/)
  await expect(page.locator('.particula-amostra')).toHaveCount(0)

  // Um SVG só desenho passa pelo portão e é convertido em PNG: o site nunca guarda SVG.
  await campo.setInputFiles({ name: 'desenho.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2l4 9H8z" fill="rgb(230,30,40)"/></svg>') })
  await expect(page.locator('.particula-amostra')).toHaveAttribute('src', /^data:image\/png;base64,/)
  const medida = await page.locator('.particula-amostra').evaluate(async (img: HTMLImageElement) => { await img.decode(); return { largura: img.naturalWidth, altura: img.naturalHeight } })
  expect(medida.largura).toBeGreaterThan(0)
  expect(medida.altura).toBeGreaterThan(0)
  await expect.poll(() => contarCor(page.locator('canvas.site-fragmentos'), VERMELHO), { timeout: 15_000 }).toBeGreaterThan(300)
})

test('arquivo corrompido ou grande demais é recusado antes de entrar no site', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrirEditor(page)
  const campo = await abrirCampoDeParticula(page)

  await campo.setInputFiles({ name: 'quebrado.png', mimeType: 'image/png', buffer: Buffer.from('isto nao e um png') })
  await expect(page.locator('.site-editor__erro[role="alert"]')).toContainText(/não foi possível ler/i)
  await expect(page.locator('.particula-amostra')).toHaveCount(0)

  // 4 MB: o teto é checado antes de decodificar qualquer coisa.
  await campo.setInputFiles({ name: 'pesado.png', mimeType: 'image/png', buffer: Buffer.alloc(4_000_000, 7) })
  await expect(page.locator('.site-editor__erro[role="alert"]')).toContainText(/grande demais/i)
  await expect(page.locator('.particula-amostra')).toHaveCount(0)

  // Formato que não é imagem não entra.
  await campo.setInputFiles({ name: 'site.html', mimeType: 'text/html', buffer: Buffer.from('<h1>oi</h1>') })
  await expect(page.locator('.site-editor__erro[role="alert"]')).toContainText(/PNG, WebP, JPEG ou SVG/i)
  await expect(page.locator('.particula-amostra')).toHaveCount(0)
})

test('a partícula vai no documento quando a pessoa salva o rascunho', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const capturado: { corpo?: any } = {}
  await abrirEditor(page, capturado)
  const campo = await abrirCampoDeParticula(page)
  await campo.setInputFiles({ name: 'particula.png', mimeType: 'image/png', buffer: png(100, 100, VERMELHO) })
  await expect(page.locator('.particula-amostra')).toBeVisible()
  const rotacao = page.locator('.particula-propria .deslizante', { hasText: 'Rotação' }).locator('input[type=range]')
  await rotacao.fill('80')
  await expect(page.locator('.particula-propria output')).toContainText('80%')

  await page.getByLabel('Salvar rascunho').click()
  await expect.poll(() => capturado.corpo, { timeout: 15_000 }).toBeTruthy()
  const fragmentos = capturado.corpo.conteudo.website.aparencia.fragmentos
  expect(fragmentos.forma).toBe('imagem')
  expect(fragmentos.imagem).toMatch(/^data:image\/png/)
  expect(fragmentos.rotacao).toBe(80)
  expect(fragmentos.ativo).toBe(true)
})

// Celular: o painel continua cabendo na tela e a partícula aparece na prévia.
test('no celular a partícula importada também desenha', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await abrirEditor(page)
  const campo = await abrirCampoDeParticula(page)
  await campo.setInputFiles({ name: 'particula.png', mimeType: 'image/png', buffer: png(120, 120, VERMELHO) })
  await expect(page.locator('.particula-amostra')).toBeVisible()
  const canvas = page.locator('canvas.site-fragmentos')
  await expect(canvas).toHaveCount(1)
  await expect.poll(() => contarCor(canvas, VERMELHO), { timeout: 15_000 }).toBeGreaterThan(60)
  await page.screenshot({ path: 'test-results/evidencias/particula-celular.png' })
})

test('catálogo ampliado filtra formas, mistura categorias e guarda a configuração',async({page})=>{
 await page.setViewportSize({width:1440,height:900})
 await page.emulateMedia({reducedMotion:'reduce'})
 const captura:{corpo?:any}={}
 await abrirEditor(page,captura)
 await page.getByRole('button',{name:/Aparência/}).click()
 const formas=page.getByRole('group',{name:'Forma das partículas'})
 await expect(formas.getByRole('button')).toHaveCount(46)
 await page.getByLabel('Categoria de partículas').selectOption('Natureza')
 await page.getByLabel('Buscar partículas').fill('folha')
 await expect(formas.getByRole('button')).toHaveCount(1)
 await formas.getByRole('button',{name:'Folha',exact:true}).click()
 await page.getByLabel('Misturar formas (até 12)').check()
 await page.getByLabel('Buscar partículas').fill('')
 await page.getByLabel('Categoria de partículas').selectOption('Alimentos')
 await formas.getByRole('button',{name:'Pizza',exact:true}).click()
 await page.getByLabel('Categoria de partículas').selectOption('Geometria')
 await formas.getByRole('button',{name:'Triângulo',exact:true}).click()
 await expect(page.locator('canvas.site-fragmentos').first()).toBeVisible()
 await page.getByRole('button',{name:'Salvar rascunho'}).click()
 await expect.poll(()=>captura.corpo?.conteudo.website.aparencia.fragmentos.formas).toEqual(['folha','pizza','triangulo'])
})
test('imagem incorporada ao projeto pode virar pequenos recortes decorativos',async({page})=>{
 await page.setViewportSize({width:1440,height:900})
 await page.emulateMedia({reducedMotion:'reduce'})
 const captura:{corpo?:any}={}
 const imagem='data:image/png;base64,'+png(120,80,VERMELHO).toString('base64')
 const documento=structuredClone(site)
 documento.paginas[0].secoes[0].componentes.push({id:'foto',tipo:'imagem',titulo:'Foto própria',texto:'',link:'',midia:imagem,itens:[],preco:''})
 await abrirEditor(page,captura,documento)
 await abrirCampoDeParticula(page)
 await page.getByRole('button',{name:'Usar imagem: Foto própria',exact:true}).click()
 await expect(page.getByAltText('Partícula em uso')).toBeVisible()
 await page.getByLabel('Fragmentar imagem em pequenos recortes').check()
 const canvas=page.locator('canvas.site-fragmentos').first()
 await expect.poll(()=>contarCor(canvas,VERMELHO)).toBeGreaterThan(10)
 await page.getByRole('button',{name:'Salvar rascunho'}).click()
 await expect.poll(()=>captura.corpo?.conteudo.website.aparencia.fragmentos.recorteImagem).toBe(true)
 expect(captura.corpo.conteudo.website.aparencia.fragmentos.forma).toBe('imagem')
})

test('enquadramento da foto preserva o arquivo e aparece também na prévia pública',async({page})=>{
 await page.setViewportSize({width:1440,height:900})
 await page.emulateMedia({reducedMotion:'reduce'})
 const captura:{corpo?:any}={}
 const imagem='data:image/png;base64,'+png(120,80,VERMELHO).toString('base64')
 const documento=structuredClone(site)
 documento.paginas[0].secoes[0].componentes.push({id:'foto-recorte',tipo:'imagem',titulo:'Foto de teste',texto:'',link:'',midia:imagem,itens:[],preco:''})
 await abrirEditor(page,captura,documento)
 const canvas=page.locator('.site-editor__moldura')
 const foto=canvas.locator('[data-cid="foto-recorte"]')
 await foto.click()
 await page.getByRole('button',{name:/Aparência/}).first().click()
 const ajuste=page.getByLabel('Encaixe da imagem',{exact:true})
 if(!await ajuste.isVisible()){
  const grupo=page.locator('details').filter({has:ajuste}).last()
  if(await grupo.count())await grupo.evaluate((el:HTMLDetailsElement)=>el.open=true)
 }
 await ajuste.selectOption('cover')
 await page.getByRole('button',{name:'Girar 90°',exact:true}).click()
 const zoom=page.getByRole('slider',{name:/Zoom da imagem/})
 await zoom.fill('160')
 const foco=page.getByRole('slider',{name:/Foco horizontal da imagem/})
 await foco.fill('25')
 await expect(foto).toHaveClass(/site-enquadramento/)
 const img=foto.locator('img')
 await expect(img).toHaveAttribute('src',imagem)
 await expect.poll(()=>img.evaluate(el=>getComputedStyle(el).objectPosition)).toBe('25% 50%')
 await expect.poll(()=>foto.evaluate(el=>el.style.getPropertyValue('--foto-rotacao'))).toBe('90deg')
 await page.getByRole('button',{name:'Salvar rascunho'}).click()
 await expect.poll(()=>captura.corpo?.conteudo.website.paginas[0].secoes[0].componentes.find(c=>c.id==='foto-recorte')?.estilo?.zoomImagem).toBe(160)
 expect(captura.corpo.conteudo.website.paginas[0].secoes[0].componentes.find(c=>c.id==='foto-recorte').midia).toBe(imagem)
 await page.getByRole('button',{name:'Ver prévia da publicação'}).click()
 await expect(canvas.locator('.site-componente--imagem.site-enquadramento img')).toHaveCSS('object-position','25% 50%')
 await expect(canvas.locator('.site-componente--imagem figcaption')).toHaveCSS('transform','none')
})
