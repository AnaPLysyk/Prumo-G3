import { createHash } from 'node:crypto'
import type { FastifyInstance, FastifyReply } from 'fastify'
import type { DadosSessao } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'
import type { ServicoAssinaturas } from '../../plataforma/assinaturas/servico-assinaturas.js'
import { rotulosDeEvento } from './contrato-monitoramento.js'
import { privateDoc, publicDoc } from '../../compartilhado/documentos/documentos-openapi.js'
import { ErroDesempenho, ServicoDesempenho, type ConsultaDesempenho, type EntradaEventoSite } from './servico-desempenho.js'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const origens = ['Direto / desconhecido','Redes sociais','WhatsApp','Busca','Outros']
type Consulta = ConsultaDesempenho
const campos={type:'object',additionalProperties:false,properties:{endereco:{type:'string',maxLength:80},dias:{type:'integer',enum:[1,7,30]},horaInicio:{type:'string',maxLength:5},horaFim:{type:'string',maxLength:5},data:{type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}$'}}}

// ---- Contratos de resposta (mesmos campos que ServicoDesempenho devolve) ----
// Fastify serializa a resposta pelo schema: um campo esquecido aqui desaparece da resposta.
// Por isso a lista abaixo acompanha `ResumoEventoSite` e os acréscimos de cada consulta.
const metricas = {
  acessos: { type: 'integer', description: 'Aberturas de página no período.' },
  visitantes: { type: 'integer', description: 'Sessões distintas: a mesma visita conta uma vez.' },
  interacoes: { type: 'integer', description: 'Cliques e gestos nos componentes monitorados.' },
  pedidos: { type: 'integer', description: 'Pedidos encaminhados pelo cardápio.' },
  contatosWhatsapp: { type: 'integer', description: 'Contatos abertos no WhatsApp (pedidos ou cliques diretos).' },
  tempoMedioMs: { type: ['number', 'null'], description: 'Tempo médio de permanência por sessão, em milissegundos. Nulo quando não houve medição.' },
} as const

const faixa = (chave: 'dia' | 'hora') => ({
  type: 'array',
  description: chave === 'dia' ? 'Métricas por dia do fuso UTC-3.' : 'Métricas por hora do fuso UTC-3.',
  items: {
    type: 'object',
    required: [chave, ...Object.keys(metricas)],
    additionalProperties: false,
    properties: {
      [chave]: chave === 'dia'
        ? { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'Dia no formato AAAA-MM-DD.' }
        : { type: 'integer', minimum: 0, maximum: 23, description: 'Hora (0 a 23).' },
      ...metricas,
    },
  },
})

const ranking = (descricao: string) => ({
  type: 'array',
  description: descricao,
  items: {
    type: 'object',
    required: ['rotulo', 'quantidade'],
    additionalProperties: false,
    properties: { rotulo: { type: 'string' }, quantidade: { type: 'integer' } },
  },
})

const detalhePedido = {
  type: 'object',
  required: ['itens', 'subtotalCentavos'],
  additionalProperties: false,
  properties: {
    itens: {
      type: 'array',
      items: {
        type: 'object',
        required: ['nome', 'quantidade'],
        additionalProperties: false,
        properties: {
          nome: { type: 'string' },
          quantidade: { type: 'integer' },
          complementos: { type: 'array', items: { type: 'string' } },
          valorCentavos: { type: 'integer', description: 'Valor em centavos.' },
        },
      },
    },
    subtotalCentavos: { type: 'integer', description: 'Soma dos itens, em centavos.' },
    taxaCentavos: { type: 'integer', description: 'Taxa de entrega, em centavos.' },
    totalCentavos: { type: 'integer', description: 'Total do pedido, em centavos.' },
    recebimento: { type: 'string', enum: ['entrega', 'retirada'] },
  },
} as const

const baseDoResumo = {
  medicoes: {
    type: 'array',
    description: 'Contagem por componente e ação; é o que alimenta o mapa de calor do editor.',
    items: {
      type: 'object',
      required: ['paginaId', 'componenteId', 'acao', 'quantidade', 'duracaoMs'],
      additionalProperties: false,
      properties: {
        paginaId: { type: 'string' },
        componenteId: { type: 'string' },
        acao: { type: 'string', enum: Object.keys(rotulosDeEvento) },
        quantidade: { type: 'integer' },
        duracaoMs: { type: 'integer', description: 'Tempo acumulado, em milissegundos.' },
      },
    },
  },
  ...metricas,
  sessoesComTempo: { type: 'integer', description: 'Sessões que tiveram tempo de permanência medido.' },
  contatos: {
    type: 'array',
    description: 'Últimos contatos do período (pedido ou WhatsApp), mais recentes primeiro.',
    items: {
      type: 'object',
      required: ['id', 'criadoEm', 'origem', 'tipo'],
      additionalProperties: false,
      properties: {
        id: { type: 'string' },
        criadoEm: { type: 'string', format: 'date-time' },
        origem: { type: 'string' },
        canalId: { type: 'string' },
        tipo: { type: 'string', enum: ['pedido', 'whatsapp'] },
      },
    },
  },
  dias: faixa('dia'),
  horas: faixa('hora'),
  origens: ranking('Visitas distintas agrupadas por origem.'),
  acoes: ranking('Interações agrupadas por rótulo (top 30).'),
  registros: {
    type: 'array',
    description: 'Pedidos com detalhe completo, para exportação e conferência.',
    items: {
      type: 'object',
      required: ['id', 'criadoEm', 'detalhe'],
      additionalProperties: false,
      properties: { id: { type: 'string' }, criadoEm: { type: 'string', format: 'date-time' }, detalhe: detalhePedido },
    },
  },
} as const

const camposObrigatoriosDoResumo = [
  'medicoes', 'acessos', 'visitantes', 'interacoes', 'pedidos', 'contatosWhatsapp', 'tempoMedioMs',
  'sessoesComTempo', 'contatos', 'dias', 'horas', 'origens', 'acoes', 'registros',
]

const resumoDe = (acrescimo: Record<string, unknown>, descricao: string) => ({
  type: 'object',
  description: descricao,
  required: [...camposObrigatoriosDoResumo, ...Object.keys(acrescimo)],
  additionalProperties: false,
  properties: { ...baseDoResumo, ...acrescimo },
})

// `ComponenteMonitorado` (contrato-monitoramento.ts) e o mapa de `resumoAdministrativo` devolvem
// exatamente estas chaves; antes o array era declarado sem `items`, então o Swagger não prometia nada
// do que a tela de desempenho lê.
const monitoradosSchema = {
  type: 'array',
  description: 'Componentes do site publicado que a plataforma sabe medir, com as ações possíveis de cada um.',
  items: {
    type: 'object',
    required: ['paginaId', 'paginaNome', 'id', 'nome', 'tipo', 'acoes'],
    additionalProperties: false,
    properties: {
      paginaId: { type: 'string' },
      paginaNome: { type: 'string' },
      id: { type: 'string' },
      nome: { type: 'string' },
      tipo: { type: 'string' },
      acoes: { type: 'array', items: { type: 'string' } },
    },
  },
}

const sitesDoPlanoSchema = {
  type: 'array',
  description: 'Todos os sites da plataforma, para o seletor de endereço.',
  items: {
    type: 'object',
    required: ['endereco', 'nome', 'tipo', 'publicado'],
    additionalProperties: false,
    properties: {
      endereco: { type: 'string' },
      nome: { type: 'string' },
      tipo: { type: 'string' },
      publicado: { type: 'boolean' },
    },
  },
}

const errosDoDesempenho = {
  400: { $ref: 'ErrorResponse#' },
  401: { $ref: 'ErrorResponse#' },
  404: { $ref: 'ErrorResponse#' },
}

function responderErro(reply:FastifyReply,erro:unknown){
 if(!(erro instanceof ErroDesempenho))throw erro
 const status=erro.codigo==='SITE_NAO_ENCONTRADO'||erro.codigo==='SITE_INDISPONIVEL'?404:erro.codigo==='EXPORTACAO_GRANDE'?413:400
 return reply.code(status).send({code:erro.codigo,message:erro.message})
}
export async function registerDesempenhoRoutes(app:FastifyInstance,repo:RepositorioPlataforma,assinaturas?:ServicoAssinaturas){
 const desempenho=new ServicoDesempenho(repo,assinaturas)
 const limites=new Map<string,{ate:number;n:number}>()
 const limitesIp=new Map<string,{ate:number;n:number}>()
 // Sites independentes não competem pela mesma cota de telemetria.
 // Mantém teto global por IP e limite de memória contra abuso entre endereços.
 function excedeu(mapa:Map<string,{ate:number;n:number}>,chave:string,agora:number,maximo:number){
   if(mapa.size>=10000){for(const [k,v] of mapa)if(v.ate<=agora)mapa.delete(k);if(mapa.size>=10000&&!mapa.has(chave))return true}
   let limite=mapa.get(chave)
   if(!limite||limite.ate<=agora){limite={ate:agora+60000,n:0};mapa.set(chave,limite)}
   return ++limite.n>maximo
 }
 app.post<{Params:{endereco:string};Body:EntradaEventoSite}>('/api/v1/sites/:endereco/eventos',{bodyLimit:8192,schema:{tags:['Desempenho'],summary:'Registra interação anônima de site publicado',description:publicDoc('Chamada pelo próprio site enquanto a pessoa navega. Não exige login e não recebe nome, e-mail ou IP: o identificador de sessão é um UUID gerado no navegador e o IP serve só para o limite de envios. Cada site tem teto de envios por minuto, por endereço e por IP; acima disso a resposta é 429 com `Retry-After`. Evento de página oculta ou componente que não existe na versão publicada é recusado com 400 (por exemplo `PAGINA_INVALIDA` ou `COMPONENTE_INVALIDO`) e não altera as métricas.'),params:{type:'object',required:['endereco'],properties:{endereco:{type:'string',minLength:1,maxLength:80,description:'Endereço público do site visitado.'}}},body:{type:'object',additionalProperties:false,required:['id','visita','tipo','pagina','origem'],properties:{id:{type:'string',maxLength:36,description:'UUID deste evento; repetir o mesmo `id` não conta duas vezes.'},visita:{type:'string',maxLength:36,description:'UUID da sessão de navegação, criado no primeiro acesso e reaproveitado nas visitas seguintes.'},tipo:{type:'string',enum:['acesso','interacao','pedido','whatsapp','permanencia','observacao'],description:'`acesso` abre a página, `permanencia` informa tempo na página, `interacao`/`observacao` são gestos em um componente, `pedido` e `whatsapp` são contatos.'},pagina:{type:'string',maxLength:160,description:'Identificador da página visitada, como aparece no site publicado.'},origem:{type:'string',enum:origens,description:'De onde a pessoa veio.'},acao:{type:'string',enum:Object.keys(rotulosDeEvento),description:'Gesto específico dentro do componente. Obrigatório em `interacao` e `observacao`.'},duracaoMs:{type:'integer',minimum:1,maximum:30000,description:'Segundos gastos, em milissegundos. Obrigatório só em `permanencia` e na observação de vídeo.'},componente:{type:'string',maxLength:160},whatsappId:{type:'string',maxLength:160},entrega:{type:'string',enum:['entrega','retirada']},bairroEntregaId:{type:'string',maxLength:160},itens:{type:'array',maxItems:50,items:{type:'object',additionalProperties:false,required:['produtoId','quantidade'],properties:{produtoId:{type:'string',maxLength:160},quantidade:{type:'integer',minimum:1,maximum:99},complementoIds:{type:'array',maxItems:50,items:{type:'string',maxLength:160}},copos:{type:'array',maxItems:20,items:{type:'object',additionalProperties:false,required:['produtoId','complementoIds'],properties:{produtoId:{type:'string',maxLength:160},complementoIds:{type:'array',maxItems:50,items:{type:'string',maxLength:160}}}}}}}}}},response:{204:{description:'Evento aceito (ou descartado por não existir no site publicado).'},400:{$ref:'ErrorResponse#'},404:{$ref:'ErrorResponse#'},429:{$ref:'ErrorResponse#'}}}},async(req,reply)=>{
   const b=req.body
   if(!uuid.test(b.id)||!uuid.test(b.visita))return reply.code(400).send({code:'EVENTO_INVALIDO',message:'Evento inválido.'})
   const agora=Date.now(), ip=createHash('sha256').update(req.ip).digest('hex')
   const chave=ip+':'+req.params.endereco.trim().toLowerCase()
   if(excedeu(limitesIp,ip,agora,1800)||excedeu(limites,chave,agora,180))return reply.header('Retry-After','60').code(429).send({code:'LIMITE',message:'Limite de eventos.'})
   try{
     await desempenho.registrarEvento(req.params.endereco,b)
     return reply.code(204).send()
   }catch(erro){return responderErro(reply,erro)}
 })
 app.get<{Querystring:Consulta}>('/api/v1/me/desempenho',{schema:{tags:['Desempenho'],summary:'Indicadores do próprio site',description:privateDoc('`endereco` é obrigatório e precisa ser um site da própria conta: a sessão define quem pode ser consultado, então não existe como ver o desempenho de outro site por aqui. `dias` aceita 1, 7 ou 30 e o dia/hora seguem o fuso UTC-3. `medicoes` traz a contagem por componente, que é o mapa de calor exibido sobre o site. Se o site ainda não foi publicado, `publicado` é `false` e não há métricas: a telemetria só existe para a versão que o visitante vê.'),security:[{bearerAuth:[]}],querystring:campos,response:{200:resumoDe({monitorados:monitoradosSchema,publicado:{type:'boolean',description:'Se existe versão publicada do site.'},tipo:{type:'string',description:'Tipo do site (ex.: `cardapio`, `portfolio`).'},temWhatsapp:{type:'boolean',description:'O site tem canal de WhatsApp medível.'},temPedidos:{type:'boolean',description:'O site tem cardápio com envio de pedido.'},temInteracoes:{type:'boolean',description:'O site tem algum componente clicável monitorado.'}},'Indicadores do site no período.'),...errosDoDesempenho,403:{$ref:'ErrorResponse#'}}}},async(req,reply)=>{
   const s=await req.jwtVerify<DadosSessao>()
   try{return await desempenho.consultarProprio(s.usuarioId,req.query)}catch(erro){return responderErro(reply,erro)}
 })
 app.get<{Querystring:Consulta}>('/api/v1/me/desempenho/exportar',{schema:{tags:['Desempenho'],summary:'Exporta os pedidos encaminhados do próprio site em CSV',description:privateDoc('Mesma portaria da consulta: só os pedidos do site da própria conta. Responde `text/csv` com uma linha por pedido (data, hora, itens, subtotal, taxa, total e forma de recebimento), em UTF-8 com BOM para abrir certo no Excel. Acima de 10 mil pedidos no período a resposta é 413 — reduza os dias.'),security:[{bearerAuth:[]}],querystring:campos,response:{200:{type:'string',description:'Conteúdo CSV dos pedidos do período.'},...errosDoDesempenho,413:{$ref:'ErrorResponse#'}}}},async(req,reply)=>{
   const sessao=await req.jwtVerify<DadosSessao>()
   try{
     const csv=await desempenho.exportarPedidos(sessao.usuarioId,req.query)
     return reply.header('Cache-Control','private, no-store').header('Content-Disposition','attachment; filename="pedidos-prumo.csv"').type('text/csv; charset=utf-8').send(csv)
   }catch(erro){return responderErro(reply,erro)}
 })
 app.get<{Querystring:Consulta}>('/api/v1/me/desempenho/contatos/exportar',{schema:{tags:['Desempenho'],summary:'Exporta encaminhamentos WhatsApp do próprio site em CSV',description:privateDoc('Uma linha por contato aberto no WhatsApp (pedido ou clique direto no canal), com data, hora, origem e tipo. Vale apenas um site da própria conta; o número do visitante nunca é coletado nem aparece aqui.'),security:[{bearerAuth:[]}],querystring:campos,response:{200:{type:'string',description:'Conteúdo CSV dos encaminhamentos do período.'},...errosDoDesempenho,413:{$ref:'ErrorResponse#'}}}},async(req,reply)=>{
   const sessao=await req.jwtVerify<DadosSessao>()
   try{
     const csv=await desempenho.exportarContatos(sessao.usuarioId,req.query)
     return reply.header('Cache-Control','private, no-store').header('Content-Disposition','attachment; filename="contatos-prumo.csv"').type('text/csv; charset=utf-8').send(csv)
   }catch(erro){return responderErro(reply,erro)}
 })
 app.get<{Querystring:Consulta}>('/api/v1/admin/desempenho',{schema:{tags:['Desempenho'],summary:'Indicadores agregados da plataforma',description:privateDoc('Somente a administradora. Junta a telemetria de todos os sites (ou de um, com `endereco`) em um único resumo, sem identificar visitantes: o detalhamento por componente fica desligado aqui, por isso `contatos` e `registros` voltam vazios e `medicoes` não é preenchida. `sites` é o seletor da tela e `totalSites`/`publicados` os contadores do topo.'),security:[{bearerAuth:[]}],querystring:campos,response:{200:resumoDe({sites:sitesDoPlanoSchema,totalSites:{type:'integer',description:'Quantidade de sites cadastrados.'},publicados:{type:'integer',description:'Quantidade de sites no ar.'}},'Indicadores somados de todos os sites.'),...errosDoDesempenho,403:{$ref:'ErrorResponse#'}}}},async(req,reply)=>{
   const s=await req.jwtVerify<DadosSessao>()
   if(s.papel!=='administradora')return reply.code(403).send({code:'ACESSO_NEGADO',message:'Acesso negado.'})
   try{return await desempenho.consultarAdministracao(req.query)}catch(erro){return responderErro(reply,erro)}
 })
}
