import type {FastifyInstance,FastifyReply} from 'fastify'
import type {DadosSessao} from '../../compartilhado/contratos.js'
import {privateDoc,secured} from '../../compartilhado/documentos/documentos-openapi.js'
import {ErroGeracaoIA,ServicoGeracaoIA,schemaPlanoIA,type OpcoesGeracaoIA,type RepositorioGeracaoIA} from './servico-geracao-ia.js'
import type {ModoGeracao} from './contrato-geracao-ia.js'

function responderErro(reply:FastifyReply,erro:unknown){
 if(!(erro instanceof ErroGeracaoIA))throw erro
 return reply.code(erro.status).send({code:erro.codigo,message:erro.message})
}

export async function registerGeracaoIARoutes(app:FastifyInstance,repo:RepositorioGeracaoIA,opcoes:OpcoesGeracaoIA={}){
 const servico=new ServicoGeracaoIA(repo,opcoes)
 const erro={$ref:'ErrorResponse#'}
 app.get('/api/v1/editor/geracao-ia',{schema:{tags:['Editor'],summary:'Consulta disponibilidade e cota mensal UTC de geração por IA',description:privateDoc('Mostra a cota da própria conta no mês UTC: `limite` vem do plano (zero desativa a geração), `usadas` conta as tentativas já reservadas e `restantes` é a diferença, nunca negativa. `disponivel` já cruza o plano com a configuração do ambiente, então `false` significa que gerar está desligado mesmo se ainda restar cota — a tela usa este campo para mostrar ou esconder o botão. Falha ao ler a cota devolve 503 `IA_INDISPONIVEL`.'),security:secured,response:{200:{type:'object',required:['disponivel','limite','usadas','restantes'],additionalProperties:false,properties:{disponivel:{type:'boolean'},limite:{type:'integer'},usadas:{type:'integer'},restantes:{type:'integer'}}},401:erro,503:erro}}},async(request,reply)=>{
  const sessao=await request.jwtVerify<DadosSessao>()
  try{return await servico.consultar(sessao)}catch(erro){return responderErro(reply,erro)}
 })
 app.post<{Body:{modo:ModoGeracao;pedido:string}}>('/api/v1/editor/geracao-ia',{schema:{tags:['Editor'],summary:'Gera proposta editável por IA respeitando as cotas do plano e do ambiente',description:privateDoc('Cria uma proposta de conteúdo a partir de `pedido` (10 a 2000 caracteres): `modo: "site"` devolve até 4 páginas, 8 seções e 64 elementos; `modo: "componente"` devolve exatamente um elemento. A resposta é um plano editável com título, três cores e a árvore de páginas/seções/elementos — nada é salvo nem publicado: a pessoa revisa e aplica no editor, e é o salvamento do rascunho que grava. A cota mensal do plano é reservada antes da chamada ao provedor, então uma falha também consome a tentativa, e o ambiente impõe mais 5 por hora e 30 por dia para todos. Uma geração por vez: 429 `LIMITE_IA` quando alguma cota acaba, 403 quando o plano não tem IA, 503 `IA_DESATIVADA` quando o ambiente não tem provedor configurado e 502 `IA_INDISPONIVEL` quando o provedor falha, com a garantia de que nenhum conteúdo foi alterado. O `pedido` é validado antes de reservar cota: abaixo de 10 caracteres ou acima de 2000 devolve 400 sem gastar a tentativa.'),security:secured,body:{type:'object',additionalProperties:false,required:['modo','pedido'],properties:{modo:{type:'string',enum:['componente','site']},pedido:{type:'string',minLength:10,maxLength:2000}}},response:{200:schemaPlanoIA,400:erro,401:erro,403:erro,429:erro,502:erro,503:erro}}},async(request,reply)=>{
  const sessao=await request.jwtVerify<DadosSessao>()
  if(request.body.pedido.trim().length<10)return reply.code(400).send({code:'PEDIDO_INVALIDO',message:'Descreva a criação em pelo menos 10 caracteres.'})
  try{return await servico.gerar(sessao,request.body.modo,request.body.pedido.trim())}catch(erro){return responderErro(reply,erro)}
 })
}
