import test from 'node:test'
import assert from 'node:assert/strict'
import Fastify from 'fastify'
import {AgendaMemoria} from '../../../../../../backend/sites-gerados/agendamento/repositorio.ts'
import {ServicoAgenda} from '../../../../../../backend/sites-gerados/agendamento/servico.ts'
import {GestaoAgenda} from '../../../../../../backend/sites-gerados/agendamento/gestao.ts'
import {RecebimentosAgenda} from '../../../../../../backend/sites-gerados/agendamento/recebimentos.ts'
import {registrarAgenda} from '../../../../../../backend/sites-gerados/agendamento/controlador.ts'
const agora=Date.UTC(2026,11,7,12)
const config={servicos:[{id:'corte',duracao:30}],profissionais:[{id:'p1',aceitaWhatsApp:true}],abertura:'09:00',fechamento:'19:00',dias:[1,2,3,4,5,6],intervalo:15,lembretes:[60,15]}
const privada={comercial:'51900000001',profissionais:[{id:'p1',telefone:'51900000002',aceitaWhatsApp:true}],lembretes:[60,15,60]}
test('gestão mantém números privados, autoriza apenas dono, e rejeita telefone incompleto',async()=>{
 const app=Fastify(),repo=new AgendaMemoria(),gestao=new GestaoAgenda(repo),servico=new ServicoAgenda(repo,()=>agora)
 await registrarAgenda(app,{servico,gestao,sitePublicado:async e=>['s1','s2'].includes(e)?{id:e,config}:undefined,equipe:async(q,s)=>q.headers.authorization==='Bearer gestor-qa'&&s==='s1'?{papel:'gestor'}:undefined})
 try{
 const g={authorization:'Bearer gestor-qa'},url='/api/v1/agenda/s1/gestao',put=(payload,headers=g)=>app.inject({method:'PUT',url:url+'/configuracao',headers,payload})
 assert.equal((await app.inject({url})).statusCode,404)
 assert.equal((await app.inject({url:url.replace('/s1/','/s2/'),headers:g})).statusCode,404)
 assert.equal((await put(privada,{})).statusCode,404)
 assert.equal((await put({...privada,comercial:'5190000000'})).statusCode,400)
 assert.equal((await put({...privada,profissionais:[{...privada.profissionais[0],id:'outro'}]})).statusCode,400)
 assert.equal((await put(privada)).statusCode,200)
 const l=await app.inject({url,headers:g});assert.equal(l.statusCode,200);assert.equal(l.headers['cache-control'],'no-store')
 assert.deepEqual(l.json().config.lembretes,[60,15])
 assert.equal(l.json().config.profissionais[0].telefone,'5551900000002')
 const r=await servico.solicitar('s1',config,{servicoId:'corte',profissionalId:'p1',inicio:agora+120*60000,nome:'Cliente QA',telefone:'51900000003',aceitaWhatsApp:true})
 const cliente=await app.inject({url:'/api/v1/agenda/s1/reservas/'+r.reserva.id,headers:{'x-agendamento-token':r.token}})
 assert.equal(cliente.statusCode,200);assert.ok(!cliente.body.includes('5551900000002'));assert.ok(!cliente.body.includes('5551900000003'));assert.ok(!cliente.body.includes('configPrivada'))
 const list=await app.inject({url,headers:g})
 assert.ok(!list.body.includes(r.token));assert.ok(!list.body.includes('5551900000003'))
 assert.equal(list.json().reservas.length,1)
 const desativado={...privada,profissionais:[{...privada.profissionais[0],aceitaWhatsApp:false}]}
 assert.equal((await put(desativado)).statusCode,200)
 assert.equal((await repo.ler('s1')).reservas[0].reserva.profissionalAceitaWhatsApp,false)
 assert.ok((await repo.ler('s1')).avisos.filter(a=>a.destinatario==='profissional').every(a=>a.situacao==='cancelado'))
 }finally{await app.close()}
})

