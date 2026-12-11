import assert from 'node:assert/strict'
import { test } from 'node:test'

const { metadadosDoSite, aplicarMetadadosNoHtml, metadadosDaPlataforma } = await import(
  '../../../../../../backend/sites-gerados/publicacao/metadados-da-pagina.ts'
)

// Helpers
const conteudo = (website) => ({ website: { nome: 'Loja da Ana', paginas: [], ...website } })
const ORIGEM = 'https://prumog3.onrender.com'

// --- Título ---
test('title e og:title usam o nome do site quando não há configuração de compartilhamento', () => {
  const html = metadadosDoSite(conteudo({}), 'loja', ORIGEM)
  assert.match(html, /<title>Loja da Ana<\/title>/)
  assert.match(html, /<meta property="og:title" content="Loja da Ana" \/>/)
})

test('title e og:title usam o título de compartilhamento quando configurado', () => {
  const html = metadadosDoSite(conteudo({ compartilhamento: { titulo: 'Minha Loja Incrível' } }), 'loja', ORIGEM)
  assert.match(html, /<title>Minha Loja Incrível<\/title>/)
  assert.match(html, /<meta property="og:title" content="Minha Loja Incrível" \/>/)
})

test('título é truncado em 70 caracteres', () => {
  const longo = 'A'.repeat(100)
  const html = metadadosDoSite(conteudo({ compartilhamento: { titulo: longo } }), 'loja', ORIGEM)
  const match = html.match(/<title>(.*?)<\/title>/)
  assert.ok(match)
  assert.ok(match[1].length <= 70)
})

// --- Descrição ---
test('descrição usa o campo de compartilhamento quando configurado', () => {
  const desc = 'Uma loja incrível com os melhores produtos do mercado. Venha conferir nossas ofertas exclusivas e descontos imperdíveis.'
  const html = metadadosDoSite(conteudo({ compartilhamento: { descricao: desc } }), 'loja', ORIGEM)
  assert.match(html, new RegExp(`<meta name="description" content="${desc}" \/>`))
  assert.match(html, new RegExp(`<meta property="og:description" content="${desc}" \/>`))
})

test('descrição gerada automaticamente é natural e não ultrapassa 160 caracteres', () => {
  const textos = [
    { tipo: 'texto', texto: 'Bem-vindo à nossa loja de produtos artesanais.' },
    { tipo: 'texto', texto: 'Trabalhamos com materiais sustentáveis e de alta qualidade.' },
  ]
  const c = conteudo({ paginas: [{ id: 'p1', titulo: 'Início', slug: 'inicio', secoes: [{ id: 's1', componentes: textos }] }] })
  const html = metadadosDoSite(c, 'loja', ORIGEM)
  const descMatch = html.match(/<meta name="description" content="([^"]+)" \/>/)
  assert.ok(descMatch)
  assert.ok(descMatch[1].length > 0, 'descrição não pode ser vazia')
  assert.ok(descMatch[1].length <= 160, `descrição muito longa: ${descMatch[1].length} chars`)
  // Descrição natural: começa com o texto real do site
  assert.ok(descMatch[1].startsWith('Bem-vindo'), `descrição não começa com o texto real: "${descMatch[1]}"`)
})

test('descrição nunca ultrapassa 160 caracteres', () => {
  const textos = [{ tipo: 'texto', texto: 'A'.repeat(300) }]
  const c = conteudo({ paginas: [{ id: 'p1', titulo: 'Início', slug: 'inicio', secoes: [{ id: 's1', componentes: textos }] }] })
  const html = metadadosDoSite(c, 'loja', ORIGEM)
  const descMatch = html.match(/<meta name="description" content="([^"]+)" \/>/)
  assert.ok(descMatch)
  assert.ok(descMatch[1].length <= 160)
})

test('descrição sem conteúdo do site usa fallback com nome', () => {
  const html = metadadosDoSite(conteudo({ paginas: [] }), 'loja', ORIGEM)
  assert.match(html, /Site Loja da Ana publicado no Prumo G3/)
})

// --- Imagem ---
test('og:image usa a imagem de compartilhamento quando configurada', () => {
  const html = metadadosDoSite(
    conteudo({ compartilhamento: { imagem: 'https://cdn.exemplo.com/share.png', imagemAlt: 'Foto da loja' } }),
    'loja', ORIGEM,
  )
  assert.match(html, /<meta property="og:image" content="https:\/\/cdn\.exemplo\.com\/share\.png" \/>/)
  assert.match(html, /<meta property="og:image:alt" content="Foto da loja" \/>/)
  // Imagens do usuário não declaram dimensões — podem ter qualquer tamanho.
  assert.ok(!html.includes('og:image:width'), 'imagem do usuário não deve declarar width')
  assert.ok(!html.includes('og:image:height'), 'imagem do usuário não deve declarar height')
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/)
})

test('og:image usa imagem padrão quando só há logo (logo não vira capa)', () => {
  const html = metadadosDoSite(conteudo({ logo: 'https://exemplo.com/logo.png' }), 'loja', ORIGEM)
  assert.match(html, /<meta property="og:image" content="https:\/\/prumog3\.onrender\.com\/compartilhamento-padrao\.png" \/>/)
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/)
})

