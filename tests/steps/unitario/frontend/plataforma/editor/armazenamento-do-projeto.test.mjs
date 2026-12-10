import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const codigo=readFileSync(new URL('../../../../../../frontend/compartilhado/prototipo/armazenamento-do-projeto.js',import.meta.url),'utf8')
const chave='ana_portfolio_ai_contexts_v1'
function fixture(){
 const dados=new Map()
 const storage={get length(){return dados.size},key:i=>[...dados.keys()][i]??null,getItem:k=>dados.get(k)??null,setItem:(k,v)=>dados.set(k,String(v)),removeItem:k=>dados.delete(k)}
 const abrir=(endereco,modo='ia')=>{const window={location:{search:'?portfolio='+encodeURIComponent(endereco)+'&modo='+modo,pathname:'/prototipo.html'},localStorage:storage};vm.runInNewContext(codigo,{window,URLSearchParams});return window.__portfolioStorage}
 return {storage,abrir}
}
test('assistentes de projetos diferentes não herdam nem apagam configurações',()=>{
 const {storage,abrir}=fixture(),a=abrir('projeto-a'),b=abrir('projeto-b')
 storage.setItem(chave,'legado-global')
 a.setItem(chave,'A')
 assert.equal(b.getItem(chave),null)
 b.setItem(chave,'B')
 assert.equal(a.getItem(chave),'A')
 assert.equal(b.getItem(chave),'B')
 assert.equal(a.length,1)
 assert.equal(a.key(0),chave)
 a.removeItem(chave)
 assert.equal(b.getItem(chave),'B')
 assert.equal(storage.getItem(chave),'legado-global')
 assert.equal(abrir('projeto-b').getItem(chave),'B')
})
test('o visitante não lê o cache privado do editor e tema geral é preservado',()=>{
 const {abrir}=fixture(),a=abrir('projeto-a'),publico=abrir('projeto-a','publico')
 a.setItem(chave,'Privado')
 a.setItem('prumo-tema','escuro')
 assert.equal(publico.getItem(chave),null)
 assert.equal(publico.getItem('prumo-tema'),'escuro')
})
