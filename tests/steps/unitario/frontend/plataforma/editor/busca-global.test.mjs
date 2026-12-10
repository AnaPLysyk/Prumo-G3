import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buscarNoSite} from '../../../../../../frontend/plataforma/editor/ferramentas/busca-global.ts'
import {criarComponente} from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'

const elemento=(tipo,campos={})=>({...criarComponente(tipo),...campos})

// Site de três páginas: o que a busca tem que resolver é justamente o que NÃO está na página aberta.
const site={versao:1,nome:'Lanchonete',tipo:'cardapio',segmento:'',paginas:[
  {id:'p1',titulo:'Início',slug:'/',secoes:[
    {id:'s1',titulo:'Apresentação',visivel:true,componentes:[
      elemento('titulo',{titulo:'Bem-vindo'}),
      elemento('cartao',{titulo:'Horários',filhos:[elemento('texto',{texto:'Aberto de segunda a domingo'})]})
    ]}
  ]},
  {id:'p2',titulo:'Cardápio',slug:'/cardapio',secoes:[
    {id:'s2',titulo:'Pizzas',visivel:true,componentes:[elemento('cardapio',{titulo:'Pizza salgada',cardapio:{categorias:[{id:'cat1',nome:'Salgadas'}],produtos:[{id:'pr1',categoriaId:'cat1',nome:'Calabresa',descricao:'Molho, mussarela e calabresa',precoCentavos:4900,imagem:'',disponivel:true,visivel:true,quantidadeMaxima:99}],complementos:[]}})]},
    {id:'s3',titulo:'Promoção',visivel:true,componentes:[elemento('whatsapp',{titulo:''})]}
  ]},
  {id:'p3',titulo:'Contato',slug:'/contato',secoes:[
    {id:'s4',titulo:'Onde estamos',visivel:true,componentes:[elemento('mapa',{titulo:'Loja centro'})]}
  ]}
],aparencia:{}}

const achar=(consulta,fn)=>{const r=buscarNoSite(site,consulta).find(fn);assert.ok(r,`"${consulta}" não teve o resultado esperado: ${JSON.stringify(buscarNoSite(site,consulta).map(x=>x.chave))}`);return r}

test('procura em todas as páginas e devolve a página onde o alvo está',()=>{
  const r=achar('calabresa',x=>x.grupo==='elemento')
  assert.equal(r.destino.paginaId,'p2','o item do cardápio mora em outra página')
  assert.equal(r.destino.secaoId,'s2')
  assert.equal(r.destino.produtoId,'pr1','a busca resolve o produto individual')
  assert.ok(r.detalhe.includes('Pizzas'),'o resultado diz em qual seção está')
})

test('acha a página pelo nome e a seção pelo título',()=>{
  assert.equal(achar('contato',x=>x.grupo==='pagina').destino.paginaId,'p3')
  const secao=achar('pizzas',x=>x.grupo==='secao')
  assert.equal(secao.destino.secaoId,'s2')
  assert.equal(secao.destino.componenteId,undefined,'seção não vira elemento')
})

test('responde por sinônimo e por nome do tipo, não só pelo texto digitado',()=>{
  assert.equal(achar('zap',x=>x.grupo==='elemento').destino.secaoId,'s3','"zap" é o WhatsApp da outra página')
  assert.ok(achar('cardápio',x=>x.grupo==='elemento').destino.componenteId,'busca pelo nome do tipo do elemento')
})

test('mergulha nos elementos aninhados',()=>{
  const r=achar('domingo',x=>x.grupo==='elemento')
  assert.equal(r.destino.secaoId,'s1')
  assert.notEqual(r.destino.componenteId,undefined,'o texto dentro do card tem endereço próprio')
})

test('camadas entram na busca com destino de painel',()=>{
  const fundo=achar('degradê',x=>x.grupo==='camada'&&x.rotulo==='Fundo do site')
  assert.equal(fundo.destino.paginaId,'','a camada do site não troca de página')
  assert.equal(fundo.destino.camada,'fundo')
  const particulas=achar('partículas',x=>x.grupo==='camada'&&x.destino.secaoId==='s2')
  assert.equal(particulas.destino.camada,'particulas')
  assert.ok(particulas.destino.paginaId,'partícula de seção carrega a página dela')
})

test('ordena do melhor para o pior e não devolve nada para consulta curta',()=>{
  assert.deepEqual(buscarNoSite(site,''),[],'consulta vazia não faz busca')
  assert.equal(buscarNoSite(site,'b').length,0,'uma letra só é ruído')
  const ordem=buscarNoSite(site,'on').map(r=>r.forca)
  assert.ok(ordem.length>0,'a busca de duas letras tem que achar "Onde estamos"')
  assert.deepEqual(ordem,[...ordem].sort((a,b)=>b-a),'a força tem que vir decrescente')
})
