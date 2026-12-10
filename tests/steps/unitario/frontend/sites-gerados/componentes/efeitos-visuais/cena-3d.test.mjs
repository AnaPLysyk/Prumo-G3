import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FORMAS_3D,normalizarCena3D,objetoEfetivo3D} from '../../../../../../../frontend/compartilhado/recursos-3d/cena-3d.ts'
import {criarComponente,TIPOS_DE_COMPONENTE} from '../../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
test('cena 3D possui padrão válido e limites de recursos',()=>{
 const c=normalizarCena3D({forma:'desconhecida',cor:'javascript:',quantidade:100,metal:-1,distancia:Infinity,interativo:false})
 assert.equal(c.forma,'cubo');assert.equal(c.cor,'#005862');assert.equal(c.quantidade,5);assert.equal(c.metal,0);assert.equal(c.distancia,6);assert.equal(c.interativo,false)
 for(const forma of FORMAS_3D)assert.equal(normalizarCena3D({forma}).forma,forma)
 const novo=criarComponente('cena-3d');assert.equal(novo.exemplo,false);assert.deepEqual(novo.cena3d,normalizarCena3D(undefined));assert.ok(TIPOS_DE_COMPONENTE.includes(novo.tipo))
})

test('objetos 3D herdam a cena e preservam apenas sobrescritas válidas',()=>{
 const c=normalizarCena3D({forma:'anel',cor:'#704080',quantidade:3,objetos:[{}, {forma:'esfera',cor:'#123456',x:99,metal:-10,escala:0,giro:Infinity},{cor:'javascript:',forma:'invalida'}]})
 assert.equal(objetoEfetivo3D(c,0).forma,'anel')
 assert.deepEqual(c.objetos[1],{forma:'esfera',cor:'#123456',metal:0,x:4,escala:.2})
 assert.deepEqual(c.objetos[2],{})
 assert.equal(objetoEfetivo3D(c,2).cor,'#704080')
 assert.equal(objetoEfetivo3D(c,1).forma,'esfera')
 assert.equal(normalizarCena3D({objetos:Array.from({length:9},()=>({}))}).objetos.length,5)
})
