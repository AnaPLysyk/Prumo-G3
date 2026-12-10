import {test} from 'node:test'
import assert from 'node:assert/strict'
import {serieDeHoras,serieDeDias} from '../../../../../../frontend/plataforma/administracao/desempenho/GraficosDeDesempenho.tsx'
const dados={acessos:8,origens:[],horas:[{hora:23,acessos:3},{hora:0,acessos:1},{hora:1,acessos:4}],dias:[{dia:'2026-12-05',acessos:8}]}
test('horarios do grafico respeitam turno noturno e faixas parciais',()=>{
 assert.deepEqual(serieDeHoras(dados,['22:30','02:15']),[
  {rotulo:'22h',valor:0},{rotulo:'23h',valor:3},{rotulo:'00h',valor:1},{rotulo:'01h',valor:4},{rotulo:'02h',valor:0}
 ])
 assert.equal(serieDeHoras(dados).length,24)
 assert.deepEqual(serieDeHoras(dados,['00:10','00:30']),[{rotulo:'00h',valor:1}])
})
test('periodo de trinta dias preenche lacunas com zero e preserva totais reais',()=>{
 const pontos=serieDeDias(dados,'2026-12-05',30)
 assert.equal(pontos.length,30)
 assert.deepEqual(pontos[0],{rotulo:'06/11',valor:0})
 assert.deepEqual(pontos[29],{rotulo:'05/12',valor:8})
 assert.equal(pontos.reduce((n,p)=>n+p.valor,0),8)
})
