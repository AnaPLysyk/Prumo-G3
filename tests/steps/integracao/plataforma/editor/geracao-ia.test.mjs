import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import Fastify from 'fastify'
import jwt from '@fastify/jwt'
import {validarPlanoGerado} from '../../../../../backend/plataforma/editor/contrato-geracao-ia.ts'
import {configGeracaoIA,gerarPlanoIA} from '../../../../../backend/plataforma/editor/servico-geracao-ia.ts'
import {RepositorioPlataformaEmMemoria} from '../../../../../backend/compartilhado/banco/repositorio-plataforma.ts'
import {registerGeracaoIARoutes} from '../../../../../backend/plataforma/editor/controlador-geracao-ia.ts'
import {aplicarPlanoGerado} from '../../../../../frontend/plataforma/editor/ia/geracao-de-layout.ts'
const plano={titulo:'Proposta',corFundo:'#ffffff',corTexto:'#222222',corDestaque:'#005862',paginas:[{titulo:'Serviços',secoes:[{titulo:'Abertura',elementos:[{tipo:'titulo',titulo:'Título gerado',texto:'',itens:[]}]}]}]}
const base={nome:'Original',paginas:[{id:'p1',titulo:'Original',slug:'/',secoes:[{id:'s1',titulo:'Preservada',componentes:[]}]}],aparencia:{corDeFundo:'#000000'}}
test('contratos frontend e backend permanecem idênticos',()=>assert.equal(readFileSync(new URL('../../../../../backend/plataforma/editor/contrato-geracao-ia.ts',import.meta.url),'utf8').replace(/\r/g,''),readFileSync(new URL('../../../../../frontend/plataforma/editor/ia/contrato-geracao-ia.ts',import.meta.url),'utf8').replace(/\r/g,'')))
test('valida proposta e rejeita tipos e propriedades arbitrárias',()=>{
 assert.ok(validarPlanoGerado(plano,'componente'))
 const ruim=structuredClone(plano);ruim.paginas[0].secoes[0].elementos[0].tipo='script'
 assert.equal(validarPlanoGerado(ruim,'site'),false)
 assert.equal(validarPlanoGerado({...plano,url:'https://example.com'},'site'),false)
})
test('provedor desativado por padrão; chamada estruturada não armazena resposta',async()=>{
 assert.equal(configGeracaoIA({OPENAI_API_KEY:'teste',PRUMO_IA_MODELO:'teste'}),null)
 const result=await gerarPlanoIA('site','Criar uma página de teste',{chave:'fake',modelo:'fake'},async(url,req)=>{
 assert.equal(url,'https://api.openai.com/v1/responses')
 const body=JSON.parse(req.body);assert.equal(body.store,false);assert.equal(body.text.format.strict,true)
 return new Response(JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(plano)}]}]}))
 })
 assert.deepEqual(result,plano)
 await assert.rejects(gerarPlanoIA('site','teste',{chave:'fake',modelo:'fake'},async()=>new Response('{}')))
})
test('rota exige autenticação, papel administrativo e ativação explícita',async()=>{
 const app=Fastify();await app.register(jwt,{secret:'teste-segredo-local'})
 app.addSchema({$id:'ErrorResponse',type:'object',properties:{code:{type:'string'},message:{type:'string'}}})
 await registerGeracaoIARoutes(app,{buscarUsuarioPorId:async id=>({id,papel:id,status:"ativo"}),buscarAssinatura:async()=>undefined,buscarPlano:async()=>undefined,contarGeracoesIA:async()=>0,reservarGeracaoIA:async()=>true})
 const anterior=process.env.PRUMO_IA_GERACAO_ATIVA;process.env.PRUMO_IA_GERACAO_ATIVA='false'
 try{
 const enviar=(papel)=>app.inject({method:'POST',url:'/api/v1/editor/geracao-ia',headers:papel?{authorization:'Bearer '+app.jwt.sign({papel,usuarioId:papel})}:{},payload:{modo:'site',pedido:'Crie uma página de teste'}})
 assert.equal((await enviar()).statusCode,401)
 assert.equal((await enviar('usuario')).statusCode,403)
 assert.equal((await enviar('administradora')).statusCode,503)
 }finally{if(anterior===undefined)delete process.env.PRUMO_IA_GERACAO_ATIVA;else process.env.PRUMO_IA_GERACAO_ATIVA=anterior;await app.close()}
})
test('aplicação preserva páginas, aparência e conteúdo anterior; gera IDs próprios',()=>{
 const r=aplicarPlanoGerado(base,plano,'site','p1')
 assert.equal(r.site.paginas.length,2);assert.deepEqual(r.site.paginas[0],base.paginas[0]);assert.equal(r.site.aparencia,base.aparencia)
 const c=aplicarPlanoGerado(base,plano,'componente','p1','s1')
 assert.equal(c.site.paginas[0].secoes[0].componentes[0].titulo,'Título gerado')
 assert.equal(base.paginas[0].secoes[0].componentes.length,0)
 assert.ok(aplicarPlanoGerado({...base,paginas:Array(50).fill(base.paginas[0])},plano,'site','p1').erro)
})

