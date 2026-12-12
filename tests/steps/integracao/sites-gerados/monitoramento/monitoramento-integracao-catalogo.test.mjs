import assert from 'node:assert/strict'
import {before,after,test} from 'node:test'
import {randomUUID} from 'node:crypto'
import {TIPOS_DE_COMPONENTE,TIPOS_DE_SITE,criarSite,criarComponente} from '../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import {configDoWhatsappPadrao} from '../../../../../frontend/sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido.ts'
process.env.NODE_ENV='test'
process.env.DATABASE_URL=''
process.env.ADMIN_EMAIL='admin-matriz@teste.local'
process.env.ADMIN_PASSWORD='senha-forte-admin-matriz'
process.env.JWT_SECRET='segredo-de-teste-matriz-com-mais-de-trinta-e-dois'
process.env.AUTH_LIMITE_TENTATIVAS='200'
const {buildApp}=await import('../../../../../backend/compartilhado/aplicacao.ts')
const {RepositorioPlataformaEmMemoria}=await import('../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const repositorio=new RepositorioPlataformaEmMemoria()
const opcoes={repositorioPlataforma:repositorio,publicacaoSemAssinatura:true,autenticacao:{enviadorEmail:{estaConfigurado:()=>true,enviar:async()=>({})},gerarCodigo:()=> '123456'}}
let app,headers,endereco,headersOutro,site,documento
const imagem='/favicon.ico'
const link='https://example.invalid/qa'
const e='exibicao',c='clique'
const matriz={
 titulo:[[],{}],texto:[[],{}],imagem:[[e],{midia:imagem}],gif:[[e],{midia:imagem}],
 video:[[e,'video_reproducao','video_conclusao','video_tempo'],{midia:'/video-qa.webm'}],
 botao:[[c],{link}],link:[[c],{link}],icone:[[],{}],forma:[[],{}],cartao:[[e,c],{link}],
 container:[[],{}],colunas:[[],{}],grade:[[],{}],galeria:[[e,'navegacao'],{midia:imagem,itens:[imagem+'?2']}],
 carrossel:[[e,'navegacao'],{midia:imagem,itens:[imagem+'?2']}],tabela:[[e],{}],grafico:[[e],{}],lista:[[e],{}],divisor:[[],{}],
 formulario:[['formulario_encaminhado'],{link:'mailto:qa@example.invalid'}],produto:[[e,c],{link,preco:'10'}],
 preco:[[e],{}],catalogo:[[e],{}],projeto:[[e,c],{link}],experiencia:[[e,c],{link}],
 'linha-do-tempo':[[e],{}],contato:[[c],{link}],depoimento:[[e],{}],equipe:[[e,c],{itens:['Equipe QA | Cargo | '+link]}],
 mapa:[[e,c],{texto:'Local QA'}],'cta-fixo':[[c],{link}],planos:[[e],{}],faq:[['faq_abertura'],{itens:['Pergunta | Resposta']}],
 indicadores:[[e],{}],'marca-animada':[['marca_controle'],{midia:imagem,marca:{controlesFora:true}}],
 cardapio:[[e,c],{cardapio:{categorias:[{id:'cat',nome:'Categoria'}],produtos:[{id:'qa-prod',categoriaId:'cat',nome:'Produto QA',descricao:'',tamanho:'',precoCentavos:1000,imagem:'',disponivel:true,visivel:true,quantidadeMaxima:5}],complementos:[]}}],
 whatsapp:[[],{whatsapp:{...configDoWhatsappPadrao('5551999999999'),ativo:true,incluirPedido:true}}],
 fluxo:[[],{}],missoes:[['missao_concluida'],{itens:['Missao QA | 10']}],'cena-3d':[[e,'cena_interacao'],{cena3d:{interativo:true}}],incorporar:[[e],{link:'/prototipos/gunzel-barber.html'}],qr:[[c],{link}]
}
const call=(method,url,payload,auth=headers,ip='203.0.113.10')=>app.inject({method,url,headers:auth??{},payload,remoteAddress:ip})
async function conta(n){
 const email='matriz-'+n+'@teste.local'
 assert.equal((await call('POST','/api/v1/auth/register',{nome:'QA Matriz',email,password:'senha-segura-123'},null)).statusCode,202)
 const r=await call('POST','/api/v1/auth/register/verify',{email,codigo:'123456'},null)
 assert.equal(r.statusCode,200,r.body)
 return {authorization:'Bearer '+r.json().accessToken}
}
const consultar=async(h=headers)=>call('GET','/api/v1/me/desempenho?endereco='+endereco,undefined,h)
async function publicar(doc){
 const r=await call('GET','/api/v1/me/sites/rascunho?endereco='+endereco)
 const atual=r.json()
 const p=await call('PUT','/api/v1/me/sites/rascunho?endereco='+endereco,{revisaoEsperada:atual.revisao,conteudo:{...atual.conteudo,website:doc},publicado:true})
 assert.equal(p.statusCode,200,p.body)
}
const tipoEvento=a=>a==='exibicao'||a==='video_tempo'?'observacao':a==='whatsapp_link'?'whatsapp':'interacao'
const enviar=(pagina,componente,acao,extra={},ip='203.0.113.11')=>call('POST','/api/v1/sites/'+endereco+'/eventos',{id:randomUUID(),visita:randomUUID(),tipo:tipoEvento(acao),pagina,origem:'Busca',componente,acao,...(acao==='video_tempo'?{duracaoMs:2500}:{}),...extra},null,ip)
before(async()=>{
 app=await buildApp(opcoes);await app.ready()
 headers=await conta('dono');headersOutro=await conta('outro')
 site=(await call('GET','/api/v1/me/sites/rascunho')).json();endereco=site.endereco
 documento=criarSite('branco','','Matriz QA')
 const elementos=Object.entries(matriz).map(([tipo,[_,dados]])=>({...criarComponente(tipo),id:'qa-'+tipo,exemplo:false,decorativa:false,titulo:'QA '+tipo,texto:'Conteudo QA',itens:['Item | 10 | Detalhe'],...dados}))
 // Separar em secoes limita o volume de cada bloco e valida varias secoes da mesma pagina.
 documento.paginas[0].secoes=Array.from({length:9},(_,i)=>({id:'sec-'+i,titulo:'Secao '+i,visivel:true,componentes:elementos.slice(i*5,i*5+5)}))
 documento.paginas.push({id:'p-oculta',titulo:'Oculta',slug:'/oculta',visivel:false,secoes:[{id:'s-oculta',titulo:'Oculta',visivel:true,componentes:[{...criarComponente('botao'),id:'oculto',link,exemplo:false}]}]})
 await publicar(documento)
})
after(async()=>{await app?.close()})
test('matriz cobre exatamente todos os tipos cadastrados',()=>assert.deepEqual(Object.keys(matriz).sort(),[...TIPOS_DE_COMPONENTE].sort()))
for(const [tipo,[esperado]] of Object.entries(matriz)){
 test('API integrada - '+tipo+': capacidades, persistencia, rejeicao e deduplicacao',async()=>{
  const id='qa-'+tipo,pagina=documento.paginas[0].id
  const r=await consultar();assert.equal(r.statusCode,200,r.body)
  const m=r.json().monitorados.find(x=>x.id===id)
  assert.deepEqual(m?.acoes??[],esperado)
  const visita=randomUUID()
  for(const acao of esperado){
   const eventoId=randomUUID()
   for(let i=0;i<2;i++){const p=await enviar(pagina,id,acao,{id:eventoId,visita});assert.equal(p.statusCode,204,p.body)}
  }
  const invalida=esperado.includes('faq_abertura')?'video_conclusao':'faq_abertura'
  const rejeitado=await enviar(pagina,id,invalida)
  assert.equal(rejeitado.statusCode,400,rejeitado.body)
  const dados=(await consultar()).json()
  const medicoes=dados.medicoes.filter(x=>x.componenteId===id)
  assert.equal(medicoes.length,esperado.length)
  for(const a of esperado){const med=medicoes.find(x=>x.acao===a);assert.equal(med?.quantidade,1);assert.equal(med?.duracaoMs,a==='video_tempo'?2500:0)}
 })
}
test('paginas ocultas e componentes de outro site nao recebem eventos',async()=>{
 assert.equal((await enviar('p-oculta','oculto',c)).statusCode,400)
 assert.equal((await enviar(documento.paginas[0].id,'inexistente',c)).statusCode,400)
 assert.equal((await consultar(headersOutro)).statusCode,404)
 assert.equal((await call('GET','/api/v1/admin/desempenho',undefined,headersOutro)).statusCode,403)
 assert.equal((await consultar(null)).statusCode,401)
})
test('WhatsApp nativo e pedido validado permanecem separados do total generico',async()=>{
 const pagina=documento.paginas[0].id
 const w=await enviar(pagina,'qa-whatsapp','whatsapp_link',{tipo:'whatsapp',acao:undefined,whatsappId:'qa-whatsapp'})
 assert.equal(w.statusCode,204,w.body)
 const r=await enviar(pagina,'qa-cardapio',c,{tipo:'pedido',acao:undefined,whatsappId:'qa-whatsapp',itens:[{produtoId:'qa-prod',quantidade:2}]})
 assert.equal(r.statusCode,204,r.body)
 const dados=(await consultar()).json()
 assert.equal(dados.contatosWhatsapp,2);assert.equal(dados.pedidos,1)
 assert.equal(dados.registros[0].detalhe.subtotalCentavos,2000)
})
for(const tipo of TIPOS_DE_SITE){
 test('modelo '+tipo+' usa capacidades publicadas, nao a categoria inicial',async()=>{
  const doc=criarSite(tipo,'','QA '+tipo)
  doc.paginas[0].secoes=[{id:'s-modelo',titulo:'Teste',visivel:true,componentes:[{...criarComponente('faq'),id:'faq-modelo',exemplo:false,itens:['P | R']}]}]
  await publicar(doc)
  const r=await consultar();assert.equal(r.statusCode,200,r.body)
  assert.equal(r.json().temPedidos,false);assert.equal(r.json().temWhatsapp,false)
  assert.deepEqual(r.json().monitorados.map(c=>[c.id,c.acoes]),[['faq-modelo',['faq_abertura']]])
 })
}

test('limite preserva 180 eventos por site e IP sem bloquear outro site',async()=>{
 const outro=(await call('GET','/api/v1/me/sites/rascunho',undefined,headersOutro)).json()
 const doc=criarSite('branco','','Outro QA')
 doc.paginas[0].secoes=[{id:'s2',titulo:'Teste',visivel:true,componentes:[{...criarComponente('botao'),id:'botao-outro',link,exemplo:false}]}]
 const p=await call('PUT','/api/v1/me/sites/rascunho?endereco='+outro.endereco,{revisaoEsperada:outro.revisao,conteudo:{...outro.conteudo,website:doc},publicado:true},headersOutro)
 assert.equal(p.statusCode,200,p.body)
 const atual=(await call('GET','/api/v1/me/sites/rascunho')).json().conteudo.website
 const ip='203.0.113.200'
 for(let i=0;i<180;i++){
  const r=await enviar(atual.paginas[0].id,'faq-modelo','faq_abertura',{},ip)
  assert.equal(r.statusCode,204,r.body)
 }
 const bloqueado=await enviar(atual.paginas[0].id,'faq-modelo','faq_abertura',{},ip)
 assert.equal(bloqueado.statusCode,429)
 assert.equal(bloqueado.headers['retry-after'],'60')
 const livre=await call('POST','/api/v1/sites/'+outro.endereco+'/eventos',{id:randomUUID(),visita:randomUUID(),tipo:'interacao',pagina:doc.paginas[0].id,origem:'Busca',componente:'botao-outro',acao:'clique'},null,ip)
 assert.equal(livre.statusCode,204,livre.body)
 assert.equal((await enviar(atual.paginas[0].id,'faq-modelo','faq_abertura',{},'203.0.113.201')).statusCode,204)
})

test('teto global impede contornar limite alternando enderecos',async()=>{
 const ip='203.0.113.202'
 const evento={id:randomUUID(),visita:randomUUID(),tipo:'acesso',pagina:'p1',origem:'Busca'}
 for(let i=0;i<1800;i++){
  const r=await call('POST','/api/v1/sites/qa-inexistente-'+Math.floor(i/180)+'/eventos',evento,null,ip)
  assert.equal(r.statusCode,404,r.body)
 }
 const r=await call('POST','/api/v1/sites/qa-inexistente-11/eventos',evento,null,ip)
 assert.equal(r.statusCode,429)
 assert.equal(r.headers['retry-after'],'60')
})
