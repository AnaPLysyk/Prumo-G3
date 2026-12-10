import test from 'node:test'
import assert from 'node:assert/strict'
import {AgendaMemoria} from '../../../../../../backend/sites-gerados/agendamento/repositorio.ts'
import {ServicoAgenda} from '../../../../../../backend/sites-gerados/agendamento/servico.ts'
import {FilaAgenda} from '../../../../../../backend/sites-gerados/agendamento/fila.ts'
const inicial=Date.UTC(2026,11,7,12), inicio=inicial+120*60000
const config={servicos:[{id:'corte',duracao:30}],profissionais:[{id:'p1',aceitaWhatsApp:true}],abertura:'09:00',fechamento:'19:00',dias:[1,2,3,4,5,6],intervalo:15,lembretes:[60,15]}
const pedido={servicoId:'corte',profissionalId:'p1',inicio,nome:'Cliente teste',telefone:'5551900000000',aceitaWhatsApp:true}
async function fixture(){
 let agora=inicial
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>agora),f=new FilaAgenda(repo,()=>agora)
 const x=await s.solicitar('s1',config,pedido)
 const gestor={papel:'gestor'},cliente={papel:'cliente',token:x.token}
 const id=x.reserva.id
 return {repo,s,f,id,gestor,cliente,mudarTempo:t=>agora=t}
}
async function consumir(f){
 const encontrados=[]
 for(let i=0;i<30;i++){
  const e=await f.reservar('s1');if(!e)break
  encontrados.push(e);assert.equal(await f.registrarResultado('s1',e.aviso.chave,e.tentativa,{estado:'aceito',idProvedor:'fixture-'+i}),true)
 }
 return encontrados
}
test('workers concorrentes reservam avisos distintos e não repetem envio aceito',async()=>{
 const {repo,f}=await fixture()
 const entregas=await Promise.all([f.reservar('s1'),f.reservar('s1'),f.reservar('s1')])
 const validas=entregas.filter(Boolean)
 assert.equal(validas.length,2)
 assert.equal(new Set(validas.map(e=>e.aviso.chave)).size,2)
 const e=validas[0]
 assert.equal(await f.registrarResultado('s1',e.aviso.chave,'tentativa-invalida',{estado:'aceito',idProvedor:'x'}),false)
 assert.equal(await f.registrarResultado('s1',e.aviso.chave,e.tentativa,{estado:'aceito',idProvedor:'fixture'}),true)
 assert.equal(await f.registrarResultado('s1',e.aviso.chave,e.tentativa,{estado:'aceito',idProvedor:'repetido'}),false)
 assert.equal(await f.reservar('s1'),undefined)
 assert.equal((await repo.ler('s1')).avisos.find(a=>a.chave===e.aviso.chave).idProvedor,'fixture')
})
test('lembretes não são enviados antes da hora nem duplicados por mensagens',async()=>{
 const {s,f,id,gestor,cliente,mudarTempo}=await fixture()
 await consumir(f)
 await s.agir('s1',id,gestor,{tipo:'confirmar'},1,config)
 await consumir(f)
 assert.equal(await f.reservar('s1'),undefined)
 await s.agir('s1',id,cliente,{tipo:'mensagem',texto:'Tudo certo'},2,config)
 const mensagem=await f.reservar('s1')
 assert.equal(mensagem.evento.texto,'Tudo certo')
 await f.registrarResultado('s1',mensagem.aviso.chave,mensagem.tentativa,{estado:'aceito',idProvedor:'msg'})
 mudarTempo(inicio-60*60000)
 const lembretes=await consumir(f)
 assert.equal(lembretes.length,2);assert.ok(lembretes.every(e=>e.aviso.antecedencia===60))
 assert.equal(await f.reservar('s1'),undefined)
})
test('cancelamento interrompe lembretes e entrega apenas aviso de encerramento',async()=>{
 const {s,f,id,gestor,mudarTempo}=await fixture()
 await consumir(f);await s.agir('s1',id,gestor,{tipo:'confirmar'},1,config);await consumir(f)
 await s.agir('s1',id,gestor,{tipo:'cancelar'},2,config)
 mudarTempo(inicio-15*60000)
 const entregas=await consumir(f)
 assert.equal(entregas.length,2);assert.ok(entregas.every(e=>e.aviso.evento==='cancelado'))
})
test('worker interrompido não reenvia mensagem de resultado incerto',async()=>{
 const {repo,f,mudarTempo}=await fixture()
 const e=await f.reservar('s1')
 await consumir(f)
 mudarTempo(inicial+61000)
 assert.equal(await f.reservar('s1'),undefined)
 const av=(await repo.ler('s1')).avisos.find(a=>a.chave===e.aviso.chave)
 assert.equal(av.situacao,'incerto')
})
