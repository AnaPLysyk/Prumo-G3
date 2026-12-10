import {test} from 'node:test'
import assert from 'node:assert/strict'
import {calcularAlinhamento,alinharElementos} from '../../../../../../frontend/plataforma/editor/ferramentas/alinhamento-de-elementos.ts'
const caixas=[{id:'a',left:0,right:20,top:10,bottom:30},{id:'b',left:40,right:60,top:20,bottom:40},{id:'c',left:100,right:130,top:30,bottom:50}]
test('alinhamento pelas seis bordas e centros usa caixas reais',()=>{
 assert.deepEqual([...calcularAlinhamento(caixas,'esquerda').values()].map(x=>x.dx),[0,-40,-100])
 assert.deepEqual([...calcularAlinhamento(caixas,'direita').values()].map(x=>x.dx),[110,70,0])
 assert.deepEqual([...calcularAlinhamento(caixas,'centro-x').values()].map(x=>x.dx),[55,15,-50])
 assert.deepEqual([...calcularAlinhamento(caixas,'topo').values()].map(x=>x.dy),[0,-10,-20])
 assert.deepEqual([...calcularAlinhamento(caixas,'base').values()].map(x=>x.dy),[20,10,0])
 assert.deepEqual([...calcularAlinhamento(caixas,'centro-y').values()].map(x=>x.dy),[10,0,-10])
})
test('distribui intervalos iguais e não sobrepõe caixas quando não há espaço',()=>{
 assert.deepEqual([...calcularAlinhamento(caixas,'distribuir-x').values()].map(x=>x.dx),[0,10,0])
 assert.equal(calcularAlinhamento(caixas.slice(0,2),'distribuir-x').size,0)
 assert.equal(calcularAlinhamento(caixas.map(c=>({...c,left:0,right:20})),'distribuir-x').size,0)
})
test('atualiza o documento em lote com escala e preserva conteúdo, rejeita seção diferente',()=>{
 const p={secoes:[{id:'s',componentes:caixas.map(c=>({id:c.id,titulo:c.id,estilo:{}}))}]}
 const r=alinharElementos(p,['a','b','c'],caixas,'esquerda',2)
 assert.deepEqual(r.secoes[0].componentes.map(c=>c.estilo.deslocamentoX),[0,-20,-50])
 assert.deepEqual(r.secoes[0].componentes.map(c=>c.titulo),['a','b','c'])
 assert.equal(p.secoes[0].componentes[0].estilo.posicaoLivre,undefined)
 assert.equal(alinharElementos({secoes:[{id:'s',componentes:[p.secoes[0].componentes[0]]},{id:'t',componentes:p.secoes[0].componentes.slice(1)}]},['a','b','c'],caixas,'esquerda'),null)
})
