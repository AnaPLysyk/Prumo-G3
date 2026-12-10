import {test} from 'node:test'
import assert from 'node:assert/strict'
import {periodoSite} from '../../../../../backend/sites-gerados/monitoramento/desempenho-periodo.ts'
import {calcularEncaminhamento} from '../../../../../backend/sites-gerados/monitoramento/desempenho-pedido.ts'
import {resumirEventos} from '../../../../../backend/sites-gerados/monitoramento/desempenho-tipos.ts'
import {csvDosPedidos} from '../../../../../backend/sites-gerados/monitoramento/desempenho-exportacao.ts'
const agora=new Date('2026-12-05T18:00:00Z')
const data='2026-12-05'
test('turnos usam horario de Brasilia e intervalos semiabertos',()=>{
 assert.deepEqual(periodoSite({data,horaInicio:'06:00',horaFim:'12:00'},agora),[{inicio:'2026-12-05T09:00:00.000Z',fim:'2026-12-05T15:00:00.000Z'}])
 assert.equal(periodoSite({data,dias:7,horaInicio:'22:00',horaFim:'03:00'},agora).length,7)
 assert.deepEqual(periodoSite({data,horaInicio:'22:00',horaFim:'03:00'},agora),[{inicio:'2026-12-06T01:00:00.000Z',fim:'2026-12-06T06:00:00.000Z'}])
 for(const q of [{data:'2026-02-30'},{data:'2026-12-06'},{data,dias:90},{data,horaInicio:'12:00'},{data,horaInicio:'12:00',horaFim:'12:00'},{data,horaInicio:'25:00',horaFim:'12:00'}])assert.equal(periodoSite(q,agora),null)
})
test('grafico atribui madrugada ao dia inicial do turno e agrupa visitantes por site',()=>{
 const intervalos=periodoSite({data,horaInicio:'22:00',horaFim:'03:00'},agora)
 const evento={id:'1',portfolioId:'site1',visita:'v1',tipo:'acesso',rotulo:'Pagina',origem:'Busca',criadoEm:'2026-12-06T04:00:00.000Z'}
 const r=resumirEventos([evento,{...evento,id:'2',portfolioId:'site2'}],true,100,intervalos)
 assert.deepEqual(r.dias,[{dia:data,acessos:2,visitantes:2,interacoes:0,pedidos:0,contatosWhatsapp:0,tempoMedioMs:null}])
 assert.deepEqual(r.horas,[{hora:1,acessos:2,visitantes:2,interacoes:0,pedidos:0,contatosWhatsapp:0,tempoMedioMs:null}])
 assert.equal(r.visitantes,2)
})
const cardapio={categorias:[],produtos:[{id:'p',nome:'Produto',tamanho:'500 ml',precoCentavos:2000,visivel:true,disponivel:true,quantidadeMaxima:3,complementosInclusos:1}],complementos:[{id:'c',nome:'Extra',precoCentavos:300,disponivel:true},{id:'a',nome:'Incluso',precoCentavos:0,disponivel:true},{id:'b',nome:'Outro',precoCentavos:0,disponivel:true}]}
const config={ativo:true,incluirPedido:true,numero:'5551999999999',perguntarEntrega:true,bairrosEntrega:[{id:'bairro',nome:'Centro',taxaCentavos:500}],entregaGratisAPartirCentavos:5000}
const item={produtoId:'p',quantidade:2,complementoIds:['c','a']}
test('pedido calcula adicionais e entrega usando catalogo publicado',()=>{
 const d=calcularEncaminhamento(cardapio,config,{itens:[item],entrega:'entrega',bairroEntregaId:'bairro'})
 assert.equal(d.subtotalCentavos,4600);assert.equal(d.taxaCentavos,500);assert.equal(d.totalCentavos,5100)
 assert.deepEqual(d.itens[0].complementos,['Extra','Incluso'])
 assert.equal(calcularEncaminhamento(cardapio,config,{itens:[item],entrega:'retirada'}).totalCentavos,4600)
 assert.equal(calcularEncaminhamento(cardapio,config,{itens:[{...item,quantidade:3}],bairroEntregaId:'bairro'}).taxaCentavos,0)
 for(const i of [{...item,quantidade:4},{...item,complementoIds:['c','c']},{...item,complementoIds:['a','b']},{...item,complementoIds:['inexistente']}])assert.equal(calcularEncaminhamento(cardapio,config,{itens:[i],bairroEntregaId:'bairro'}),null)
 assert.equal(calcularEncaminhamento(cardapio,config,{itens:[item],bairroEntregaId:'inexistente'}),null)
})
test('CSV inclui valores e protege formulas, sem inventar telefone',()=>{
 const d=calcularEncaminhamento(cardapio,config,{itens:[item],bairroEntregaId:'bairro'})
 d.itens[0].complementos=['=HYPERLINK("teste")']
 const csv=csvDosPedidos([{id:'registro',criadoEm:agora.toISOString(),detalhe:d}])
 assert.ok(csv.startsWith('\uFEFF'));assert.match(csv,/Telefone do remetente/)
 assert.match(csv,/"46,00";"5,00";"51,00"/)
 assert.ok(csv.includes("'=HYPERLINK"))
 assert.match(csv,/"WhatsApp";"";"Nao disponivel via link"/)
})

