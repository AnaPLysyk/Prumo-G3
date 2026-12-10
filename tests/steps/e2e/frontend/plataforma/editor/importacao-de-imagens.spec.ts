import { deflateSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'

// Importação de imagens no editor: cada uso reduz a imagem ao tamanho que precisa (ícone, logotipo...), e uma imagem
// ruim no meio de um lote da galeria não derruba as boas. Evidências em test-results/importacao-de-imagens/.

test.use({ viewport: { width: 1440, height: 900 } })
test.setTimeout(90_000)

// PNG sólido de verdade (largura x altura), sem biblioteca: assinatura, IHDR, IDAT (zlib) e IEND com CRC.
function pngSolido(largura: number, altura: number) {
  const tabela = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  const crc = (dados: Buffer) => { let c = 0xffffffff; for (const byte of dados) c = tabela[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const bloco = (tipo: string, dados: Buffer) => {
    const cabeca = Buffer.alloc(4); cabeca.writeUInt32BE(dados.length)
    const corpo = Buffer.concat([Buffer.from(tipo), dados]); const fim = Buffer.alloc(4); fim.writeUInt32BE(crc(corpo))
    return Buffer.concat([cabeca, corpo, fim])
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(largura, 0); ihdr.writeUInt32BE(altura, 4); ihdr[8] = 8; ihdr[9] = 2
  const linha = Buffer.concat([Buffer.from([0]), Buffer.alloc(largura * 3, 120)])
  const pixels = Buffer.concat(Array.from({ length: altura }, () => linha))
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(pixels)), bloco('IEND', Buffer.alloc(0))])
}

async function abrirEditor(page: Page) {
  await page.goto('/')
  const email = `imagens.${Date.now()}@teste.local`
  // POST para escrever, GET para reler: a sessão só é enviada depois que existe no sessionStorage.
  const chamar = (caminho: string, corpo: unknown, metodo = 'POST') => page.evaluate(async ({ caminho, corpo, metodo }) => {
    const token = sessionStorage.getItem('portfolio_access_token')
    const resposta = await fetch(`/api/v1${caminho}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    return resposta.json()
  }, { caminho, corpo, metodo })
  await chamar('/auth/register', { nome: 'Dona das Imagens', email, password: 'senha-segura-123' })
  const conta = await chamar('/auth/register/verify', { email, codigo: '123456' })
  await page.evaluate((token) => sessionStorage.setItem('portfolio_access_token', token), conta.accessToken as string)
  await page.reload()
  await expect(page.locator('.site-editor')).toBeVisible({ timeout: 20_000 })
  // Reconsulta pela API: o cadastro escreveu conta e site no servidor. As imagens deste arquivo entram num site
  // de uma conta que existe, e é o GET que prova isso — o 200 do POST não provaria.
  const contaLida = await chamar('/auth/me', undefined, 'GET')
  expect(contaLida.nome, JSON.stringify(contaLida)).toBe('Dona das Imagens')
  expect(contaLida.email).toBe(email)
  expect(contaLida.papel).toBe('usuario')
  const sites = await chamar('/me/sites', undefined, 'GET')
  expect(sites, 'a conta criada tem um site onde as imagens entram').toHaveLength(1)
}

const tamanhoDaImagem = (page: Page, seletor: string) => page.locator(seletor).evaluate(async (img: HTMLImageElement) => { await img.decode(); return Math.max(img.naturalWidth, img.naturalHeight) })

test('ícone e logotipo são reduzidos ao tamanho de cada uso', async ({ page }) => {
  await abrirEditor(page)
  await page.getByRole('button', {name:'Configurações do site e páginas',exact:true}).click()
  const detalhes=page.getByRole('dialog',{name:'Configurações no site'}).locator('.detalhes--site')
  if(await detalhes.getAttribute('open')===null)await detalhes.locator(':scope > summary').click()
  await page.locator(".grupo-do-site > summary").filter({hasText:"Marca"}).click()
  const identificacao = page.getByRole('region', { name: 'Identificação do site' })
  const grande = { name: 'grande.png', mimeType: 'image/png', buffer: pngSolido(1500, 1500) }
  await identificacao.locator('input[type=file]').nth(0).setInputFiles(grande) // logotipo
  await identificacao.locator('input[type=file]').nth(1).setInputFiles(grande) // ícone da aba
  const miniaturas = identificacao.locator('.campo__miniatura')
  await expect(miniaturas).toHaveCount(2)
  expect(await tamanhoDaImagem(page, '[aria-label="Identificação do site"] .campo__miniatura >> nth=0'), 'logotipo até 800 px').toBeLessThanOrEqual(800)
  expect(await tamanhoDaImagem(page, '[aria-label="Identificação do site"] .campo__miniatura >> nth=1'), 'ícone até 192 px').toBeLessThanOrEqual(192)
  await page.screenshot({ path: 'test-results/importacao-de-imagens/logotipo-e-icone.png' })
})

test('na galeria, uma imagem inválida não derruba as boas e a pessoa vê o que ficou de fora', async ({ page }) => {
  await abrirEditor(page)
  await page.getByRole('button', {name:'Configurações do site e páginas',exact:true}).click()
  await page.getByRole('button', { name: '+ Seção' }).click()
  await page.getByRole('button', { name: '+ Elemento' }).click()
  const biblioteca = page.getByRole('group', { name: 'Biblioteca de elementos' })
  await biblioteca.getByRole('button', { name: 'Mídia', exact: true }).click()
  await biblioteca.getByRole('button', { name: /Galeria$/ }).first().click()

  const campo = page.locator('.campo', { hasText: 'Imagens' }).filter({ has: page.locator('.campo__miniaturas') })
  await expect(campo).toBeVisible()
  await campo.locator('input[type=file]').setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: pngSolido(40, 40) },
    { name: 'ruim.txt', mimeType: 'text/plain', buffer: Buffer.from('isto não é uma imagem') },
    { name: 'b.png', mimeType: 'image/png', buffer: pngSolido(60, 30) },
  ])
  await expect(campo.locator('.campo__miniaturas li')).toHaveCount(2)
  const aviso = page.getByRole('alert').filter({ hasText: 'não foi adicionada' })
  await expect(aviso).toContainText('1 de 3')
  await expect(aviso).toContainText('ruim.txt')
  await expect(aviso).toContainText('Use foto (JPG, PNG, WebP ou GIF) ou vídeo (MP4 ou WebM).')
  await page.screenshot({ path: 'test-results/importacao-de-imagens/galeria-com-falha.png' })
})