test('og:image usa imagem padrão para endereço conhecido (ana)', () => {
  const html = metadadosDoSite(conteudo({ nome: 'Ana' }), 'ana', ORIGEM)
  assert.match(html, /<meta property="og:image" content="https:\/\/prumog3\.onrender\.com\/compartilhamento-ana\.png" \/>/)
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/)
})

test('og:image usa imagem padrão para endereço conhecido (prumo-qa)', () => {
  const html = metadadosDoSite(conteudo({ nome: 'Prumo QA' }), 'prumo-qa', ORIGEM)
  assert.match(html, /<meta property="og:image" content="https:\/\/prumog3\.onrender\.com\/compartilhamento-prumo-qa\.png" \/>/)
})

test('data: URI no logo cai para imagem padrão, não vira og:image', () => {
  const html = metadadosDoSite(conteudo({ logo: 'data:image/png;base64,AAAA' }), 'loja', ORIGEM)
  assert.match(html, /<meta property="og:image" content="https:\/\/prumog3\.onrender\.com\/compartilhamento-padrao\.png" \/>/)
  assert.ok(!html.includes('data:image'), 'data: URI não deve aparecer como og:image')
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/)
})

test('imagem de compartilhamento com caminho relativo é resolvida contra a origem', () => {
  const html = metadadosDoSite(
    conteudo({ compartilhamento: { imagem: '/midias/abc123' } }),
    'loja', ORIGEM,
  )
  assert.match(html, /<meta property="og:image" content="https:\/\/prumog3\.onrender\.com\/midias\/abc123" \/>/)
})

test('todo site publicado tem og:image, mesmo sem configuração nenhuma', () => {
  const html = metadadosDoSite(conteudo({}), 'qualquer-endereco', ORIGEM)
  assert.match(html, /<meta property="og:image" content="https:\/\/prumog3\.onrender\.com\/compartilhamento-padrao\.png" \/>/)
  assert.match(html, /<meta property="og:image:width" content="1200" \/>/)
  assert.match(html, /<meta property="og:image:height" content="630" \/>/)
})

test('site sem conteúdo (undefined) também tem og:image padrão', () => {
  const html = metadadosDoSite(undefined, 'desconhecido', ORIGEM)
  assert.match(html, /<meta property="og:image" content="https:\/\/prumog3\.onrender\.com\/compartilhamento-padrao\.png" \/>/)
})

// --- URL canônica ---
test('URL canônica usa caminhoPublico quando não configurada', () => {
  const html = metadadosDoSite(conteudo({}), 'loja', ORIGEM)
  // 'loja' não é rota reservada, então fica na raiz: /loja
  assert.match(html, /<link rel="canonical" href="https:\/\/prumog3\.onrender\.com\/loja" \/>/)
  assert.match(html, /<meta property="og:url" content="https:\/\/prumog3\.onrender\.com\/loja" \/>/)
})

test('URL canônica usa /p/ quando o endereço é rota reservada', () => {
  const html = metadadosDoSite(conteudo({}), 'p', ORIGEM)
  assert.match(html, /<link rel="canonical" href="https:\/\/prumog3\.onrender\.com\/p\/p" \/>/)
})

test('URL canônica personalizada substitui a padrão', () => {
  const html = metadadosDoSite(
    conteudo({ compartilhamento: { urlCanonica: 'https://minhaloja.com.br' } }),
    'loja', ORIGEM,
  )
  assert.match(html, /<link rel="canonical" href="https:\/\/minhaloja\.com\.br" \/>/)
  assert.match(html, /<meta property="og:url" content="https:\/\/minhaloja\.com\.br" \/>/)
})

// --- Indexação ---
test('site publicado sem configuração de indexação não tem noindex', () => {
  const html = metadadosDoSite(conteudo({}), 'loja', ORIGEM)
  assert.ok(!html.includes('noindex'))
})

test('site com indexação noindex inclui meta robots', () => {
  const html = metadadosDoSite(
    conteudo({ compartilhamento: { indexacao: 'noindex' } }),
    'loja', ORIGEM,
  )
  assert.match(html, /<meta name="robots" content="noindex" \/>/)
})

test('site sem conteúdo (nunca publicado) recebe noindex', () => {
  const html = metadadosDoSite(undefined, 'desconhecido', ORIGEM)
  assert.match(html, /<meta name="robots" content="noindex" \/>/)
})

// --- Ícone ---
test('ícone http(s) do site substitui o favicon da plataforma', () => {
  const html = metadadosDoSite(conteudo({ icone: 'https://exemplo.com/i.png' }), 'loja', ORIGEM)
  assert.match(html, /<link rel="icon" href="https:\/\/exemplo\.com\/i\.png" \/>/)
})

test('ícone data: cai para o favicon.svg da plataforma', () => {
  const html = metadadosDoSite(conteudo({ icone: 'data:image/png;base64,AAAA' }), 'loja', ORIGEM)
  assert.match(html, /<link rel="icon" href="\/favicon\.svg" \/>/)
})