test('recebimentos manuais: habilitação por site, autorização, modalidades, comissão, duplicidade e correção auditável',async()=>{
 const app=Fastify(),repo=new AgendaMemoria(),servico=new ServicoAgenda(repo,()=>agora),recebimentos=new RecebimentosAgenda(repo,()=>agora)
 const c={...config,recebimentos:true}
 await registrarAgenda(app,{servico,recebimentos,sitePublicado:async e=>['s1','s2','desligado'].includes(e)?{id:e,config:{...c,recebimentos:e!=='desligado'}}:undefined,equipe:async(q,s)=>q.headers.authorization==='Bearer gestor-qa'&&s==='s1'?{papel:'gestor',usuarioId:'gestor-qa'}:q.headers.authorization==='Bearer profissional-qa'&&s==='s1'?{papel:'profissional',profissionalId:'p1'}:undefined})
 try{
 const base='/api/v1/agenda/s1/gestao/recebimentos',g={authorization:'Bearer gestor-qa'},p={authorization:'Bearer profissional-qa'}
 const dados={modalidades:['pix','credito','debito','dinheiro'],destino:'estabelecimento',diretoAutorizado:false,pix:{titular:'Estabelecimento QA',chave:'qa@example.com'},profissionais:[{id:'p1',pix:{titular:'',chave:''},comissaoBps:6000}]}
 const put=(payload,headers=g)=>app.inject({method:'PUT',url:base,headers,payload})
 assert.equal((await put(dados,p)).statusCode,404)
 assert.equal((await put({...dados,destino:'profissional'})).statusCode,400)
 assert.equal((await put({...dados,profissionais:[{...dados.profissionais[0],comissaoBps:10001}]})).statusCode,400)
 assert.equal((await put(dados)).statusCode,200)
 assert.equal((await app.inject({url:base.replace('/s1/','/s2/'),headers:g})).statusCode,404)
 const r=await servico.solicitar('s1',c,{servicoId:'corte',profissionalId:'p1',inicio:agora+120*60000,nome:'Cliente QA',telefone:'51900000003',aceitaWhatsApp:false})
 const path=base+'/'+r.reserva.id+'/confirmar',payload={modalidade:'credito',valorCentavos:7001}
 const confirmar=(headers=g)=>app.inject({method:'POST',url:path,headers,payload})
 const cliente={'x-agendamento-token':r.token},publico='/api/v1/agenda/s1/reservas/'+r.reserva.id+'/recebimento'
 assert.equal((await app.inject({url:publico,headers:cliente})).json().modalidades.length,0)
 assert.equal((await confirmar()).statusCode,403)
 await servico.agir('s1',r.reserva.id,{papel:'gestor'},{tipo:'confirmar'},1,c)
 await servico.agir('s1',r.reserva.id,{papel:'gestor'},{tipo:'iniciar'},2,c)
 await servico.agir('s1',r.reserva.id,{papel:'gestor'},{tipo:'concluir'},3,c)
 const consulta=(await app.inject({url:publico,headers:cliente})).json()
 assert.equal(consulta.pix.chave,'qa@example.com');assert.ok(!JSON.stringify(consulta).includes('comissao'))
 assert.equal((await confirmar(cliente)).statusCode,404)
 assert.equal((await confirmar(p)).statusCode,404)
 const dupla=await Promise.all([confirmar(),confirmar()])
 assert.deepEqual(dupla.map(x=>x.statusCode).sort(),[200,409])
 const pago=dupla.find(x=>x.statusCode===200).json()
 assert.equal(pago.profissionalCentavos,4201);assert.equal(pago.estabelecimentoCentavos,2800);assert.equal(pago.confirmadoPor,'gestor-qa')
 assert.equal((await app.inject({url:publico,headers:cliente})).json().confirmado.modalidade,'credito')
 assert.equal((await app.inject({url:publico.replace('/s1/','/s2/'),headers:cliente})).statusCode,404)
 assert.equal((await put({...dados,profissionais:[{...dados.profissionais[0],comissaoBps:5000}]})).statusCode,200)
 assert.equal((await app.inject({url:base,headers:g})).json().registros[0].comissaoBps,6000)
 assert.equal((await app.inject({method:'POST',url:base+'/'+pago.id+'/cancelar',headers:g,payload:{motivo:'Modalidade informada incorretamente'}})).statusCode,200)
 assert.equal((await confirmar()).statusCode,200)
 const registros=(await app.inject({url:base,headers:g})).json().registros
 assert.equal(registros.length,2);assert.ok(registros[0].canceladoEm!==undefined);assert.equal(registros[0].canceladoPor,'gestor-qa')
 assert.equal(registros.filter(x=>x.canceladoEm===undefined).length,1)
 }finally{await app.close()}
})
