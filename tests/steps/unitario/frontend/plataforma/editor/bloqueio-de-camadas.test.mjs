import {test} from 'node:test'
import assert from 'node:assert/strict'
import {elementoBloqueado,contemBloqueio,preservaBloqueios} from '../../../../../../frontend/plataforma/editor/ferramentas/bloqueio-de-camadas.ts'
const filho={id:'b',titulo:'Filho',filhos:[]}
const pai={id:'a',titulo:'Pai',bloqueadoEdicao:true,filhos:[filho]}
const fixture=()=>structuredClone({paginas:[{id:'p',secoes:[{id:'s',componentes:[pai,{id:'c',titulo:'Livre'}]},{id:'z',componentes:[]}]}]})
test('bloqueio de pai é herdado e impede edição, remoção e mudança de seção',()=>{
 const a=fixture()
 assert.ok(elementoBloqueado(a,'a'));assert.ok(elementoBloqueado(a,'b'));assert.ok(!elementoBloqueado(a,'c'));assert.ok(contemBloqueio(pai))
 const b=structuredClone(a);b.paginas[0].secoes[0].componentes[0].filhos[0].titulo='Alterado'
 assert.equal(preservaBloqueios(a,b),false)
 const c=structuredClone(a);c.paginas[0].secoes[1].componentes.push(c.paginas[0].secoes[0].componentes.shift())
 assert.equal(preservaBloqueios(a,c),false)
 const d=structuredClone(a);d.paginas[0].secoes[0].componentes.shift()
 assert.equal(preservaBloqueios(a,d),false)
})
test('elementos livres podem mudar, desbloqueio só é aceito pela ação explícita',()=>{
 const a=fixture(),b=structuredClone(a)
 b.paginas[0].secoes[0].componentes[1].titulo='Alterado'
 assert.equal(preservaBloqueios(a,b),true)
 b.paginas[0].secoes[0].componentes[0].bloqueadoEdicao=false
 assert.equal(preservaBloqueios(a,b),false)
 assert.equal(preservaBloqueios(a,b,'a'),true)
})
