import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TIPOS_DE_COMPONENTE,criarComponente} from '../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import {catalogoMonitoramento,acoesDoComponente,tipoDaAcao} from '../../../../../backend/sites-gerados/monitoramento/contrato-monitoramento.ts'
import {resumirEventos} from '../../../../../backend/sites-gerados/monitoramento/desempenho-tipos.ts'
test('cada tipo da biblioteca possui contrato explicito',()=>{
 assert.deepEqual(Object.keys(catalogoMonitoramento).sort(),[...TIPOS_DE_COMPONENTE].sort())
 for(const tipo of TIPOS_DE_COMPONENTE)assert.ok(Array.isArray(acoesDoComponente(criarComponente(tipo))))
})
test('acoes dependem de configuracao real, nao do modelo ou de exemplo',()=>{
 const c=(tipo,dados={})=>({...criarComponente(tipo),exemplo:false,decorativa:false,...dados})
 assert.deepEqual(acoesDoComponente(c('titulo')),[])
 assert.deepEqual(acoesDoComponente(c('imagem',{midia:'https://example.test/imagem.png'})),['exibicao'])
 assert.deepEqual(acoesDoComponente(c('imagem',{midia:'https://example.test/imagem.png',decorativa:true})),[])
 assert.deepEqual(acoesDoComponente(c('video',{midia:''})),[])
 assert.deepEqual(acoesDoComponente(c('video',{midia:'https://example.test/video.webm'})),['exibicao','video_reproducao','video_conclusao','video_tempo'])
 assert.deepEqual(acoesDoComponente(c('formulario',{link:'mailto:teste@example.test'})),['formulario_encaminhado'])
 assert.deepEqual(acoesDoComponente(c('formulario',{link:''})),[])
 assert.deepEqual(acoesDoComponente(c('faq',{itens:['Pergunta|Resposta'],exemplo:true})),[])
 assert.deepEqual(acoesDoComponente(c('faq',{itens:['Pergunta|Resposta']})),['faq_abertura'])
 assert.equal(tipoDaAcao('exibicao'),'observacao')
 assert.equal(tipoDaAcao('video_tempo'),'observacao')
 assert.equal(tipoDaAcao('faq_abertura'),'interacao')
})
test('exibicoes e tempo de video nao inflam interacoes ou tempo da pagina',()=>{
 const base={portfolioId:'site',visita:'v1',paginaId:'p1',componenteId:'c1',rotulo:'Teste',origem:'Busca',criadoEm:'2026-12-05T15:00:00Z'}
 const eventos=[{...base,id:'1',tipo:'observacao',acao:'exibicao'},{...base,id:'2',tipo:'observacao',acao:'video_tempo',duracaoMs:12000},{...base,id:'3',tipo:'interacao',acao:'video_reproducao'},{...base,id:'4',paginaId:'p2',tipo:'observacao',acao:'exibicao'}]
 const resumo=resumirEventos(eventos)
 assert.equal(resumo.interacoes,1);assert.equal(resumo.tempoMedioMs,null)
 assert.equal(resumo.medicoes.length,4)
 assert.equal(resumo.medicoes.find(m=>m.acao==='video_tempo').duracaoMs,12000)
 assert.deepEqual(resumirEventos(eventos,false).medicoes,[])
})

test('links de WhatsApp e chamada indireta nao entram em cliques genericos',()=>{
 const c=(tipo,dados={})=>({...criarComponente(tipo),exemplo:false,decorativa:false,...dados})
 assert.deepEqual(acoesDoComponente(c('botao',{link:'https://wa.me/5551999999999'})),['whatsapp_link'])
 assert.deepEqual(acoesDoComponente(c('cta-fixo',{link:'',titulo:'Contato'}),'https://wa.me/5551999999999'),['whatsapp_link'])
 assert.deepEqual(acoesDoComponente(c('mapa',{link:'',texto:'Centro'})),['exibicao','clique'])
 assert.deepEqual(acoesDoComponente(c('link',{link:'/pagina'})),['clique'])
 assert.deepEqual(acoesDoComponente(c('botao',{link:'javascript:alert(1)'})),[])
 assert.equal(tipoDaAcao('whatsapp_link'),'whatsapp')
})
