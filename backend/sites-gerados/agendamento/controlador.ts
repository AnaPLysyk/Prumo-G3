import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import type { RecebimentosAgenda } from './recebimentos.js'
import type { ConfigRecebimentos, ModalidadeRecebimento } from './contrato-recebimentos.js'
import type { ConfigPrivadaAgenda, GestaoAgenda } from './gestao.js'
import type { ConfigAgendaReal, PedidoReserva, PedidoEncaixe, ServicoAgenda } from './servico.js'

// Experimental: dependências de autorização e configuração devem ser resolvidas pelo servidor.
// Não registra rotas na produção por padrão. Não aceita papel nem configuração vindos do cliente.
type Equipe = {papel:'gestor';usuarioId?:string;profissionalId?:string} | {papel:'profissional';profissionalId:string;usuarioId?:string}
type Site = {id:string;config:ConfigAgendaReal}
export interface DependenciasAgenda {
 servico:ServicoAgenda
 gestao?:GestaoAgenda
 recebimentos?:RecebimentosAgenda
 nomeAutorRecebimento?:(usuarioId:string)=>Promise<string|undefined>
 sitePublicado:(endereco:string)=>Promise<Site|undefined>
 siteGerenciavelRecebimentos?:(req:FastifyRequest,endereco:string)=>Promise<Site|undefined>
 inicioHistorico?:(usuarioId:string)=>Promise<{em:number;origem:'compra'|'cadastro'}|undefined>
 equipe:(req:FastifyRequest,siteId:string)=>Promise<Equipe|undefined>
}
const str = (minLength:number,maxLength:number)=>({type:'string',minLength,maxLength})
const id = str(1,80)
const instante = {type:'integer',minimum:0,maximum:8640000000000000}
const params = {type:'object',required:['endereco'],properties:{endereco:id}}
const paramsReserva={type:'object',required:['endereco','id'],properties:{endereco:id,id}}
const rota='/api/v1/agenda/:endereco'
const semCache={onSend:async (_:FastifyRequest,r:FastifyReply,payload:unknown)=>{r.header('Cache-Control','no-store');return payload}}
const erros:Record<string,number>={NAO_ENCONTRADO:404,RESERVA_INVALIDA_OU_CONFLITO:409,HORARIO_OCUPADO:409,REVISAO_CONFLITANTE:409,RESERVA_ENCERRADA:409,HORARIO_INVALIDO:400,DADOS_INVALIDOS:400,TRANSICAO_INVALIDA:403,ATRASO_INVALIDO:400,MENSAGEM_INVALIDA:400,LIMITE_COMPROVANTES:409}
function erro(r:FastifyReply,e:unknown){const code=e instanceof Error?e.message:'';if(Object.hasOwn(erros,code))return r.code(erros[code]).send({code});throw e}
export async function registrarAgenda(app:FastifyInstance,d:DependenciasAgenda){
 app.get('/api/v1/agenda/disponibilidade',{...semCache},async()=>({integrada:true}))
 const resolver=async(endereco:string)=>{const s=await d.sitePublicado(endereco);if(!s)throw new Error('NAO_ENCONTRADO');return s}
 const ator=async(req:FastifyRequest,siteId:string)=>{
  const token=req.headers['x-agendamento-token']
  if(typeof token==='string')return {papel:'cliente' as const,token}
  const e=await d.equipe(req,siteId);if(!e)throw new Error('NAO_ENCONTRADO');return e
 }
 if(d.gestao){
  const resolverGestao=async(q:FastifyRequest,endereco:string)=>{const s=d.siteGerenciavelRecebimentos?await d.siteGerenciavelRecebimentos(q,endereco):await d.sitePublicado(endereco);if(!s)throw new Error('NAO_ENCONTRADO');return s}
  const exigirGestor=async(req:FastifyRequest,siteId:string)=>{const e=await d.equipe(req,siteId);if(e?.papel!=='gestor')throw new Error('NAO_ENCONTRADO')}
  app.get<{Params:{endereco:string}}>(rota+'/profissional',{...semCache,schema:{params}},async(q,r)=>{try{const s=await resolver(q.params.endereco);const e=await d.equipe(q,s.id);if(!e?.profissionalId)throw new Error('NAO_ENCONTRADO');return await d.gestao!.listarProfissional(s.id,e.profissionalId,s.config)}catch(e){return erro(r,e)}})
  app.get<{Params:{endereco:string}}>(rota+'/gestao',{...semCache,schema:{params}},async(q,r)=>{try{const s=await resolverGestao(q,q.params.endereco);await exigirGestor(q,s.id);return await d.gestao!.listar(s.id,s.config)}catch(e){return erro(r,e)}})
  app.get<{Params:{endereco:string}}>(rota+'/gestao/inicio-historico',{...semCache,schema:{params}},async(q,r)=>{try{const s=await resolverGestao(q,q.params.endereco);const e=await d.equipe(q,s.id);if(e?.papel!=='gestor'||!e.usuarioId)throw new Error('NAO_ENCONTRADO');return {inicio:await d.inicioHistorico?.(e.usuarioId)??null}}catch(e){return erro(r,e)}})
  app.get<{Params:{endereco:string;id:string}}>(rota+'/gestao/reservas/:id',{...semCache,schema:{params:paramsReserva}},async(q,r)=>{try{const s=await resolverGestao(q,q.params.endereco);await exigirGestor(q,s.id);return await d.gestao!.detalhes(s.id,q.params.id)}catch(e){return erro(r,e)}})
  app.post<{Params:{endereco:string;id:string};Body:{motivo:string;revisao:number}}>(rota+'/gestao/reservas/:id/arquivar',{...semCache,schema:{params:paramsReserva,body:{type:'object',additionalProperties:false,required:['motivo','revisao'],properties:{motivo:str(1,300),revisao:{type:'integer',minimum:1}}}}},async(q,r)=>{try{const s=await resolverGestao(q,q.params.endereco);const e=await d.equipe(q,s.id);if(e?.papel!=='gestor'||!e.usuarioId)throw new Error('NAO_ENCONTRADO');return await d.gestao!.arquivar(s.id,q.params.id,e.usuarioId,q.body.motivo,q.body.revisao)}catch(e){return erro(r,e)}})
  app.put<{Params:{endereco:string};Body:ConfigPrivadaAgenda}>(rota+'/gestao/configuracao',{
   ...semCache,schema:{params,body:{type:'object',additionalProperties:false,required:['comercial','profissionais','lembretes'],properties:{comercial:str(0,25),lembretes:{type:'array',maxItems:12,items:{type:'integer',minimum:5,maximum:10080}},distribuicao:{type:'object',additionalProperties:false,required:['modo','ordem','respostaMin','antecedenciaMin'],properties:{modo:{enum:['automatico','manual']},ordem:{type:'array',maxItems:20,uniqueItems:true,items:id},respostaMin:{type:'integer',minimum:1,maximum:15},antecedenciaMin:{enum:[5,10,15,30]}}},profissionais:{type:'array',maxItems:20,items:{type:'object',additionalProperties:false,required:['id','telefone','aceitaWhatsApp'],properties:{id,telefone:str(0,25),aceitaWhatsApp:{type:'boolean'},emailConta:str(0,254)}}}}}}
  },async(q,r)=>{try{const s=await resolverGestao(q,q.params.endereco);await exigirGestor(q,s.id);return await d.gestao!.configurar(s.id,q.body,s.config.profissionais.map(p=>p.id))}catch(e){return erro(r,e)}})
 }
 if(d.recebimentos){
  const recebimentos=d.recebimentos
  const resolverGestao=async(q:FastifyRequest,endereco:string)=>{const s=d.siteGerenciavelRecebimentos?await d.siteGerenciavelRecebimentos(q,endereco):await d.sitePublicado(endereco);if(!s)throw new Error('NAO_ENCONTRADO');return s}
  const gestor=async(q:FastifyRequest,siteId:string)=>{const e=await d.equipe(q,siteId);if(e?.papel!=='gestor'||!e.usuarioId)throw new Error('NAO_ENCONTRADO');return e.usuarioId}
  const pix={type:'object',additionalProperties:false,required:['titular','chave'],properties:{titular:str(0,120),chave:str(0,254)}}
  const modalidade={enum:['pix','credito','debito','dinheiro']}
  const base=rota+'/gestao/recebimentos'
  app.get<{Params:{endereco:string}}>(base,{...semCache,schema:{params}},async(q,r)=>{try{const s=await resolverGestao(q,q.params.endereco);await gestor(q,s.id);const dados=await recebimentos.listar(s.id,s.config);const ids=[...new Set(dados.registros.flatMap(registro=>[registro.confirmadoPor,...(registro.canceladoPor?[registro.canceladoPor]:[])]))];const nomes=new Map(await Promise.all(ids.map(async id=>[id,await d.nomeAutorRecebimento?.(id)] as const)));return {...dados,registros:dados.registros.map(registro=>({...registro,confirmadoPorNome:nomes.get(registro.confirmadoPor)??null,canceladoPorNome:registro.canceladoPor?nomes.get(registro.canceladoPor)??null:null}))}}catch(e){return erro(r,e)}})
  app.put<{Params:{endereco:string};Body:ConfigRecebimentos}>(base,{...semCache,
   // Fastify pode converter booleanos, strings, arrays e null antes de chamar o serviço.
   // Valide o tipo original exclusivamente nesta rota financeira, antes da coerção do AJV.
   preValidation:async(q,r)=>{
    const corpo=q.body
    if(!corpo||typeof corpo!=='object'||Array.isArray(corpo)||!Array.isArray(corpo.profissionais)||corpo.profissionais.some(p=>!p||typeof p!=='object'||Array.isArray(p)))return r.code(400).send({code:'VALIDATION_ERROR',message:'Informe a configuração de recebimentos com a lista de profissionais.'})
    if(typeof corpo.diretoAutorizado!=='boolean'||(['antecipado','profissionalConfirma'] as const).some(chave=>Object.hasOwn(corpo,chave)&&typeof corpo[chave]!=='boolean'))return r.code(400).send({code:'VALIDATION_ERROR',message:'Informe as opções de autorização como valores booleanos.'})
    if(corpo.profissionais.some(p=>!Object.hasOwn(p,'comissaoBps')||(p.comissaoBps!==null&&(typeof p.comissaoBps!=='number'||!Number.isInteger(p.comissaoBps)||p.comissaoBps<0||p.comissaoBps>10000))))return r.code(400).send({code:'VALIDATION_ERROR',message:'Informe a comissão em pontos-base inteiros de 0 a 10000 ou null.'})
   },schema:{params,body:{type:'object',additionalProperties:false,required:['modalidades','destino','diretoAutorizado','pix','profissionais'],properties:{antecipado:{type:'boolean'},profissionalConfirma:{type:'boolean'},comprovantePix:{enum:['opcional','obrigatorio','nenhum']},modalidades:{type:'array',maxItems:4,uniqueItems:true,items:modalidade},destino:{enum:['estabelecimento','profissional']},diretoAutorizado:{type:'boolean'},pix,profissionais:{type:'array',maxItems:20,items:{type:'object',additionalProperties:false,required:['id','pix','comissaoBps'],properties:{id,pix,comissaoBps:{type:'integer',nullable:true,minimum:0,maximum:10000}}}}}}}},async(q,r)=>{try{const s=await resolverGestao(q,q.params.endereco);await gestor(q,s.id);return await recebimentos.configurar(s.id,s.config,q.body)}catch(e){return erro(r,e)}})
  app.post<{Params:{endereco:string;id:string}}>(base+'/:id/confirmar',{...semCache,schema:{params:paramsReserva}},async(q,r)=>{try{const s=await resolverGestao(q,q.params.endereco);await gestor(q,s.id);return r.code(403).send({code:'TRANSICAO_INVALIDA'})}catch(e){return erro(r,e)}})
  app.post<{Params:{endereco:string;id:string};Body:{motivo:string}}>(base+'/:id/cancelar',{...semCache,schema:{params:paramsReserva,body:{type:'object',additionalProperties:false,required:['motivo'],properties:{motivo:str(1,300)}}}},async(q,r)=>{try{const s=await resolverGestao(q,q.params.endereco);const usuario=await gestor(q,s.id);return await recebimentos.cancelarRegistro(s.id,s.config,q.params.id,usuario,q.body.motivo)}catch(e){return erro(r,e)}})
  const exigirProfissional=async(q:FastifyRequest,siteId:string)=>{const e=await d.equipe(q,siteId);if(!e?.usuarioId)throw new Error('NAO_ENCONTRADO');if(e.papel==='profissional')return e;if(e.profissionalId)return {papel:'profissional' as const,profissionalId:e.profissionalId,usuarioId:e.usuarioId};throw new Error('NAO_ENCONTRADO')}
  app.get<{Params:{endereco:string;id:string}}>(rota+'/reservas/:id/recebimento-profissional',{...semCache,schema:{params:paramsReserva}},async(q,r)=>{try{const s=await resolver(q.params.endereco),e=await exigirProfissional(q,s.id);return await recebimentos.consultarProfissional(s.id,s.config,q.params.id,e.profissionalId)}catch(e){return erro(r,e)}})
  app.post<{Params:{endereco:string;id:string};Body:{modalidade:ModalidadeRecebimento;valorCentavos:number;conferidoNoRecebedor:boolean;comprovanteId:string|null}}>(rota+'/reservas/:id/recebimento-profissional',{...semCache,
   // Confirmar dinheiro exige os tipos originais; o AJV não pode transformar true em 1 centavo.
   preValidation:async(q,r)=>{
    const corpo=q.body
    if(!corpo||typeof corpo!=='object'||Array.isArray(corpo)||typeof corpo.valorCentavos!=='number'||!Number.isSafeInteger(corpo.valorCentavos)||corpo.valorCentavos<1||corpo.valorCentavos>10000000)return r.code(400).send({code:'VALIDATION_ERROR',message:'Informe o valor em centavos inteiros de 1 a 10000000.'})
    if(corpo.conferidoNoRecebedor!==true||(corpo.comprovanteId!==null&&typeof corpo.comprovanteId!=='string'))return r.code(400).send({code:'VALIDATION_ERROR',message:'Confirme a conferência e informe o identificador do comprovante ou null.'})
   },schema:{params:paramsReserva,body:{type:'object',additionalProperties:false,required:['modalidade','valorCentavos','conferidoNoRecebedor','comprovanteId'],properties:{modalidade,valorCentavos:{type:'integer',minimum:1,maximum:10000000},conferidoNoRecebedor:{const:true},comprovanteId:{anyOf:[id,{type:'null'}]}}}}},async(q,r)=>{try{const s=await resolver(q.params.endereco),e=await exigirProfissional(q,s.id);return await recebimentos.confirmar(s.id,s.config,q.params.id,e.usuarioId!,q.body.modalidade,q.body.valorCentavos,e.profissionalId,{conferidoNoRecebedor:q.body.conferidoNoRecebedor,comprovanteId:q.body.comprovanteId})}catch(e){return erro(r,e)}})
  app.post<{Params:{endereco:string;id:string};Body:{conteudo:string}}>(rota+'/reservas/:id/comprovante',{...semCache,bodyLimit:360000,schema:{params:paramsReserva,body:{type:'object',additionalProperties:false,required:['conteudo'],properties:{conteudo:str(1,349528)}}}},async(q,r)=>{try{const s=await resolver(q.params.endereco),token=q.headers['x-agendamento-token'];if(typeof token!=='string')throw new Error('NAO_ENCONTRADO');return await recebimentos.anexarComprovante(s.id,s.config,q.params.id,token,q.body.conteudo)}catch(e){return erro(r,e)}})
  app.post<{Params:{endereco:string;id:string};Body:{momento:'agora'|'atendimento'}}>(rota+'/reservas/:id/recebimento',{...semCache,schema:{params:paramsReserva,body:{type:'object',additionalProperties:false,required:['momento'],properties:{momento:{enum:['agora','atendimento']}}}}},async(q,r)=>{try{const s=await resolver(q.params.endereco),token=q.headers['x-agendamento-token'];if(typeof token!=='string')throw new Error('NAO_ENCONTRADO');return await recebimentos.escolherMomento(s.id,s.config,q.params.id,token,q.body.momento)}catch(e){return erro(r,e)}})
  app.get<{Params:{endereco:string;id:string}}>(rota+'/reservas/:id/recebimento',{...semCache,schema:{params:paramsReserva}},async(q,r)=>{try{const s=await resolver(q.params.endereco);const token=q.headers['x-agendamento-token'];if(typeof token!=='string')throw new Error('NAO_ENCONTRADO');return await recebimentos.consultarCliente(s.id,s.config,q.params.id,token)}catch(e){return erro(r,e)}})
 }
 app.post<{Params:{endereco:string};Body:{servicoId:string;profissionalId:string;inicios:number[]}}>(rota+'/horarios',{
  ...semCache,schema:{params,body:{type:'object',additionalProperties:false,required:['servicoId','profissionalId','inicios'],properties:{servicoId:id,profissionalId:id,inicios:{type:'array',minItems:1,maxItems:300,items:instante}}}}
 },async(q,r)=>{try{const s=await resolver(q.params.endereco);return await d.servico.horarios(s.id,s.config,q.body.servicoId,q.body.profissionalId,q.body.inicios)}catch(e){return erro(r,e)}})
 app.post<{Params:{endereco:string};Body:PedidoEncaixe}>(rota+'/encaixes',{
  ...semCache,schema:{params,body:{type:'object',additionalProperties:false,required:['servicoId','nome','telefone','aceitaWhatsApp','espera'],properties:{servicoId:id,profissionalId:id,nome:str(1,80),telefone:str(10,25),aceitaWhatsApp:{type:'boolean'},espera:{enum:[30,60,120]}}}}
 },async(q,r)=>{try{const s=await resolver(q.params.endereco);return r.code(201).send(await d.servico.solicitarEncaixe(s.id,s.config,q.body))}catch(e){return erro(r,e)}})
 app.post<{Params:{endereco:string};Body:PedidoReserva}>(rota+'/reservas',{
  ...semCache,schema:{params,body:{type:'object',additionalProperties:false,required:['servicoId','profissionalId','inicio','nome','telefone','aceitaWhatsApp'],properties:{servicoId:id,profissionalId:id,inicio:instante,nome:str(1,80),telefone:str(10,25),aceitaWhatsApp:{type:'boolean'}}}}
 },async(q,r)=>{try{const s=await resolver(q.params.endereco);return r.code(201).send(await d.servico.solicitar(s.id,s.config,q.body))}catch(e){return erro(r,e)}})
 app.get<{Params:{endereco:string;id:string}}>(rota+'/reservas/:id',{...semCache,schema:{params:paramsReserva}},
 async(q,r)=>{try{const s=await resolver(q.params.endereco);return await d.servico.consultar(s.id,q.params.id,await ator(q,s.id),s.config)}catch(e){return erro(r,e)}})
 app.post<{Params:{endereco:string;id:string};Body:{revisao:number;tipo:string;inicio?:number;minutos?:number;texto?:string}}>(rota+'/reservas/:id/acoes',{
  ...semCache,schema:{params:paramsReserva,body:{type:'object',additionalProperties:false,required:['tipo','revisao'],properties:{tipo:{enum:['confirmar','cancelar','iniciar','concluir','reagendar','atraso','mensagem','oferecer_encaixe','aceitar_encaixe','recusar_encaixe','confirmar_presenca','recusar_presenca','contrapropor_encaixe','lembrar_retorno']},revisao:{type:'integer',minimum:1},inicio:instante,minutos:{type:'integer',minimum:1,maximum:180},texto:str(1,1000)}}}
 },async(q,r)=>{
  try{
   const s=await resolver(q.params.endereco),a=await ator(q,s.id),b=q.body
   if(b.tipo==='reagendar'&&b.inicio!==undefined)return await d.servico.agir(s.id,q.params.id,a,{tipo:'reagendar',inicio:b.inicio,fim:0},b.revisao,s.config)
   if(b.tipo==='atraso'&&b.minutos!==undefined)return await d.servico.agir(s.id,q.params.id,a,{tipo:'atraso',minutos:b.minutos},b.revisao,s.config)
   if(b.tipo==='mensagem'&&b.texto!==undefined)return await d.servico.agir(s.id,q.params.id,a,{tipo:'mensagem',texto:b.texto},b.revisao,s.config)
   if((b.tipo==='contrapropor_encaixe'||b.tipo==='lembrar_retorno')&&b.inicio!==undefined)return await d.servico.agir(s.id,q.params.id,a,{tipo:b.tipo,inicio:b.inicio},b.revisao,s.config)
   if(b.tipo==='oferecer_encaixe')return await d.servico.agir(s.id,q.params.id,a,{tipo:b.tipo,inicio:b.inicio},b.revisao,s.config)
   if(b.tipo==='aceitar_encaixe'||b.tipo==='recusar_encaixe'||b.tipo==='confirmar_presenca'||b.tipo==='recusar_presenca')return await d.servico.agir(s.id,q.params.id,a,{tipo:b.tipo},b.revisao,s.config)
   if(b.tipo==='confirmar'||b.tipo==='cancelar'||b.tipo==='iniciar'||b.tipo==='concluir')return await d.servico.agir(s.id,q.params.id,a,{tipo:b.tipo},b.revisao,s.config)
   return r.code(400).send({code:'DADOS_INVALIDOS'})
  }catch(e){return erro(r,e)}
 })
}
