import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {TIPOS_DE_COMPONENTE,criarComponente} from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import {CATEGORIAS_DE_COMPONENTES} from '../../../../../../frontend/plataforma/editor/biblioteca/catalogo-de-componentes.ts'
import Miniatura from '../../../../../../frontend/plataforma/editor/biblioteca/MiniaturaDeComponente.tsx'

test('cada tipo do catálogo possui uma miniatura renderizável, sem ações reais',()=>{
 const tipos=CATEGORIAS_DE_COMPONENTES.flatMap(c=>c.tipos)
 assert.equal(new Set(tipos).size,tipos.length)
 assert.deepEqual([...tipos].sort(),[...TIPOS_DE_COMPONENTE].sort())
 for(const tipo of tipos){
  const html=renderToStaticMarkup(createElement(Miniatura,{c:criarComponente(tipo)}))
  assert.ok(html.includes('data-preview-tipo="'+tipo+'"'),tipo)
  assert.match(html,/aria-hidden="true"/,tipo)
  assert.doesNotMatch(html,/<(?:button|input|iframe|script|canvas)\b/i,tipo)
 }
})
test('prévia de produto exibe foto e preço reais, sem executar conteúdo externo',()=>{
 const c={...criarComponente('produto'),titulo:'Copo QA',preco:'R$ 17,00',midia:'/assets/copo.webp'}
 const html=renderToStaticMarkup(createElement(Miniatura,{c}))
 assert.match(html,/Copo QA/)
 assert.match(html,/R\$ 17,00/)
 assert.match(html,/src="\/assets\/copo.webp"/)
 for(const midia of ['javascript:alert(1)','//externo.test/a.png','/api/v1/me/sites/rascunho','data:image/svg+xml;base64,AAAA']){
  const insegura=renderToStaticMarkup(createElement(Miniatura,{c:{...c,midia}}))
  assert.doesNotMatch(insegura,/<img\b/,midia)
 }
})
