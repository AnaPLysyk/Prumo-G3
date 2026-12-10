import {test} from 'node:test'
import assert from 'node:assert/strict'
import {criarComponente} from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import {selecionadosDaPagina,copiarSelecao,colarSelecao,moverSelecao,deslocarSelecao} from '../../../../../../frontend/plataforma/editor/ferramentas/selecao-em-lote.ts'
const c=(id,tipo='texto')=>({...criarComponente(tipo),id})
const fixture=()=>({id:'p',secoes:[{id:'a',componentes:[{...c('pai','cartao'),filhos:[c('filho')]},c('b')]},{id:'z',componentes:[c('d')]}]})
test('seleção de pai e filho não duplica descendente',()=>{const p=fixture();assert.deepEqual(selecionadosDaPagina(p,['pai','filho','b']).map(x=>x.componente.id),['pai','b'])})
test('colar recria ids de toda a árvore e preserva o original',()=>{const p=fixture();const r=colarSelecao(p,'z',copiarSelecao(p,['pai','b']));assert.ok(r);assert.equal(r.pagina.secoes[1].componentes.length,3);assert.notEqual(r.pagina.secoes[1].componentes[1].filhos[0].id,'filho');assert.equal(p.secoes[1].componentes.length,1);assert.equal(new Set(r.ids).size,2)})
test('mover lote mantém ordem e não perde filhos nem outros elementos',()=>{const p=fixture();const r=moverSelecao(p,['b','pai','filho'],'z',1);assert.equal(r.secoes[0].componentes.length,0);assert.deepEqual(r.secoes[1].componentes.map(x=>x.id),['d','pai','b']);assert.equal(r.secoes[1].componentes[1].filhos[0].id,'filho');assert.equal(p.secoes[0].componentes.length,2)})
test('destino inválido não altera a página',()=>{const p=fixture();assert.equal(moverSelecao(p,['b'],'inexistente',0),p);assert.equal(colarSelecao(p,'inexistente',copiarSelecao(p,['b'])),null)})

test('deslocamento em lote preserva distância e limita o grupo como unidade',()=>{const p=fixture();p.secoes[0].componentes[0].estilo={posicaoLivre:true,deslocamentoX:790,deslocamentoY:5};const r=deslocarSelecao(p,['pai','filho','b'],25,10);assert.equal(r.secoes[0].componentes[0].estilo.deslocamentoX,800);assert.equal(r.secoes[0].componentes[1].estilo.deslocamentoX,10);assert.equal(r.secoes[0].componentes[0].estilo.deslocamentoY,15);assert.equal(r.secoes[0].componentes[0].filhos[0].estilo,p.secoes[0].componentes[0].filhos[0].estilo);assert.equal(p.secoes[0].componentes[0].estilo.deslocamentoX,790)})

test('grupo persistente é expandido na seleção sem alterar a árvore',async()=>{
 const {expandirGrupos,alterarGrupo}=await import('../../../../../../frontend/plataforma/editor/ferramentas/selecao-em-lote.ts')
 const p=fixture(),r=alterarGrupo(p,['b','d'],'grupo-1')
 assert.deepEqual(expandirGrupos(r,['b']),['b','d'])
 assert.deepEqual(r.secoes.map(s=>s.componentes.map(c=>c.id)),p.secoes.map(s=>s.componentes.map(c=>c.id)))
 assert.deepEqual(expandirGrupos(alterarGrupo(r,['b']),['b']),['b'])
 assert.equal(colarSelecao(r,'z',copiarSelecao(r,['b'])).pagina.secoes[1].componentes.at(-1).grupoEdicao,undefined)
})
test('retângulo seleciona interseção real e não apenas bordas',async()=>{
 const {cruzaRetangulo}=await import('../../../../../../frontend/plataforma/editor/ferramentas/selecao-em-lote.ts')
 const a={left:0,top:0,right:100,bottom:100}
 assert.equal(cruzaRetangulo(a,{left:50,top:50,right:150,bottom:150}),true)
 assert.equal(cruzaRetangulo(a,{left:100,top:0,right:200,bottom:100}),false)
})
