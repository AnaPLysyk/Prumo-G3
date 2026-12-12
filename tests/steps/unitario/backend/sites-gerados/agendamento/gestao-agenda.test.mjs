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
 await registrarAgenda(app,{servico,recebimentos,nomeAutorRecebimento:async id=>id==='profissional-qa'?'Profissional QA':id==='gestor-qa'?'Gestor QA':undefined,sitePublicado:async e=>['s1','s2','desligado'].includes(e)?{id:e,config:{...c,recebimentos:e!=='desligado'}}:undefined,equipe:async(q,s)=>q.headers.authorization==='Bearer gestor-qa'&&s==='s1'?{papel:'gestor',usuarioId:'gestor-qa'}:q.headers.authorization==='Bearer profissional-qa'&&s==='s1'?{papel:'profissional',profissionalId:'p1',usuarioId:'profissional-qa'}:undefined})
 try{
 const base='/api/v1/agenda/s1/gestao/recebimentos',g={authorization:'Bearer gestor-qa'},p={authorization:'Bearer profissional-qa'}
 const dados={modalidades:['pix','credito','debito','dinheiro'],destino:'estabelecimento',diretoAutorizado:false,pix:{titular:'Estabelecimento QA',chave:'qa@example.com'},profissionais:[{id:'p1',pix:{titular:'',chave:''},comissaoBps:6000}]}
 const put=(payload,headers=g)=>app.inject({method:'PUT',url:base,headers,payload})
 assert.equal((await put(dados,p)).statusCode,404)
 assert.equal((await put({...dados,destino:'profissional'})).statusCode,400)
 assert.equal((await put({...dados,profissionais:[{...dados.profissionais[0],comissaoBps:10001}]})).statusCode,400)
 const comissao=(valor)=>({...dados,profissionais:[{...dados.profissionais[0],comissaoBps:valor}]})
 const lerComissao=async()=>(await app.inject({url:base,headers:g})).json().config.profissionais[0].comissaoBps
 for(const valor of [null,0,5000,10000,null]){
  const salvo=await put(comissao(valor));assert.equal(salvo.statusCode,200);assert.equal(salvo.json().profissionais[0].comissaoBps,valor);assert.equal(await lerComissao(),valor)
 }
 for(const valor of ['50',true,false,[5000],[],{},12.5,-1,10001,undefined]){
  const recusado=await put(comissao(valor));assert.equal(recusado.statusCode,400);assert.equal(await lerComissao(),null)
 }
 assert.equal((await put(dados)).statusCode,200)
 const antesConfig=(await repo.ler('s1')).configRecebimentos
 const semProfissionais=await put({...dados,profissionais:undefined})
 assert.equal(semProfissionais.statusCode,400);assert.match(semProfissionais.json().message,/lista de profissionais/);assert.doesNotMatch(semProfissionais.json().message,/comissão/)
 for(const chave of ['diretoAutorizado','antecipado','profissionalConfirma'])for(const valor of ['false','true',0,1,null,[],[false]]){
  const recusado=await put({...dados,[chave]:valor});assert.equal(recusado.statusCode,400);assert.deepEqual((await repo.ler('s1')).configRecebimentos,antesConfig)
 }
 assert.equal((await app.inject({url:base.replace('/s1/','/s2/'),headers:g})).statusCode,404)
 const r=await servico.solicitar('s1',c,{servicoId:'corte',profissionalId:'p1',inicio:agora+120*60000,nome:'Cliente QA',telefone:'51900000003',aceitaWhatsApp:false})
 const path='/api/v1/agenda/s1/reservas/'+r.reserva.id+'/recebimento-profissional',payload={modalidade:'credito',valorCentavos:7001,conferidoNoRecebedor:true,comprovanteId:null}
 const confirmar=(headers=p)=>app.inject({method:'POST',url:path,headers,payload})
 const cliente={'x-agendamento-token':r.token},publico='/api/v1/agenda/s1/reservas/'+r.reserva.id+'/recebimento'
 assert.equal((await app.inject({url:publico,headers:cliente})).json().modalidades.length,0)
 assert.equal((await confirmar()).statusCode,403)
 await servico.agir('s1',r.reserva.id,{papel:'gestor'},{tipo:'confirmar'},1,c)
 await servico.agir('s1',r.reserva.id,{papel:'gestor'},{tipo:'iniciar'},2,c)
 await servico.agir('s1',r.reserva.id,{papel:'gestor'},{tipo:'concluir'},3,c)
 const consulta=(await app.inject({url:publico,headers:cliente})).json()
 assert.equal(consulta.pix.chave,'qa@example.com');assert.ok(!JSON.stringify(consulta).includes('comissao'))
 assert.equal((await confirmar(cliente)).statusCode,404)
 assert.equal((await confirmar(g)).statusCode,404)
 assert.equal((await app.inject({method:'POST',url:base+'/'+r.reserva.id+'/confirmar',headers:g,payload})).statusCode,403)
 assert.equal((await app.inject({method:'POST',url:path,headers:p,payload:{modalidade:'credito',valorCentavos:7001}})).statusCode,400)
 for(const valor of [true,false,'1','7001',[7001],[],{},null,0,-1,1.5,10000001,undefined]){
  const recusado=await app.inject({method:'POST',url:path,headers:p,payload:{...payload,valorCentavos:valor}})
  assert.equal(recusado.statusCode,400);assert.equal((await repo.ler('s1')).recebimentos?.length??0,0)
 }
 for(const invalido of [{conferidoNoRecebedor:'true'},{conferidoNoRecebedor:1},{conferidoNoRecebedor:false},{comprovanteId:true},{comprovanteId:0},{comprovanteId:[]},{comprovanteId:undefined}]){
  const recusado=await app.inject({method:'POST',url:path,headers:p,payload:{...payload,...invalido}})
  assert.equal(recusado.statusCode,400);assert.equal((await repo.ler('s1')).recebimentos?.length??0,0)
 }
 const dupla=await Promise.all([confirmar(),confirmar()])
 assert.deepEqual(dupla.map(x=>x.statusCode).sort(),[200,409])
 const pago=dupla.find(x=>x.statusCode===200).json()
 assert.equal(pago.profissionalCentavos,4201);assert.equal(pago.estabelecimentoCentavos,2800);assert.equal(pago.confirmadoPor,'profissional-qa');assert.equal(pago.comprovanteId,null);assert.equal(pago.conferidoNoRecebedor,true)
 assert.equal((await app.inject({url:publico,headers:cliente})).json().confirmado.modalidade,'credito')
 assert.equal((await app.inject({url:publico.replace('/s1/','/s2/'),headers:cliente})).statusCode,404)
 assert.equal((await put({...dados,profissionais:[{...dados.profissionais[0],comissaoBps:5000}]})).statusCode,200)
 assert.equal((await app.inject({url:base,headers:g})).json().registros[0].comissaoBps,6000)
 assert.equal((await app.inject({method:'POST',url:base+'/'+pago.id+'/cancelar',headers:g,payload:{motivo:'Modalidade informada incorretamente'}})).statusCode,200)
 assert.equal((await confirmar()).statusCode,200)
 const registros=(await app.inject({url:base,headers:g})).json().registros
 assert.equal(registros.length,2);assert.ok(registros[0].canceladoEm!==undefined);assert.equal(registros[0].canceladoPor,'gestor-qa')
 assert.equal(registros.filter(x=>x.canceladoEm===undefined).length,1)
 assert.equal(registros[0].confirmadoPorNome,'Profissional QA');assert.equal(registros[0].canceladoPorNome,'Gestor QA');assert.equal(registros[0].confirmadoPor,'profissional-qa');assert.equal(registros[1].canceladoPorNome,null)
 }finally{await app.close()}
})

