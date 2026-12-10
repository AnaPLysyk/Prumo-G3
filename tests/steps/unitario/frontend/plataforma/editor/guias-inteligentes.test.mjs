import {test} from 'node:test'
import assert from 'node:assert/strict'
import {encaixarCaixa} from '../../../../../../frontend/plataforma/editor/ferramentas/guias-inteligentes.ts'
const caixa={left:10,top:20,width:40,height:30}
test('encaixa bordas e centros na referência mais próxima',()=>{
 const r=encaixarCaixa(caixa,[{left:100,top:100,width:80,height:60}],87,77)
 assert.deepEqual(r,{dx:90,dy:80,x:100,y:100})
 const c=encaixarCaixa(caixa,[{left:100,top:100,width:80,height:60}],108,94)
 assert.equal(c.dx,110);assert.equal(c.dy,95)
})
test('mantém deslocamento livre fora da tolerância',()=>{
 assert.deepEqual(encaixarCaixa(caixa,[{left:100,top:100,width:80,height:60}],15,11),{dx:15,dy:11,x:undefined,y:undefined})
})
