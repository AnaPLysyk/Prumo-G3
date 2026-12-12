import test from 'node:test'
import assert from 'node:assert/strict'
import {AgendaMemoria} from '../../../../../../backend/sites-gerados/agendamento/repositorio.ts'
import {ServicoAgenda} from '../../../../../../backend/sites-gerados/agendamento/servico.ts'
const t=Date.UTC(2026,11,7,13),slot=t+30*60000
const c={servicos:[{id:'corte',duracao:30}],profissionais:[{id:'p1',aceitaWhatsApp:true},{id:'p2',aceitaWhatsApp:true}],abertura:'09:00',fechamento:'19:00',dias:[1,2,3,4,5,6],intervalo:15,lembretes:[15]}
const gestor={papel:'gestor'},p1={papel:'profissional',profissionalId:'p1'}
const pedido={servicoId:'corte',profissionalId:'p1',nome:'Cliente A',telefone:'5551900000000',aceitaWhatsApp:true,espera:60}
test('fila persistente: cancelamento oferta por chegada, aceite bloqueia e audita',async()=>{
 let now=t
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>now),outro=new ServicoAgenda(repo,()=>now)
 const reserva=await s.solicitar('s1',c,{...pedido,inicio:slot})
 const a=await s.solicitarEncaixe('s1',c,{...pedido,telefone:'5551900000001'})
 now+=1000
 const b=await outro.solicitarEncaixe('s1',c,{...pedido,telefone:'5551900000002'})
 const cliente={papel:'cliente',token:a.token}
 await assert.rejects(s.consultar('s2',a.reserva.id,cliente),/NAO_ENCONTRADO/)
 await assert.rejects(s.consultar('s1',a.reserva.id,{papel:'profissional',profissionalId:'p2'}),/NAO_ENCONTRADO/)
 await assert.rejects(s.agir('s1',a.reserva.id,cliente,{tipo:'oferecer_encaixe'},1,c),/TRANSICAO/)
 await s.agir('s1',reserva.reserva.id,gestor,{tipo:'cancelar'},1,c)
 const oferta=await outro.consultar('s1',a.reserva.id,cliente)
 assert.equal(oferta.reserva.estado,'encaixe_ofertado')
 assert.equal(oferta.reserva.inicio,slot)
 assert.equal((await s.consultar('s1',b.reserva.id,gestor)).reserva.estado,'aguardando_encaixe')
 assert.equal((await s.horarios('s1',c,'corte','p1',[slot]))[0].disponivel,false)
 await assert.rejects(s.agir('s1',a.reserva.id,p1,{tipo:'aceitar_encaixe'},2,c),/TRANSICAO/)
 const final=await outro.agir('s1',a.reserva.id,cliente,{tipo:'aceitar_encaixe'},2,c)
 assert.equal(final.reserva.estado,'confirmado')
 assert.deepEqual(final.eventos.map(x=>x.evento),['encaixe_solicitado','encaixe_ofertado','confirmado'])
 const avisos=(await repo.ler('s1')).avisos
 assert.ok(avisos.some(x=>x.reservaId===a.reserva.id&&x.evento==='encaixe_ofertado'&&x.destinatario==='cliente'))
})
test('fila: oferta manual, expiração, recusa e disponibilidade',async()=>{
 let now=t
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>now)
 const a=await s.solicitarEncaixe('s1',c,pedido)
 await assert.rejects(s.solicitarEncaixe('s1',c,pedido),/CONFLITO/)
 assert.equal((await s.horarios('s1',c,'corte','p1',[slot]))[0].disponivel,true)
 const ofertado=await s.agir('s1',a.reserva.id,p1,{tipo:'oferecer_encaixe'},1,c)
 assert.equal(ofertado.reserva.estado,'encaixe_ofertado')
 now=ofertado.reserva.encaixe.ofertaAte+1
 const expirado=await s.consultar('s1',a.reserva.id,{papel:'cliente',token:a.token})
 assert.equal(expirado.reserva.estado,'expirado')
 await assert.rejects(s.agir('s1',a.reserva.id,{papel:'cliente',token:a.token},{tipo:'aceitar_encaixe'},3,c),/TRANSICAO/)
 const b=await s.solicitarEncaixe('s1',c,pedido)
 const recusado=await s.agir('s1',b.reserva.id,p1,{tipo:'recusar_encaixe'},1,c)
 assert.equal(recusado.reserva.estado,'recusado')
})

