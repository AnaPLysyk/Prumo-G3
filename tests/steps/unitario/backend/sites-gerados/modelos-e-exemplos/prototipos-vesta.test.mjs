import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import Fastify from 'fastify'
import {registerOpenApiSchemas} from '../../../../../../backend/compartilhado/documentos/schemas.ts'
import {criarPortfolioInicialEmBranco} from '../../../../../../backend/sites-gerados/modelos-e-exemplos/semente-portfolio.ts'

test('protótipos VESTA preservados são documentos compatíveis com o contrato de publicação',async()=>{
 const app=Fastify({ajv:{customOptions:{allErrors:true}},bodyLimit:8*1024*1024})
 registerOpenApiSchemas(app)
 app.post('/validar',{schema:{body:{$ref:'PortfolioDocument#'}}},async()=>({ok:true}))
 try{
  for(const f of ['vesta']){
   const website=JSON.parse(await readFile(new URL('../../../../../../docs/exemplos/vesta/'+f+'.json',import.meta.url),'utf8'))
   assert.ok(website.paginas.length,f)
   const r=await app.inject({method:'POST',url:'/validar',payload:{...criarPortfolioInicialEmBranco(),website}})
   assert.equal(r.statusCode,200,f+': '+r.body)
  }
 }finally{await app.close()}
})
