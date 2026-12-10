import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const raiz = fileURLToPath(new URL('../../../../../../', import.meta.url))

// Medido no navegador: com import estático, /exemplos baixava 1,15 MB (938 kB só de editor)
// e cada prévia de site publicado pagava o mesmo chunk. Sob demanda, /exemplos caiu para ~300 kB.
// Este teste existe para o import estático não voltar sem alguém perceber.
const entradasPublicas = [
  'frontend/compartilhado/App.tsx',
  'frontend/sites-gerados/renderizador/site-generico.tsx',
]

test('entradas públicas carregam o editor só sob demanda', () => {
  for (const caminho of entradasPublicas) {
    const fonte = readFileSync(`${raiz}/${caminho}`, 'utf8')
    assert.ok(
      !/^import EditorDeSite from/m.test(fonte),
      `${caminho}: import estático do editor faz login, exemplos e sites publicados baixarem o editor junto`,
    )
    assert.ok(
      /const EditorDeSite = lazy\(\(\) => import\(/.test(fonte) ||
      (/const carregarEditor = \(\) => import\(['"][^'"]*\/EditorDeSite['"]\)/.test(fonte) &&
       /const EditorDeSite = lazy\(carregarEditor\)/.test(fonte)),
      `${caminho}: o editor precisa usar lazy com import dinâmico, direto ou por função de carregamento`,
    )
    assert.ok(fonte.includes('<Suspense'), `${caminho}: falta o Suspense com fallback enquanto o editor carrega`)
  }
})
test('modelos completos com imagens embutidas não são carregados pelo painel de Conteúdo',()=>{
  const fonte=readFileSync(raiz+'/frontend/plataforma/editor/paineis/PainelDeConteudo.tsx','utf8')
  for(const modelo of ['modelo-mvp-acai','modelo-g3-institucional'])assert.ok(!fonte.includes(modelo))
})