test('cotas persistidas por conta e ambiente; falhas do provedor também consomem tentativa',async()=>{
 const repo=new RepositorioPlataformaEmMemoria()
 const usuarios=new Map([['a',{id:'a',papel:'usuario',status:'ativo'}],['b',{id:'b',papel:'usuario',status:'ativo'}],['admin',{id:'admin',papel:'administradora',status:'ativo'}]])
 const ambiente={PRUMO_IA_GERACAO_ATIVA:'true',PRUMO_IA_CLIENTES_ATIVA:'false',OPENAI_API_KEY:'fake',PRUMO_IA_MODELO:'fake'}
 let data=new Date('2026-12-04T10:00:00Z'),cota=2,vence='2027-02-01T00:00:00Z',calls=0,falhar=false
 const repositorio={buscarUsuarioPorId:async id=>usuarios.get(id),buscarAssinatura:async id=>({usuarioId:id,planoId:'essencial',status:'ativa',proximoVencimento:vence}),buscarPlano:async()=>({limiteGeracoesIA:cota}),contarGeracoesIA:repo.contarGeracoesIA.bind(repo),reservarGeracaoIA:repo.reservarGeracaoIA.bind(repo)}
 const criar=async()=>{
  const app=Fastify();await app.register(jwt,{secret:'teste-segredo-local'})
  app.addSchema({$id:'ErrorResponse',type:'object',properties:{code:{type:'string'},message:{type:'string'}}})
  await registerGeracaoIARoutes(app,repositorio,{ambiente,relogio:()=>data,gerar:async()=>{calls++;if(falhar)throw Error('falha simulada');return plano}})
  return app
 }
 let app=await criar()
 const enviar=(id,method='POST',papel='usuario')=>app.inject({method,url:'/api/v1/editor/geracao-ia',headers:{authorization:'Bearer '+app.jwt.sign({usuarioId:id,papel})},...(method==='POST'?{payload:{modo:'site',pedido:'Crie uma página de teste'}}:{})})
 try{
  assert.equal((await enviar('a')).statusCode,403)
  ambiente.PRUMO_IA_CLIENTES_ATIVA='true'
  assert.equal((await enviar('a','GET')).json().restantes,2)
  assert.equal((await enviar('a')).statusCode,200)
  falhar=true
  assert.equal((await enviar('a')).statusCode,502)
  falhar=false
  assert.equal((await enviar('a')).statusCode,429)
  assert.equal(calls,2)
  assert.equal((await enviar('a','GET')).json().restantes,0)
  await app.close();app=await criar()
  assert.equal((await enviar('a')).statusCode,429)
  assert.equal((await enviar('b')).statusCode,200)
  assert.equal((await enviar('b')).statusCode,200)
  assert.equal((await enviar('admin','POST','administradora')).statusCode,200)
  assert.equal((await enviar('admin','POST','administradora')).statusCode,429)
  assert.equal(calls,5)
  data=new Date('2027-01-01T10:00:00Z')
  assert.equal((await enviar('a')).statusCode,200)
  cota=0
  assert.equal((await enviar('a')).statusCode,403)
  cota=2;vence='2026-12-31T00:00:00Z'
  assert.equal((await enviar('a')).statusCode,403)
  usuarios.get('b').status='bloqueado'
  assert.equal((await enviar('b')).statusCode,403)
  assert.equal((await enviar('a','POST','administradora')).statusCode,403)
  assert.equal(calls,6)
 }finally{await app.close()}
})

test('reserva concorrente não ultrapassa cotas nem consome parcialmente',async()=>{
 const repo=new RepositorioPlataformaEmMemoria()
 const resultados=await Promise.all(Array.from({length:20},()=>repo.reservarGeracaoIA([{chave:'conta',limite:3},{chave:'global',limite:5}])))
 assert.equal(resultados.filter(Boolean).length,3)
 assert.equal(await repo.contarGeracoesIA('global'),3)
 assert.equal(await repo.reservarGeracaoIA([{chave:'outra',limite:2},{chave:'global',limite:3}]),false)
 assert.equal(await repo.contarGeracoesIA('outra'),0)
})
