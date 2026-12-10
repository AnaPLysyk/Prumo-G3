import {test} from 'node:test'
import assert from 'node:assert/strict'
import {criarSite,criarComponente,copiaDoComponenteComIdsNovos} from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import {criarCopiaVinculada,sincronizarVinculos,desvincularComponente,contarVinculos} from '../../../../../../frontend/sites-gerados/documento-do-site/componentes-vinculados.ts'
function fixture(){
 const site=criarSite()
 const origem={...criarComponente('titulo'),id:'origem',titulo:'Original',exemplo:false,estilo:{corDoTexto:'#123456',larguraPercentual:60}}
 site.paginas=[{...site.paginas[0],id:'p1',secoes:[{id:'s1',titulo:'A',visivel:true,componentes:[origem]}]},{...site.paginas[0],id:'p2',secoes:[{id:'s2',titulo:'B',visivel:true,componentes:[]}]}]
 return site
}
const get=(s,i)=>s.paginas[i].secoes[0].componentes[0]
test('cópia vinculada em outra página propaga conteúdo e acabamento, mas não posição',()=>{
 const s=fixture()
 const criado=criarCopiaVinculada(s,'origem','p2','s2')
 assert.ok(criado)
 const anterior=criado.site
 assert.equal(get(anterior,0).vinculo,get(anterior,1).vinculo)
 assert.notEqual(get(anterior,0).id,get(anterior,1).id)
 const novo=structuredClone(anterior)
 get(novo,1).titulo='Alteração pela cópia'
 get(novo,1).estilo.corDoTexto='#abcdef'
 get(novo,1).estilo.larguraPercentual=90
 const sincronizado=sincronizarVinculos(anterior,novo)
 assert.equal(get(sincronizado,0).titulo,'Alteração pela cópia')
 assert.equal(get(sincronizado,0).estilo.corDoTexto,'#abcdef')
 assert.equal(get(sincronizado,0).estilo.larguraPercentual,60)
 assert.equal(get(sincronizado,1).estilo.larguraPercentual,90)
 assert.equal(get(anterior,0).titulo,'Original')
 assert.equal(get(s,0).vinculo,undefined)
 assert.equal(contarVinculos(sincronizado,get(sincronizado,0)),2)
})
test('desvincular ou duplicar normalmente preserva independência',()=>{
 const anterior=criarCopiaVinculada(fixture(),'origem','p2','s2').site
 assert.equal(copiaDoComponenteComIdsNovos(get(anterior,0)).vinculo,undefined)
 const desvinculado=desvincularComponente(anterior,get(anterior,1).id)
 const novo=structuredClone(desvinculado)
 get(novo,0).titulo='Somente origem'
 assert.equal(get(sincronizarVinculos(desvinculado,novo),1).titulo,'Original')
 assert.equal(criarCopiaVinculada(anterior,'origem','p3','s3'),undefined)
})
test('alteração simultânea conflitante não sobrescreve arbitrariamente',()=>{
 const anterior=criarCopiaVinculada(fixture(),'origem','p2','s2').site
 const novo=structuredClone(anterior)
 get(novo,0).titulo='A';get(novo,1).titulo='B'
 const final=sincronizarVinculos(anterior,novo)
 assert.equal(get(final,0).titulo,'A');assert.equal(get(final,1).titulo,'B')
})
