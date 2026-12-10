import {test} from 'node:test'
import assert from 'node:assert/strict'
import {correspondeBusca,APELIDOS} from '../../../../../../frontend/plataforma/editor/ferramentas/busca-do-editor.ts'
test('busca sem acentos e com termos independentes',()=>{
 assert.equal(correspondeBusca('cartao','Cartão'),true)
 assert.equal(correspondeBusca('BENTO grade','Grade',APELIDOS.grade),true)
 assert.equal(correspondeBusca('imagem inexistente','Imagem',APELIDOS.imagem),false)
 assert.equal(correspondeBusca('  ','Imagem'),true)
 assert.equal(correspondeBusca('zap',APELIDOS.whatsapp),true)
})