test('HTTP: fluxo de encaixe exige credencial e separa sites e profissionais',async()=>{
 const {default:Fastify}=await import('fastify')
 const {registrarAgenda}=await import('../../../../../../backend/sites-gerados/agendamento/controlador.ts')
 const app=Fastify(),repo=new AgendaMemoria()
 await registrarAgenda(app,{servico:new ServicoAgenda(repo,()=>t),sitePublicado:async e=>({id:e,config:c}),equipe:async(q,site)=>q.headers.authorization==='Bearer qa-gestor'&&site==='s1'?gestor:undefined})
 try{
  const base='/api/v1/agenda/s1'
  const criado=await app.inject({method:'POST',url:base+'/encaixes',payload:pedido})
  assert.equal(criado.statusCode,201)
  const {reserva,token}=criado.json(),url=base+'/reservas/'+reserva.id
  assert.equal((await app.inject({method:'GET',url})).statusCode,404)
  assert.equal((await app.inject({method:'GET',url:url.replace('/s1/','/s2/'),headers:{'x-agendamento-token':token}})).statusCode,404)
  const action=(tipo,revisao,headers)=>app.inject({method:'POST',url:url+'/acoes',headers,payload:{tipo,revisao}})
  assert.equal((await action('oferecer_encaixe',1,{'x-agendamento-token':token})).statusCode,403)
  assert.equal((await action('oferecer_encaixe',1,{authorization:'Bearer qa-gestor'})).statusCode,200)
  assert.equal((await action('aceitar_encaixe',2,{'x-agendamento-token':token})).json().reserva.estado,'confirmado')
 }finally{await app.close()}
})

test('oferta vencida passa ao próximo cliente em transação, sem duplicar eventos',async()=>{
 let now=t
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>now)
 const reserva=await s.solicitar('s1',c,{...pedido,inicio:slot})
 const a=await s.solicitarEncaixe('s1',c,{...pedido,telefone:'5551900000001'})
 now+=1000
 const b=await s.solicitarEncaixe('s1',c,{...pedido,telefone:'5551900000002'})
 await s.agir('s1',reserva.reserva.id,gestor,{tipo:'cancelar'},1,c)
 const ofertado=await s.consultar('s1',a.reserva.id,gestor,c)
 now=ofertado.reserva.encaixe.ofertaAte+1
 // A fila pode expirar sem configuração; a vaga liberada permanece registrada.
 const {FilaAgenda}=await import('../../../../../../backend/sites-gerados/agendamento/fila.ts')
 await new FilaAgenda(repo,()=>now).reservar('s1')
 const [x,y]=await Promise.all([s.consultar('s1',a.reserva.id,gestor,c),s.consultar('s1',b.reserva.id,gestor,c)])
 assert.equal(x.reserva.estado,'expirado')
 assert.equal(y.reserva.estado,'encaixe_ofertado')
 assert.equal(y.reserva.inicio,slot)
 const dados=await repo.ler('s1')
 assert.equal(dados.eventos.filter(e=>e.reservaId===b.reserva.id&&e.evento==='encaixe_ofertado').length,1)
 assert.equal(dados.vagasLiberadas.length,0)
 assert.ok(dados.avisos.filter(e=>e.reservaId===a.reserva.id&&e.evento==='encaixe_ofertado').every(e=>e.situacao==='cancelado'))
})

