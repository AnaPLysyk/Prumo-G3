import {test} from 'node:test'
import assert from 'node:assert/strict'
import {criarComponente,todosOsComponentes} from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import {inserirReceitasEmLote} from '../../../../../../frontend/plataforma/editor/biblioteca/insercao-da-biblioteca.ts'
import {VARIANTES_ADICIONAIS,BLOCOS_ADICIONAIS,APARENCIAS_ADICIONAIS} from '../../../../../../frontend/plataforma/editor/biblioteca/variacoes-de-catalogo.ts'
const pagina={id:'p',secoes:[{id:'s',titulo:'Original',visivel:true,componentes:[criarComponente('texto')]}]}
const item={tipo:'elemento',receita:{...criarComponente('cartao'),filhos:[criarComponente('titulo')]}}
test('insere várias unidades da mesma categoria e gera ids únicos em toda a árvore',()=>{
 const r=inserirReceitasEmLote(pagina,'s',[{item,quantidade:3},{item:{tipo:'elemento',receita:criarComponente('botao')},quantidade:2}])
 assert.equal(r.quantidade,5)
 const todos=todosOsComponentes(r.pagina.secoes[0].componentes)
 assert.equal(todos.length,9);assert.equal(new Set(todos.map(c=>c.id)).size,9)
 assert.equal(pagina.secoes[0].componentes.length,1)
})
test('insere múltiplas seções novas e preserva o documento original',()=>{
 const r=inserirReceitasEmLote(pagina,undefined,[{item:{tipo:'secao',receita:BLOCOS_ADICIONAIS[0].receita},quantidade:2}])
 assert.equal(r.pagina.secoes.length,3);assert.notEqual(r.pagina.secoes[1].id,r.pagina.secoes[2].id)
})
test('rejeita lote excessivo sem inserir parcialmente',()=>{
 assert.ok(inserirReceitasEmLote(pagina,'s',[{item,quantidade:101}]).erro)
 assert.ok(inserirReceitasEmLote(pagina,'s',[{item,quantidade:-1}]).erro)
 assert.equal(pagina.secoes[0].componentes.length,1)
})
test('variações adicionais têm chaves únicas e não contêm mídias ou contatos de clientes',()=>{
 for(const lista of [VARIANTES_ADICIONAIS,BLOCOS_ADICIONAIS,APARENCIAS_ADICIONAIS])assert.equal(new Set(lista.map(x=>x.chave)).size,lista.length)
 assert.ok(VARIANTES_ADICIONAIS.length>=40);assert.ok(BLOCOS_ADICIONAIS.length>=10);assert.ok(APARENCIAS_ADICIONAIS.length>=15)
 for(const r of VARIANTES_ADICIONAIS)assert.equal(r.receita.midia,'')
})

test('inventário referencia todas as ocorrências de componentes e preserva os ids internos do cardápio',async()=>{
 const {readFileSync}=await import('node:fs')
 const relatorio=JSON.parse(readFileSync(new URL('../../../../../../docs/gerados/inventario-modelos-editor.json',import.meta.url),'utf8'))
 const receitas=JSON.parse(readFileSync(new URL('../../../../../../frontend/sites-gerados/modelos/receitas-dos-modelos.json',import.meta.url),'utf8'))
 const ss=relatorio.fontes.flatMap(f=>f.paginas.flatMap(p=>p.secoes))
 assert.equal(ss.length,relatorio.secoes)
 assert.equal(ss.flatMap(s=>s.elementos).length,relatorio.elementos)
 assert.deepEqual(relatorio.tiposAusentes,[])
 for(const s of ss){assert.ok(receitas.secoes.some(r=>r.chave===s.receita));for(const c of s.elementos)assert.ok(receitas.elementos.some(r=>r.chave===c.receita&&r.receita.tipo===c.tipo))}
 const cardapio=receitas.elementos.find(r=>r.receita.tipo==='cardapio').receita
 assert.ok(cardapio.cardapio.categorias[0].id)
 const novo=inserirReceitasEmLote(pagina,'s',[{item:{tipo:'elemento',receita:cardapio},quantidade:2}])
 assert.ok(novo.pagina.secoes[0].componentes.at(-1).cardapio.categorias[0].id)
})
test('inventário de projetos próprios distingue origens e componentes aninhados',async()=>{
 const {inventariarFontes,filtrarInventario}=await import('../../../../../../frontend/plataforma/editor/biblioteca/inventario-da-biblioteca.ts')
 const site={paginas:[{id:'p',titulo:'Início',secoes:[{...pagina.secoes[0],componentes:[item.receita]}]}]}
 const itens=inventariarFontes([{id:'a',nome:'Primeiro',site},{id:'b',nome:'Segundo',site}])
 assert.equal(itens.length,6);assert.equal(new Set(itens.map(i=>i.chave)).size,6)
 assert.equal(filtrarInventario(itens,'título','b','titulo').length,1)
})


test('reutilização de seções antigas preserva configurações efetivas e links entre cópias',async()=>{
 const {inventariarFontes}=await import('../../../../../../frontend/plataforma/editor/biblioteca/inventario-da-biblioteca.ts')
 const site={nome:'Loja QA',colecoes:[{id:'fonte',nome:'Produtos',itens:['Atualizado']}],paginas:[{id:'origem',titulo:'Início',secoes:[
 {id:'acai-da-thais-inicio',titulo:'Abertura',visivel:true,componentes:[{...criarComponente('titulo'),id:'acai-da-thais-titulo',titulo:'Chuva de sabor\nem cada copo.'}]},
 {id:'cardapio',titulo:'Menu',visivel:true,componentes:[{...criarComponente('lista'),colecaoId:'fonte',itens:['Antigo']}]},
 {id:'g3-abertura',titulo:'Marca',visivel:true,componentes:[{...criarComponente('marca-animada'),marca:{malha:[0,0,100,0,0,100],malhaLargura:100}}]}
 ]}]}
 const antes=JSON.stringify(site)
 const blocos=inventariarFontes([{id:'proprio',nome:'Site próprio',site}]).filter(x=>x.bloco)
 const r=inserirReceitasEmLote({id:'novo',secoes:[]},undefined,blocos.map(b=>({item:{tipo:'secao',receita:b.bloco},quantidade:1})))
 assert.ok(!r.erro)
 const [abertura,menu,marca]=r.pagina.secoes
 assert.notEqual(abertura.id,'acai-da-thais-inicio')
 assert.equal(abertura.estilo.apresentacao,'abertura-de-loja')
 assert.equal(abertura.sobretitulo,'Loja QA')
 assert.equal(abertura.chamadaDeRolagem.link,'#'+menu.id)
 assert.equal(abertura.componentes[0].estilo.destacarUltimaLinha,true)
 assert.deepEqual(menu.componentes[0].itens,['Atualizado'])
 assert.equal(menu.componentes[0].colecaoId,undefined)
 assert.equal(marca.estilo.apresentacao,'abertura-com-marca')
 assert.equal(marca.componentes[0].marca.rupturaNaRolagem,true)
 assert.equal(marca.componentes[0].marca.controlesFora,true)
 assert.equal(JSON.stringify(site),antes)
})
