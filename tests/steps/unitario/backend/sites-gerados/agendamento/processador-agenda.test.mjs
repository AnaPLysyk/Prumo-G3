import test from 'node:test'
import assert from 'node:assert/strict'
import {AgendaMemoria} from '../../../../../../backend/sites-gerados/agendamento/repositorio.ts'
import {ServicoAgenda} from '../../../../../../backend/sites-gerados/agendamento/servico.ts'
import {GestaoAgenda} from '../../../../../../backend/sites-gerados/agendamento/gestao.ts'
import {ProcessadorAgenda} from '../../../../../../backend/sites-gerados/agendamento/processador.ts'
const inicial=Date.UTC(2026,11,7,12),inicio=inicial+120*60000
const cliente='5551900000001',profissional='5551900000002'
const config={servicos:[{id:'corte',duracao:30}],profissionais:[{id:'p1',aceitaWhatsApp:true}],abertura:'09:00',fechamento:'19:00',dias:[1,2,3,4,5,6],intervalo:15,lembretes:[60,15]}
async function fixture(){
 let agora=inicial
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>agora),g=new GestaoAgenda(repo)
 await g.configurar('s1',{comercial:'',profissionais:[{id:'p1',telefone:profissional,aceitaWhatsApp:true}],lembretes:[60,15]},['p1'])
 const criado=await s.solicitar('s1',config,{servicoId:'corte',profissionalId:'p1',inicio,nome:'QA',telefone:cliente,aceitaWhatsApp:true})
 const envios=[]
 const transporte=async(url,opts)=>{envios.push(JSON.parse(opts.body));return Response.json({messages:[{id:'wamid.fixture.'+envios.length}]})}
 const modelos=Object.fromEntries(['agendado','confirmado','lembrete','cancelado','atraso','mensagem'].map(e=>[e,{cliente:e+'_cliente',profissional:e+'_profissional'}]))
 const cfg={provedor:{versao:'v27.0',telefoneId:'123456789',token:'fixture'},chaveLinks:'chave-exclusiva-de-teste-com-mais-de-32-caracteres',modelos,destinatariosPermitidos:[cliente,profissional]}
 const worker=new ProcessadorAgenda(repo,cfg,transporte,()=>agora)
 return {repo,s,g,criado,envios,worker,cfg,transporte,tempo:t=>agora=t}
}
test('processador envia modelos distintos, link de cliente funciona e original permanece válido',async()=>{
 const {repo,s,criado,envios,worker}=await fixture()
 assert.equal((await worker.processar('s1')).length,2)
 assert.equal(envios.length,2)
 const c=envios.find(e=>e.to===cliente),p=envios.find(e=>e.to===profissional)
 assert.equal(c.template.name,'agendado_cliente');assert.equal(p.template.name,'agendado_profissional')
 assert.equal(p.template.components.some(x=>x.type==='button'),false)
 const [id,token]=c.template.components.find(x=>x.type==='button').parameters[0].text.split('.')
 assert.equal(id,criado.reserva.id)
 assert.equal((await s.consultar('s1',id,{papel:'cliente',token})).reserva.id,id)
 assert.equal((await s.consultar('s1',id,{papel:'cliente',token:criado.token})).reserva.id,id)
 assert.ok(!JSON.stringify(await repo.ler('s1')).includes(token))
 assert.equal((await worker.processar('s1')).length,0)
})
test('lembrete respeita horário e cancelamento; nenhum envio fora da lista autorizada',async()=>{
 const {s,criado,envios,worker,tempo}=await fixture()
 await worker.processar('s1')
 const id=criado.reserva.id
 await s.agir('s1',id,{papel:'gestor'},{tipo:'confirmar'},1,config)
 await worker.processar('s1')
 assert.equal((await worker.processar('s1')).length,0)
 tempo(inicio-60*60000);assert.equal((await worker.processar('s1')).length,2)
 await s.agir('s1',id,{papel:'gestor'},{tipo:'cancelar'},2,config)
 await worker.processar('s1')
 tempo(inicio-15*60000);assert.equal((await worker.processar('s1')).length,0)
 assert.equal(envios.filter(e=>e.template.name.startsWith('lembrete')).length,2)
 assert.ok(envios.every(e=>[cliente,profissional].includes(e.to)))
})
test('troca de telefone ou destinatário fora da lista impede vazamento de atendimento anterior',async()=>{
 const {repo,g,worker,envios}=await fixture()
 await g.configurar('s1',{comercial:'',profissionais:[{id:'p1',telefone:'51900000003',aceitaWhatsApp:true}],lembretes:[60]},['p1'])
 await worker.processar('s1')
 assert.deepEqual(envios.map(e=>e.to),[cliente])
 assert.ok((await repo.ler('s1')).avisos.filter(a=>a.destinatario==='profissional').every(a=>a.situacao==='cancelado'))
})
test('destinatário não autorizado é bloqueado sem chamar transporte',async()=>{
 const {repo,cfg,transporte,envios}=await fixture()
 const worker=new ProcessadorAgenda(repo,{...cfg,destinatariosPermitidos:[]},transporte,()=>inicial)
 await worker.processar('s1')
 assert.equal(envios.length,0)
 assert.ok((await repo.ler('s1')).avisos.every(a=>a.situacao==='bloqueado'))
})