test('Pix antecipado, confirmação delegada e lembrete de retorno permanecem isolados',async()=>{
 const repo=new AgendaMemoria(),servico=new ServicoAgenda(repo,()=>agora),recebimentos=new RecebimentosAgenda(repo,()=>agora)
 const c={...config,recebimentos:true}
 const cfg={antecipado:true,profissionalConfirma:true,modalidades:['pix','credito'],destino:'estabelecimento',diretoAutorizado:false,pix:{titular:'Estabelecimento QA',chave:'qa@example.com'},profissionais:[{id:'p1',pix:{titular:'',chave:''},comissaoBps:5000}]}
 await recebimentos.configurar('s1',c,cfg)
 const req=await servico.solicitar('s1',c,{servicoId:'corte',profissionalId:'p1',inicio:agora+120*60000,nome:'Cliente QA',telefone:'51900000003',aceitaWhatsApp:true})
 const id=req.reserva.id,cliente={papel:'cliente',token:req.token},prof={papel:'profissional',profissionalId:'p1'}
 await servico.agir('s1',id,prof,{tipo:'confirmar'},1,c)
 assert.equal((await recebimentos.consultarCliente('s1',c,id,req.token)).pix,undefined)
 await assert.rejects(recebimentos.confirmar('s1',c,id,'p1-qa','pix',5000,'p1',{conferidoNoRecebedor:true,comprovanteId:null}),/TRANSICAO/)
 await recebimentos.escolherMomento('s1',c,id,req.token,'agora')
 assert.equal((await recebimentos.consultarCliente('s1',c,id,req.token)).pix.chave,'qa@example.com')
 assert.equal((await recebimentos.listar('s1',c)).registros.length,0)
 await assert.rejects(recebimentos.confirmar('s1',c,id,'p2-qa','pix',5000,'p2',{conferidoNoRecebedor:true,comprovanteId:null}),/NAO_ENCONTRADO/)
 await assert.rejects(recebimentos.confirmar('s1',c,id,'p1-qa','credito',5000,'p1',{conferidoNoRecebedor:true,comprovanteId:null}),/TRANSICAO/)
 await recebimentos.confirmar('s1',c,id,'p1-qa','pix',5000,'p1',{conferidoNoRecebedor:true,comprovanteId:null})
 assert.equal((await recebimentos.listar('s1',c)).atendimentos[0].estado,'confirmado')
 await servico.agir('s1',id,prof,{tipo:'iniciar'},2,c)
 await servico.agir('s1',id,prof,{tipo:'concluir'},3,c)
 assert.equal((await recebimentos.listar('s1',c)).atendimentos[0].estado,'concluido')
 await assert.rejects(servico.agir('s1',id,cliente,{tipo:'lembrar_retorno',inicio:agora+30*86400000},4,c),/TRANSICAO/)
 const retorno=await servico.agir('s1',id,prof,{tipo:'lembrar_retorno',inicio:agora+30*86400000},4,c)
 assert.equal(retorno.reserva.retorno.em,agora+30*86400000)
 await servico.agir('s1',id,prof,{tipo:'lembrar_retorno',inicio:agora+45*86400000},5,c)
 const avisos=(await repo.ler('s1')).avisos.filter(a=>a.evento==='lembrete_retorno')
 assert.equal(avisos.filter(a=>a.situacao==='pendente').length,1)
 assert.equal(avisos.filter(a=>a.situacao==='cancelado').length,1)
 assert.equal((await recebimentos.listar('s2',c)).registros.length,0)
})