test('chamada aberta: livres primeiro, ocupados depois, preço fixado e aceite único',async()=>{
 const {GestaoAgenda}=await import('../../../../../../backend/sites-gerados/agendamento/gestao.ts')
 let now=t
 const cfg={...c,servicos:[{id:'corte',duracao:30,nome:'Corte QA',precoCentavos:5000}],profissionais:[...c.profissionais,{id:'p3',aceitaWhatsApp:true}]}
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>now),g=new GestaoAgenda(repo,()=>now)
 // p1 está livre, p2 atende agora, p3 está livre.
 now=t-15*60000-1000
 const ocupado=await s.solicitar('s1',cfg,{...pedido,profissionalId:'p2',inicio:t-15*60000})
 now=t-15*60000-500
 await s.agir('s1',ocupado.reserva.id,gestor,{tipo:'confirmar'},1,cfg)
 now=t
 await s.agir('s1',ocupado.reserva.id,gestor,{tipo:'iniciar'},2,cfg)
 const req=await s.solicitarEncaixe('s1',cfg,{...pedido,profissionalId:undefined,telefone:'5551900000009'})
 const listar=(p)=>g.listarProfissional('s1',p,cfg)
 assert.equal((await listar('p1')).chamadas.length,1)
 assert.equal((await listar('p2')).chamadas.length,0)
 assert.equal((await listar('p3')).chamadas.length,1)
 const ch=(await listar('p1')).chamadas[0]
 assert.equal(ch.precoCentavos,5000);assert.equal(ch.servicoNome,'Corte QA')
 assert.equal(Object.hasOwn(ch,'telefone'),false)
 await assert.rejects(s.agir('s1',req.reserva.id,{papel:'profissional',profissionalId:'p2'},{tipo:'oferecer_encaixe'},1,cfg),/NAO_ENCONTRADO/)
 now+=30001
 assert.equal((await listar('p2')).chamadas.length,1)
 assert.ok((await listar('p2')).chamadas[0].inicio>=ocupado.reserva.fim)
 const a=await Promise.allSettled(['p1','p3'].map(profissionalId=>s.agir('s1',req.reserva.id,{papel:'profissional',profissionalId},{tipo:'oferecer_encaixe'},1,cfg)))
 assert.equal(a.filter(x=>x.status==='fulfilled').length,1)
 const winner=a.find(x=>x.status==='fulfilled').value.reserva
 assert.equal(winner.estado,'encaixe_ofertado')
 for(const p of ['p1','p2','p3'])assert.equal((await listar(p)).chamadas.length,0)
 const final=await s.agir('s1',req.reserva.id,{papel:'cliente',token:req.token},{tipo:'aceitar_encaixe'},winner.revisao,cfg)
 assert.equal(final.reserva.estado,'confirmado')
 assert.equal(final.reserva.profissionalId,winner.profissionalId)
})
test('chamada aberta: dispensa individual não encerra pedido e libera próxima fase',async()=>{
 const {GestaoAgenda}=await import('../../../../../../backend/sites-gerados/agendamento/gestao.ts')
 const cfg={...c,servicos:[{id:'corte',duracao:30,nome:'Corte',precoCentavos:3500}]}
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>t),g=new GestaoAgenda(repo,()=>t)
 const req=await s.solicitarEncaixe('s1',cfg,{...pedido,profissionalId:'*'})
 await s.agir('s1',req.reserva.id,p1,{tipo:'recusar_encaixe'},1,cfg)
 assert.equal((await g.listarProfissional('s1','p1',cfg)).chamadas.length,0)
 const ch=(await g.listarProfissional('s1','p2',cfg)).chamadas[0]
 assert.ok(ch)
 assert.equal((await s.consultar('s1',req.reserva.id,gestor,cfg)).reserva.estado,'aguardando_encaixe')
 await assert.rejects(s.agir('s2',req.reserva.id,{papel:'profissional',profissionalId:'p2'},{tipo:'oferecer_encaixe'},ch.revisao,cfg),/NAO_ENCONTRADO/)
 await s.agir('s1',req.reserva.id,{papel:'profissional',profissionalId:'p2'},{tipo:'oferecer_encaixe'},ch.revisao,cfg)
 assert.equal((await s.consultar('s1',req.reserva.id,gestor,cfg)).reserva.profissionalId,'p2')
})

