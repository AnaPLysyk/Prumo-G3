import test from 'node:test'
import assert from 'node:assert/strict'
import { emitirAcesso, validarAcesso, linkConversa } from '../../../../../../backend/sites-gerados/agendamento/acesso-conversa.ts'
const agora=Date.UTC(2026,11,6), fim=agora+3600000
test('link usa token aleatório e guarda somente hash',()=>{
 const a=emitirAcesso('s1','r1',agora,fim), b=emitirAcesso('s1','r1',agora,fim)
 assert.notEqual(a.token,b.token);assert.notEqual(a.acesso.hash,a.token)
 assert.equal(validarAcesso(a.acesso,a.token,'s1','r1',agora),true)
 const url=new URL(linkConversa('https://exemplo.test/gunzel',a.token))
 assert.equal(url.search,'');assert.equal(url.hash,'#atendimento='+a.token)
})
test('acesso não permite troca de site, reserva, token ou acesso expirado',()=>{
 const {token,acesso}=emitirAcesso('s1','r1',agora,fim)
 assert.equal(validarAcesso(acesso,token,'s2','r1',agora),false)
 assert.equal(validarAcesso(acesso,token,'s1','r2',agora),false)
 assert.equal(validarAcesso(acesso,token.slice(1),'s1','r1',agora),false)
 assert.equal(validarAcesso(acesso,token,'s1','r1',fim),false)
 assert.equal(validarAcesso({...acesso,revogado:true},token,'s1','r1',agora),false)
 assert.throws(()=>linkConversa('http://exemplo.test',token),/LINK_INVALIDO/)
})