test('comprovante privado: obrigatório ou opcional, revisão, confirmação e isolamento do caixa',async()=>{
 const repo=new AgendaMemoria(),servico=new ServicoAgenda(repo,()=>agora),recebimentos=new RecebimentosAgenda(repo,()=>agora)
 const c={...config,recebimentos:true}
 const cfg={antecipado:true,comprovantePix:'obrigatorio',modalidades:['pix'],destino:'estabelecimento',diretoAutorizado:false,pix:{titular:'Estabelecimento QA',chave:'qa@example.com'},profissionais:[{id:'p1',pix:{titular:'',chave:''},comissaoBps:5000}]}
 await recebimentos.configurar('s1',c,cfg)
 const req=await servico.solicitar('s1',c,{servicoId:'corte',profissionalId:'p1',inicio:agora+120*60000,nome:'Cliente QA',telefone:'51900000003',aceitaWhatsApp:false})
 const id=req.reserva.id,prof={papel:'profissional',profissionalId:'p1'}
 await servico.agir('s1',id,prof,{tipo:'confirmar'},1,c)
 await recebimentos.escolherMomento('s1',c,id,req.token,'agora')
 const revisar=(comprovanteId,conferidoNoRecebedor=true)=>recebimentos.confirmar('s1',c,id,'p1-qa','pix',5000,'p1',{conferidoNoRecebedor,comprovanteId})
 assert.equal((await recebimentos.consultarProfissional('s1',c,id,'p1')).comprovante,null)
 await assert.rejects(revisar(null),/DADOS_INVALIDOS/)
 const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ1sAAAAASUVORK5CYII='
 await assert.rejects(recebimentos.anexarComprovante('s1',c,id,req.token,'PHN2Zz48L3N2Zz4='),/DADOS_INVALIDOS/)
 await assert.rejects(recebimentos.anexarComprovante('s2',c,id,req.token,png),/NAO_ENCONTRADO/)
 await recebimentos.anexarComprovante('s1',c,id,req.token,png)
 const primeiro=(await recebimentos.consultarProfissional('s1',c,id,'p1')).comprovante
 assert.equal(primeiro.conteudo,png)
 await assert.rejects(recebimentos.consultarProfissional('s1',c,id,'p2'),/NAO_ENCONTRADO/)
 const pub=await recebimentos.consultarCliente('s1',c,id,req.token)
 assert.equal(pub.comprovanteEnviado,true)
 assert.ok(!JSON.stringify(pub).includes(png))
 assert.ok(!JSON.stringify(await recebimentos.listar('s1',c)).includes(png))
 assert.equal((await recebimentos.listar('s1',c)).registros.length,0)
 await recebimentos.anexarComprovante('s1',c,id,req.token,png)
 await assert.rejects(revisar(primeiro.id),/REVISAO_CONFLITANTE/)
 const atual=(await recebimentos.consultarProfissional('s1',c,id,'p1')).comprovante
 await assert.rejects(revisar(atual.id,false),/DADOS_INVALIDOS/)
 await assert.rejects(recebimentos.confirmar('s1',c,id,'gestor-qa','pix',5000),/NAO_ENCONTRADO/)
 const lancamento=await revisar(atual.id)
 assert.equal(lancamento.comprovanteId,atual.id);assert.equal(lancamento.confirmadoPor,'p1-qa')
 assert.equal((await recebimentos.listar('s1',c)).registros.length,1)
 await assert.rejects(revisar(atual.id),/REVISAO_CONFLITANTE/)
 assert.equal((await recebimentos.listar('s2',c)).registros.length,0)
})