test('distribuição sequencial manual: timeout, contraproposta e presença no dia',async()=>{
 const {GestaoAgenda}=await import('../../../../../../backend/sites-gerados/agendamento/gestao.ts')
 let now=t
 const cfg={...c,servicos:[{id:'corte',duracao:30,nome:'Corte',precoCentavos:3500}],distribuicao:{modo:'manual',ordem:['p2','p1'],respostaMin:5,antecedenciaMin:30}}
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>now),g=new GestaoAgenda(repo,()=>now)
 const req=await s.solicitarEncaixe('s1',cfg,{...pedido,profissionalId:'*'})
 const cliente={papel:'cliente',token:req.token},listar=id=>g.listarProfissional('s1',id,cfg)
 assert.equal((await listar('p1')).chamadas.length,0)
 assert.equal((await listar('p2')).chamadas.length,1)
 now+=5*60000
 const ch=(await listar('p1')).chamadas[0]
 assert.ok(ch);assert.equal((await listar('p2')).chamadas.length,0)
 const proposta=await s.agir('s1',req.reserva.id,p1,{tipo:'oferecer_encaixe',inicio:t+3*3600000},ch.revisao,cfg)
 assert.equal(proposta.reserva.inicio,t+3*3600000)
 const contra=await s.agir('s1',req.reserva.id,cliente,{tipo:'contrapropor_encaixe',inicio:t+4*3600000},proposta.reserva.revisao,cfg)
 assert.equal(contra.reserva.encaixe.contraproposta,true)
 await assert.rejects(s.agir('s1',req.reserva.id,cliente,{tipo:'aceitar_encaixe'},contra.reserva.revisao,cfg),/TRANSICAO/)
 const confirmada=await s.agir('s1',req.reserva.id,p1,{tipo:'aceitar_encaixe'},contra.reserva.revisao,cfg)
 assert.equal(confirmada.reserva.estado,'confirmado')
 const presenca=await s.agir('s1',req.reserva.id,cliente,{tipo:'confirmar_presenca'},confirmada.reserva.revisao,cfg)
 assert.equal(presenca.reserva.presenca.situacao,'confirmada')
 assert.equal((await listar('p1')).reservas[0].reserva.presenca.situacao,'confirmada')
})
test('distribuição sequencial encerra quando todos recusam',async()=>{
 const {GestaoAgenda}=await import('../../../../../../backend/sites-gerados/agendamento/gestao.ts')
 const cfg={...c,servicos:[{id:'corte',duracao:30,nome:'Corte',precoCentavos:3500}],distribuicao:{modo:'manual',ordem:['p1','p2'],respostaMin:5,antecedenciaMin:15}}
 const repo=new AgendaMemoria(),s=new ServicoAgenda(repo,()=>t),g=new GestaoAgenda(repo,()=>t)
 const req=await s.solicitarEncaixe('s1',cfg,{...pedido,profissionalId:'*'})
 const primeiro=(await g.listarProfissional('s1','p1',cfg)).chamadas[0]
 await s.agir('s1',req.reserva.id,p1,{tipo:'recusar_encaixe'},primeiro.revisao,cfg)
 const segundo=(await g.listarProfissional('s1','p2',cfg)).chamadas[0]
 const fim=await s.agir('s1',req.reserva.id,{papel:'profissional',profissionalId:'p2'},{tipo:'recusar_encaixe'},segundo.revisao,cfg)
 assert.equal(fim.reserva.estado,'recusado')
 assert.equal((await g.listarProfissional('s1','p1',cfg)).chamadas.length,0)
})
