import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

// O renderizador importa CSS; em Node o estilo não existe, então o loader devolve módulo vazio.
registerHooks({
  load(url, contexto, proximo) {
    if (url.endsWith('.css')) return { format: 'module', source: 'export default {}', shortCircuit: true }
    return proximo(url, contexto)
  },
})

const { renderToStaticMarkup } = await import('react-dom/server')
const { createElement } = await import('react')
const { default: RenderizadorDeSite } = await import('../../../../../../frontend/sites-gerados/renderizador/RenderizadorDeSite.tsx')
const { criarSitePortfolioProfissional } = await import('../../../../../../frontend/sites-gerados/modelos/modelo-portfolio-profissional.ts')

const publicado = renderToStaticMarkup(createElement(RenderizadorDeSite, { site: criarSitePortfolioProfissional() }))
const edicao = renderToStaticMarkup(createElement(RenderizadorDeSite, { site: criarSitePortfolioProfissional(), modoEdicao: true }))

test('o portfólio publicado desenha a estrutura e os cinco acabamentos pelo documento, não pelo id', () => {
  assert.match(publicado, /data-estrutura="portfolio-profissional"/)
  for (const acabamento of ['abertura-de-portfolio', 'grade-de-competencias', 'lista-de-projetos', 'trajetoria-profissional', 'contato-de-portfolio']) {
    assert.ok(publicado.includes(`data-apresentacao="${acabamento}"`), `acabamento ${acabamento} não foi desenhado`)
  }
})

test('os links da abertura são links reais no site publicado, dentro do recipiente', () => {
  // Antes o hero tinha texto decorativo: sem <a href> a pessoa não conseguia reproduzir GitHub/LinkedIn/local.
  const recipiente = publicado.match(/<div class="site-filhos site-filhos--container">[\s\S]*?<\/div>/)
  assert.ok(recipiente, 'o recipiente de links do hero não foi desenhado')
  for (const [rotulo, href] of [['GitHub ↗', 'https://github.com/'], ['LinkedIn ↗', 'https://www.linkedin.com/'], ['Sua cidade · Brasil', 'https://maps.google.com/']]) {
    assert.ok(recipiente[0].includes(`href="${href}"`), `link ${href} sem href real`)
    assert.ok(recipiente[0].includes(rotulo), `rótulo ${rotulo} ausente`)
  }
  assert.ok(publicado.includes('href="mailto:voce@exemplo.com"'), 'o contato perdeu o link de e-mail')
})

test('na edição os mesmos links viram blocos digitáveis, sem navegar', () => {
  assert.ok(!edicao.includes('href="https://github.com/"'), 'link do hero navegou durante a edição')
  assert.ok(edicao.includes('data-tipo-elemento="link"'), 'os links não são selecionáveis na prévia')
})

test('a trajetória mostra empresa/local mesmo sem imagem', () => {
  // O campo é editável no painel; se o renderizador não o desenha, o portfólio aprovado não é reproduzível.
  for (const subtitulo of ['Empresa atual', 'Plataforma de testes · Remoto', 'Empresa de tecnologia']) {
    assert.ok(publicado.includes(subtitulo), `subtítulo "${subtitulo}" não apareceu no site publicado`)
  }
  assert.ok(publicado.includes('site-componente__subtitulo'), 'classe do subtítulo ausente')
})

test('o fundo estrelado pinta o céu com as cores do documento', () => {
  // O modelo aprovado é um céu claro: névoa rosa/azul sobre o degradê do documento, com pontos na cor do padrão.
  assert.ok(!publicado.includes('#070a1c'), 'céu escuro fixo voltou')
  assert.ok(publicado.includes('linear-gradient(180deg, #eaf2fb 0%, #dee9f5 45%, #eaf2fa 100%)'), 'degradê do documento ausente no fundo estrelado')
  assert.ok(publicado.includes('color-mix(in srgb, #76aef4'), 'a cor do padrão não pinta as estrelas')
})