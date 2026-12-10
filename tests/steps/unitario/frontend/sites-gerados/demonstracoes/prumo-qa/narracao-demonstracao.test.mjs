import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {join} from 'node:path'
const base='frontend/sites-gerados/demonstracoes/prumo-qa'
const source=readFileSync(join(base,'jogador.js'),'utf8')
const match=source.match(/window.PRUMO_ROTEIRO_REAL=(.*?);window.PRUMO_CAPITULOS_REAL=(.*?);/)
const roteiro=JSON.parse(match[1]), capitulos=JSON.parse(match[2])
const pasta=join(base,'midia/narracao-cadu')
const hash=t=>{let h=0x811c9dc5;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16).padStart(8,'0')}
test('roteiro de produto: 219 falas independentes, 16 capitulos e legendas sincronizadas',()=>{
 assert.equal(roteiro.length,219);assert.equal(capitulos.length,16)
 assert.equal(new Set(roteiro.map(p=>p.texto)).size,219)
 for(const p of roteiro){assert.ok(p.texto.length>=35);assert.equal(p.legenda,p.texto);assert.doesNotMatch(p.texto,/sou a Ana|criadora do Prumo|obrigada por ficar|agora o meu agente/i);assert.ok(Number.isInteger(p.cap)&&p.cap>=0&&p.cap<16)}
 assert.equal(new Set(roteiro.map(p=>p.cap)).size,16)
})
test('todas as falas possuem audio MP3 neural local com hash do texto atualizado',()=>{
 const arquivos=readdirSync(pasta).filter(n=>n.endsWith('.mp3'))
 assert.equal(arquivos.length,219)
 for(const p of roteiro){const b=readFileSync(join(pasta,hash(p.texto)+'.mp3'));assert.ok(b.length>1000);assert.ok(b.toString('ascii',0,3)==='ID3'||(b[0]===0xff&&(b[1]&0xe0)===0xe0),'Cabeçalho MP3 inválido')}
})