test('historico WhatsApp inclui pedidos e contatos sem duplicar contagem e oculta detalhes da administracao',()=>{
 const base={id:'1',portfolioId:'site',visita:'v1',rotulo:'WhatsApp',origem:'Busca',criadoEm:agora.toISOString()}
 const eventos=[{...base,tipo:'whatsapp'},{...base,id:'2',tipo:'pedido'},{...base,id:'3',tipo:'interacao'}]
 const r=resumirEventos(eventos)
 assert.equal(r.contatosWhatsapp,2)
 assert.equal(r.contatos.length,2)
 assert.equal(r.pedidos,1)
 assert.equal(resumirEventos(eventos,false).contatos.length,0)
})
test('referencia opaca nao revela telefone do visitante e CSV de contatos permite correlacao futura',async()=>{
 const {linkComReferenciaPrumo}=await import('../../../../../frontend/sites-gerados/monitoramento/desempenho-publico.ts')
 const {csvDosContatos}=await import('../../../../../backend/sites-gerados/monitoramento/desempenho-exportacao.ts')
 const id='01234567-89ab-4cde-8f01-23456789abcd',link='https://wa.me/5551999999999?text=Ola'
 const u=new URL(linkComReferenciaPrumo(link,id))
 assert.equal(u.pathname,'/5551999999999')
 assert.equal(u.searchParams.get('text'),'Ola\n\nReferencia Prumo: '+id)
 assert.equal(linkComReferenciaPrumo(link,'invalido'),link)
 assert.equal(linkComReferenciaPrumo('https://example.com',id),'https://example.com')
 const csv=csvDosContatos('site-qa',[{id,criadoEm:agora.toISOString(),origem:'Busca',tipo:'whatsapp'}])
 assert.ok(csv.includes(id));assert.match(csv,/"Busca";"";"";"Encaminhado/)
})

test('visitantes nao duplicam ao recarregar e tempo mede somente sessoes observadas',()=>{
 const base={id:'1',portfolioId:'site',visita:'v1',tipo:'acesso',rotulo:'Pagina',origem:'Busca',criadoEm:agora.toISOString()}
 const r=resumirEventos([base,{...base,id:'2',origem:'Outros',criadoEm:'2026-12-05T18:01:00Z'},{...base,id:'3',visita:'v2'},{...base,id:'4',visita:'v3'},
 {...base,id:'5',tipo:'permanencia',duracaoMs:15000},{...base,id:'6',tipo:'permanencia',duracaoMs:5000},{...base,id:'7',visita:'v2',tipo:'permanencia',duracaoMs:10000}])
 assert.equal(r.acessos,4)
 assert.equal(r.visitantes,3)
 assert.equal(r.sessoesComTempo,2)
 assert.equal(r.tempoMedioMs,15000)
 assert.deepEqual(r.origens,[{rotulo:'Busca',quantidade:3}])
 assert.equal(r.horas[0].visitantes,3)
 assert.equal(resumirEventos([base]).tempoMedioMs,null)
})

test('site aberto dentro da galeria /exemplos não conta como visita; visita real e janela sem topo contam',async()=>{
  const {ehPreviaDaGaleria}=await import('../../../../../frontend/sites-gerados/monitoramento/desempenho-publico.ts')
  const comTopo = (pathname) => ({ top: { location: { pathname } } })
  assert.equal(ehPreviaDaGaleria(comTopo('/exemplos')), true)
  assert.equal(ehPreviaDaGaleria(comTopo('/exemplos/')), true)
  assert.equal(ehPreviaDaGaleria(comTopo('/p/barbearia-do-ze')), false)
  assert.equal(ehPreviaDaGaleria(comTopo('/barbearia-do-ze')), false)
  assert.equal(ehPreviaDaGaleria({ top: null }), false)
  assert.equal(ehPreviaDaGaleria(undefined), false)
  const topoDeOutraOrigem = { get top() { throw new Error('bloqueado') } }
  assert.equal(ehPreviaDaGaleria(topoDeOutraOrigem), false)
})
