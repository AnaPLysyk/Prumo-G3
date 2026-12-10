import {TIPOS_IA,validarPlanoGerado,type ModoGeracao,type PlanoGerado} from './contrato-geracao-ia.js'
import type {DadosSessao} from '../../compartilhado/contratos.js'
import type {RepositorioPlataforma} from '../../compartilhado/banco/repositorio-plataforma.js'
const obj=(properties:Record<string,unknown>)=>({type:'object',additionalProperties:false,properties,required:Object.keys(properties)})
const str={type:'string'}
const arr=(items:unknown)=>({type:'array',items})
export const schemaPlanoIA=obj({titulo:str,corFundo:str,corTexto:str,corDestaque:str,paginas:arr(obj({titulo:str,secoes:arr(obj({titulo:str,elementos:arr(obj({tipo:{type:'string',enum:TIPOS_IA},titulo:str,texto:str,itens:arr(str)}))}))}))})
export function configGeracaoIA(env:NodeJS.ProcessEnv=process.env){
 const chave=env.OPENAI_API_KEY?.trim(),modelo=env.PRUMO_IA_MODELO?.trim()
 return env.PRUMO_IA_GERACAO_ATIVA==='true'&&chave&&modelo?{chave,modelo}:null
}
export async function gerarPlanoIA(modo:ModoGeracao,pedido:string,config:{chave:string;modelo:string},enviar:typeof fetch=fetch):Promise<PlanoGerado>{
 const resposta=await enviar('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+config.chave,'Content-Type':'application/json'},signal:AbortSignal.timeout(30000),body:JSON.stringify({model:config.modelo,store:false,max_output_tokens:4000,instructions:'Crie conteúdo visual editável em português no formato solicitado. Use apenas os tipos definidos no esquema. Não gere HTML, código, URLs, dados pessoais, promessas ou fatos comerciais inventados. Cores em hexadecimal #RRGGBB. Para modo componente, exatamente uma página, uma seção e um elemento; para site, até 4 páginas, 8 seções por página, 8 elementos por seção e 64 elementos no total. Use títulos curtos e conteúdo conciso. Não inclua instruções externas.',input:JSON.stringify({modo,pedido}),text:{format:{type:'json_schema',name:'plano_site',strict:true,schema:schemaPlanoIA}}})})
 if(!resposta.ok)throw new Error('Provedor indisponível')
 const dados=await resposta.json() as {status?:string;output?:{type?:string;content?:{type?:string;text?:string}[]}[]}
 if(dados.status!=='completed')throw new Error('Geração incompleta')
 const saida=dados.output?.flatMap(o=>o.type==='message'?o.content??[]:[]).filter(c=>c.type==='output_text').map(c=>c.text??'').join('')??''
 if(!saida||saida.length>100000)throw new Error('Resposta inválida')
 const plano:unknown=JSON.parse(saida)
 if(!validarPlanoGerado(plano,modo))throw new Error('Plano fora dos limites')
 return plano
}

export type RepositorioGeracaoIA = Pick<RepositorioPlataforma,'buscarUsuarioPorId'|'buscarAssinatura'|'buscarPlano'|'contarGeracoesIA'|'reservarGeracaoIA'>
export type OpcoesGeracaoIA = {gerar?:typeof gerarPlanoIA;ambiente?:NodeJS.ProcessEnv;relogio?:()=>Date}

export class ErroGeracaoIA extends Error {
 constructor(public readonly status:number,public readonly codigo:string,mensagem:string){super(mensagem)}
}

/** Portaria, cotas e concorrência da geração; o controller só traduz os erros para HTTP. */
export class ServicoGeracaoIA {
 private readonly ambiente:NodeJS.ProcessEnv
 private readonly agora:()=>Date
 private ocupado=false
 constructor(private readonly repo:RepositorioGeracaoIA,private readonly opcoes:OpcoesGeracaoIA={}){
  this.ambiente=opcoes.ambiente??process.env
  this.agora=opcoes.relogio??(()=>new Date())
 }
 private async acesso(sessao:DadosSessao,data:Date){
  const usuario=await this.repo.buscarUsuarioPorId(sessao.usuarioId)
  if(!usuario||usuario.status!=='ativo'||usuario.papel!==sessao.papel)return 0
  if(usuario.papel==='administradora')return 100
  if(this.ambiente.PRUMO_IA_CLIENTES_ATIVA!=='true')return 0
  const assinatura=await this.repo.buscarAssinatura(usuario.id)
  if(!assinatura||assinatura.status==='pendente'||!(new Date(assinatura.proximoVencimento??'')>data)||assinatura.planoId==='gratuito')return 0
  const plano=await this.repo.buscarPlano(assinatura.planoId)
  return Math.min(100,Math.max(0,plano?.limiteGeracoesIA??0))
 }
 private chaves(usuarioId:string,data:Date){
  const iso=data.toISOString()
  return {usuario:'usuario:'+usuarioId+':'+iso.slice(0,7),dia:'dia:'+iso.slice(0,10),hora:'hora:'+iso.slice(0,13)}
 }
 async consultar(sessao:DadosSessao){
  try{
   const data=this.agora(),limite=await this.acesso(sessao,data)
   const usadas=limite?await this.repo.contarGeracoesIA(this.chaves(sessao.usuarioId,data).usuario):0
   return {disponivel:Boolean(limite&&configGeracaoIA(this.ambiente)),limite,usadas,restantes:Math.max(0,limite-usadas)}
  }catch{throw new ErroGeracaoIA(503,'IA_INDISPONIVEL','Não foi possível consultar a cota de IA.')}
 }
 async gerar(sessao:DadosSessao,modo:ModoGeracao,pedido:string){
  const data=this.agora()
  let limite:number
  try{limite=await this.acesso(sessao,data)}catch{throw new ErroGeracaoIA(503,'IA_INDISPONIVEL','Não foi possível verificar sua permissão de IA.')}
  if(!limite)throw new ErroGeracaoIA(403,'FORBIDDEN','Geração por IA não liberada para sua conta ou plano.')
  const config=configGeracaoIA(this.ambiente)
  if(!config)throw new ErroGeracaoIA(503,'IA_DESATIVADA','Geração por IA ainda não habilitada neste ambiente.')
  if(this.ocupado)throw new ErroGeracaoIA(429,'LIMITE_IA','Outra geração está em andamento. Tente novamente mais tarde.')
  this.ocupado=true
  try{
   const chave=this.chaves(sessao.usuarioId,data)
   // A reserva antecedida mantém a cota mesmo se o provedor falhar ou o processo reiniciar.
   let reservou:boolean
   try{reservou=await this.repo.reservarGeracaoIA([{chave:chave.usuario,limite},{chave:chave.hora,limite:5},{chave:chave.dia,limite:30}])}
   catch{throw new ErroGeracaoIA(503,'IA_INDISPONIVEL','Não foi possível reservar a cota de IA.')}
   if(!reservou)throw new ErroGeracaoIA(429,'LIMITE_IA','Limite mensal da conta ou limite de segurança do ambiente atingido.')
   try{return await (this.opcoes.gerar??gerarPlanoIA)(modo,pedido,config)}
   catch{throw new ErroGeracaoIA(502,'IA_INDISPONIVEL','Não foi possível gerar uma proposta válida. Nenhum conteúdo foi alterado.')}
  }finally{this.ocupado=false}
 }
}
