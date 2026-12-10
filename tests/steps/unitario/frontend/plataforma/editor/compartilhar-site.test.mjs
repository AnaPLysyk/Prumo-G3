import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prepararCompartilhamento } from '../../../../../../frontend/plataforma/editor/ferramentas/compartilhar-site.ts'

test('cardapio copia titulo clicavel e fallback com URL', () => {
  const dados = prepararCompartilhamento('https://g3.example', 'mvp-acai', 'MVP Açaí', 'cardapio')
  assert.equal(dados.html, '<a href="https://g3.example/mvp-acai">MVP Açaí | Cardápio digital</a>')
  assert.equal(dados.texto, 'MVP Açaí | Cardápio digital\nhttps://g3.example/mvp-acai')
})
test('titulo e endereco nao injetam HTML', () => {
  const dados = prepararCompartilhamento('https://g3.example', 'a/b', '<img src=x> & "loja"')
  assert.equal(dados.link, 'https://g3.example/p/a%2Fb')
  assert.equal(dados.html, '<a href="https://g3.example/p/a%2Fb">&lt;img src=x&gt; &amp; &quot;loja&quot;</a>')
})
