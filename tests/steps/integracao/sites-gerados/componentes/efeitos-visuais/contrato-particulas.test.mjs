import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import Fastify from 'fastify'
import { registerOpenApiSchemas } from '../../../../../../backend/compartilhado/documentos/schemas.ts'

// Exercita os schemas efetivamente registrados no Fastify, sem banco ou credenciais.
const app = Fastify({ logger: false })
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQZkAAAAASUVORK5CYII='
before(async () => {
  registerOpenApiSchemas(app)
  const site = app.getSchema('PortfolioDocument').properties.website
  const geral = site.properties.aparencia.properties.fragmentos
  const local = site.properties.paginas.items.properties.secoes.items.properties.estilo.properties.fragmentos
  for (const [nome, schema] of [['site', geral], ['secao', local]]) {
    app.post('/'+nome, { schema: { body: schema }, bodyLimit: 1024*1024 }, async req => req.body)
  }
  await app.ready()
})
after(async () => app.close())

for (const escopo of ['site','secao']) {
  const enviar = payload => app.inject({method:'POST',url:'/'+escopo,payload})
  test('contrato '+escopo+': preserva configuração de imagem válida',async()=>{
    const payload={forma:'imagem',imagem:png,rotacao:30,ativo:true}
    const resposta=await enviar(payload)
    assert.equal(resposta.statusCode,200)
    assert.deepEqual(resposta.json(),payload)
  })
  test('contrato '+escopo+': preserva compatibilidade com fragmentos antigos',async()=>{
    assert.equal((await enviar({ativo:true,quantidade:50})).statusCode,200)
  })
  test('contrato '+escopo+': rejeita URL externa e data de documento',async()=>{
    for(const imagem of ['https://exemplo.com/particula.png','data:text/html;base64,PGgxPm9pPC9oMT4=','javascript:alert(1)','data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C%2Fsvg%3E','data:image/png;base64,PGgxPm9pPC9oMT4=']){
      assert.equal((await enviar({forma:'imagem',imagem})).statusCode,400,imagem)
    }
  })
  test('contrato '+escopo+': rejeita tamanho excessivo e rotação inválida',async()=>{
    assert.equal((await enviar({forma:'imagem',imagem:'data:image/png;base64,'+'A'.repeat(700004)})).statusCode,400)
    for(const rotacao of [-1,101])assert.equal((await enviar({rotacao})).statusCode,400)
  })
}

for(const escopo of ['site','secao'])test('contrato '+escopo+': aceita todas as formas e rejeita mistura inválida',async()=>{
 const {FORMAS_DE_PARTICULA}=await import('../../../../../../frontend/compartilhado/recursos-3d/catalogo-de-particulas.ts')
 const enviar=payload=>app.inject({method:'POST',url:'/'+escopo,payload})
 for(const f of FORMAS_DE_PARTICULA)assert.equal((await enviar({forma:f.valor})).statusCode,200,f.valor)
 const payload={forma:'folha',formas:['folha','pizza','imagem'],imagem:png,recorteImagem:true}
 const r=await enviar(payload);assert.equal(r.statusCode,200);assert.deepEqual(r.json(),payload)
 for(const formas of [['pizza','pizza'],['desconhecida'],FORMAS_DE_PARTICULA.slice(0,13).map(f=>f.valor)])assert.equal((await enviar({formas})).statusCode,400)
})
