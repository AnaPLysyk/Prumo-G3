import { expect, test } from '@playwright/test'
import { TIPOS_DE_COMPONENTE } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import { CATEGORIAS_DE_COMPONENTES } from '../../../../../../frontend/plataforma/editor/biblioteca/catalogo-de-componentes.ts'

// Quem cria uma conta nova recebe, no editor, os mesmos recursos que montam o site G3 e o portfólio da Ana:
// nenhum elemento fica de fora da biblioteca e os controles de aparência existem para site, seção e elemento.

const siteEmBranco = {
  versao: 1, nome: 'Seu site', tipo: 'branco', segmento: '', paginas: [{ id: 'p1', titulo: 'Início', slug: '/', secoes: [] }],
  aparencia: {
    tipoDeFundo: 'solido', corDeFundo: '#ffffff', imagemDeFundo: '', corSobreposta: '#000000', opacidadeSobreposta: 0,
    corDoTexto: '#222222', corDosTitulos: '#222222', corDeDestaque: '#555555', inicioDoDegrade: '#ffffff', fimDoDegrade: '#eeeeee',
    fonte: 'sans', larguraMaxima: 1120, espacamento: 32, colunasCelular: 1, colunasTablet: 2, colunasComputador: 3, raioDaBorda: 16, movimento: 'suave',
  },
}

test('todo tipo de elemento existente está na biblioteca de elementos', () => {
  const naBiblioteca = new Set(CATEGORIAS_DE_COMPONENTES.flatMap((categoria) => categoria.tipos))
  expect([...TIPOS_DE_COMPONENTE].filter((tipo) => !naBiblioteca.has(tipo))).toEqual([])
})

test('uma conta nova encontra, no editor, os recursos usados no G3: elementos, fragmentos, fundos e importação', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const portfolio = { endereco: 'nova', publicado: false, emExemplos: true, revisao: 1, conteudo: { website: siteEmBranco, profile: { name: '' } } }
  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, (rota) => rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(portfolio) }))
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('portfolio_access_token', 'token-de-teste'))
  await page.reload()
  const editor = page.locator('.site-editor')
  await expect(editor).toBeVisible()

  // Conteúdo: todos os elementos que o G3 usa; sites completos prontos de outras marcas não são oferecidos.
  await expect(page.getByRole('button', { name: /G3 Institucional/ })).toHaveCount(0)
  await page.getByRole('button', {name:'Configurações do site e páginas',exact:true}).click()
  await page.getByRole('button', { name: '+ Seção' }).click()
  await page.getByRole('button', { name: '+ Elemento' }).click()
  const biblioteca = page.getByRole('group', { name: 'Biblioteca de elementos' })
  for (const [categoria, elemento] of [
    ['Básicos', 'Título'], ['Básicos', 'Texto'], ['Básicos', 'Lista'],
    ['Mídia', 'Marca animada'], ['Mídia', 'Imagem'], ['Mídia', 'Vídeo'],
    ['Comercial', 'Produto'],
  ] as const) {
    await biblioteca.getByRole('button', { name: categoria, exact: true }).click()
    await expect(biblioteca.getByRole('button', { name: new RegExp(`${elemento}$`) }).first(), `${elemento} na biblioteca`).toBeVisible()
  }

  // Modelo avançado disponível também em uma conta comum.
  await page.getByRole('button', { name: 'Modelos', exact: true }).click()
  await biblioteca.getByRole('button', { name: 'Avançados', exact: true }).click()
  await biblioteca.getByRole('button', { name: /Bento editorial/ }).click()
  const bento = page.locator('.site-editor__moldura .site-componente--grade.site-formato--bento')
  await expect(bento).toHaveCount(1)
  await expect(bento.locator('.site-filhos--grade > .site-componente--cartao')).toHaveCount(4)
  await expect(bento.locator('.site-filhos--grade > .site-componente--cartao').first()).toHaveCSS('grid-column-start','span 3')

  // Aparência do site inteiro: cores, fundo, tipografia, layout, fragmentos e movimento.
  await page.getByRole('button', {name:'Fechar configurações',exact:true}).click()
  await editor.getByRole('button', { name: 'Aparência',exact:true }).click()
  await editor.getByRole('button', { name: 'Site inteiro' }).click()
  for (const grupo of ['Cores', 'Fundo', 'Tipografia', 'Layout', 'Partículas e fragmentos', 'Movimento']) {
    await expect(editor.locator('.aparencia').getByRole('heading',{name:grupo,exact:true}), `${grupo} no site inteiro`).toBeVisible()
  }
  await expect(editor.getByRole('button', { name: 'Site inteiro' })).toHaveAttribute('aria-pressed', 'true')

  // Aparência de uma seção: fundo e fragmentos só nela (como as seções escuras do G3).
  await editor.getByRole('button', { name: 'Seção', exact: true }).click()
  for (const grupo of ['Fundo da seção', 'Layout da seção', 'Partículas e fragmentos']) {
    await expect(editor.locator('.aparencia').getByRole('heading',{name:grupo,exact:true}), `${grupo} na seção`).toBeVisible()
  }
})