// --- Tags obrigatórias ---
test('todas as tags OG obrigatórias estão presentes', () => {
  const html = metadadosDoSite(conteudo({ logo: 'https://x.com/l.png' }), 'loja', ORIGEM)
  assert.match(html, /<meta property="og:type" content="website" \/>/)
  assert.match(html, /<meta property="og:locale" content="pt_BR" \/>/)
  assert.match(html, /<meta property="og:site_name" content="Prumo G3" \/>/)
  assert.match(html, /<meta property="og:title"/)
  assert.match(html, /<meta property="og:description"/)
  assert.match(html, /<meta property="og:url"/)
  assert.match(html, /<meta property="og:image"/)
})

// --- Escapamento ---
test('metadados escapam caracteres especiais no HTML', () => {
  const html = metadadosDoSite(
    conteudo({ compartilhamento: { titulo: 'Loja "Premium" & Cia', descricao: 'A <melhor> loja' } }),
    'loja', ORIGEM,
  )
  assert.match(html, /content="Loja &quot;Premium&quot; &amp; Cia"/)
  assert.match(html, /content="A &lt;melhor&gt; loja"/)
})

// --- aplicarMetadadosNoHtml ---
test('aplicarMetadadosNoHtml remove metadados fixos do HTML base e insere os do site', () => {
  const htmlBase = `<html><head>
    <title>Prumo | G3</title>
    <meta name="description" content="Portfólio de Ana" />
    <meta property="og:title" content="Ana" />
    <meta property="og:description" content="Minha bio" />
    <meta property="og:url" content="https://old.example.com/" />
    <meta property="og:image" content="https://old.example.com/img.png" />
    <meta name="twitter:card" content="summary" />
    <link rel="canonical" href="https://old.example.com/" />
    <link rel="icon" href="/favicon.svg" />
  </head><body></body></html>`
  const resultado = aplicarMetadadosNoHtml(htmlBase, metadadosDoSite(conteudo({ nome: 'Loja Nova', logo: 'https://loja.com/logo.png' }), 'loja', ORIGEM))
  assert.ok(!resultado.includes('Ana'), 'metadados antigos de Ana não podem aparecer')
  assert.ok(!resultado.includes('old.example.com'), 'URLs antigas não podem aparecer')
  assert.match(resultado, /<title>Loja Nova<\/title>/)
  assert.match(resultado, /<link rel="canonical" href="https:\/\/prumog3\.onrender\.com\/loja" \/>/)
  assert.match(resultado, /<link rel="icon" href="https:\/\/loja\.com\/logo\.png" \/>/)
})

test('aplicarMetadadosNoHtml remove twitter:card do HTML base', () => {
  const htmlBase = '<html><head><meta name="twitter:card" content="summary" /></head><body></body></html>'
  const resultado = aplicarMetadadosNoHtml(htmlBase, metadadosDoSite(conteudo({}), 'loja', ORIGEM))
  const matches = resultado.match(/twitter:card/g) ?? []
  assert.equal(matches.length, 1, 'só deve haver um twitter:card, o novo')
})

// --- metadadosDaPlataforma ---
test('metadadosDaPlataforma identifica o Prumo G3 como produto', () => {
  const html = metadadosDaPlataforma('https://prumog3.onrender.com')
  assert.match(html, /<title>Prumo G3 \| Criação de sites profissionais<\/title>/)
  assert.match(html, /<meta property="og:title" content="Prumo G3 \| Criação de sites profissionais" \/>/)
  assert.match(html, /<meta property="og:url" content="https:\/\/prumog3\.onrender\.com\/" \/>/)
  assert.match(html, /<meta property="og:image" content="https:\/\/prumog3\.onrender\.com\/compartilhamento-prumo-g3\.png" \/>/)
  assert.match(html, /<meta property="og:image:width" content="1200" \/>/)
  assert.match(html, /<meta property="og:image:height" content="630" \/>/)
  assert.match(html, /<link rel="canonical" href="https:\/\/prumog3\.onrender\.com\/" \/>/)
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/)
})

test('descrição da plataforma tem entre 100 e 160 caracteres', () => {
  const html = metadadosDaPlataforma('https://prumog3.onrender.com')
  const descMatch = html.match(/<meta name="description" content="([^"]+)" \/>/)
  assert.ok(descMatch)
  assert.ok(descMatch[1].length >= 100, `descrição da plataforma muito curta: ${descMatch[1].length}`)
  assert.ok(descMatch[1].length <= 160, `descrição da plataforma muito longa: ${descMatch[1].length}`)
})

// --- Isolamento entre sites ---
test('cada site tem seus próprios metadados, sem vazar dados de outro', () => {
  const ana = metadadosDoSite(conteudo({ nome: 'Ana' }), 'ana', ORIGEM)
  const loja = metadadosDoSite(conteudo({ nome: 'Loja' }), 'loja', ORIGEM)
  assert.ok(ana.includes('Ana'))
  assert.ok(!ana.includes('Loja'))
  assert.ok(loja.includes('Loja'))
  assert.ok(!loja.includes('Ana'))
})