test('gestor consulta histórico diário com comprovante privado e arquiva sem apagar caixa',async()=>{
 const app=Fastify(),repo=new AgendaMemoria(),servico=new ServicoAgenda(repo,()=>agora),gestao=new GestaoAgenda(repo,()=>agora),recebimentos=new RecebimentosAgenda(repo,()=>agora)
 const c={...config,recebimentos:true,servicos:[{id:'corte',nome:'Corte QA',duracao:30,precoCentavos:5000}]}
 await registrarAgenda(app,{servico,gestao,recebimentos,sitePublicado:async e=>['s1','s2'].includes(e)?{id:e,config:c}:undefined,inicioHistorico:async()=>({em:agora-60*86400000,origem:'compra'}),equipe:async(q,s)=>q.headers.authorization==='Bearer gestor-qa'&&s==='s1'?{papel:'gestor',usuarioId:'gestor-qa'}:q.headers.authorization==='Bearer profissional-qa'&&s==='s1'?{papel:'profissional',profissionalId:'p1',usuarioId:'profissional-qa'}:undefined})
 try{
 const cfg={antecipado:true,comprovantePix:'obrigatorio',modalidades:['pix'],destino:'estabelecimento',diretoAutorizado:false,pix:{titular:'Estabelecimento QA',chave:'qa@example.com'},profissionais:[{id:'p1',pix:{titular:'',chave:''},comissaoBps:5000}]}
 await recebimentos.configurar('s1',c,cfg)
 const req=await servico.solicitar('s1',c,{servicoId:'corte',profissionalId:'p1',inicio:agora+120*60000,nome:'Cliente QA',telefone:'51900000003',aceitaWhatsApp:false})
 const id=req.reserva.id,prof={papel:'profissional',profissionalId:'p1',usuarioId:'profissional-qa'}
 const g={authorization:'Bearer gestor-qa'},p={authorization:'Bearer profissional-qa'},cliente={'x-agendamento-token':req.token}
 const base='/api/v1/agenda/s1/gestao',detalhes=base+'/reservas/'+id
 const arquivar=(revisao,headers=g)=>app.inject({method:'POST',url:detalhes+'/arquivar',headers,payload:{revisao,motivo:'Organização do histórico'}})
 assert.equal((await app.inject({url:base+'/inicio-historico',headers:g})).json().inicio.origem,'compra')
 assert.equal((await app.inject({url:detalhes,headers:cliente})).statusCode,404)
 assert.equal((await app.inject({url:detalhes,headers:p})).statusCode,404)
 assert.equal((await app.inject({url:detalhes.replace('/s1/','/s2/'),headers:g})).statusCode,404)
 assert.equal((await arquivar(1)).statusCode,403)
 await servico.agir('s1',id,prof,{tipo:'confirmar'},1,c)
 await recebimentos.escolherMomento('s1',c,id,req.token,'agora')
 const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ1sAAAAASUVORK5CYII='
 await recebimentos.anexarComprovante('s1',c,id,req.token,png)
 const antes=(await app.inject({url:detalhes,headers:g})).json()
 assert.equal(antes.comprovante.conteudo,png);assert.equal(antes.valorAgendadoCentavos,5000)
 assert.equal(antes.eventos.find(x=>x.evento==='confirmado').usuarioId,'profissional-qa')
 assert.ok(!(await app.inject({url:base,headers:g})).body.includes(png))
 assert.ok(!(await app.inject({url:'/api/v1/agenda/s1/reservas/'+id,headers:cliente})).body.includes('profissional-qa'))
 await recebimentos.confirmar('s1',c,id,'profissional-qa','pix',5000,'p1',{conferidoNoRecebedor:true,comprovanteId:antes.comprovante.id})
 await servico.agir('s1',id,prof,{tipo:'iniciar'},2,c)
 await servico.agir('s1',id,prof,{tipo:'concluir'},3,c)
 assert.equal((await arquivar(4,p)).statusCode,404)
 assert.equal((await arquivar(3)).statusCode,409)
 const a=await arquivar(4);assert.equal(a.statusCode,200)
 const doc=a.json();assert.equal(doc.arquivamento.usuarioId,'gestor-qa');assert.equal(doc.arquivamento.em,agora)
 assert.equal(doc.comprovante.conteudo,png);assert.equal(doc.recebimentos.length,1)
 assert.equal(doc.recebimentos[0].valorCentavos,5000)
 assert.equal((await arquivar(5)).statusCode,409)
 const lista=(await app.inject({url:base,headers:g})).json()
 assert.equal(lista.reservas[0].arquivado,true);assert.equal(lista.reservas[0].pago,true)
 assert.equal((await recebimentos.listar('s1',c)).registros[0].canceladoEm,undefined)
 }finally{await app.close()}
})
