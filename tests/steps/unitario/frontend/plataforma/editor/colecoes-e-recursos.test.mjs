import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sincronizarColecoes,resolverColecao,linhasDaColecao} from '../../../../../../frontend/sites-gerados/documento-do-site/colecoes-do-site.ts'
import {recursosDoCommons,baixarRecurso} from '../../../../../../frontend/plataforma/editor/ferramentas/recursos-externos.ts'
const fixture=()=>({colecoes:[{id:'dados',nome:'Produtos',itens:['A','B']}],paginas:[{id:'p',secoes:[{id:'s',componentes:[{id:'a',tipo:'lista',colecaoId:'dados',itens:['A','B']},{id:'b',tipo:'grade',colecaoId:'dados',itens:['A','B'],estilo:{raioDaBorda:12}}]}]}]})
test('coleção sincroniza fonte e edições de componentes sem alterar estilo',()=>{
 const a=fixture(),b=structuredClone(a)
 b.paginas[0].secoes[0].componentes[0].itens=['C']
 const c=sincronizarColecoes(a,b)
 assert.deepEqual(c.colecoes[0].itens,['C'])
 assert.deepEqual(c.paginas[0].secoes[0].componentes[1].itens,['C'])
 assert.equal(c.paginas[0].secoes[0].componentes[1].estilo.raioDaBorda,12)
 assert.deepEqual(a.colecoes[0].itens,['A','B'])
})
test('edição central tem precedência e excluir coleção mantém dados',()=>{
 const a=fixture(),b=structuredClone(a)
 b.colecoes[0].itens=['D']
 const c=sincronizarColecoes(a,b)
 assert.deepEqual(resolverColecao(b,b.paginas[0].secoes[0].componentes[0]).itens,['D'])
 assert.deepEqual(c.paginas[0].secoes[0].componentes[1].itens,['D'])
 const d=sincronizarColecoes(c,{...c,colecoes:[]})
 assert.equal(d.paginas[0].secoes[0].componentes[0].colecaoId,undefined)
 assert.deepEqual(d.paginas[0].secoes[0].componentes[0].itens,['D'])
 assert.deepEqual(linhasDaColecao(' A\n \n B '),['A','B'])
})
const imagem=(licenca='CC0',url='https://upload.wikimedia.org/imagem.png')=>({pageid:1,title:'File:Foto.png',imageinfo:[{mime:'image/png',thumburl:url,descriptionurl:'https://commons.wikimedia.org/wiki/File:Foto.png',extmetadata:{LicenseShortName:{value:licenca}}}]})
test('biblioteca rejeita licença não suportada, host inseguro e respostas incompletas',()=>{
 assert.equal(recursosDoCommons({query:{pages:[imagem(),imagem('CC BY-SA 4.0'),imagem('CC0','https://upload.wikimedia.org.evil.example/img'),{}]}}).length,1)
 assert.deepEqual(recursosDoCommons({}),[])
})
test('download não aceita endereço fora do provedor',async()=>{
 await assert.rejects(()=>baixarRecurso({url:'https://example.org/arquivo.png'}),/Origem/)
})
