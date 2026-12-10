import assert from 'node:assert/strict'
import pg from 'pg'
import {AgendaPostgres} from '../../../../../../backend/sites-gerados/agendamento/repositorio.ts'
import {ServicoAgenda} from '../../../../../../backend/sites-gerados/agendamento/servico.ts'
import {FilaAgenda} from '../../../../../../backend/sites-gerados/agendamento/fila.ts'
const url=process.env.QA_AGENDA_DATABASE_URL
const site='d8000000-0000-4000-8000-000000000003'
assert.ok(url&&process.env.QA_AGENDA_HOST)
assert.equal(new URL(url).hostname,process.env.QA_AGENDA_HOST)
const pool=new pg.Pool({connectionString:url,max:2}),pool2=new pg.Pool({connectionString:url,max:2})
try{
 const fixture=await pool.query("SELECT endereco,publicado FROM portfolios WHERE id=$1",[site])
 assert.deepEqual(fixture.rows,[{endereco:'qa-agenda-neon-isolado-b',publicado:false}])
 const repo=new AgendaPostgres(pool),repo2=new AgendaPostgres(pool2)
 assert.equal((await repo.ler(site)).reservas.length,0)
 const agora=Date.UTC(2026,11,7,12),inicio=agora+120*60000
 const config={servicos:[{id:'corte',duracao:30}],profissionais:[{id:'p1',aceitaWhatsApp:true}],abertura:'09:00',fechamento:'19:00',dias:[1,2,3,4,5,6],intervalo:15,lembretes:[60,15]}
 const dados={servicoId:'corte',profissionalId:'p1',inicio,nome:'Cliente ficticio',telefone:'51900000000',aceitaWhatsApp:true}
 const a=new ServicoAgenda(repo,()=>agora),b=new ServicoAgenda(repo2,()=>agora)
 const resultados=await Promise.allSettled([a.solicitar(site,config,dados),b.solicitar(site,config,dados)])
 assert.equal(resultados.filter(x=>x.status==='fulfilled').length,1)
 assert.equal(resultados.filter(x=>x.status==='rejected').length,1)
 const criado=resultados.find(x=>x.status==='fulfilled').value
 assert.equal((await repo2.ler(site)).reservas.length,1)
 assert.equal((await b.consultar(site,criado.reserva.id,{papel:'cliente',token:criado.token})).reserva.id,criado.reserva.id)
 const f1=new FilaAgenda(repo,()=>agora),f2=new FilaAgenda(repo2,()=>agora)
 const avisos=await Promise.all([f1.reservar(site),f2.reservar(site),f1.reservar(site)])
 assert.equal(avisos.filter(Boolean).length,2)
 assert.equal(new Set(avisos.filter(Boolean).map(x=>x.aviso.chave)).size,2)
 const antes=await repo2.ler(site)
 await assert.rejects(repo.alterar(site,x=>{x.reservas=[];throw Error('ROLLBACK_QA')}),/ROLLBACK_QA/)
 assert.deepEqual(await repo2.ler(site),antes)
 await b.agir(site,criado.reserva.id,{papel:'gestor'},{tipo:'cancelar'},1,config)
 assert.equal((await repo.ler(site)).reservas[0].reserva.estado,'cancelado')
 console.log('PASS: repositorio PostgreSQL real; concorrencia, persistencia, fila concorrente, rollback e cancelamento')
}finally{await pool.end();await pool2.end()}
