import {test} from 'node:test'
import assert from 'node:assert/strict'
import {posicionarBarra} from '../../../../../../frontend/plataforma/editor/ferramentas/posicao-da-barra.ts'
const moldura={left:0,top:0,width:390,height:320}
const tamanho={largura:480,altura:40}
test('barra respeita a largura da prévia e a conta acima da seleção',()=>{
 const p=posicionarBarra({left:20,top:102,width:330,height:45},moldura,tamanho,[{left:4,top:5,width:380,height:45}])
 assert.ok(p)
 assert.ok(p.top>=58)
 assert.equal(p.maxWidth,374)
 assert.ok(p.top>=155)
 assert.ok(p.top+40<=248)
})
test('elemento fora da prévia não exibe barra',()=>{
 assert.equal(posicionarBarra({left:0,top:350,width:120,height:40},moldura,tamanho),null)
})
test('quando não há margem vertical, tenta posicionar ao lado do elemento',()=>{
 const p=posicionarBarra({left:350,top:10,width:250,height:490},{left:0,top:0,width:900,height:500},{largura:180,altura:40})
 assert.ok(p)
 assert.ok(p.left+180<=350||p.left>=600)
})
